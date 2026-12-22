#!/usr/bin/env bash
# Run inside pytorch/pytorch:*-cuda12.x-cudnn9-runtime, on the rented node.
set -euo pipefail
: "${VLLM_VERSION:?Set VLLM_VERSION to an explicitly pinned, Qwen3-VL-compatible vLLM release}"
[[ $VLLM_VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+([.a-zA-Z0-9+-]*)?$ ]] || { echo 'VLLM_VERSION must be an exact version' >&2; exit 2; }
VENV=${VLLM_VENV:-/root/hw/.venv-vllm}
python3 - <<'PY'
import torch
assert torch.cuda.is_available(), 'CUDA unavailable in the base image'
assert torch.cuda.device_count() == 2, 'Expected exactly two GPUs'
print('Base image CUDA check passed:', torch.__version__, torch.cuda.device_count())
PY
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y python3-venv nginx libgl1 libglib2.0-0
# No --system-site-packages: pip can update torch only inside this venv.
python3 -m venv "$VENV"
"$VENV/bin/python" -m pip install --upgrade pip
"$VENV/bin/python" -m pip install "vllm==$VLLM_VERSION"
"$VENV/bin/python" -m pip check
"$VENV/bin/python" - <<'PY'
import torch, transformers, vllm
assert torch.cuda.is_available() and torch.cuda.device_count() == 2
print('Installed vLLM:', vllm.__version__, 'transformers:', transformers.__version__)
PY
# Training owns the card; update it only after it exists and retain all fields.
CARD=${MODEL_CARD:-/root/hw/results/train/model-card.json}
if [[ -f $CARD ]]; then
    "$VENV/bin/python" - "$CARD" "$VLLM_VERSION" <<'PY'
import json, os, sys, tempfile
path, version = sys.argv[1:]
with open(path, encoding='utf-8') as f: card = json.load(f)
card['vllm_version'] = version
fd, tmp = tempfile.mkstemp(dir=os.path.dirname(path), prefix='.model-card-')
try:
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        json.dump(card, f, ensure_ascii=False, indent=2); f.write('\n')
    os.replace(tmp, path)
finally:
    if os.path.exists(tmp): os.unlink(tmp)
PY
else
    echo "Model card not yet present: rerun setup after training to record vllm_version in $CARD" >&2
fi
