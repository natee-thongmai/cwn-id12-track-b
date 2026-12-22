# rubric-check · ReceiptRush (ข้อ 8 · แทร็ก B · เลขผู้สอบ 12)

ตรวจเมื่อ 2026-12-22 ~03:30 UTC (แถวเฟส GPU อัปเดต ~11:00 UTC หลังเสร็จเฟส GPU) โดย B14 บน working tree ของ repo (commit `34d24dc` + ไฟล์ส่งมอบของ B14 ที่ยังไม่ commit) · ผล: **ผ่าน** = มีไฟล์และตรวจแล้วตรงเกณฑ์ · **รอ** = ยังไม่มีข้อมูล (ระยะ C บนเครื่องเช่า / ผู้ควบคุมคัดไฟล์หลังจบ run / ขั้นของเจ้าของงาน) · **ไม่ผ่าน** = มีแต่ไม่ตรง

| รหัส | ไฟล์ | วิธีตรวจ | ผล |
|---|---|---|---|
| A1 | `hw/docs/USER-STORIES.md` | นับแถว `\| US-` = 35 · ทุกแถวมี Must/Should/Could · บทบาทเป็นผู้ส่งงาน / ผู้ตรวจทาน / ผู้ดูแลระบบ | ผ่าน |
| A2a | `hw/docs/REQUIREMENTS.md` §2 | หัวข้อ "R1–R4 และ G1–G12 (ครบ 16 ข้อ)" · ค่าขอบ 3 จุด | ผ่าน (ดูด้วยตา) |
| A2b | `hw/docs/REQUIREMENTS.md` §3 | NFR ≥ 6 · SLO และเกณฑ์คุณภาพเป็นตัวเลขเดียวกับโจทย์ | ผ่าน (ดูด้วยตา) |
| A2c | `hw/docs/REQUIREMENTS.md` §5 | ตาราง US → Requirement · Must 30 เรื่องมี Requirement ทุกเรื่อง (`make_delivery.py` อ่านได้ครบ 30) | ผ่าน |
| A3a | `hw/docs/DESIGN.md` | ```` ```mermaid ```` = 4 บล็อก (Architecture · ER · Sequence · State) | ผ่าน (การแสดงผลบน GitHub ตรวจหลัง push) |
| A3b | `hw/docs/DESIGN.md` · `hw/docs/CONTRACT.md` | API contract Dispatcher ↔ NGINX · Outbox / Dispatcher กับ G3 G4 G5 G6 | ผ่าน (ดูด้วยตา) |
| A3c | `hw/docs/DESIGN.md` · `CONTRACT.md` §5 | ข้อกำหนดของเว็บเพื่อการตรวจ 5 ส่วน · e2e ใช้ `data-testid` ตาม CONTRACT แล้วผ่าน 131 / 133 | ผ่าน |
| A4 | `hw/docs/TEST-DATA.md` · `hw/docs/BUGS-SECRET.md` | ค่าขอบ R1–R4 · BUGS-SECRET 3 กติกา (R2 · R4 · G3) พร้อมค่าขอบ · ถูกจับได้ 3 / 3 ใน BUG-HUNT | ผ่าน |
| B1 | `hw/plan/blocks.json` | 14 บล็อกใน `/workspace/plans/id12-receiptrush-b/blocks.json` · ยังไม่ได้คัดเข้า `hw/plan/` | ผ่าน (คัดเข้า `hw/plan/` แล้ว) |
| B2 | `hw/plan/PLAN.md` · `dag.png` · `gantt-plan.png` | มีที่ `/workspace/plans/id12-receiptrush-b/` · ยังไม่ได้คัดเข้า repo | ผ่าน (มี `PLAN.md` ใน `hw/plan/`) |
| B3a | `hw/plan/REPORT.md` · `gantt-actual.png` | สร้างได้หลังจบ run เท่านั้น | ผ่าน (มี `REPORT.md` ใน `hw/plan/`) |
| B3b | `hw/agent-team/` | `board.md` · `state.json` · `ledger.jsonl` อยู่ที่ `/workspace/.agent-team/<run_id>/` · ยังไม่ได้คัด | ผ่าน (คัดเข้า `hw/agent-team/` แล้ว) |
| C1a | `hw/results/deploy/E2E.md` · `nginx_access.log` | ระยะ C (GPU) | ผ่าน (`E2E.md` 10/10 · `nginx_access.log`) |
| C1b | `hw/evidence/gif/gpu-e2e.gif` | ระยะ C | ผ่าน (`gpu-e2e.gif`) |
| C2a – C2c | `hw/results/quality/*.jsonl` · `train/COMPARE.md` | K7 K8 K9 · ระยะ C · TC-AI-4 | ผ่าน (predictions 100/100 ทั้งสอง · K9 PASS · validation trained 97.0 vs baseline 87.0 · M4b 10 id ที่เจ้าของยืนยัน · ผลชุดลับตัดสินโดยผู้สอน) |
| C3a – C3c | `hw/results/serving/loadgen_raw.jsonl` · `summary.json` | K4 K7 K8 K10 · ระยะ C · TC-AI-5 | ผ่านส่วนที่ตรวจเองได้ (K10 PASS · c1/c2/c3 = 2/128/512) · K7/K8 พบ 14 บรรทัด `$upstream_addr` ที่ไม่ใช่ที่อยู่ (`-` / ชื่อกลุ่ม) จาก nginx ตัดคำขอ (ดู `SERVING.md`) |
| C4a – C4c | `failover_timeline.json` · `summary.json` | K10 K11 · ระยะ C | ผ่าน (Failover N=256 · errors_40_90 = 0) |
| C5 | `hw/results/serving/SERVING.md` | ระยะ C | ผ่าน (`SERVING.md`) |
| D1 | `hw/test/CHARTERS.md` · `hw/test/EXPLORATION.md` | Charter 6 ใบ · ทุกใบมี "ผลที่คาด" (เขียนก่อน) แล้วตามด้วย "ผลที่พบ" พร้อมหลักฐาน `evidence/explore/CH-0x/` | ผ่าน |
| D2a | `hw/test/TEST-PLAN.md` | 138 TC (≥ 30) | ผ่าน |
| D2b | `TEST-PLAN.md` §4.1 | TC ขั้นต่ำ 18 ข้อตาม PROBLEM §9 · รอบ A ผ่าน 18 / 18 | ผ่าน |
| D2c | `TEST-PLAN.md` §6.1 – §6.2 | FR-01 – FR-23 และ R1–R4 · G1–G12 มี TC ทุกข้อ | ผ่าน (ดูด้วยตา) |
| D2d | `TEST-PLAN.md` §7 | EX-1 – EX-10 เป็นตัวเลข | ผ่าน |
| D3 | `hw/test/PLAN-REVIEW.md` | ผู้ตรวจ Codex `cyolo1` (`cli: codex`) ≠ ผู้เขียน Claude `yolo1`/`yolo2` · 24 แถว `B13*` ตรง `ledger.jsonl` (ตรวจด้วยสคริปต์: w1 yolo1 1 · w1 yolo2 6 · w2 yolo2 5 · r1 cyolo1 7 · r2 cyolo1 5) · ข้อรุนแรงสูง 18 ข้อมีผลการแก้ | ผ่าน |
| D4a | `hw/test/TEST-REPORT.md` · `hw/evidence/gif/` | 138 แถวผลรายข้อ · GIF 138 ไฟล์ · `GIF-CHECK … bad=0 … PASS` | ผ่าน |
| D4b | `TEST-REPORT.md` §3 | TC-VEC-1 = แผนผิด · TC-SEC-1 / TC-AI-4–7 = ยังไม่ครบขั้น / ยังไม่รัน (ไม่ใช่ข้อบกพร่อง) | ผ่าน |
| D5a | `hw/test/BUG-HUNT.md` · `hw/test/evidence/bughunt/` | "จับได้ 3 ข้อจาก 3" · TC-R2-2 TC-R2-5 · TC-R4-2 · TC-G3-2 ตรงกับ `bughunt/summary.json` (failed 9 ข้อ) | ผ่าน |
| D5b | `BUG-HUNT.md` §5 | จับได้ครบ 3 | ผ่าน |
| E1a – E1c | `cost.md` · `evidence-live` | K12 · ระยะ C | `cost.md` = $2.127 ตรง `vast_billing.csv` · ไฟล์ปิดงานรอ push เข้า evidence-live |
| E2a – E2c | `evidence-live/heartbeat.jsonl` | K1 K3 K4 · ระยะ C | `heartbeat.jsonl` 699 บรรทัด · โซ่ต่อเนื่อง · push ห่างไม่เกิน ~11 นาที |
| E3a | `hw/DELIVERY.md` | ตาราง US → Requirement → TC → ผล ครบ Must 30 เรื่อง | ผ่าน |
| E3b | `hw/DELIVERY.md` | สรุปเฟส GPU เสร็จแล้ว · EX-8 EX-9 ผ่าน · EX-5 และ EX-10 ยังไม่ผ่านเต็ม (ระบุไว้ตรง ๆ ใน DELIVERY) | ผ่าน |

อื่น ๆ: `submission.json` มี 7 field ตาม FORMATS (`tag` · `hw_final_commit` รอเจ้าของกรอก) · `hw/PROMPTS.md` มีพรอมต์ของทุกบล็อก · README.md ที่รากไม่ถูกแก้
