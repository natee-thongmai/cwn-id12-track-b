#!/usr/bin/env python3
"""EX-6 check of hw/evidence/gif/TC-*.gif with Pillow (ffprobe is not installed on this machine).

usage: python3 -I check_gifs.py <gif dir> [expected count]
Per file: bytes <= 3,145,728 · width = 960 · every frame 100 ms (10 fps) · total <= 20.0 s.
All files: count = expected (138) · total bytes of every GIF in the folder <= 94,371,840.
"""
import sys
from pathlib import Path

from PIL import Image

gif_dir = Path(sys.argv[1])
want = int(sys.argv[2]) if len(sys.argv) > 2 else None
tc = sorted(gif_dir.glob("TC-*.gif"))
bad = 0
for p in tc:
    im = Image.open(p)
    durs = []
    try:
        while True:
            durs.append(im.info.get("duration", 0))
            im.seek(im.tell() + 1)
    except EOFError:
        pass
    size = p.stat().st_size
    secs = sum(durs) / 1000
    ok = size <= 3145728 and im.width == 960 and set(durs) == {100} and secs <= 20.0
    bad += not ok
    print(f"{'OK ' if ok else 'BAD'} {p.name} bytes={size} width={im.width} frames={len(durs)} fps={'10' if set(durs) == {100} else sorted(set(durs))} seconds={secs:.1f}")
total = sum(p.stat().st_size for p in gif_dir.glob("*.gif"))
count_ok = want is None or len(tc) == want
print(f"GIF-CHECK tc_gifs={len(tc)} expected={want} bad={bad} total_bytes={total} limit=94371840 "
      f"{'PASS' if bad == 0 and count_ok and total <= 94371840 else 'FAIL'}")
sys.exit(0 if bad == 0 and count_ok and total <= 94371840 else 1)
