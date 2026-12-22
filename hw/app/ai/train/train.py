#!/usr/bin/env python3
"""ReceiptRush (id12 · Track B) - LoRA fine-tuning of Qwen/Qwen3-VL-2B-Instruct on CORD-v2 (phase `train`).

Starts from the LAB 2 reference (lesson-reference/train.py) and changes it for problem 8:
- one prompt everywhere: system + user from hw/results/train/prompt.md (PROMPT_FILE), image before text;
- target = {"items": [{"name", "qty", "price"}], "total"} as printed (textrules.target_from_cord);
- loss only on the answer tokens INCLUDING the closing <|im_end|> (prompt + image tokens are -100);
- LoRA r=8 alpha=16 on the language model q/k/v/o + gate/up/down only; vision tower and lm_head frozen;
- seed = int(sha256(NONCE)[:8], 16) from the environment only (NONCE is never printed or written);
- epochs planned from the MEASURED seconds of epoch 1 (incl. validation) so training ends ~37.5 min after
  the phase started (never past --max-minutes, default 55 < 60); schedule = warmup_steps (not warmup_ratio)
  -> constant -> linear decay over the last --decay-frac of the planned steps;
- per epoch: val loss + val_metric = total_exact_pct of greedy generations (max_new_tokens 512) on the 100
  validation receipts; exactly one val-log.csv row per epoch (deduplicated by epoch number on resume);
- checkpoint every --ckpt-every optimizer steps, written to a temp dir then swapped in (crash-safe);
  rerunning the same command resumes; train-log.csv never gets a second row for a step;
- the epoch is selected on validation only (best val_metric, then lower val_loss, then later epoch);
  the selected adapter -> weights/adapter/ + weights/adapter.tar.gz (+ .sha256), curves.png,
  train-config.json, model-card.json (schemas: FORMATS-AND-REPO.md, CONTRACT §6.5).

  echo train > ~/hw/PHASE && bash run_train.sh          # rented machine (see README.md in this folder)
  python3 train.py train --backend fake --ignore-phase ... # CPU smoke test (test_smoke.py)
  python3 train.py finalize                               # rebuild the selection outputs from the checkpoint
HF_HUB_OFFLINE is removed from the environment before transformers is imported (must not be 1 here).
"""
from __future__ import annotations

import argparse
import csv
import gzip
import hashlib
import io
import json
import math
import os
import random
import shutil
import sys
import tarfile
import time
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (BASE_MODEL, MAX_TOKENS, TRAIN_LOG_HEADER, VAL_LOG_HEADER, CsvAppender,  # noqa: E402
                    DEFAULT_IMAGE_SIZE, check_phase, default_data, default_phase_file, default_prompt_file,
                    default_results, default_work, die, env_identity, existing_dir, info, load_prompt,
                    processor_kwargs, read_csv, read_json, read_phase, replace_dir_atomic, sha256_file,
                    utc_from_ts, utc_now, write_bytes_atomic, write_json, write_text_atomic)
from textrules import parse_model_text, total_exact_pct  # noqa: E402

PROG = "train"
LORA_TARGET = r"model\.language_model\.layers\.\d+\.(self_attn\.(q|k|v|o)_proj|mlp\.(gate|up|down)_proj)"
ASSISTANT_HEADER = "<|im_start|>assistant\n"
IM_END = "<|im_end|>"
CRASH_EXIT = 75  # used only by the smoke-test crash hooks


# ----------------------------------------------------------------------------- backends

class QwenBackend:
    """Real model: transformers Qwen3VLForConditionalGeneration + PEFT LoRA on one GPU (bf16, sdpa)."""

    name = "qwen"

    def __init__(self, base_model: str, image_size: int, device: str = "cuda"):
        if os.environ.pop("HF_HUB_OFFLINE", None) not in (None, "", "0"):
            info("HF_HUB_OFFLINE was set: removed for training (TRAINING-RECIPE)", PROG)
        os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
        import torch
        from transformers import AutoProcessor
        if not torch.cuda.is_available():
            die("CUDA is not available (use --backend fake for the CPU smoke test)", prog=PROG)
        self.torch, self.base, self.device = torch, base_model, device
        self.processor = AutoProcessor.from_pretrained(base_model, **processor_kwargs(image_size))
        tok = self.processor.tokenizer
        self.im_end_id = tok.convert_tokens_to_ids(IM_END)
        self.eos_ids = [self.im_end_id, tok.convert_tokens_to_ids("<|endoftext|>")]
        self.pad_id = tok.pad_token_id if tok.pad_token_id is not None else self.eos_ids[1]

    def load_model(self, rank: int, alpha: int, dropout: float, adapter_dir=None):
        torch = self.torch
        from peft import LoraConfig, PeftModel, get_peft_model
        from transformers import Qwen3VLForConditionalGeneration
        model = Qwen3VLForConditionalGeneration.from_pretrained(self.base, dtype=torch.bfloat16,
                                                                attn_implementation="sdpa").to(self.device)
        model.config.use_cache = False
        model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})
        model.enable_input_require_grads()
        if adapter_dir is not None:
            model = PeftModel.from_pretrained(model, str(adapter_dir), is_trainable=True)
        else:
            model = get_peft_model(model, LoraConfig(r=rank, lora_alpha=alpha, lora_dropout=dropout,
                                                     target_modules=LORA_TARGET, task_type="CAUSAL_LM"))
        bad = [n for n, p in model.named_parameters() if p.requires_grad and ("visual" in n or "lm_head" in n)]
        if bad:
            die(f"vision tower / lm_head must stay frozen, trainable: {bad[:3]}", prog=PROG)
        if not any(p.requires_grad for p in model.parameters()):
            die("no trainable LoRA parameters", prog=PROG)
        return model

    def trainable(self, model):
        return [p for p in model.parameters() if p.requires_grad]

    def save_adapter(self, model, out_dir) -> None:
        model.save_pretrained(str(out_dir))

    def generate(self, model, batch, max_new_tokens: int):
        return model.generate(**batch, max_new_tokens=max_new_tokens, do_sample=False, temperature=None,
                              top_p=None, top_k=None, repetition_penalty=1.0, use_cache=True,
                              eos_token_id=self.eos_ids, pad_token_id=self.pad_id)

    def gpu_mem_mb(self) -> int:
        return int(self.torch.cuda.memory_reserved() / 2 ** 20)

    def versions(self) -> dict:
        import peft
        import transformers
        torch = self.torch
        return {"torch": torch.__version__, "transformers": transformers.__version__, "peft": peft.__version__,
                "cuda": torch.version.cuda, "gpu": torch.cuda.get_device_name(0)}


def make_backend(kind: str, base_model: str, image_size: int):
    if kind == "fake":
        from fake_backend import FakeBackend
        return FakeBackend(base_model, image_size)
    return QwenBackend(base_model, image_size)


# ----------------------------------------------------------------------------- data -> tensors

def build_messages(prompt: dict) -> list:
    return [{"role": "system", "content": prompt["system"]},
            {"role": "user", "content": [{"type": "image"}, {"type": "text", "text": prompt["user"]}]}]


def render_prompt(processor, prompt: dict) -> str:
    return processor.apply_chat_template(build_messages(prompt), tokenize=False, add_generation_prompt=True)


def load_image(path):
    from PIL import Image
    with Image.open(path) as im:
        return im.convert("RGB")


def encode_example(processor, prompt_text: str, image, target: str) -> dict:
    """prompt + target + <|im_end|> -> tensors; labels = -100 everywhere before the answer.

    The answer starts right after the LAST <|im_start|>assistant\\n header (the target never contains
    <|im_start|>), so the mask is exact even though the processor expands the image placeholder."""
    full = processor(text=[prompt_text + target + IM_END], images=[image], return_tensors="pt")
    tok = processor.tokenizer
    ids = full["input_ids"][0].tolist()
    header = tok.encode(ASSISTANT_HEADER, add_special_tokens=False)
    start_id = header[0]
    last = max(i for i, t in enumerate(ids) if t == start_id)
    if ids[last:last + len(header)] != header:
        raise ValueError("assistant header not found where expected (chat template changed?)")
    n_prompt = last + len(header)
    labels = full["input_ids"].clone()
    labels[:, :n_prompt] = -100
    out = dict(full)
    out["labels"] = labels
    out["n_prompt"] = n_prompt
    return out


def model_inputs(batch: dict, device) -> dict:
    import torch
    return {k: (v.to(device) if torch.is_tensor(v) else v) for k, v in batch.items() if k != "n_prompt"}


class TrainSet:
    """Indexable dataset of encoded training examples (used through a DataLoader so images decode in parallel)."""

    def __init__(self, processor, prompt_text: str, rows: list[dict], data_dir: Path):
        self.processor, self.prompt_text, self.rows, self.data_dir = processor, prompt_text, rows, data_dir

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, i):
        r = self.rows[i]
        return encode_example(self.processor, self.prompt_text, load_image(self.data_dir / r["image"]), r["target"])


def load_rows(data_dir: Path, prefix: str) -> list[dict]:
    path = data_dir / f"{prefix}.jsonl"
    if not path.exists():
        die(f"{path} not found: run prepare.py first (phase setup)", prog=PROG)
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    for r in rows:
        if not r["id"].startswith(prefix + "_"):
            die(f"unexpected id {r['id']} in {path}", prog=PROG)
        if r.get("image") is None:
            die(f"{path} has no images (gt-only data is for audit only)", prog=PROG)
    return rows


def check_split(rows: dict, split_path: Path, allow_small: bool, data_dir: Path) -> str:
    """The data on disk must be exactly what split.json lists (ids + image sha256)."""
    split = read_json(split_path)
    if split is None:
        die(f"{split_path} not found: prepare.py writes it", prog=PROG)
    for key in ("train", "val"):
        want = [(x["id"], x["sha256"]) for x in split[key]]
        got = [(r["id"], r["sha256"]) for r in rows[key]]
        if want != got:
            die(f"data/{key}.jsonl differs from split.json ({key})", prog=PROG)
        for row in rows[key]:
            image = (data_dir / row["image"]).resolve()
            if not image.is_relative_to(data_dir.resolve()) or not image.is_file():
                die(f"invalid image path for {row['id']}", prog=PROG)
            if sha256_file(image) != row["sha256"]:
                die(f"image hash differs from split.json for {row['id']}", prog=PROG)
    if not allow_small and (len(rows["train"]) != 800 or len(rows["val"]) != 100):
        die("expected 800 train + 100 validation receipts", prog=PROG)
    return sha256_file(split_path)


# ----------------------------------------------------------------------------- validation

def val_loss(model, backend, val_rows, prompt_text, data_dir) -> float:
    import torch
    model.eval()
    tot, n = 0.0, 0
    with torch.no_grad():
        for r in val_rows:
            b = encode_example(backend.processor, prompt_text, load_image(data_dir / r["image"]), r["target"])
            k = int((b["labels"][:, 1:] != -100).sum())
            out = model(**model_inputs(b, backend.device))
            tot += float(out.loss) * k
            n += k
    model.train()
    return tot / max(1, n)


def val_generate(model, backend, val_rows, prompt_text, data_dir, batch_size: int, max_new_tokens: int) -> list:
    """Greedy generations (temperature 0, max_new_tokens 512) -> answer via the shared parse rules."""
    import torch
    model.eval()
    tok = backend.processor.tokenizer
    old_side = tok.padding_side
    tok.padding_side = "left"
    out_rows = []
    try:
        with torch.no_grad():
            for s in range(0, len(val_rows), batch_size):
                chunk = val_rows[s:s + batch_size]
                imgs = [load_image(data_dir / r["image"]) for r in chunk]
                batch = backend.processor(text=[prompt_text] * len(chunk), images=imgs, padding=True,
                                          return_tensors="pt")
                n_in = batch["input_ids"].shape[1]
                gen = backend.generate(model, model_inputs(batch, backend.device), max_new_tokens)
                for r, row in zip(chunk, gen[:, n_in:].tolist()):
                    stop = next((i for i, t in enumerate(row) if t in backend.eos_ids), None)
                    body = row if stop is None else row[:stop]
                    ct = len(row) if stop is None else stop + 1  # vLLM counts the stop token too
                    text = tok.decode(body, skip_special_tokens=True)
                    out_rows.append({"id": r["id"], "text": text, "completion_tokens": ct,
                                     "answer": parse_model_text(text, [], ct), "truth": r["truth"]})
    finally:
        tok.padding_side = old_side
        model.train()
    return out_rows


# ----------------------------------------------------------------------------- schedule + plan

def lr_at(step: int, base_lr: float, warmup: int, plan: dict) -> float:
    """lr for optimizer step `step` (1-based): linear warmup -> constant -> linear decay (once planned)."""
    if warmup > 0 and step <= warmup:
        return base_lr * step / warmup
    total, decay = plan.get("total_steps"), plan.get("decay_steps") or 0
    if not total or decay <= 0 or step <= total - decay:
        return base_lr
    return base_lr * max(0, total - step + 1) / decay


def decay_steps_for(total: int, done: int, frac: float) -> int:
    return max(0, min(int(round(frac * total)), total - done))


def plan_epochs(epoch1_s: float, elapsed_s: float, a, spe: int) -> dict:
    """Number of epochs from the measured epoch-1 time so the run ends near --target-minutes."""
    target, hard, reserve = a.target_minutes * 60, a.max_minutes * 60, a.reserve_seconds
    e = 1 + max(0, round((target - elapsed_s - reserve) / max(epoch1_s, 1e-6)))  # nearest to the target
    e = max(1, min(e, a.max_epochs))
    while e > 1 and elapsed_s + (e - 1) * epoch1_s + reserve > hard:
        e -= 1
    if e < a.min_epochs and elapsed_s + (a.min_epochs - 1) * epoch1_s + reserve <= hard:
        e = min(a.min_epochs, a.max_epochs)
    total = e * spe
    return {"mode": "auto", "epochs": e, "total_steps": total, "decay_steps": decay_steps_for(total, spe, a.decay_frac),
            "measured_epoch1_seconds": round(epoch1_s, 1), "planned_at_elapsed_seconds": round(elapsed_s, 1),
            "projected_end_minutes": round((elapsed_s + (e - 1) * epoch1_s) / 60, 1),
            "target_minutes": a.target_minutes, "max_minutes": a.max_minutes}


# ----------------------------------------------------------------------------- checkpoint

def save_ckpt(work: Path, backend, model, opt, state: dict) -> None:
    import torch
    tmp = work / "ckpt.tmp"
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir(parents=True)
    backend.save_adapter(model, tmp / "adapter")
    # Random streams are reconstructed per step from the environment; do not persist seed/RNG state.
    torch.save({"opt": opt.state_dict()}, tmp / "optim.pt")
    (tmp / "state.json").write_text(json.dumps(state, indent=1), encoding="utf-8")
    replace_dir_atomic(tmp, work / "ckpt")


def save_epoch_adapter(work: Path, backend, model, epoch: int) -> None:
    tmp = work / "epochs" / f"epoch_{epoch}.tmp"
    shutil.rmtree(tmp, ignore_errors=True)
    backend.save_adapter(model, tmp)
    replace_dir_atomic(tmp, work / "epochs" / f"epoch_{epoch}")


def config_fingerprint(cfg: dict) -> str:
    return hashlib.sha256(json.dumps(cfg, sort_keys=True).encode()).hexdigest()[:16]


def recover_log(path: Path, header: list[str], key: str, committed: int, tag: str) -> None:
    """Roll back uncheckpointed rows and reject malformed, duplicate, or foreign log entries."""
    if not path.exists():
        return
    from datetime import datetime, timezone
    with path.open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != header:
            raise ValueError(f"invalid CSV header in {path}")
        rows = list(reader)
    previous = 0
    keep = []
    for row in rows:
        if None in row or any(row.get(k) in (None, "") for k in header):
            raise ValueError(f"incomplete CSV row in {path}")
        ts = datetime.fromisoformat(row["ts_utc"].replace("Z", "+00:00"))
        if row["tag"] != tag or not row["ts_utc"].endswith("Z") or ts.utcoffset() != timezone.utc.utcoffset(ts):
            raise ValueError(f"invalid tag or UTC timestamp in {path}")
        number = int(row[key])
        if number != previous + 1:
            raise ValueError(f"duplicate or missing {key} in {path}")
        previous = number
        if number <= committed:
            keep.append(row)
    if len(keep) != len(rows):
        buf = io.StringIO(newline="")
        writer = csv.DictWriter(buf, fieldnames=header, lineterminator="\n")
        writer.writeheader()
        writer.writerows(keep)
        write_text_atomic(path, buf.getvalue())
        info(f"rolled back {len(rows) - len(keep)} uncheckpointed rows in {path.name}", PROG)


def verify_completed_logs(out: Path, state: dict, tag: str) -> None:
    """Check the evidence again when rebuilding already completed outputs."""
    recover_log(out / "train-log.csv", TRAIN_LOG_HEADER, "step", state["step"], tag)
    recover_log(out / "val-log.csv", VAL_LOG_HEADER, "epoch", state["epochs_done"], tag)
    if (len(read_csv(out / "train-log.csv")) != state["step"] or
            len(read_csv(out / "val-log.csv")) != state["epochs_done"]):
        die("log row counts do not match the completed optimizer steps and epochs", prog=PROG)


# ----------------------------------------------------------------------------- outputs

def fmt_metric(v) -> str:
    return "" if v is None else f"{v:.1f}"


def select_best(val_hist: list) -> dict:
    """Validation only: highest val_metric, then lowest val_loss, then the later epoch."""
    return max(val_hist, key=lambda v: (v["val_metric"] if v["val_metric"] is not None else -1.0,
                                        -v["val_loss"], v["epoch"]))


def tar_adapter(src: Path, dest: Path) -> None:
    """Reproducible adapter.tar.gz (sorted names, mtime 0, uid/gid 0) -> same bytes for the same adapter."""
    buf = io.BytesIO()
    with gzip.GzipFile(filename="", mode="wb", fileobj=buf, mtime=0) as gz:
        with tarfile.open(fileobj=gz, mode="w", format=tarfile.GNU_FORMAT) as tar:
            names = sorted(p for p in src.rglob("*") if p.is_file())
            for p in names:
                ti = tarfile.TarInfo("adapter/" + p.relative_to(src).as_posix())
                ti.size, ti.mtime, ti.mode, ti.uid, ti.gid, ti.uname, ti.gname = p.stat().st_size, 0, 0o644, 0, 0, "", ""
                with open(p, "rb") as f:
                    tar.addfile(ti, f)
    write_bytes_atomic(dest, buf.getvalue())


def plot_curves(train_rows: list, val_hist: list, best_epoch, path: Path, title: str, n_val: int) -> None:
    """Two panels (one y-axis each): loss per step + val loss per epoch · val total_exact_pct per epoch."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    surface, ink, ink2, grid = "#fcfcfb", "#0b0b0b", "#52514e", "#e4e3df"
    c_train, c_val = "#2a78d6", "#eb6834"  # dataviz reference palette slots 1-2 (validated, light surface)
    xs = [float(r["epoch"]) for r in train_rows]
    ys = [float(r["train_loss"]) for r in train_rows]
    w = 10
    ma = [sum(ys[max(0, i - w + 1):i + 1]) / len(ys[max(0, i - w + 1):i + 1]) for i in range(len(ys))]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.8), gridspec_kw={"width_ratios": [1.6, 1]})
    fig.patch.set_facecolor(surface)
    for ax in (ax1, ax2):
        ax.set_facecolor(surface)
        ax.grid(color=grid, lw=0.8)
        ax.set_axisbelow(True)
        for s in ("top", "right"):
            ax.spines[s].set_visible(False)
        for s in ("left", "bottom"):
            ax.spines[s].set_color(grid)
        ax.tick_params(colors=ink2)
        ax.set_xlabel("epoch", color=ink2)
    ax1.plot(xs, ys, color=c_train, lw=0.8, alpha=0.35, label="train loss (per optimizer step)")
    ax1.plot(xs, ma, color=c_train, lw=2, label=f"train loss ({w}-step moving average)")
    vx = [v["epoch"] for v in val_hist]
    ax1.plot(vx, [v["val_loss"] for v in val_hist], "o-", color=c_val, lw=2, ms=8,
             markeredgecolor=surface, markeredgewidth=2, label=f"validation loss ({n_val} receipts)")
    ax1.set_ylabel("cross-entropy (answer tokens + <|im_end|>)", color=ink2)
    ax1.set_ylim(bottom=0)
    ax1.legend(frameon=False, labelcolor=ink, fontsize=9)
    ax1.set_title("Loss", color=ink, loc="left", fontsize=12)
    vm = [v["val_metric"] if v["val_metric"] is not None else float("nan") for v in val_hist]
    ax2.plot(vx, vm, "o-", color=c_val, lw=2, ms=8, markeredgecolor=surface, markeredgewidth=2)
    for v in val_hist:
        if v["epoch"] == best_epoch and v["val_metric"] is not None:
            ax2.annotate(f"selected: epoch {v['epoch']} · {v['val_metric']:.1f}%", (v["epoch"], v["val_metric"]),
                         textcoords="offset points", xytext=(0, 12), ha="center", color=ink, fontsize=9)
    ax2.set_ylim(0, 105)
    ax2.set_ylabel("total_exact_pct (%)", color=ink2)
    ax2.set_title("Validation total_exact_pct (greedy, max_tokens 512)", color=ink, loc="left", fontsize=12)
    for ax in (ax1, ax2):
        if vx:
            ax.set_xticks(range(0, max(vx) + 1))
    fig.suptitle(title, color=ink, fontsize=12)
    fig.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=130, facecolor=surface, metadata={"Software": None})
    plt.close(fig)
    write_bytes_atomic(path, buf.getvalue())


def train_config(a, ident: dict, state: dict, backend_name: str, selected) -> dict:
    plan = state["plan"]
    return {
        "tag": ident["tag"], "base_model": a.base_model, "method": "lora", "seed": ident["seed"],
        "epochs": state.get("epochs_done") if state.get("done") else plan.get("epochs"),
        "batch_size": 1, "learning_rate": a.lr, "image_size": a.image_size, "lora_rank": a.rank, "gpus": 1,
        "selected_checkpoint": selected,
        "lora_alpha": a.alpha, "lora_dropout": a.dropout, "lora_target_modules": LORA_TARGET,
        "grad_accum": a.grad_accum, "effective_batch": a.grad_accum, "warmup_steps": a.warmup_steps,
        "lr_schedule": f"linear warmup {a.warmup_steps} steps -> constant -> linear decay over the last "
                       f"{a.decay_frac:.0%} of planned steps", "optimizer": "AdamW (weight_decay 0, grad clip 1.0)",
        "max_tokens": MAX_TOKENS, "processor_kwargs": processor_kwargs(a.image_size),
        "loss": "answer tokens + <|im_end|> only (prompt + image tokens masked to -100)",
        "selection": "validation only: max val_metric (total_exact_pct), then min val_loss, then later epoch",
        "epoch_plan": plan, "steps_per_epoch": state["steps_per_epoch"],
        "train_examples": state["n_train"], "val_examples": state["n_val"],
        "dataset": "naver-clova-ix/cord-v2 (train + validation only; test never used)",
        "prompt_sha256": state["prompt_sha256"], "split_sha256": state["split_sha256"],
        "backend": backend_name, "versions": state.get("versions", {}),
    }


def finalize(a, ident: dict, state: dict, backend_name: str) -> None:
    out = a.results / "train"
    val_hist = state["history"]["val"]
    if not val_hist:
        die("no finished epoch to select from", prog=PROG)
    best = select_best(val_hist)
    sel = f"epoch_{best['epoch']}"
    src = existing_dir(a.work / "epochs" / sel)
    if src is None:
        die(f"adapter of {sel} not found under {a.work / 'epochs'}", prog=PROG)
    weights = out / "weights"
    tmp = weights / "adapter.tmp"
    shutil.rmtree(tmp, ignore_errors=True)
    shutil.copytree(src, tmp)
    replace_dir_atomic(tmp, weights / "adapter")
    tar_path = weights / "adapter.tar.gz"
    tar_adapter(weights / "adapter", tar_path)
    sha, size = sha256_file(tar_path), tar_path.stat().st_size
    write_text_atomic(weights / "adapter.tar.gz.sha256", f"{sha}  adapter.tar.gz\n")
    write_json(out / "train-config.json", train_config(a, ident, state, backend_name, sel))
    old = read_json(out / "model-card.json", {}) or {}
    card = {"tag": ident["tag"], "base_model": a.base_model, "train_seconds": round(state["train_seconds"], 1),
            "best_epoch": best["epoch"], "files": [{"name": "adapter.tar.gz", "sha256": sha, "bytes": size}],
            "vllm_version": os.environ.get("VLLM_VERSION") or old.get("vllm_version"),
            "selected_checkpoint": sel, "val_metric": best["val_metric"], "val_loss": round(best["val_loss"], 6),
            "epochs_trained": state["epochs_done"], "method": "lora", "lora_rank": a.rank, "lora_alpha": a.alpha,
            "image_size": a.image_size, "processor_kwargs": processor_kwargs(a.image_size), "max_tokens": MAX_TOKENS,
            "adapter_dir": str(weights / "adapter")}
    write_json(out / "model-card.json", card)
    plot_curves(read_csv(out / "train-log.csv"), val_hist, best["epoch"], out / "curves.png",
                f"{a.base_model} + LoRA (r={a.rank}, alpha={a.alpha}) on CORD-v2 · {ident['tag']}", state["n_val"])
    info(f"selected {sel} (val total_exact_pct {fmt_metric(best['val_metric'])} · val_loss {best['val_loss']:.4f})"
         f" · adapter.tar.gz sha256 {sha} ({size:,} bytes)", PROG)


# ----------------------------------------------------------------------------- main loop

def phase_start(a) -> float:
    """Seconds since epoch when phase `train` began (mtime of ~/hw/PHASE); process start off the rented box."""
    if not a.ignore_phase and read_phase(a.phase_file) == "train":
        return Path(a.phase_file).stat().st_mtime
    return time.time()


def cmd_train(a) -> int:
    ident = env_identity(PROG)
    check_phase(a.phase_file, {"train"}, a.ignore_phase, PROG)
    t_phase = phase_start(a)
    import torch

    out = a.results / "train"
    prompt = load_prompt(a.prompt_file)
    prompt_sha = sha256_file(a.prompt_file)
    rows = {"train": load_rows(a.data, "train"), "val": load_rows(a.data, "val")}
    split_sha = check_split(rows, out / "split.json", a.allow_small, a.data)
    random.seed(ident["seed"])
    torch.manual_seed(ident["seed"])
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(ident["seed"])

    cfg = {"seed": ident["seed"], "base": a.base_model, "lr": a.lr, "rank": a.rank, "alpha": a.alpha,
           "dropout": a.dropout, "accum": a.grad_accum, "warmup": a.warmup_steps, "image_size": a.image_size,
           "prompt": prompt_sha, "split": split_sha, "epochs": a.epochs, "backend": a.backend}
    fp = config_fingerprint(cfg)
    ck = existing_dir(a.work / "ckpt")
    state = read_json(ck / "state.json") if ck is not None else None
    if state is not None and state.get("fingerprint") != fp:
        die(f"checkpoint in {a.work} belongs to a different configuration; move it away to start fresh", prog=PROG)
    if state is not None and state.get("done"):
        # Finalization must not silently accept damaged or duplicated evidence on rerun.
        verify_completed_logs(out, state, ident["tag"])
        info("training already finished: rebuilding the selection outputs only", PROG)
        finalize(a, ident, state, a.backend)
        return 0

    backend = make_backend(a.backend, a.base_model, a.image_size)
    prompt_text = render_prompt(backend.processor, prompt)
    model = backend.load_model(a.rank, a.alpha, a.dropout, adapter_dir=(ck / "adapter") if state else None)
    params = backend.trainable(model)
    opt = torch.optim.AdamW(params, lr=a.lr, weight_decay=0.0)
    n_train, n_val = len(rows["train"]), len(rows["val"])
    spe = math.ceil(n_train / a.grad_accum)
    if state is None:
        plan = {"mode": "auto", "epochs": None, "total_steps": None, "decay_steps": 0}
        if a.epochs:
            total = a.epochs * spe
            plan = {"mode": "manual", "epochs": a.epochs, "total_steps": total,
                    "decay_steps": decay_steps_for(total, 0, a.decay_frac)}
        state = {"fingerprint": fp, "step": 0, "epochs_done": 0, "plan": plan, "steps_per_epoch": spe,
                 "n_train": n_train, "n_val": n_val, "train_seconds": 0.0, "epoch_seconds": {},
                 "history": {"val": []}, "done": False, "prompt_sha256": prompt_sha, "split_sha256": split_sha,
                 "versions": backend.versions()}
        info(f"new run · {n_train} train / {n_val} val · {spe} optimizer steps per epoch · "
             f"trainable params {sum(p.numel() for p in params):,} · plan {plan['mode']}", PROG)
    else:
        st = torch.load(ck / "optim.pt", weights_only=False)
        opt.load_state_dict(st["opt"])
        info(f"RESUME from optimizer step {state['step']} (epochs done {state['epochs_done']})", PROG)
    write_json(out / "train-config.json", train_config(a, ident, state, a.backend, None))

    recover_log(out / "train-log.csv", TRAIN_LOG_HEADER, "step", state["step"], ident["tag"])
    recover_log(out / "val-log.csv", VAL_LOG_HEADER, "epoch", state["epochs_done"], ident["tag"])
    tlog = CsvAppender(out / "train-log.csv", TRAIN_LOG_HEADER)
    vlog = CsvAppender(out / "val-log.csv", VAL_LOG_HEADER)
    logged_steps = max([int(r["step"]) for r in read_csv(out / "train-log.csv")], default=0)
    logged_epochs = {int(r["epoch"]) for r in read_csv(out / "val-log.csv")}

    def flush_val_rows():
        """Append the val-log row of every finished epoch exactly once (epoch number = key)."""
        for v in state["history"]["val"]:
            if v["epoch"] not in logged_epochs:
                vlog.write([ident["tag"], v["ts_utc"], v["epoch"], v["step"], f"{v['val_loss']:.6f}",
                            fmt_metric(v["val_metric"])])
                logged_epochs.add(v["epoch"])

    flush_val_rows()  # a crash between the epoch checkpoint and its log row is repaired here
    trainset = TrainSet(backend.processor, prompt_text, rows["train"], a.data)
    mark = time.time()
    steps_this_run = 0

    def account():
        nonlocal mark
        now = time.time()
        dt = now - mark
        mark = now
        state["train_seconds"] += dt
        key = str(state["epochs_done"] + 1)
        state["epoch_seconds"][key] = state["epoch_seconds"].get(key, 0.0) + dt

    model.train()
    while True:
        plan = state["plan"]
        e_idx = state["epochs_done"]  # 0-based index of the epoch to run
        if plan["epochs"] is not None and e_idx >= plan["epochs"]:
            break
        if e_idx >= 1 and state["step"] == e_idx * spe:  # never abandon a partially completed epoch
            est = max(state["epoch_seconds"].values())
            elapsed = time.time() - t_phase
            if elapsed + est + a.reserve_seconds > a.max_minutes * 60:
                info(f"time guard: {elapsed / 60:.1f} min elapsed + {est / 60:.1f} min/epoch would pass "
                     f"{a.max_minutes} min -> stop after epoch {e_idx}", PROG)
                plan.update(epochs=e_idx, stopped_early=True)
                break
        order = list(range(n_train))
        random.Random(ident["seed"] + e_idx).shuffle(order)  # same order after a resume
        begin = (state["step"] - e_idx * spe) * a.grad_accum
        sub = order[begin:]
        loader = torch.utils.data.DataLoader(torch.utils.data.Subset(trainset, sub), batch_size=None,
                                             shuffle=False, num_workers=a.workers,
                                             prefetch_factor=4 if a.workers else None)
        it = iter(loader)
        n_steps_left = spe - (state["step"] - e_idx * spe)
        for _ in range(n_steps_left):
            batches = [next(it) for _ in range(min(a.grad_accum, n_train - (state["step"] - e_idx * spe) * a.grad_accum))]
            ntok = [int((b["labels"][:, 1:] != -100).sum()) for b in batches]
            step = state["step"] + 1
            # Reconstruct dropout's random stream on resume without storing the seed or RNG state.
            step_seed = (ident["seed"] + step) % (2 ** 32)
            torch.manual_seed(step_seed)
            if backend.name == "qwen":
                torch.cuda.manual_seed_all(step_seed)
            lr = lr_at(step, a.lr, a.warmup_steps, state["plan"])
            for g in opt.param_groups:
                g["lr"] = lr
            loss_sum = 0.0
            for b, k in zip(batches, ntok):  # token-weighted mean over the accumulated receipts
                o = model(**model_inputs(b, backend.device))
                (o.loss * k / sum(ntok)).backward()
                loss_sum += float(o.loss.detach()) * k
            torch.nn.utils.clip_grad_norm_(params, 1.0)
            opt.step()
            opt.zero_grad(set_to_none=True)
            state["step"] = step
            steps_this_run += 1
            if step > logged_steps:
                tlog.write([ident["tag"], utc_now(), step, f"{step / spe:.4f}", f"{loss_sum / sum(ntok):.6f}",
                            f"{lr:.6e}", backend.gpu_mem_mb()])
                logged_steps = step
            if step % 10 == 0:
                info(f"epoch {e_idx + 1} step {step} loss {loss_sum / sum(ntok):.4f} lr {lr:.2e} "
                     f"· {(time.time() - t_phase) / 60:.1f} min since phase start", PROG)
            end_of_epoch = step == (e_idx + 1) * spe
            if not end_of_epoch and step % a.ckpt_every == 0:
                account()
                save_ckpt(a.work, backend, model, opt, state)
            if a.crash_after_steps and steps_this_run >= a.crash_after_steps:
                info(f"crash hook: exiting after {steps_this_run} steps (smoke test)", PROG)
                return CRASH_EXIT
        del it, loader

        # ---- end of epoch: validation (loss + greedy total_exact_pct), epoch adapter, checkpoint, log row
        epoch = e_idx + 1
        vl = val_loss(model, backend, rows["val"], prompt_text, a.data)
        gens = val_generate(model, backend, rows["val"], prompt_text, a.data, a.gen_batch, MAX_TOKENS)
        vm = total_exact_pct([g["answer"] for g in gens], [g["truth"] for g in gens])
        trunc = sum(1 for g in gens if g["completion_tokens"] >= MAX_TOKENS)
        write_text_atomic(a.work / "val_generations" / f"epoch_{epoch}.jsonl",
                          "".join(json.dumps(g, ensure_ascii=False) + "\n" for g in gens))
        save_epoch_adapter(a.work, backend, model, epoch)
        account()  # before epochs_done moves on: this time belongs to `epoch`
        state["history"]["val"].append({"epoch": epoch, "step": state["step"], "val_loss": vl, "val_metric": vm,
                                        "ts_utc": utc_now(), "truncated": trunc})
        state["epochs_done"] = epoch
        if plan["mode"] == "auto" and plan["epochs"] is None:
            state["plan"] = plan_epochs(state["epoch_seconds"]["1"], time.time() - t_phase, a, spe)
            info(f"epoch 1 took {state['epoch_seconds']['1'] / 60:.1f} min -> planned {state['plan']['epochs']} "
                 f"epochs, projected end {state['plan']['projected_end_minutes']} min after phase start", PROG)
            write_json(out / "train-config.json", train_config(a, ident, state, a.backend, None))
        save_ckpt(a.work, backend, model, opt, state)
        if a.crash_after_epoch_ckpt and epoch == a.crash_after_epoch_ckpt:
            info("crash hook: exiting between the epoch checkpoint and its val-log row (smoke test)", PROG)
            return CRASH_EXIT
        flush_val_rows()
        info(f"VAL epoch {epoch}: val_loss {vl:.4f} · total_exact_pct {fmt_metric(vm)} · truncated {trunc}", PROG)

    state["done"] = True
    state["plan"]["epochs"] = state["epochs_done"]
    save_ckpt(a.work, backend, model, opt, state)
    tlog.close()
    vlog.close()
    recover_log(out / "train-log.csv", TRAIN_LOG_HEADER, "step", state["step"], ident["tag"])
    recover_log(out / "val-log.csv", VAL_LOG_HEADER, "epoch", state["epochs_done"], ident["tag"])
    if len(read_csv(out / "train-log.csv")) != state["step"] or len(read_csv(out / "val-log.csv")) != state["epochs_done"]:
        die("log row counts do not match the completed optimizer steps and epochs", prog=PROG)
    finalize(a, ident, state, a.backend)
    info(f"done · {state['epochs_done']} epochs · {state['train_seconds'] / 60:.1f} min of training · "
         f"{(time.time() - t_phase) / 60:.1f} min since phase start", PROG)
    return 0


def cmd_finalize(a) -> int:
    ident = env_identity(PROG)
    ck = existing_dir(a.work / "ckpt")
    state = read_json(ck / "state.json") if ck is not None else None
    if state is None:
        die(f"no checkpoint in {a.work}", prog=PROG)
    if not state.get("done"):
        die("training has not finished; rerun `train.py train` to resume it", prog=PROG)
    verify_completed_logs(a.results / "train", state, ident["tag"])
    finalize(a, ident, state, a.backend)
    return 0


def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["train", "finalize"])
    ap.add_argument("--backend", choices=["qwen", "fake"], default="qwen")
    ap.add_argument("--base-model", default=os.environ.get("BASE_MODEL", BASE_MODEL))
    ap.add_argument("--data", type=Path, default=default_data())
    ap.add_argument("--results", type=Path, default=default_results())
    ap.add_argument("--work", type=Path, default=default_work(), help="checkpoints + epoch adapters (not committed)")
    ap.add_argument("--prompt-file", type=Path, default=default_prompt_file())
    ap.add_argument("--phase-file", type=Path, default=default_phase_file())
    ap.add_argument("--ignore-phase", action="store_true", help="local / smoke runs only")
    ap.add_argument("--image-size", type=int, default=int(os.environ.get("IMAGE_SIZE", DEFAULT_IMAGE_SIZE)))
    ap.add_argument("--rank", type=int, default=8)
    ap.add_argument("--alpha", type=int, default=16)
    ap.add_argument("--dropout", type=float, default=0.05)
    ap.add_argument("--lr", type=float, default=2e-4)
    ap.add_argument("--grad-accum", type=int, default=4)
    ap.add_argument("--warmup-steps", type=int, default=10)
    ap.add_argument("--decay-frac", type=float, default=0.3)
    ap.add_argument("--epochs", type=int, default=0, help="fixed epochs (0 = plan from the measured epoch 1)")
    ap.add_argument("--target-minutes", type=float, default=37.5, help="planned end, minutes after phase start")
    ap.add_argument("--max-minutes", type=float, default=55.0, help="hard stop, minutes after phase start (< 60)")
    ap.add_argument("--reserve-seconds", type=float, default=90.0, help="kept free for finalize")
    ap.add_argument("--min-epochs", type=int, default=2)
    ap.add_argument("--max-epochs", type=int, default=10)
    ap.add_argument("--ckpt-every", type=int, default=25, help="optimizer steps between checkpoints")
    ap.add_argument("--gen-batch", type=int, default=1, help="batch size of the validation generations")
    ap.add_argument("--workers", type=int, default=4, help="DataLoader workers decoding training images")
    ap.add_argument("--allow-small", action="store_true", help="smoke test: accept fewer than 800/100 receipts")
    ap.add_argument("--crash-after-steps", type=int, default=0, help=argparse.SUPPRESS)
    ap.add_argument("--crash-after-epoch-ckpt", type=int, default=0, help=argparse.SUPPRESS)
    return ap


def main(argv=None) -> int:
    a = build_parser().parse_args(argv)
    if a.max_minutes >= 60:
        die("--max-minutes must stay below 60 (phase train limit)", prog=PROG)
    if a.target_minutes > a.max_minutes:
        die("--target-minutes must not exceed --max-minutes", prog=PROG)
    return cmd_train(a) if a.cmd == "train" else cmd_finalize(a)


if __name__ == "__main__":
    sys.exit(main())
