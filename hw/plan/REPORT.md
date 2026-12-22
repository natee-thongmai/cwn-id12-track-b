# REPORT · id12-receiptrush-b

**run:** `id12-receiptrush-b-20261221-172727` · `/workspace/.agent-team/id12-receiptrush-b-20261221-172727` · โจทย์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง

## ตารางบล็อก (แผน vs จริง)

| บล็อก | สกิล | บัญชีแผน | บัญชีจริง | นาทีแผน | นาทีจริง | tokens (ไม่รวม cache read) | ครั้ง | สถานะ | ไฟล์ผล |
|---|---|---|---|---|---|---|---|---|---|
| **B01** | 🧠 yolo | yolo2(ทำ) | yolo2(ทำ) | 7.18 | 18.52 | 421,743 | 1 | ok | ✅ hw/docs/CONTRACT.md |
| B02 | 🧠 yolo | yolo2(ทำ) | yolo2(ทำ) | 14.36 | 16.15 | 371,282 | 1 | ok | ✅ hw/docs/DESIGN.md |
| B03 | 🖼️ image | cyolo1(ทำ) | cyolo1(ทำ) | 0.67 | 0.98 | 35,373 | 1 | ok | ✅ hw/app/web/public/receiptrush-logo.png |
| **B04** | ⚙️ cyolo | cyolo1(ทำ) | cyolo1(ทำ) | 3.15 | 7.60 | 65,162 | 1 | ok | ✅ hw/app/web/lib/rules.mjs |
| **B05** | ⚙️ cyolo | cyolo1(ทำ) | cyolo1(ทำ) | 3.15 | 5.78 | 69,943 | 1 | ok | ✅ hw/app/web/server.mjs |
| **B06** | 🧠 yolo | yolo2(ทำ) | yolo1(ทำ) | 14.36 | 10.17 | 160,446 | 1 | ok | ✅ hw/app/web/pages/index.jsx |
| B07 | ⚙️ cyolo | cyolo1(ทำ) | cyolo1(ทำ) | 1.57 | 2.25 | 46,576 | 1 | ok | ✅ hw/app/docker-compose.yml |
| B08 | 🧠 yolo | yolo2(ทำ) | yolo2(ทำ), cyolo1(ทำ) | 14.36 | 22.95 | 566,704 | 3 | ok | ✅ hw/app/ai/train/train.py |
| B09 | 🧠 yolo | yolo2(ทำ) | cyolo1(ทำ) | 14.36 | 3.12 | 50,191 | 1 | ok | ✅ hw/app/ai/eval/evaluate.py |
| B10 | ⚙️ cyolo | cyolo1(ทำ) | cyolo1(ทำ) | 3.15 | 2.13 | 42,822 | 1 | ok | ✅ hw/app/ai/serve/start_cluster.sh |
| B11 | ⚙️ cyolo | cyolo1(ทำ) | cyolo1(ทำ) | 3.15 | 3.65 | 60,796 | 1 | ok | ✅ hw/app/ai/loadgen/loadgen.py |
| B12 | ⚙️ cyolo | cyolo1(ทำ) | cyolo1(ทำ) | 3.15 | 2.73 | 45,593 | 1 | ok | ✅ hw/app/dashboard/index.html |
| B13 | 🔍 review | yolo2(ทำ), cyolo1(ตรวจ) | yolo1(ทำ), cyolo1(ตรวจ), yolo2(ทำ) | 12.68 | 22.72 | 2,061,649 | 24 | ok | ✅ hw/test/TEST-PLAN.md |
| **B14** | 🧠 yolo | yolo2(ทำ) | yolo2(ทำ) | 14.36 | 34.37 | 1,457,465 | 2 | ok | ✅ hw/DELIVERY.md |

- tokens รวมของบล็อก **5,455,745** = ผลรวมจาก ledger ของ run (40 การเรียก) **5,455,745** ✅ ตรงกัน
- การเรียกที่ไม่ใช่บล็อก (ตรวจความพร้อม ฯลฯ): 0 ครั้ง · 0 tokens (ไม่นับในตาราง)
- เวลารวม: แผน 51.7 นาที · จริง 1092.1 นาที
- บล็อกเสร็จ 14/14

## ภาพ

![Gantt จริง](gantt-actual.png)

![แผน vs จริง](compare.png)

## ความต่างระหว่างแผนกับของจริง

- B06: แผน yolo2(ทำ) → จริง yolo1(ทำ)
- B08: แผน yolo2(ทำ) → จริง yolo2(ทำ), cyolo1(ทำ)
- B09: แผน yolo2(ทำ) → จริง cyolo1(ทำ)
- B13: แผน yolo2(ทำ), cyolo1(ตรวจ) → จริง yolo1(ทำ), cyolo1(ตรวจ), yolo2(ทำ)
- (export ส่งเป็นฝั่ง yolo/cyolo ไม่ผูกบัญชี เพื่อให้ failover ของ agent-team ทำงาน → agent-team เลือกบัญชีในฝั่งเองตามโหลด/โควตา ดู references/run.md)
- event worker_stop:  → โควตา 91% ≥ เกณฑ์ 80%
- event worker_switch: B09 yolo2→yolo1 บัญชี yolo2 หยุดรับงาน: โควตา 91% ≥ เกณฑ์ 80%
- event worker_switch: B06 yolo2→yolo1 บัญชี yolo2 หยุดรับงาน: โควตา 91% ≥ เกณฑ์ 80%
- event worker_stop:  → โควตา 90% ≥ เกณฑ์ 80%
- event worker_stop:  → โควตา 85% ≥ เกณฑ์ 80%
- event worker_stop:  → โควตา 83% ≥ เกณฑ์ 80%

## ตัวปรับเวลา k (calib.json)

`/workspace/plans/calib.json`: {"yolo": 0.7655, "image": 0.1311, "cyolo": 0.1171, "review": 1.2533}

k = นาทีจริง ÷ นาทีแผน (ก่อนคูณ k) แยกตามสกิล · `plan` ครั้งถัดไปคูณเวลาแต่ละบล็อกด้วย k ของสกิลนั้น
