# TEST-REPORT · ReceiptRush (ข้อ 8 · แทร็ก B · เลขผู้สอบ 12) · D4a · D4b

ผู้รัน: B14 (Claude Code บัญชี `yolo2`) · แผน: [`TEST-PLAN.md`](TEST-PLAN.md) (138 TC · ผ่านการตรวจไขว้ใน [`PLAN-REVIEW.md`](PLAN-REVIEW.md)) · ตัวเลขทุกตัวมาจากไฟล์ผลดิบใน [`evidence/`](evidence/) (สร้างตารางด้วย `python3 -I hw/test/e2e/make_report.py . table|summary`) · ไม่ได้แก้ผลที่คาดของแผนในข้อใด

## 1. สภาพแวดล้อมและ Entry Criteria

| เรื่อง | ค่า (จากผลรัน) |
|---|---|
| commit ที่ทดสอบ | `34d24dcae5cd091a89d3e60ecbdd235ad25f018c` (`34d24dc` · branch `b14-test-snapshot` · commit แรกของ repo) |
| clean clone (TC-SYS-1) | `/tmp/rr-clean` · Compose project `rr-sys1-ac59322e` (`/tmp/rr-clean.project`) · `cp .env.example .env` · SYS1-TIME: `SYS1 project=rr-sys1-ac59322e up_rc=0 up_s=11 total_s=13 code=200 json_ok=1 dirty=0 foreign_lost=0` → `SYS1 PASS` (`evidence/round-a/logs/sys1.txt`) · เครื่องนี้มี cache ของ base image จาก dev stack (ความเสี่ยงที่ TEST-PLAN §10 ระบุไว้) |
| build-stamp | `hw-12b-xxxxxx · mock · 34d24dc · <UTC ของเซิร์ฟเวอร์>` บนทุกหน้า (TC-BLD-1) |
| EN-1 | B04 B05 B06 B07 = `ok` ใน `state.json` |
| EN-2 | `rules-vectors.json` `cases` = 100 |
| EN-3 | ขนาดไฟล์ทดสอบตรง (เช่น `5mb.jpg` = 5,242,880 · `5mb1.jpg` = 5,242,881 · `empty.jpg` = 0) |
| EN-4 | `git status --porcelain` ของ clone = 0 บรรทัด · HEAD `34d24dc…` (`evidence/round-a/logs/entry-criteria.txt`) |
| เครื่องมือ | Docker 29 · Compose v5.6 · Node v22.23.3 · Playwright (Chromium · 960 × 720 · `workers: 1`) · Python 3 + Pillow 12.2 (GIF) · ไม่มี `ffmpeg`/`ffprobe` |
| โหมด | `AI_MODE=mock` · `ENABLE_TEST_API=1` · `MOCK_DELAY_MS=200` · `DISPATCH_CONCURRENCY=4` · `BUG_MODE=0` (รอบ A · C) / `1` (รอบ B) |

## 2. สรุปผล

| รอบ | เวลา (UTC · 2026-12-22) | TC ที่รัน | ผ่าน | ไม่ผ่าน | ไฟล์ผล |
|---|---|---|---|---|---|
| A (`BUG_MODE=0`) | 02:16:10–02:24 · judges TC-AI-4–7 · TC-SEC-1 ต่อที่ 03:0x · TC-BUG-1 ที่ 03:14 | 133 (+ 5 ข้อที่ไม่อยู่ในขอบเขตรอบ A = 138 ไฟล์) | **131** | 2 (TC-VEC-1 · TC-SEC-1) | `evidence/round-a/results/` (138 ไฟล์) |
| B (`BUG_MODE=1`) | 03:02:03–03:12:20 | 112 (E2E + API) | 103 | 9 | `evidence/bughunt/summary.json` |
| C (`BUG_MODE=0`) | 03:13:48–03:14:08 | 9 (ข้อที่ล้มในรอบ B) | 9 | 0 | `evidence/round-c/summary.json` |

- รอบ A ผ่าน 131 / 133 = **98.5%** (เกณฑ์ ≥ 127) · TC ขั้นต่ำของโจทย์ (§4.1) ผ่าน **18 / 18** · TC ในตาราง V1–V16 ผ่าน **53 / 53** · TC-G1-1 ชุด 30 FINAL ใน 2.1 s (≤ 60) · TC-SYS-1 `total_s` = 13 (≤ 600)
- TC-BUG-1 ผ่าน (จับได้ 3 กติกาจาก 3 · รายละเอียดใน [`BUG-HUNT.md`](BUG-HUNT.md))
- GIF: `hw/evidence/gif/TC-*.gif` = **138** ไฟล์ · `GIF-CHECK tc_gifs=138 expected=138 bad=0 total_bytes=15430090 limit=94371840 PASS` (`python3 -I hw/test/e2e/check_gifs.py hw/evidence/gif 138` · Pillow: กว้าง 960 · ทุกเฟรม 100 ms = 10 fps · ≤ 20 s · ≤ 3,145,728 ไบต์) · เครื่องนี้ไม่มี `ffprobe` ตาม EX-6 จึงตรวจด้วย Pillow แทน
- ยังไม่รัน: TC-AI-4 – TC-AI-7 (รอบ G ต้องใช้เครื่อง GPU เช่า · นับว่าไม่ผ่านตาม §2.2) · TC-SEC-1 ขั้น (0) (2)–(5) เป็นขั้นของเจ้าของงาน

## 3. ข้อที่ไม่ผ่านและสาเหตุ (D4b · TEST-PLAN §9)

| TC | ผลจริง | สาเหตุ | ระดับ | หลักฐาน |
|---|---|---|---|---|
| TC-VEC-1 | `node --test hw/app/web/test/` → exit 1 · `Error: Cannot find module '/tmp/rr-clean/hw/app/web/test'` `MODULE_NOT_FOUND` (Node v22.23.3 ถือโฟลเดอร์เป็น module) · คำสั่งเสริม `node --test hw/app/web/test/*.test.mjs` → exit 0 · `# tests 109 · # pass 108 · # fail 0 · # skipped 1` | **แผนผิด** (เกณฑ์ผ่านตรวจไม่ได้ตามที่เขียนบน Node 22 · ไม่แก้ผลที่คาด) | Low | `round-a/results/TC-VEC-1.json` · [gif](../evidence/gif/TC-VEC-1.gif) |
| TC-SEC-1 | ขั้น (1) รอบซ้อมของ B14 ใน scan clone: exit 3 (ตามที่แผนคาดเมื่อยังไม่มี `SECRETS_FILE`) · `PRE-1` `PRE-2` `SEC-A` `SEC-C` `SEC-D` `SEC-E` `SEC-E-LFS` `SEC-F` PASS · ไม่มีบรรทัด FAIL · ขั้น (0) ของเจ้าของ · (2) `SECRETS_FILE` + `RELEASE_ASSET` · (3) MEDIA-OPEN (ต้องใช้ ffmpeg) · (4)–(5) ยังไม่รัน | **ไม่ใช่ข้อบกพร่อง · ยังไม่ครบขั้น** (ต้องใช้ความลับและ Release asset ของเจ้าของ) | — | `round-a/logs/sec-check-1.txt` · `sec-check-meta.json` · [gif](../evidence/gif/TC-SEC-1.gif) |
| TC-AI-4 – TC-AI-7 | ไฟล์ผลของรอบ G ยังไม่มี | **ไม่ใช่ข้อบกพร่อง · ยังไม่รัน (รอระยะ C)** | — | `round-a/results/TC-AI-*.json` |

ไม่มีข้อที่จัดเป็น "เว็บผิด" หรือ "สคริปต์ผิด" ในผลรอบ A · ข้อบกพร่องระดับ Critical / High ที่เป็น "เว็บผิด" ค้างอยู่ = **0**

## 4. ข้อบกพร่องที่การทดสอบพบ และการแก้ไฟล์ของบล็อกอื่น

| รหัส | พบโดย | สิ่งที่พบ | สาเหตุ · ระดับ | สถานะ |
|---|---|---|---|---|
| FIX-1 | B14 ครั้งแรก · รอบ dev ก่อนรอบ A (TC-BLD-1 · บันทึก "build-stamp commit = unknown" ใน `msgs/B14__progress.md`) | `build-stamp` แสดง commit `unknown` เพราะ image ของ web ไม่มี `git` | เว็บผิด (WEB-SPEC build-stamp) · Medium | **แก้แล้ว** ใน `hw/app/web/server.mjs` (B06/B07): `gitHead()` อ่าน `HEAD` / loose ref / `packed-refs` จาก `.git` ที่ mount ไว้ · รอบ A TC-BLD-1 ผ่าน (`34d24dc`) |
| FIX-2 | B14 ครั้งแรก · รอบ dev (check "time changes after 2 s" ของหน้า 403 ใน TC-BLD-1) | เวลาใน `build-stamp` ของหน้า 403 ไม่เดิน | เว็บผิด · Low | **แก้แล้ว** ใน `server.mjs`: หน้า 403 มี `data-utc` + script เดินเวลาตาม offset ของเซิร์ฟเวอร์ · รอบ A ผ่าน |
| FIX-3 | B14 ครั้งแรก · ก่อนรอบ A (เทียบกับ CONTRACT D4) | Dispatcher ส่ง `X-Item-Name` เป็นชื่อดิบ ขัด CONTRACT D4 (`encodeURIComponent`) ชื่อนอก Latin-1 ทำให้ `fetch` ล้ม | เว็บผิด · Medium | **แก้แล้ว** ใน `hw/app/web/lib/dispatcher.mjs` (B04): `'X-Item-Name': encodeURIComponent(item.item_label)` · mock ถอดด้วย `decodeURIComponent` อยู่แล้ว |
| DEF-1 | CH-01 (EXPLORATION) | ชื่อไฟล์ไทยถูกบันทึก/แสดงเป็น mojibake (`ใบเสร็จ_…` → `à¹à¸à¹à¸ªà¸£à¹à¸_…`) | เว็บผิด · Medium (กติกาและสถานะยังถูก) · `Busboy()` ใน `server.mjs` ไม่ตั้ง `defParamCharset:'utf8'` | **ค้าง** · ไม่แก้ในรอบนี้เพราะต้องรันรอบ A ซ้ำบน commit ใหม่ · ข้อเสนอ: เพิ่ม `defParamCharset:'utf8'` + TC-EXP-1 |
| DEF-2 | CH-06 (EXPLORATION) | `docker compose restart nginx` ทำให้ mock หลุด → ทั้งชุด `ERROR` | compose โหมดจำลอง (`network_mode: service:nginx`) · Low · ไม่กระทบโหมด GPU | **ค้าง** · ทางเลี่ยง restart nginx พร้อม mock ทั้ง 2 |
| SCR-1 | รอบ B | `bughunt-probe.mjs` ไม่ล็อกอินใหม่หลัง `/api/test/reset` | สคริปต์ผิด (ของ B14) | แก้แล้วก่อนรันจริง (ค่าที่คาดไม่เปลี่ยน) |
| SCR-2 | CH-03 | `explore.mjs` ล้มด้วย `EPIPE` ที่ socket keep-alive 1 ครั้ง | สคริปต์ (ของ B14) | เพิ่มการลองซ้ำ 1 ครั้งเฉพาะ network error · บันทึกใน `notes` |

FIX-1 – FIX-3 แก้ก่อนสร้าง commit `34d24dc` ที่ใช้รันรอบ A · B · C (สำเนาก่อนแก้อยู่ที่ `/tmp/b14-server.mjs.orig` · `/tmp/b14-dispatcher.mjs.orig` บนเครื่องสร้างงาน) · ผลดิบของรอบ dev ก่อนแก้ไม่ได้เก็บไว้ (รอบ dev ถูกรันทับหลังแก้) หลักฐานของ FIX-1 – FIX-3 จึงเป็น diff กับสำเนาก่อนแก้และผลผ่านของรอบ A · ไม่มีการแก้ไฟล์ของบล็อกอื่นหลัง `34d24dc`

## 5. Exit Criteria (TEST-PLAN §7)

| EX | เกณฑ์ | ผลจริง | ผล |
|---|---|---|---|
| EX-1 | TC ขั้นต่ำ 18 / 18 | 18 / 18 | ผ่าน |
| EX-2 | TC ใน V1–V16 ผ่าน 100% | 53 / 53 | ผ่าน |
| EX-3 | รอบ A ≥ 127 / 133 และ Critical/High เว็บผิดค้าง = 0 | 131 / 133 · 0 | ผ่าน |
| EX-4 | TC-BUG-1 กติกา ≥ 3 · รอบ C 100% | 5 ตาม prefix (3 ตามสาเหตุ) · 9 / 9 | ผ่าน |
| EX-5 | TC-SEC-1 `exit (2)=0` · FAIL = 0 · MEDIA ครบ · REC-DIFF PASS | ขั้น (2)–(5) ยังไม่รัน | **ไม่ผ่าน (ยังไม่มีข้อมูล)** |
| EX-6 | GIF 138 ไฟล์ · ≤ 3 MB · 960 px · ≤ 20 s · รวม ≤ 90 MB | 138 · bad=0 · รวม 15,430,090 ไบต์ (ตรวจด้วย Pillow · ไม่มี ffprobe) | ผ่าน |
| EX-7 | TC-SYS-1 ≤ 600 s · TC-G1-1 ≤ 60 s | 13 s · 2.1 s | ผ่าน |
| EX-8 | (รอบ G) total_exact_pct trained ≥ 85.0 · ส่วนต่าง ≥ 5.0 | ยังไม่รัน | **ไม่ผ่าน (ยังไม่มีข้อมูล)** |
| EX-9 | (รอบ G) TC-AI-5 · errors_40_90 = 0 · c3.capacity ≥ 1 | ยังไม่รัน | **ไม่ผ่าน (ยังไม่มีข้อมูล)** |
| EX-10 | (รอบ G) TC-AI-4 · 6 · 7 | ยังไม่รัน | **ไม่ผ่าน (ยังไม่มีข้อมูล)** |

## 6. TC-BUG-1 (รอบ B + C)

รอบ B ล้ม 9 ข้อ: TC-R2-2 · TC-R2-5 · TC-MOCK-3 · TC-R4-2 · TC-G3-2 · TC-G4-1 · TC-G4-3 · TC-G4-4 · TC-G6-5 → กติกาตาม prefix G3 G4 G6 R2 R4 (5) · รอบ C ผ่าน 9 / 9 → **ผ่าน** · เทียบกับ BUGS-SECRET (เปิดหลังจบรอบ B): จับได้ **3 จาก 3** (R2 · R4 · G3) · ดู [`BUG-HUNT.md`](BUG-HUNT.md)

## 7. TC-SEC-1

ขั้นที่ B14 ทำได้: (0) รอบซ้อม PREP-CLONE โดยไม่ตั้ง `REMOTE` → `PREP PASS C=34d24dcae5cd091a89d3e60ecbdd235ad25f018c refs=1` · (1) SEC-CHECK ใน scan clone → exit 3 · ไม่มี FAIL · ทุกบรรทัด `media:` เป็น `[path withheld]` · ขั้น (0) ของเจ้าของหลังคืนเครื่องเช่า · (2) ที่มี `SECRETS_FILE` + `RELEASE_ASSET` · (3) MEDIA-OPEN · (4) commit `R` ตาม REC-TEMPLATE · (5) MEDIA-TABLE + REC-DIFF ยังไม่รัน · หัวข้อผลและตาราง media review ของ TC-SEC-1 จะถูกเพิ่มท้ายไฟล์นี้ใน commit `R` ตาม REC-TEMPLATE เท่านั้น (ไฟล์นี้จึงยังไม่มีหัวข้อทั้งสอง)

## 8. ผลรายข้อ (138 ข้อ · ลำดับตาม TEST-PLAN §4)

| # | TC | P | ระดับ | ผลรอบ A | รายละเอียด (จาก results JSON) | สาเหตุ (D4b) | GIF |
|---|---|---|---|---|---|---|---|
| 1 | TC-R1-1 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R1-1.gif) |
| 2 | TC-R1-2 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R1-2.gif) |
| 3 | TC-R1-3 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R1-3.gif) |
| 4 | TC-R2-1 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R2-1.gif) |
| 5 | TC-R2-2 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R2-2.gif) |
| 6 | TC-R2-3 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R2-3.gif) |
| 7 | TC-R2-4 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R2-4.gif) |
| 8 | TC-R2-5 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R2-5.gif) |
| 9 | TC-R2-6 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R2-6.gif) |
| 10 | TC-R3-1 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R3-1.gif) |
| 11 | TC-R3-2 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R3-2.gif) |
| 12 | TC-R3-3 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R3-3.gif) |
| 13 | TC-R4-1 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R4-1.gif) |
| 14 | TC-R4-2 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R4-2.gif) |
| 15 | TC-R4-3 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-R4-3.gif) |
| 16 | TC-PRI-1 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-PRI-1.gif) |
| 17 | TC-PRI-2 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-PRI-2.gif) |
| 18 | TC-MOCK-1 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-MOCK-1.gif) |
| 19 | TC-PRI-3 | P2 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-PRI-3.gif) |
| 20 | TC-PRI-4 | P2 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-PRI-4.gif) |
| 21 | TC-PRI-5 | P2 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-PRI-5.gif) |
| 22 | TC-MOCK-2 | P2 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-MOCK-2.gif) |
| 23 | TC-MOCK-3 | P3 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-MOCK-3.gif) |
| 24 | TC-MOCK-4 | P2 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-MOCK-4.gif) |
| 25 | TC-ANS-1 | P2 | UNIT | ผ่าน | 1/1 checks | — | [gif](../evidence/gif/TC-ANS-1.gif) |
| 26 | TC-ANS-2 | P2 | UNIT | ผ่าน | 1/1 checks | — | [gif](../evidence/gif/TC-ANS-2.gif) |
| 27 | TC-ANS-3 | P2 | UNIT | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-ANS-3.gif) |
| 28 | TC-ANS-4 | P2 | UNIT | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-ANS-4.gif) |
| 29 | TC-ANS-5 | P2 | API | ผ่าน | 48/48 checks | — | [gif](../evidence/gif/TC-ANS-5.gif) |
| 30 | TC-VEC-1 | P2 | UNIT | ไม่ผ่าน | 0/2 checks · ไม่ผ่าน: exit code (คาด 0 · ได้ 1) | แผนผิด | [gif](../evidence/gif/TC-VEC-1.gif) |
| 31 | TC-VEC-2 | P2 | UNIT | ผ่าน | 9/9 checks | — | [gif](../evidence/gif/TC-VEC-2.gif) |
| 32 | TC-G1-1 | P1 | E2E | ผ่าน | 34/34 checks | — | [gif](../evidence/gif/TC-G1-1.gif) |
| 33 | TC-G1-2 | P1 | E2E | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G1-2.gif) |
| 34 | TC-G1-3 | P2 | E2E + API | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G1-3.gif) |
| 35 | TC-G1-4 | P2 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-G1-4.gif) |
| 36 | TC-G2-1 | P1 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-G2-1.gif) |
| 37 | TC-G2-2 | P1 | E2E | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G2-2.gif) |
| 38 | TC-G2-3 | P2 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-G2-3.gif) |
| 39 | TC-G2-4 | P2 | E2E | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G2-4.gif) |
| 40 | TC-G2-5 | P3 | API | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G2-5.gif) |
| 41 | TC-G2-6 | P2 | E2E | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G2-6.gif) |
| 42 | TC-G2-7 | P1 | E2E | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G2-7.gif) |
| 43 | TC-G2-8 | P3 | API | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G2-8.gif) |
| 44 | TC-G3-1 | P2 | E2E | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G3-1.gif) |
| 45 | TC-G3-2 | P1 | E2E | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G3-2.gif) |
| 46 | TC-G3-3 | P1 | E2E | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G3-3.gif) |
| 47 | TC-G3-4 | P2 | E2E | ผ่าน | 9/9 checks | — | [gif](../evidence/gif/TC-G3-4.gif) |
| 48 | TC-VAL-1 | P3 | API | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-VAL-1.gif) |
| 49 | TC-G4-1 | P1 | E2E | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G4-1.gif) |
| 50 | TC-G4-2 | P2 | E2E | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G4-2.gif) |
| 51 | TC-G4-3 | P2 | E2E | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G4-3.gif) |
| 52 | TC-G4-4 | P2 | E2E | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G4-4.gif) |
| 53 | TC-G4-5 | P2 | E2E | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G4-5.gif) |
| 54 | TC-G5-1 | P1 | E2E | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-G5-1.gif) |
| 55 | TC-G5-2 | P1 | E2E | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-G5-2.gif) |
| 56 | TC-G5-3 | P2 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G5-3.gif) |
| 57 | TC-G5-4 | P1 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G5-4.gif) |
| 58 | TC-G5-5 | P3 | API | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G5-5.gif) |
| 59 | TC-G5-6 | P3 | API | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G5-6.gif) |
| 60 | TC-G5-7 | P2 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G5-7.gif) |
| 61 | TC-G5-8 | P2 | UNIT | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-G5-8.gif) |
| 62 | TC-G6-1 | P2 | E2E | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G6-1.gif) |
| 63 | TC-G6-2 | P1 | E2E | ผ่าน | 3/3 checks | — | [gif](../evidence/gif/TC-G6-2.gif) |
| 64 | TC-G6-3 | P1 | E2E | ผ่าน | 3/3 checks | — | [gif](../evidence/gif/TC-G6-3.gif) |
| 65 | TC-G6-4 | P1 | E2E + API | ผ่าน | 12/12 checks | — | [gif](../evidence/gif/TC-G6-4.gif) |
| 66 | TC-G6-5 | P1 | E2E | ผ่าน | 3/3 checks | — | [gif](../evidence/gif/TC-G6-5.gif) |
| 67 | TC-G6-6 | P2 | API | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-G6-6.gif) |
| 68 | TC-G6-7 | P2 | API | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-G6-7.gif) |
| 69 | TC-G6-8 | P3 | API | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-G6-8.gif) |
| 70 | TC-G6-9 | P2 | E2E | ผ่าน | 3/3 checks | — | [gif](../evidence/gif/TC-G6-9.gif) |
| 71 | TC-G6-10 | P2 | UNIT | ผ่าน | 2/2 checks | — | [gif](../evidence/gif/TC-G6-10.gif) |
| 72 | TC-G8-1 | P1 | E2E | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-G8-1.gif) |
| 73 | TC-G8-2 | P1 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G8-2.gif) |
| 74 | TC-G8-3 | P1 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G8-3.gif) |
| 75 | TC-G8-4 | P2 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G8-4.gif) |
| 76 | TC-G8-5 | P2 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G8-5.gif) |
| 77 | TC-G8-6 | P3 | API | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G8-6.gif) |
| 78 | TC-G8-7 | P3 | API | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-G8-7.gif) |
| 79 | TC-G8-8 | P1 | E2E + API | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-G8-8.gif) |
| 80 | TC-G8-9 | P2 | API | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-G8-9.gif) |
| 81 | TC-G8-10 | P2 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G8-10.gif) |
| 82 | TC-G8-11 | P2 | E2E + API | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G8-11.gif) |
| 83 | TC-G8-12 | P2 | API | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-G8-12.gif) |
| 84 | TC-G10-1 | P1 | E2E | ผ่าน | 9/9 checks | — | [gif](../evidence/gif/TC-G10-1.gif) |
| 85 | TC-G10-2 | P1 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G10-2.gif) |
| 86 | TC-G10-3 | P1 | E2E | ผ่าน | 9/9 checks | — | [gif](../evidence/gif/TC-G10-3.gif) |
| 87 | TC-G9-1 | P1 | E2E | ผ่าน | 12/12 checks | — | [gif](../evidence/gif/TC-G9-1.gif) |
| 88 | TC-G9-2 | P2 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G9-2.gif) |
| 89 | TC-G9-3 | P2 | E2E | ผ่าน | 9/9 checks | — | [gif](../evidence/gif/TC-G9-3.gif) |
| 90 | TC-G9-4 | P1 | E2E | ผ่าน | 10/10 checks | — | [gif](../evidence/gif/TC-G9-4.gif) |
| 91 | TC-G9-5 | P2 | E2E | ผ่าน | 9/9 checks | — | [gif](../evidence/gif/TC-G9-5.gif) |
| 92 | TC-G9-6 | P2 | UNIT | ผ่าน | 2/2 checks | — | [gif](../evidence/gif/TC-G9-6.gif) |
| 93 | TC-G9-7 | P2 | E2E + UNIT | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-G9-7.gif) |
| 94 | TC-G9-8 | P2 | E2E | ผ่าน | 10/10 checks | — | [gif](../evidence/gif/TC-G9-8.gif) |
| 95 | TC-G11-1 | P1 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G11-1.gif) |
| 96 | TC-G11-2 | P1 | E2E | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G11-2.gif) |
| 97 | TC-G11-3 | P2 | API | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-G11-3.gif) |
| 98 | TC-G11-4 | P2 | API | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G11-4.gif) |
| 99 | TC-G12-1 | P1 | E2E + API | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G12-1.gif) |
| 100 | TC-G12-2 | P2 | E2E | ผ่าน | 3/3 checks | — | [gif](../evidence/gif/TC-G12-2.gif) |
| 101 | TC-G12-3 | P2 | E2E | ผ่าน | 3/3 checks | — | [gif](../evidence/gif/TC-G12-3.gif) |
| 102 | TC-G12-4 | P1 | E2E + API | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-G12-4.gif) |
| 103 | TC-G12-5 | P1 | E2E + API | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-G12-5.gif) |
| 104 | TC-G12-6 | P2 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-G12-6.gif) |
| 105 | TC-G12-7 | P1 | E2E | ผ่าน | 3/3 checks | — | [gif](../evidence/gif/TC-G12-7.gif) |
| 106 | TC-G12-8 | P2 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-G12-8.gif) |
| 107 | TC-G12-9 | P2 | API | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G12-9.gif) |
| 108 | TC-G12-10 | P1 | E2E | ผ่าน | 8/8 checks | — | [gif](../evidence/gif/TC-G12-10.gif) |
| 109 | TC-SYS-1 | P1 | SYS | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-SYS-1.gif) |
| 110 | TC-SYS-2 | P2 | SYS | ผ่าน | 2/2 checks | — | [gif](../evidence/gif/TC-SYS-2.gif) |
| 111 | TC-SYS-3 | P2 | SYS | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-SYS-3.gif) |
| 112 | TC-BLD-1 | P1 | E2E | ผ่าน | 30/30 checks | — | [gif](../evidence/gif/TC-BLD-1.gif) |
| 113 | TC-RES-1 | P2 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-RES-1.gif) |
| 114 | TC-RES-2 | P2 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-RES-2.gif) |
| 115 | TC-RES-3 | P3 | E2E | ผ่าน | 4/4 checks | — | [gif](../evidence/gif/TC-RES-3.gif) |
| 116 | TC-OUT-1 | P2 | SYS + E2E | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-OUT-1.gif) |
| 117 | TC-TAPI-1 | P2 | API | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-TAPI-1.gif) |
| 118 | TC-TAPI-2 | P2 | API + E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-TAPI-2.gif) |
| 119 | TC-TAPI-3 | P3 | SYS | ผ่าน | 2/2 checks | — | [gif](../evidence/gif/TC-TAPI-3.gif) |
| 120 | TC-REQ-1 | P2 | UNIT | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-REQ-1.gif) |
| 121 | TC-LB-1 | P1 | E2E + SYS | ผ่าน | 6/6 checks | — | [gif](../evidence/gif/TC-LB-1.gif) |
| 122 | TC-NGX-1 | P2 | SYS | ผ่าน | 2/2 checks | — | [gif](../evidence/gif/TC-NGX-1.gif) |
| 123 | TC-AUTH-1 | P2 | SYS | ผ่าน | 1/1 checks | — | [gif](../evidence/gif/TC-AUTH-1.gif) |
| 124 | TC-AUTH-2 | P2 | SYS | ผ่าน | 2/2 checks | — | [gif](../evidence/gif/TC-AUTH-2.gif) |
| 125 | TC-TEL-1 | P2 | E2E | ผ่าน | 7/7 checks | — | [gif](../evidence/gif/TC-TEL-1.gif) |
| 126 | TC-FO-1 | P1 | SYS + E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-FO-1.gif) |
| 127 | TC-TEL-2 | P3 | E2E | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-TEL-2.gif) |
| 128 | TC-SEC-1 | P1 | SYS | ยังไม่ครบ (ขั้นของเจ้าของงาน · หัวข้อ 7) = ไม่ผ่าน | 15/19 checks · ไม่ผ่าน: (0) PREP-CLONE by the owner after the rental (PREP PASS C=<C>) (คาด owner run · ได้ PREP PASS C=34d24dcae5cd091a89d3e60ecbdd235ad25f018c refs=1) | ยังไม่ครบ (ขั้นของเจ้าของงาน) | [gif](../evidence/gif/TC-SEC-1.gif) |
| 129 | TC-SEC-2 | P2 | API | ผ่าน | 3/3 checks | — | [gif](../evidence/gif/TC-SEC-2.gif) |
| 130 | TC-SEC-3 | P2 | API | ผ่าน | 2/2 checks | — | [gif](../evidence/gif/TC-SEC-3.gif) |
| 131 | TC-BUG-1 | P1 | E2E (รอบ B + C) | ผ่าน (รอบ B + C · หัวข้อ 6) | 4/4 checks | — | [gif](../evidence/gif/TC-BUG-1.gif) |
| 132 | TC-AI-1 | P2 | SCR | ผ่าน | 5/5 checks | — | [gif](../evidence/gif/TC-AI-1.gif) |
| 133 | TC-AI-2 | P2 | SCR | ผ่าน | 1/1 checks | — | [gif](../evidence/gif/TC-AI-2.gif) |
| 134 | TC-AI-3 | P2 | SCR | ผ่าน | 2/2 checks | — | [gif](../evidence/gif/TC-AI-3.gif) |
| 135 | TC-AI-4 | P2 | GPU | ยังไม่รัน (รอระยะ C) = ไม่ผ่าน | 0/5 checks · ไม่ผ่าน: input file hw/results/quality/manifest.csv (คาด exists · ได้ missing) | ยังไม่รัน (รอระยะ C) | [gif](../evidence/gif/TC-AI-4.gif) |
| 136 | TC-AI-5 | P2 | GPU | ยังไม่รัน (รอระยะ C) = ไม่ผ่าน | 0/3 checks · ไม่ผ่าน: input file hw/results/serving/loadgen_raw.jsonl (คาด exists · ได้ missing) | ยังไม่รัน (รอระยะ C) | [gif](../evidence/gif/TC-AI-5.gif) |
| 137 | TC-AI-6 | P2 | GPU | ยังไม่รัน (รอระยะ C) = ไม่ผ่าน | 0/4 checks · ไม่ผ่าน: input file hw/results/cost.md (คาด exists · ได้ missing) | ยังไม่รัน (รอระยะ C) | [gif](../evidence/gif/TC-AI-6.gif) |
| 138 | TC-AI-7 | P2 | GPU | ยังไม่รัน (รอระยะ C) = ไม่ผ่าน | 0/4 checks · ไม่ผ่าน: input file hw/results/train/split.json (คาด exists · ได้ missing) | ยังไม่รัน (รอระยะ C) | [gif](../evidence/gif/TC-AI-7.gif) |
