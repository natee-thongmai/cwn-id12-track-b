#!/usr/bin/env python3
"""ReceiptRush (id12 · Track B) - pre-training audit with the processor / tokenizer only (no model weights).

Checks, written to <results>/train/AUDIT.md (exit 1 if any check fails):
  1. chat template: system -> user (image placeholder BEFORE the text) -> "<|im_start|>assistant\\n", no <think>
  2. loss mask: prompt + image tokens are -100, the answer tokens AND the closing <|im_end|> are in the loss,
     the prompt-only encoding is an exact prefix, image placeholder count = image grid
  3. answer length: tokens of target + <|im_end|> (= completion_tokens incl. the stop token) < 512 for every
     train + validation receipt
  4. image size: processor max_pixels = IMAGE_SIZE², vision tokens per receipt, longest full sequence
  5. targets parse back (shared rules) to exactly the CORD truth · 6. ids / counts / no `test`

Backends:
  transformers  AutoProcessor.from_pretrained(Qwen/Qwen3-VL-2B-Instruct, size=...)   (rented machine, phase setup)
  offline       the model's own tokenizer.json + chat_template.json + preprocessor_config.json (pinned revision)
                in pure Python (byte-level BPE + jinja2) - for checking before renting, no transformers needed
  fake          fake_backend.FakeProcessor (CPU smoke test)

  python3 audit.py --backend transformers                       # after prepare.py on the rented machine
  python3 prepare.py --source gt-only --data /tmp/gt && python3 audit.py --backend offline --data /tmp/gt
"""
from __future__ import annotations

import argparse
import json
import os
import statistics
import sys
import unicodedata
import urllib.request
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (BASE_MODEL, DEFAULT_IMAGE_SIZE, MAX_TOKENS, default_data, default_prompt_file,  # noqa: E402
                    default_results, die, info, load_prompt, processor_kwargs, sha256_file, smart_resize,
                    write_text_atomic)
from textrules import parse_model_text  # noqa: E402

PROG = "audit"
QWEN_REVISION = "89644892e4d85e24eaac8bacfd4f463576704203"
OFFLINE_FILES = ["tokenizer.json", "chat_template.json", "preprocessor_config.json", "tokenizer_config.json"]


# ----------------------------------------------------------------------------- offline Qwen processor

_WS = set("\t\n\x0b\x0c\r \x85\xa0     　") | {chr(c) for c in range(0x2000, 0x200B)}


def _is_l(c):
    return unicodedata.category(c)[0] == "L"


def _is_n(c):
    return unicodedata.category(c)[0] == "N"


def _is_other(c):
    return not (c in _WS or _is_l(c) or _is_n(c))


def pretokenize(s: str) -> list[str]:
    """Qwen2 split regex, hand-written (stdlib `re` has no \\p{L}):
    (?i:'s|'t|'re|'ve|'m|'ll|'d)|[^\\r\\n\\p{L}\\p{N}]?\\p{L}+|\\p{N}| ?[^\\s\\p{L}\\p{N}]+[\\r\\n]*|\\s*[\\r\\n]+|\\s+(?!\\S)|\\s+"""
    out, i, n = [], 0, len(s)
    while i < n:
        c = s[i]
        if c == "'":
            low = s[i + 1:i + 3].lower()
            k = next((len(x) for x in ("s", "t", "re", "ve", "m", "ll", "d") if low.startswith(x)), 0)
            if k:
                out.append(s[i:i + 1 + k])
                i += 1 + k
                continue
        j = None
        if c not in "\r\n" and not _is_l(c) and not _is_n(c) and i + 1 < n and _is_l(s[i + 1]):
            j = i + 1
        elif _is_l(c):
            j = i
        if j is not None:
            while j < n and _is_l(s[j]):
                j += 1
            out.append(s[i:j])
            i = j
            continue
        if _is_n(c):
            out.append(c)
            i += 1
            continue
        j = i + 1 if (c == " " and i + 1 < n and _is_other(s[i + 1])) else i
        if j < n and _is_other(s[j]):
            while j < n and _is_other(s[j]):
                j += 1
            while j < n and s[j] in "\r\n":
                j += 1
            out.append(s[i:j])
            i = j
            continue
        j = i
        while j < n and s[j] in _WS:
            j += 1
        nl = [k for k in range(i, j) if s[k] in "\r\n"]
        if nl:
            end = nl[-1] + 1
        elif j == n or j - i >= 2:
            end = j if j == n else j - 1
        else:
            end = j
        out.append(s[i:end])
        i = end
    return out


def _bytes_to_unicode() -> dict:
    bs = list(range(ord("!"), ord("~") + 1)) + list(range(ord("¡"), ord("¬") + 1)) + list(range(ord("®"), ord("ÿ") + 1))
    cs = bs[:]
    n = 0
    for b in range(256):
        if b not in bs:
            bs.append(b)
            cs.append(256 + n)
            n += 1
    return dict(zip(bs, map(chr, cs)))


class OfflineTokenizer:
    padding_side = "right"

    def __init__(self, tok_json: dict):
        m = tok_json["model"]
        self.vocab = m["vocab"]
        merges = [tuple(x.split(" ")) if isinstance(x, str) else tuple(x) for x in m["merges"]]
        self.ranks = {p: r for r, p in enumerate(merges)}
        self.added = {a["content"]: a["id"] for a in tok_json["added_tokens"]}
        self.id_to_tok = {v: k for k, v in self.vocab.items()}
        self.id_to_tok.update({v: k for k, v in self.added.items()})
        self.b2u = _bytes_to_unicode()
        self.u2b = {v: k for k, v in self.b2u.items()}
        self.cache = {}
        self.pad_token_id = self.added["<|endoftext|>"]
        self.special_ids = {a["id"] for a in tok_json["added_tokens"] if a.get("special")}

    def _bpe(self, word: str) -> list[str]:
        if word in self.cache:
            return self.cache[word]
        parts = list(word)
        while len(parts) > 1:
            pairs = [(self.ranks.get((parts[i], parts[i + 1]), 1 << 30), i) for i in range(len(parts) - 1)]
            r, _ = min(pairs)
            if r == 1 << 30:
                break
            a, b = None, None
            for (rr, i) in pairs:
                if rr == r:
                    a, b = parts[i], parts[i + 1]
                    break
            merged, i = [], 0
            while i < len(parts):
                if i < len(parts) - 1 and parts[i] == a and parts[i + 1] == b:
                    merged.append(a + b)
                    i += 2
                else:
                    merged.append(parts[i])
                    i += 1
            parts = merged
        self.cache[word] = parts
        return parts

    def _split_added(self, text: str):
        out, i = [], 0
        keys = sorted(self.added, key=len, reverse=True)
        while i < len(text):
            hit = next((k for k in keys if text.startswith(k, i)), None)
            if hit:
                out.append((True, hit))
                i += len(hit)
            else:
                j = i
                while j < len(text) and not any(text.startswith(k, j) for k in keys if text[j] == k[0]):
                    j += 1
                out.append((False, text[i:j]))
                i = j
        return out

    def encode(self, text: str, add_special_tokens: bool = False) -> list[int]:
        ids = []
        for is_added, seg in self._split_added(text):
            if is_added:
                ids.append(self.added[seg])
                continue
            for piece in pretokenize(unicodedata.normalize("NFC", seg)):
                word = "".join(self.b2u[b] for b in piece.encode("utf-8"))
                for t in self._bpe(word):
                    ids.append(self.vocab[t])
        return ids

    def convert_tokens_to_ids(self, tok: str) -> int:
        return self.added.get(tok, self.vocab.get(tok))

    def decode(self, ids, skip_special_tokens: bool = False) -> str:
        out, buf = [], bytearray()
        for i in ids:
            t = self.id_to_tok[int(i)]
            if t in self.added:
                out.append(buf.decode("utf-8", "replace"))
                buf = bytearray()
                if not (skip_special_tokens and int(i) in self.special_ids):
                    out.append(t)
            else:
                buf.extend(self.u2b[ch] for ch in t)
        out.append(buf.decode("utf-8", "replace"))
        return "".join(out)


class SizeOnlyImage:
    """Stand-in for a PIL image when only width/height are known (prepare.py --source gt-only)."""

    def __init__(self, w: int, h: int):
        self.size = (w, h)


class OfflineQwenProcessor:
    def __init__(self, cfg_dir: Path, image_size: int):
        import jinja2
        tj = json.loads((cfg_dir / "tokenizer.json").read_text(encoding="utf-8"))
        self.tokenizer = OfflineTokenizer(tj)
        tpl = json.loads((cfg_dir / "chat_template.json").read_text(encoding="utf-8"))["chat_template"]
        env = jinja2.Environment(trim_blocks=True, lstrip_blocks=True)
        self.template = env.from_string(tpl)
        pp = json.loads((cfg_dir / "preprocessor_config.json").read_text(encoding="utf-8"))
        self.patch, self.merge = pp["patch_size"], pp["merge_size"]
        self.image_processor = type("IP", (), {})()
        self.image_processor.size = dict(pp["size"])
        self.image_processor.size.update(processor_kwargs(image_size)["size"])  # what from_pretrained(size=...) does

    def apply_chat_template(self, messages, tokenize: bool = False, add_generation_prompt: bool = False) -> str:
        return self.template.render(messages=messages, add_generation_prompt=add_generation_prompt, tools=None)

    def grid(self, image) -> tuple[int, int]:
        w, h = image.size
        f = self.patch * self.merge
        hh, ww = smart_resize(h, w, factor=f, min_pixels=self.image_processor.size["shortest_edge"],
                              max_pixels=self.image_processor.size["longest_edge"])
        return hh // self.patch, ww // self.patch

    def __call__(self, text=None, images=None, return_tensors="pt", padding=False, **kw):
        import torch
        seqs, grids = [], []
        for t, img in zip(text, images):
            gh, gw = self.grid(img)
            n = gh * gw // (self.merge ** 2)
            seqs.append(self.tokenizer.encode(t.replace("<|image_pad|>", "<|image_pad|>" * n)))
            grids.append([1, gh, gw])
        return {"input_ids": torch.tensor(seqs), "attention_mask": torch.ones(len(seqs), len(seqs[0]), dtype=torch.long),
                "image_grid_thw": torch.tensor(grids)}


def fetch_offline_files(cache: Path) -> Path:
    cache.mkdir(parents=True, exist_ok=True)
    for name in OFFLINE_FILES:
        dest = cache / name
        if dest.exists() and dest.stat().st_size > 0:
            continue
        url = f"https://huggingface.co/{BASE_MODEL}/resolve/{QWEN_REVISION}/{name}"
        info(f"download {name} ({BASE_MODEL}@{QWEN_REVISION[:8]})", PROG)
        with urllib.request.urlopen(url, timeout=120) as r:
            data = r.read()
        tmp = dest.with_name(dest.name + ".tmp")
        tmp.write_bytes(data)
        os.replace(tmp, dest)
    return cache


# ----------------------------------------------------------------------------- checks

def cell(text: str, code: bool = False) -> str:
    """Markdown table cell: `|` must be escaped even inside code spans (GFM)."""
    text = text.replace("|", "\\|")
    return f"`{text}`" if code else text


def load_rows(data: Path, prefix: str) -> list[dict]:
    p = data / f"{prefix}.jsonl"
    if not p.exists():
        die(f"{p} not found: run prepare.py first", prog=PROG)
    return [json.loads(x) for x in p.read_text(encoding="utf-8").splitlines() if x.strip()]


def image_of(row: dict, data: Path):
    if row.get("image"):
        from train import load_image
        return load_image(data / row["image"])
    return SizeOnlyImage(row["width"], row["height"])


def pad_count(processor, image) -> int:
    tok = processor.tokenizer
    pad = tok.convert_tokens_to_ids("<|image_pad|>")
    b = processor(text=["<|vision_start|><|image_pad|><|vision_end|>"], images=[image], return_tensors="pt")
    return int((b["input_ids"][0] == pad).sum())


def expected_pads(processor, batch) -> int:
    t, h, w = [int(x) for x in batch["image_grid_thw"][0]]
    merge = getattr(processor.image_processor, "merge_size", None) or getattr(processor, "merge", 2)
    return t * h * w // (merge * merge)


def audit(processor, backend: str, rows: dict, prompt: dict, a) -> tuple[bool, list[str]]:
    from train import ASSISTANT_HEADER, IM_END, encode_example, render_prompt
    checks = []
    tok = processor.tokenizer
    im_end = tok.convert_tokens_to_ids(IM_END)
    allrows = rows["train"] + rows["val"]

    # 1. chat template
    rendered = render_prompt(processor, prompt)
    expect = ("<|im_start|>system\n" + prompt["system"] + "<|im_end|>\n<|im_start|>user\n"
              "<|vision_start|><|image_pad|><|vision_end|>" + prompt["user"] + "<|im_end|>\n" + ASSISTANT_HEADER)
    ok1 = rendered == expect and "<think>" not in rendered and rendered.count("<|image_pad|>") == 1
    checks.append(("1 chat template", ok1,
                   "system → user (`<|vision_start|><|image_pad|><|vision_end|>` ก่อนข้อความ) → "
                   "`<|im_start|>assistant\\n` · ไม่มี `<think>` · ตรงกับข้อความที่คาดทุกตัวอักษร" if ok1 else
                   f"ข้อความไม่ตรง: {rendered[:200]!r}"))

    # 2. loss mask on a sample (+ the longest target)
    longest = max(allrows, key=lambda r: len(r["target"]))
    sample = rows["train"][:a.sample] + rows["val"][:a.sample]
    sample += [longest] if longest not in sample else []
    problems, lines = [], []
    for r in sample:
        img = image_of(r, a.data)
        b = encode_example(processor, rendered, img, r["target"])
        ids, labels, n = b["input_ids"][0].tolist(), b["labels"][0].tolist(), b["n_prompt"]
        p_ids = processor(text=[rendered], images=[img], return_tensors="pt")["input_ids"][0].tolist()
        ans = tok.decode(ids[n:], skip_special_tokens=False)
        n_loss = int((b["labels"][:, 1:] != -100).sum())
        pads = ids.count(tok.convert_tokens_to_ids("<|image_pad|>"))
        errs = []
        if any(x != -100 for x in labels[:n]) or labels[n:] != ids[n:]:
            errs.append("mask")
        if ans != r["target"] + IM_END:
            errs.append("answer text")
        if ids[-1] != im_end or labels[-1] != im_end:
            errs.append("<|im_end|> not last / not in loss")
        if p_ids != ids[:n]:
            errs.append("prompt-only encoding is not a prefix")
        if pads != expected_pads(processor, b):
            errs.append("image placeholder count")
        if n_loss != len(ids) - n:
            errs.append("loss token count")
        if errs:
            problems.append(f"{r['id']}: {', '.join(errs)}")
        lines.append(f"| `{r['id']}` | {len(ids):,} | {pads:,} | {n:,} | {len(ids) - n:,} | "
                     f"{cell(repr(tok.decode(ids[n - 3:n])), True)} | {cell(repr(tok.decode(ids[-2:])), True)} |")
    ok2 = not problems
    checks.append(("2 loss mask", ok2, f"{len(sample)} ใบ: prompt + ภาพ = -100 · คำตอบ + `<|im_end|>` อยู่ใน loss ทุกใบ"
                   if ok2 else "; ".join(problems[:5])))

    # 3. answer token length (completion_tokens incl. the stop token)
    lens = [(len(tok.encode(r["target"] + IM_END)), r) for r in allrows]
    mx = max(lens, key=lambda x: x[0])
    vals = sorted(x[0] for x in lens)
    p95 = vals[max(0, -(-95 * len(vals) // 100) - 1)]
    ok3 = mx[0] < MAX_TOKENS
    top = sorted(lens, key=lambda x: -x[0])[:5]
    checks.append(("3 answer length < 512", ok3,
                   f"สูงสุด {mx[0]} token (`{mx[1]['id']}` · {mx[1]['truth']['n_items']} รายการ) · p95 {p95} · "
                   f"มัธยฐาน {int(statistics.median(vals))} · นับรวม `<|im_end|>` · ทั้ง {len(vals)} ใบ"))

    # 4. image size
    size = dict(processor.image_processor.size)
    want = a.image_size * a.image_size
    pads_all = [pad_count(processor, image_of(r, a.data)) for r in allrows]
    prompt_no_img = len(tok.encode(rendered.replace("<|image_pad|>", "")))
    longest_seq = prompt_no_img + max(pads_all) + mx[0]
    ok4 = (size.get("longest_edge") == want or backend == "fake") and longest_seq <= a.max_model_len
    checks.append(("4 image size", ok4,
                   f"IMAGE_SIZE {a.image_size} → max_pixels {want:,} · processor size {size} · vision token ต่อใบ "
                   f"ต่ำสุด {min(pads_all)} · มัธยฐาน {int(statistics.median(pads_all))} · สูงสุด {max(pads_all)} · "
                   f"prompt (ไม่รวมภาพ) {prompt_no_img} token · ลำดับยาวสุด ≈ {longest_seq:,} ≤ MAX_MODEL_LEN {a.max_model_len}"))

    # 5. targets parse back to the truth
    bad = []
    for n_tok, r in lens:
        ans = parse_model_text(r["target"], [], 1)  # structure only; the length is check 3
        t = r["truth"]
        if ans is None or (ans["total"], ans["n_items"], ans["sum_items"]) != (t["total"], t["n_items"], t["sum_items"]):
            bad.append(r["id"])
    checks.append(("5 target ↔ truth", not bad, f"{len(allrows) - len(bad)}/{len(allrows)} ใบแปลงกลับได้ `total` · "
                   f"`n_items` · `sum_items` ตรงกับ `truth_from_cord`" + (f" · ไม่ตรง {bad[:5]}" if bad else "")))

    # 6. ids / counts / forbidden split
    ids_ok = ([r["id"] for r in rows["train"]] == [f"train_{i:03d}" for i in range(len(rows["train"]))]
              and [r["id"] for r in rows["val"]] == [f"val_{i:03d}" for i in range(len(rows["val"]))])
    counts_ok = a.allow_small or (len(rows["train"]), len(rows["val"])) == (800, 100)
    no_test = not any("test" in r["id"] or r.get("split") not in ("train", "val") for r in allrows)
    checks.append(("6 split", ids_ok and counts_ok and no_test,
                   f"train {len(rows['train'])} · validation {len(rows['val'])} · id เรียงตาม HF · ไม่มี split `test`"))

    ok = all(c[1] for c in checks)
    md = ["| ข้อ | ผล | รายละเอียด |", "|---|---|---|"]
    md += [f"| {name} | {'PASS' if good else 'FAIL'} | {cell(detail)} |" for name, good, detail in checks]
    md += ["", "### ตัวอย่างการ mask (check 2)", "",
           "| id | token ทั้งหมด | `<\\|image_pad\\|>` | prompt (mask = -100) | คำตอบใน loss | 3 token ท้าย prompt | 2 token ท้าย |",
           "|---|---|---|---|---|---|---|"] + lines
    md += ["", "### คำตอบที่ยาวที่สุด 5 ใบ (check 3)", "", "| id | token (รวม `<\\|im_end\\|>`) | `n_items` |", "|---|---|---|"]
    md += [f"| `{r['id']}` | {n} | {r['truth']['n_items']} |" for n, r in top]
    return ok, md


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--backend", choices=["transformers", "offline", "fake"], default="transformers")
    ap.add_argument("--data", type=Path, default=default_data())
    ap.add_argument("--results", type=Path, default=default_results())
    ap.add_argument("--prompt-file", type=Path, default=default_prompt_file())
    ap.add_argument("--image-size", type=int, default=int(os.environ.get("IMAGE_SIZE", DEFAULT_IMAGE_SIZE)))
    ap.add_argument("--max-model-len", type=int, default=int(os.environ.get("MAX_MODEL_LEN", 4096)))
    ap.add_argument("--offline-cache", type=Path, default=Path("~/hw/data/qwen3-vl-tokenizer").expanduser())
    ap.add_argument("--sample", type=int, default=4, help="receipts per split for the mask check")
    ap.add_argument("--allow-small", action="store_true")
    ap.add_argument("--out", type=Path, default=None, help="default <results>/train/AUDIT.md")
    a = ap.parse_args()

    prompt = load_prompt(a.prompt_file)
    rows = {"train": load_rows(a.data, "train"), "val": load_rows(a.data, "val")}
    source = ("synthetic (prepare.py --synthetic)" if "\"synthetic\": true" in rows["train"][0]["ground_truth"]
              else "CORD-v2 ground truth + meta.image_size only (prepare.py --source gt-only, no images)"
              if rows["train"][0].get("image") is None else "CORD-v2 parquet (original image bytes)")
    if a.backend == "transformers":
        os.environ.pop("HF_HUB_OFFLINE", None)
        import transformers
        from transformers import AutoProcessor
        processor = AutoProcessor.from_pretrained(BASE_MODEL, **processor_kwargs(a.image_size))
        versions = f"transformers {transformers.__version__}"
    elif a.backend == "offline":
        processor = OfflineQwenProcessor(fetch_offline_files(a.offline_cache), a.image_size)
        versions = (f"pure-Python byte-level BPE + jinja2 from `{BASE_MODEL}` @ `{QWEN_REVISION}` "
                    f"({', '.join(OFFLINE_FILES)})")
    else:
        from fake_backend import FakeProcessor
        processor = FakeProcessor()
        versions = "fake_backend.FakeProcessor (smoke test, not the real tokenizer)"
    ok, md = audit(processor, a.backend, rows, prompt, a)
    head = ["# AUDIT · ReceiptRush (id12 · Track B) · ตรวจกับ processor / tokenizer เท่านั้น (ไม่โหลดน้ำหนักโมเดล)", ""]
    if a.backend != "transformers":
        head += [f"> backend `{a.backend}`: ผลนี้ใช้ตรวจล่วงหน้า **ต้องรัน `python3 audit.py --backend transformers` "
                 "อีกครั้งบนเครื่องที่เช่า (phase `setup` หลัง `prepare.py`) เพื่อยืนยันกับ processor จริง**", ""]
    head += [f"- สคริปต์: `hw/app/ai/train/audit.py --backend {a.backend}` · ผลรวม: **{'PASS' if ok else 'FAIL'}**",
             f"- processor: {versions}",
             f"- ข้อมูล: {source} · train {len(rows['train'])} · validation {len(rows['val'])}",
             f"- prompt: `{a.prompt_file.name}` sha256 `{sha256_file(a.prompt_file)}` · `max_tokens` {MAX_TOKENS} · "
             f"`IMAGE_SIZE` {a.image_size} · `processor_kwargs` `{json.dumps(processor_kwargs(a.image_size))}`", ""]
    out = a.out or (a.results / "train" / "AUDIT.md")
    write_text_atomic(out, "\n".join(head + md) + "\n")
    info(f"{'PASS' if ok else 'FAIL'} -> {out}", PROG)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
