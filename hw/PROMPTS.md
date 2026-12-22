# PROMPTS · พรอมต์ที่ใช้จริง · ReceiptRush ข้อ 8 แทร็ก B · เลขผู้สอบ 12

ที่มา: `graph.json` ของ run `id12-receiptrush-b-20261221-172727` (คัดจาก `/workspace/.agent-team/<run_id>/graph.json` ตรงตัว · ไม่แก้ข้อความ) · บัญชีที่รันจริงอ่านจาก `ledger.jsonl` ของ run เดียวกัน · คำตอบของแต่ละบล็อกอยู่ใน `out/<บล็อก>.md` ของ run (คัดลง `hw/results/answers/` โดยผู้ควบคุมตอนปิดงาน)

## 0. ลำดับงานและคำสั่งของผู้ควบคุม (ไม่ใช่พรอมต์ของ AI)

| ขั้น | สิ่งที่ทำ | ที่มา |
|---|---|---|
| วางแผน | สกิล `dag-planner` แตกงานเป็น 14 บล็อก (`/workspace/plans/id12-receiptrush-b/blocks.json` · `PLAN.md` · `dag.png` · `gantt-plan.png`) แล้วส่งออก `graph.json` | `/workspace/final-hw/DECISIONS.md` (17:30 เริ่ม Track B) |
| รัน | สกิล `agent-team` (`team.py run … --workers yolo2,cyolo1,yolo1 --per-account 2 --max-total 4`) และ `--resume` หลังโควตาหมด/ย้ายบัญชี | `run.log` · `run2.log` … `run9.log` ของแผน · board |
| ย้ายบัญชี | yolo2 หยุดรับงานเมื่อโควตา ≥ 80% (18:02 · 23:09) · B06 B09 ย้ายไป yolo1 · B08 B09 B14 ย้ายไป cyolo1 แล้ว B14 กลับมา yolo2 | `ledger.jsonl` แถว `worker_stop` / `worker_switch` · DECISIONS 18:12 |
| B14 รอบต่อ | B14 ครั้งแรก (yolo2 · 08:34–09:24) หมดเวลา 3000 s (ledger แถว `B14` `status: timeout`) · `--resume` ครั้งที่ 10 (`run10.log` 09:56) รัน B14 ต่อด้วยพรอมต์เดิมในหัวข้อ 1 · ทำต่อจากไฟล์ที่ครั้งแรกเขียนไว้ (`msgs/B14__progress.md`) | `run9.log` · `run10.log` · `ledger.jsonl` |
| ตรวจไขว้ | B13 ผ่านลูปเขียน–ตรวจของ team.py 12 รอบ (ผู้ตรวจ Codex `cyolo1`) | [`test/PLAN-REVIEW.md`](test/PLAN-REVIEW.md) |

## 1. พรอมต์ของแต่ละบล็อก (ตรงตัวจาก graph.json)

### B01 · บัญชีที่กำหนด `yolo` · ความยาก 4 · ขึ้นกับ —

รันจริง: B01@yolo2 (claude claude-opus-5-5, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B01 (1 ใน 14 บล็อก): โครง hw/ + สัญญากลาง CONTRACT.md
รายละเอียดงาน: บล็อกแรก: เขียนสัญญาที่ทุกบล็อกอ่าน อย่าเขียนโค้ดแอป ใช้ค่าตายตัวจาก PROBLEM.md/WEB-SPEC.md/EVIDENCE-AND-SERVING.md/FORMATS-AND-REPO.md และหัวข้อ schema ใน CENTRAL-README.md (ชื่อ service web db nginx mock-ai-0 mock-ai-1 ตามที่ WEB-SPEC.md ระบุ พอร์ต 3430, upstream vLLM 8001 และ 8002 หลัง NGINX 8080, log_format hw) ค่าตายตัวของข้อ 8: max_tokens 512, JSON ตอบ {"items":[{"name","qty","price"}],"total":"..."}, วิธีแปลงยอดเงิน (ตัดตัวอักษรที่ไม่ใช่ 0-9), conf = exp(ผลรวม logprob ของ token ที่เป็นค่าของช่อง total), JSON แปลงไม่ได้หรือถูกตัดที่ max_tokens = answer เป็น null และรายการเป็น ERROR (G5) โหมดจำลอง AI_MODE=mock ใช้ชื่อไฟล์ i<I>_s<S>_t<T> ตาม PROBLEM.md หัวข้อ 4 ใช้ชื่อไฟล์ผลกับ schema ให้ตรงตัวอักษรกับ CENTRAL-README.md
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/docs/CONTRACT.md (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): มีโครงโฟลเดอร์ hw/ ครบตาม FORMATS-AND-REPO.md และ CONTRACT.md ครบ 8 หัวข้อ: service/พอร์ต · env + hw/app/.env.example (ไม่มีความลับจริง) · HTTP contract web→NGINX→vLLM แบบ OpenAI-compatible (POST /v1/chat/completions, ภาพเป็น data URL, stream true, stream_options include_usage, logprobs, X-Request-Id, X-Upstream, Bearer key, ชื่อโมเดล baseline กับ trained) · ตาราง DB/Outbox · data-testid/data-* ทั้งหมดของ WEB-SPEC.md · schema ของ predictions/loadgen_raw/summary/failover_timeline (ช่องเฉพาะแทร็ก B: text, logprobs, completion_tokens, stream_broken, ttft_ms, speed_tps) · แผนที่ไฟล์→บล็อกเจ้าของ · interface ฟังก์ชันกติกา R1-R4/G1-G12 และฟังก์ชันแปลง raw.text เป็น answer {total,n_items,sum_items,conf_pct} (JS ใน web และ Python mirror ใน ai/eval ใช้ test vectors ชุดเดียวกันที่ hw/test/vectors/rules-vectors.json เจ้าของคือ B04)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/docs/CONTRACT.md)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B03 · บัญชีที่กำหนด `cyolo` · ความยาก 1 · ขึ้นกับ —

รันจริง: B03@cyolo1 (codex gpt-6.1-terra, ok)

````text
ภาพประกอบเว็บ: โลโก้ + ภาพสถานะว่าง. (ภาพสำหรับโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง) เงื่อนไขที่ต้องครบ: PNG โลโก้ ReceiptRush (ใบเสร็จและเครื่องหมายถูก สีสุภาพ พื้นโปร่ง) ใช้ในหัวเว็บ ไม่มีข้อความของบุคคลจริง
````

### B04 · บัญชีที่กำหนด `cyolo` · ความยาก 3 · ขึ้นกับ B01

รันจริง: B04@cyolo1 (codex gpt-6.1-terra, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B04 (1 ใน 14 บล็อก): กติกา R1-R4/G1-G12 + แปลงคำตอบโมเดล + DB schema + Outbox + Dispatcher
รายละเอียดงาน: คิดสถานะที่เว็บเท่านั้น ฝั่ง GPU ส่งเฉพาะข้อความตอบ อย่าเดาเกณฑ์ ใช้ตารางค่าขอบใน PROBLEM.md เทียบเป็นจำนวนเต็ม (ยอดเงิน T≥500000 เตือน, |S−T|×100>T เตือน, I=0 ALERT, T null หรือ ≤0 INVALID, G7 ลำดับความรุนแรง) อ้างอิงแบบอย่างโมดูลของแทร็ก A ได้แต่ต้องเขียนกติกาใหม่ตามข้อ 8
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/app/web/lib/rules.mjs (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): rules.mjs (ฟังก์ชันล้วน R1-R4 G1-G12 ตาม PROBLEM.md และ parseModelText: raw.text→answer {total,n_items,sum_items,conf_pct} ด้วยวิธีแปลงยอดเงินของโจทย์ JSON เสีย/ถูกตัด=null) + hw/test/vectors/rules-vectors.json (ค่าขอบทุกจุดทั้ง 3 ด้านของ R1-R4 และ G1-G12 และตัวอย่างข้อความตอบของโมเดลทั้งแบบดีและแบบเสีย) + hw/app/web/db/schema.sql + outbox/dispatcher module (G4 ด่วนไม่เกิน 4 ติดกัน, G5 ลองซ้ำไม่เกิน 3 ครั้ง timeout 60 วินาที, SKIP LOCKED) และ node --test ผ่านทั้งหมดโดยไม่ใช้ DB จริง
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/docs/CONTRACT.md (ผลของ B01: โครง hw/ + สัญญากลาง CONTRACT.md)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/app/web/lib/rules.mjs)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B08 · บัญชีที่กำหนด `yolo` · ความยาก 4 · ขึ้นกับ B01

รันจริง: B08@yolo2 (claude claude-opus-5-5, error) · B08@cyolo1 (codex gpt-6.1-terra, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B08 (1 ใน 14 บล็อก): สคริปต์เตรียมข้อมูล + เทรน LoRA Qwen3-VL-2B ตาม TRAINING-RECIPE
รายละเอียดงาน: ห้ามใช้ split test ห้ามแตะ hidden_eval ถ้าไม่มีอินเทอร์เน็ตหรือชุดข้อมูลให้ทดสอบด้วยภาพสังเคราะห์ขนาดเล็กตามโครงเดียวกัน และบันทึกว่าไม่ได้ทดสอบกับข้อมูลจริง อ่านค่า SEED/NONCE จาก env เท่านั้น ห้ามเขียนค่าลงไฟล์ ห้ามใช้ adapter เดิมของบทเรียน ตรวจว่า train-log.csv ทุกบรรทัดมีช่อง tag และเวลา UTC ตามสคีมา และ val-log.csv มี 1 แถวต่อ epoch จริง ไม่มีแถวเกินจาก callback ซ้ำ (บทเรียนจากแทร็ก A)
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/app/ai/train/train.py (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): ai/train/: ดาวน์โหลด cord-v2 เฉพาะ split train (800) และ validation (100) ห้ามแตะ test · prepare.py สร้าง split.json + DATA-CARD.md · train.py (อ้าง lesson-reference/train.py ปรับตามโจทย์ข้อ 8: prompt ชุดเดียวทุกที่ที่ results/train/prompt.md, โครงคำตอบ items/total, max_tokens 512, loss เฉพาะ token คำตอบรวม <|im_end|>, วัดวินาที/epoch จริงแล้วกำหนด epochs ให้เทรน ~35-40 นาที ไม่เกิน 60, warmup_steps ไม่ใช่ warmup_ratio, ไม่ตั้ง HF_HUB_OFFLINE=1, checkpoint แบบ atomic resume ได้, seed จาก nonce ผ่าน env เท่านั้น, เขียน train-log.csv/val-log.csv/train-config.json/model-card.json/curves.png ตาม schema ใน FORMATS-AND-REPO.md และ adapter.tar.gz + sha256) · audit.py ตรวจกับ processor/tokenizer เท่านั้น (chat template, mask loss, ความยาว token คำตอบสูงสุดต้อง < 512, ขนาดภาพ) บันทึกผลใน hw/results/train/AUDIT.md · select ค่า checkpoint/prompt ด้วย validation เท่านั้น · smoke test บน CPU ผ่าน (ใช้โมเดลจำลองหรือข้อมูลสังเคราะห์ ไม่โหลดน้ำหนักโมเดลเต็ม)
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/docs/CONTRACT.md (ผลของ B01: โครง hw/ + สัญญากลาง CONTRACT.md)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/app/ai/train/train.py)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B10 · บัญชีที่กำหนด `cyolo` · ความยาก 3 · ขึ้นกับ B01

รันจริง: B10@cyolo1 (codex gpt-6.1-terra, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B10 (1 ใน 14 บล็อก): serve บนเครื่องเช่า: vLLM 1 replica ต่อ GPU + NGINX GPU + setup
รายละเอียดงาน: บทเรียนแทร็ก A: ภาพ vastai/pytorch ใช้ CUDA บนการ์ด GeForce ไม่ได้ ห้ามอ้างอิง Vast CLI ที่ต้องกรอก y/N ให้ใช้ยืนยันอัตโนมัติ README ครูบอก pip install vllm ดึง transformers 5 มาด้วย ให้ระบุรุ่น vllm ที่ pin ได้ในสคริปต์ผ่านตัวแปรและบันทึกรุ่นลง model-card
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/app/ai/serve/start_cluster.sh (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): ai/serve/: setup_rented.sh (ใช้ image pytorch/pytorch:*-cuda12.x-cudnn9-runtime ติดตั้ง vllm ใน venv แยกไม่ทับ torch ของ image ตรวจ torch.cuda.is_available() และ device_count()=2 ติดตั้ง nginx libgl1 libglib2.0-0 รองรับ transformers 5) · start_cluster.sh รับโหมด c1 (1 replica GPU0 --max-num-seqs 1) c2 (1 replica GPU0 continuous batching --max-num-seqs ≥2) c3 (2 replica ทั้ง 2 GPU พอร์ต 8001 กับ 8002) และเสิร์ฟ baseline กับ trained (LoRA --enable-lora) ใต้ชื่อโมเดลตาม CONTRACT · nginx_gpu.conf (least_conn, proxy_next_upstream error timeout non_idempotent, proxy_buffering off สำหรับ stream, max_fails/fail_timeout, log_format hw, ไม่มีคีย์จริง ใช้ include ไฟล์แยก) · stop_group.sh หยุด replica พอร์ต 8002 · healthcheck · ไฟล์ .sh ใช้ LF · ทดสอบสร้างคำสั่ง/คอนฟิกบน CPU ผ่าน (ไม่ต้องรัน vLLM จริง)
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/docs/CONTRACT.md (ผลของ B01: โครง hw/ + สัญญากลาง CONTRACT.md)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/app/ai/serve/start_cluster.sh)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B12 · บัญชีที่กำหนด `cyolo` · ความยาก 3 · ขึ้นกับ B01

รันจริง: B12@cyolo1 (codex gpt-6.1-terra, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B12 (1 ใน 14 บล็อก): เครื่องมือหลักฐาน: dashboard · capture · blur · xfer · ffmpeg · gif · backcheck
รายละเอียดงาน: ห้ามอ่าน/เก็บ storage state ของ Vast.ai ลงใน repo ให้รับ path จาก env เท่านั้น ใช้ Playwright ที่ติดตั้งใน container แล้ว เครื่องมือเหล่านี้มีผลแล้วในแทร็ก A ที่ /workspace/final-hw/track-a/hw/app/dashboard อ่านเป็นแบบอย่างได้ แต่ต้องปรับให้ตรงแทร็ก B (label hw-12b, ช่องคะแนน, ชื่อไฟล์) และไม่ใช้ไฟล์เดิมโดยไม่ตรวจ ห้ามเชื่อ recorder ใด ๆ ที่ไม่ใช่ t0_kit/recorder.py ของครู
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/app/dashboard/index.html (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): dashboard 4 ช่อง 1280x720 (Vast Instances, nvidia-smi 2 GPU, กราฟ loss, ความคืบหน้า eval, มุมจอ UTC/nonce/commit/phase) · capture.cjs จับ JPEG q70 กว้าง 1280 ≤150 KB ทุก 20 วินาที (±5) เขียน .tmp→ตรวจ decode/ขนาด→rename + ฉีด CSS เบลออีเมล/ยอดเงิน/key + ส่งภาพขึ้นเครื่องเช่าทันที · xfer.py แบ่งก้อน+sha256+resume · mk_timelapse.sh (ffmpeg) · gif.cjs 960px 10fps ≤20s ≤3MB พร้อม ffprobe ตรวจ รวม ≤90MB · backcheck.cjs (≤60s เบลอข้อมูลส่วนตัว) · destroy ที่ยืนยัน y อัตโนมัติ · ทดสอบแต่ละตัวกับหน้าจำลอง ผ่าน
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/docs/CONTRACT.md (ผลของ B01: โครง hw/ + สัญญากลาง CONTRACT.md)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/app/dashboard/index.html)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B02 · บัญชีที่กำหนด `yolo` · ความยาก 3 · ขึ้นกับ B01

รันจริง: B02@yolo2 (claude claude-opus-5-5, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B02 (1 ใน 14 บล็อก): เอกสารกลุ่ม A: User Stories · Requirements · Design · Test data
รายละเอียดงาน: เกณฑ์คะแนน A1 A2a A2b A2c A3a A3b A3c A4 ใน RUBRIC.md ต้องครบทุกข้อ อ้างคำพูดจากหัวข้อ 1.1 ใน PROBLEM.md ตรง ๆ ไม่แต่งเพิ่ม ห้ามเพิ่มฟีเจอร์ที่โจทย์ไม่ได้ขอเป็น Must (ถ้าเพิ่มเองต้องระบุว่า Could และไม่ใช่ข้อกำหนดของครู) Mermaid ต้องเรนเดอร์บน GitHub ได้ (ตรวจไวยากรณ์) ตัวเลข SLO และค่าเป้าหมายต้องตรงไฟล์โจทย์ BUGS-SECRET.md เป็นไฟล์ที่ผู้ทดสอบ (B14) ไม่เปิดก่อนรัน BUG-HUNT
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/docs/DESIGN.md (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): มีครบ 5 ไฟล์ใน hw/docs: USER-STORIES.md (≥15 เรื่อง Must/Should/Could อ้างบทสัมภาษณ์ 3 บทบาท staff/reviewer/admin จากหัวข้อ 1.1 ใน PROBLEM.md) · REQUIREMENTS.md (FR · BR G1-G12+R1-R4 ค่าขอบ 3 จุดตรงโจทย์ · NFR≥6 พร้อม SLO ttft p95≤2000ms speed p5≥15 tps error<1% และเกณฑ์คุณภาพ total_exact_pct≥85.0 กับดีกว่า baseline≥5.0 · ตาราง US→REQ ครอบทุก Must) · DESIGN.md (Mermaid 4 ภาพ Architecture/ER/Sequence/State · API contract Dispatcher-NGINX · Outbox/Dispatcher G3-G6 · ข้อกำหนดเว็บเพื่อการตรวจครบ 5 ส่วน) · TEST-DATA.md (ข้อมูลค่าขอบทุกจุด R1-R4) · BUGS-SECRET.md (3 กติกาที่ผิดพร้อมค่าขอบที่ผิด เลือกจาก R1-R4 และ G3-G6 ให้ตรวจจับได้จริง)
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/docs/CONTRACT.md (ผลของ B01: โครง hw/ + สัญญากลาง CONTRACT.md)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/docs/DESIGN.md)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B05 · บัญชีที่กำหนด `cyolo` · ความยาก 3 · ขึ้นกับ B04

รันจริง: B05@cyolo1 (codex gpt-6.1-terra, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B05 (1 ใน 14 บล็อก): เว็บ API: auth · สิทธิ์ · ส่งชุด · ผล · แก้ผล · รายงาน · telemetry · test hooks
รายละเอียดงาน: อ่าน hw/docs/CONTRACT.md และโมดูลของ B04 เท่านั้น ห้ามแก้ไฟล์ B04 หน้าเว็บ UI เป็นของ B06 ให้ B05 เปิด route ที่ UI ต้องใช้ตาม CONTRACT ห้ามเพิ่มตัวกรอง/ฟีเจอร์ที่ WEB-SPEC.md ไม่ได้กำหนด
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/app/web/server.mjs (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): server.mjs + Dockerfile ของ web: /api/health={status:ok} · ล็อกอิน 4 บัญชี (staff1 staff2 reviewer1 admin1 รหัสผ่านตาม WEB-SPEC.md) · G1-G3 G6(429+Retry-After) G8 G9 G11 G12 · แก้ผลเฉพาะ reviewer พร้อมเหตุผล ≥10 ตัวอักษร เก็บผลเดิม ผู้แก้ เวลา · รายงานรายวันแยกแผนกตามวันไทย อัตราปกติ และสีแดงเมื่อ <80.0 พร้อม CSV · /api/test/reset และ /api/test/dispatcher (ต้องมี X-Test-Key) · data-seq/data-attempts · /telemetry ข้อมูล upstream · build-stamp data · เรียก AI ผ่าน OpenAI-compatible endpoint ตาม CONTRACT (โหมด mock ใช้ mock-ai) · บริการรันได้ด้วย node โดยไม่มี GPU และ node --test ของ API ผ่าน
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/app/web/lib/rules.mjs (ผลของ B04: กติกา R1-R4/G1-G12 + แปลงคำตอบโมเดล + DB schema + Outbox + Dispatcher)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/app/web/server.mjs)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B11 · บัญชีที่กำหนด `cyolo` · ความยาก 3 · ขึ้นกับ B10

รันจริง: B11@cyolo1 (codex gpt-6.1-terra, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B11 (1 ใน 14 บล็อก): loadgen c1/c2/c3 + failover + summary + selfcheck (สตรีม)
รายละเอียดงาน: ใช้สูตร ttft_ms กับ speed_tps ตามตารางใน EVIDENCE-AND-SERVING.md ตัวอักษรต่อตัวอักษร (chunk แรกที่มีข้อความคำตอบ ไม่นับ chunk เปิดที่ content ว่าง) error รวมสตรีมขาดก่อน [DONE] และ completion_tokens<2
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/app/ai/loadgen/loadgen.py (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): loadgen.py (closed-loop think time 0, stream true + include_usage + temperature 0 + max_tokens 512, ขั้น N ตามโจทย์ข้อ B: 1,2,4,8,16,32,64,128,256,512, warm-up 10s + วัด 60s, หยุดเมื่อไม่ผ่าน SLO 2 ขั้นติดกัน, บันทึก loadgen_raw.jsonl ตาม schema ทุกคำขอ ได้แก่ t_start t_first t_end completion_tokens stream_broken request_id) · failover.py (N_f=max(1,floor(c3*0.5)), 90s, หยุดกลุ่ม GPU 1 พอร์ต 8002 ที่วินาที 30, นับ error และ stream_broken ใน 3 ช่วง, failover_timeline.json) · summarize.py (นิยามเดียวกับ hw_checker: nearest-rank p95 ของ ttft_ms, p5 ของ speed_tps, capacity, error, tokens_per_s) · selfcheck.py ตรวจ K7 K8 K9 K10 K11 K12 K15 + โครง repo + เพดานขนาดไฟล์ · ทดสอบกับ mock stream ผ่าน
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/app/ai/serve/start_cluster.sh (ผลของ B10: serve บนเครื่องเช่า: vLLM 1 replica ต่อ GPU + NGINX GPU + setup)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/app/ai/loadgen/loadgen.py)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B06 · บัญชีที่กำหนด `yolo` · ความยาก 3 · ขึ้นกับ B05, B03

รันจริง: B06@yolo1 (claude None, worker_switch) · B06@yolo1 (claude claude-opus-5-5, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B06 (1 ใน 14 บล็อก): UI Next.js ทุกหน้า + data-testid + build-stamp
รายละเอียดงาน: ข้อควรระวังจากแทร็ก A: build-stamp ต้องอยู่ทุกหน้าแม้ 403 และห้ามเพิ่มตัวกรองที่ไม่อยู่ใน WEB-SPEC.md ให้ตรง data-testid ตามตัวอักษร
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/app/web/pages/index.jsx (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): หน้า /login /submit /results /report /telemetry ภาษาไทย มี data-testid และ data-* ครบตามตารางใน WEB-SPEC.md ทุกแถว · build-stamp (ค่าเดียวกับป้ายเครื่อง/commit ตาม WEB-SPEC) ท้ายทุกหน้า รวมหน้า 403 และหน้าผิดสิทธิ์ · /results ไม่แบ่งหน้า ≥300 แถว · ผู้ไม่มีสิทธิ์ถูกพากลับ /login หรือ 403 · แสดงข้อความตอบเดิมของโมเดลและผลหลังแก้ · next build ผ่าน
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/app/web/server.mjs (ผลของ B05: เว็บ API: auth · สิทธิ์ · ส่งชุด · ผล · แก้ผล · รายงาน · telemetry · test hooks)
- /workspace/plans/id12-receiptrush-b/app/hw/app/web/public/receiptrush-logo.png (ผลของ B03: ภาพประกอบเว็บ: โลโก้ + ภาพสถานะว่าง)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/app/web/pages/index.jsx)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B07 · บัญชีที่กำหนด `cyolo` · ความยาก 2 · ขึ้นกับ B05

รันจริง: B07@cyolo1 (codex gpt-6.1-terra, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B07 (1 ใน 14 บล็อก): docker compose + NGINX (จำลอง) + mock-ai + BUG_MODE
รายละเอียดงาน: ถ้าไม่มี docker ในที่รันให้ตรวจ yaml/สคริปต์ด้วยเครื่องมือที่มี อ่านชุดข้อมูลบั๊กจาก hw/docs/BUGS-SECRET.md (B02) ถ้ายังไม่มีไฟล์ให้ใช้ ID กติกาจาก CONTRACT
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/app/docker-compose.yml (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): docker-compose.yml ชื่อ service ตาม WEB-SPEC.md · nginx least_conn + failover + log_format hw เขียนที่ hw/app/logs/nginx_access.log · mock-ai เลียนแบบ OpenAI-compatible stream ตอบตามชื่อไฟล์ i<I>_s<S>_t<T> (poison=500, fail2=500 สองครั้งแรก, MOCK_DELAY_MS ตาม WEB-SPEC) · BUG_MODE=1 ทำกติกาผิด 3 ข้อตาม BUGS-SECRET.md · .env.example ตาม CONTRACT · /api/health 200 ภายใน 600 วินาทีหลัง docker compose up -d --build · docker compose config ผ่าน
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/app/web/server.mjs (ผลของ B05: เว็บ API: auth · สิทธิ์ · ส่งชุด · ผล · แก้ผล · รายงาน · telemetry · test hooks)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/app/docker-compose.yml)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B09 · บัญชีที่กำหนด `yolo` · ความยาก 3 · ขึ้นกับ B08, B04

รันจริง: B09@yolo1 (claude None, worker_switch) · B09@cyolo1 (codex gpt-6.1-terra, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B09 (1 ใน 14 บล็อก): สคริปต์ประเมิน: validation + ชุดลับผ่าน NGINX + COMPARE
รายละเอียดงาน: สคริปต์ต้อง ‘ครั้งเดียวจบ’ สำหรับชุดลับ อย่าให้โค้ดอ่านเนื้อภาพชุดลับเพื่ออย่างอื่นนอกจากส่งให้ NGINX ห้ามบันทึกภาพชุดลับลงที่ใด ๆ นอกเครื่องเช่า เสนอขั้นตอน M4b ให้เจ้าของดูด้วยตาเอง (สร้างรายการ id ที่ตอบผิดให้เจ้าของเลือก ไม่ส่งให้ LLM ใด ๆ)
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/app/ai/eval/evaluate.py (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): evaluate.py (1) val_predictions.jsonl ตาม schema พร้อมเฉลย (2) ยิงชุดลับผ่าน http://127.0.0.1:8080 ตามลำดับ ORDER ที่คำนวณจาก nonce 1 คำขอต่อ id baseline ก่อน trained ไม่ส่งซ้ำ stream:false หรือ stream ตามสัญญา temperature 0 max_tokens 512 เก็บ text และ logprobs ของ token ที่เป็นค่า total บันทึก error ไม่ตัดทิ้ง บันทึกความคืบหน้าเป็นไฟล์เพื่อ resume (3) metrics.py คำนวณ json_valid_pct total_exact_pct items_exact_pct ตามตัวอย่าง 5 ใบในโจทย์ (ได้ 100.0/80.0/60.0) (4) parse mirror ของ rules.mjs ผ่าน rules-vectors.json เดียวกัน (5) compare.py สร้างตัวเลขสำหรับ COMPARE.md · ทดสอบกับ mock server ด้วยข้อมูลสังเคราะห์ ผ่าน
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/app/ai/train/train.py (ผลของ B08: สคริปต์เตรียมข้อมูล + เทรน LoRA Qwen3-VL-2B ตาม TRAINING-RECIPE)
- /workspace/plans/id12-receiptrush-b/app/hw/app/web/lib/rules.mjs (ผลของ B04: กติกา R1-R4/G1-G12 + แปลงคำตอบโมเดล + DB schema + Outbox + Dispatcher)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/app/ai/eval/evaluate.py)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B13 · บัญชีที่กำหนด `any` · ความยาก 3 · ขึ้นกับ B02

รันจริง: B13#w1@yolo1 (claude claude-opus-5-5, ok) · B13#r1@cyolo1 (codex gpt-6.1-terra, ok) · B13#w1@yolo2 (claude claude-opus-5-5, ok) · B13#r1@cyolo1 (codex gpt-6.1-terra, ok) · B13#w2@yolo2 (claude claude-opus-5-5, ok) · B13#r2@cyolo1 (codex gpt-6.1-terra, ok) · B13#w1@yolo2 (claude claude-opus-5-5, ok) · B13#r1@cyolo1 (codex gpt-6.1-terra, ok) · B13#w2@yolo2 (claude claude-opus-5-5, ok) · B13#r2@cyolo1 (codex gpt-6.1-terra, ok) · B13#w1@yolo2 (claude claude-opus-5-5, ok) · B13#r1@cyolo1 (codex gpt-6.1-terra, ok) · B13#w1@yolo2 (claude claude-opus-5-5, ok) · B13#r1@cyolo1 (codex gpt-6.1-terra, ok) · B13#w2@yolo2 (claude claude-opus-5-5, ok) · B13#r2@cyolo1 (codex gpt-6.1-terra, ok) · B13#w1@yolo2 (claude claude-opus-5-5, ok) · B13#r1@cyolo1 (codex gpt-6.1-terra, ok) · B13#w2@yolo2 (claude claude-opus-5-5, ok) · B13#r2@cyolo1 (codex gpt-6.1-terra, ok) · B13#w1@yolo2 (claude claude-opus-5-5, ok) · B13#r1@cyolo1 (codex gpt-6.1-terra, ok) · B13#w2@yolo2 (claude claude-opus-5-5, ok) · B13#r2@cyolo1 (codex gpt-6.1-terra, ok)

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B13 (1 ใน 14 บล็อก): Test Plan ≥30 เคส + Charters + Exploration (ตรวจไขว้ต่างค่าย)
รายละเอียดงาน: ผู้ทำ = Claude ผู้ตรวจ = Codex เสมอ (เกณฑ์ D3) เขียนผลที่คาดไว้ก่อนผลที่พบใน EXPLORATION เมื่อถึงขั้น B14 บทเรียนแทร็ก A: เกณฑ์ผ่านที่ตรวจด้วย grep ตามตัวอักษรกำกวมจนต้องตัดสินว่า 'แผนผิด' ให้เขียนเกณฑ์ให้ตรวจได้จริงตั้งแต่ต้น
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/test/TEST-PLAN.md (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): TEST-PLAN.md มี Test Case ≥30 (รหัส TC-...) รวม Test Case ขั้นต่ำของ PROBLEM.md หัวข้อ 9 ครบทุกข้อ (18 ข้อ) · เกณฑ์ผ่านของทุก TC เขียนเป็นเงื่อนไขที่ตรวจได้ไม่คลุมเครือ (เช่น TC ที่ตรวจความลับต้องระบุรูปแบบ token ที่ค้นด้วย regex และไฟล์ที่ค้น) · ตาราง Traceability ทุก FR และ BR มี TC ≥1 · Exit Criteria เป็นตัวเลข ≥2 ข้อ · hw/test/CHARTERS.md ≥4 ใบ · ผู้ตรวจ (ต่างค่าย) ระบุข้อบกพร่องและผู้ทำแก้ครบข้อรุนแรงสูง
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/docs/DESIGN.md (ผลของ B02: เอกสารกลุ่ม A: User Stories · Requirements · Design · Test data)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนไฟล์ทั้งหมดของบล็อกตัวเองตามเกณฑ์เสร็จ (หลายไฟล์ได้ ไฟล์หลักคือ hw/test/TEST-PLAN.md)
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

### B14 · บัญชีที่กำหนด `yolo2` · ความยาก 4 · ขึ้นกับ B06, B07, B09, B11, B12, B13

รันจริง: —

````text
เป้าหมายรวมของโปรเจกต์: ReceiptRush ข้อ 8 (แทร็ก B) เลขผู้สอบ 12: เว็บ Next.js+PostgreSQL+docker compose (พอร์ต 3430) + สคริปต์เทรน LoRA Qwen3-VL-2B / ประเมิน / serve vLLM 2 GPU หลัง NGINX / loadgen + เอกสาร + ชุดทดสอบ ตามโครง repo ใน /workspace/final-hw/brief-b/FORMATS-AND-REPO.md ก่อนเริ่มทุกบล็อกให้อ่าน /workspace/final-hw/brief-b/TEAM-RULES.md, /workspace/final-hw/HANDOFF.md และไฟล์ brief-b ที่เกี่ยวกับบล็อกตัวเอง (PROBLEM.md, RUBRIC.md, WEB-SPEC.md, EVIDENCE-AND-SERVING.md, FORMATS-AND-REPO.md, TRAINING-RECIPE.md, lesson-reference/) path ผลทั้งหมดอยู่ใต้รากของ repo (= cwd) เช่น hw/docs/... งานของแทร็ก A ที่เสร็จแล้วอยู่ที่ /workspace/final-hw/track-a ใช้เป็นแบบอย่างอ่านอย่างเดียวได้ (โครง web/compose/nginx/dashboard/loadgen) แต่ต้องปรับให้ตรงโจทย์ข้อ 8 ทุกจุด และห้ามแก้ไฟล์ในนั้น ห้ามเห็นหรือใช้ชุดวัดผลลับ ห้ามแสดงความลับ ห้าม push ห้ามใช้ GPU ไฟล์ที่ต้องเขียนของบล็อกมีได้หลายไฟล์ ให้เขียนครบทุกไฟล์ในเกณฑ์เสร็จของบล็อกตัวเอง
คุณรับผิดชอบบล็อก B14 (1 ใน 14 บล็อก): รวม: e2e Playwright ทุก TC + GIF + BUG-HUNT + PLAN-REVIEW + เอกสารส่งมอบ
รายละเอียดงาน: อ่าน run_id จาก /workspace/plans/id12-receiptrush-b/run.json แล้วอ่าน ledger ที่ /workspace/.agent-team/<run_id>/ เพื่อเขียน PLAN-REVIEW.md ให้ตรงของจริง ห้ามเปิด BUGS-SECRET.md ก่อนรัน BUG-HUNT ห้ามแก้ผลทดสอบที่คาดหวังเพื่อให้ผ่าน แก้ไฟล์ของบล็อกอื่นได้เฉพาะบั๊กที่ทดสอบพบ และต้องบันทึกใน TEST-REPORT.md ทำเป็นขั้นตอน: เขียน e2e เป็นชุดทีละกลุ่ม รันทุกกลุ่ม แล้วทำ clean clone ตอนท้าย เขียนตัวเลขในรายงานจากผลรันจริงเท่านั้น
ไฟล์ผลที่ต้องเขียน: /workspace/plans/id12-receiptrush-b/app/hw/DELIVERY.md (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/id12-receiptrush-b/app)
เกณฑ์เสร็จ (ต้องตรวจได้): compose ขึ้นใน clone สะอาด health 200 ภายใน 600 วินาที · test/e2e รันทุก TC ผ่านหรือจัดสาเหตุ (เว็บผิด/แผนผิด/สคริปต์ผิด) พร้อม GIF ทุก TC ใน hw/evidence/gif (960px 10fps ≤3MB) · TEST-REPORT.md · EXPLORATION.md · BUG-HUNT.md ตรงผลรัน BUG_MODE=1 ใน hw/test/evidence/bughunt/ (เขียนสคริปต์ตรวจจับครบทุกกฎที่อาจผิด R1-R4 และ G3-G6 ก่อนรันแบบไม่ดูเฉลย) · PLAN-REVIEW.md ระบุบัญชี/CLI ผู้ตรวจที่ตรง ledger.jsonl ของ run นี้ · DELIVERY.md ตาราง US→REQ→TC→ผล + ข้อสรุปตาม Exit Criteria · hw/PROMPTS.md · submission.json ตาม FORMATS · rubric-check.md ตาราง A1..E3b→ไฟล์→วิธีตรวจ→ผล · ไม่แตะ README.md ที่รากของ repo (มีชื่อและรหัสพนักงานแล้ว) ใช้ build-stamp ของ commit ปัจจุบัน
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/id12-receiptrush-b/app/hw/app/web/pages/index.jsx (ผลของ B06: UI Next.js ทุกหน้า + data-testid + build-stamp)
- /workspace/plans/id12-receiptrush-b/app/hw/app/docker-compose.yml (ผลของ B07: docker compose + NGINX (จำลอง) + mock-ai + BUG_MODE)
- /workspace/plans/id12-receiptrush-b/app/hw/app/ai/eval/evaluate.py (ผลของ B09: สคริปต์ประเมิน: validation + ชุดลับผ่าน NGINX + COMPARE)
- /workspace/plans/id12-receiptrush-b/app/hw/app/ai/loadgen/loadgen.py (ผลของ B11: loadgen c1/c2/c3 + failover + summary + selfcheck (สตรีม))
- /workspace/plans/id12-receiptrush-b/app/hw/app/dashboard/index.html (ผลของ B12: เครื่องมือหลักฐาน: dashboard · capture · blur · xfer · ffmpeg · gif · backcheck)
- /workspace/plans/id12-receiptrush-b/app/hw/test/TEST-PLAN.md (ผลของ B13: Test Plan ≥30 เคส + Charters + Exploration (ตรวจไขว้ต่างค่าย))
บล็อกนี้เป็นบล็อกรวมระบบ/ทดสอบสุดท้าย (รันคนเดียว) แก้ไฟล์ของบล็อกอื่นได้เท่าที่จำเป็นเพื่อรวมและทดสอบ
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
````

## 2. พรอมต์ของลูปตรวจไขว้ใน team.py (บล็อกที่มีผู้ตรวจ · B13)

team.py สร้างพรอมต์ 2 แบบจากพรอมต์ของบล็อก (`n["prompt"]` = พรอมต์ของ B13 ข้างบน) · ข้อความคัดจาก `team.py` ตรงตัว:

````text
[ผู้เขียน รอบ r ≥ 2]
<พรอมต์ของบล็อก>

นี่คือรอบแก้ไขที่ <r>: งานรอบก่อนอยู่ที่ <out/B13.r<r-1>.work.md> และข้อแก้ไขจากผู้ตรวจอยู่ที่ <out/B13.r<r-1>.review.md> อ่านทั้งสองไฟล์แล้วส่งงานฉบับแก้ไขที่สมบูรณ์

[ผู้ตรวจ]
คุณคือผู้ตรวจ โจทย์ต้นฉบับ:
<พรอมต์ของบล็อก>

งานที่ต้องตรวจอยู่ในไฟล์ <out/B13.r<r>.work.md> (อ่านไฟล์นี้) เกณฑ์: <criteria ของบล็อก หรือ "ถูกต้อง ครบตามโจทย์">
ถ้างานผ่านเกณฑ์ ให้ตอบบรรทัดแรกว่า APPROVED แล้วตามด้วยเหตุผลสั้น ๆ
ถ้าไม่ผ่าน ห้ามเขียนคำว่า APPROVED ให้ตอบบรรทัดแรกว่า CHANGES แล้วระบุข้อแก้ไขเป็นข้อ ๆ
````

## 3. ส่วนหัวที่ team.py เติมหน้าพรอมต์ทุกบล็อก

ทุกครั้งที่เรียก team.py เติมบรรทัดบอก run id · รหัสบล็อก · บัญชี · ที่อยู่ board (`board.md`) และไฟล์ความคืบหน้า (`msgs/<บล็อก>__progress.md`) ก่อนพรอมต์ของบล็อก และเติมรายการไฟล์ผลของบล็อกที่ `depends_on` ให้อ่านเอง (ตัวอย่างของ B14 อยู่ในพรอมต์ที่ B14 ได้รับ: "ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม …")

