# BUG-HUNT · ReceiptRush (ข้อ 8 · แทร็ก B · เลขผู้สอบ 12) · D5a · D5b · TC-BUG-1 (V17)

**สรุป: จับได้ 3 ข้อจาก 3** · R2 (TC-R2-2 · TC-R2-5 · TC-MOCK-3) · R4 (TC-R4-2) · G3 (TC-G3-2) · ข้อที่ล้มทั้ง 9 ข้อของรอบ B ผ่านทั้ง 9 ข้อในรอบ C · TC-BUG-1 = **ผ่าน**

ทุกตัวเลขในไฟล์นี้มาจากผลรันใน [`evidence/bughunt/`](evidence/bughunt/) และ [`evidence/round-c/`](evidence/round-c/) · stack ที่ทดสอบคือ clean clone `/tmp/rr-clean` ที่ commit `34d24dc` (Compose project `rr-sys1-ac59322e` ของ TC-SYS-1 · โหมด mock)

## 1. ลำดับเหตุการณ์ (ไม่ดูเฉลยก่อนจบรอบ B)

| เวลา (UTC · 2026-12-22) | ขั้น | หลักฐาน |
|---|---|---|
| ก่อน 02:16 | B14 เขียน `hw/test/e2e/bughunt-probe.mjs` (ตัวตรวจแบบไม่ดูเฉลย ครบทุกกติกาที่อาจผิด R1–R4 · G3–G6 + G7 ที่ค่าขอบ) ค่าที่คาดมาจาก PROBLEM §5 และ WEB-SPEC เท่านั้น | หัวไฟล์ของ `bughunt-probe.mjs` |
| 03:00:19 | `.env` ของ clean clone เป็น `BUG_MODE=1` → `docker compose up -d --build web` → health 200 ใน 17 วินาที · `printenv BUG_MODE` ใน web = `1` | `bughunt/round-b.start` |
| 03:00 | probe รันครั้งแรกล้มกลางหมวด G4 (`TypeError` เพราะ `/api/test/reset` ล้าง session แล้วสคริปต์ไม่ล็อกอินใหม่) · แก้สคริปต์ให้ล็อกอินใหม่หลัง reset ทุกครั้ง โดยไม่แก้ค่าที่คาด | ความเห็นในบรรทัด `reset()` ของ `bughunt-probe.mjs` |
| 03:01:07–03:01:33 | probe รันจบ | `bughunt/probe.json` · `bughunt/probe.txt` |
| 03:02:03–03:12:20 | รอบ B: Playwright รัน TC ระดับ E2E และ API ทั้งหมดของรอบ A (`RR_ONLY_WEB=1` → 112 ข้อ · ไม่รวม UNIT SCR SYS GPU และ TC-BUG-1) | `bughunt/summary.json` · `bughunt/results/` · `bughunt/round-b-run.log` · `bughunt/playwright-report.json` |
| 03:12:51 | บันทึกข้อสรุปแบบไม่ดูเฉลย ("3 rules broken = R2 · R4 · G3") | `bughunt/blind-conclusion.txt` |
| 03:13:28 | `.env` กลับเป็น `BUG_MODE=0` → `up -d --build web` → health 200 ใน 17 วินาที | `round-c/round-c-run.log` |
| 03:13:48–03:14:08 | รอบ C: รันซ้ำเฉพาะ 9 ข้อที่ล้มในรอบ B | `round-c/summary.json` · `round-c/results/` |
| 03:14 | TC-BUG-1 (ตัวตัดสินใน `tests/97-judges.spec.mjs`) = PASS | `round-a/results/TC-BUG-1.json` · [`TC-BUG-1.gif`](../evidence/gif/TC-BUG-1.gif) |
| 03:19:45 | B14 เปิด `hw/docs/BUGS-SECRET.md` ครั้งแรก เพื่อเทียบในหัวข้อ 4 | `bughunt/secret-opened-at.txt` |

## 2. ผลของตัวตรวจแบบไม่ดูเฉลย (`probe.json`)

| กติกา | จุดที่ตรวจ | จุดที่ต่างจากสเปก | จุดที่ต่าง (คาด → ได้) |
|---|---|---|---|
| R1 | 3 | 0 | — |
| R2 | 6 | **2** | `i2_s99000_t100000.jpg` `OK` → `WARN` · `i2_s101000_t100000.jpg` `OK` → `WARN` |
| R3 | 3 | 0 | — |
| R4 | 4 | **1** | `i1_s1_t1.jpg` `OK` → `INVALID` |
| G7 | 4 | 0 | — |
| G3 | 6 | **1** | ด่วน 5: `[201, 5]` → `[400, null]` |
| G4 | 4 | 3 | ทั้ง 3 จุดมีชุดด่วน 5 รายการ (ถูก G3 ปฏิเสธ จึงไม่มีรายการด่วนในคิว) · จุดที่ไม่มีชุดด่วน 5 (`n2 + u4` streak 3) ตรงสเปก |
| G5 | 4 | 0 | — |
| G6 | 8 | 1 | `urgent 5 at P 200`: `[201, 200]` → `[400, 200]` (ชุดด่วน 5 เหมือนกัน) · P 199/200/201 · `Retry-After` 60 / 60 / 120 / 240 ตรงสเปกทุกจุด |

ข้อสรุปแบบไม่ดูเฉลย: กติกาที่ผิดจริงคือ **R2 · R4 · G3** · จุดที่ต่างใน G4 และ G6 เกิดจากชุดด่วน 5 รายการที่ G3 ปฏิเสธเท่านั้น (สาเหตุเดียวกัน)

## 3. ผลรอบ B และรอบ C (TC-BUG-1)

รอบ B: **112 ข้อ · ผ่าน 103 · ไม่ผ่าน 9** · รอบ C: **9 ข้อ · ผ่าน 9 · ไม่ผ่าน 0**

| TC ที่ล้มในรอบ B | prefix → กติกา (TEST-PLAN §4.12) | สาเหตุจริง | รอบ C |
|---|---|---|---|
| TC-R2-2 | R2 | R2 ต่าง 1% พอดี (ด้านขาด) | ผ่าน |
| TC-R2-5 | R2 | R2 ต่าง 1% พอดี (ด้านเกิน) | ผ่าน |
| TC-MOCK-3 | (ไม่นับ) | R2 · ชื่อตัวพิมพ์ใหญ่ `I2_S99000_T100000.JPG` = จุดเดียวกับ TC-R2-2 | ผ่าน |
| TC-R4-2 | R4 | R4 ยอด 1 | ผ่าน |
| TC-G3-2 | G3 | G3 ชุดด่วน 5 พอดี | ผ่าน |
| TC-G4-1 | G4 | ผลข้างเคียงของ G3 (ส่งชุดด่วน 5 ไม่ได้) | ผ่าน |
| TC-G4-3 | G4 | ผลข้างเคียงของ G3 | ผ่าน |
| TC-G4-4 | G4 | ผลข้างเคียงของ G3 | ผ่าน |
| TC-G6-5 | G6 | ผลข้างเคียงของ G3 | ผ่าน |

เกณฑ์ TC-BUG-1: (1) จำนวนกติกาจาก prefix ของ TC ที่ล้ม = **5** (G3 G4 G6 R2 R4) ≥ 3 · (2) TC ที่ล้มในรอบ B แล้วไม่ผ่านในรอบ C = **0** → **ผ่าน** · ถ้านับตามสาเหตุจริงได้ **3 กติกา** (R2 · R4 · G3) ซึ่งยังผ่านเกณฑ์ ≥ 3 · การนับตาม prefix นับ G4/G6 ซ้ำจากสาเหตุเดียว (บันทึกเป็นข้อสังเกตต่อแผนใน [`PLAN-REVIEW.md`](PLAN-REVIEW.md) หัวข้อ 4)

## 4. เทียบกับ `BUGS-SECRET.md` (เปิดหลังบันทึกผลรอบ B แล้ว)

| บั๊ก | กติกาและค่าขอบที่ผิด (จาก BUGS-SECRET) | TC ที่ควรจับได้ (จาก BUGS-SECRET) | จับได้ในรอบ B ด้วย | จุดในตัวตรวจแบบไม่ดูเฉลย |
|---|---|---|---|---|
| BUG-1 | R2 `>=` แทน `>` · ต่าง 1% พอดี | TC-R2-2 · TC-R2-5 | **TC-R2-2 · TC-R2-5** (+ TC-MOCK-3) | R2 2 จุด |
| BUG-2 | R4 `T <= 1` แทน `T <= 0` · ยอด 1 | TC-R4-2 | **TC-R4-2** | R4 1 จุด |
| BUG-3 | G3 `n >= 5` แทน `n > 5` · ชุดด่วน 5 พอดี | TC-G3-2 (ผลข้างเคียง TC-G4-1 / TC-G4-3 / TC-G4-4 / TC-G6-5) | **TC-G3-2** (+ TC-G4-1 · TC-G4-3 · TC-G4-4 · TC-G6-5) | G3 1 จุด (+ G4 3 · G6 1) |

**จับได้ 3 จาก 3** และตรงกับข้อสรุปแบบไม่ดูเฉลยใน `blind-conclusion.txt` ทุกข้อ · ไม่มีกติกาใดที่ตัวตรวจรายงานว่าผิดแต่ BUGS-SECRET ไม่ได้ระบุ (R1 · R3 · G5 · G7 ตรงสเปกทุกจุด)

## 5. ข้อที่จับไม่ได้ (D5b)

ไม่มี · จับได้ครบ 3 ข้อ · ข้อสังเกตเพื่อให้ชุดทดสอบไวขึ้น: ถ้าบั๊ก G3 อยู่ฝั่ง UI อย่างเดียว (ปุ่มส่งไม่ยอมส่ง) TC-G3-2 ยังจับได้เพราะตรวจ ACC(5) ผ่านหน้า `/submit` · บั๊กแบบเดียวกันใน G6 (เช่น `P + n > 200` เป็น `≥`) จะถูก TC-G6-3 (P 199 + 1 = 200) จับได้ ซึ่งในรอบนี้ผ่าน แปลว่า G6 ไม่ได้ถูกแก้

## 6. วิธีรันซ้ำ

```bash
# ใน /tmp/rr-clean/hw/app หลัง export COMPOSE_PROJECT_NAME="$(cat /tmp/rr-clean.project)" (TEST-PLAN §2)
sed -i 's/^BUG_MODE=0$/BUG_MODE=1/' .env && docker compose up -d --build web     # รอ /api/health = 200
cd <repo>/hw/test/e2e && node bughunt-probe.mjs ../evidence/bughunt/probe.json
RR_REPO=/tmp/rr-clean RR_ONLY_WEB=1 bash run-round.sh bughunt && python3 -I round-summary.py ../evidence/bughunt ../evidence/bughunt/summary.json 1
# รอบ C: คืน BUG_MODE=0 + up -d --build web แล้ว
RR_REPO=/tmp/rr-clean bash run-round.sh round-c --grep "<TC ที่ล้มในรอบ B คั่นด้วย |>" && python3 -I round-summary.py ../evidence/round-c ../evidence/round-c/summary.json 0
RR_REPO=/tmp/rr-clean bash run-round.sh round-a --grep "TC-BUG-1 "
```
