#!/usr/bin/env python3
"""Tables for TEST-REPORT.md / DELIVERY.md built from the e2e results JSON (B14) · numbers come only from the run files.

usage: python3 -I make_report.py <repo root> table|summary|json
  table   : one markdown row per TC of TEST-PLAN §4 in plan order (138 rows) with the round A verdict
  summary : counts of round A (+ round B / C when present)
  json    : {tc: {verdict, p, level, ...}} for other generators
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(sys.argv[1])
MODE = sys.argv[2] if len(sys.argv) > 2 else "table"
PLAN = (ROOT / "hw/test/TEST-PLAN.md").read_text(encoding="utf-8").split("\n")
EVID = ROOT / "hw/test/evidence"

# plan order: every table row "| TC-… | P | level | …" in §4 (stop at §5)
order, meta = [], {}
in4 = False
for line in PLAN:
    if line.startswith("## 4."):
        in4 = True
    elif line.startswith("## 5."):
        break
    m = re.match(r"^\| (TC-[A-Z0-9]+-[0-9]+) \| (P[123]) \| ([^|]+) \|", line) if in4 else None
    if m and m.group(1) not in meta:
        order.append(m.group(1))
        meta[m.group(1)] = {"p": m.group(2), "level": m.group(3).strip()}


def load(rnd):
    d = EVID / rnd / "results"
    return {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in d.glob("TC-*.json")} if d.exists() else {}


A, B, C = load("round-a"), load("bughunt"), load("round-c")
CAUSE = {  # D4b classification of every TC that is not passed in round A (evidence in TEST-REPORT §5)
    "TC-VEC-1": "แผนผิด",
    "TC-SEC-1": "ยังไม่ครบ (ขั้นของเจ้าของงาน)",
    "TC-AI-4": "ยังไม่รัน (รอระยะ C)", "TC-AI-5": "ยังไม่รัน (รอระยะ C)", "TC-AI-6": "ยังไม่รัน (รอระยะ C)", "TC-AI-7": "ยังไม่รัน (รอระยะ C)",
}
NOT_IN_A = {"TC-BUG-1", "TC-AI-4", "TC-AI-5", "TC-AI-6", "TC-AI-7"}


def short(r):
    if not r:
        return "ไม่มีผล"
    ok = sum(c["ok"] for c in r["checks"])
    bad = [c for c in r["checks"] if not c["ok"]]
    s = f"{ok}/{len(r['checks'])} checks"
    if bad:
        c = bad[0]
        s += f" · ไม่ผ่าน: {c['name']} (คาด {c['expected'][:60]} · ได้ {c['actual'][:60]})"
    if r.get("mode") and r["mode"] != "RU":
        s += f" · {r['mode']}"
    return s.replace("|", "/").replace("\n", " ")


def verdict_th(v):
    return {"PASS": "ผ่าน", "FAIL": "ไม่ผ่าน"}.get(v, v or "—")


if MODE == "json":
    print(json.dumps({t: {**meta[t], "a": (A.get(t) or {}).get("verdict"), "b": (B.get(t) or {}).get("verdict"), "c": (C.get(t) or {}).get("verdict")} for t in order}, ensure_ascii=False))
elif MODE == "summary":
    ran_a = [t for t in order if t not in NOT_IN_A]
    pa = [t for t in ran_a if (A.get(t) or {}).get("verdict") == "PASS"]
    fa = [t for t in ran_a if (A.get(t) or {}).get("verdict") != "PASS"]
    out = {
        "plan_tcs": len(order), "round_a_scope": len(ran_a), "round_a_pass": len(pa), "round_a_not_pass": fa,
        "results_files_round_a": len(A), "all_138_have_a_row": len(order) == 138,
        "bughunt_run": len(B), "bughunt_fail": sorted(t for t, r in B.items() if r["verdict"] != "PASS"),
        "round_c_run": len(C), "round_c_fail": sorted(t for t, r in C.items() if r["verdict"] != "PASS"),
    }
    print(json.dumps(out, ensure_ascii=False, indent=1))
else:
    print("| # | TC | P | ระดับ | ผลรอบ A | รายละเอียด (จาก results JSON) | สาเหตุ (D4b) | GIF |")
    print("|---|---|---|---|---|---|---|---|")
    for i, t in enumerate(order, 1):
        r = A.get(t)
        v = verdict_th(r["verdict"]) if r else "ไม่มีผล"
        if t == "TC-BUG-1":
            v = verdict_th(r["verdict"]) + " (รอบ B + C · หัวข้อ 6)" if r else "ไม่มีผล"
        if t == "TC-SEC-1":
            v = "ยังไม่ครบ (ขั้นของเจ้าของงาน · หัวข้อ 7) = ไม่ผ่าน"
        if t in ("TC-AI-4", "TC-AI-5", "TC-AI-6", "TC-AI-7"):
            v = "ยังไม่รัน (รอระยะ C) = ไม่ผ่าน"
        cause = CAUSE.get(t, "—" if (r and r["verdict"] == "PASS") else "ต้องจัด")
        if t == "TC-BUG-1":
            cause = "—"
        print(f"| {i} | {t} | {meta[t]['p']} | {meta[t]['level']} | {v} | {short(r)} | {cause} | [gif](../evidence/gif/{t}.gif) |")
