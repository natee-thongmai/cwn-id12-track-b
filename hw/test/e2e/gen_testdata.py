#!/usr/bin/env python3
"""Generate ReceiptRush mock-mode test files (TEST-DATA.md). Usage: python3 -I gen_testdata.py OUTDIR"""
import struct
import sys
import zlib
from pathlib import Path


def png_1x1() -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)
    idat = zlib.compress(b"\x00\xff\xff\xff")
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


BASE = png_1x1()
MB5 = 5 * 1024 * 1024

GROUPS = {
    "r1": ["i2_s499999_t499999.jpg", "i2_s500000_t500000.jpg", "i2_s500001_t500001.jpg"],
    "r2": ["i2_s99001_t100000.jpg", "i2_s99000_t100000.jpg", "i2_s98999_t100000.jpg",
           "i2_s100999_t100000.jpg", "i2_s101000_t100000.jpg", "i2_s101001_t100000.jpg"],
    "r3": ["i0_s0_t21000.jpg", "i1_s21000_t21000.jpg", "i2_s21000_t21000.jpg"],
    "r4": ["i2_s21000_t0.jpg", "i1_s1_t1.jpg", "i1_s2_t2.jpg"],
    "pri": ["i0_s0_t600000.jpg", "i0_s0_t0.jpg", "i2_s600000_t600000.jpg", "i2_s0_t600000.jpg",
            "i0_s0_t500000.jpg", "lunch.jpg", "i2_s500000_t500000_a.jpg", "I2_S99000_T100000.JPG",
            "i1_s21000_t21000.png"],
    "g1_30": [f"i2_s21000_t21000_b30_{k:02d}.jpg" for k in range(1, 31)],
    "g1_31": [f"i2_s21000_t21000_b31_{k:02d}.jpg" for k in range(1, 32)],
    "g3_u5": [f"i2_s21000_t21000_u5_{k}.jpg" for k in range(1, 6)],
    "g3_u6": [f"i2_s21000_t21000_u6_{k}.jpg" for k in range(1, 7)],
    "g4_normal": [f"i2_s21000_t21000_n{k:02d}.jpg" for k in range(1, 11)],
    "g4_urgent_a": [f"i2_s21000_t21000_u{k:02d}.jpg" for k in range(1, 6)],
    "g4_urgent_b": [f"i2_s21000_t21000_u{k:02d}.jpg" for k in range(6, 11)],
    "g5": ["i2_s21000_t21000_fail2.jpg", "poison_i2_s21000_t21000.jpg", "i2_s500000_t500000_fail2.jpg",
           "mockbadjson_i2_s21000_t21000.jpg", "mocktrunc_i2_s21000_t21000.jpg"],
    "lb": [f"i2_s21000_t21000_lb{k:02d}.jpg" for k in range(1, 31)],
    "fo": [f"i2_s21000_t21000_fo{k:02d}.jpg" for k in range(1, 21)],
}
SIZED = {  # group/name -> exact byte size
    "g2/i2_s21000_t21000_5mb.jpg": MB5,
    "g2/i2_s21000_t21000_5mb1.jpg": MB5 + 1,
    "g2/i2_s21000_t21000_5mbm1.png": MB5 - 1,
    "g2/i2_s21000_t21000_empty.jpg": 0,
    "g2/receipt_i2_s21000_t21000.pdf": 100,
    "g2/i2_s21000_t21000.gif": 100,
}


def write(path: Path, size: int | None = None) -> None:
    data = BASE if size is None else (BASE + b"\x00" * max(0, size - len(BASE)))[:size]
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(data)
    tmp.replace(path)


def main() -> None:
    out = Path(sys.argv[1])
    for group, names in GROUPS.items():
        for name in names:
            write(out / group / name)
    for rel, size in SIZED.items():
        write(out / rel, size)
    for kind, tpl, count in (("ok", "i2_s21000_t21000_ok{:03d}.jpg", 109),
                             ("warn", "i2_s500000_t500000_w{:03d}.jpg", 27)):
        for k in range(1, count + 1):
            write(out / "g9" / kind / tpl.format(k))
    for k in range(1, 202):
        write(out / "g6" / f"i2_s21000_t21000_cap{k:03d}.jpg")


if __name__ == "__main__":
    main()
