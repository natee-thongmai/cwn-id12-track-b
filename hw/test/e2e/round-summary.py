#!/usr/bin/env python3
"""summary.json of one e2e round (B14) · read by TC-BUG-1 (tests/97-judges.spec.mjs) and the reports.

usage: python3 -I round-summary.py <evidence round dir> <out summary.json> [bug_mode]
Counts only results/TC-*.json written by the run · failed = every TC whose verdict is not PASS.
"""
import json
import sys
from pathlib import Path

rnd, out = Path(sys.argv[1]), Path(sys.argv[2])
bug_mode = sys.argv[3] if len(sys.argv) > 3 else None
res = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted((rnd / "results").glob("TC-*.json"))}
verdicts = {t: r["verdict"] for t, r in res.items()}
summary = {
    "round": rnd.name,
    "bug_mode": bug_mode,
    "total": len(res),
    "passed": sum(v == "PASS" for v in verdicts.values()),
    "failed": sorted(t for t, v in verdicts.items() if v != "PASS"),
    "started": min((r["started"] for r in res.values()), default=None),
    "ended": max((r["ended"] for r in res.values()), default=None),
    "commits": sorted({r.get("commit") for r in res.values()} - {None}),
    "verdicts": verdicts,
}
out.write_text(json.dumps(summary, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(json.dumps({k: summary[k] for k in ("round", "bug_mode", "total", "passed", "failed")}, ensure_ascii=False))
