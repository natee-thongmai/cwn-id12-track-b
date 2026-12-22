# ReceiptRush training

This implementation is adapted from `lesson-reference/train.py`; it trains a new
LoRA adapter, and does not use the lesson adapter. The shared prompt is
`hw/results/train/prompt.md`. The setup phase downloads only the pinned CORD-v2
train and validation files, preserves image bytes, and writes the split and data card.
The training machine needs Python, PyTorch, Pillow, PyArrow, Matplotlib,
Transformers with Qwen3-VL support, and PEFT. Install these in the training
environment before the timed phase.

Set `NONCE`, `STUDENT_TAG`, and optionally the matching `SEED` in the environment;
never write the full NONCE in commands, files or logs. Set `IMAGE_SIZE` consistently
for training, evaluation and serving. After copying the repository's prompt to
`~/hw/results/train/prompt.md`, run:

```sh
echo setup > ~/hw/PHASE
python3 hw/app/ai/train/prepare.py
python3 hw/app/ai/train/audit.py --backend transformers
echo train > ~/hw/PHASE
python3 hw/app/ai/train/train.py train
```

If interrupted, rerun the same train command in the same train phase and with the
same environment. An incomplete epoch resumes from the last saved checkpoint;
uncheckpointed log rows are rolled back before steps are replayed. The checkpoint
is selected solely by validation total exact percentage, then validation loss,
then later epoch. `weights/adapter.tar.gz` is built from the selected checkpoint.
The first completed epoch measures the speed used to plan the remaining epochs;
the 55-minute guard reserves time for finalization, but cannot preempt an unusually
slow first epoch or a single long-running operation. Monitor the phase deadline.

`train-config.json` records the integer seed derived from the environment as
`int(sha256(NONCE)[:8], 16)`; it never stores the full NONCE. Deterministic
per-step random streams are reconstructed from the environment during resume.

For an isolated CPU smoke test, set a disposable NONCE and matching STUDENT_TAG in
the process environment and run the following with CPU PyTorch, Pillow and
Matplotlib installed. The output is synthetic and must never be submitted as real
training evidence:

```sh
python3 hw/app/ai/train/prepare.py --synthetic 8 3 --ignore-phase --data hw/app/ai/train/.smoke/data --results hw/app/ai/train/.smoke/results
python3 hw/app/ai/train/audit.py --backend fake --allow-small --data hw/app/ai/train/.smoke/data --results hw/app/ai/train/.smoke/results
python3 hw/app/ai/train/train.py train --backend fake --ignore-phase --allow-small --epochs 2 --workers 0 --data hw/app/ai/train/.smoke/data --results hw/app/ai/train/.smoke/results --work hw/app/ai/train/.smoke/work
python3 - <<'PY'
import csv, hashlib, json, os
from pathlib import Path
out = Path('hw/app/ai/train/.smoke/results/train')
tc = json.loads((out / 'train-config.json').read_text())
assert type(tc['seed']) is int
assert tc['seed'] == int(hashlib.sha256(os.environ['NONCE'].encode()).hexdigest()[:8], 16)
with (out / 'val-log.csv').open(newline='') as f:
    epochs = [int(row['epoch']) for row in csv.DictReader(f)]
assert epochs == list(range(1, tc['epochs'] + 1))
PY
```

CPU smoke verification passed with synthetic images and the fake backend: two
epochs, an interruption after the first epoch checkpoint, resume, and repeated
finalization. The train log has four optimizer steps and the validation log has
exactly two epoch rows; tags and UTC timestamps were checked. The fake processor
audit also passed. Real image download, real-model training and resume have not
been tested here. The existing offline audit covers real CORD annotations only,
and requires a fresh audit with the actual processor and real images.
