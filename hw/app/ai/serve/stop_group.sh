#!/usr/bin/env bash
set -euo pipefail
RUN_DIR=${RUN_DIR:-/root/hw/run/receiptrush}
case ${1:-} in "") ports=(8002);; --all) ports=(8001 8002);; *) echo "Usage: stop_group.sh [--all]" >&2; exit 2;; esac
for port in "${ports[@]}"; do
pidfile="$RUN_DIR/replica-$port.pid"
if [[ -f $pidfile ]]; then
    pid=$(cat "$pidfile")
    [[ $pid =~ ^[0-9]+$ ]] || { echo 'Invalid PID file' >&2; exit 1; }
    if kill -0 "$pid" 2>/dev/null; then
        # Each replica was started in its own session; terminate its engine children too.
        kill -- "-$pid"
        for _ in {1..30}; do kill -0 -- "-$pid" 2>/dev/null || break; sleep 1; done
        if kill -0 -- "-$pid" 2>/dev/null; then echo 'Replica group still alive; inspect before continuing' >&2; exit 1; fi
    fi
    rm -f "$pidfile"
else
    echo "No managed replica on port $port"
fi
done
command -v nvidia-smi >/dev/null && nvidia-smi --query-gpu=index,memory.used --format=csv || true
