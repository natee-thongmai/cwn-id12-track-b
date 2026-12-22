# ReceiptRush training

This implementation is adapted from `lesson-reference/train.py`; it trains a new
LoRA adapter, and does not use the lesson adapter. The shared prompt is
`hw/results/train/prompt.md`. The setup phase downloads only the pinned CORD-v2
train and validation files, preserves image bytes, and writes the split and data card.
The training machine needs Python, PyTorch, Pillow, PyArrow, Matplotlib,
Transformers with Qwen3-VL support, and PEFT. Install these in the training
environment before the timed phase.

Set `NONCE`, `STUDENT_TAG`, and optionally the matching `SEED` in the environment;
never put their values in commands, files or logs. Set `IMAGE_SIZE` consistently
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

The request prohibits writing the seed value. Consequently `train-config.json`
contains a descriptive placeholder in the required `seed` field; this is not the
numeric seed required by the external checker. That conflict must be resolved by
the project owner before a scored run. No actual nonce or seed is stored in the
config or checkpoint; deterministic per-step random streams are reconstructed from
the environment during resume.

For an isolated CPU smoke test, set a disposable NONCE and matching STUDENT_TAG in
the process environment and run the following with CPU PyTorch, Pillow and
Matplotlib installed. The output is synthetic and must never be submitted as real
training evidence:

```sh
python3 hw/app/ai/train/prepare.py --synthetic 8 3 --ignore-phase --data hw/app/ai/train/.smoke/data --results hw/app/ai/train/.smoke/results
python3 hw/app/ai/train/audit.py --backend fake --allow-small --data hw/app/ai/train/.smoke/data --results hw/app/ai/train/.smoke/results
python3 hw/app/ai/train/train.py train --backend fake --ignore-phase --allow-small --epochs 2 --workers 0 --data hw/app/ai/train/.smoke/data --results hw/app/ai/train/.smoke/results --work hw/app/ai/train/.smoke/work
```

CPU smoke verification passed with synthetic images and the fake backend: two
epochs, an interruption after the first epoch checkpoint, resume, and repeated
finalization. The train log has four optimizer steps and the validation log has
exactly two epoch rows; tags and UTC timestamps were checked. The fake processor
audit also passed. Real image download, real-model training and resume have not
been tested here. The existing offline audit covers real CORD annotations only,
and requires a fresh audit with the actual processor and real images.
