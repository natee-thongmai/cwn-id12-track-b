# DELIVERY · ReceiptRush (ข้อ 8 · แทร็ก B · เลขผู้สอบ 12) · E3a · E3b

## ข้อสรุป: **เฟส GPU เสร็จแล้ว · เหลือเฉพาะขั้นปิดงาน (push evidence-live ปิดงาน, tag/Release, ลบ token, public repo, Google Form)**

ตามกติกาของ TEST-PLAN §7 ("ผ่านครบ EX-1 – EX-10 → ส่งมอบได้ · ก่อนเช่าเครื่อง EX-8 – EX-10 นับว่าไม่ผ่าน") · ตัวเลขทั้งหมดตรงกับ [`test/TEST-REPORT.md`](test/TEST-REPORT.md) หัวข้อ 5 และไฟล์ผลดิบ · `hw/results/serving/summary.json` มีแล้ว (รอบ G รันบนเครื่อง GPU จริง)

| EX | ผลจริง | ผล |
|---|---|---|
| EX-1 TC ขั้นต่ำ 18 / 18 | 18 / 18 | ผ่าน |
| EX-2 TC ของ V1–V16 100% | 53 / 53 | ผ่าน |
| EX-3 รอบ A ≥ 127 / 133 · Critical/High เว็บผิดค้าง 0 | 131 / 133 (98.5%) · 0 | ผ่าน |
| EX-4 TC-BUG-1 ≥ 3 กติกา · รอบ C 100% | 5 ตาม prefix (3 ตามสาเหตุ: R2 R4 G3 · จับได้ 3 / 3) · 9 / 9 | ผ่าน |
| EX-5 TC-SEC-1 | ขั้น (1) exit 3 ไม่มี FAIL · ขั้น (2)–(5) ของเจ้าของงานยังไม่รัน | **ไม่ผ่าน** |
| EX-6 GIF 138 ไฟล์ตามเพดาน | 138 · bad 0 · รวม 15,430,090 ไบต์ | ผ่าน |
| EX-7 health ≤ 600 s · ชุด 30 ≤ 60 s | `total_s` 13 · 2.1 s | ผ่าน |
| EX-8 trained ≥ 85.0 · ส่วนต่าง ≥ 5.0 | validation (100 ภาพ): trained 97.0 · baseline 87.0 · ส่วนต่าง +10.0 (`results/train/COMPARE.md`) · ผลบนชุดลับตัดสินโดยผู้สอน | ผ่าน (บน validation)
| EX-9 TC-AI-5 · errors_40_90 = 0 · c3.capacity ≥ 1 | c3.capacity 512 (c2 128 · c1 2) · failover N=256: errors_40_90 = 0 (3 ครั้งใน 30–40 s) · error 0.0% ทุกระดับ (`results/serving/summary.json`, `SERVING.md`) | ผ่าน
| EX-10 TC-AI-4 · 6 · 7 | C1 e2e 10 ภาพแรกของ ORDER ผ่านเว็บ โหมด gpu · request_id พบใน nginx_access.log 10/10 (`results/deploy/E2E.md`) · TC-AI-6/7 ยังไม่ได้ตรวจซ้ำในรอบปิดงาน | ผ่านบางส่วน

EX ที่ยังไม่ผ่านเต็ม: **EX-5** (TC-SEC-1 ขั้น (2)–(5) ของเจ้าของงานยังไม่รัน) และ **EX-10** ผ่านบางส่วน (TC-AI-4 ผ่าน · TC-AI-6/7 ไม่ได้ตรวจซ้ำหลังเฟส GPU) · EX-8 และ EX-9 ผ่านแล้วด้วยผลจริงบนเครื่อง GPU · ส่วนเว็บ + โหมดจำลอง: clean clone health 200 ใน 13 s · รอบ A ผ่าน 131 / 133 · จับบั๊กที่ฝังไว้ได้ 3 / 3

ข้อบกพร่องที่ค้าง (ไม่ใช่ Critical / High): DEF-1 ชื่อไฟล์ไทยเป็น mojibake (Medium · `Busboy` ไม่ตั้ง `defParamCharset:'utf8'`) · DEF-2 restart nginx ในโหมดจำลองทำให้ mock หลุด (Low) · OBS-1 cookie ยังใช้ได้หลัง logout (Low) · รายละเอียด [`test/EXPLORATION.md`](test/EXPLORATION.md) · [`test/TEST-REPORT.md`](test/TEST-REPORT.md) หัวข้อ 4

สิ่งที่ต้องทำก่อนเปลี่ยนเป็น "ส่งมอบได้": (1) รอบ G บนเครื่องเช่า (เทรน · ประเมิน · loadgen · failover · cost) แล้วรัน TC-AI-4 – TC-AI-7 · (2) เจ้าของงานรัน TC-SEC-1 ขั้น (0) (2)–(5) หลังคืนเครื่อง · (3) กรอก `tag` และ `hw_final_commit` ใน `submission.json` · (4) แนะนำแก้ DEF-1 แล้วรันรอบ A ซ้ำ

## ตาราง User Story → Requirement → Test Case → ผล (เรื่อง Must ทั้ง 30 เรื่อง)

ที่มา: US → Requirement จาก [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) §5 · US → TC จาก [`test/TEST-PLAN.md`](test/TEST-PLAN.md) §6.4 · ผลจาก `hw/test/evidence/round-a/results/<TC>.json` (สร้างด้วย `python3 -I hw/test/e2e/make_delivery.py .`)

| User Story (Must) | Requirement (FR · BR · NFR) | Test Case (TEST-PLAN §6.4) | ผล (รอบ A · ไฟล์ผล) |
|---|---|---|---|
| US-01 อัปโหลดเป็นชุด | FR-02 · FR-04 · BR-G1 · NFR-10 | TC-G1-1 · TC-G1-4 · TC-OUT-1 | ผ่าน 3/3 |
| US-02 ขนาดชุด 1–30 | FR-03 · BR-G1 | TC-G1-1 – TC-G1-4 | ผ่าน 4/4 |
| US-03 ชนิดและขนาดไฟล์ | FR-03 · BR-G2 | TC-G2-1 – TC-G2-8 | ผ่าน 8/8 |
| US-04 ชุดด่วน ≤ 5 | FR-02 · FR-03 · BR-G3 | TC-G3-1 – TC-G3-4 | ผ่าน 4/4 |
| US-05 ด่วนแซงคิว 4 : 1 | FR-05 · BR-G4 | TC-G4-1 – TC-G4-5 | ผ่าน 5/5 |
| US-06 อ่านรายการและยอดรวม | FR-06 · FR-07 · FR-10 · NFR-13 | TC-ANS-5 · TC-REQ-1 · TC-RES-2 | ผ่าน 3/3 |
| US-07 ยอดเงินคิดจากตัวเลข | FR-07 · NFR-13 | TC-ANS-3 · TC-ANS-5 | ผ่าน 2/2 |
| US-08 เกินวงเงิน R1 | FR-08 · BR-R1 · BR-G7 | TC-R1-1 – TC-R1-3 | ผ่าน 3/3 |
| US-09 รายการไม่ตรงยอด R2 | FR-08 · BR-R2 · BR-G7 | TC-R2-1 – TC-R2-6 | ผ่าน 6/6 |
| US-10 ไม่มีรายการ R3 | FR-08 · BR-R3 · BR-G7 | TC-R3-1 – TC-R3-3 | ผ่าน 3/3 |
| US-11 อ่านยอดรวมไม่ได้ R4 | FR-08 · BR-R4 · BR-G7 | TC-R4-1 – TC-R4-3 · TC-ANS-1 | ผ่าน 4/4 |
| US-12 เข้าหลายข้อ G7 | FR-08 · BR-G7 | TC-PRI-1 – TC-PRI-5 | ผ่าน 5/5 |
| US-13 แก้ผลพร้อมเหตุผล | FR-11 · FR-15 · BR-G8 · BR-G12 | TC-G8-1 – TC-G8-9 | ผ่าน 9/9 |
| US-14 ผลเดิมยังอยู่ | FR-11 · BR-G8 | TC-G8-2 · TC-G8-10 · TC-G8-12 | ผ่าน 3/3 |
| US-15 รายงานรายวัน | FR-12 · BR-G9 | TC-G9-1 – TC-G9-5 | ผ่าน 5/5 |
| US-16 เลือกวันของรายงาน | FR-12 · BR-G9 | TC-G9-7 · TC-G9-8 · TC-G11-4 | ผ่าน 3/3 |
| US-17 สีแดง < 80.0 | FR-12 · BR-G10 | TC-G10-1 – TC-G10-3 | ผ่าน 3/3 |
| US-18 CSV | FR-13 · BR-G11 | TC-G11-1 – TC-G11-4 | ผ่าน 4/4 |
| US-19 เห็นเฉพาะแผนกตัวเอง | FR-01 · FR-10 · FR-15 · BR-G12 | TC-G12-1 · TC-G12-2 | ผ่าน 2/2 |
| US-20 ผู้ตรวจทานเห็นทุกแผนก | FR-01 · FR-10 · FR-15 · BR-G12 | TC-G12-3 | ผ่าน 1/1 |
| US-21 ผู้ดูแลระบบดูสถานะอย่างเดียว | FR-01 · FR-14 · FR-15 · BR-G12 · NFR-09 | TC-G12-4 – TC-G12-6 · TC-TEL-1 | ผ่าน 4/4 |
| US-22 หน้าสถานะระบบ | FR-14 · BR-G6 · NFR-06 | TC-TEL-1 · TC-TEL-2 · TC-LB-1 | ผ่าน 3/3 |
| US-23 ลองซ้ำ 3 ครั้ง | FR-09 · BR-G5 | TC-G5-1 – TC-G5-8 | ผ่าน 8/8 |
| US-24 คิวเต็ม 429 | FR-03 · BR-G6 · NFR-14 | TC-G6-1 – TC-G6-10 | ผ่าน 10/10 |
| US-25 ผลขึ้นไวและไหลต่อเนื่อง | FR-06 · FR-22 · NFR-01 · NFR-02 | TC-REQ-1 · TC-AI-5 | ผ่าน 1/2 · ยังไม่รัน (รอระยะ C) TC-AI-5 |
| US-26 ไม่สำเร็จ < 1% | FR-22 · NFR-03 | TC-AI-5 | ผ่าน 0/1 · ยังไม่รัน (รอระยะ C) TC-AI-5 |
| US-27 ยอดรวมแม่น ≥ 85 | FR-20 · FR-21 · NFR-04 · NFR-05 · NFR-12 · NFR-13 | TC-AI-2 · TC-AI-3 · TC-AI-4 · TC-AI-7 | ผ่าน 2/4 · ยังไม่รัน (รอระยะ C) TC-AI-4 TC-AI-7 |
| US-28 ข้อมูลภายในและ key | FR-06 · FR-15 · FR-19 · BR-G12 · NFR-08 · NFR-09 | TC-SEC-1 – TC-SEC-3 · TC-AUTH-1 · TC-AUTH-2 | ผ่าน 4/5 · ไม่ผ่าน TC-SEC-1 |
| US-29 GPU 2 ใบ Failover · ไม่หาย | FR-04 · FR-19 · FR-22 · NFR-06 · NFR-07 | TC-FO-1 · TC-OUT-1 · TC-AI-5 | ผ่าน 3/3 (TC-AI-5 ผ่านบนเครื่อง GPU: failover N=256 errors_40_90 = 0) |
| US-30 ปิดเครื่องคืน | FR-23 · NFR-11 | TC-AI-6 | ผ่าน 0/1 · ยังไม่รัน (รอระยะ C) TC-AI-6 |

สรุปตาราง: 
Must 30 เรื่อง · ผ่านครบทุก TC 24 เรื่อง · ยังไม่ครบ 6 เรื่อง · เรื่องที่ยังไม่ครบทั้ง 6 เรื่อง (US-25 – US-30) ขึ้นกับ TC-AI-4 – TC-AI-7 (รอบ G) หรือ TC-SEC-1 (ขั้นของเจ้าของงาน) · ไม่มีเรื่อง Must ใดที่มี TC ล้มเพราะเว็บผิด
