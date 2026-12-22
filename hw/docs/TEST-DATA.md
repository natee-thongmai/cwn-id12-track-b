# TEST-DATA · ReceiptRush (ข้อ 8 · แทร็ก B · เลขผู้สอบ 12)

ข้อมูลทดสอบของทุกค่าขอบ · ใช้กับเว็บโหมดจำลอง (`AI_MODE=mock`) · ค่าที่คาดหวังมาจาก `PROBLEM.md` §5 §9 และ `WEB-SPEC.md` กติกากลาง (ห้ามแก้ค่าคาดหวังเพื่อให้ผ่าน) · กติกาและสูตรอยู่ใน [`REQUIREMENTS.md`](REQUIREMENTS.md) §2 · การออกแบบใน [`DESIGN.md`](DESIGN.md) · ผู้ใช้: B13 (Test Plan) · B14 (e2e) · B04 (vector `hw/test/vectors/rules-vectors.json`)

## 0. หลักการสร้างไฟล์ทดสอบ

| เรื่อง | ข้อกำหนด |
|---|---|
| ผลของโมเดล | โหมดจำลองอ่านผลจากชื่อไฟล์ `i<I>_s<S>_t<T>` (regex ครั้งแรกที่พบ · ไม่สนตัวพิมพ์) · `t0` = `total` เป็น `null` · `conf_pct` = 90 · ชื่อแบบอื่น = `i2_s21000_t21000` · ต่อท้ายได้ เช่น `_a` · ห้ามมีตัวเลขติดหลังค่า T (เช่น `t21000_1` ใช้ได้ · `t210001` คือ T = 210001) |
| เนื้อไฟล์ | web ตรวจชนิดจากนามสกุลและขนาดเท่านั้น (CONTRACT D5) · ใช้ PNG 1×1 ขนาด 69 ไบต์ทุกไฟล์ แล้วต่อท้ายด้วยไบต์ `0x00` เมื่อต้องการขนาดพอดี (ตัวสร้างใน §8) |
| ข้อความที่ mock ตอบ | `{"items": [{"name": "MOCK ITEM k", "qty": "1", "price": "<p_k>"}, …], "total": "<T>"}` · `p_k = ⌊S/I⌋` ยกเว้นรายการสุดท้าย = S − ⌊S/I⌋ × (I − 1) · ตัวเลขคั่นหลักพันด้วย `.` · I = 0 → `"items": []` (S ถูกละ → `sum_items` = 0) · T = 0 → `"total": null` |
| ก่อนทุกกลุ่ม | `POST /api/test/reset` (header `X-Test-Key: hw-test-key`) · ส่งด้วย `staff1` (`U1`) ชุดปกติ 1 ชุดต่อกลุ่ม เว้นแต่ระบุ |
| ผ่านเมื่อ | `result-row[data-item="<ชื่อไฟล์>"]` มี `data-status` ตามคาดภายใน 60 วินาที · ตรวจ `data-original-status` = `data-status` (ยังไม่แก้ผล) |

## 1. R1–R4 · ค่าขอบทุกจุด (TC ขั้นต่ำของโจทย์ PROBLEM §9)

ตัวเลขในคอลัมน์ "ตรวจ" คิดด้วยจำนวนเต็ม: R1 `T ≥ 500000` · R2 `|S − T| × 100 > T` · R3 `I = 0` · R4 `T = null หรือ T ≤ 0`

### 1.1 R1 · เกินวงเงินต่อใบ (เส้น T = 500,000)

| TC | จุด | ไฟล์ | ข้อความ `total` / ราคา ที่ mock ตอบ | `answer` (T · I · S · conf) | ตรวจ | คาด |
|---|---|---|---|---|---|---|
| TC-R1-1 | ต่ำกว่าเส้น | `i2_s499999_t499999.jpg` | `"499.999"` / `249.999` · `250.000` | 499999 · 2 · 499999 · 90 | R1: 499999 ≥ 500000 ✗ · R2: 0 > 499999 ✗ | `OK` |
| TC-R1-2 | เท่ากับเส้น | `i2_s500000_t500000.jpg` | `"500.000"` / `250.000` · `250.000` | 500000 · 2 · 500000 · 90 | R1: 500000 ≥ 500000 ✓ | `WARN` |
| TC-R1-3 | สูงกว่าเส้น | `i2_s500001_t500001.jpg` | `"500.001"` / `250.000` · `250.001` | 500001 · 2 · 500001 · 90 | R1 ✓ | `WARN` |

### 1.2 R2 · รายการไม่ตรงยอดรวม (เส้น ต่าง 1% ของ T · T = 100,000 → 1,000)

| TC | ด้าน · จุด | ไฟล์ | ราคาที่ mock ตอบ | `answer` (T · I · S) | \|S − T\| × 100 เทียบ T | คาด |
|---|---|---|---|---|---|---|
| TC-R2-1 | ขาด · ต่ำกว่าเส้น (ต่าง 999) | `i2_s99001_t100000.jpg` | `49.500` · `49.501` | 100000 · 2 · 99001 | 99,900 > 100,000 ✗ | `OK` |
| TC-R2-2 | ขาด · เท่ากับเส้น (ต่าง 1,000) | `i2_s99000_t100000.jpg` | `49.500` · `49.500` | 100000 · 2 · 99000 | 100,000 > 100,000 ✗ | `OK` |
| TC-R2-3 | ขาด · สูงกว่าเส้น (ต่าง 1,001) | `i2_s98999_t100000.jpg` | `49.499` · `49.500` | 100000 · 2 · 98999 | 100,100 > 100,000 ✓ | `WARN` |
| TC-R2-4 | เกิน · ต่ำกว่าเส้น (ต่าง 999) | `i2_s100999_t100000.jpg` | `50.499` · `50.500` | 100000 · 2 · 100999 | 99,900 > 100,000 ✗ | `OK` |
| TC-R2-5 | เกิน · เท่ากับเส้น (ต่าง 1,000) | `i2_s101000_t100000.jpg` | `50.500` · `50.500` | 100000 · 2 · 101000 | 100,000 > 100,000 ✗ | `OK` |
| TC-R2-6 | เกิน · สูงกว่าเส้น (ต่าง 1,001) | `i2_s101001_t100000.jpg` | `50.500` · `50.501` | 100000 · 2 · 101001 | 100,100 > 100,000 ✓ | `WARN` |

ทุกแถว `total` = `"100.000"` · R1 ไม่เข้า (100,000 < 500,000)

### 1.3 R3 · ไม่มีรายการ (เส้น I = 1)

| TC | จุด | ไฟล์ | ข้อความที่ mock ตอบ | `answer` (T · I · S) | ตรวจ | คาด |
|---|---|---|---|---|---|---|
| TC-R3-1 | ต่ำกว่าเส้น (I = 0) | `i0_s0_t21000.jpg` | `{"items": [], "total": "21.000"}` | 21000 · 0 · 0 | R3 ✓ (`ALERT`) · R2 ✓ (`WARN`) → G7 | `ALERT` |
| TC-R3-2 | เท่ากับเส้น (I = 1) | `i1_s21000_t21000.jpg` | ราคา `21.000` · total `"21.000"` | 21000 · 1 · 21000 | ไม่เข้ากติกาใด | `OK` |
| TC-R3-3 | สูงกว่าเส้น (I = 2) | `i2_s21000_t21000.jpg` | ราคา `10.500` · `10.500` · total `"21.000"` | 21000 · 2 · 21000 | ไม่เข้ากติกาใด | `OK` |

### 1.4 R4 · อ่านยอดรวมไม่ได้ (เส้น T = 1)

| TC | จุด | ไฟล์ | ข้อความที่ mock ตอบ | `answer` (T · I · S) | ตรวจ | คาด |
|---|---|---|---|---|---|---|
| TC-R4-1 | ต่ำกว่าเส้น (`null`) | `i2_s21000_t0.jpg` | ราคา `10.500` · `10.500` · `"total": null` | null · 2 · 21000 | R4 ✓ (R1 R2 ใช้เมื่อ T ≠ null) | `INVALID` |
| TC-R4-2 | เท่ากับเส้น (T = 1) | `i1_s1_t1.jpg` | ราคา `1` · total `"1"` | 1 · 1 · 1 | 1 ≤ 0 ✗ · R2: 0 > 1 ✗ | `OK` |
| TC-R4-3 | สูงกว่าเส้น (T = 2) | `i1_s2_t2.jpg` | ราคา `2` · total `"2"` | 2 · 1 · 2 | ไม่เข้ากติกาใด | `OK` |

ส่งทั้ง 15 ไฟล์ของ §1.1–1.4 ในชุดเดียวได้ (15 ≤ 30) หรือชุดละกติกา · ผลต้องเหมือนกัน

### 1.5 ข้อมูลเสริมของ R1–R4 · G7 · โหมดจำลอง

| TC | ไฟล์ / ข้อมูล | `answer` (T · I · S) | กติกาที่เข้า | คาด |
|---|---|---|---|---|
| TC-PRI-1 | `i0_s0_t600000.jpg` | 600000 · 0 · 0 | R1 · R2 · R3 → G7 | `ALERT` |
| TC-PRI-2 | `i0_s0_t0.jpg` | null · 0 · 0 | R3 · R4 → G7 | `INVALID` |
| TC-PRI-3 | `i2_s600000_t600000.jpg` | 600000 · 2 · 600000 | R1 | `WARN` |
| TC-PRI-4 | `i2_s0_t600000.jpg` | 600000 · 2 · 0 | R1 · R2 | `WARN` |
| TC-PRI-5 | `i0_s0_t500000.jpg` | 500000 · 0 · 0 | R1 · R2 · R3 | `ALERT` |
| TC-MOCK-1 | `lunch.jpg` (ไม่ตรงรูปแบบ → `i2_s21000_t21000`) | 21000 · 2 · 21000 | — | `OK` |
| TC-MOCK-2 | `i2_s500000_t500000_a.jpg` (ข้อความต่อท้าย) | 500000 · 2 · 500000 | R1 | `WARN` |
| TC-MOCK-3 | `I2_S99000_T100000.JPG` (ตัวพิมพ์ใหญ่ · นามสกุลใหญ่) | 100000 · 2 · 99000 | — | `OK` |
| TC-MOCK-4 | `i1_s21000_t21000.png` (PNG) | 21000 · 1 · 21000 | — | `OK` |
| TC-ANS-1 | vector เท่านั้น: `answer` `{"total": 0, "n_items": 2, "sum_items": 0}` (mock สร้าง T = 0 ไม่ได้ เพราะ `t0` = `null`) | 0 · 2 · 0 | R4 (T ≤ 0) | `INVALID` |
| TC-ANS-2 | vector เท่านั้น: `answer = null` (JSON เสีย/ถูกตัด) | — | G5 | `ERROR` |

`conf_pct` ของทุกไฟล์ใน §1 = 90 (`data-conf-pct="90"` ถ้ามี) · `t0` ก็ได้ 90

## 2. G1 · G2 · G3 · ขนาดชุด ชนิดไฟล์ และงานด่วน

ผลที่คาดเมื่อถูกปฏิเสธ: HTTP 400 + `submit-error` แสดงข้อความ · **จำนวน `result-row` ไม่เพิ่ม** (ไม่บันทึกรายการใดของชุดนั้น)

| TC | กติกา · จุด | ชุดที่ส่ง | urgent | คาด (HTTP · code) |
|---|---|---|---|---|
| TC-G1-1 | G1 · เท่ากับเส้นบน | 30 ไฟล์ `i2_s21000_t21000_b30_01.jpg` … `_b30_30.jpg` | ✗ | 201 · 30 แถว `QUEUED` → ทั้ง 30 แถว `OK` ภายใน 60 วินาที |
| TC-G1-2 | G1 · สูงกว่าเส้นบน | 31 ไฟล์ `i2_s21000_t21000_b31_01.jpg` … `_b31_31.jpg` | ✗ | 400 `G1_TOO_MANY` · ไม่มีแถว `_b31_` |
| TC-G1-3 | G1 · ต่ำกว่าเส้นล่าง | 0 ไฟล์ (กดส่งโดยไม่เลือก) | ✗ | 400 `G1_EMPTY` |
| TC-G1-4 | G1 · เท่ากับเส้นล่าง | 1 ไฟล์ `i2_s21000_t21000_b1.jpg` | ✗ | 201 |
| TC-G2-1 | G2 · เท่ากับเส้น 5 MB | `i2_s21000_t21000_5mb.jpg` ขนาด **5,242,880** ไบต์ | ✗ | 201 · `OK` |
| TC-G2-2 | G2 · สูงกว่าเส้น 1 ไบต์ | `i2_s21000_t21000_5mb1.jpg` ขนาด **5,242,881** ไบต์ | ✗ | 400 `G2_SIZE` |
| TC-G2-3 | G2 · ต่ำกว่าเส้น | `i2_s21000_t21000_5mbm1.png` ขนาด **5,242,879** ไบต์ | ✗ | 201 |
| TC-G2-4 | G2 · ชนิดไฟล์ PDF | `receipt_i2_s21000_t21000.pdf` (100 ไบต์) | ✗ | 400 `G2_TYPE` |
| TC-G2-5 | G2 · ชนิดไฟล์อื่น | `i2_s21000_t21000.gif` · `i2_s21000_t21000` (ไม่มีนามสกุล) | ✗ | 400 `G2_TYPE` (แต่ละชุด) |
| TC-G2-6 | G2 · ไฟล์ว่าง | `i2_s21000_t21000_empty.jpg` ขนาด 0 ไบต์ | ✗ | 400 `G2_EMPTY` |
| TC-G2-7 | G2 · ผิดใบเดียวทั้งชุด | `i2_s21000_t21000_m1.jpg` · `i2_s21000_t21000_m2.png` · `receipt_m3.pdf` | ✗ | 400 `G2_TYPE` · ไม่มีแถว `_m1` `_m2` |
| TC-G2-8 | G2 · นามสกุลตัวใหญ่ | `i2_s21000_t21000_up.JPEG` · `i2_s21000_t21000_up.PNG` · `i2_s21000_t21000_up.JPG` | ✗ | 201 · 3 แถว |
| TC-G3-1 | G3 · ต่ำกว่าเส้น | 4 ไฟล์ `i2_s21000_t21000_u4_1.jpg` … `_u4_4.jpg` | ✓ | 201 · ทุกแถว `data-urgent="true"` |
| TC-G3-2 | G3 · เท่ากับเส้น | 5 ไฟล์ `i2_s21000_t21000_u5_1.jpg` … `_u5_5.jpg` | ✓ | 201 · ทุกแถว `data-urgent="true"` |
| TC-G3-3 | G3 · สูงกว่าเส้น | 6 ไฟล์ `i2_s21000_t21000_u6_1.jpg` … `_u6_6.jpg` | ✓ | 400 `G3_URGENT_LIMIT` · ไม่มีแถว `_u6_` |
| TC-G3-4 | G3 · ชุดปกติ 6 ใบ | 6 ไฟล์ `i2_s21000_t21000_n6_1.jpg` … `_n6_6.jpg` | ✗ | 201 · ทุกแถว `data-urgent="false"` |

## 3. G4 · ลำดับ 4 : 1 (ตรวจจาก `data-seq`)

ขั้นตอนทุกข้อ: reset → `POST /api/test/dispatcher {"paused": true}` → ส่งชุดตามลำดับในตาราง (เวลาที่รับตามลำดับการส่ง) → `{"paused": false}` → รอทุกแถวได้สถานะสุดท้าย → เรียงแถวตาม `data-seq` จากน้อยไปมาก

| TC | ชุดที่ส่ง (ตามลำดับ) | ลำดับที่คาดตาม `data-seq` 1, 2, 3, … | จุดที่ตรวจ |
|---|---|---|---|
| TC-G4-1 (V9) | ปกติ 10: `i2_s21000_t21000_n01.jpg` … `_n10.jpg` · ด่วน 5: `_u01` … `_u05` · ด่วน 5: `_u06` … `_u10` | `u01 u02 u03 u04 n01 u05 u06 u07 u08 n02 u09 u10 n03 n04 n05 n06 n07 n08 n09 n10` | ไม่มีด่วนติดกันเกิน 4 ขณะมีปกติรอ · ด่วนทุกรายการ seq < seq ของ `n03` |
| TC-G4-2 | ปกติ 2: `_n01` `_n02` · ด่วน 4: `_u01` … `_u04` | `u01 u02 u03 u04 n01 n02` | ด่วนติดกัน 3 → ถัดไป (`u04`) เป็นด่วนได้ |
| TC-G4-3 | ปกติ 2: `_n01` `_n02` · ด่วน 5: `_u01` … `_u05` | `u01 u02 u03 u04 n01 u05 n02` | ด่วนติดกัน 4 → ถัดไปต้องเป็นปกติ (`n01`) |
| TC-G4-4 | ด่วน 5: `_u01` … `_u05` · ด่วน 5: `_u06` … `_u10` (ไม่มีปกติ) | `u01 … u10` ติดกันครบ 10 | ไม่มีปกติรอ → ด่วนติดกันกี่รายการก็ได้ |
| TC-G4-5 | ปกติ 3: `_n01` … `_n03` (ไม่มีด่วน) | `n01 n02 n03` | ในกลุ่มเดียวกันเรียงตามเวลาที่รับ · `data-seq` เริ่ม 1 หลัง reset |

`data-seq` ของรายการที่ลองซ้ำ (G5) ไม่เปลี่ยน · หลัง reset รายการแรกได้ `data-seq="1"`

## 4. G5 · ลองซ้ำ 3 ครั้ง

| TC | ไฟล์ | ผลของ mock ครั้งที่ 1 · 2 · 3 | คาด `data-status` | คาด `data-attempts` |
|---|---|---|---|---|
| TC-G5-1 | `i2_s21000_t21000_fail2.jpg` | 500 · 500 · 200 | `OK` (ผลตามปกติ) | `3` |
| TC-G5-2 | `poison_i2_s21000_t21000.jpg` | 500 · 500 · 500 | `ERROR` | `3` |
| TC-G5-3 | `i2_s500000_t500000_fail2.jpg` | 500 · 500 · 200 | `WARN` (ผลตามกติกาเดิม) | `3` |
| TC-G5-4 | ชุดเดียวกัน: `..._fail2.jpg` · `poison_….jpg` · `i2_s21000_t21000_ok1.jpg` · `i1_s21000_t21000_ok2.jpg` | — | `OK` · `ERROR` · `OK` · `OK` | `3` · `3` · `1` · `1` |
| TC-G5-5 | `mockbadjson_i2_s21000_t21000.jpg` (คำพิเศษของทีม · D23) | 200 ข้อความไม่ใช่ JSON × 3 | `ERROR` (`error` = `bad_json`) | `3` |
| TC-G5-6 | `mocktrunc_i2_s21000_t21000.jpg` (คำพิเศษของทีม · D23) | 200 ถูกตัด `finish_reason=length` × 3 | `ERROR` (`error` = `truncated`) | `3` |
| TC-G5-7 | ส่ง `poison_i2_s21000_t21000.jpg` ใหม่เป็นชุดใหม่หลัง TC-G5-2 | 500 × 3 | แถวใหม่ `ERROR` (แถวเดิมยังอยู่) | `3` |

เวลา: แต่ละครั้งรอสูงสุด 60,000 ms นับถึง chunk สุดท้าย (เกิน = `timeout`) · ทดสอบ timeout ด้วย unit test ที่ fetch ปลอม (ไม่ต้องรอจริง)

## 5. G6 · เพดาน 429

ขั้นตอน: reset → `paused: true` (ให้ P คงที่) → ส่งตามลำดับ → ตรวจ → `paused: false` · ทุกไฟล์ใช้ `i2_s21000_t21000_cap<NNN>.jpg` (ชุดปกติ · `staff1`) · P = ปกติที่ `QUEUED` + `PROCESSING` = `telemetry-pending` (ดูด้วย `admin1`)

| TC | P ก่อนส่ง | ชุดที่ส่ง | P + n | คาด |
|---|---|---|---|---|
| TC-G6-1 | 0 → 180 | ชุดปกติ 30 × 6 ชุด (`cap001` … `cap180`) | 30 … 180 | 201 ทุกชุด · `telemetry-pending` = 180 |
| TC-G6-2 (ต่ำกว่าเส้น) | 180 | ชุดปกติ 19 ใบ (`cap181` … `cap199`) | **199** | 201 |
| TC-G6-3 (เท่ากับเส้น) | 199 | ชุดปกติ 1 ใบ (`cap200`) | **200** | 201 · `telemetry-pending` = 200 |
| TC-G6-4 (สูงกว่าเส้น) | 200 | ชุดปกติ 1 ใบ (`cap201`) | **201** | **429** · `Retry-After: 60` · body `retry_after: 60` · `submit-error` แสดง 60 วินาที · ไม่มีแถว `cap201` |
| TC-G6-5 | 200 | ชุดด่วน 5 ใบ `i2_s21000_t21000_capu1.jpg` … `capu5.jpg` | — (ด่วนไม่นับ) | 201 · `telemetry-pending` ยัง 200 |
| TC-G6-6 | 200 | ชุดปกติ 8 ใบ | 208 | 429 · `Retry-After: 60` (⌈8/8⌉ × 60) |
| TC-G6-7 | 200 | ชุดปกติ 9 ใบ | 209 | 429 · `Retry-After: 120` (⌈9/8⌉ × 60) |
| TC-G6-8 | 200 | ชุดปกติ 30 ใบ | 230 | 429 · `Retry-After: 240` (⌈30/8⌉ × 60) |
| TC-G6-9 | 200 → เปิด Dispatcher จนเหลือ P ≤ 199 | ชุดปกติ 1 ใบ | ≤ 200 | 201 (คิวลดแล้วรับได้อีก) |

vector (`g6_check(P, n, urgent)`): (198, 1, false) → ok · (190, 10, false) → ok · (200, 1, false) → 429/60 · (200, 8, false) → 429/60 · (200, 9, false) → 429/120 · (200, 5, true) → ok

## 6. G7 – G12

### 6.1 G7 · ลำดับสถานะ

ใช้ TC-PRI-1 – TC-PRI-5 ใน §1.5 · vector `g7_pick`: [OK, WARN] → WARN · [WARN, ALERT, INVALID] → INVALID · [null, null, null, null] → OK

### 6.2 G8 · การแก้ผล

เตรียม: `staff1` ส่ง `i2_s21000_t21000_ovr.jpg` (ได้ `OK`) · `reviewer1` เปิด `override-open` ของแถวนั้น เลือก `override-status` = `WARN`

| TC | ผู้แก้ | `override-reason` (code point หลัง trim) | คาด |
|---|---|---|---|
| TC-G8-1 (ต่ำกว่าเส้น) | `reviewer1` | `abcdefghi` (9) | ปฏิเสธ 400 `G8_REASON_SHORT` · `override-error` แสดง · `data-status` ยัง `OK` |
| TC-G8-2 (เท่ากับเส้น) | `reviewer1` | `abcdefghij` (10) | รับ · `data-status="WARN"` · `data-original-status="OK"` |
| TC-G8-3 (สูงกว่าเส้น) | `reviewer1` | `abcdefghijk` (11) แก้กลับเป็น `OK` | รับ · `data-status="OK"` · `data-original-status="OK"` · มี 2 แถวใน `overrides` |
| TC-G8-4 | `reviewer1` | `ยอดผิดค่ะ` (9 · ภาษาไทย) | ปฏิเสธ `G8_REASON_SHORT` |
| TC-G8-5 | `reviewer1` | `ยอดผิดครับ` (10 · สระ/วรรณยุกต์นับ 1 ตัวต่อ code point) | รับ |
| TC-G8-6 | `reviewer1` | `␠␠abcdefghi␠␠` (ช่องว่างหัวท้าย · หลัง trim เหลือ 9) | ปฏิเสธ `G8_REASON_SHORT` |
| TC-G8-7 | `reviewer1` | `ok` (2) · `แก้แล้ว` (7) — คำที่คุณป้อมยกตัวอย่างว่า "ไม่นับ" | ปฏิเสธทั้งคู่ |
| TC-G8-8 | `staff1` | (API) `POST /api/items/<id>/override {"status":"WARN","reason":"abcdefghij"}` · และในหน้า `/results` ไม่มี `override-open` | 403 `FORBIDDEN` · ไม่มีปุ่มใน DOM |
| TC-G8-9 | `admin1` | (API) เหมือน TC-G8-8 | 403 |
| TC-G8-10 | `reviewer1` | แก้รายการ `ERROR` (`poison_…`) เป็น `INVALID` ด้วยเหตุผล 10 ตัว | รับ · `data-original-status="ERROR"` |
| TC-G8-11 | `reviewer1` | แก้รายการที่ยัง `QUEUED` (Dispatcher หยุดอยู่) | `override-open` disabled · API 400 `NOT_FINAL` |
| TC-G8-12 | `reviewer1` | `GET /api/items/<id>` หลังแก้ | `overrides[]` มี `old_status` `new_status` `reason` `by` = `reviewer1` `at` · `raw.text` เดิมยังอยู่ |

### 6.3 G9 · G10 · อัตราปกติและสีแดง (หน้า `/report` วันนี้ · `reviewer1`)

ไฟล์ตามสถานะ: `OK` = `i2_s21000_t21000_okNNN.jpg` · `WARN` = `i2_s500000_t500000_wNNN.jpg` · `ALERT` = `i0_s0_t21000_aNNN.jpg` · `INVALID` = `i2_s21000_t0_vNNN.jpg` · `ERROR` = `poison_i2_s21000_t21000_eNNN.jpg` · ชุดละ ≤ 30 ใบ

| TC | หน่วย · ข้อมูล | D = OK + WARN + ALERT | อัตราปกติ (`x10`) | คาด `data-ok-rate` · `data-alert` |
|---|---|---|---|---|
| TC-G10-1 (ต่ำกว่าเกณฑ์ 0.1) | `U1` (`staff1`): OK 107 · WARN 27 (5 ชุด: 30 · 30 · 30 · 30 · 14) | 134 | ⌊(107×2000 + 134) ÷ 268⌋ = 799 | `79.9` · `red` |
| TC-G10-2 (เท่ากับเกณฑ์) | `U2` (`staff2`): OK 8 · WARN 2 | 10 | 800 | `80.0` · `none` |
| TC-G10-3 (สูงกว่าเกณฑ์ 0.1) | `U1` หลัง reset: OK 109 · WARN 27 (5 ชุด) | 136 | ⌊(109×2000 + 136) ÷ 272⌋ = 801 | `80.1` · `none` |
| TC-G9-1 (ไม่นับ INVALID ERROR) | `U2`: OK 8 · WARN 2 · INVALID 3 · ERROR 1 | 10 | 800 | `80.0` · `none` · `data-total="14"` · `data-n-invalid="3"` · `data-n-error="1"` |
| TC-G9-2 (นับ ALERT) | `U1`: OK 3 · ALERT 1 | 4 | 750 | `75.0` · `red` |
| TC-G9-3 (ตัวหาร 0) | `U1`: INVALID 2 เท่านั้น · `U2` ไม่มีรายการ | 0 | null | `NA` · `none` ทั้ง 2 แถว (`U2` `data-total="0"`) |
| TC-G9-4 (เปลี่ยนตามการแก้ผล) | `U1`: OK 4 · WARN 1 (80.0) → `reviewer1` แก้ OK 1 ใบเป็น WARN | 5 | 800 → 600 | `80.0` `none` → `60.0` `red` |
| TC-G9-5 (แก้ INVALID เป็น OK) | `U2`: OK 8 · WARN 2 · INVALID 1 → แก้ INVALID เป็น OK | 10 → 11 | 800 → 818 | `80.0` → `81.8` |
| TC-G9-6 (ปัดครึ่งขึ้น) | vector `g9_ok_rate`: (2, 1, 0) → 667/`66.7` · (1, 15, 0) → 63/`6.3` · (9, 1, 0) → 900/`90.0` · (1, 0, 0) → 1000/`100.0` | — | — | ตามค่า |
| TC-G9-7 (วันตามเวลาไทย) | vector `bangkok_date`: `2026-12-20T16:59:59.999Z` → `2026-12-20` · `2026-12-20T17:00:00.000Z` → `2026-12-21` · หน้า `/report` ค่าเริ่ม `report-date` = วันนี้ Asia/Bangkok | — | — | ตามค่า |
| TC-G9-8 (เลือกวันอื่น) | เปลี่ยน `report-date` เป็นเมื่อวาน (ไม่มีรายการ) | 0 | null | 2 แถว `NA` `none` `data-total="0"` |

### 6.4 G11 · CSV (ข้อมูลของ TC-G9-1 ที่ `U2` และ TC-G9-4 ก่อนแก้ที่ `U1` · วันที่ D = วันนี้ Asia/Bangkok)

กด `report-export-csv` หรือ `GET /api/report.csv?date=<D>` → ไฟล์ `report-<D>.csv`

```csv
date,unit,total,ok,warn,alert,invalid,error,ok_rate
<D>,U1,5,4,1,0,0,0,80.0
<D>,U2,14,8,2,0,3,1,80.0
```

| TC | ตรวจ | คาด |
|---|---|---|
| TC-G11-1 | บรรทัดแรก | `date,unit,total,ok,warn,alert,invalid,error,ok_rate` ตรงตัวอักษร |
| TC-G11-2 | ตัวเลขทุกช่อง | เท่ากับ `data-total` `data-n-ok` `data-n-warn` `data-n-alert` `data-n-invalid` `data-n-error` `data-ok-rate` ของ `report-row` |
| TC-G11-3 | หลังแก้ผล (TC-G9-4) | บรรทัด `U1` เป็น `<D>,U1,5,3,2,0,0,0,60.0` |
| TC-G11-4 | วันที่ไม่มีรายการ | `<D>,U1,0,0,0,0,0,0,NA` และ `<D>,U2,0,0,0,0,0,0,NA` |

### 6.5 G12 · สิทธิ์

เตรียม: `staff1` ส่ง `i2_s21000_t21000_u1only.jpg` · `staff2` ส่ง `i2_s21000_t21000_u2only.jpg`

| TC | ผู้ใช้ | การกระทำ | คาด |
|---|---|---|---|
| TC-G12-1 | `staff2` | เปิด `/results` · `GET /api/items` | เห็น `u2only` · **ไม่เห็น** `u1only` (ไม่มีแถว `data-unit="U1"`) |
| TC-G12-2 | `staff1` | เปิด `/results` | เห็นเฉพาะ `data-unit="U1"` |
| TC-G12-3 | `reviewer1` | เปิด `/results` | เห็นทั้ง `u1only` และ `u2only` |
| TC-G12-4 | `admin1` | เปิด `/submit` · `POST /api/batches` | 403 ทั้งคู่ (ส่งงานไม่ได้) |
| TC-G12-5 | `admin1` | `POST /api/items/<id>/override` · เปิด `/results` · `/report` | 403 (แก้ผลไม่ได้ · ไม่เห็นใบเสร็จ) |
| TC-G12-6 | `admin1` | เปิด `/telemetry` | 200 · มี `telemetry-pending` และ `upstream-row` |
| TC-G12-7 | `staff1` | เปิด `/telemetry` · `/report` | 403 |
| TC-G12-8 | `reviewer1` | เปิด `/submit` · `/telemetry` | 403 |
| TC-G12-9 | ไม่ล็อกอิน | เปิด `/results` · `/report` · `/telemetry` · `/submit` | 302 → `/login` · API 401 |
| TC-G12-10 | ทุกบัญชี | ล็อกอินด้วยรหัส `Hw-test-pass` · รหัสผิด `wrong-pass` | สำเร็จไปหน้าแรกของบทบาท · รหัสผิดแสดง `login-error` (V1) |

### 6.6 NGINX · Failover · หน้าสถานะ (V15 · V16)

| TC | ขั้นตอน | คาด |
|---|---|---|
| TC-LB-1 (V15) | reset → `staff1` ส่ง 30 ไฟล์ `i2_s21000_t21000_lb01.jpg` … `_lb30.jpg` → รอครบ | `upstream-row` 2 แถว (`127.0.0.1:8001` · `127.0.0.1:8002`) `data-count` > 0 ทั้งคู่ · `hw/app/logs/nginx_access.log` มีทั้ง 2 ที่อยู่ · ทุก `data-request-id` พบในล็อก |
| TC-FO-1 (V16) | `docker compose stop mock-ai-1` → รอ 10 วินาที → ส่ง 20 ไฟล์ `i2_s21000_t21000_fo01.jpg` … `_fo20.jpg` | ครบ 20 แถวได้สถานะสุดท้ายที่ไม่ใช่ `ERROR` (`OK`) · `upstream-row[data-upstream="127.0.0.1:8002"]` `data-state="down"` · จากนั้น `docker compose start mock-ai-1` |
| TC-AUTH-1 | เรียก `http://nginx:8080/v1/chat/completions` จากใน container `web` โดยไม่มี Bearer | 401 |

## 7. ข้อมูลสำหรับโหมด GPU (ไม่ใช้ชื่อไฟล์จำลอง)

| ชุด | ที่มา | ใช้ทำอะไร |
|---|---|---|
| train 800 · validation 100 | CORD-v2 `naver-clova-ix/cord-v2` split `train` · `validation` | เทรนและเลือก checkpoint (`split.json` · sha256 ของไบต์ภาพเดิม) |
| ชุดวัดผลลับ 100 ใบ | ผู้สอนแจกวัน T0 (`hidden_eval/` · `manifest.csv`) | วัดคุณภาพและยิงโหลดเท่านั้น · **ห้ามใช้เทรน · ห้ามส่งให้ LLM** |
| ตัวอย่างคำนวณด้วยมือ | PROBLEM §6 (5 ใบ) | vector `metric`: `json_valid_pct` 100.0 · `total_exact_pct` 80.0 · `items_exact_pct` 60.0 |
| ห้ามใช้ | split `test` (100 ใบ) ของ CORD-v2 | — |

## 8. ตัวสร้างไฟล์ทดสอบ (Python 3 stdlib)

ใช้ใน `hw/test/e2e/` (B14) ได้ตรง ๆ · `python3 -I gen_testdata.py <outdir>` → โฟลเดอร์ย่อยต่อกลุ่ม

```python
#!/usr/bin/env python3
"""Generate ReceiptRush mock-mode test files (TEST-DATA.md). Usage: python3 -I gen_testdata.py OUTDIR"""
import struct
import sys
import zlib
from pathlib import Path


def png_1x1() -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)
    idat = zlib.compress(b"\x00\xff\xff\xff")
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


BASE = png_1x1()
MB5 = 5 * 1024 * 1024

GROUPS = {
    "r1": ["i2_s499999_t499999.jpg", "i2_s500000_t500000.jpg", "i2_s500001_t500001.jpg"],
    "r2": ["i2_s99001_t100000.jpg", "i2_s99000_t100000.jpg", "i2_s98999_t100000.jpg",
           "i2_s100999_t100000.jpg", "i2_s101000_t100000.jpg", "i2_s101001_t100000.jpg"],
    "r3": ["i0_s0_t21000.jpg", "i1_s21000_t21000.jpg", "i2_s21000_t21000.jpg"],
    "r4": ["i2_s21000_t0.jpg", "i1_s1_t1.jpg", "i1_s2_t2.jpg"],
    "pri": ["i0_s0_t600000.jpg", "i0_s0_t0.jpg", "i2_s600000_t600000.jpg", "i2_s0_t600000.jpg",
            "i0_s0_t500000.jpg", "lunch.jpg", "i2_s500000_t500000_a.jpg", "I2_S99000_T100000.JPG",
            "i1_s21000_t21000.png"],
    "g1_30": [f"i2_s21000_t21000_b30_{k:02d}.jpg" for k in range(1, 31)],
    "g1_31": [f"i2_s21000_t21000_b31_{k:02d}.jpg" for k in range(1, 32)],
    "g3_u5": [f"i2_s21000_t21000_u5_{k}.jpg" for k in range(1, 6)],
    "g3_u6": [f"i2_s21000_t21000_u6_{k}.jpg" for k in range(1, 7)],
    "g4_normal": [f"i2_s21000_t21000_n{k:02d}.jpg" for k in range(1, 11)],
    "g4_urgent_a": [f"i2_s21000_t21000_u{k:02d}.jpg" for k in range(1, 6)],
    "g4_urgent_b": [f"i2_s21000_t21000_u{k:02d}.jpg" for k in range(6, 11)],
    "g5": ["i2_s21000_t21000_fail2.jpg", "poison_i2_s21000_t21000.jpg", "i2_s500000_t500000_fail2.jpg",
           "mockbadjson_i2_s21000_t21000.jpg", "mocktrunc_i2_s21000_t21000.jpg"],
    "lb": [f"i2_s21000_t21000_lb{k:02d}.jpg" for k in range(1, 31)],
    "fo": [f"i2_s21000_t21000_fo{k:02d}.jpg" for k in range(1, 21)],
}
SIZED = {  # group/name -> exact byte size
    "g2/i2_s21000_t21000_5mb.jpg": MB5,
    "g2/i2_s21000_t21000_5mb1.jpg": MB5 + 1,
    "g2/i2_s21000_t21000_5mbm1.png": MB5 - 1,
    "g2/i2_s21000_t21000_empty.jpg": 0,
    "g2/receipt_i2_s21000_t21000.pdf": 100,
    "g2/i2_s21000_t21000.gif": 100,
}


def write(path: Path, size: int | None = None) -> None:
    data = BASE if size is None else (BASE + b"\x00" * max(0, size - len(BASE)))[:size]
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(data)
    tmp.replace(path)


def main() -> None:
    out = Path(sys.argv[1])
    for group, names in GROUPS.items():
        for name in names:
            write(out / group / name)
    for rel, size in SIZED.items():
        write(out / rel, size)
    for kind, tpl, count in (("ok", "i2_s21000_t21000_ok{:03d}.jpg", 109),
                             ("warn", "i2_s500000_t500000_w{:03d}.jpg", 27)):
        for k in range(1, count + 1):
            write(out / "g9" / kind / tpl.format(k))
    for k in range(1, 202):
        write(out / "g6" / f"i2_s21000_t21000_cap{k:03d}.jpg")


if __name__ == "__main__":
    main()
```

ตรวจหลังสร้าง: `stat -c %s` ของ `_5mb.jpg` = 5242880 · `_5mb1.jpg` = 5242881 · `_empty.jpg` = 0 · ไฟล์อื่น = 69 ไบต์ · `.tmp` ไม่เหลือ

## 9. ตารางรวมค่าขอบ (ตรวจกับโจทย์)

| กติกา | ต่ำกว่าเส้น | เท่ากับเส้น | สูงกว่าเส้น | หัวข้อ |
|---|---|---|---|---|
| R1 | `i2_s499999_t499999` → `OK` | `i2_s500000_t500000` → `WARN` | `i2_s500001_t500001` → `WARN` | §1.1 |
| R2 (ขาด) | `i2_s99001_t100000` → `OK` | `i2_s99000_t100000` → `OK` | `i2_s98999_t100000` → `WARN` | §1.2 |
| R2 (เกิน) | `i2_s100999_t100000` → `OK` | `i2_s101000_t100000` → `OK` | `i2_s101001_t100000` → `WARN` | §1.2 |
| R3 | `i0_s0_t21000` → `ALERT` | `i1_s21000_t21000` → `OK` | `i2_s21000_t21000` → `OK` | §1.3 |
| R4 | `i2_s21000_t0` (`null`) → `INVALID` | `i1_s1_t1` → `OK` | `i1_s2_t2` → `OK` | §1.4 |
| G1 | 0 → ปฏิเสธ | 30 → รับ | 31 → ปฏิเสธทั้งชุด | §2 |
| G2 | 5,242,879 ไบต์ → รับ | 5,242,880 ไบต์ → รับ | 5,242,881 ไบต์ → ปฏิเสธ | §2 |
| G3 | ด่วน 4 → รับ | ด่วน 5 → รับ | ด่วน 6 → ปฏิเสธทั้งชุด | §2 |
| G4 | ด่วนติดกัน 3 → ถัดไปด่วนได้ | ด่วนติดกัน 4 → ถัดไปต้องปกติ | ไม่มีปกติรอ → ด่วนติดกันได้ไม่จำกัด | §3 |
| G5 | ล้ม 2 + สำเร็จครั้งที่ 3 → ผลปกติ | ล้ม 3 → `ERROR` | ไม่มีครั้งที่ 4 (`data-attempts` ≤ 3) | §4 |
| G6 | P + n = 199 → รับ | 200 → รับ | 201 → 429 `Retry-After: 60` | §5 |
| G8 | 9 ตัวอักษร → ปฏิเสธ | 10 → รับ | 11 → รับ | §6.2 |
| G10 | 79.9 → แดง | 80.0 → ไม่แดง | 80.1 → ไม่แดง | §6.3 |
