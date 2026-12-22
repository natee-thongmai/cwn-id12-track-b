"""Shared helpers for the ReceiptRush (id12 · Track B) training scripts.

Identity comes from the environment only (CONTRACT §2.2): NONCE is read here, turned into SEED and
checked against STUDENT_TAG, and its value never leaves this module (never printed, never written).
"""
from __future__ import annotations

import csv
import hashlib
import json
import os
import re
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

BASE_MODEL = "Qwen/Qwen3-VL-2B-Instruct"
TAG_RE = re.compile(r"^hw-12b-[a-z0-9]{6}$")
TAG_PREFIX = "hw-12b-"
MAX_TOKENS = 512
DEFAULT_IMAGE_SIZE = 1024
MIN_PIXELS = 65536  # Qwen3-VL preprocessor_config.json size.shortest_edge (kept as shipped)

TRAIN_LOG_HEADER = ["tag", "ts_utc", "step", "epoch", "train_loss", "lr", "gpu_mem_mb"]
VAL_LOG_HEADER = ["tag", "ts_utc", "epoch", "step", "val_loss", "val_metric"]

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[3]  # hw/app/ai/train -> repo root
REPO_PROMPT = REPO_ROOT / "hw" / "results" / "train" / "prompt.md"


def info(msg: str, prog: str = "train") -> None:
    print(f"[{prog}] {msg}", flush=True)


def die(msg: str, code: int = 2, prog: str = "train"):
    print(f"[{prog}] ERROR: {msg}", file=sys.stderr, flush=True)
    raise SystemExit(code)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def utc_from_ts(ts: float) -> str:
    return datetime.fromtimestamp(ts, timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


# ----------------------------------------------------------------------------- atomic files

def write_bytes_atomic(path, data: bytes) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    with open(tmp, "wb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def write_text_atomic(path, text: str) -> bool:
    """Atomic write (.tmp + rename); an identical existing file is left untouched (no new mtime)."""
    path = Path(path)
    data = text.encode("utf-8")
    if path.exists() and path.read_bytes() == data:
        return False
    write_bytes_atomic(path, data)
    return True


def write_json(path, obj) -> bool:
    return write_text_atomic(path, json.dumps(obj, ensure_ascii=False, indent=2) + "\n")


def read_json(path, default=None):
    path = Path(path)
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def replace_dir_atomic(src_tmp: Path, dst: Path) -> None:
    """Move a fully written directory into place; a crash leaves either the old or the new copy."""
    dst = Path(dst)
    old = dst.with_name(dst.name + ".old")
    # A previous interruption can leave only .old. Restore it before touching it:
    # deleting it first would destroy the last checkpoint if interrupted again.
    if not dst.exists() and old.exists():
        os.replace(old, dst)
    elif dst.exists() and old.exists():
        shutil.rmtree(old)
    if dst.exists():
        os.replace(dst, old)
    os.replace(src_tmp, dst)
    shutil.rmtree(old, ignore_errors=True)


def existing_dir(dst: Path):
    """The directory written by replace_dir_atomic, or its .old copy if a crash hit between renames."""
    dst = Path(dst)
    if dst.exists():
        return dst
    old = dst.with_name(dst.name + ".old")
    return old if old.exists() else None


def read_csv(path) -> list[dict]:
    path = Path(path)
    if not path.exists():
        return []
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


class CsvAppender:
    """Append-only CSV log: header once, one flushed line per row (the recorder hashes it while running)."""

    def __init__(self, path, header: list[str]):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        new = not self.path.exists() or self.path.stat().st_size == 0
        if not new:
            with open(self.path, encoding="utf-8") as f:
                first = f.readline().strip()
            if first != ",".join(header):
                die(f"{self.path} has header {first!r}, expected {','.join(header)!r}")
        self.f = open(self.path, "a", newline="", encoding="utf-8")
        self.w = csv.writer(self.f, lineterminator="\n")
        if new:
            self.w.writerow(header)
            self.f.flush()

    def write(self, row: list) -> None:
        self.w.writerow(row)
        self.f.flush()
        os.fsync(self.f.fileno())

    def close(self) -> None:
        self.f.close()


# ----------------------------------------------------------------------------- paths + phase

def env_path(name: str, default: str) -> Path:
    return Path(os.environ.get(name, default)).expanduser()


def default_results() -> Path:
    return env_path("HW_RESULTS", "~/hw/results")


def default_data() -> Path:
    return env_path("HW_DATA", "~/hw/data/cord-v2")


def default_work() -> Path:
    return env_path("HW_WORK", "~/hw/work/train")


def default_phase_file() -> Path:
    return env_path("HW_PHASE_FILE", "~/hw/PHASE")


def default_prompt_file() -> Path:
    p = os.environ.get("PROMPT_FILE")
    if p:
        return Path(p).expanduser()
    rented = Path("~/hw/results/train/prompt.md").expanduser()
    return rented if rented.exists() else REPO_PROMPT


def read_phase(phase_file) -> str | None:
    pf = Path(phase_file)
    if not pf.exists():
        return None
    return pf.read_text(encoding="utf-8").strip()


def check_phase(phase_file, allowed: set[str], ignore: bool, prog: str) -> None:
    if ignore:
        info("phase check skipped (--ignore-phase: local / smoke run only)", prog)
        return
    phase = read_phase(phase_file)
    want = " | ".join(sorted(allowed))
    if phase is None:
        die(f"{phase_file} not found: run `echo {sorted(allowed)[0]} > {phase_file}` first "
            f"(or --ignore-phase off the rented machine)", prog=prog)
    if phase not in allowed:
        die(f"phase is '{phase}' but this step must run in phase {want}", prog=prog)


# ----------------------------------------------------------------------------- identity (env only)

def seed_from_nonce(nonce: str) -> int:
    return int(hashlib.sha256(nonce.encode()).hexdigest()[:8], 16)


def env_identity(prog: str = "train") -> dict:
    """{"tag", "seed"} from NONCE + STUDENT_TAG in the environment. Stops when they do not match."""
    nonce = os.environ.get("NONCE", "").strip()
    tag = os.environ.get("STUDENT_TAG", "").strip()
    if not nonce:
        die("NONCE is not set in the environment (SEED = int(sha256(NONCE)[:8], 16) needs it)", prog=prog)
    if not re.fullmatch(r"[a-z0-9]{12}", nonce):
        die("NONCE must be 12 characters a-z 0-9 (value not shown)", prog=prog)
    if not TAG_RE.match(tag):
        die("STUDENT_TAG must match ^hw-12b-[a-z0-9]{6}$", prog=prog)
    if tag != TAG_PREFIX + nonce[:6]:
        die("STUDENT_TAG != 'hw-12b-' + first 6 characters of NONCE", prog=prog)
    seed = seed_from_nonce(nonce)
    seed_env = os.environ.get("SEED", "").strip()
    if seed_env and seed_env != str(seed):
        die("SEED in the environment differs from int(sha256(NONCE)[:8], 16)", prog=prog)
    return {"tag": tag, "seed": seed}


# ----------------------------------------------------------------------------- prompt.md (CONTRACT §6.6)

def _block(lines: list[str], name: str):
    opener = "```" + name
    for i, line in enumerate(lines):
        if line == opener:
            body = []
            for line2 in lines[i + 1:]:
                if line2 == "```":
                    return "\n".join(body)
                body.append(line2)
            return None  # unterminated block
    return None


def load_prompt(path) -> dict:
    """{"system", "user"} = text between the first ```system / ```user line and the next ``` line."""
    text = Path(path).read_text(encoding="utf-8").replace("\r\n", "\n")
    lines = text.split("\n")
    system, user = _block(lines, "system"), _block(lines, "user")
    if system is None or user is None:
        raise ValueError(f"{path}: needs a ```system block and a ```user block (CONTRACT §6.6)")
    return {"system": system, "user": user}


def processor_kwargs(image_size: int) -> dict:
    """The single image-size knob (D19): max_pixels = IMAGE_SIZE², min_pixels as shipped by Qwen."""
    return {"size": {"longest_edge": int(image_size) * int(image_size), "shortest_edge": MIN_PIXELS}}


def smart_resize(height: int, width: int, factor: int = 32, min_pixels: int = MIN_PIXELS,
                 max_pixels: int = DEFAULT_IMAGE_SIZE ** 2) -> tuple[int, int]:
    """Qwen2-VL image resize rule (h, w multiples of factor, area within [min_pixels, max_pixels])."""
    import math
    if max(height, width) / max(1, min(height, width)) > 200:
        raise ValueError("aspect ratio > 200")
    h_bar = max(factor, round(height / factor) * factor)
    w_bar = max(factor, round(width / factor) * factor)
    if h_bar * w_bar > max_pixels:
        beta = math.sqrt((height * width) / max_pixels)
        h_bar = max(factor, math.floor(height / beta / factor) * factor)
        w_bar = max(factor, math.floor(width / beta / factor) * factor)
    elif h_bar * w_bar < min_pixels:
        beta = math.sqrt(min_pixels / (height * width))
        h_bar = math.ceil(height * beta / factor) * factor
        w_bar = math.ceil(width * beta / factor) * factor
    return h_bar, w_bar
