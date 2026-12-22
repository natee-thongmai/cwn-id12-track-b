# PLAN · id12-receiptrush-b

**โจทย์:** ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง

วางแผนเมื่อ 21/12/2026 17:25 · MAX_AGENTS 4 · บัญชี cyolo1, yolo1, yolo2 · ตัวปรับเวลา k {"yolo": 0.5745, "review": 0.6997, "*": 0.2969, "image": 0.0889, "cyolo": 0.084}

> แผนนี้ยังไม่ได้รันจริง — KC-QUEST เลือกบัญชีจากโควตา แล้วจำลองเวลาตาม dependency

## 1) โควตาของแต่ละบัญชี

| บัญชี | แพลน | ใช้ไป 5 ชม. | ใช้ไปสัปดาห์ | headroom | รีเซ็ต/หมดอายุ (ชม.) | U | slot | ที่มา |
|---|---|---|---|---|---|---|---|---|
| cyolo1 | plus | 46% | 49% | **51%** | 134.2 | 0.152 | 3 | team.py quota |
| yolo1 | default | 75% | 0% | **25%** | 168.0 | 0.125 | 3 | สมมติ (--accounts) |
| yolo2 | default | 90% | 0% | **10%** | 168.0 | 0.125 | 1 | สมมติ (--accounts) |


## 2) DAG + สกิล + บัญชี

![DAG](dag.png)

**สายวิกฤต:** B01 → B04 → B05 → B06 → B14 · ยาว 13.5M tok

## 3) ตารางแจกงาน (เหตุผล KC-QUEST ทุกบล็อก)

| บล็อก | สกิล | ชื่อ | ขนาด · c | รอ | rank | บัญชี (บทบาท) | เริ่ม–จบ (นาที) | เหตุผล KC-QUEST |
|---|---|---|---|---|---|---|---|---|
| **B01** | 🧠 yolo | โครง hw/ + สัญญากลาง CONTRACT.md | M · 1.5 | – | 13.5 | yolo1 (ทำ) | 0.0–7.2 | ทำ: yolo1 23.3 (U=0.125 F=0.005 S=0.211 S=1.0 L=0.0) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% · อันดับ 2 yolo2 21.0 |
| B03 | 🖼️ image | ภาพประกอบเว็บ: โลโก้ + ภาพสถานะว่าง | S · 0.6 | – | 6.6 | cyolo1 (ทำ) | 0.0–0.7 | ทำ: cyolo1 19.1 (U=0.152 F=0.004 S=0.524 S=0.342 L=0.0) · 0.60M ≈ 5ชม. 1.56% / สัปดาห์ 0.2% |
| **B04** | ⚙️ cyolo | กติกา R1-R4/G1-G12 + แปลงคำตอบโมเดล + DB schema + Outbox + Dispatcher | L · 3 | B01 | 12 | cyolo1 (ทำ) | 7.2–10.3 | ทำ: cyolo1 22.5 (U=0.152 F=0.019 S=0.446 S=0.622 L=0.0) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% |
| B08 | 🧠 yolo | สคริปต์เตรียมข้อมูล + เทรน LoRA Qwen3-VL-2B ตาม TRAINING-RECIPE | L · 3 | B01 | 9 | yolo1 (ทำ) | 7.2–21.5 | ทำ: yolo1 17.2 (U=0.125 F=0.01 S=0.133 S=0.667 L=0.0) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% |
| B10 | ⚙️ cyolo | serve บนเครื่องเช่า: vLLM 1 replica ต่อ GPU + NGINX GPU + setup | L · 3 | B01 | 9 | cyolo1 (ทำ) | 7.2–10.3 | ทำ: cyolo1 15.7 (U=0.152 F=0.02 S=0.368 S=0.467 L=0.333) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% |
| B12 | ⚙️ cyolo | เครื่องมือหลักฐาน: dashboard · capture · blur · xfer · ffmpeg · gif · backcheck | L · 3 | B01 | 6 | cyolo1 (ทำ) | 7.2–10.3 | ทำ: cyolo1 8.8 (U=0.152 F=0.02 S=0.29 S=0.311 L=0.667) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% |
| **B05** | ⚙️ cyolo | เว็บ API: auth · สิทธิ์ · ส่งชุด · ผล · แก้ผล · รายงาน · telemetry · test hooks | L · 3 | B04 | 9 | cyolo1 (ทำ) | 10.3–13.5 | ทำ: cyolo1 16.7 (U=0.152 F=0.02 S=0.212 S=0.467 L=0.0) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% |
| B11 | ⚙️ cyolo | loadgen c1/c2/c3 + failover + summary + selfcheck (สตรีม) | L · 3 | B10 | 6 | cyolo1 (ทำ) | 10.3–13.5 | ทำ: cyolo1 9.8 (U=0.152 F=0.021 S=0.134 S=0.311 L=0.333) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% |
| B07 | ⚙️ cyolo | docker compose + NGINX (จำลอง) + mock-ai + BUG_MODE | M · 1.5 | B05 | 4.5 | cyolo1 (ทำ) | 13.5–15.1 | ทำ: cyolo1 11.2 (U=0.152 F=0.011 S=0.095 S=0.233 L=0.0) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% |
| B02 | 🧠 yolo | เอกสารกลุ่ม A: User Stories · Requirements · Design · Test data | L · 3 | B01 | 7.5 | yolo1 (ทำ) | 21.5–35.9 | ทำ: yolo1 14.4 (U=0.125 F=0.01 S=0.055 S=0.556 L=0.0) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% |
| B13 | 🔍 review | Test Plan ≥30 เคส + Charters + Exploration (ตรวจไขว้ต่างค่าย) | M · 1.5 | B02 | 4.5 | yolo2 (ทำ), cyolo1 (ตรวจ) | 35.9–48.6 | ทำ: yolo2 11.0 (U=0.125 F=0.005 S=0.061 S=0.333 L=0.0) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% <br> ตรวจ: cyolo1 10.9 (U=0.152 F=0.003 S=0.084 S=0.233 L=0.0) · 0.45M ≈ 5ชม. 1.17% / สัปดาห์ 0.15% |
| **B06** | 🧠 yolo | UI Next.js ทุกหน้า + data-testid + build-stamp | L · 3 | B05, B03 | 6 | ❌ | unassigned | ไม่มีบัญชีชุดไหนปิดบล็อกนี้ได้ (แบ่งให้เล็กลง / เพิ่มบัญชี / ลด n) |
| B09 | 🧠 yolo | สคริปต์ประเมิน: validation + ชุดลับผ่าน NGINX + COMPARE | L · 3 | B08, B04 | 6 | ❌ | unassigned | ไม่มีบัญชีชุดไหนปิดบล็อกนี้ได้ (แบ่งให้เล็กลง / เพิ่มบัญชี / ลด n) |
| **B14** | 🧠 yolo | รวม: e2e Playwright ทุก TC + GIF + BUG-HUNT + PLAN-REVIEW + เอกสารส่งมอบ | L · 3 | B06, B07, B09, B11, B12, B13 | 3 | ❌ | blocked | รอบล็อกที่ไม่มีบัญชีรับ |

## 4) Gantt แผน

![Gantt](gantt-plan.png)

## 5) รอบแจกงาน

| นาทีที่ | บล็อกที่เริ่ม |
|---|---|
| 0 | B03→cyolo1, B01→yolo1 |
| 7.2 | B04→cyolo1, B08→yolo1, B10→cyolo1, B12→cyolo1 |
| 10.3 | B05→cyolo1, B11→cyolo1 |
| 13.5 | B07→cyolo1 |
| 21.5 | B02→yolo1 |
| 35.9 | B13→yolo2+cyolo1 |

## 6) สรุป

- บล็อก 14 · แจกได้ 11 · agent พร้อมกันสูงสุด 4/4
- เวลาประมาณ 48.6 นาที (แท่ง Gantt) · ไฟล์ผลของทีม: `/workspace/plans/id12-receiptrush-b/app/`
- ⚠ บล็อกที่ไม่มีบัญชีรับ: B06, B09, B14 → แบ่งให้เล็กลง / เพิ่มบัญชี / ลด n

ต่อไป: `dagplan.py export id12-receiptrush-b` → `dagplan.py run id12-receiptrush-b` → `dagplan.py report id12-receiptrush-b`
