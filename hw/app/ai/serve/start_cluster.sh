#!/usr/bin/env bash
# Usage: start_cluster.sh c1|c2|c3 [--dry-run]. Run setup_rented.sh first.
set -euo pipefail
mode=${1:-}; dry=${2:-}
case $mode in c1) seqs=1; ports=(8001);; c2) seqs=256; ports=(8001);; c3) seqs=256; ports=(8001 8002);; *) echo 'Usage: start_cluster.sh c1|c2|c3 [--dry-run]' >&2; exit 2;; esac
[[ -z $dry || $dry == --dry-run ]] && [[ $# -le 2 ]] || { echo 'Invalid arguments' >&2; exit 2; }
DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
RUN_DIR=${RUN_DIR:-/root/hw/run/receiptrush}
RESULTS_DIR=${RESULTS_DIR:-/root/hw/results/serving}
TRAIN_CONFIG=${TRAIN_CONFIG:-/root/hw/results/train/train-config.json}
VLLM_BIN=${VLLM_BIN:-/root/hw/.venv-vllm/bin/vllm}
ADAPTER_DIR=${ADAPTER_DIR:-/root/hw/results/train/weights/adapter}
STUDENT_TAG=${STUDENT_TAG:-hw-12b-xxxxxx}
[[ $STUDENT_TAG =~ ^hw-12b-[a-zA-Z0-9]+$ ]] || { echo 'Invalid STUDENT_TAG' >&2; exit 2; }
if [[ -z ${IMAGE_SIZE:-} && -f $TRAIN_CONFIG ]]; then
    IMAGE_SIZE=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["image_size"])' "$TRAIN_CONFIG")
fi
IMAGE_SIZE=${IMAGE_SIZE:-1024}
MAX_MODEL_LEN=${MAX_MODEL_LEN:-4096}
MAX_LORA_RANK=${MAX_LORA_RANK:-64}
for number in "$IMAGE_SIZE" "$MAX_MODEL_LEN" "$MAX_LORA_RANK"; do
    [[ $number =~ ^[1-9][0-9]*$ && ${#number} -le 6 ]] || { echo 'Numeric settings must be positive integers' >&2; exit 2; }
done
pixel_count=$((IMAGE_SIZE * IMAGE_SIZE))
upstreams='        server 127.0.0.1:8001 max_fails=1 fail_timeout=30s;'
if [[ $mode == c3 ]]; then upstreams+=$'\n''        server 127.0.0.1:8002 max_fails=1 fail_timeout=30s;'; fi
render_config() {
    UPSTREAMS="$upstreams" STUDENT_TAG="$STUDENT_TAG" python3 - "$DIR/nginx_gpu.conf" <<'PY'
import os, sys
with open(sys.argv[1], encoding='utf-8') as f: s = f.read()
print(s.replace('@UPSTREAMS@', os.environ['UPSTREAMS']).replace('@STUDENT_TAG@', os.environ['STUDENT_TAG']), end='')
PY
}
command_for() {
    local port=$1
    cmd=("$VLLM_BIN" serve Qwen/Qwen3-VL-2B-Instruct --host 127.0.0.1 --port "$port" --served-model-name baseline --enable-lora --max-lora-rank "$MAX_LORA_RANK" --lora-modules "trained=$ADAPTER_DIR" --max-model-len "$MAX_MODEL_LEN" --max-num-seqs "$seqs" --gpu-memory-utilization 0.90 --limit-mm-per-prompt '{"image":1}' --mm-processor-kwargs "{\"max_pixels\":$pixel_count}" --generation-config vllm)
}
if [[ $dry == --dry-run ]]; then
    for port in "${ports[@]}"; do
        command_for "$port"; printf 'CUDA_VISIBLE_DEVICES=%s ' "$((port-8001))"; printf '%q ' "${cmd[@]}"; printf '\n'
    done
    render_config
    exit 0
fi
[[ -x $VLLM_BIN && -d $ADAPTER_DIR ]] || { echo 'vLLM or trained adapter missing' >&2; exit 1; }
[[ -f /root/hw/ai-nginx-auth.conf ]] || { echo 'Create /root/hw/ai-nginx-auth.conf with the Bearer authorization rule before starting' >&2; exit 1; }
mkdir -p "$RUN_DIR" "$RESULTS_DIR"
# Do not overwrite a running cluster or leave orphaned engine processes behind.
for port in 8001 8002; do
    if [[ -f $RUN_DIR/replica-$port.pid ]]; then
        pid=$(cat "$RUN_DIR/replica-$port.pid")
        [[ $pid =~ ^[0-9]+$ ]] || { echo 'Invalid PID file' >&2; exit 1; }
        if kill -0 -- "-$pid" 2>/dev/null; then echo "Replica $port is still running; run stop_group.sh --all before switching modes" >&2; exit 1; fi
        rm -f "$RUN_DIR/replica-$port.pid"
    fi
done
if pgrep -f '[V]LLM::EngineCore' >/dev/null; then echo 'A vLLM engine remains; inspect it and GPU memory before starting' >&2; exit 1; fi
case $mode in c1) config="$RESULTS_DIR/nginx_c1.conf";; c2) config="$RESULTS_DIR/nginx_c2.conf";; c3) config="$RESULTS_DIR/nginx.conf";; esac
render_config > "$config.tmp"
mv "$config.tmp" "$config"
nginx -t -c "$config"
for port in "${ports[@]}"; do
    command_for "$port"
    CUDA_VISIBLE_DEVICES=$((port-8001)) setsid "${cmd[@]}" >"$RUN_DIR/replica-$port.log" 2>&1 &
    printf '%s\n' "$!" >"$RUN_DIR/replica-$port.pid.tmp"
    mv "$RUN_DIR/replica-$port.pid.tmp" "$RUN_DIR/replica-$port.pid"
done
if [[ -f /tmp/receiptrush-nginx.pid ]] && kill -0 "$(cat /tmp/receiptrush-nginx.pid)" 2>/dev/null; then
    nginx -c "$config" -s reload
else
    nginx -c "$config"
fi
for _ in {1..120}; do
    if "$DIR/healthcheck.sh" "$mode"; then exit 0; fi
    sleep 5
done
echo 'Replicas did not become healthy within 600 seconds; inspect replica logs' >&2
exit 1
