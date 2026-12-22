#!/usr/bin/env python3
"""DELIVERY.md table US → Requirement → Test Case → result (E3a) built from the files (B14).

usage: python3 -I make_delivery.py <repo root>
US → FR/BR/NFR : hw/docs/REQUIREMENTS.md §5 · US → TC : hw/test/TEST-PLAN.md §6.4
result         : hw/test/evidence/round-a/results/<TC>.json (no Must story maps to TC-BUG-1 in §6.4)
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(sys.argv[1])
REQ = (ROOT / "hw/docs/REQUIREMENTS.md").read_text(encoding="utf-8")
PLAN = (ROOT / "hw/test/TEST-PLAN.md").read_text(encoding="utf-8")
EVID = ROOT / "hw/test/evidence"
PENDING = {"TC-AI-4", "TC-AI-5", "TC-AI-6", "TC-AI-7"}


def expand(cell):
    out = []
    for a, b in re.findall(r"(TC-[A-Z0-9]+-\d+)(?: – (TC-[A-Z0-9]+-\d+))?", cell):
        if b:
            p = a.rsplit("-", 1)[0]
            out += [f"{p}-{k}" for k in range(int(a.rsplit("-", 1)[1]), int(b.rsplit("-", 1)[1]) + 1)]
        else:
            out.append(a)
    return out


req = {}
for line in REQ.split("## 5. ตาราง User Story")[1].split("### 5.1")[0].split("\n"):
    m = re.match(r"^\| (US-\d+) ([^|]+) \| (Must|Should|Could) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|", line)
    if m:
        req[m.group(1)] = {"title": m.group(2).strip(), "prio": m.group(3), "req": " · ".join(x.strip() for x in m.group(4, 5, 6) if x.strip() != "—")}
tcs = {}
for line in PLAN.split("### 6.4")[1].split("\n---\n")[0].split("\n"):
    cells = [c.strip() for c in line.strip().strip("|").split("|")]
    for i in (0, 2):
        if len(cells) > i + 1 and cells[i].startswith("US-"):
            tcs[cells[i].split()[0]] = (cells[i + 1], expand(cells[i + 1]))

A = {p.stem: json.loads(p.read_text(encoding="utf-8"))["verdict"] for p in (EVID / "round-a/results").glob("TC-*.json")}


def result(ids):
    ok = [t for t in ids if A.get(t) == "PASS"]
    pend = [t for t in ids if t in PENDING]
    bad = [t for t in ids if A.get(t) != "PASS" and t not in PENDING]
    s = f"ผ่าน {len(ok)}/{len(ids)}"
    if bad:
        s += " · ไม่ผ่าน " + " ".join(bad)
    if pend:
        s += " · ยังไม่รัน (รอระยะ C) " + " ".join(pend)
    return s, not bad and not pend


print("| User Story (Must) | Requirement (FR · BR · NFR) | Test Case (TEST-PLAN §6.4) | ผล (รอบ A · ไฟล์ผล) |")
print("|---|---|---|---|")
n_ok = n = 0
for us in sorted(req, key=lambda u: int(u[3:])):
    if req[us]["prio"] != "Must":
        continue
    cell, ids = tcs.get(us, ("—", []))
    s, full = result(ids)
    n += 1
    n_ok += full
    print(f"| {us} {req[us]['title']} | {req[us]['req']} | {cell} | {s} |")
print(f"\nMust {n} เรื่อง · ผ่านครบทุก TC {n_ok} เรื่อง · ยังไม่ครบ {n - n_ok} เรื่อง", file=sys.stderr)
