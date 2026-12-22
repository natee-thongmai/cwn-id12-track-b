#!/usr/bin/env python3
"""ReceiptRush (id12 · Track B) - CORD-v2 data preparation (phase `setup` on the rented machine).

Downloads ONLY split `train` (800) and `validation` (100) of naver-clova-ix/cord-v2 as the pinned parquet
files (sha256 checked), keeps every image as its original bytes, builds the training target from
gt_parse (textrules.target_from_cord) and writes:

  <data>/images/<id>.<ext> · <data>/train.jsonl · <data>/val.jsonl       (training input, not committed)
  <results>/train/split.json · <results>/train/DATA-CARD.md              (committed)

Split `test` and hidden_eval/ are never downloaded, opened or listed (guard_path refuses them).

  python3 prepare.py                         # rented machine: echo setup > ~/hw/PHASE first
  python3 prepare.py --source gt-only        # ground truth + image size only (no images) for audit.py --backend offline
  python3 prepare.py --synthetic 12 6 --ignore-phase --data /tmp/d --results /tmp/r   # CPU smoke test
"""
from __future__ import annotations

import argparse
import io
import json
import os
import random
import statistics
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (check_phase, default_data, default_phase_file, default_results, die, info,  # noqa: E402
                    sha256_bytes, sha256_file, write_bytes_atomic, write_json, write_text_atomic)
from textrules import target_from_cord, target_text, truth_from_cord  # noqa: E402

PROG = "prepare"
HF_DATASET = "naver-clova-ix/cord-v2"
HF_REVISION = "7f0115a4b758a71d6473b8d085751692da2fef98"
HF_LICENSE = "CC BY 4.0"
# HF split -> (our prefix, [(file, sha256 of the LFS object, bytes)]) · `test` is deliberately absent
HF_FILES = {
    "train": ("train", [
        ("data/train-00000-of-00004-b4aaeceff1d90ecb.parquet",
         "da3994eee1bf9bd3c57f0d53a72c3a6812c8696c5ba26245987949ddf73483cc", 490224630),
        ("data/train-00001-of-00004-7dbbe248962764c5.parquet",
         "cce4def16a0d6a6c75f80be712f7494c56c318a8829b712f5c62650155c9e58e", 441418432),
        ("data/train-00002-of-00004-688fe1305a55e5cc.parquet",
         "591e2db8fe8b1d364b054f46e8c375b7f00e72578914ba46a573b6858162cab2", 443802181),
        ("data/train-00003-of-00004-2d0cd200555ed7fd.parquet",
         "1ffd9de8d6fbcee7630fd4cdfedff05b9b7fabc0fae4fc17557c5fe7cf178748", 455555434),
    ]),
    "validation": ("val", [
        ("data/validation-00000-of-00001-cc3c5779fe22e8ca.parquet",
         "0d0f6dac11fdcc549de2746aa9f53136a3bc22a2a1aff2b0b847f7622ad60c15", 242080800),
    ]),
}
EXPECTED = {"train": 800, "val": 100}


def guard_path(name: str) -> None:
    """Refuse anything that could be the forbidden split or the hidden evaluation set."""
    low = name.lower()
    if "test" in low or "hidden" in low:
        die(f"refusing to touch {name!r}: split `test` / hidden_eval are forbidden (PROBLEM §2)", prog=PROG)


# ----------------------------------------------------------------------------- download (pinned + verified)

def hf_download(path_in_repo: str, sha: str, size: int, raw_dir: Path) -> Path:
    guard_path(path_in_repo)
    dest = raw_dir / Path(path_in_repo).name
    if dest.exists() and dest.stat().st_size == size and sha256_file(dest) == sha:
        info(f"cached {dest.name} (sha256 ok)", PROG)
        return dest
    raw_dir.mkdir(parents=True, exist_ok=True)
    part = dest.with_name(dest.name + ".part")
    url = (f"https://huggingface.co/datasets/{HF_DATASET}/resolve/{HF_REVISION}/"
           + urllib.parse.quote(path_in_repo))
    for attempt in range(1, 4):
        try:
            info(f"download {path_in_repo} ({size / 1e6:.0f} MB, try {attempt})", PROG)
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "hw-train/1"}),
                                        timeout=120) as r, open(part, "wb") as f:
                while True:
                    chunk = r.read(1 << 22)
                    if not chunk:
                        break
                    f.write(chunk)
            got = sha256_file(part)
            if got != sha:
                raise IOError(f"sha256 mismatch for {path_in_repo}: {got}")
            os.replace(part, dest)
            return dest
        except Exception as e:  # network hiccup: retry, then stop loudly
            info(f"download failed: {e}", PROG)
            time.sleep(5 * attempt)
    die(f"could not download {path_in_repo}", prog=PROG)


def iter_parquet(paths: list[Path]):
    import pyarrow.parquet as pq
    for p in paths:
        pf = pq.ParquetFile(p)
        for batch in pf.iter_batches(batch_size=16, columns=["image", "ground_truth"]):
            for img, gt in zip(batch.column("image").to_pylist(), batch.column("ground_truth").to_pylist()):
                yield img["bytes"], gt


class HttpRangeFile(io.RawIOBase):
    """Seekable read-only view of a remote file through HTTP Range requests (stdlib only, 1 MB blocks)."""

    def __init__(self, url: str, size: int, block: int = 1 << 20):
        self.url, self.size, self.block, self.pos, self.cache = url, size, block, 0, {}

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else (self.pos + off if whence == 1 else self.size + off)
        return self.pos

    def _block(self, k: int) -> bytes:
        if k not in self.cache:
            lo, hi = k * self.block, min(self.size, (k + 1) * self.block) - 1
            req = urllib.request.Request(self.url, headers={"Range": f"bytes={lo}-{hi}", "User-Agent": "hw-train/1"})
            for attempt in range(3):
                try:
                    with urllib.request.urlopen(req, timeout=120) as r:
                        self.cache[k] = r.read()
                    break
                except Exception:
                    if attempt == 2:
                        raise
                    time.sleep(3)
        return self.cache[k]

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self.pos
        n = max(0, min(n, self.size - self.pos))
        out = bytearray()
        while n > 0:
            k, off = divmod(self.pos, self.block)
            chunk = self._block(k)[off:off + n]
            out += chunk
            self.pos += len(chunk)
            n -= len(chunk)
        return bytes(out)

    def readinto(self, b):
        data = self.read(len(b))
        b[:len(data)] = data
        return len(data)


def iter_gt_only(files: list):
    """ground_truth column only, read with HTTP Range requests (no image bytes are fetched).
    Image width/height come from gt meta.image_size."""
    import pyarrow.parquet as pq
    for f, _sha, size in files:
        guard_path(f)
        url = f"https://huggingface.co/datasets/{HF_DATASET}/resolve/{HF_REVISION}/{urllib.parse.quote(f)}"
        fh = HttpRangeFile(url, size)
        for batch in pq.ParquetFile(fh).iter_batches(batch_size=64, columns=["ground_truth"]):
            for gt in batch.column("ground_truth").to_pylist():
                isz = json.loads(gt).get("meta", {}).get("image_size", {})
                yield None, gt, (int(isz.get("width", 0)), int(isz.get("height", 0)))


# ----------------------------------------------------------------------------- synthetic receipts (smoke test)

_NAMES = ["ES TEH", "NASI GORENG", "KOPI SUSU", "MIE AYAM", "AYAM BAKAR", "TAHU ISI", "ROTI BAKAR",
          "JUS JERUK", "SATE AYAM", "BAKSO", "AIR MINERAL", "PISANG GORENG"]


def _fmt(n: int, sep: str) -> str:
    return f"{n:,}".replace(",", sep)


def synthetic_rows(n: int, rng: random.Random, start: int):
    from PIL import Image, ImageDraw
    for k in range(n):
        i = start + k
        n_items = 1 + (i % 4)
        sep = "." if i % 2 == 0 else ","
        menu, total = [], 0
        for j in range(n_items):
            qty = rng.randint(1, 3)
            price = qty * rng.randint(2, 60) * 1000
            total += price
            m = {"nm": rng.choice(_NAMES), "cnt": str(qty), "price": _fmt(price, sep)}
            if j == 0 and i % 5 == 3:
                m["sub"] = {"nm": "EXTRA CHEESE", "price": "0"}
            menu.append(m)
        gt = {"menu": menu[0] if n_items == 1 else menu}
        if i % 7 != 6:  # every 7th receipt has no printed total -> null target
            gt["total"] = {"total_price": _fmt(total, sep), "cashprice": _fmt(total + 5000, sep)}
        w, h = 256 + 32 * (i % 3), 320 + 48 * (i % 4)
        img = Image.new("RGB", (w, h), (250, 250, 245))
        d = ImageDraw.Draw(img)
        y = 12
        for m in menu:
            d.text((10, y), f"{m['nm']} x{m['cnt']}  {m['price']}", fill=(20, 20, 20))
            y += 22
        if "total" in gt:
            d.text((10, y + 10), f"TOTAL {gt['total']['total_price']}", fill=(0, 0, 0))
        buf = io.BytesIO()
        img.save(buf, format="PNG" if i % 6 == 5 else "JPEG", quality=90)
        yield buf.getvalue(), json.dumps({"gt_parse": gt, "meta": {"synthetic": True, "image_id": i}})


# ----------------------------------------------------------------------------- build

def image_ext(data: bytes) -> str:
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:4] == b"\x89PNG":
        return "png"
    return "bin"


def image_size(data: bytes) -> tuple[int, int]:
    from PIL import Image
    with Image.open(io.BytesIO(data)) as im:
        return im.size


def build_split(prefix: str, rows, data_dir: Path) -> list[dict]:
    out = []
    for i, row in enumerate(rows):
        data, gt = row[0], row[1]
        rid = f"{prefix}_{i:03d}"
        tgt = target_from_cord(gt)
        rec = {"id": rid, "split": prefix, "image": None, "sha256": None, "bytes": None,
               "width": None, "height": None, "format": None,
               "ground_truth": gt, "target": target_text(tgt), "truth": truth_from_cord(gt)}
        if data is not None:
            ext = image_ext(data)
            rel = f"images/{rid}.{ext}"
            dest = data_dir / rel
            sha = sha256_bytes(data)
            if not (dest.exists() and sha256_file(dest) == sha):
                write_bytes_atomic(dest, data)  # original bytes, never re-encoded
            w, h = image_size(data)
            rec.update(image=rel, sha256=sha, bytes=len(data), width=w, height=h, format=ext)
        else:
            rec.update(width=row[2][0], height=row[2][1])
        out.append(rec)
    return out


def write_jsonl(path: Path, recs: list[dict]) -> None:
    write_text_atomic(path, "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in recs))


def _stats(xs):
    xs = sorted(xs)
    if not xs:
        return "-", "-", "-"
    return f"{xs[0]:,}", f"{int(statistics.median(xs)):,}", f"{xs[-1]:,}"


def _bins(values, edges):
    labels, counts = [], []
    for lo, hi in edges:
        labels.append(f"{lo}" if hi == lo else (f"{lo}–{hi}" if hi is not None else f"≥{lo}"))
        counts.append(sum(1 for v in values if v >= lo and (hi is None or v <= hi)))
    return labels, counts


def data_card(splits: dict, source: dict, synthetic: bool) -> str:
    tr, va = splits["train"], splits["val"]
    L = ["# DATA-CARD · ReceiptRush (id12 · Track B)", ""]
    if synthetic:
        L += ["> **SYNTHETIC SMOKE-TEST DATA** — ภาพสังเคราะห์ที่สร้างด้วย `prepare.py --synthetic` "
              "ไม่ใช่ CORD-v2 จริง ใช้ทดสอบโครงเท่านั้น", ""]
    L += ["สร้างโดย `hw/app/ai/train/prepare.py` (รันซ้ำได้ไฟล์เดิมทุกไบต์)", "",
          "## แหล่งข้อมูล", "",
          f"- Dataset: `{source['dataset']}` · revision `{source['revision']}`"
          + ("" if synthetic else f" · สัญญาอนุญาต {HF_LICENSE}"),
          "- ใช้เฉพาะ split `train` (ทั้งหมด) และ `validation` (ทั้งหมด) · **split `test` ไม่ถูกดาวน์โหลด เปิด หรือใช้** "
          "· ไม่แตะชุดวัดผลลับ",
          "- ภาพเก็บเป็นไบต์เดิมของ dataset (ไม่เข้ารหัสใหม่) · `sha256` ใน `split.json` = sha256 ของไบต์นั้น",
          "- id = `train_000`…`train_799` · `val_000`…`val_099` ตามลำดับแถวใน split ของ HF", ""]
    if source.get("files"):
        L += ["| ไฟล์ | sha256 |", "|---|---|"] + [f"| `{f}` | `{s}` |" for f, s in source["files"]] + [""]
    L += ["## จำนวนและช่องคำตอบ", "",
          "| split | ใบ | รายการรวม (`n_items`) | `n_items` ต่ำสุด · มัธยฐาน · สูงสุด | ใบที่ `total` = null | "
          "`total` ต่ำสุด · มัธยฐาน · สูงสุด | ใบที่ `sum_items` = `total` |",
          "|---|---|---|---|---|---|---|"]
    for name, recs in (("train", tr), ("validation", va)):
        ni = [r["truth"]["n_items"] for r in recs]
        tot = [r["truth"]["total"] for r in recs if r["truth"]["total"] is not None]
        eq = sum(1 for r in recs if r["truth"]["total"] is not None and r["truth"]["sum_items"] == r["truth"]["total"])
        L.append(f"| {name} | {len(recs)} | {sum(ni):,} | {' · '.join(_stats(ni))} | "
                 f"{len(recs) - len(tot)} | {' · '.join(_stats(tot))} | {eq} |")
    L += ["", f"รวม {len(tr) + len(va)} ใบ (train {len(tr)} + validation {len(va)})", "",
          "## การกระจายจำนวนรายการต่อใบ (`n_items` = จำนวนสมาชิกของ `gt_parse.menu`)", ""]
    edges = [(0, 0), (1, 1), (2, 2), (3, 3), (4, 4), (5, 5), (6, 10), (11, 20), (21, None)]
    labels, _ = _bins([], edges)
    L += ["| split | " + " | ".join(labels) + " |", "|---|" + "---|" * len(labels)]
    for name, recs in (("train", tr), ("validation", va)):
        _, c = _bins([r["truth"]["n_items"] for r in recs], edges)
        L.append(f"| {name} | " + " | ".join(map(str, c)) + " |")
    L += ["", "## ช่วงยอดรวม (`total` หลังแปลงเป็นจำนวนเต็ม)", ""]
    tedges = [(0, 9999), (10000, 49999), (50000, 99999), (100000, 499999), (500000, None)]
    tl, _ = _bins([], tedges)
    L += ["| split | null | " + " | ".join(tl) + " |", "|---|---|" + "---|" * len(tl)]
    for name, recs in (("train", tr), ("validation", va)):
        vals = [r["truth"]["total"] for r in recs if r["truth"]["total"] is not None]
        _, c = _bins(vals, tedges)
        L.append(f"| {name} | {len(recs) - len(vals)} | " + " | ".join(map(str, c)) + " |")
    L += ["", "(`≥500000` = ใบที่จะเข้า R1 ถ้าอ่านถูก)", "", "## ภาพ", ""]
    for name, recs in (("train", tr), ("validation", va)):
        ws = [r["width"] for r in recs if r["width"]]
        hs = [r["height"] for r in recs if r["height"]]
        fmts = Counter(r["format"] for r in recs if r["format"])
        L.append(f"- {name}: กว้าง {' · '.join(_stats(ws))} px · สูง {' · '.join(_stats(hs))} px "
                 f"(ต่ำสุด · มัธยฐาน · สูงสุด) · ชนิดไฟล์ {dict(fmts)}")
    all_sha = [r["sha256"] for r in tr + va if r["sha256"]]
    dup = [s for s, c in Counter(all_sha).items() if c > 1]
    cross = set(r["sha256"] for r in tr) & set(r["sha256"] for r in va)
    L += [f"- ภาพซ้ำ (sha256 เดียวกัน): {len(dup)} ค่า · ซ้ำข้าม train/validation: {len(cross)} ค่า", "",
          "## เป้าหมายของการเทรน", "",
          "- ข้อความเป้าหมาย = `json.dumps({\"items\": [{\"name\", \"qty\", \"price\"}…], \"total\"}, "
          "ensure_ascii=False, separators=(\",\", \":\"))` (JSON แบบไม่มีช่องว่าง ช่องเรียงตาม PROBLEM §4) "
          "· 1 รายการต่อ 1 สมาชิกของ `gt_parse.menu` (ไม่แยก `sub`) · ค่าเป็นข้อความตามที่พิมพ์ (`nm` · `cnt` · `price` "
          "· `total.total_price`) · ไม่มีค่า → `null`",
          "- ทุกเป้าหมายแปลงกลับด้วย `parse_model_text` ได้ `total` · `n_items` · `sum_items` ตรงกับ `truth_from_cord` "
          f"({sum(1 for r in tr + va if roundtrip_ok(r))}/{len(tr) + len(va)} ใบ)",
          f"- ความยาวข้อความเป้าหมายสูงสุด {max(len(r['target']) for r in tr + va):,} ตัวอักษร "
          "(จำนวน token จริงตรวจใน `AUDIT.md`)", ""]
    return "\n".join(L)


def roundtrip_ok(r: dict) -> bool:
    from textrules import parse_model_text
    a = parse_model_text(r["target"], [], 1)
    t = r["truth"]
    return a is not None and (a["total"], a["n_items"], a["sum_items"]) == (t["total"], t["n_items"], t["sum_items"])


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", type=Path, default=default_data())
    ap.add_argument("--results", type=Path, default=default_results())
    ap.add_argument("--source", choices=["parquet", "gt-only"], default="parquet")
    ap.add_argument("--synthetic", nargs=2, type=int, metavar=("N_TRAIN", "N_VAL"))
    ap.add_argument("--phase-file", type=Path, default=default_phase_file())
    ap.add_argument("--ignore-phase", action="store_true")
    a = ap.parse_args()

    if a.source == "parquet" and not a.synthetic:
        check_phase(a.phase_file, {"setup"}, a.ignore_phase, PROG)
    a.data.mkdir(parents=True, exist_ok=True)
    splits, source = {}, {"dataset": HF_DATASET, "revision": HF_REVISION, "files": []}
    if a.synthetic:
        rng = random.Random(0)
        source = {"dataset": "synthetic (prepare.py --synthetic)", "revision": "-", "files": []}
        splits["train"] = build_split("train", synthetic_rows(a.synthetic[0], rng, 0), a.data)
        splits["val"] = build_split("val", synthetic_rows(a.synthetic[1], rng, 1000), a.data)
        expected = {"train": a.synthetic[0], "val": a.synthetic[1]}
    elif a.source == "gt-only":
        for hf_split, (prefix, files) in HF_FILES.items():
            splits[prefix] = build_split(prefix, iter_gt_only(files), a.data)
        expected = EXPECTED
    else:
        for hf_split, (prefix, files) in HF_FILES.items():
            paths = [hf_download(f, sha, size, a.data / "raw") for f, sha, size in files]
            source["files"] += [(f, sha) for f, sha, _ in files]
            splits[prefix] = build_split(prefix, iter_parquet(paths), a.data)
        expected = EXPECTED
    for prefix, want in expected.items():
        if len(splits[prefix]) != want:
            die(f"split {prefix}: {len(splits[prefix])} rows, expected {want}", prog=PROG)
        write_jsonl(a.data / f"{prefix}.jsonl", splits[prefix])
        info(f"{prefix}: {len(splits[prefix])} receipts -> {a.data / (prefix + '.jsonl')}", PROG)
    bad = [r["id"] for r in splits["train"] + splits["val"] if not roundtrip_ok(r)]
    if bad:
        die(f"training target does not parse back to the truth for {bad[:5]}", prog=PROG)
    if a.source == "gt-only" and not a.synthetic:
        info("gt-only: ground truth + image size only; split.json / DATA-CARD.md not written", PROG)
        return 0
    split = {k: [{"id": r["id"], "sha256": r["sha256"]} for r in splits[k]] for k in ("train", "val")}
    out = a.results / "train"
    write_json(out / "split.json", split)
    write_text_atomic(out / "DATA-CARD.md", data_card(splits, source, bool(a.synthetic)))
    info(f"wrote {out / 'split.json'} and {out / 'DATA-CARD.md'}", PROG)
    return 0


if __name__ == "__main__":
    sys.exit(main())
