#!/usr/bin/env python3
"""Build one GIF per TC from the frames recorded by the e2e run (B14).

usage: python3 -I make_gifs.py <evidence round dir> <gif out dir> [TC-ID ...]
Each results/<TC>.json lists frames [{file, hold}] (file relative to the repo root).
GIF: width 960 px · 10 fps (every frame 100 ms) · total <= 19.9 s · <= 3 MB (TEST-PLAN §2 · EX-6).
A thin progress bar at the bottom advances every frame, so no two consecutive frames are equal
(Pillow would otherwise merge equal frames into one longer frame and the GIF would no longer be 10 fps).
"""
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw

WIDTH, FPS, MAX_S, MAX_BYTES = 960, 10, 19.9, 3 * 1024 * 1024
BAR_H = 5
REPO = Path(__file__).resolve().parents[3]


def base_frame(path: Path, colors: int):
    im = Image.open(path).convert("RGB")
    if im.width != WIDTH:
        im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    h = im.height
    d.rectangle([0, h - BAR_H, WIDTH - 1, h - 1], fill=(203, 213, 225))   # bar track
    d.rectangle([0, h - BAR_H, 3, h - 1], fill=(234, 88, 12))             # bar colour sample (kept in the palette)
    q = im.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    track = q.getpixel((WIDTH - 1, h - 1))
    bar = q.getpixel((1, h - 1))
    return q, track, bar


def build(tc_json: Path, out_dir: Path, colors: int = 128) -> dict:
    d = json.loads(tc_json.read_text(encoding="utf-8"))
    frames = [f for f in d.get("frames", []) if (REPO / f["file"]).exists()]
    if not frames:
        return {"tc": d["tc"], "error": "no frames"}
    holds = [max(0.3, float(f.get("hold", 1.5))) for f in frames]
    total = sum(holds)
    if total > MAX_S:
        k = MAX_S / total
        holds = [max(0.3, h * k) for h in holds]
        while sum(holds) > MAX_S:                       # min-hold clamp may still overflow: trim the longest
            i = holds.index(max(holds))
            holds[i] -= 0.1
    counts = [max(1, int(round(h * FPS))) for h in holds]
    while sum(counts) > int(MAX_S * FPS):
        counts[counts.index(max(counts))] -= 1
    n = sum(counts)
    out, k = [], 0
    for f, c in zip(frames, counts):
        q, track, bar = base_frame(REPO / f["file"], colors)
        h = q.height
        for _ in range(c):
            k += 1
            fr = q.copy()
            ImageDraw.Draw(fr).rectangle([0, h - BAR_H, max(4, round(k / n * WIDTH)) - 1, h - 1], fill=bar)
            out.append(fr)
    out_dir.mkdir(parents=True, exist_ok=True)
    target = out_dir / f"{d['tc']}.gif"
    tmp = target.with_name(target.name + ".tmp")
    out[0].save(tmp, format="GIF", save_all=True, append_images=out[1:], duration=1000 // FPS, loop=0, optimize=False, disposal=1)
    size = tmp.stat().st_size
    if size > MAX_BYTES and colors > 16:
        tmp.unlink()
        return build(tc_json, out_dir, colors // 2)
    os.replace(tmp, target)
    return {"tc": d["tc"], "frames": n, "seconds": n / FPS, "bytes": size, "colors": colors}


def main() -> None:
    evid, out_dir = Path(sys.argv[1]), Path(sys.argv[2])
    want = set(sys.argv[3:])
    for p in sorted((evid / "results").glob("TC-*.json")):
        if want and p.stem not in want:
            continue
        print(json.dumps(build(p, out_dir), ensure_ascii=False))


if __name__ == "__main__":
    main()
