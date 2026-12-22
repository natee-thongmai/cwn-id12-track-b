# BUGS-SECRET · ReceiptRush (ข้อ 8 · แทร็ก B · เลขผู้สอบ 12)

> **ผู้ทดสอบ (B14) ห้ามเปิดไฟล์นี้และ `hw/app/web/lib/bug-rules.mjs` ก่อนรัน BUG-HUNT** (D5a · D5b) · ผู้ที่ต้องอ่าน: B07 (เขียน `bug-rules.mjs`) และผู้ควบคุม · ห้ามระบุชื่อกติกาที่เลือกลงใน `board.md` หรือ `CONTRACT.md`

`BUG_MODE=1` ทำให้ `hw/app/web/lib/active-rules.mjs` ใช้ `makeRules(BUG_OVERRIDES)` (CONTRACT §8.6 · D12) · บั๊กทั้ง 3 ข้อ **ผิดเฉพาะที่ค่าขอบ** (เปลี่ยน `>` / `<` เป็น `>=` / `<=` หรือเลื่อนเส้น 1 หน่วย) · ค่าอื่นที่ไม่อยู่บนเส้นให้ผลเหมือนโหมดปกติ · เลือกจากกลุ่ม R1–R4 และ G3–G6 ตามโจทย์ (V17: ชุดทดสอบไม่ผ่าน ≥ 3 กติกาในกลุ่มนี้)

| บั๊ก | กติกา | key ใน `BUG_OVERRIDES` | กติกาที่ถูก | กติกาที่ผิด | ค่าขอบที่ผิด |
|---|---|---|---|---|---|
| BUG-1 | **R2** รายการไม่ตรงยอดรวม | `r2` | \|S − T\| × 100 **>** T → `WARN` | \|S − T\| × 100 **≥** T → `WARN` | ต่าง 1% **พอดี** (ทั้งด้านขาดและด้านเกิน) |
| BUG-2 | **R4** อ่านยอดรวมไม่ได้ | `r4` | T = `null` หรือ T **≤ 0** → `INVALID` | T = `null` หรือ T **≤ 1** → `INVALID` | T = 1 |
| BUG-3 | **G3** งานด่วน | `g3Urgent` | ด่วนและ n **> 5** → ปฏิเสธ | ด่วนและ n **≥ 5** → ปฏิเสธ | ชุดด่วน 5 รายการพอดี |

## BUG-1 · R2 ที่เส้น "ต่าง 1% ของ T พอดี"

| เรื่อง | ค่า |
|---|---|
| ค่าขอบที่ถูก | ต่าง 1% พอดียังผ่าน (คุณป้อม “ถูกค่ะ 1% พอดียังผ่าน เกินจากนั้นเตือน”) · T = 100,000 → ต่าง 1,000 = `OK` |
| พฤติกรรมที่ผิด | ใช้ `>=` แทน `>` → ต่าง 1,000 พอดีถูกเตือน |
| input ที่ค่าขอบ | `i2_s99000_t100000.jpg` (ด้านขาด) · `i2_s101000_t100000.jpg` (ด้านเกิน) |
| ผลที่ถูก (`BUG_MODE=0`) | `OK` · `OK` |
| ผลเมื่อ `BUG_MODE=1` | **`WARN`** · **`WARN`** |
| จุดที่ไม่เปลี่ยน | ต่าง 999 (`i2_s99001_t100000` · `i2_s100999_t100000`) → `OK` · ต่าง 1,001 (`i2_s98999_t100000` · `i2_s101001_t100000`) → `WARN` |
| Test Case ที่ควรจับได้ | **TC-R2-2** · **TC-R2-5** (TEST-DATA §1.2) · vector `R2` ที่ค่าขอบ · ชุดทดสอบของผู้สอน V3 (ผิด 2 จุด → 0 คะแนนของ V3 ในโหมดบั๊ก) |

## BUG-2 · R4 ที่เส้น T = 1

| เรื่อง | ค่า |
|---|---|
| ค่าขอบที่ถูก | ยอดมากกว่าศูนย์ถือว่าอ่านได้ (คุณป้อม “ใช่ค่ะ มากกว่าศูนย์ถือว่าอ่านได้”) · T = 1 → `OK` |
| พฤติกรรมที่ผิด | ใช้ `T <= 1` แทน `T <= 0` → ยอด 1 ถูกถือว่าใช้ไม่ได้ |
| input ที่ค่าขอบ | `i1_s1_t1.jpg` |
| ผลที่ถูก (`BUG_MODE=0`) | `OK` |
| ผลเมื่อ `BUG_MODE=1` | **`INVALID`** |
| จุดที่ไม่เปลี่ยน | `i2_s21000_t0` (`null`) → `INVALID` · `i1_s2_t2` → `OK` · `answer.total = 0` → `INVALID` |
| Test Case ที่ควรจับได้ | **TC-R4-2** (TEST-DATA §1.4) · ชุดทดสอบของผู้สอน V5 (ผิด 1 จุด) |

## BUG-3 · G3 ที่ชุดด่วน 5 รายการ

| เรื่อง | ค่า |
|---|---|
| ค่าขอบที่ถูก | ชุดด่วน 5 รับ · 6 ปฏิเสธทั้งชุด (คุณป้อม “ใช่ค่ะ 5 ใบรับ 6 ใบไม่รับ”) |
| พฤติกรรมที่ผิด | ใช้ `n >= 5` แทน `n > 5` → ชุดด่วน 5 รายการพอดีถูกปฏิเสธด้วย `G3_URGENT_LIMIT` |
| input ที่ค่าขอบ | ชุดด่วน 5 ไฟล์ `i2_s21000_t21000_u5_1.jpg` … `_u5_5.jpg` (`submit-urgent` ติ๊ก) |
| ผลที่ถูก (`BUG_MODE=0`) | HTTP 201 · 5 แถว `data-urgent="true"` |
| ผลเมื่อ `BUG_MODE=1` | **HTTP 400 `G3_URGENT_LIMIT`** · `submit-error` แสดง · ไม่มีแถว |
| จุดที่ไม่เปลี่ยน | ด่วน 4 → 201 · ด่วน 6 → 400 · ชุดปกติ 5 หรือ 6 → 201 |
| Test Case ที่ควรจับได้ | **TC-G3-2** (TEST-DATA §2) · ผลข้างเคียง: TC-G4-1 / TC-G4-3 / TC-G4-4 / TC-G6-5 (ส่งชุดด่วน 5 ไม่ได้) · ชุดทดสอบของผู้สอน V8 (และ V9 · V11 ที่ใช้ชุดด่วน 5) |

## สเปกสำหรับ B07 · `hw/app/web/lib/bug-rules.mjs`

- export `BUG_OVERRIDES` เป็น object 3 key: `r2` · `r4` · `g3Urgent` · ลายเซ็นและรูปแบบค่าที่คืนเหมือนฟังก์ชันที่ถูกใน `rules.mjs` (CONTRACT §8.1) ทุกอย่าง
- ไม่ import อะไรนอกจาก (ถ้าต้องการ) ค่าคงที่ `LIMITS` จาก `./rules.mjs` · ไม่อ่าน env
- `decideStatus` ของ `makeRules(BUG_OVERRIDES)` ต้องเรียก `r2` `r4` ผ่าน object (ตาม §8.6) และ `server.mjs` ต้องเรียก `g3Urgent` ผ่าน `rules` ของ `active-rules.mjs` จึงจะมีผลจริงทั้งหน้าเว็บและ API

```js
// hw/app/web/lib/bug-rules.mjs
// BUG_MODE=1 only. Three rules are wrong exactly at their boundary (see hw/docs/BUGS-SECRET.md).

export const BUG_OVERRIDES = {
  // BUG-1 · R2: ">=" instead of ">" — a difference of exactly 1% of T now warns.
  r2(answer) {
    if (!answer || answer.total === null || answer.total === undefined) return null;
    const t = answer.total;
    const s = answer.sum_items;
    return Math.abs(s - t) * 100 >= t ? "WARN" : null;
  },

  // BUG-2 · R4: "T <= 1" instead of "T <= 0" — a total of 1 is treated as unreadable.
  r4(answer) {
    if (!answer) return null;
    const t = answer.total;
    return t === null || t === undefined || t <= 1 ? "INVALID" : null;
  },

  // BUG-3 · G3: "n >= 5" instead of "n > 5" — an urgent batch of exactly 5 is rejected.
  g3Urgent(n, urgent) {
    return urgent && n >= 5
      ? { ok: false, code: "G3_URGENT_LIMIT" }
      : { ok: true, code: null };
  },
};
```

## ตรวจว่าบั๊กทำงานจริง (ผู้ควบคุม / B07 · ไม่ใช่ B14)

| ขั้น | คำสั่ง / การกระทำ | คาด |
|---|---|---|
| 1 | unit: `makeRules(BUG_OVERRIDES).decideStatus({"total":100000,"n_items":2,"sum_items":99000,"conf_pct":90})` | `WARN` (โหมดปกติ `OK`) |
| 2 | unit: `makeRules(BUG_OVERRIDES).decideStatus({"total":1,"n_items":1,"sum_items":1,"conf_pct":90})` | `INVALID` (โหมดปกติ `OK`) |
| 3 | unit: `makeRules(BUG_OVERRIDES).g3Urgent(5, true)` | `{"ok":false,"code":"G3_URGENT_LIMIT"}` (โหมดปกติ ok) |
| 4 | unit: ค่าที่ไม่อยู่บนเส้นของทั้ง 3 ข้อ (ต่าง 999 / 1,001 · T = 2 · `null` · ด่วน 4 / 6 · ปกติ 5) | เหมือนโหมดปกติทุกค่า |
| 5 | `cd hw/app && BUG_MODE=1 docker compose up -d --build` แล้วส่ง `i2_s99000_t100000.jpg` · `i1_s1_t1.jpg` และชุดด่วน 5 ใบ | `WARN` · `INVALID` · 400 |
| 6 | `BUG_MODE=0 docker compose up -d` (หรือค่าใน `.env.example`) | กลับเป็นผลที่ถูก |

## ที่มาของการเลือก

- **R2** เป็นกติกาที่ลูกค้าย้ำค่าขอบ "1% พอดียังผ่าน" ทั้งด้านขาดและด้านเกิน · บั๊กกระทบ 2 จุดพร้อมกันจึงจับได้ง่ายถ้าทดสอบครบ 6 จุด และจับไม่ได้ถ้าทดสอบเฉพาะค่าห่างเส้น
- **R4** เป็นบั๊กแบบ "off-by-one" ของเส้น T = 1 ซึ่งต่างจากโหมดปกติจุดเดียว → วัดว่า Test Plan มีจุด "เท่ากับเส้น" หรือไม่
- **G3** อยู่ฝั่งการรับชุด (ไม่ใช่การตัดสินสถานะ) → วัดว่าชุดทดสอบตรวจ HTTP และการไม่บันทึกรายการด้วย ไม่ใช่ดูแค่ `data-status`
- ทั้ง 3 ข้ออยู่ในกลุ่มที่ V17 นับ (R1–R4 และ G3–G6) และแต่ละข้อมี Test Case ขั้นต่ำของโจทย์ (TC-R2-2 · TC-R2-5 · TC-R4-2) หรือ Test Case ค่าขอบของ G3 ที่จับได้โดยตรง
