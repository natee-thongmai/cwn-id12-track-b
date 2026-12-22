# TEST-PLAN · ReceiptRush (ข้อ 8 · แทร็ก B · เลขผู้สอบ 12)

| เรื่อง | ค่า |
|---|---|
| ผู้เขียน | Claude Code (ค่าย Anthropic) บัญชี `yolo1` (รอบเขียน) · บัญชี `yolo2` (รอบแก้ตามผลตรวจไขว้รอบ 1–7) · บล็อก B13 · run `id12-receiptrush-b-20261221-172727` |
| ผู้ตรวจไขว้ (ต่างค่าย · D3) | Codex CLI (ค่าย OpenAI) บัญชี `cyolo1` (ตามที่ team.py กำหนด `reviewer: cyolo`) · ข้อบกพร่องและผลการแก้บันทึกในหัวข้อ 12 · B14 คัดลงใน [`PLAN-REVIEW.md`](PLAN-REVIEW.md) พร้อมอ้าง `ledger.jsonl` |
| ผู้รันทดสอบ | บล็อก B14 (`hw/test/e2e/` · [`TEST-REPORT.md`](TEST-REPORT.md) · GIF ใน `hw/evidence/gif/<TC-ID>.gif`) · ส่วนที่ต้องใช้ความลับหรือเครื่องเช่า (TC-SEC-1 ขั้น (2) ที่มี SEC-B และ SEC-G · รอบ G) รันโดยเจ้าของงาน |
| อ้างอิง | `PROBLEM.md` §4–§9 · กติกากลาง G1–G12 · ข้อกำหนดของเว็บเพื่อการตรวจ (V1–V17) · [`REQUIREMENTS.md`](../docs/REQUIREMENTS.md) (FR-01–FR-23 · BR-R1–R4 · BR-G1–G12 · NFR-01–NFR-14) · [`TEST-DATA.md`](../docs/TEST-DATA.md) (ข้อมูลและตัวสร้างไฟล์ §8) · [`DESIGN.md`](../docs/DESIGN.md) · [`CONTRACT.md`](../docs/CONTRACT.md) §0.2 §3 §5 §8 |
| Charter สำรวจ | [`CHARTERS.md`](CHARTERS.md) (6 ใบ) → ผลสำรวจใน [`EXPLORATION.md`](EXPLORATION.md) (ผลที่คาดเขียนไว้ก่อนแล้ว) |

ผู้เขียนแผนนี้ **ไม่ได้เปิด** `hw/docs/BUGS-SECRET.md` และเนื้อหาของ `hw/app/web/lib/bug-rules.mjs` (เห็นเพียงบรรทัดประกาศ `export const BUG_OVERRIDES = {` จากการ `grep "^export"` รวมทุกไฟล์ ไม่เห็นค่าใด) · ค่าที่คาดหวังทุกข้อมาจากไฟล์โจทย์ · `REQUIREMENTS.md` · `TEST-DATA.md` · `CONTRACT.md` เท่านั้น · **ห้ามแก้ผลที่คาดหวังเพื่อให้ผ่าน** ถ้าผลที่คาดผิดจริงให้จัดเป็น "แผนผิด" ตามหัวข้อ 9 พร้อมอ้างบรรทัดในไฟล์โจทย์

---

## 1. วัตถุประสงค์และขอบเขต

**วัตถุประสงค์:** ยืนยันว่า ReceiptRush โหมดจำลอง (`AI_MODE=mock`) ทำตาม R1–R4 · G1–G12 · FR-01–FR-19 ที่ค่าขอบทุกจุด · ผ่านทุกข้อที่ชุดทดสอบของผู้สอนตรวจ (V1–V17) · สคริปต์ฝั่ง AI (FR-20–FR-23) คำนวณถูกบน CPU ก่อนเช่าเครื่อง และไฟล์ผลหลังเช่าเครื่องสอดคล้องกับข้อมูลดิบ

| ในขอบเขต | นอกขอบเขต (เหตุผล) |
|---|---|
| เว็บโหมดจำลองทั้ง 5 service (`web` `db` `nginx` `mock-ai-0` `mock-ai-1`) ผ่าน UI (`data-testid`) และ API (CONTRACT §3.1) | ค่า `total_exact_pct` บนชุดวัดผลลับ (ผู้สอนวัดด้วย K9) · **ห้ามเห็นหรือใช้ชุดวัดผลลับ** · แผนนี้ใช้ค่าบน validation เป็นตัวแทน (EX-8) |
| ฟังก์ชันกติกา `hw/app/web/lib/rules.mjs` และสำเนา Python ด้วย `hw/test/vectors/rules-vectors.json` | การเทรนจริงบน GPU (ห้ามใช้ GPU ในขั้นสร้าง) · รอบ G ตรวจเฉพาะไฟล์ผลที่ได้หลังเช่า |
| ตรรกะของสคริปต์ AI บน CPU (unit test · selfcheck · ตรวจแบบสถิต) | การทดสอบเจาะระบบเชิงลึก (pentest) · ประสิทธิภาพของเว็บเกินกว่าที่ WEB-SPEC กำหนด |
| `BUG_MODE=1` (รอบ B · BUG-HUNT) | ความถูกต้องของภาพใบเสร็จจริงในโหมดจำลอง (mock อ่านจากชื่อไฟล์เท่านั้น) |

---

## 2. สภาพแวดล้อม ข้อมูลทดสอบ และนิยามที่ใช้ในเกณฑ์ผ่าน

| เรื่อง | ค่า |
|---|---|
| การเปิดระบบ | `cd hw/app && cp .env.example .env && docker compose up -d --build` ใน clone สะอาด · ไม่แก้ไฟล์ใด · ในแผนนี้เปิดด้วยบล็อก SYS1-TIME (TC-SYS-1) ที่ `/tmp/rr-clean` ภายใต้ชื่อโปรเจกต์ Compose ใหม่ของรอบนั้น `rr-sys1-<hex 8 หลัก>` (ค่าใน `/tmp/rr-clean.project`) |
| โปรเจกต์ Compose (แก้ตามผลตรวจไขว้รอบ 10 ข้อ 1 และรอบ 11 ข้อ 1) | clone อยู่ในโฟลเดอร์ชื่อ `app` เหมือน repo ทำงาน ชื่อโปรเจกต์ตั้งต้นจึงเป็น `app` ทั้งคู่ (ทดสอบแล้วกับ Docker Compose v5.6.0) · ชื่อคงที่ก็ยังชนได้ (รอบ 11: โปรเจกต์เดิมที่ชื่อ `rr-sys1` จะถูกนับเป็นของการทดสอบ) จึง**สุ่มชื่อใหม่ทุกครั้งที่รัน** `P` = `rr-sys1-<hex 8 หลัก>` และ SYS1-TIME ตรวจว่ายังไม่มีใครใช้ก่อนสร้าง (ถ้ามีจะได้ `SYS1 FAIL project name in use` และไม่ลบอะไร) · **ทุกคำสั่ง `docker compose` ในแผนนี้ตั้งแต่หลัง TC-SYS-1 จนจบรอบ C** รันใน `/tmp/rr-clean/hw/app` หลัง `export COMPOSE_PROJECT_NAME="$(cat /tmp/rr-clean.project)"` (เทียบเท่า `-p` · `.env` ที่รอบ B/C แก้ = `/tmp/rr-clean/hw/app/.env`) · ไฟล์ที่ระบบเขียนระหว่างรัน เช่น `hw/app/logs/nginx_access.log` อ่านจาก `/tmp/rr-clean/hw/app/logs/` · **ห้าม** `docker compose down` · `docker rm` · `docker volume rm` · `prune` ในทุกขั้นของแผนนี้ ยกเว้นบล็อก SYS1-DOWN หลังจบรอบ C · ก่อน TC-SYS-1 ถ้ามี stack อื่นเปิดค้างที่พอร์ต 3430 ให้หยุดด้วย `docker compose stop` (ไม่ใช้ `down`) มิฉะนั้น SYS1-TIME จะได้ `SYS1 FAIL port 3430 already answers` · ถ้า `/tmp/rr-clean` หรือ `/tmp/rr-clean.project` มีอยู่แล้ว SYS1-TIME จะ FAIL ก่อนทำอะไร (ให้เจ้าของงานตรวจว่าเป็นของรอบก่อนแล้วรัน SYS1-DOWN หรือย้ายออกเอง) |
| ค่า env | ตาม `.env.example`: `AI_MODE=mock` · `ENABLE_TEST_API=1` · `TEST_KEY=hw-test-key` · `BUG_MODE=0` (รอบ A · C) · `BUG_MODE=1` (เฉพาะรอบ B) · `MOCK_DELAY_MS=200` · `DISPATCH_CONCURRENCY=4` |
| URL | `http://127.0.0.1:3430` |
| บัญชี | `staff1` (U1) · `staff2` (U2) · `reviewer1` · `admin1` · รหัสผ่าน `Hw-test-pass` (เฉพาะโหมดจำลอง) |
| reset | `POST /api/test/reset` header `X-Test-Key: hw-test-key` → ต้องได้ 200 `{"ok":true}` · ทำ **ครั้งเดียวตอนเริ่มแต่ละหน่วยการรัน (RU)** ไม่ใช่ก่อนทุก TC · reset ไม่ล้าง session แต่ TC ที่ระบุบัญชีให้ล็อกอินบัญชีนั้นใหม่เสมอ |
| ไฟล์ทดสอบ | สร้างตอนรันด้วย `python3 -I gen_testdata.py <outdir>` (คัดจาก `TEST-DATA.md` §8 ไปไว้ที่ `hw/test/e2e/gen_testdata.py`) · ตรวจหลังสร้าง: `stat -c %s` ของ `_5mb.jpg` = `5242880` · `_5mb1.jpg` = `5242881` · `_5mbm1.png` = `5242879` · `_empty.jpg` = `0` · ไฟล์อื่น = `69` · ไม่ commit ไฟล์ทดสอบขนาด 5 MB · ไฟล์ที่ TC ใช้แต่ตัวสร้างไม่มี ให้สร้างด้วยฟังก์ชัน `write()` เดียวกัน (PNG 1×1 69 ไบต์) |
| เครื่องมือ | `@playwright/test` (UI + `request` สำหรับ API · `workers: 1` · `fullyParallel: false`) · `node --test` · `python3 -m unittest` · `docker compose` · `ffprobe` (ตรวจ GIF) |
| หลักฐาน | GIF ทุก TC ที่ `hw/evidence/gif/<TC-ID>.gif` (กว้าง 960 px · 10 fps · ≤ 3 MB · ≤ 20 วินาที) · TC ระดับ `API` `UNIT` `SCR` `SYS` `GPU` ให้บันทึกหน้า HTML ที่แสดงคำสั่ง ผลลัพธ์ และคำตัดสินของ TC นั้นเป็น GIF · log ดิบเก็บที่ `hw/test/evidence/<รอบ>/<TC-ID>.log` |

### 2.1 นิยามที่ใช้ในคอลัมน์ "เกณฑ์ผ่าน" (ตรวจด้วยเครื่องได้ทั้งหมด)

| คำย่อ | ความหมายที่ตรวจ (ทุกข้อย่อยต้องจริง) |
|---|---|
| **ROW(f)** | element `[data-testid="result-row"][data-item="f"]` ในหน้า `/results` ของ `reviewer1` (ถ้าชื่อซ้ำหลายแถวใช้แถวที่อยู่บนสุดใน DOM = ใหม่สุด เว้นแต่ TC ระบุ) |
| **FINAL** | `data-status` ∈ {`OK` `WARN` `ALERT` `INVALID` `ERROR`} |
| **WAIT(ชุด)** | poll `GET /api/items` ทุก 500 ms จนทุกรายการของชุดเป็น FINAL · เพดาน 60 วินาทีต่อชุด ≤ 30 รายการ (นับจากได้ 201) · เกินเพดาน = TC ไม่ผ่าน (บันทึกว่า `timeout`) |
| **STD(f, S)** | ROW(f) มี `data-status="S"` · `data-original-status="S"` · `data-attempts="1"` · `data-urgent="false"` · `data-unit="U1"` · `data-seq` ตรง regex `^[1-9][0-9]*$` · `data-upstream` ตรง `^127\.0\.0\.1:800[12]$` · `data-request-id` ตรง `^[0-9a-f]{32}$` |
| **ACC(n)** | คำตอบของ `POST /api/batches` (ดักจาก UI ด้วย `page.waitForResponse` หรือยิง API ตรง) = HTTP `201` · JSON `accepted` = n · `items.length` = n · ทุก `items[].status` = `"QUEUED"` · หลังจากนั้นมี ROW ของทุกไฟล์ในชุด |
| **REJ-API(http, code)** | ตรวจจากคำตอบ HTTP ของ `POST /api/batches` เท่านั้น (ยิงตรงด้วย `request` หรือดักจาก UI ด้วย `page.waitForResponse`) · ทุกข้อย่อยต้องจริง: (a) status = `http` (b) JSON `error` = `"code"` (c) JSON `message` เป็นสตริงที่ตรง regex `[฀-๿]` อย่างน้อย 1 ตัว (d) `items.length` ของ `GET /api/items` (บัญชี `reviewer1`) ที่อ่านทันทีก่อนส่ง = ค่าที่อ่านหลังได้คำตอบ 5 วินาที (ไม่บันทึกรายการใดของชุดนั้น) · **ไม่ตรวจ UI** |
| **REJ-UI** | ตรวจจากหน้า `/submit` หลังกด `submit-send` เท่านั้น · ทุกข้อย่อยต้องจริง: (e) `[data-testid="submit-error"]` มี 1 ตัวและ `isVisible()` = true ภายใน 5 วินาที (f) `innerText` ตรง regex `[฀-๿]` อย่างน้อย 1 ตัว (g) `[data-testid="submit-ok"]` ไม่ปรากฏหรือมองไม่เห็น |
| **REJ(http, code)** | ใช้ตามคอลัมน์ "ระดับ" ของ TC: ระดับ `API` → REJ(http, code) = **REJ-API(http, code) อย่างเดียว** · ระดับ `E2E` หรือ `E2E + API` → REJ(http, code) = **REJ-API(http, code) และ REJ-UI** (ส่งผ่าน UI 1 ครั้ง แล้วตรวจ (a)–(d) จากคำตอบที่ดักได้ด้วย `page.waitForResponse` และ (e)–(g) จากหน้าเดียวกัน · ไม่ต้องยิง API ซ้ำ) · TC ระดับ `API` จึงตัดสินได้โดยไม่เปิดเบราว์เซอร์ |
| **BATCH ปกติ / ด่วน** | ส่งด้วย `staff1` ทาง `/submit`: เลือกไฟล์ใน `submit-files` · ติ๊ก `submit-urgent` เฉพาะชุดด่วน · กด `submit-send` |
| **PAUSE / RESUME** | `POST /api/test/dispatcher` body `{"paused":true}` / `{"paused":false}` (header `X-Test-Key`) → 200 `{"paused":true}` / `{"paused":false}` |
| **SEQ(ชุด)** | รายการ `data-item` ของแถวในชุด เรียงตาม `Number(data-seq)` จากน้อยไปมาก · พร้อมตรวจว่า `data-seq` ของรายการทั้งหมดหลัง reset เป็นเลขต่อเนื่อง `1..N` ไม่ซ้ำไม่ขาด |
| **RID-IN-LOG(r)** | ค่า r ปรากฏเป็นช่องที่ 1 (ก่อน `|` แรก) ของบรรทัดใน `hw/app/logs/nginx_access.log` **เท่ากับ 1 บรรทัดพอดี** |

### 2.2 รอบการรัน

| รอบ | `BUG_MODE` | TC ที่รัน | การนับผล |
|---|---|---|---|
| A · รอบหลัก | `0` | ทุก TC ในหัวข้อ 4 ยกเว้น TC-BUG-1 และ TC ระดับ `GPU` · ตามลำดับ RU ในหัวข้อ 2.3 | ผลรายข้อลง `TEST-REPORT.md` · นับใน EX-1 – EX-7 |
| B · BUG-HUNT | `1` | แก้ `.env` เป็น `BUG_MODE=1` → `docker compose up -d --build web` → รอ health 200 → รัน TC ระดับ `E2E` และ `API` ทั้งหมดของรอบ A อีกครั้ง (ไม่รวม `UNIT` `SCR` `SYS` `GPU` เพราะ BUG_MODE มีผลเฉพาะกติกาฝั่งเว็บที่ผ่าน `active-rules.mjs`) · **ต้องรันก่อนเปิด `BUGS-SECRET.md`** · ผลดิบเก็บที่ `hw/test/evidence/bughunt/` | ไม่นับเป็นผลของ TC เหล่านั้น · ใช้ตัดสิน TC-BUG-1 เท่านั้น |
| C · ยืนยันกลับ | `0` | คืน `.env` เป็น `BUG_MODE=0` → `docker compose up -d --build web` → health 200 → รันซ้ำเฉพาะ TC ที่ไม่ผ่านในรอบ B | ใช้ตัดสิน TC-BUG-1 |
| G · หลังเช่าเครื่อง | — | TC ระดับ `GPU` (TC-AI-4 – TC-AI-7) บนไฟล์ผลที่ได้จากเครื่องเช่า | ก่อนเช่าเครื่องบันทึกผลว่า `ยังไม่รัน (รอระยะ C)` ซึ่งนับเป็น **ไม่ผ่าน** ใน EX-8 – EX-10 |

### 2.3 หน่วยการรัน (Run Unit · RU)

หลักการ: (1) reset ครั้งเดียวตอนเริ่ม RU แล้วรัน TC ตามลำดับที่เขียน (2) 1 RU = 1 `test.describe` ที่ทำขั้นเตรียมใน `beforeAll` · **ห้ามใช้ `describe.serial`** (จะข้าม TC ที่เหลือเมื่อมีข้อล้ม) (3) TC ที่ขึ้นกับข้อก่อนหน้าต้องตรวจ "เงื่อนไขก่อนเริ่ม" ถ้าไม่ตรง ให้ทำ "ขั้นเตรียมเมื่อรันเดี่ยว" แล้วระบุในผลว่า `รันเดี่ยว` · ข้อก่อนหน้าที่ล้มไม่ทำให้ข้อถัดไปล้มตาม (4) ทุก TC รันเดี่ยวได้ด้วย `npx playwright test -g "<TC-ID>"`

| RU | ขั้นเตรียมตอนเริ่ม (หลัง reset) | TC ตามลำดับ · เงื่อนไขก่อนเริ่ม | ขั้นเตรียมเมื่อรันเดี่ยว |
|---|---|---|---|
| RU-SYS | ไม่ reset · `git clone` ใหม่ · **ต้องเป็น RU แรกของรอบ A** | TC-SYS-1 → TC-SYS-2 · ระบบที่เปิดใน TC-SYS-1 (โปรเจกต์ใน `/tmp/rr-clean.project`) ใช้ต่อทั้งรอบ | TC-SYS-2: ไม่ต้องเตรียม |
| RU-UNIT | ไม่ใช้เว็บ | TC-VEC-1 · TC-VEC-2 · TC-ANS-1 – TC-ANS-4 · TC-G5-8 · TC-G6-10 · TC-G9-6 · TC-REQ-1 · TC-AI-1 – TC-AI-3 · TC-SEC-1 (ลำดับ (0)–(7) ในหัวข้อ 4.11 · ขั้น (2) ที่มี SEC-B และ SEC-G เจ้าของงานรัน · ขั้น (3) ตรวจภาพตามรายการ `media:` ด้วย MEDIA-OPEN · ขั้น (5) MEDIA-TABLE และ REC-DIFF ที่ commit `R` · รันหลัง TC อื่นทั้งหมดบันทึกผลแล้ว) (ไม่ขึ้นต่อกัน) | ไม่ต้องเตรียม |
| RU-R | `staff1` ส่งชุดปกติ 1 ชุด 24 ไฟล์ = 15 ไฟล์ของ TC-R1 – TC-R4 + 5 ไฟล์ของ TC-PRI-1 – TC-PRI-5 + 4 ไฟล์ของ TC-MOCK-1 – TC-MOCK-4 → WAIT | TC-R1-1 … TC-MOCK-4 · TC-ANS-5 · อ่านอย่างเดียว | reset → ส่งเฉพาะไฟล์ของ TC นั้น 1 ไฟล์ → WAIT |
| RU-SUB | ไม่มี | TC-G1-1 … TC-G1-4 · TC-G2-1 … TC-G2-8 · TC-G3-1 … TC-G3-4 · TC-VAL-1 (แต่ละข้อเป็นอิสระ · REJ เทียบจำนวนก่อน/หลังของตัวเอง) | reset |
| RU-G4-k (k = 1…5) | PAUSE → ส่งชุดตาม TC-G4-k → RESUME → WAIT | TC-G4-k 1 ข้อต่อ 1 RU (ต้อง reset แยกเพราะ `data-seq` และ streak ต้องเริ่มใหม่) | เหมือนขั้นเตรียมของ RU |
| RU-G5 | `staff1` ส่งชุด A (5 ไฟล์ของ TC-G5-1 · G5-2 · G5-3 · G5-5 · G5-6) และชุด B (4 ไฟล์ของ TC-G5-4) → WAIT ทั้ง 2 ชุด | TC-G5-1 … TC-G5-6 → TC-G5-7 (ก่อนเริ่ม: มี ROW(`poison_i2_s21000_t21000.jpg`) `ERROR` 1 แถว) | TC-G5-7: reset → ส่ง `poison_i2_s21000_t21000.jpg` → WAIT → ทำขั้นตอนของ TC |
| RU-G6 | PAUSE | TC-G6-1 → G6-2 → … → G6-9 ตามลำดับ (ก่อนเริ่มแต่ละข้อ `telemetry-pending` ต้องเท่ากับคอลัมน์ "P ก่อนส่ง") · **ล้างหลังจบ:** RESUME แล้ว WAIT จน `telemetry-pending` = `0` (แม้ TC ไม่ผ่าน) | reset → PAUSE → ส่งชุดปกติ `cap*` ชุดละ ≤ 30 จนได้ P ตามคอลัมน์ → ทำขั้นตอนของ TC |
| RU-G8 | `staff1` ส่ง `i2_s21000_t21000_ovr.jpg` และ `poison_i2_s21000_t21000_ovr.jpg` → WAIT (`OK` · `ERROR`) | TC-G8-1 → G8-2 → … → G8-12 ตามลำดับ · ก่อน TC-G8-2 ROW(`…_ovr.jpg`) ต้อง `data-status="OK"` · ก่อน TC-G8-3 ต้อง `WARN` · ก่อน TC-G8-5 ต้อง `OK` | reset → ขั้นเตรียมของ RU → แก้ผลตามข้อก่อนหน้าจนได้สถานะตามเงื่อนไขก่อนเริ่ม (เหตุผล `abcdefghij`) |
| RU-REP-A | `staff2` ส่ง 14 ไฟล์ (OK 8 · WARN 2 · INVALID 3 · ERROR 1) · `staff1` ส่ง 5 ไฟล์ (OK 4 · WARN 1) · ชื่อไฟล์ตามหัวข้อ 4.8 (U1 ใช้ NNN `001`… · U2 ใช้ NNN `101`… ชื่อไม่ซ้ำข้ามหน่วย) → WAIT | TC-G10-2 → TC-G9-1 → TC-G11-1 → TC-G11-2 → TC-G9-7 → TC-G9-8 → TC-G11-4 → TC-G9-4 → TC-G11-3 → TC-G9-5 (3 ข้อท้ายแก้ผล · ก่อน TC-G9-4 U1 ต้อง `data-n-ok="4"` · ก่อน TC-G9-5 U2 ต้อง `data-n-invalid="3"`) | ขั้นเตรียมของ RU (+ แก้ผลของข้อก่อนหน้าในลำดับเดียวกัน) |
| RU-REP-B | `staff1` ส่ง OK 107 · WARN 27 (5 ชุด 30·30·30·30·14) → WAIT | TC-G10-1 | เหมือนขั้นเตรียม |
| RU-REP-C | `staff1` ส่ง OK 109 · WARN 27 (5 ชุด 30·30·30·30·16) → WAIT | TC-G10-3 | เหมือนขั้นเตรียม |
| RU-REP-D | `staff1` ส่ง OK 3 · ALERT 1 → WAIT | TC-G9-2 | เหมือนขั้นเตรียม |
| RU-REP-E | `staff1` ส่ง INVALID 2 → WAIT · `staff2` ไม่ส่ง | TC-G9-3 | เหมือนขั้นเตรียม |
| RU-G12 | `staff1` ส่ง `i2_s21000_t21000_u1only.jpg` · `staff2` ส่ง `i2_s21000_t21000_u2only.jpg` → WAIT | TC-G12-1 … TC-G12-10 · อ่านอย่างเดียว | เหมือนขั้นเตรียม |
| RU เดี่ยว | reset แล้วทำตามคอลัมน์ "ขั้นตอนและข้อมูล" ของ TC | TC-SYS-3 · TC-BLD-1 · TC-RES-1 · TC-RES-2 · TC-RES-3 · TC-TAPI-1 · TC-TAPI-2 · TC-SEC-2 · TC-SEC-3 · TC-AUTH-1 · TC-AUTH-2 · TC-LB-1 · TC-NGX-1 (ต้องรันหลัง TC-LB-1) · TC-TEL-1 | — |
| RU-OUT | PAUSE → `staff1` ส่งปกติ 5 ไฟล์ | TC-OUT-1 · หลังจบรอ health 200 | เหมือนขั้นเตรียม |
| RU-TAPI3 | ไม่ reset | TC-TAPI-3 · **ล้างหลังจบ:** `docker compose up -d web` ด้วย `.env` เดิม แล้วรอ health 200 | — |
| RU-FO | ตรวจว่า `upstream-row` ทั้ง 2 แถว `data-state="up"` | TC-FO-1 → TC-TEL-2 · **ล้างหลังจบ:** `docker compose start mock-ai-1` แล้วรอจนทั้ง 2 แถว `up` (แม้ TC ไม่ผ่าน) | เหมือนขั้นเตรียม |

**ลำดับ RU ในรอบ A:** RU-SYS → RU-UNIT → RU-R → RU-SUB → RU-G4-1 … RU-G4-5 → RU-G5 → RU-G6 → RU-G8 → RU-REP-A … RU-REP-E → RU-G12 → RU เดี่ยว → RU-OUT → RU-TAPI3 → RU-FO (3 RU สุดท้ายรีสตาร์ตหรือหยุด service จึงรันท้ายสุด) · **ห้ามรัน RU-REP-* ระหว่าง 23:50–00:10 น. เวลาไทย** (วันของรายงานอาจเปลี่ยนระหว่าง TC)

**คอลัมน์ "ระดับ":** `E2E` = ผ่าน UI ด้วย `data-testid` · `API` = ยิง HTTP ตรง · `SYS` = คำสั่ง docker/shell/git · `UNIT` = ฟังก์ชันล้วนหรือ vector · `SCR` = สคริปต์ AI บน CPU · `GPU` = ตรวจไฟล์ผลหลังเช่าเครื่อง (รอบ G)

**คอลัมน์ "P":** `P1` = TC ขั้นต่ำของโจทย์ (PROBLEM §9) หรือตรงกับข้อ V ของชุดทดสอบผู้สอน · `P2` = FR/BR/NFR ที่มาจากเรื่อง Must · `P3` = เสริมเพื่อจับบั๊ก หรือมาจากเรื่อง Should/Could

---

## 3. Entry Criteria (ต้องจริงทุกข้อก่อนเริ่มรอบ A)

| รหัส | เงื่อนไข | วิธีตรวจ |
|---|---|---|
| EN-1 | บล็อก B04 – B07 รายงานเสร็จใน `state.json` ของ run | `python3 -c` อ่าน `state.json` แล้วสถานะของ B04 B05 B06 B07 = `done` |
| EN-2 | `hw/test/vectors/rules-vectors.json` มีอยู่และเป็น JSON ที่มี key `cases` ยาว ≥ 20 | `python3 -c "import json;d=json.load(open('hw/test/vectors/rules-vectors.json'));assert len(d['cases'])>=20"` |
| EN-3 | ตัวสร้างไฟล์ทดสอบให้ขนาดไฟล์ตรงหัวข้อ 2 | `stat -c %s` ตามตารางหัวข้อ 2 |
| EN-4 | `git status --porcelain` ของ clone ที่ใช้รันว่าง (รันบน commit ที่ระบุได้) | ผลลัพธ์ว่าง · บันทึก `git rev-parse HEAD` ลง `TEST-REPORT.md` |

---

## 4. Test Case

### 4.1 Test Case ขั้นต่ำของโจทย์ (PROBLEM.md §9 · ครบ 18 ข้อ) · RU-R

ทุกไฟล์เป็น PNG 1×1 69 ไบต์ที่ตั้งชื่อ `.jpg` · ส่งเป็นชุดปกติด้วย `staff1` · เกณฑ์ผ่าน = **STD(ไฟล์, สถานะที่คาด)** ภายใน WAIT

| รหัส | P | ระดับ | ไฟล์ | `answer` ที่ mock ทำให้เกิด (T · I · S) | กติกาที่เข้า | เกณฑ์ผ่าน |
|---|---|---|---|---|---|---|
| TC-R1-1 | P1 | E2E | `i2_s499999_t499999.jpg` | 499999 · 2 · 499999 | — | STD(`i2_s499999_t499999.jpg`, `OK`) |
| TC-R1-2 | P1 | E2E | `i2_s500000_t500000.jpg` | 500000 · 2 · 500000 | R1 | STD(`i2_s500000_t500000.jpg`, `WARN`) |
| TC-R1-3 | P1 | E2E | `i2_s500001_t500001.jpg` | 500001 · 2 · 500001 | R1 | STD(`i2_s500001_t500001.jpg`, `WARN`) |
| TC-R2-1 | P1 | E2E | `i2_s99001_t100000.jpg` | 100000 · 2 · 99001 (ต่าง 999) | — | STD(`i2_s99001_t100000.jpg`, `OK`) |
| TC-R2-2 | P1 | E2E | `i2_s99000_t100000.jpg` | 100000 · 2 · 99000 (ต่าง 1,000) | — | STD(`i2_s99000_t100000.jpg`, `OK`) |
| TC-R2-3 | P1 | E2E | `i2_s98999_t100000.jpg` | 100000 · 2 · 98999 (ต่าง 1,001) | R2 | STD(`i2_s98999_t100000.jpg`, `WARN`) |
| TC-R2-4 | P1 | E2E | `i2_s100999_t100000.jpg` | 100000 · 2 · 100999 (ต่าง 999) | — | STD(`i2_s100999_t100000.jpg`, `OK`) |
| TC-R2-5 | P1 | E2E | `i2_s101000_t100000.jpg` | 100000 · 2 · 101000 (ต่าง 1,000) | — | STD(`i2_s101000_t100000.jpg`, `OK`) |
| TC-R2-6 | P1 | E2E | `i2_s101001_t100000.jpg` | 100000 · 2 · 101001 (ต่าง 1,001) | R2 | STD(`i2_s101001_t100000.jpg`, `WARN`) |
| TC-R3-1 | P1 | E2E | `i0_s0_t21000.jpg` | 21000 · 0 · 0 | R3 · R2 → G7 | STD(`i0_s0_t21000.jpg`, `ALERT`) |
| TC-R3-2 | P1 | E2E | `i1_s21000_t21000.jpg` | 21000 · 1 · 21000 | — | STD(`i1_s21000_t21000.jpg`, `OK`) |
| TC-R3-3 | P1 | E2E | `i2_s21000_t21000.jpg` | 21000 · 2 · 21000 | — | STD(`i2_s21000_t21000.jpg`, `OK`) |
| TC-R4-1 | P1 | E2E | `i2_s21000_t0.jpg` | null · 2 · 21000 | R4 | STD(`i2_s21000_t0.jpg`, `INVALID`) |
| TC-R4-2 | P1 | E2E | `i1_s1_t1.jpg` | 1 · 1 · 1 | — | STD(`i1_s1_t1.jpg`, `OK`) |
| TC-R4-3 | P1 | E2E | `i1_s2_t2.jpg` | 2 · 1 · 2 | — | STD(`i1_s2_t2.jpg`, `OK`) |
| TC-PRI-1 | P1 | E2E | `i0_s0_t600000.jpg` | 600000 · 0 · 0 | R1 · R2 · R3 → G7 | STD(`i0_s0_t600000.jpg`, `ALERT`) |
| TC-PRI-2 | P1 | E2E | `i0_s0_t0.jpg` | null · 0 · 0 | R3 · R4 → G7 | STD(`i0_s0_t0.jpg`, `INVALID`) |
| TC-MOCK-1 | P1 | E2E | `lunch.jpg` (ไม่ตรงรูปแบบ → ค่าตั้งต้น `i2_s21000_t21000`) | 21000 · 2 · 21000 | — | STD(`lunch.jpg`, `OK`) |

### 4.2 R1–R4 · G7 · โหมดจำลอง · การแปลง `answer` (เสริม)

| รหัส | P | ระดับ | ขั้นตอนและข้อมูล | เกณฑ์ผ่าน |
|---|---|---|---|---|
| TC-PRI-3 | P2 | E2E | RU-R · `i2_s600000_t600000.jpg` (R1 อย่างเดียว) | STD(`i2_s600000_t600000.jpg`, `WARN`) |
| TC-PRI-4 | P2 | E2E | RU-R · `i2_s0_t600000.jpg` (R1 · R2) | STD(`i2_s0_t600000.jpg`, `WARN`) |
| TC-PRI-5 | P2 | E2E | RU-R · `i0_s0_t500000.jpg` (R1 · R2 · R3 · ที่เส้น R1 พอดี) | STD(`i0_s0_t500000.jpg`, `ALERT`) |
| TC-MOCK-2 | P2 | E2E | RU-R · `i2_s500000_t500000_a.jpg` (มีข้อความต่อท้าย) | STD(`i2_s500000_t500000_a.jpg`, `WARN`) |
| TC-MOCK-3 | P3 | E2E | RU-R · `I2_S99000_T100000.JPG` (ตัวพิมพ์ใหญ่ทั้งชื่อและนามสกุล) | STD(`I2_S99000_T100000.JPG`, `OK`) |
| TC-MOCK-4 | P2 | E2E | RU-R · `i1_s21000_t21000.png` (PNG) | STD(`i1_s21000_t21000.png`, `OK`) |
| TC-ANS-1 | P2 | UNIT | `decideStatus({"total":0,"n_items":2,"sum_items":0,"conf_pct":90})` จาก `hw/app/web/lib/rules.mjs` (mock สร้าง T = 0 ไม่ได้) | คืนค่า `"INVALID"` |
| TC-ANS-2 | P2 | UNIT | `decideStatus(null)` (JSON เสีย/ถูกตัด) | คืนค่า `"ERROR"` |
| TC-ANS-3 | P2 | UNIT | `moneyToInt` และ `parseModelText` (JS) + ฟังก์ชันคู่กันใน Python (`hw/app/ai/train/textrules.py` และของ eval): `"60.000"` · `"Rp 1,346,000"` · `"abc"` · `""` · `null` · ข้อความ `{"items":[],"total":60.0}` · `{"items":[],"total":60000}` | `moneyToInt`: 60000 · 1346000 · null · null · null · `parseModelText(...).total`: 600 (D17: `str(60.0)` = `"60.0"`) · 60000 · JS และ Python ให้ค่าเท่ากันทุกตัว |
| TC-ANS-4 | P2 | UNIT | `parseModelText(text, logprobs, completion_tokens)`: (a) JSON ถูก `{"items":[{"name":"A","qty":"1","price":"5"}],"total":"5"}` กับ `completion_tokens` = 511 (b) ข้อความเดียวกันกับ 512 (c) ข้อความ `{"items": [` กับ 20 (d) `confPct([])` (e) `confPct([{"logprob":-1}])` | (a) ไม่เป็น `null` และ `total` = 5 · `n_items` = 1 · `sum_items` = 5 (b) `null` (c) `null` (d) `100` (e) `36` (= ⌊e⁻¹ × 100⌋) |
| TC-ANS-5 | P2 | API | RU-R · `reviewer1` เรียก `GET /api/items/<id>` ของทั้ง 24 ไฟล์ | `item.answer` ของทุกไฟล์ deep-equal `{"total":T,"n_items":I,"sum_items":S,"conf_pct":90}` ตามคอลัมน์ "answer" ของหัวข้อ 4.1 / TEST-DATA §1.5 (`t0` → `"total":null`) · `raw.text` ไม่ว่าง · `raw.completion_tokens` เป็นจำนวนเต็ม 1–511 |
| TC-VEC-1 | P2 | UNIT | `node --test hw/app/web/test/` | exit code `0` · บรรทัดสรุปของ node มี `# fail 0` |
| TC-VEC-2 | P2 | UNIT | `python3 -m unittest discover -s hw/app/ai/train -p "test_*.py"` · `… -s hw/app/ai/eval …` · `… -s hw/app/ai/loadgen …` (ไฟล์ vector เดียวกัน) | ทั้ง 3 คำสั่ง exit code `0` · บรรทัดสุดท้ายขึ้นต้นด้วย `OK` · จำนวน test ที่รัน (`Ran N tests`) ≥ 1 ทุกคำสั่ง |

### 4.3 G1 · G2 · G3 · การรับชุด (RU-SUB · `staff1` ทาง `/submit`)

| รหัส | P | ระดับ | กติกา · จุด | ชุดที่ส่ง | เกณฑ์ผ่าน |
|---|---|---|---|---|---|
| TC-G1-1 | P1 | E2E | G1 · เท่ากับเส้นบน | ปกติ 30 ไฟล์ `i2_s21000_t21000_b30_01.jpg` … `_b30_30.jpg` | ACC(30) · ทั้ง 30 แถว STD(…, `OK`) และเวลาจากได้ 201 ถึงแถวสุดท้ายเป็น FINAL ≤ 60.0 วินาที |
| TC-G1-2 | P1 | E2E | G1 · สูงกว่าเส้น | ปกติ 31 ไฟล์ `…_b31_01.jpg` … `_b31_31.jpg` | REJ(400, `G1_TOO_MANY`) · ไม่มี ROW ที่ `data-item` มี `_b31_` |
| TC-G1-3 | P2 | E2E + API | G1 · 0 รายการ | (UI) กด `submit-send` โดยไม่เลือกไฟล์ · (API) multipart ที่ไม่มี part `files` | UI: REJ-UI และ `items.length` ของ `GET /api/items` (`reviewer1`) ก่อนกด = หลังกด 5 วินาที (UI อาจตรวจฝั่งเบราว์เซอร์โดยไม่ส่งคำขอ จึงไม่ตรวจ (a)–(c) ในส่วน UI) · API: REJ-API(400, `G1_EMPTY`) |
| TC-G1-4 | P2 | E2E | G1 · เส้นล่าง | ปกติ 1 ไฟล์ `i2_s21000_t21000_b1.jpg` | ACC(1) · STD(`i2_s21000_t21000_b1.jpg`, `OK`) |
| TC-G2-1 | P1 | E2E | G2 · เท่ากับ 5 MB | `i2_s21000_t21000_5mb.jpg` ขนาด 5,242,880 ไบต์ | ACC(1) · STD(…, `OK`) |
| TC-G2-2 | P1 | E2E | G2 · เกิน 1 ไบต์ | `i2_s21000_t21000_5mb1.jpg` ขนาด 5,242,881 ไบต์ | REJ(400, `G2_SIZE`) |
| TC-G2-3 | P2 | E2E | G2 · ต่ำกว่าเส้น | `i2_s21000_t21000_5mbm1.png` ขนาด 5,242,879 ไบต์ | ACC(1) · STD(…, `OK`) |
| TC-G2-4 | P2 | E2E | G2 · PDF | `receipt_i2_s21000_t21000.pdf` (100 ไบต์) | REJ(400, `G2_TYPE`) |
| TC-G2-5 | P3 | API | G2 · ชนิดอื่น | ชุดที่ 1: `i2_s21000_t21000.gif` · ชุดที่ 2: `i2_s21000_t21000` (ไม่มีนามสกุล) | ทั้ง 2 ชุด REJ-API(400, `G2_TYPE`) |
| TC-G2-6 | P2 | E2E | G2 · 0 ไบต์ | `i2_s21000_t21000_empty.jpg` | REJ(400, `G2_EMPTY`) |
| TC-G2-7 | P1 | E2E | G2 · ผิดใบเดียวทั้งชุด | `i2_s21000_t21000_m1.jpg` · `i2_s21000_t21000_m2.png` · `receipt_m3.pdf` | REJ(400, `G2_TYPE`) · ไม่มี ROW ที่ `data-item` มี `_m1` หรือ `_m2` |
| TC-G2-8 | P3 | API | G2 · นามสกุลตัวใหญ่ | `…_up.JPEG` · `…_up.PNG` · `…_up.JPG` (ชื่อขึ้นต้น `i2_s21000_t21000`) | ACC(3) · ทั้ง 3 แถว `data-status="OK"` |
| TC-G3-1 | P2 | E2E | G3 · ต่ำกว่าเส้น | ด่วน 4 ไฟล์ `…_u4_1.jpg` … `_u4_4.jpg` | ACC(4) · ทุกแถว `data-urgent="true"` และ `data-status="OK"` |
| TC-G3-2 | P1 | E2E | G3 · เท่ากับเส้น | ด่วน 5 ไฟล์ `…_u5_1.jpg` … `_u5_5.jpg` | ACC(5) · ทุกแถว `data-urgent="true"` และ `data-status="OK"` |
| TC-G3-3 | P1 | E2E | G3 · สูงกว่าเส้น | ด่วน 6 ไฟล์ `…_u6_1.jpg` … `_u6_6.jpg` | REJ(400, `G3_URGENT_LIMIT`) · ไม่มี ROW ที่ `data-item` มี `_u6_` |
| TC-G3-4 | P2 | E2E | G3 · ปกติ 6 ใบ | ปกติ 6 ไฟล์ `…_n6_1.jpg` … `_n6_6.jpg` | ACC(6) · ทุกแถว `data-urgent="false"` |
| TC-VAL-1 | P3 | API | ลำดับการตรวจ (CONTRACT D6: G1 → G3 → G2) | ชุดที่ 1: ปกติ 31 ไฟล์ที่ไฟล์ที่ 31 เป็น `x_v1.pdf` · ชุดที่ 2: ด่วน 6 ไฟล์ที่ไฟล์ที่ 6 เป็น `x_v2.pdf` | ชุดที่ 1 REJ-API(400, `G1_TOO_MANY`) · ชุดที่ 2 REJ-API(400, `G3_URGENT_LIMIT`) |

### 4.4 G4 · ลำดับ 4 : 1 (RU-G4-k · ตรวจจาก `data-seq` ด้วย `reviewer1`)

ชื่อไฟล์ย่อ: `nXX` = `i2_s21000_t21000_nXX.jpg` (ชุดปกติ) · `uXX` = `i2_s21000_t21000_uXX.jpg` (ชุดด่วน) · ส่งตามลำดับในตาราง ขณะ PAUSE แล้ว RESUME

| รหัส | P | ระดับ | ชุดที่ส่ง (ตามลำดับ) | เกณฑ์ผ่าน |
|---|---|---|---|---|
| TC-G4-1 | P1 | E2E | ปกติ `n01`–`n10` · ด่วน `u01`–`u05` · ด่วน `u06`–`u10` (V9) | SEQ = `u01 u02 u03 u04 n01 u05 u06 u07 u08 n02 u09 u10 n03 n04 n05 n06 n07 n08 n09 n10` ตรงทุกตำแหน่ง · `data-seq` = 1..20 |
| TC-G4-2 | P2 | E2E | ปกติ `n01` `n02` · ด่วน `u01`–`u04` | SEQ = `u01 u02 u03 u04 n01 n02` · `data-seq` = 1..6 |
| TC-G4-3 | P2 | E2E | ปกติ `n01` `n02` · ด่วน `u01`–`u05` | SEQ = `u01 u02 u03 u04 n01 u05 n02` · `data-seq` = 1..7 |
| TC-G4-4 | P2 | E2E | ด่วน `u01`–`u05` · ด่วน `u06`–`u10` (ไม่มีปกติ) | SEQ = `u01 u02 … u10` · `data-seq` = 1..10 |
| TC-G4-5 | P2 | E2E | ปกติ `n01`–`n03` (ไม่มีด่วน) | SEQ = `n01 n02 n03` · ROW(`…_n01.jpg`) `data-seq="1"` |

### 4.5 G5 · ลองซ้ำ 3 ครั้ง (RU-G5)

| รหัส | P | ระดับ | ไฟล์ (mock ตอบครั้งที่ 1 · 2 · 3) | เกณฑ์ผ่าน |
|---|---|---|---|---|
| TC-G5-1 | P1 | E2E | `i2_s21000_t21000_fail2.jpg` (500 · 500 · 200) | ROW `data-status="OK"` · `data-attempts="3"` · `data-original-status="OK"` |
| TC-G5-2 | P1 | E2E | `poison_i2_s21000_t21000.jpg` (500 · 500 · 500) | ROW `data-status="ERROR"` · `data-attempts="3"` · หลัง FINAL รออีก 5 วินาทีแล้ว `data-attempts` ยังเป็น `"3"` (ไม่มีครั้งที่ 4) |
| TC-G5-3 | P2 | E2E | `i2_s500000_t500000_fail2.jpg` (500 · 500 · 200) | ROW `data-status="WARN"` · `data-attempts="3"` |
| TC-G5-4 | P1 | E2E | ชุด B: `i2_s21000_t21000_g54_fail2.jpg` · `poison_g54_i2_s21000_t21000.jpg` · `i2_s21000_t21000_ok1.jpg` · `i1_s21000_t21000_ok2.jpg` | สถานะตามลำดับ `OK` · `ERROR` · `OK` · `OK` · `data-attempts` ตามลำดับ `3` · `3` · `1` · `1` |
| TC-G5-5 | P3 | API | `mockbadjson_i2_s21000_t21000.jpg` (200 ข้อความไม่ใช่ JSON × 3 · D23) | `GET /api/items/<id>`: `item.status` = `"ERROR"` · `item.attempts` = 3 · `item.error` = `"bad_json"` · `item.answer` = `null` |
| TC-G5-6 | P3 | API | `mocktrunc_i2_s21000_t21000.jpg` (200 ถูกตัด `finish_reason=length` × 3 · D23) | `item.status` = `"ERROR"` · `item.attempts` = 3 · `item.error` = `"truncated"` · `item.answer` = `null` |
| TC-G5-7 | P2 | E2E | ส่ง `poison_i2_s21000_t21000.jpg` ใหม่เป็นชุดใหม่ (US-32) | ACC(1) · มี `result-row` ที่ `data-item="poison_i2_s21000_t21000.jpg"` 2 แถว · ทั้ง 2 แถว `data-status="ERROR"` `data-attempts="3"` · ใน `GET /api/items` 2 รายการนี้มี `id` ต่างกัน |
| TC-G5-8 | P2 | UNIT | `g5AfterAttempt` vector: (1, false) · (2, false) · (3, false) · (3, true) · `callModel({url:"http://x/v1/chat/completions", key:"k", model:"trained", prompt:{system:"s",user:"u"}, item:{item_label:"a.png", mime:"image/png"}, data:<69 ไบต์>, attempt:1, fetchImpl:<fetch ที่ไม่ resolve จน signal abort แล้ว reject ด้วย AbortError>, timeout:50})` · ค่าคงที่ใน `rules.mjs` และ `.env.example` | `"RETRY"` · `"RETRY"` · `"ERROR"` · `"SUCCESS"` · `callModel` คืนผลไม่สำเร็จที่ `error` = `"timeout"` ภายใน 1,000 ms · `LIMITS.ATTEMPT_TIMEOUT_MS` = 60000 · `LIMITS.MAX_ATTEMPTS` = 3 · บรรทัด `AI_TIMEOUT_MS=` ใน `hw/app/.env.example` มีค่า `60000` |

### 4.6 G6 · เพดาน 429 (RU-G6 · ไฟล์ `i2_s21000_t21000_cap<NNN>.jpg` · `staff1` · P ดูจาก `telemetry-pending` ด้วย `admin1`)

| รหัส | P | ระดับ | P ก่อนส่ง | ชุดที่ส่ง | เกณฑ์ผ่าน |
|---|---|---|---|---|---|
| TC-G6-1 | P2 | E2E | 0 | ปกติ 30 × 6 ชุด (`cap001`–`cap180`) | ทั้ง 6 ชุด ACC(30) · `telemetry-pending` ข้อความ = `"180"` |
| TC-G6-2 | P1 | E2E | 180 | ปกติ 19 (`cap181`–`cap199`) · P + n = 199 | ACC(19) · `telemetry-pending` = `"199"` |
| TC-G6-3 | P1 | E2E | 199 | ปกติ 1 (`cap200`) · P + n = 200 | ACC(1) · `telemetry-pending` = `"200"` |
| TC-G6-4 | P1 | E2E + API | 200 | ปกติ 1 (`cap201`) · P + n = 201 | REJ(429, `G6_CAPACITY`) · header `Retry-After` = `60` · JSON `retry_after` = 60 · ข้อความ `submit-error` มีเลข `60` · ไม่มี ROW `…_cap201.jpg` |
| TC-G6-5 | P1 | E2E | 200 | ด่วน 5 (`capu1`–`capu5`) | ACC(5) · `telemetry-pending` ยังเป็น `"200"` |
| TC-G6-6 | P2 | API | 200 | ปกติ 8 · P + n = 208 | REJ-API(429, `G6_CAPACITY`) · `Retry-After` = `60` |
| TC-G6-7 | P2 | API | 200 | ปกติ 9 · P + n = 209 | REJ-API(429, `G6_CAPACITY`) · `Retry-After` = `120` |
| TC-G6-8 | P3 | API | 200 | ปกติ 30 · P + n = 230 | REJ-API(429, `G6_CAPACITY`) · `Retry-After` = `240` |
| TC-G6-9 | P2 | E2E | 200 → RESUME แล้วรอจน `telemetry-pending` ≤ 199 → PAUSE | ปกติ 1 (`cap202`) | ACC(1) |
| TC-G6-10 | P2 | UNIT | — | `g6Check(p, n, urgent)`: (198, 1, false) · (190, 10, false) · (199, 1, false) · (200, 1, false) · (200, 8, false) · (200, 9, false) · (200, 5, true) | `ok` ตามลำดับ: true · true · true · false · false · false · true · `retry_after` ของ 3 ข้อที่ false: 60 · 60 · 120 |

### 4.7 G8 · การแก้ผล (RU-G8 · แถว `…_ovr.jpg` = ROW(`i2_s21000_t21000_ovr.jpg`))

ขั้นตอนแก้ผลใน UI: `reviewer1` → `/results` → `override-open` ในแถว → เลือก `override-status` → พิมพ์ `override-reason` → `override-submit` · ทุกข้อดักคำตอบ `POST /api/items/<id>/override`

| รหัส | P | ระดับ | ผู้แก้ · การกระทำ | เกณฑ์ผ่าน |
|---|---|---|---|---|
| TC-G8-1 | P1 | E2E | `reviewer1` · `…_ovr` เป็น `WARN` · เหตุผล `abcdefghi` (9) | HTTP 400 · JSON `error` = `"G8_REASON_SHORT"` · `override-error` มองเห็นได้ ข้อความตรง `[฀-๿]` · ROW ยัง `data-status="OK"` |
| TC-G8-2 | P1 | E2E | `reviewer1` · `WARN` · `abcdefghij` (10) | HTTP 200 · ROW `data-status="WARN"` · `data-original-status="OK"` |
| TC-G8-3 | P1 | E2E | `reviewer1` · `OK` · `abcdefghijk` (11) | HTTP 200 · ROW `data-status="OK"` · `data-original-status="OK"` |
| TC-G8-4 | P2 | E2E | `reviewer1` · `ALERT` · `ยอดผิดค่ะ` (9 code point) | HTTP 400 `G8_REASON_SHORT` · ROW ยัง `data-status="OK"` |
| TC-G8-5 | P2 | E2E | `reviewer1` · `ALERT` · `ยอดผิดครับ` (10 code point) | HTTP 200 · ROW `data-status="ALERT"` · `data-original-status="OK"` |
| TC-G8-6 | P3 | API | `reviewer1` · `OK` · `"  abcdefghi  "` (หลังตัดช่องว่างหัวท้ายเหลือ 9) | HTTP 400 `G8_REASON_SHORT` · `item.status` ยัง `"ALERT"` |
| TC-G8-7 | P3 | API | `reviewer1` · `OK` · `ok` (2) และ `แก้แล้ว` (7) | ทั้ง 2 คำขอ HTTP 400 `G8_REASON_SHORT` |
| TC-G8-8 | P1 | E2E + API | `staff1` · หน้า `/results` และ `POST /api/items/<id ของ …_ovr>/override` `{"status":"WARN","reason":"abcdefghij"}` | จำนวน `[data-testid="override-open"]` ในหน้า = 0 · API HTTP 403 JSON `error` = `"FORBIDDEN"` · `item.status` ยัง `"ALERT"` |
| TC-G8-9 | P2 | API | `admin1` · API เหมือน TC-G8-8 | HTTP 403 · `item.status` ยัง `"ALERT"` |
| TC-G8-10 | P2 | E2E | `reviewer1` · แถว `poison_i2_s21000_t21000_ovr.jpg` (`ERROR`) เป็น `INVALID` · `abcdefghij` | HTTP 200 · ROW `data-status="INVALID"` · `data-original-status="ERROR"` |
| TC-G8-11 | P2 | E2E + API | PAUSE → `staff1` ส่ง `i2_s21000_t21000_q.jpg` → `reviewer1` | ปุ่ม `override-open` ของแถว `…_q.jpg` มี attribute `disabled` · API override ของแถวนั้น HTTP 400 `NOT_FINAL` · จากนั้น RESUME |
| TC-G8-12 | P2 | API | `reviewer1` · `GET /api/items/<id ของ …_ovr>` | `overrides` ยาว 3 ตามลำดับเวลา: (`OK`→`WARN`, `abcdefghij`) · (`WARN`→`OK`, `abcdefghijk`) · (`OK`→`ALERT`, `ยอดผิดครับ`) · ทุกตัว `by` = `"reviewer1"` และ `at` ตรง `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$` · `item.original_status` = `"OK"` · `raw.text` มีสตริง `"total"` |

### 4.8 G9 · G10 · G11 · รายงานรายวัน (`reviewer1` · หน้า `/report` · D = วันนี้ Asia/Bangkok)

ไฟล์ตามสถานะ: `OK` = `i2_s21000_t21000_okNNN.jpg` · `WARN` = `i2_s500000_t500000_wNNN.jpg` · `ALERT` = `i0_s0_t21000_aNNN.jpg` · `INVALID` = `i2_s21000_t0_vNNN.jpg` · `ERROR` = `poison_i2_s21000_t21000_eNNN.jpg` · NNN นับจาก `001` แยกตามสถานะ · ใน RU-REP-A ไฟล์ของ `U1` ใช้ NNN `001`… และของ `U2` ใช้ NNN `101`… (ชื่อไม่ซ้ำข้ามหน่วย) · RR(u) = `[data-testid="report-row"][data-unit="u"]` · D คำนวณโดยผู้รัน = `new Date(Date.now()+7*3600e3).toISOString().slice(0,10)`

| รหัส | P | ระดับ | RU · ข้อมูล | เกณฑ์ผ่าน |
|---|---|---|---|---|
| TC-G10-1 | P1 | E2E | RU-REP-B · U1 OK 107 · WARN 27 (x10 = 799) | RR(U1) `data-ok-rate="79.9"` · `data-alert="red"` · `data-total="134"` |
| TC-G10-2 | P1 | E2E | RU-REP-A · U2 OK 8 · WARN 2 (+ INVALID 3 · ERROR 1) | RR(U2) `data-ok-rate="80.0"` · `data-alert="none"` |
| TC-G10-3 | P1 | E2E | RU-REP-C · U1 OK 109 · WARN 27 (x10 = 801) | RR(U1) `data-ok-rate="80.1"` · `data-alert="none"` · `data-total="136"` |
| TC-G9-1 | P1 | E2E | RU-REP-A · U2 | RR(U2) `data-total="14"` · `data-n-ok="8"` · `data-n-warn="2"` · `data-n-alert="0"` · `data-n-invalid="3"` · `data-n-error="1"` · `data-ok-rate="80.0"` · RR(U1) `data-total="5"` `data-ok-rate="80.0"` |
| TC-G9-2 | P2 | E2E | RU-REP-D · U1 OK 3 · ALERT 1 | RR(U1) `data-ok-rate="75.0"` · `data-alert="red"` · `data-n-alert="1"` |
| TC-G9-3 | P2 | E2E | RU-REP-E · U1 INVALID 2 · U2 ไม่มีรายการ | RR(U1) `data-ok-rate="NA"` · `data-alert="none"` · `data-n-invalid="2"` · RR(U2) `data-ok-rate="NA"` · `data-alert="none"` · `data-total="0"` · จำนวน `report-row` = 2 |
| TC-G9-4 | P1 | E2E | RU-REP-A · แก้ U1 `i2_s21000_t21000_ok001.jpg` จาก `OK` เป็น `WARN` (เหตุผล `abcdefghij`) แล้วโหลดหน้าใหม่ | ก่อนแก้ RR(U1) `data-ok-rate="80.0"` `data-alert="none"` · หลังแก้ `data-ok-rate="60.0"` · `data-alert="red"` · `data-n-ok="3"` · `data-n-warn="2"` |
| TC-G9-5 | P2 | E2E | RU-REP-A · แก้ U2 `i2_s21000_t0_v101.jpg` จาก `INVALID` เป็น `OK` (เหตุผล `abcdefghij`) | RR(U2) `data-ok-rate="81.8"` · `data-n-ok="9"` · `data-n-invalid="2"` · `data-total="14"` |
| TC-G9-6 | P2 | UNIT | `g9OkRate(ok, warn, alert)`: (2,1,0) · (1,15,0) · (9,1,0) · (1,0,0) · (0,0,0) · (107,27,0) · (109,27,0) | `.text` ตามลำดับ `66.7` · `6.3` · `90.0` · `100.0` · `NA` · `79.9` · `80.1` · และ `g10Alert(x10)`: 799 → `red` · 800 → `none` · 801 → `none` · null → `none` |
| TC-G9-7 | P2 | E2E + UNIT | `bangkokDate("2026-12-20T16:59:59.999Z")` · `bangkokDate("2026-12-20T17:00:00.000Z")` · เปิด `/report` | `"2026-12-20"` · `"2026-12-21"` · ค่า `report-date` (`input.value`) = D |
| TC-G9-8 | P2 | E2E | RU-REP-A · เปลี่ยน `report-date` เป็น D − 1 วัน | 2 แถว · ทั้ง RR(U1) และ RR(U2) `data-total="0"` · `data-ok-rate="NA"` · `data-alert="none"` |
| TC-G11-1 | P1 | E2E | RU-REP-A · กด `report-export-csv` (ก่อนแก้ผล) | ไฟล์ที่ดาวน์โหลดมีชื่อ `report-<D>.csv` · บรรทัดที่ 1 = `date,unit,total,ok,warn,alert,invalid,error,ok_rate` ตรงทุกตัวอักษร |
| TC-G11-2 | P1 | E2E | RU-REP-A · ไฟล์ของ TC-G11-1 | บรรทัดที่ 2 = `<D>,U1,5,4,1,0,0,0,80.0` · บรรทัดที่ 3 = `<D>,U2,14,8,2,0,3,1,80.0` · ทุกช่องเท่ากับ `data-total` `data-n-ok` `data-n-warn` `data-n-alert` `data-n-invalid` `data-n-error` `data-ok-rate` ของ RR ที่หน่วยเดียวกัน · ไม่มีบรรทัดที่ 4 ที่ไม่ว่าง |
| TC-G11-3 | P2 | API | RU-REP-A · หลัง TC-G9-4 · `GET /api/report.csv?date=<D>` | บรรทัด U1 = `<D>,U1,5,3,2,0,0,0,60.0` |
| TC-G11-4 | P2 | API | RU-REP-A · `GET /api/report.csv?date=<D−1>` | บรรทัดที่ 2 = `<D−1>,U1,0,0,0,0,0,0,NA` · บรรทัดที่ 3 = `<D−1>,U2,0,0,0,0,0,0,NA` |

### 4.9 G12 · สิทธิ์และการเข้าสู่ระบบ (RU-G12)

"302 → /login" = คำขอหน้าโดยไม่ตามการ redirect (`maxRedirects: 0`) ได้ HTTP 302 และ header `Location` ลงท้ายด้วย `/login` · "403 หน้า" = HTTP 403 และหน้ามี `[data-testid="forbidden-message"]`

| รหัส | P | ระดับ | ผู้ใช้ · การกระทำ | เกณฑ์ผ่าน |
|---|---|---|---|---|
| TC-G12-1 | P1 | E2E + API | `staff2` · `/results` · `GET /api/items` | มี ROW `…_u2only.jpg` · จำนวนแถวที่ `data-unit="U1"` = 0 · JSON `items` ไม่มีตัวใดที่ `unit` = `"U1"` และไม่มี `item` = `"i2_s21000_t21000_u1only.jpg"` |
| TC-G12-2 | P2 | E2E | `staff1` · `/results` | ทุกแถว `data-unit="U1"` · มี `…_u1only.jpg` · ไม่มี `…_u2only.jpg` |
| TC-G12-3 | P2 | E2E | `reviewer1` · `/results` | มีทั้ง `…_u1only.jpg` (`data-unit="U1"`) และ `…_u2only.jpg` (`data-unit="U2"`) |
| TC-G12-4 | P1 | E2E + API | `admin1` · เปิด `/submit` · `POST /api/batches` (1 ไฟล์) | หน้า: 403 หน้า · API: HTTP 403 · จำนวนรายการ (ดูด้วย `reviewer1`) ไม่เพิ่ม |
| TC-G12-5 | P1 | E2E + API | `admin1` · `POST /api/items/<id>/override` · เปิด `/results` · `/report` · `GET /api/items` | ทั้ง 4 ได้ 403 (หน้า = 403 หน้า · API = JSON `error` = `"FORBIDDEN"`) |
| TC-G12-6 | P2 | E2E | `admin1` · เปิด `/telemetry` | HTTP 200 · มี `telemetry-pending` 1 ตัว · `upstream-row` ≥ 2 แถว |
| TC-G12-7 | P1 | E2E | `staff1` · เปิด `/telemetry` · `/report` | ทั้ง 2 หน้าเป็น 403 หน้า |
| TC-G12-8 | P2 | E2E | `reviewer1` · เปิด `/submit` · `/telemetry` · `POST /api/batches` | 2 หน้าเป็น 403 หน้า · API HTTP 403 |
| TC-G12-9 | P2 | API | ไม่มี cookie · `/results` `/report` `/telemetry` `/submit` · `GET /api/items` `GET /api/report` `GET /api/telemetry` | 4 หน้าได้ 302 → /login · 3 API ได้ HTTP 401 JSON `error` = `"UNAUTHENTICATED"` |
| TC-G12-10 | P1 | E2E | ทุกบัญชีล็อกอินผ่าน `/login` ด้วย `Hw-test-pass` · แล้วใน browser context ใหม่ (ไม่มี cookie) `staff1` ด้วย `wrong-pass` (V1) | 4 บัญชีไปหน้า `/submit` · `/submit` · `/results` · `/telemetry` ตามลำดับ (`staff1` `staff2` `reviewer1` `admin1`) · รหัสผิด: `login-error` มองเห็นได้ · URL ยังเป็น `/login` · `GET /api/me` ได้ 401 |

### 4.10 ระบบ · หน้าผล · Outbox · API ทดสอบ · NGINX · ความปลอดภัย

| รหัส | P | ระดับ | ขั้นตอนและข้อมูล | เกณฑ์ผ่าน |
|---|---|---|---|---|
| TC-SYS-1 | P1 | SYS | บล็อก **SYS1-TIME** ในหัวข้อ 4.11 (B14 คัดไปไว้ที่ `hw/test/e2e/sys1-time.sh` ตรงตัว): `bash hw/test/e2e/sys1-time.sh <URL ของ repo> \| tee /tmp/sys1.txt` · ก่อนรันต้องไม่มี `/tmp/rr-clean` และ `/tmp/rr-clean.project` · สคริปต์สุ่มชื่อโปรเจกต์ `P` = `rr-sys1-<hex 8 หลัก>` · clone ใหม่ไปที่ `/tmp/rr-clean` · `cp .env.example .env` · ตรวจ `docker compose -p P config` ว่าชื่อโปรเจกต์ = `P` และทุก volume/network ขึ้นต้นด้วย `P_` ไม่ external ไม่มี `container_name` ไม่มี `image:` คงที่บน service ที่ build · ตรวจว่าพอร์ต 3430 ยังไม่มีใครตอบ (`code=000`) · ตรวจว่า `P` ยังไม่มีใครใช้ (label + ชื่อขึ้นต้น `P-`/`P_` ของ container/volume/network/image) ถ้ามีให้หยุดโดยไม่ลบอะไร · เขียน `P` ลง `/tmp/rr-clean.project` · **จับเวลา `T0` ก่อนสั่ง `docker compose -p P up -d --build`** (เวลาสร้าง image + เริ่ม container + บูตแอปนับรวมทั้งหมด) · poll `GET http://127.0.0.1:3430/api/health` ทุก 2 วินาทีจนได้ 200 หรือเกิน 600 วินาทีนับจาก `T0` · สคริปต์ไม่ลบ container/volume/network/image ใดเลย | exit code `0` · บรรทัดสุดท้าย = `SYS1 PASS` · บรรทัดก่อนหน้าตรง regex `^SYS1 project=(rr-sys1-[0-9a-f]{8}) up_rc=0 up_s=[0-9]+ total_s=([0-9]+) code=200 json_ok=1 dirty=0 foreign_lost=0$` · กลุ่มที่ 1 (ชื่อโปรเจกต์) = เนื้อหาบรรทัดเดียวของ `/tmp/rr-clean.project` (`[ "$(cat /tmp/rr-clean.project)" = <กลุ่ม 1> ]`) · ค่า `total_s` (= `T1 − T0` · `T1` = เวลาที่ได้ 200 ครั้งแรก) ≤ `600` · `json_ok=1` = body deep-equal `{"status":"ok"}` · `dirty=0` = `git -C /tmp/rr-clean status --porcelain` ว่าง (ไม่แก้ไฟล์ใด) · `foreign_lost=0` = ทุก container/volume/network/image ที่มีอยู่ก่อน `up` ยังมีอยู่ตอนจบ · บรรทัด `SYS1 FAIL …` ใด ๆ = ไม่ผ่าน (รวม `SYS1 FAIL project name in use …` ซึ่งให้รันใหม่ได้ทันทีเพราะได้ชื่อสุ่มใหม่) · (WEB-SPEC §1 นับจาก `up` จบ ซึ่งผ่อนกว่า: `T1 − T0` ≤ 600 ทำให้ `T1 − TU` ≤ 600 เสมอ จึงผ่านได้ทั้งสองแบบ · แก้ตามผลตรวจไขว้รอบ 7 ข้อ 2) |
| TC-SYS-2 | P2 | SYS | `docker compose config --services \| sort` · `docker compose ps --format '{{.Service}} {{.State}}'` | ผลบรรทัดต่อบรรทัด = `db` `mock-ai-0` `mock-ai-1` `nginx` `web` (5 บรรทัดพอดี) · ทั้ง 5 service สถานะ `running` |
| TC-SYS-3 | P2 | SYS | `grep -E '^[A-Z_]+=' hw/app/.env.example` | มีบรรทัดตรงตัวอักษร `AI_MODE=mock` · `ENABLE_TEST_API=1` · `TEST_KEY=hw-test-key` · `BUG_MODE=0` · `MOCK_DELAY_MS=200` · และบรรทัด `STUDENT_TAG=` ตรง `^STUDENT_TAG=hw-12b-[a-z0-9]{6}$` |
| TC-BLD-1 | P1 | E2E | เปิด `/login` · หน้า 403 (`staff1` เปิด `/report`) · `/submit` (`staff1`) · `/results` · `/report` (`reviewer1`) · `/telemetry` (`admin1`) | ทุกหน้ามี `[data-testid="build-stamp"]` 1 ตัว ข้อความตรง `^hw-12b-[a-z0-9]{6} · mock · [0-9a-f]{7} · \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$` · ส่วน commit = `git rev-parse --short=7 HEAD` ของ clone ที่รัน · เวลา UTC ห่างจากนาฬิกาเครื่องที่รัน ≤ 5 วินาที · อ่านซ้ำหลัง 2 วินาทีแล้วเวลาเปลี่ยน |
| TC-RES-1 | P2 | E2E | `staff1` ส่งปกติ 10 ชุด × 30 + 1 ชุด × 10 = 310 ไฟล์ `i2_s21000_t21000_r<NNN>.jpg` (NNN = 001…310 ตามลำดับส่ง) · **WAIT ทีละชุดก่อนส่งชุดถัดไป** (กัน G6) → `reviewer1` เปิด `/results` | จำนวน `result-row` = 310 ในหน้าเดียว · ไม่มีปุ่มหรือลิงก์ที่มีข้อความ `ถัดไป` หรือ `next` (ไม่สนตัวพิมพ์) · ลำดับ `data-item` ใน DOM จากบนลงล่าง = `…_r310.jpg`, `…_r309.jpg`, …, `…_r001.jpg` ตรงทุกตำแหน่ง (ใหม่อยู่บน) |
| TC-RES-2 | P2 | E2E | PAUSE → `staff1` ส่ง `i2_s21000_t21000_attr.jpg` → อ่าน ROW → RESUME → WAIT → อ่าน ROW อีกครั้ง | ก่อน RESUME: `data-status="QUEUED"` · `data-original-status=""` · `data-seq=""` · `data-attempts="0"` · `data-upstream=""` · `data-request-id=""` · หลัง WAIT: STD(`i2_s21000_t21000_attr.jpg`, `OK`) และ RID-IN-LOG(`data-request-id`) |
| TC-RES-3 | P3 | E2E | `staff1` เปิด `/results` ค้างไว้ · ส่ง `i2_s21000_t21000_live.jpg` ด้วย `request` context ของ cookie เดียวกัน (ไม่ reload หน้า) | ROW `…_live.jpg` ปรากฏในหน้าเดิมภายใน 3 วินาที และเปลี่ยนเป็น `data-status="OK"` ภายใน 60 วินาที โดยไม่มีการเรียก `page.reload()` หรือ `page.goto()` |
| TC-OUT-1 | P2 | SYS + E2E | RU-OUT: PAUSE · ส่งปกติ 5 ไฟล์ `i2_s21000_t21000_dur1.jpg` … `_dur5.jpg` → `docker compose restart web` → poll health จน 200 (≤ 120 วินาที) → RESUME → WAIT | หลังรีสตาร์ตก่อน RESUME: มี ROW ครบ 5 แถว ทุกแถว `data-status="QUEUED"` · หลัง WAIT: ทั้ง 5 แถว `data-status="OK"` · `data-attempts="1"` · `data-seq` = 1..5 |
| TC-TAPI-1 | P2 | API | `POST /api/test/reset` แบบ (a) ไม่มี header (b) `X-Test-Key: wrong` (c) `X-Test-Key: hw-test-key` · แล้ว (d) `reviewer1` `GET /api/items` (e) ล็อกอิน `staff1` | (a) 403 `BAD_TEST_KEY` (b) 403 `BAD_TEST_KEY` (c) 200 `{"ok":true}` (d) `items` ยาว 0 (e) สำเร็จ (บัญชียังอยู่) |
| TC-TAPI-2 | P2 | API + E2E | PAUSE → ส่ง `i2_s21000_t21000_tp.jpg` → รอ 5 วินาที → RESUME | หลัง PAUSE ตอบ 200 `{"paused":true}` · หลังรอ 5 วินาที ROW ยัง `data-status="QUEUED"` `data-seq=""` · `admin1` เห็น `telemetry-pending` = `"1"` · หลัง RESUME ROW `data-status="OK"` ภายใน 10 วินาที |
| TC-TAPI-3 | P3 | SYS | `ENABLE_TEST_API=0 docker compose up -d web` → health 200 → `POST /api/test/reset` (`X-Test-Key: hw-test-key`) | HTTP 404 · JSON `error` = `"TEST_API_DISABLED"` |
| TC-REQ-1 | P2 | UNIT | ใน `node --test` เปิด HTTP server ปลอมที่ `127.0.0.1:<พอร์ตสุ่ม>` ซึ่งบันทึกคำขอแล้วตอบ SSE ที่ถูกต้อง (`data: {…}` + `data: [DONE]`) · เรียก `callModel({url:"http://127.0.0.1:<พอร์ต>/v1/chat/completions", key:"k-test", model:"trained", prompt:await loadPrompt("hw/results/train/prompt.md"), item:{item_label:"i2_s1_t1 ก.png", mime:"image/png"}, data:<ไบต์ PNG 69 ไบต์>, attempt:2})` จาก `hw/app/web/lib/dispatcher.mjs` | คำขอที่ server ปลอมบันทึก: method `POST` · path `/v1/chat/completions` · header `authorization` = `Bearer k-test` · `x-attempt` = `2` · `x-item-name` = `encodeURIComponent("i2_s1_t1 ก.png")` = `i2_s1_t1%20%E0%B8%81.png` (CONTRACT D4) · body JSON: `stream` === true · `temperature` === 0 · `max_tokens` === 512 · `logprobs` === true · `top_logprobs` === 1 · `stream_options.include_usage` === true · `model` === `"trained"` · มี `image_url.url` ขึ้นต้น `data:image/png;base64,` และ sha256 ของ base64 ที่ถอดแล้ว = sha256 ของไบต์ที่ส่ง · `callModel` คืน `ok` === true |
| TC-LB-1 | P1 | E2E + SYS | reset → `staff1` ส่งปกติ 30 ไฟล์ `i2_s21000_t21000_lb01.jpg` … `_lb30.jpg` → WAIT → `admin1` เปิด `/telemetry` (V15) | `upstream-row` ที่ `data-upstream="127.0.0.1:8001"` และ `"127.0.0.1:8002"` มี `data-count` เป็นจำนวนเต็ม > 0 ทั้งคู่ · ผลรวม `data-count` ของ 2 แถว ≥ 30 · ใน `hw/app/logs/nginx_access.log` ช่องที่ 3 (`$upstream_addr`) มีทั้ง `127.0.0.1:8001` และ `127.0.0.1:8002` · RID-IN-LOG ของทั้ง 30 แถวผ่าน |
| TC-NGX-1 | P2 | SYS | หลัง TC-LB-1 · รันบล็อก **NGX-RE** ในหัวข้อ 4.11 กับ `hw/app/logs/nginx_access.log` | บรรทัดที่ไม่ตรง NGX-RE = 0 · จำนวนบรรทัด ≥ 30 · (NGX-RE บังคับว่าช่อง upstream เป็น `-` หรือ `127.0.0.1:8001`/`8002` เท่านั้น และช่องสุดท้ายเป็นป้าย `hw-12b-xxxxxx`) |
| TC-AUTH-1 | P2 | SYS | `docker compose exec -T web node -e "fetch('http://nginx:8080/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}).then(r=>console.log(r.status))"` (ไม่มี Authorization) | stdout = `401` |
| TC-AUTH-2 | P2 | SYS | คำสั่งเดียวกันแต่ header `authorization: Bearer wrong-key` · และอีกครั้งด้วยค่า `AI_API_KEY` ของ `.env.example` (`mock-only-not-a-secret`) | ครั้งแรก stdout = `401` · ครั้งที่สอง stdout ไม่ใช่ `401` |
| TC-TEL-1 | P2 | E2E | PAUSE → `staff1` ส่งปกติ 5 (`…_t1n1.jpg` … `_t1n5.jpg`) และด่วน 3 (`…_t1u1.jpg` … `_t1u3.jpg`) → `admin1` เปิด `/telemetry` → RESUME | ข้อความ `telemetry-pending` ตรง `^[0-9]+$` และ = `"5"` (ด่วนไม่นับ) · `upstream-row` 2 แถว `data-upstream` = `127.0.0.1:8001` และ `127.0.0.1:8002` · `data-state` ∈ {`up` `down`} · เนื้อหาข้อความทั้งหน้าไม่มีสตริง `i2_s21000_t21000` (ผู้ดูแลระบบไม่เห็นใบเสร็จ) · จำนวน `result-row` ในหน้า = 0 |
| TC-FO-1 | P1 | SYS + E2E | RU-FO: `docker compose stop mock-ai-1` → รอ 10 วินาที → `staff1` ส่งปกติ 20 ไฟล์ `i2_s21000_t21000_fo01.jpg` … `_fo20.jpg` → WAIT (V16) | ครบ 20 แถว FINAL ภายใน 60 วินาที · ทุกแถว `data-status="OK"` (ไม่มี `ERROR`) |
| TC-TEL-2 | P3 | E2E | RU-FO ต่อจาก TC-FO-1 (`mock-ai-1` ยังหยุด) → `admin1` เปิด `/telemetry` · จากนั้น `docker compose start mock-ai-1` → รอ 35 วินาที → ส่งปกติ 10 ไฟล์ `…_fb01.jpg` … `_fb10.jpg` → WAIT | ขณะหยุด: แถว `127.0.0.1:8002` `data-state="down"` และแถว `127.0.0.1:8001` `data-state="up"` · หลังเปิดกลับและ WAIT: แถว `127.0.0.1:8002` `data-state="up"` ภายใน 60 วินาที |
| TC-SEC-1 | P1 | SYS | ทำตาม **ลำดับการรัน (0)–(7)** ในหัวข้อ 4.11 (ใต้บล็อก SEC-CHECK · B14 ไม่ push ในขั้นใด): (0) เจ้าของงานรันบล็อก **PREP-CLONE** ที่รากของ repo ทำงาน สร้าง scan clone `$SCAN` ใหม่ที่มีเฉพาะ `main` + branch ที่อยู่บน GitHub (ไม่ลบ branch · stash · ไม่ reset/prune อะไรใน repo ทำงาน) · `C` = ค่า `C=` ของบรรทัด `PREP PASS` · ขั้น (1)–(4) ทำใน `$SCAN` (1) B14 รัน `bash hw/test/e2e/sec-check.sh > /tmp/sec-check-1.txt` ที่ `C` (2) เจ้าของงานรันซ้ำที่ `C` ใน `$SCAN` ด้วย `SECRETS_FILE=<ไฟล์ความลับของแทร็ก B> RELEASE_ASSET=<adapter.tar.gz ไฟล์เดียวกับที่อัปโหลดใน Release hw-final>` → `/tmp/sec-check-2.txt` (3) B14 รันบล็อก **MEDIA-OPEN** และตรวจด้วยตาทุก blob ในบรรทัด `  media:` ตามตารางขอบเขตของขั้น (3) (ภาพนิ่งดูทั้งภาพ · GIF/MP4/WebM ดู 5 เฟรม · บรรทัด `  media-skip:` ไม่ได้ตรวจด้วยตา) (4) B14 เพิ่มผลตามแม่แบบ **REC-TEMPLATE** ลง `TEST-REPORT.md` แล้ว commit เป็น `R` (ลูกของ `C` · แก้ไฟล์นี้ไฟล์เดียว) และรัน **MEDIA-TABLE** และ **REC-DIFF** (พร้อม `SEC_OUT1` `SEC_OUT2`) ที่ `R` (5) หลังเจ้าของงาน push จาก `$SCAN`: ผู้ใดก็ได้รัน MEDIA-TABLE และ REC-DIFF ใน clone ใหม่ | (0) PREP-CLONE exit code `0` · บรรทัดสุดท้าย = `PREP PASS C=<C> refs=<n>` · branch และจำนวน stash ของ repo ทำงานหลังรันเท่ากับก่อนรัน (`git branch --format='%(refname)'` และ `git stash list \| wc -l` เทียบก่อน/หลัง) (1) exit code = `3` · มีบรรทัด `PRE-1 PASS` `PRE-2 PASS text` `PRE-2 PASS binary` `SEC-A-META PASS n=0` `SEC-A PASS n=0` `SEC-C PASS n=0` `SEC-D PASS n=0` `SEC-E PASS n=0` `SEC-E-LFS PASS n=0` `SEC-F PASS n=0` · มีบรรทัด `SEC-B-META SKIP (owner runs with SECRETS_FILE)` และ `PATHS withheld (shown only after SEC-META-CTRL, SEC-A-META and SEC-B-META PASS)` · ทุกบรรทัดที่ขึ้นต้นด้วย `  media:` หรือ `  media-skip:` ลงท้ายด้วย `[path withheld]` (`grep -cE '^  media(-skip)?: ' ` = `grep -cE '^  media(-skip)?: [0-9a-f]{40} [0-9a-f]{40} \[path withheld\]$'`) · ไม่มีบรรทัดที่มีคำว่า `FAIL` (2) exit code = `0` · บรรทัดสุดท้าย = `TC-SEC-1 PASS` · มีบรรทัด `SEC-A-META PASS n=0` `SEC-B-META PASS n=0` และ `PATHS shown` (ไม่มีชื่อ path · ข้อความ commit · ชื่อ ref · ชื่อสมาชิก tar ใดมีรูปแบบ token หรือค่าความลับ) · มีบรรทัด `SEC-B PASS n=0` · บรรทัด `  SEC-B pats=<p> entries=<e> empty=<m>` ที่ `m` = `0` · `p` = `e` ≥ 1 · `e` = จำนวนรายการความลับที่เจ้าของงานนับเองจาก `SECRETS_FILE` (ยืนยันว่าทุกรายการถูกอ่าน · ทุกรายการมีค่าและถูกค้นโดยไม่มีเกณฑ์ความยาว · ค่าว่างใด ๆ = `SEC-B FAIL empty=<m>`) · `SEC-G PASS n=0` (พิมพ์เฉพาะเมื่อทุกคำสั่งของ SEC-G ได้ exit code ที่ถูกต้องและตัวควบคุม `SEC-G-CTRL` ผ่าน) · ไม่มีบรรทัดที่มีคำว่า `FAIL` · ในบรรทัด `PRE-1` ของ (1) และ (2): `head=` = `C` ของ (0) ทั้งคู่ และ `set=` เท่ากัน · บรรทัด `MEDIA review=<N> skip=<S> blobs=<B>`: `N` ≥ 1 และ `N` + `S` = `B` (3) MEDIA-OPEN พิมพ์ `OPENED <x> of <y>` ที่ `x` = `y` = `N` และไม่พิมพ์บรรทัด `MISMATCH` หรือ `FRAME-ERROR` (4) ที่ `R`: `git rev-parse HEAD^` = `C` · MEDIA-TABLE exit code `0` และบรรทัดสุดท้าย = `MEDIA-TABLE PASS rows=<N>` (`N` ของ (2)) · REC-DIFF exit code `0` · มีบรรทัด `REC-DIFF verbatim PASS` · บรรทัดสุดท้าย = `REC-DIFF PASS` (5) clone ใหม่หลัง push: MEDIA-TABLE และ REC-DIFF exit code `0` ทั้งคู่ (REC-DIFF พิมพ์ `verbatim SKIP` ได้) · B14 ตัดสิน "ผ่าน" เมื่อ (1)–(4) จริงทั้งหมด (ผลของ (4) ไม่อยู่ใน `R` เพราะ commit บันทึกผลการตรวจตัวเองไม่ได้ · B14 รายงานในข้อความส่งงาน และรันซ้ำได้ทุกเมื่อ) · (5) เป็นเงื่อนไขของ EX-5 · **ขอบเขตที่อ้าง**: ไบต์ดิบทุก blob ในทุก commit ของชุด `set=` + Release asset + บรรทัดที่ `R` เพิ่ม · พิกเซล = เฉพาะ blob ในบรรทัด `media:` (เฟรม timelapse ใน `media-skip:` และเฟรมวิดีโอนอก 5 เฟรมไม่ได้ตรวจ · หัวข้อ 10) |
| TC-SEC-2 | P2 | API | `POST /api/login` ด้วย `staff1` / `Hw-test-pass` | HTTP 200 · header `Set-Cookie` มี `rc_session=` และมี `HttpOnly` และ `SameSite=Lax` (เทียบไม่สนตัวพิมพ์) · JSON `user.role` = `"staff"` `user.unit` = `"U1"` |
| TC-SEC-3 | P2 | API | นำ cookie `rc_session` ของ `staff1` มาแก้ส่วน payload (ก่อน `.`) เป็น base64url ของ JSON เดิมที่ `role` = `"reviewer"` โดยคงลายเซ็นเดิม → `GET /api/me` · `GET /report` (`maxRedirects: 0`) | `/api/me` HTTP 401 · `/report` HTTP 302 และ `Location` ลงท้าย `/login` |

### 4.11 คำสั่งและ regex ที่ใช้ตรวจ (คัดลอกไปใช้ตรงตัว · อยู่ในบล็อกโค้ดจึงไม่มี `\|` ของ Markdown)

ทุกคำสั่งรันที่รากของ repo ด้วย `bash` · "ผ่าน" = ผลลัพธ์ตามที่ระบุในคอมเมนต์ `# PASS:` ของแต่ละบล็อก · B14 คัดบล็อกเหล่านี้ไปไว้ที่ `hw/test/e2e/checks.sh` ได้ตรงตัว

**SYS1-TIME** (TC-SYS-1 · แก้ตามผลตรวจไขว้รอบ 7 ข้อ 2 รอบ 10 ข้อ 1 และรอบ 11 ข้อ 1 · เวลาเริ่มนับก่อนสั่ง `up` · ต้องมี `git` `docker compose` `curl` `python3` · ชื่อโปรเจกต์ Compose ใหม่ทุกครั้งที่รัน `P` = `rr-sys1-<เลขฐานสิบหก 8 หลักสุ่ม>` บันทึกไว้ที่ `/tmp/rr-clean.project` · ก่อนสร้างสิ่งใด ตรวจว่า `P` ยังไม่มีใครใช้ (ไม่มี container/volume/network/image ที่มี label `com.docker.compose.project=P` และไม่มีชื่อที่ขึ้นต้นด้วย `P-` หรือ `P_`) ถ้ามีให้หยุดทันทีโดยไม่ลบอะไร · ตรวจว่าทุก volume/network ที่ compose จะสร้างขึ้นต้นด้วย `P_` และไม่ external · ไม่มี `container_name` และไม่มี `image:` คงที่บน service ที่ build · **สคริปต์นี้ไม่ลบอะไรเลย** (ไม่มี `down` `rm` `prune`) · ทุก container/volume/network/image ที่มีอยู่ตอนเริ่มต้องยังอยู่ตอนจบ)

```bash
#!/usr/bin/env bash
# SYS1-TIME · TC-SYS-1 · usage: bash sys1-time.sh <repo URL or path> · the clone goes to a new directory /tmp/rr-clean
# The clock T0 starts BEFORE `docker compose up -d --build` is issued, so image build + container start + app boot all count
# (WEB-SPEC §1 counts from the end of `up`; T1 - T0 <= 600 implies T1 - TU <= 600, so passing here passes either reading)
# Round 11: every run gets its own Compose project name P=rr-sys1-<8 random hex>, saved to /tmp/rr-clean.project.
# P must be unused before anything is created: no container/volume/network/image labeled com.docker.compose.project=P
# and none whose name starts with "P-" or "P_". If P is in use the script stops (`SYS1 FAIL project name in use`) and
# deletes nothing. This script never runs `docker compose down`, `docker rm` or `prune`: it deletes nothing at all, and
# every container/volume/network/image that existed at the start must still exist at the end (foreign_lost=0).
set -u -o pipefail
DIR=/tmp/rr-clean
PF=/tmp/rr-clean.project
[ -e "$DIR" ] && { echo "SYS1 FAIL $DIR already exists"; exit 1; }
[ -e "$PF" ] && { echo "SYS1 FAIL $PF already exists"; exit 1; }
if [ -n "${SYS1_PROJECT:-}" ]; then P=$SYS1_PROJECT  # tests only: force a name to exercise the in-use guard
else P=rr-sys1-$(python3 -I -c 'import secrets; print(secrets.token_hex(4))') || { echo "SYS1 FAIL name"; exit 1; }; fi
[[ $P =~ ^rr-sys1-[0-9a-f]{8}$ ]] || { echo "SYS1 FAIL bad project name"; exit 1; }
export COMPOSE_PROJECT_NAME=$P
inv() {  # "<kind> <id> <name>" for every container/volume/network/image on this Docker host
  docker ps -a --no-trunc --format 'c {{.ID}} {{.Names}}' || return 1
  docker volume ls --format 'v {{.Name}} {{.Name}}' || return 1
  docker network ls --no-trunc --format 'n {{.ID}} {{.Name}}' || return 1
  docker image ls -a --no-trunc --format 'i {{.ID}} {{.Repository}}:{{.Tag}}' || return 1
}
labeled() {  # ids of everything labeled com.docker.compose.project=$P
  local f="label=com.docker.compose.project=$P"
  docker ps -aq --no-trunc --filter "$f" && docker volume ls -q --filter "$f" \
    && docker network ls -q --no-trunc --filter "$f" && docker image ls -aq --no-trunc --filter "$f"
}
lost() {  # number of lines of $1 that are missing from $2
  python3 -I -c 'import sys; print(len(set(sys.argv[1].splitlines()) - set(sys.argv[2].splitlines())))' "$1" "$2"
}
git clone -q "$1" "$DIR" || { echo "SYS1 FAIL clone"; exit 1; }
cd "$DIR/hw/app" || { echo "SYS1 FAIL cd"; exit 1; }
cp .env.example .env || { echo "SYS1 FAIL cp"; exit 1; }
# every resource the compose file can create must be scoped to P: project name = P · volume/network names start with
# "P_" and are not external · no fixed container_name · no fixed image: on a built service
S=$(docker compose -p "$P" config --format json | python3 -I -c '
import json, sys
d = json.load(sys.stdin); p = sys.argv[1]; bad = [] if d.get("name") == p else ["name"]
for kind in ("volumes", "networks"):
    for k, v in (d.get(kind) or {}).items():
        if v.get("external") or not str(v.get("name", "")).startswith(p + "_"): bad.append(kind[0] + ":" + k)
for s, v in d["services"].items():
    if v.get("container_name"): bad.append("container_name:" + s)
    if v.get("build") and v.get("image"): bad.append("image:" + s)
print(" ".join(bad) or "ok")' "$P") && [ "$S" = ok ] || { echo "SYS1 FAIL compose resources not scoped to $P: ${S:-config error}"; exit 1; }
# port 3430 must be free, or the health poll would read another stack (stop it with `docker compose stop`, never `down`)
PRE=$(curl -s -o /dev/null -m 3 -w '%{http_code}' http://127.0.0.1:3430/api/health)
[ "$PRE" = 000 ] || { echo "SYS1 FAIL port 3430 already answers code=$PRE"; exit 1; }
BEFORE=$(inv) || { echo "SYS1 FAIL docker ls"; exit 1; }
LAB=$(labeled) || { echo "SYS1 FAIL docker ls"; exit 1; }
U=$(python3 -I -c '
import sys; p = sys.argv[1]
named = sum(1 for l in sys.argv[2].splitlines() if len(l.split()) >= 3 and l.split()[2].startswith((p + "-", p + "_")))
print(len([l for l in sys.argv[3].splitlines() if l.strip()]), named)' "$P" "$BEFORE" "$LAB") || { echo "SYS1 FAIL count"; exit 1; }
[ "$U" = "0 0" ] || { echo "SYS1 FAIL project name in use $P labeled=${U% *} named=${U#* } (nothing deleted)"; exit 1; }
printf '%s\n' "$P" > "$PF" || { echo "SYS1 FAIL write $PF"; exit 1; }
T0=$(date +%s)
docker compose -p "$P" up -d --build; UP_RC=$?
TU=$(date +%s); CODE=000; BODY=
while :; do
  RES=$(curl -s -m 5 -w '\n%{http_code}' http://127.0.0.1:3430/api/health); CODE=${RES##*$'\n'}; BODY=${RES%$'\n'*}
  T1=$(date +%s)
  [ "$CODE" = 200 ] && break
  [ $((T1 - T0)) -gt 600 ] && break
  sleep 2
done
J=0; python3 -I -c 'import json,sys; sys.exit(0 if json.loads(sys.argv[1]) == {"status": "ok"} else 1)' "$BODY" 2>/dev/null && J=1
DIRTY=$(git -C "$DIR" status --porcelain) || DIRTY="__STATUS_ERROR__"
END=$(inv) && FE=$(lost "$BEFORE" "$END") || FE=ERR
echo "SYS1 project=$P up_rc=$UP_RC up_s=$((TU - T0)) total_s=$((T1 - T0)) code=$CODE json_ok=$J dirty=$(printf '%s' "$DIRTY" | grep -c .) foreign_lost=$FE"
# PASS: last line = SYS1 PASS and exit 0 · i.e. up_rc=0 · code=200 · json_ok=1 · total_s <= 600 · dirty=0 · foreign_lost=0
if [ "$UP_RC" -eq 0 ] && [ "$CODE" = 200 ] && [ "$J" -eq 1 ] && [ $((T1 - T0)) -le 600 ] && [ -z "$DIRTY" ] && [ "$FE" = 0 ]; then
  echo "SYS1 PASS"; exit 0; else echo "SYS1 FAIL"; exit 1; fi
```

**SYS1-DOWN** (ไม่บังคับ · รันหลังจบรอบ C เท่านั้น · B14 คัดไปไว้ที่ `hw/test/e2e/sys1-down.sh` ตรงตัว · **เป็นคำสั่ง `down -v` คำสั่งเดียวที่แผนนี้อนุญาต** · ลบเฉพาะโปรเจกต์ `P` ใน `/tmp/rr-clean.project` ซึ่ง SYS1-TIME ตรวจแล้วว่าไม่มีใครใช้ก่อนสร้าง · ไม่ลบถ้ามี container ของ `P` ที่ไม่ได้เปิดจาก `/tmp/rr-clean/hw/app`)

```bash
#!/usr/bin/env bash
# SYS1-DOWN · optional, after round C · removes ONLY the stack that SYS1-TIME created in this run (project in /tmp/rr-clean.project)
# The only `down -v` allowed in this plan. It refuses unless every container of P was started from /tmp/rr-clean/hw/app.
set -u -o pipefail
P=$(cat /tmp/rr-clean.project) && [[ $P =~ ^rr-sys1-[0-9a-f]{8}$ ]] || { echo "DOWN FAIL project file"; exit 1; }
cd /tmp/rr-clean/hw/app || { echo "DOWN FAIL cd"; exit 1; }
W=$(docker ps -a --filter "label=com.docker.compose.project=$P" --format '{{.Label "com.docker.compose.project.working_dir"}}') \
  || { echo "DOWN FAIL docker ps"; exit 1; }
W=$(printf '%s\n' "$W" | sort -u)
[ "$W" = /tmp/rr-clean/hw/app ] || { echo "DOWN FAIL containers of $P are not all from /tmp/rr-clean/hw/app"; exit 1; }
docker compose -p "$P" down -v --rmi local --remove-orphans >/dev/null || { echo "DOWN FAIL compose down"; exit 1; }
# PASS: last line = DOWN PASS project=<P> and exit 0
echo "DOWN PASS project=$P"
```

**NGX-RE** (TC-NGX-1 · ใช้กับทุกบรรทัดของ `hw/app/logs/nginx_access.log` · รูปแบบ `log_format hw` ของ CONTRACT §3.3)

```bash
NGX_RE='^[0-9a-f]{32}\|[0-9]{10}\.[0-9]{3}\|(-|127\.0\.0\.1:800[12]((, | : )127\.0\.0\.1:800[12])*)\|[^|]*\|[0-9]+\.[0-9]{3}\|[0-9]{3}\|[A-Z]+\|/[^|]*\|hw-12b-[a-z0-9]{6}$'
grep -cvE "$NGX_RE" hw/app/logs/nginx_access.log        # PASS: พิมพ์ 0 (ไม่มีบรรทัดที่ไม่ตรง)
test "$(wc -l < hw/app/logs/nginx_access.log)" -ge 30    # PASS: exit 0
```

**AI1-RE** (TC-AI-1 (a) · ค่า `max_tokens` ทุกตำแหน่งในโค้ดที่ track)

```bash
set -o pipefail   # one git grep over the tracked files (no xargs batches) · every stage's exit code is printed on the last line
git grep -hoE "(max_tokens|MAX_TOKENS)[\"']?[[:space:]]*[:=][[:space:]]*[\"']?[0-9]+" -- hw/app \
  | grep -oE '[0-9]+$' | sort | uniq -c; echo "rc=${PIPESTATUS[*]}"
# PASS: exactly 2 lines · line 1 matches ^ *[0-9]+ 512$ · line 2 = rc=0 0 0 0 (git grep rc 1 = no max_tokens at all = FAIL)
```

**AI3-GREP** (TC-AI-3 (b) · ไม่มีโค้ดที่โหลด split `test` ของ CORD-v2)

```bash
grep -rnE "data/test-[0-9]{5}-of|split[[:space:]]*=[[:space:]]*['\"]test['\"]|load_dataset\([^)]*['\"]test['\"]" \
  hw/app/ai --include='*.py'                              # PASS: ไม่มีผลลัพธ์ และ exit code 1
```

**SEC-CHECK** (TC-SEC-1 · ขอบเขต = ทุก blob ทั้งข้อความและไบนารีในทุก commit ที่เข้าถึงได้จากทุก ref: `git rev-list --all` รวม branch `main` `evidence-live` และ tag · บวก Release asset `adapter.tar.gz` · B14 คัดบล็อกนี้ไปไว้ที่ `hw/test/e2e/sec-check.sh` ตรงตัว · ต้องมี `git` `python3` GNU `tar` (ใช้ `--quoting-style=literal` · tar อื่นที่ไม่รู้จักตัวเลือกนี้ให้ `SEC-G FAIL tar -t` = ล้มแบบเห็นได้) `awk`)

หลักการตัดสิน (แก้ตามผลตรวจไขว้รอบ 1 ข้อ 2): **ไม่ใช้จำนวนบรรทัดจาก `wc -l` เป็นคำตัดสิน** เพราะคำสั่งค้นที่ล้มหรือประวัติว่างก็ให้ `0` ได้ · ทุกขั้นตัดสินจาก exit code ของ `git grep` (`0` = พบ = FAIL · `1` และผลว่าง = ไม่พบ = PASS · ค่าอื่น = คำสั่งล้ม = FAIL) · **ทุก stage ของทุก pipeline ถูกตัดสิน ไม่ใช่เฉพาะตัวแรกหรือตัวสุดท้าย** (แก้ตามผลตรวจไขว้รอบ 6): pipeline ที่ผลถูกใช้ตัดสินเขียนเป็น `RES=$(a | b | c; echo "__RC__ ${PIPESTATUS[*]}")` แล้ว `rcsplit` แยกผลกับ exit code และ `rcok "<ค่าสูงสุดต่อ stage>"` ยอมรับเมื่อจำนวน stage ตรงและทุกตัวไม่เกินค่าที่กำหนด (`grep`/`git grep` ≤ 1 · คำสั่งอื่น = 0) · บรรทัด `__RC__` หายหรือผิดรูป = FAIL · จำนวนที่ใช้ตัดสินต้องเป็นตัวเลข (`isnum`) · การค้นเครื่องหมายผิดพลาดในผลใช้ `case` ของ bash ซึ่งล้มไม่ได้ · หลักการนี้ใช้กับบล็อก PREP-CLONE · MEDIA-OPEN · MEDIA-TABLE · REC-DIFF · AI1-RE ด้วย · มีเงื่อนไขก่อนค้น **PRE-1** (มี commit ≥ 1) และตัวควบคุมบวก **PRE-2 text** · **PRE-2 binary** · **SEC-A-CTRL** · **SEC-C-CTRL** · **SEC-D-CTRL** · **SEC-E-CTRL** · **SEC-F-CTRL** (ยืนยันว่าตัวค้นอ่านเนื้อไฟล์ทั้งข้อความและไบนารี และ regex จับได้จริง) · SEC-B ตรวจว่าไฟล์ความลับอ่านได้และมีค่าที่ไม่ว่างอย่างน้อย 1 ค่า (`pats` ≥ 1) ก่อนค้น · **ค้นทุกค่าที่ไม่ว่าง ไม่มีเกณฑ์ความยาว** (แก้ตามผลตรวจไขว้รอบ 7 ข้อ 1: บล็อกรอบ 6 ข้ามค่าที่สั้นกว่า 12 อักขระ จึงพลาดรหัสผ่านสั้นได้) · พิมพ์ `  SEC-B pats=<p> entries=<e> empty=<m>` (`e` = จำนวนบรรทัดที่ไม่ใช่ความคิดเห็น/บรรทัดว่าง · `m` = รายการที่ค่าว่างหลังตัด) · **ค่าว่างใด ๆ = FAIL** (แก้ตามผลตรวจไขว้รอบ 8 ข้อ 1: บล็อกรอบ 7 ตัดด้วย `cut -d= -f2-` ทุกบรรทัด ค่าดิบ `abc123=` จึงกลายเป็นค่าว่าง ถูกนับเป็น `empty` แล้วไม่ถูกค้น) · **กติกาแยกรูปแบบ (ตายตัว)**: บรรทัดเป็น `KEY=value` ก็ต่อเมื่อขึ้นต้นด้วย `export ` (ไม่บังคับ) + ชื่อ `[A-Za-z_][A-Za-z0-9_]*` + ช่องว่าง (ไม่บังคับ) + `=` → ค่า = ข้อความหลัง `=` ตัวนั้น · บรรทัดอื่นทั้งหมด = ค่าดิบทั้งบรรทัด · แล้วตัดช่องว่าง/quote/CR ที่ขอบ · ทุกกติกา**ตัดอักขระที่ขอบออกเท่านั้น** ค่าที่ค้นจึงเป็น substring ของบรรทัดเสมอ: ค่าดิบที่หน้าตาเหมือน `KEY=value` (เช่น `ab=cd` → ค้น `cd`) ผิดได้ทางเดียวคือ FAIL เกิน ไม่มีทางพลาด · กรณีเดียวที่ไม่ปลอดภัยคือค่าที่ตัดแล้วว่าง (`KEY=` · `KEY=""` · ค่าดิบที่ลงท้ายด้วย `=`) ซึ่งตอนนี้ FAIL · เจ้าของงานเขียนค่าดิบที่ลงท้ายด้วย `=` เป็น `X=<ค่า>` และลบบรรทัด `KEY=` ที่ไม่มีค่าออก · `SECRETS_FILE` = ไฟล์รูปแบบ dotenv (`KEY=value` หรือค่าดิบบรรทัดละ 1 ค่า · ทุกบรรทัดที่ไม่ใช่ความคิดเห็นต้องมีค่า) ที่มี **ค่าความลับจริงทุกค่า** ของโปรเจกต์ (`.env` จริงของเครื่องเจ้าของงานและเครื่องเช่า · token ของ Hugging Face/GitHub/ผู้ให้บริการเครื่อง · `AI_API_KEY` ของ vLLM จริง · รหัสผ่านฐานข้อมูลจริง · `SESSION_SECRET` จริง) ไม่ว่าสั้นหรือยาว

**ความลับในชื่อ (แก้ตามผลตรวจไขว้รอบ 9 ข้อ 1 และข้อ 2):** `git grep` ค้นเฉพาะเนื้อ blob จึงไม่เห็นความลับที่อยู่ใน **ชื่อ** · ขั้นใหม่ **SEC-A-META** (รูปแบบ token ตาม `SEC_RE`) และ **SEC-B-META** (ทุกค่าจาก `SECRETS_FILE`) ค้น 3 สาย ต่อทุก commit ใน `git rev-list --all`: (i) ทุก path ของ commit นั้นจาก `git ls-tree -r -z --name-only` แปลง NUL เป็น newline (ไบต์ดิบ ไม่ผ่าน C-quoting ของ git ที่ใส่ `\` หน้า `"` `\` และอักขระนอก ASCII ซึ่งจะทำให้ค่าที่มีอักขระเหล่านี้ไม่ตรง · ค่าความลับไม่มี newline จึงอยู่บรรทัดเดียวเสมอ) (ii) commit object ทั้งก้อนจาก `git cat-file commit` (ชื่อ/อีเมลผู้เขียนและผู้ commit · ข้อความ commit) และครั้งเดียว (iii) ชื่อ ref ทั้งหมดจาก `git for-each-ref` · ทุก stage ถูกตัดสิน (`ls-tree` 0 · `tr` 0 · `grep -c` ≤ 1 และจำนวนต้องตรงกับ rc) · ตัวควบคุม **SEC-META-CTRL**: path `hw/app/.env.example` อยู่ในสาย path ของ `HEAD` · `HEAD` มีบรรทัด `committer ` · ชื่อ ref มี `refs/heads/` · พบ = `SEC-A-META FAIL n=<k>` / `SEC-B-META FAIL n=<k>` ตามด้วย `  hit: path-name <commit>` · `  hit: commit-object <commit>` · `  hit: ref-name` (**ไม่พิมพ์ชื่อ**) · SEC-G ค้นชื่อสมาชิกใน `adapter.tar.gz` ด้วยทั้งสองแบบ (`SEC-G FAIL member-name-A n=<k>` · `member-name-B n=<k>`) และ **ไม่พิมพ์ชื่อสมาชิกใด** (`forbidden-names` พิมพ์เฉพาะจำนวน) · **กติกาการพิมพ์ path (ข้อ 2):** สคริปต์พิมพ์ path ได้ก็ต่อเมื่อ SEC-META-CTRL · SEC-A-META · SEC-B-META ผ่านทั้งสามก่อน แล้วพิมพ์บรรทัด `PATHS shown` · กรณีอื่นทั้งหมดพิมพ์ `PATHS withheld (shown only after SEC-META-CTRL, SEC-A-META and SEC-B-META PASS)` และทุกที่ที่เคยมี path (`  hit:` ของ SEC-A · SEC-B · SEC-C · SEC-E · SEC-E-LFS และ `  media:` · `  media-skip:`) พิมพ์ `[path withheld]` แทน (คง commit/blob 40 hex ไว้) · ค่าเริ่มต้นคือ withheld และการตัดสินเกิดก่อนขั้นแรกที่พิมพ์ path ได้ (SEC-B อ่าน `SECRETS_FILE` ก่อน SEC-A) · ผลคือ **รัน (1) ไม่มี `SECRETS_FILE` จึงไม่มี path ในผลเลย** และรัน (2) มี path เฉพาะเมื่อพิสูจน์แล้วว่าไม่มีชื่อใดมี token หรือค่าความลับ

**ไม่เขียนค่าลงดิสก์ (แก้ตามผลตรวจไขว้รอบ 2 ข้อ 1):** สคริปต์ **ไม่สร้างไฟล์ชั่วคราวเลย** (ไม่มี `mktemp` และไม่มีการ redirect ไปไฟล์ใดนอกจาก `/dev/null`) · ผลกลางเก็บในตัวแปร shell หรือส่งผ่าน pipe เท่านั้น · ค่าความลับของ SEC-B อ่านจาก `SECRETS_FILE` ครั้งเดียว (`pats` ต้องสำเร็จทั้ง 2 stage) แล้ว `vsplit` แยกเข้าตัวแปร `PATS` ด้วยการแยกคำของ bash (หน่วยความจำ · ไม่ใช้ here-string) แล้วส่งเข้า `git grep -f` และ `grep -f` ของ SEC-G ผ่าน process substitution `<(printf '%s\n' "$PATS")` (`/dev/fd` = pipe) · SEC-D ตัดชื่อตัวแปร ตัดค่าซ้ำ และจัดกลุ่ม allow-list ภายใน `awk` ในหน่วยความจำ แล้วพิมพ์ออกเพียงตัวเลข 3 ตัว (จำนวนค่าไม่ซ้ำ · จำนวนที่ไม่อยู่ใน allow-list · ตัวควบคุม) · SEC-G อ่าน `adapter.tar.gz` ด้วย `tar -xOzf` เข้า pipe ไม่แตกไฟล์ · here-string (`<<<` ซึ่ง bash อาจพักลง `TMPDIR` เมื่อยาวเกิน pipe buffer) ใช้กับรายชื่อ commit และตัวเลขเท่านั้น · **ชื่อ path และชื่อสมาชิก tar ส่งผ่าน `printf … |` เสมอ** (รอบ 9: ชื่ออาจมีความลับ · บล็อกรอบ 8 ใช้ `<<< "$TREE"` และ `<<< "$NAMES"`) · ไม่เคยใช้กับค่าที่พบ · stdout มีเพียงชื่อขั้น คำตัดสิน จำนวน hex ของ commit/blob และ path ตามกติกาการพิมพ์ path ข้างบน **ไม่พิมพ์ค่าที่พบ**

**ขอบเขตการค้น (แก้ตามผลตรวจไขว้รอบ 2 ข้อ 2 · ไม่มี `-I` ในสคริปต์ จึงไม่ข้ามไฟล์ไบนารี):**

| ส่วนของสิ่งที่ส่ง | วิธีตรวจ | ผลถ้าพบ |
|---|---|---|
| ไบต์ดิบของทุก blob (ข้อความ + ไบนารี เช่น `.jpg` `.png` `.gif` `.mp4` `.jsonl`) ในทุก commit | SEC-A · SEC-B (`git grep -l` ไม่มี `-I` · ไฟล์ไบนารีรายงานเป็น `commit:path`) · SEC-D (`git grep -a -o`) · ตัวควบคุม `PRE-2 binary` (ต้องอ่านเนื้อ PNG พบ `IHDR` ได้ ≥ 1 ไฟล์) | FAIL |
| metadata ของภาพและวิดีโอที่เป็นไบต์ดิบ (PNG `tEXt` · JPEG EXIF · GIF comment · MP4 `udta`) | อยู่ในไบต์ดิบ จึงครอบคลุมโดยแถวบน | FAIL |
| **ชื่อ** ที่ไม่ใช่เนื้อ blob (รอบ 9): ทุก path ในทุก commit (ไบต์ดิบ) · commit object (ผู้เขียน · ผู้ commit · ข้อความ) · ชื่อ ref · ชื่อสมาชิกใน `adapter.tar.gz` | SEC-A-META · SEC-B-META (+ SEC-META-CTRL) · SEC-G `member-name-A` `member-name-B` · ไม่พิมพ์ชื่อใดเลย | FAIL · และทุก path ในผลเป็น `[path withheld]` |
| ข้อความบีบอัดใน PNG (`zTXt` · `iTXt` ที่ตั้ง compression flag) ซึ่ง grep มองไม่เห็น | SEC-F: แยก chunk ของทุก PNG blob จาก `git cat-file --batch` ด้วย `python3 -I` ในหน่วยความจำ | ห้ามมี · FAIL |
| ไฟล์บีบอัด/archive/PDF/office/โมเดล/ฐานข้อมูล (นามสกุลตาม `SECE_RE`) ซึ่ง grep มองไม่เห็นเนื้อใน | SEC-E: ห้ามมีชื่อไฟล์เหล่านี้ใน commit ใดเลย (โครง repo ของ FORMATS-AND-REPO ไม่มีไฟล์ชนิดนี้ · `adapter.tar.gz` อยู่ใน Release) | FAIL |
| Git LFS pointer (เนื้อจริงอยู่นอก git) | SEC-E-LFS | FAIL |
| Release asset `adapter.tar.gz` | SEC-G: ชื่อสมาชิกใน tar ตาม `SECC_RE` · เนื้อรวมของทุกสมาชิกตาม `SEC_RE` และค่าจาก `SECRETS_FILE` (`grep -ca` บน stream) · **ทุกคำสั่งตัดสินจาก exit code ของตัวเอง** (`tar -t`/`tar -x` = 0 · `grep` = 0 หรือ 1 · `grep -c` ต้องพิมพ์ตัวเลขและ rc 0 ⇔ จำนวน > 0) · ตัวควบคุม `SEC-G-CTRL`: มีสมาชิก `adapter_config.json` และนับ `"peft_type"` ใน stream ได้ ≥ 1 · ต้องมี `SECRETS_FILE` ที่ `pats` ≥ 1 | FAIL (รวมคำสั่งล้ม) |
| พิกเซลของภาพ/วิดีโอ (ภาพหน้าจอที่อาจแสดง key) ซึ่งตรวจด้วย grep ไม่ได้ | บรรทัด `MEDIA review=<N> skip=<S> blobs=<B> paths=<P>` · `  media: <blob> <commit> <path>` (ตรวจด้วยตาในขั้น (3)) · `  media-skip: <blob> <commit> <path>` (**ไม่ได้ตรวจด้วยตา**) · หน่วย = blob ของทุกรุ่นทุก path ในทุก commit ของทุก ref · ทุก blob อยู่ในรายการใดรายการหนึ่งพอดี · **ตรวจจริง**: ภาพนิ่งทุก blob ทั้งภาพ ยกเว้นเฟรม timelapse ที่ไม่ถูกเลือก · GIF/MP4/WebM ทุก blob ที่ 5 เฟรม (0% 25% 50% 75% 100%) · เฟรม timelapse เลข 1, 11, 21, … และเลขสูงสุดของ phase · **ไม่ได้ตรวจ**: พิกเซลของ blob ใน `media-skip:` และเฟรมวิดีโอนอก 5 เฟรม (ประกาศเป็นข้อจำกัดในหัวข้อ 10 · ไม่นับว่าตรวจแล้ว) · ตัวควบคุม `MEDIA-CTRL` (`N` ≥ 1 และ `N` + `S` = `B`) · ตารางตรวจด้วย MEDIA-TABLE | แถวที่ `พบ` หรือ MEDIA-TABLE exit ≠ 0 = FAIL |
| commit `R` ที่บันทึกผล TC-SEC-1 ลง `TEST-REPORT.md` (เกิดหลังการค้น จึงไม่อยู่ในชุดที่ SEC-CHECK ค้น) | REC-DIFF: parent = `C` · ชุด commit ทุก ref = `set=` + `R` · แก้ไฟล์เดียว · tag เป็น lightweight · ทุกบรรทัดที่เพิ่มตรงรูปแบบในรายการปิดและอ้าง object/path ที่มีจริง | FAIL |
| นอกขอบเขต (ระบุไว้ ไม่นับเป็นผ่าน): object ที่ไม่ถูกอ้างจาก ref ใด (ไม่ถูก push) · ข้อความของ annotated tag (REC-DIFF ห้ามมี) · ข้อความบน GitHub (Issue · คำอธิบาย Release · ชื่อไฟล์ asset อื่นนอกจาก `adapter.tar.gz`) | — | — |

| exit code | บรรทัดสุดท้าย | ความหมาย |
|---|---|---|
| `0` | `TC-SEC-1 PASS` | ทุกขั้น PASS รวม SEC-B และ SEC-G (รันโดยเจ้าของงานพร้อม `SECRETS_FILE` และ `RELEASE_ASSET`) |
| `3` | `TC-SEC-1 INCOMPLETE (SEC-B/SEC-G pending)` | ขั้นที่รันได้ PASS ทั้งหมด แต่ยังไม่ได้รัน SEC-B หรือ SEC-G (ผลของ B14) · **ยังไม่นับว่าผ่าน** |
| `1` | `TC-SEC-1 FAIL` | มีขั้นใดขั้นหนึ่ง FAIL (พบความลับ · ไฟล์ต้องห้าม · ตัวควบคุมบวกไม่ผ่าน · คำสั่งล้ม) |
| `2` | `TC-SEC-1 FAIL` | ไม่ใช่ git repo · `rev-list` ล้ม · ไม่มี commit (`PRE-1 FAIL`) |

ผลทดสอบสคริปต์ของ B13 รอบ 2 (repo ชั่วคราวใน `/tmp` ลบแล้ว · ค่าปลอมทั้งหมด · bash 5 · git 2.55):

| กรณี | ผลที่ได้ |
|---|---|
| repo จริงของทีมที่ยังไม่มี commit | `PRE-1 FAIL revs=0` · exit `2` |
| clone สะอาด 1 commit (`.env.example` + `docker-compose.yml` จริง · PNG 1 ไฟล์ · เฟรม `train_0001`–`train_0023.jpg`) | ทุกขั้น PASS · `MEDIA review=5 blobs=24 paths=24` (PNG + เฟรม 1, 11, 21, 23 · ทดสอบซ้ำในรอบ 3) · exit `3` |
| เพิ่ม `SECRETS_FILE` ปลอม + `RELEASE_ASSET` ปลอมที่สะอาด | `SEC-B PASS n=0` · `SEC-G PASS n=0` · exit `0` |
| `SECRETS_FILE` อ่านไม่ได้ · `RELEASE_ASSET` ไม่ใช่ gzip | `SEC-B FAIL secrets-file-unreadable` · `SEC-G FAIL tar -t rc=2` · exit `1` |
| commit ที่ 2 ใส่ **ไฟล์ไบนารี** (มีไบต์ NUL) ที่มี token รูปแบบ `hf_` ปลอม · ค่าจาก `SECRETS_FILE` ปลอม · `SESSION_SECRET=<ค่าไม่อนุญาต>` · PNG ที่มี `zTXt` · `.tar.gz` · LFS pointer · `hw/app/.env` แล้วลบใน commit ที่ 3 · และ asset ปลอมที่มี `.env` และ token | SEC-A · SEC-B · SEC-C · SEC-D · SEC-E · SEC-E-LFS · SEC-F · SEC-G FAIL ครบทุกขั้น (hit เป็น `commit:path`) · exit `1` · ค่าปลอมปรากฏใน stdout `0` ครั้ง |
| สคริปต์เดิม (รอบ 1 ใช้ `git grep -I`) กับประวัติเดียวกัน | SEC-A · SEC-B · SEC-D พบ `0` = ผ่านปลอม (ยืนยันข้อ 2 ของรอบ 2 เป็นจริง) |
| ตรวจการเขียนดิสก์: รันกรณีที่มีค่าปลอมด้วย `TMPDIR=<โฟลเดอร์ว่าง>` แล้วหาไฟล์ทั้งเครื่องที่เปลี่ยนหลัง marker (`find / -xdev -newer`) และค้นค่าปลอมในไฟล์เหล่านั้น | `TMPDIR` ว่าง · ไฟล์ที่เปลี่ยนมีเพียง log ของเครื่องมือที่สั่งรัน (stdout ถูก redirect ไป `/dev/null`) · ไฟล์ที่มีค่าปลอม = `0` |
| **รอบ 3** · repo ชั่วคราว 4 commit 2 branch: `a.png` รุ่น 1 (มีสำเนา `copy.png` เนื้อเดียวกัน) → แก้เป็นรุ่น 2 → ลบ · เฟรม `train_0001`–`train_0023` แล้วแก้ `train_0011` และ `train_0005` · branch `evidence-live` มี `live.gif` และ `b.png` ที่ไม่อยู่ใน `main` | `MEDIA review=9 blobs=29 paths=27` · มีทั้ง `a.png` 2 รุ่น (รุ่นที่ถูกลบด้วย) · `train_0011` 2 รุ่น · `live.gif` · `b.png` ของ branch อื่น · `copy.png` ไม่ซ้ำ (blob เดียวกับ `a.png` รุ่น 1) · `train_0005` ไม่ถูกเลือก · ทุกบรรทัด `git rev-parse <commit>:<path>` = `<blob>` · exit `3` |
| รอบ 3 · บล็อกรอบ 2 (รายการจาก path ที่ตัดซ้ำ) กับประวัติเดียวกัน | ได้ `a.png` 1 บรรทัดไม่มี commit/blob จึงไม่รู้ว่าต้องเปิดรุ่นไหน และนับ 27 path แทน 9 blob (ยืนยันข้อบกพร่องของรอบ 3 เป็นจริง) |
| รอบ 3 · MEDIA-OPEN + MEDIA-TABLE (รุ่นรอบ 3 ซึ่งอ่าน `/tmp/sec-check-2.txt` และเทียบ `blob commit path`) | ดึงได้ 9 ไฟล์ใน `/tmp/sec-media.*` · ตารางถูกต้อง → `MEDIA-TABLE PASS rows=9` exit `0` · ตัดแถว `a.png` รุ่น 2 → `rows=8 expected=9` + `set-differs` exit `1` · `ผล` = `พบ` → `FAIL result` · GIF ใส่ `ทั้งภาพ` → `FAIL frames` · commit ผิด → `set-differs` + `FAIL location` · ไม่มีผลของ (2) → `expected=none` exit `1` · (เครื่องทดสอบไม่มี `ffmpeg` จึงยังไม่ได้รันส่วนแยกเฟรม GIF/MP4 ของ MEDIA-OPEN: ถ้าไม่มี `ffmpeg` สคริปต์พิมพ์ `FRAME-ERROR` ซึ่งตามเกณฑ์ข้อ (3) คือยังไม่ผ่าน) |
| **รอบ 4** · repo ชั่วคราว 4 commit 2 branch (`a.png` 2 รุ่น · เฟรม `train_0001`–`train_0023` แก้ `train_0005` และ `train_0011` · `evidence-live` มี `live.gif` `b.png` · tag lightweight) · รัน (1) และ (2) ที่ `C` ด้วยค่าปลอม | (1) exit `3` · (2) exit `0` · `PRE-1 PASS revs=3 head=<C> set=<hash>` เท่ากันทั้งสองรัน · `MEDIA review=9 skip=20 blobs=29 paths=26` (9 + 20 = 29 · `train_0005` ทั้ง 2 รุ่นอยู่ใน `media-skip:` · `train_0011` ทั้ง 2 รุ่นอยู่ใน `media:`) |
| รอบ 4 · สร้าง `R` ตาม REC-TEMPLATE · MEDIA-TABLE + REC-DIFF ที่ `R` และใน `git clone` ใหม่ · tag lightweight `hw-final` ที่ `R` | `MEDIA-TABLE PASS rows=9` · `REC-DIFF added=109` · `REC-DIFF verbatim PASS` · `REC-DIFF PASS` exit `0` · clone ใหม่: `verbatim SKIP` · `REC-DIFF PASS` · tag lightweight ที่ `R`: PASS |
| รอบ 4 · กรณีลบของ REC-DIFF (สร้าง `R` ใหม่จาก `C` ทุกกรณี) | annotated tag → `annotated tags n=1` · commit เพิ่มใน `evidence-live` หลังค้น → `commit-set changed after scan` · `R` แก้ไฟล์อื่นด้วย → `files changed n=2` · commit บันทึกผล 2 ครั้ง → `parent` + `commit-set changed` · บรรทัดอิสระที่มี token รูปแบบ `hf_` ปลอม → `shape added-line=110` (ไม่พิมพ์เนื้อบรรทัด) · แก้บล็อก (1) ให้ไม่ตรง `/tmp` → `verbatim` · `PRE-1 head=` ของ (1) เป็น commit อื่น → `run1 head` + `set differs` · path ผิดในตาราง → MEDIA-TABLE `location` + REC-DIFF `object` · ตัดแถว → MEDIA-TABLE `rows=8 expected=9` · `ผล` = `พบ` → MEDIA-TABLE `FAIL result` · ทุกกรณี exit `1` |
| รอบ 4 · MEDIA-OPEN (เครื่องไม่มี `ffmpeg`) | `OPENED 9 of 9` · ไม่มี `MISMATCH` · GIF → `FRAME-ERROR … duration` (ตามเกณฑ์ = ขั้น (3) ยังไม่ผ่าน · B14 ต้องรันบนเครื่องที่มี `ffmpeg`/`ffprobe`) |
| **รอบ 5** · SEC-G กับ `adapter.tar.gz` ปลอม 7 แบบ (`SECRETS_FILE` ปลอม · repo ชั่วคราวใน scan clone) | สะอาด (`adapter_config.json` มี `"peft_type"`) → `SEC-G PASS n=0 members=3` exit `0` · ไม่มี `adapter_config.json` → `SEC-G-CTRL FAIL adapter_config.json member rc=1` + `SEC-G-CTRL FAIL peft_type n=0` · ไม่ใช่ gzip → `SEC-G FAIL tar -t rc=2 members=0` · gzip ถูกตัดครึ่ง → `SEC-G FAIL tar -t rc=2` · มี token รูปแบบ `hf_` → `token-format n=1` · มีค่าจาก `SECRETS_FILE` → `secret-value n=1` · มีสมาชิก `.env` → `forbidden-names n=1` · ทุกกรณีลบ exit `1` · ค่าปลอมใน stdout `0` ครั้ง |
| รอบ 5 · SEC-G เมื่อ **คำสั่งล้ม** (shim ทดสอบใน `PATH` ชั่วคราว: `tar -x` ที่ส่งออก 10 ไบต์แล้ว exit `2` ในครั้งที่ k · `grep` ที่ exit `2` เมื่อได้อาร์กิวเมนต์ที่กำหนด) · ไม่มี `SECRETS_FILE` · `SECRETS_FILE` ที่ `pats=0` | `tar -x` ล้มตอนค้นค่าความลับ → `SEC-G FAIL secret-value tar -x rc=2` · ล้มตอนค้นรูปแบบ token → `token-format tar -x rc=2` · `grep -v` ของชื่อสมาชิกล้ม → `names grep rc=141 2` · `grep -f` ล้ม → `secret-value no-count` · `grep` ของตัวควบคุมล้ม → `control no-count` · ไม่มี/`pats=0` → `needs readable SECRETS_FILE with pats>=1` · ทุกกรณีไม่มีบรรทัด `SEC-G PASS` และ exit `1` (บล็อกรอบ 4 ไม่ตรวจ exit code ของ `tar -x` ในการค้นค่าความลับ จึงนับเนื้อที่ถูกตัดเป็น `0` และผ่านได้ = ข้อ 1 ของรอบ 5) |
| รอบ 5 · PREP-CLONE (repo ทำงานชั่วคราว: `main` 2 commit · branch ทดลอง `exp1` ที่มี token ปลอม · stash 1 รายการ · bare repo แทน GitHub ที่มี `main` รุ่นก่อน + `evidence-live`) | `$SCAN` มีอยู่แล้ว → `PREP FAIL SCAN must name…` · มีไฟล์ untracked → `PREP FAIL uncommitted or untracked files n=1` · GitHub มี tag → `PREP FAIL remote tags n=1` · `main` บน GitHub นำหน้า → `PREP FAIL local main does not contain origin/main` · ทุกกรณีลบไม่สร้าง `$SCAN` · กรณีบวก → `PREP PASS C=<main> refs=2` · `$SCAN` มี `refs/heads/main` + `refs/heads/evidence-live` เท่านั้น · stash `0` · object ของ `exp1` ไม่อยู่ใน `$SCAN` · repo ทำงานหลังรันยังมี `exp1` และ stash `1` รายการ · ไม่ตั้ง `REMOTE` → `refs=1` |
| รอบ 5 · ลำดับ (0)–(7) ครบใน scan clone · push ไป bare repo · clone ใหม่ | (0) exit `0` · (1) exit `3` FAIL `0` · (2) exit `0` (`SEC-B PASS n=0` · `SEC-G PASS n=0 members=3` · `TC-SEC-1 PASS`) · MEDIA-OPEN `OPENED 2 of 2` · `HEAD^` = `C` · MEDIA-TABLE PASS · `REC-DIFF verbatim PASS` · `REC-DIFF PASS` · fast-forward `R` เข้า repo ทำงานแล้ว `exp1` และ stash ยังอยู่ · (7) clone ใหม่: MEDIA-TABLE PASS · REC-DIFF PASS · push `exp1` ขึ้น bare repo แล้ว (7) ซ้ำ → `REC-DIFF FAIL` exit `1` |
| รอบ 5 (ผู้ทำพบเพิ่ม) · SEC-CHECK กับสำเนาต้นไม้จริงของทีม (107 ไฟล์ · commit เดียวใน repo ชั่วคราว · รวม `TEST-PLAN.md` และสคริปต์ทั้ง 5 ใน `hw/test/e2e/`) | บล็อกรอบ 4: `SEC-E-LFS FAIL` เพราะ `git grep -F 'version https://git-lfs…'` พบข้อความของตัวสคริปต์เองและของ `TEST-PLAN.md` (TC-SEC-1 ไม่มีทางผ่าน) · หลังแก้เป็น `-E '^version https://git-lfs[.]github[.]com/spec/'` → ทุกขั้น PASS · exit `3` · LFS pointer จริงใน commit → `SEC-E-LFS FAIL n=1` |
| **รอบ 6** · ยืนยันข้อบกพร่อง: บล็อก SEC-C ของรอบ 5 กับ repo ชั่วคราวที่มี commit เพิ่ม `hw/app/.env` · shim ให้ `grep -vE '(^\|/)\.env\.example$'` exit `2` | ไม่มี shim: `SEC-C FAIL n=1` · มี shim: **`SEC-C PASS n=0 files=103`** (ผ่านปลอม = ข้อ 1 ของรอบ 6 เป็นจริง) |
| รอบ 6 · SEC-CHECK ใหม่ กรณีบวก (สำเนาต้นไม้จริงของทีม 102 ไฟล์ · 1 commit) | ไม่มีค่าของเจ้าของงาน: ทุกขั้น PASS · `MEDIA review=1 skip=0 blobs=1 paths=1` · exit `3` · มี `SECRETS_FILE` + `adapter.tar.gz` ปลอมที่สะอาด: `SEC-B PASS n=0` · `SEC-G PASS n=0 members=3` · exit `0` |
| รอบ 6 · SEC-CHECK ใหม่ กับ **คำสั่งล้มทีละ stage** (shim ใน `PATH` ชั่วคราว exit `2` เมื่ออาร์กิวเมนต์ตรงกับที่กำหนด · 16 กรณี) | `grep -vE` ตัวที่สองล้ม (มี `.env` / ไม่มี) → `SEC-C FAIL rc=0 2` · `grep -iE` ตัวแรกล้ม → `SEC-C FAIL rc=2 1` · `awk` ตัดซ้ำของ TREE ล้ม → `SEC-C FAIL tree rc=2` · `git ls-tree` ล้ม → `SEC-C FAIL ls-tree error` · `awk` ของ SEC-D ล้ม → `SEC-D FAIL rc=0 2` · `python3` ล้ม → `SEC-F FAIL rc=0 0 0 0 2` · MEDIA: `awk` ต่อ commit → `ls-tree error` · `awk` ตัดซ้ำ → `list rc=2` · `sort` → `lists rc=0 0 0 2 0` · `awk` ของ pick → `pick R rc=0 2` · `awk` นับ → `count rc=0 2` · `sed` ใน `pats` ล้ม → `SEC-B FAIL secrets-file read error` + `SEC-G FAIL needs readable SECRETS_FILE with pats>=1` · `grep -vE` ของชื่อสมาชิก tar ล้ม → `SEC-G FAIL names grep rc=1 2` · **ทุกกรณี exit `1` และไม่มีบรรทัด PASS ของขั้นที่ล้ม** |
| รอบ 6 · ลำดับ (0)–(5) ใน scan clone + shim ของบล็อกอื่น (9 กรณี) | บวก: `PREP PASS` · (1) exit `3` · (2) exit `0` · `OPENED 1 of 1` · `HEAD^` = `C` · `MEDIA-TABLE PASS rows=1` · `REC-DIFF verbatim PASS` · `REC-DIFF PASS` · ลบ: `git status` ของ scan clone ล้ม → `PREP FAIL scan status` · `grep -cv` ล้ม → `PREP FAIL non-branch refs or grep error: 0 2` · `git cat-file` ล้ม → `MISMATCH <blob> cat-file` + `OPENED 0 of 1` · `awk` ของ MEDIA-TABLE ล้ม → `MEDIA-TABLE FAIL check rc=0 2` · `for-each-ref` ล้ม → `REC-DIFF FAIL annotated tags or command error: 0 2 1` · `git diff -U0` หรือ `sed` ของ diff ล้ม → `REC-DIFF FAIL diff -U0 rc=2` · annotated tag → `… error: 1 0 0` · `git grep` ของ AI1-RE ล้ม → `rc=2 1 0 0` (1 บรรทัด = ไม่ผ่าน) · ทุกกรณีไม่มีบรรทัด PASS สุดท้าย |
| **รอบ 7** · ยืนยันข้อบกพร่อง: บล็อก SEC-CHECK ของรอบ 6 กับ repo ชั่วคราว 1 commit ที่มีรหัสผ่านปลอมยาว 6 อักขระใน `notes.txt` · `SECRETS_FILE` ปลอม = รหัสผ่านนั้น + token `hf_` ปลอมยาว 37 อักขระ + `EMPTY=` | **`SEC-B PASS n=0` · `SEC-B pats=1` · `TC-SEC-1 PASS` exit `0`** (ข้ามรหัสผ่านสั้นแล้วผ่านปลอม = ข้อ 1 ของรอบ 7 เป็นจริง) |
| รอบ 7 · SEC-CHECK ใหม่ (ไม่มีเกณฑ์ความยาว) กับกรณีเดียวกันและอีก 7 กรณี | กรณีเดียวกัน → `SEC-B FAIL n=1` · `hit: <commit>:notes.txt` (ไม่พิมพ์ค่า) · `SEC-B pats=2 entries=3 empty=1` · exit `1` · ค่ายาว 4 อักขระที่อยู่ใน `adapter.tar.gz` เท่านั้น → `SEC-B PASS n=0` + `SEC-G FAIL secret-value n=1` exit `1` · ไฟล์ CRLF ที่มีค่าในเครื่องหมายคำพูดและช่องว่าง (`B = "Lm8k" \r`) ซึ่งค่านั้นอยู่ใน commit → `SEC-B FAIL n=1` (ตัด quote/CR ถูก) · ค่าเดียวกันแต่ไม่อยู่ใน repo → `pats=2 entries=2 empty=0` · `TC-SEC-1 PASS` exit `0` · มีแต่ความคิดเห็น หรือมีแต่ `KEY=` / `KEY=""` → `SEC-B FAIL pats=0` + `SEC-G FAIL needs readable SECRETS_FILE with pats>=1` exit `1` · shim ให้ `sed` หรือ `cut` ใน `pats` exit `2` → `SEC-B FAIL secrets-file read error` exit `1` · ไม่มี `SECRETS_FILE` → exit `3` (`INCOMPLETE`) · สคริปต์ไม่มี `mktemp` หรือ redirect ไป `/tmp` |
| **รอบ 8** · ยืนยันข้อบกพร่อง: บล็อก SEC-CHECK ของรอบ 7 กับ repo ชั่วคราว 1 commit ที่ `notes.txt` มีค่าดิบปลอม `abc123=` · `SECRETS_FILE` ปลอม = บรรทัดค่าดิบ `abc123=` + `HF_TOKEN=<token hf_ ปลอม>` · `adapter.tar.gz` ปลอมที่สะอาด | **`SEC-B PASS n=0` · `SEC-B pats=1 entries=2 empty=1` · `TC-SEC-1 PASS` exit `0`** (ค่าดิบที่ลงท้ายด้วย `=` ถูกนับเป็นค่าว่างแล้วไม่ถูกค้น = ข้อ 1 ของรอบ 8 เป็นจริง) |
| รอบ 8 · SEC-CHECK ใหม่ (กติกาแยกรูปแบบ + ค่าว่าง = FAIL) กับกรณีเดียวกันและอีก 18 กรณี (repo ชั่วคราว · ค่าปลอม · สำเนา `.env.example` จริง) | กรณีเดียวกัน (ค่าอยู่ใน repo หรือไม่ก็ตาม) → `SEC-B FAIL empty=1 (…)` + `SEC-B pats=1 entries=2 empty=1` + `SEC-G FAIL needs readable SECRETS_FILE with pats>=1` exit `1` · เขียนเป็น `X=abc123=` และค่าอยู่ใน commit → `SEC-B FAIL n=1` `hit: <commit>:notes.txt` · อยู่ใน `adapter.tar.gz` เท่านั้น → `SEC-B PASS n=0` + `SEC-G FAIL secret-value n=1` · ไม่อยู่ที่ใด → `pats=2 entries=2 empty=0` `TC-SEC-1 PASS` exit `0` · ค่าดิบไม่มี `=` · ค่าดิบ `ab=cd` · ค่าดิบ `1abc=` (ไม่ใช่ชื่อตัวแปร = ค่าดิบทั้งบรรทัด) · `export K = "v4l" ` + CRLF · ค่าดิบมีช่องว่างข้างใน · ค่ามี `#` · ค่าขึ้นต้นด้วย `v:` เมื่ออยู่ใน commit → `SEC-B FAIL n=1` ทุกกรณี · `1abc=` ที่ไม่อยู่ใน repo และไฟล์ที่ไม่มี newline ท้ายไฟล์ซึ่งสะอาด → `TC-SEC-1 PASS` exit `0` · `K=""` · `K=` บรรทัดสุดท้ายไม่มี newline · `K=` ตามด้วยบรรทัดว่าง → `SEC-B FAIL empty=1` (ค่าว่างท้ายไฟล์ไม่หายไปกับ `$(…)` เพราะ prefix `v:`) · มีแต่ความคิดเห็น → `SEC-B FAIL pats=0` · shim ให้ `sed` หรือ `grep -vE` ใน `pats` exit `2` → `SEC-B FAIL secrets-file read error` · ทุกกรณีลบ exit `1` · ค่าปลอมใน stdout `0` ครั้ง · สคริปต์ไม่มี `mktemp` หรือ redirect ไป `/tmp` |
| **รอบ 9** · ยืนยันข้อบกพร่อง: บล็อก SEC-CHECK ของรอบ 8 กับ repo ชั่วคราว (สำเนา `.env.example` และ `docker-compose.yml` จริง · PNG 1 ไฟล์ · ค่าปลอม: token `hf_` ยาว 37 อักขระ และค่า `DB_PASSWORD` 8 อักขระใน `SECRETS_FILE` · `adapter.tar.gz` ปลอมที่สะอาด) | ไฟล์ชื่อ `notes/<token>.txt` เนื้อสะอาด → **`TC-SEC-1 PASS` exit `0`** (ข้อ 1 จริง) · ภาพชื่อ `hw/evidence/shot-<ค่า DB_PASSWORD>.png` → **`TC-SEC-1 PASS` exit `0` และค่าปลอมอยู่ใน stdout 1 ครั้ง** ในบรรทัด `  media:` (ข้อ 1 และข้อ 2 จริง) · ไฟล์ `x-<token>.txt` ที่มี token ในเนื้อด้วย → `SEC-A FAIL` แต่บรรทัด `  hit: <commit>:x-<token>.txt` พิมพ์ token ลง stdout (ข้อ 2 จริง) · สมาชิก tar ชื่อ `x-<ค่า>.json` → `SEC-G PASS` exit `0` |
| รอบ 9 · SEC-CHECK ใหม่ (SEC-A-META · SEC-B-META · SEC-META-CTRL · กติกา `PATHS`) กับกรณีเดียวกันและอีก 14 กรณี (ค่าปลอม · repo ชั่วคราว) | สะอาด รัน (1): `SEC-A-META PASS n=0` · `SEC-B-META SKIP` · `PATHS withheld (…)` · `  media: <blob> <commit> [path withheld]` · exit `3` · รัน (2): `SEC-A-META PASS` `SEC-B-META PASS` `PATHS shown` · `  media: … hw/evidence/a.png` · exit `0` · token ในชื่อไฟล์: (1) `SEC-A-META FAIL n=1` `  hit: path-name <commit>` exit `1` · (2) ทั้ง A และ B FAIL exit `1` · ค่า `DB_PASSWORD` ในชื่อภาพ: (1) exit `3` path withheld · (2) `SEC-B-META FAIL n=1` · `PATHS withheld` · exit `1` · token ในชื่อและเนื้อ: `  hit: <commit> [path withheld]` · ค่าในข้อความ commit → `hit: commit-object <commit>` · token ในอีเมลผู้เขียน → `SEC-A-META FAIL` `commit-object` · ค่าในชื่อ branch → `hit: ref-name` · ค่าที่มี `"` ข้างใน (`Q"r7z`) ในชื่อไฟล์ ซึ่ง `git ls-tree` แบบปกติ quote เป็น `\"` จนค้นไม่เจอ (`grep -c` = `0`) → ทางใหม่ (`-z`) `SEC-B-META FAIL n=1` · path ที่มี `"` `\` `é` รอบค่า → FAIL · สมาชิก tar ชื่อมีค่า → `SEC-G FAIL member-name-B n=1` · ชื่อมี token → `member-name-A n=1` · สมาชิก `.env` → `forbidden-names n=1` (ไม่พิมพ์ชื่อ) · shim: `tr` ล้ม → `SEC-META-CTRL FAIL path stream rc=0 2 1` + `SEC-A-META FAIL errors=1` + `SEC-B-META FAIL errors=1` · `grep -c -a -F` ล้ม → `SEC-B-META FAIL errors=3` + `SEC-G FAIL member-name-B rc=0 2` · `grep -c -a -E` ล้ม → `SEC-A-META FAIL errors=3` · `tar` ที่ไม่รู้จัก `--quoting-style` → `SEC-G FAIL tar -t rc=2` · `HEAD` ไม่มี `hw/app/.env.example` → `SEC-META-CTRL FAIL path stream` + `PATHS withheld` · **ทุกกรณีลบ exit `1` · token และค่าปลอมใน stdout `0` ครั้งทุกกรณี (รวมรัน (1) ที่ไม่มี `SECRETS_FILE`)** · รันกรณีที่มีค่าในชื่อด้วย `TMPDIR=<โฟลเดอร์ว่าง>`: `TMPDIR` ว่าง · ไฟล์ที่เปลี่ยนหลัง marker ทั้งเครื่องไม่มีค่าปลอม |
| รอบ 9 · ลำดับ (1)–(5) กับบล็อกใหม่ (repo ชั่วคราวที่ commit `sec-check.sh` ไว้ด้วย) | (1) exit `3` · (2) exit `0` · MEDIA-OPEN `OPENED 1 of 1` · MEDIA-OPEN ที่อ่านผลของ (1) → `MEDIA-OPEN STOP run (2) is not PASS with PATHS shown` exit `1` · `HEAD^` = `C` · `MEDIA-TABLE PASS rows=1` · `REC-DIFF added=50` · `REC-DIFF verbatim PASS` · `REC-DIFF PASS` (บรรทัด `PATHS …` · `SEC-*-META …` · `  media: … [path withheld]` อยู่ในรายการปิด) · แก้ blob ในบรรทัด withheld ของรายงานเป็น hex ที่ไม่มีจริง → `REC-DIFF FAIL object added-line=21` exit `1` |
| รอบ 7 · SYS1-TIME กับ `docker` `curl` `date` `sleep` ปลอมใน `PATH` (นาฬิกาจำลอง · repo ชั่วคราวที่มี `hw/app/.env.example` และ `.gitignore` ของ `.env`) | `up` 100 วินาที + พร้อมที่ 150 → `total_s=150` `SYS1 PASS` exit `0` · **`up` 590 วินาที + พร้อมที่ 610 → `SYS1 FAIL` exit `1`** (กฎเดิมที่นับจาก `up` จบให้ 20 วินาที = ผ่านปลอม · ข้อ 2 ของรอบ 7) · พร้อมที่ 600 พอดี → `total_s=600` PASS · ไม่พร้อมเลย → `code=000` FAIL · `up` exit `1` → FAIL · body `{"status":"bad"}` → `json_ok=0` FAIL · มี image ค้างของโปรเจกต์ → `SYS1 FAIL stale images of project app n=1` |
| **รอบ 10** · ยืนยันข้อบกพร่อง: SYS1-TIME ของรอบ 7 กับ `docker` ปลอมที่เลือกชื่อโปรเจกต์ตามกติกา Compose (`-p` > `COMPOSE_PROJECT_NAME` > ชื่อโฟลเดอร์) · สถานะเริ่ม: โปรเจกต์ `app` ของ repo ทำงาน 5 container + volume `app_pgdata` (ทำเครื่องหมายว่าเป็นตัวเดิม) + base image 2 ตัว · ยืนยันกับ Docker Compose v5.6.0 จริงว่าโฟลเดอร์ `app` ได้ชื่อ `app` และ `-p rr-sys1` ได้ volume `rr-sys1_pgdata` แม้ `.env` มี `COMPOSE_PROJECT_NAME=app` | บล็อกรอบ 7 พิมพ์ `SYS1 PASS` exit `0` แต่ **`app_pgdata` ตัวเดิมหายไป** (ถูก `down -v` แล้ว `up` สร้างใหม่ว่าง) และ base image ถูก `--rmi all` ลบทั้ง 2 ตัว = ข้อ 1 ของรอบ 10 จริง |
| รอบ 10 · SYS1-TIME ใหม่ (`-p rr-sys1` · `--rmi local` · ตรวจของโปรเจกต์อื่นก่อน/หลังล้างและตอนจบ · ตรวจพอร์ต 3430 ก่อน `T0`) กับสถานะเดียวกันและอีก 14 กรณี | สถานะเดียวกัน → `SYS1 project=rr-sys1 … total_s=150 … foreign_lost=0` `SYS1 PASS` exit `0` · `app_pgdata` ตัวเดิม · container ของ `app` 5 ตัว · base image 2 ตัว ยังอยู่ครบ · stack ของ `app` ยังเปิดที่ 3430 → `SYS1 FAIL port 3430 already answers code=200` (ไม่แตะ `app`) · มีของ `rr-sys1` ค้างจากรอบก่อน → ล้างเฉพาะของ `rr-sys1` แล้ว PASS · compose ไม่สนใจ `-p` → `SYS1 FAIL compose project name is not rr-sys1` ก่อนล้าง (ไม่แตะ `app`) · การล้างลบ volume ของโปรเจกต์อื่น → `SYS1 FAIL cleanup removed resources of other projects n=1` · `up` ลบ container ของโปรเจกต์อื่น → `foreign_lost=1` `SYS1 FAIL` · image ของ `rr-sys1` ที่ติด tag ค้าง → `SYS1 FAIL stale i of project rr-sys1 n=1` · กรณีเวลา 6 กรณีของรอบ 7 ให้ผลเดิม (590+610 FAIL · 600 พอดี PASS · ไม่พร้อม FAIL · `up` exit 1 FAIL · body ผิด FAIL) · `/tmp/rr-clean` มีอยู่แล้ว → FAIL |
| **รอบ 11** · ยืนยันข้อบกพร่อง: SYS1-TIME ของรอบ 10 กับ `docker` ปลอม (สถานะเก็บในไฟล์ · คำสั่ง `down` ลบทุกอย่างที่มี label ของโปรเจกต์) · สถานะเริ่ม: โปรเจกต์ `app` ของ repo ทำงาน + โปรเจกต์อื่นที่บังเอิญชื่อ `rr-sys1` (volume `rr-sys1_pgdata` + container 1 ตัว) | `SYS1 project=rr-sys1 … foreign_lost=0` `SYS1 PASS` exit `0` แต่ `lost_from_start=2` (volume `rr-sys1_pgdata` และ container เดิมถูกลบด้วย `compose -p rr-sys1 down -v --rmi local --remove-orphans` ซึ่งรันก่อนตรวจใด ๆ · `snap()` ไม่นับของที่มี label `rr-sys1` จึงไม่เห็นความเสียหาย) = ข้อ 1 ของรอบ 11 จริง · SYS1-TIME ใหม่กับสถานะเดียวกัน → `SYS1 PASS` `lost_from_start=0` `destructive_calls=0` ของเดิม 2 ชิ้นยังอยู่ |
| รอบ 11 · SYS1-TIME ใหม่ (ชื่อสุ่ม `rr-sys1-<hex 8>` · ตรวจชื่อว่างก่อนสร้าง · ไม่มีคำสั่งลบ) + SYS1-DOWN กับ `docker` `curl` `date` `sleep` ปลอม (repo ชั่วคราว · นาฬิกาจำลอง) 26 กรณี (SYS1-TIME 23 · SYS1-DOWN 3) · ทุกกรณีนับ `lost_from_start` (ของที่มีตอนเริ่มแต่หายตอนจบ) และ `destructive_calls` (จำนวนคำสั่ง `down` `rm` `rmi` `prune` ที่ SYS1-TIME เรียก) | ปกติ → `SYS1 project=rr-sys1-db909c13 … total_s=150 … foreign_lost=0` `SYS1 PASS` exit `0` · `/tmp/rr-clean.project` = ชื่อเดียวกัน · `app` และ `rr-sys1` เดิมยังอยู่ครบ · **ชื่อชน (บังคับชื่อ `rr-sys1-deadbeef` ด้วยตัวแปรทดสอบ `SYS1_PROJECT`) 5 แบบ: volume มี label · volume ไม่มี label · container มี label แต่ชื่ออื่น · image `rr-sys1-deadbeef-web:latest` · network `rr-sys1-deadbeef_default`** → `SYS1 FAIL project name in use rr-sys1-deadbeef labeled=<l> named=<n> (nothing deleted)` exit `1` · `lost_from_start=0` `destructive_calls=0` ไม่มีการเรียก `up` · ไม่เขียน `/tmp/rr-clean.project` · ชื่อใกล้เคียง `rr-sys1-deadbeefx_pgdata` → ไม่ถือว่าชน PASS · `SYS1_PROJECT=rr-sys1` หรือมีอักขระอื่น → `SYS1 FAIL bad project name` · พอร์ต 3430 ตอบ 200 → FAIL ก่อนเขียนไฟล์ชื่อ · compose ไม่สนใจ `-p` → `SYS1 FAIL compose resources not scoped to …: name v:pgdata n:default` · volume external / `container_name` / `image:` คงที่ → FAIL ก่อน `up` · `up` ลบ container ของ `app` → `foreign_lost=1` FAIL · เวลา: `up` 590 + พร้อมที่ 610 FAIL · พร้อมที่ 600 พอดี PASS · ไม่พร้อม FAIL · `up` exit 1 FAIL · body ผิด FAIL · `/tmp/rr-clean` หรือ `/tmp/rr-clean.project` มีอยู่แล้ว → FAIL · `docker ls` ล้ม → FAIL · ทุกกรณีของ SYS1-TIME: `destructive_calls=0` · SYS1-DOWN หลัง PASS → `DOWN PASS project=<P>` ของ `P` หมด ของเริ่มต้นหายเป็น 0 · หลัง `up` ล้ม → `DOWN PASS` · มี container ที่ label `P` แต่เปิดจากโฟลเดอร์อื่น → `DOWN FAIL containers of <P> are not all from /tmp/rr-clean/hw/app` และไม่ลบอะไร |
| รอบ 11 · ตรวจกับ **Docker จริง** (Engine 29.9.1 · Compose v5.6.0) · repo ชั่วคราวที่มีสำเนา `hw/app` ของทีม · wrapper `docker` ที่บล็อก `up` `down` `rm` `create` `stop` (คำสั่งอ่านอย่างเดียวส่งต่อให้ docker จริง) · สร้าง volume ทดสอบ 2 ตัวแล้วลบด้วยชื่อตรงตัวหลังจบ | volume `rr-sys1-deadbeef_pgdata` ไม่มี label + `SYS1_PROJECT=rr-sys1-deadbeef` → `SYS1 FAIL project name in use rr-sys1-deadbeef labeled=0 named=1 (nothing deleted)` · volume ชื่ออื่นที่มี label `com.docker.compose.project=rr-sys1-cafef00d` → `labeled=1 named=0` FAIL · ทั้งสองกรณีไม่เรียกคำสั่งที่ถูกบล็อกเลย · ชื่อสุ่ม → `docker compose config` จริงผ่านการตรวจขอบเขต (`rr-sys1-<hex>_pgdata` · `rr-sys1-<hex>_default`) · ชื่อว่าง · ถึง `up` (ถูกบล็อก) · `foreign_lost=0` กับรายการจริงของเครื่อง (มีโปรเจกต์อื่นเปิดอยู่) · built image ของ Compose มี label `com.docker.compose.project` จริง (ตรวจด้วย `docker image inspect`) |

```bash
#!/usr/bin/env bash
# TC-SEC-1 · run at repo root · prints only step name, verdict, counts and commit ids (never a matched value) · a PATH is
# printed only after SEC-A-META and SEC-B-META both PASS ("PATHS shown"); otherwise every path prints as "[path withheld]"
# No temp files: every intermediate result stays in shell variables or pipes; matched values never reach disk or stdout.
# Names (paths, tar member names) are piped, never passed through a here-string (round 9: a name may hold a secret).
# usage: bash sec-check.sh                                        -> PRE + SEC-A + SEC-C..SEC-F + MEDIA list (B14 / agent)
#        SECRETS_FILE=<path> RELEASE_ASSET=<adapter.tar.gz> bash sec-check.sh  -> + SEC-B + SEC-G (owner only)
set -u -o pipefail
export LC_ALL=C
FAIL=0
pass() { echo "$1 PASS${2:+ $2}"; }
fail() { echo "$1 FAIL${2:+ $2}"; FAIL=1; }
nlines() { [ -z "$1" ] && echo 0 || printf '%s\n' "$1" | wc -l; }
# git grep -l exit code: 0 = found (FAIL, print commit:path) · 1 = not found (PASS only if output is empty) · other = command error (FAIL)
judge() { # $1 step  $2 rc  $3 output (commit:path list)
  if [ "$2" -eq 1 ] && [ -z "$3" ]; then pass "$1" "n=0"
  elif [ "$2" -eq 0 ]; then fail "$1" "n=$(nlines "$3")"; hits "$3" 1
  else fail "$1" "rc=$2 (command error)"; fi
}
# hits $1 list  $2 = 1 if each line is "<commit>:<path>" (git grep -l) · 0 if each line is a bare path
#   SHOWP=1 (both name checks passed) -> the line as is · otherwise "  hit: <commit> [path withheld]" / "  hit: [path withheld]"
#   SHOWP starts at 0, so nothing prints a path before SEC-A-META and SEC-B-META have run and passed (round 9 finding 2)
SHOWP=0
hits() { if [ "$SHOWP" -eq 1 ]; then printf '%s\n' "$1" | sed 's/^/  hit: /'
         else printf '%s\n' "$1" | awk -v g="$2" '{ c = substr($0, 1, 41)
                print "  hit: " ((g && c ~ /^[0-9a-f]+:$/ && length(c) == 41) ? substr(c, 1, 40) " " : "") "[path withheld]" }'; fi; }
# multi-stage pipelines (round 6 finding): EVERY stage is judged, not only the first or the last one
# RES=$(a | b | c; echo "__RC__ ${PIPESTATUS[*]}") puts the exit code of each stage on the last line of the same substitution
# rcsplit "$RES" -> OUT = the output without that line · RCS = the codes · a missing or garbled line -> RCS=missing, OUT empty
rcsplit() { local last=${1##*$'\n'}
  case $1 in *$'\n'*) OUT=${1%$'\n'*} ;; *) OUT= ;; esac
  if [[ $last =~ ^__RC__\ ([0-9]+( [0-9]+)*)$ ]]; then RCS=${BASH_REMATCH[1]}; else RCS=missing; OUT=; fi; }
# rcok "<highest allowed code of each stage>" -> true only if RCS has exactly that many codes and none is higher
#   grep / git grep: 1 (1 = no line selected, 2 = error) · every other command (awk, sort, cut, git ls-tree, python3 ...): 0
rcok() { [ "$RCS" != missing ] || return 1; local -a r=($RCS) m=($1); local i
  [ "${#r[@]}" -eq "${#m[@]}" ] || return 1
  for i in "${!m[@]}"; do [ "${r[$i]}" -le "${m[$i]}" ] || return 1; done; }
isnum() { [[ ${1:-} =~ ^[0-9]+$ ]]; }
# loops that run one pipeline per commit print this marker on failure; it is searched with case (no command can fail)
haserr() { case $'\n'"$1"$'\n' in *$'\n'__LS_TREE_ERROR__$'\n'*) return 0 ;; esac; return 1; }

# PRE-1 · there are commits to scan (empty history must not count as 0 hits)
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "PRE-1 FAIL not-a-git-repo"; echo "TC-SEC-1 FAIL"; exit 2; }
REVS_TXT=$(git rev-list --all) || { echo "PRE-1 FAIL rev-list"; echo "TC-SEC-1 FAIL"; exit 2; }
[ -n "$REVS_TXT" ] || { echo "PRE-1 FAIL revs=0"; echo "TC-SEC-1 FAIL"; exit 2; }
mapfile -t REVS <<< "$REVS_TXT"
SET=$(printf '%s\n' "$REVS_TXT" | sort | git hash-object --stdin) && [[ $SET =~ ^[0-9a-f]{40}$ ]] \
  || { echo "PRE-1 FAIL set rc=$?"; echo "TC-SEC-1 FAIL"; exit 2; }   # digest of the scanned commit set (read by REC-DIFF)
pass PRE-1 "revs=${#REVS[@]} head=$(git rev-parse HEAD) set=$SET"

# PRE-2 · positive controls: the scanner reads text content, and binary content too (no -I anywhere)
OUT=$(git grep -lF 'AI_MODE=mock' "${REVS[@]}" -- hw/app/.env.example); rc=$?
if [ "$rc" -eq 0 ] && [ -n "$OUT" ]; then pass PRE-2 "text"; else fail PRE-2 "text rc=$rc"; fi
OUT=$(git grep -lF 'IHDR' "${REVS[@]}" -- '*.png'); rc=$?   # every PNG has an IHDR chunk; git treats PNG as binary
if [ "$rc" -eq 0 ] && [ -n "$OUT" ]; then pass PRE-2 "binary png=$(nlines "$OUT")"; else fail PRE-2 "binary rc=$rc (no PNG read)"; fi

# SEC_RE · known token formats: Hugging Face · OpenAI/Anthropic · GitHub · AWS · Slack · PEM private key (SEC-A, -META, -G)
SEC_RE='hf_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN ([A-Z]+ )*PRIVATE KEY-----'
CTRL="hf_$(printf 'Z%.0s' $(seq 34))"   # synthetic in-memory string, never written anywhere
printf '%s\n' "$CTRL" | grep -qE "$SEC_RE" || fail SEC-A-CTRL "regex did not match control"

# SEC-B (read) · exact real secret values (owner only) · read from SECRETS_FILE once into the shell variable PATS (memory),
#         then fed to git grep / grep through process substitution (a pipe) · never printed, never written, never a here-string
#         SECRETS_FILE = one secret per line, either KEY=value (dotenv: optional "export ", spaces around '=' allowed)
#         or a raw value · blank lines and # comments are not entries
#         a line is read as KEY=value ONLY if it starts with an identifier [A-Za-z_][A-Za-z0-9_]* followed by '=' ->
#         value = text after that first '=' · any other line is a raw value (the whole line) · outer spaces/quotes/CR trimmed
#         every rule only REMOVES characters at the edges of the line, so the searched value is always a substring of the
#         line: a raw secret that looks like KEY=value (ab=cd -> cd) can only over-match (FAIL), never be missed
#         the only unsafe case is a line whose value trims to EMPTY: KEY= · KEY="" · or a RAW secret that ends in '='
#         (abc123= reads as key abc123 with no value) -> round 8 finding 1: ANY empty value FAILS SEC-B (empty=0 required)
#         and nothing is ever dropped · write a raw secret that ends in '=' as X=<secret> · delete KEY= lines
#         NO length filter (round 7 finding 1): every value is searched, short ones included
#         pats prints one "v:<value>" line per entry (the prefix keeps empty values visible in $(...), which would strip
#         trailing empty lines) and returns 0 only if every stage succeeded (grep may be 1: only comments -> pats=0 -> FAIL)
#         the values are read BEFORE any scan, because SEC-B-META needs them before the first hit may print a path
pats() { grep -vE '^[[:space:]]*(#|$)' "$SECRETS_FILE" \
         | sed -E "s/^[[:space:]]*(export[[:space:]]+)?[A-Za-z_][A-Za-z0-9_]*[[:space:]]*=//
                   s/^[[:space:]]*[\"']?//; s/[\"']?[[:space:]]*\$//; s/^/v:/"
         local s="${PIPESTATUS[*]}"; [[ $s =~ ^[01]\ 0$ ]]; }
# vsplit: RAWP -> PATS (non-empty values, newline-separated) · N_PATS · N_EMPTY · N_BAD (line without the v: prefix)
#         word splitting on newline only, globbing off: memory only, no here-string · no line is empty thanks to v:
vsplit() { local IFS=$'\n' l; local -a L; set -f; L=($RAWP); set +f
  for l in "${L[@]}"; do
    if [[ $l != v:* ]]; then N_BAD=$((N_BAD + 1))
    elif [ -z "${l#v:}" ]; then N_EMPTY=$((N_EMPTY + 1))
    else PATS+=${PATS:+$'\n'}${l#v:}; N_PATS=$((N_PATS + 1)); fi
  done; }
PATS=; RAWP=; N_PATS=0; N_EMPTY=0; N_BAD=0; N_ENT=0; PATS_OK=0
if [ -n "${SECRETS_FILE:-}" ]; then
  if [ ! -r "$SECRETS_FILE" ]; then fail SEC-B "secrets-file-unreadable"
  elif ! RAWP=$(pats); then RAWP=; fail SEC-B "secrets-file read error"
  else
    vsplit; RAWP=
    N_ENT=$(grep -cvE '^[[:space:]]*(#|$)' "$SECRETS_FILE"); rc=$?   # grep -c: rc 0 <=> count > 0 · rc 1 <=> count 0
    if ! isnum "$N_ENT" || ! { [ "$rc" -eq 0 ] || { [ "$rc" -eq 1 ] && [ "$N_ENT" -eq 0 ]; }; }; then
      PATS=; fail SEC-B "entries rc=$rc (command error)"
    elif [ "$N_BAD" -ne 0 ] || [ $((N_PATS + N_EMPTY)) -ne "$N_ENT" ]; then
      PATS=; fail SEC-B-CTRL "pats=$N_PATS empty=$N_EMPTY bad=$N_BAD entries=$N_ENT (pats+empty must equal entries)"
    elif [ "$N_EMPTY" -ne 0 ]; then
      PATS=; fail SEC-B "empty=$N_EMPTY (every entry must hold a value: raw secret ending in '=' -> X=<secret>)"
      echo "  SEC-B pats=$N_PATS entries=$N_ENT empty=$N_EMPTY"
    elif [ "$N_PATS" -lt 1 ]; then PATS=; fail SEC-B "pats=0"
    else PATS_OK=1; fi
  fi
fi

# SEC-A-META · SEC-B-META (round 9 finding 1) · secrets in NAMES, which SEC-A/SEC-B never read (git grep searches blob content):
#   every path of every commit in REVS · every commit object (author, committer, message) · every ref name
#   A = token formats (SEC_RE) · B = SECRETS_FILE values (PATS) · paths come from ls-tree -z with NUL -> newline, so they are
#   the raw bytes (no C-quoting of " \ or non-ASCII that could split a value) · a value holds no newline, so a value inside a
#   name always stays on one line · names are piped, never stored, never printed: a hit prints only its kind and commit id
#   grep -c (not -q: -q stops early and SIGPIPEs the producer) · every stage is judged · the count must agree with grep's rc
#   SEC-META-CTRL proves the three streams are really read: hw/app/.env.example is a path of HEAD · HEAD has a committer
#   line · refs/heads/ appears among the ref names
mgrep() { if [ "$1" = A ]; then grep -c -a -E "$SEC_RE"; else grep -c -a -F -f <(printf '%s\n' "$PATS"); fi; }
# mjudge "$RES" "<highest allowed code of each stage>" -> MN = count · returns 1 on any command error (MN=0 then)
mjudge() { rcsplit "$1"; MN=0; rcok "$2" && isnum "$OUT" || return 1
  local g=${RCS##* }
  { [ "$g" -eq 0 ] && [ "$OUT" -gt 0 ]; } || { [ "$g" -eq 1 ] && [ "$OUT" -eq 0 ]; } || return 1
  MN=$OUT; }
META_A=no; META_B=no
meta() { # $1 = A or B -> "SEC-<1>-META PASS n=0 commits=<K>" and META_<1>=ok · or FAIL + "  hit: <kind> <commit>" lines
  local c res n=0 e=0 h=
  for c in "${REVS[@]}"; do
    res=$(git ls-tree -r -z --name-only "$c" | tr '\0' '\n' | mgrep "$1"; echo "__RC__ ${PIPESTATUS[*]}")
    if ! mjudge "$res" "0 0 1"; then e=$((e + 1)); elif [ "$MN" -gt 0 ]; then n=$((n + 1)); h+="  hit: path-name $c"$'\n'; fi
    res=$(git cat-file commit "$c" | mgrep "$1"; echo "__RC__ ${PIPESTATUS[*]}")
    if ! mjudge "$res" "0 1"; then e=$((e + 1)); elif [ "$MN" -gt 0 ]; then n=$((n + 1)); h+="  hit: commit-object $c"$'\n'; fi
  done
  res=$(git for-each-ref --format='%(refname)' | mgrep "$1"; echo "__RC__ ${PIPESTATUS[*]}")
  if ! mjudge "$res" "0 1"; then e=$((e + 1)); elif [ "$MN" -gt 0 ]; then n=$((n + 1)); h+="  hit: ref-name"$'\n'; fi
  if [ "$e" -ne 0 ]; then fail "SEC-$1-META" "errors=$e (command error)"
  elif [ "$n" -ne 0 ]; then fail "SEC-$1-META" "n=$n"; printf '%s' "$h"
  else pass "SEC-$1-META" "n=0 commits=${#REVS[@]}"; printf -v "META_$1" ok; fi; }
META_CTRL=ok
RES=$(git ls-tree -r -z --name-only HEAD | tr '\0' '\n' | grep -c -a -x -F 'hw/app/.env.example'; echo "__RC__ ${PIPESTATUS[*]}")
mjudge "$RES" "0 0 1" && [ "$MN" -ge 1 ] || { fail SEC-META-CTRL "path stream rc=$RCS n=$MN"; META_CTRL=no; }
RES=$(git cat-file commit HEAD | grep -c -a '^committer '; echo "__RC__ ${PIPESTATUS[*]}")
mjudge "$RES" "0 1" && [ "$MN" -ge 1 ] || { fail SEC-META-CTRL "commit stream rc=$RCS n=$MN"; META_CTRL=no; }
RES=$(git for-each-ref --format='%(refname)' | grep -c -a '^refs/heads/'; echo "__RC__ ${PIPESTATUS[*]}")
mjudge "$RES" "0 1" && [ "$MN" -ge 1 ] || { fail SEC-META-CTRL "ref stream rc=$RCS n=$MN"; META_CTRL=no; }
meta A
if [ "$PATS_OK" -eq 1 ]; then meta B
elif [ -z "${SECRETS_FILE:-}" ]; then echo "SEC-B-META SKIP (owner runs with SECRETS_FILE)"
else fail SEC-B-META "needs readable SECRETS_FILE with pats>=1"; fi
# PATHS (round 9 finding 2) · paths may be printed only when no name holds a token format NOR an owner secret value
#   run (1) has no SECRETS_FILE, so its output never holds a path · run (2) shows paths only if both name checks passed
#   the controls must pass too (a stream that was not really read proves nothing)
if [ "$META_CTRL" = ok ] && [ "$META_A" = ok ] && [ "$META_B" = ok ]; then SHOWP=1; echo "PATHS shown"
else SHOWP=0; echo "PATHS withheld (shown only after SEC-META-CTRL, SEC-A-META and SEC-B-META PASS)"; fi

# SEC-A · known token formats (SEC_RE) in every blob, text and binary
OUT=$(git grep -lE "$SEC_RE" "${REVS[@]}"); rc=$?
judge SEC-A "$rc" "$OUT"

# SEC-B · the owner's secret values (PATS, read above) in every blob, text and binary
if [ -z "${SECRETS_FILE:-}" ]; then echo "SEC-B SKIP (owner runs with SECRETS_FILE)"
elif [ "$PATS_OK" -eq 1 ]; then
  OUT=$(git grep -lF -f <(printf '%s\n' "$PATS") "${REVS[@]}"); rc=$?
  judge SEC-B "$rc" "$OUT"; echo "  SEC-B pats=$N_PATS entries=$N_ENT empty=$N_EMPTY"; fi

# SEC-C · forbidden tracked file names in any commit: .env (except .env.example) · Playwright storage state · key files
TREE=$(for c in "${REVS[@]}"; do git ls-tree -r --name-only "$c" || echo "__LS_TREE_ERROR__"; done | awk '!s[$0]++') \
  || fail SEC-C "tree rc=$? (command error)"   # pipefail: a failed awk makes the substitution fail
haserr "$TREE" && fail SEC-C "ls-tree error"
SECC_RE='(^|/)\.env(\.[^/]+)?$|storage-?state|(^|/)\.auth/|\.(key|pem|p12|pfx)$|(^|/)id_(rsa|ed25519|ecdsa)'
case $'\n'"$TREE"$'\n' in *$'\n'hw/app/.env.example$'\n'*) ;; *) fail SEC-C-CTRL "hw/app/.env.example not in tree" ;; esac
printf 'hw/app/.env\n' | grep -qiE "$SECC_RE" || fail SEC-C-CTRL "regex did not match control"
# all stages are judged: printf 0 · stage 2 (name filter) <= 1 · stage 3 (drop .env.example) <= 1, else FAIL "rc=<c1> <c2> <c3>"
# TREE holds names, so it is piped with printf, never a here-string (round 9) · hits print paths only when SHOWP=1
RES=$(printf '%s\n' "$TREE" | grep -iE "$SECC_RE" | grep -vE '(^|/)\.env\.example$'; echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"
if ! rcok "0 1 1"; then fail SEC-C "rc=$RCS (command error)"
elif [ -n "$OUT" ]; then fail SEC-C "n=$(nlines "$OUT")"; hits "$OUT" 0
else pass SEC-C "n=0 files=$(nlines "$TREE")"; fi

# SEC-D · literal values assigned to secret variables (text and binary, -a) must be the mock values of .env.example
#         or local integration-test fixtures · values are deduplicated and classified inside awk (memory) and only counted
KEYS='AI_API_KEY|HF_TOKEN|VAST_API_KEY|GH_TOKEN|GITHUB_TOKEN|SESSION_SECRET|POSTGRES_PASSWORD'
SECD_RE="($KEYS)[\"']?[[:space:]]*[:=]-?[[:space:]]*[\"']?[A-Za-z0-9_.-]{8,}"
ALLOW_RE='^(mock-only-not-a-secret|mock-only-session-secret-not-for-gpu-mode|receiptrush-local-only|integration-[a-z-]+)$'
RES=$(git grep -h -a -o -E "$SECD_RE" "${REVS[@]}" \
      | awk -v allow="$ALLOW_RE" '{ sub(/^[A-Z_]+["\047]?[[:space:]]*[:=]-?[[:space:]]*["\047]?/, "")
                                    if (s[$0]++) next; u++; if ($0 ~ allow) a++; else d++
                                    if ($0 == "mock-only-not-a-secret") c = 1 }
                                  END { printf "%d %d %d\n", u, d, c }'
      echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"   # git grep <= 1 AND awk = 0 AND awk printed exactly 3 numbers
if ! rcok "1 0" || ! [[ $OUT =~ ^[0-9]+\ [0-9]+\ [0-9]+$ ]]; then fail SEC-D "rc=$RCS (command error)"
else
  read -r D_U D_BAD D_CTRL <<< "$OUT"
  [ "$D_CTRL" = 1 ] || fail SEC-D-CTRL "mock AI_API_KEY of .env.example not found"
  if [ "$D_BAD" -gt 0 ]; then fail SEC-D "n=$D_BAD"; else pass SEC-D "n=0 values=$D_U"; fi
fi

# SEC-E · containers whose content git grep cannot see (compressed archives, office/PDF, model/data dumps) and Git LFS
#         pointers are forbidden in every commit (adapter.tar.gz belongs to Release hw-final, checked by SEC-G)
SECE_RE='\.(zip|gz|tgz|tar|bz2|xz|zst|7z|rar|jar|whl|docx|xlsx|pptx|odt|ods|odp|pdf|npz|npy|pt|pth|ckpt|bin|safetensors|pkl|pickle|parquet|arrow|sqlite|db|dump)$'
printf 'adapter.tar.gz\n' | grep -qiE "$SECE_RE" || fail SEC-E-CTRL "regex did not match control"
RES=$(printf '%s\n' "$TREE" | grep -iE "$SECE_RE"; echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"
if ! rcok "0 1"; then fail SEC-E "rc=$RCS (command error)"
elif [ -n "$OUT" ]; then fail SEC-E "n=$(nlines "$OUT")"; hits "$OUT" 0
else pass SEC-E "n=0"; fi
# the pattern is written with [.] so this script and TEST-PLAN.md do not match it themselves (round 6: -F literal self-matched)
OUT=$(git grep -lE '^version https://git-lfs[.]github[.]com/spec/' "${REVS[@]}"); rc=$?
judge SEC-E-LFS "$rc" "$OUT"

# SEC-F · PNG compressed text chunks (zTXt, compressed iTXt) would hide text from SEC-A/B/D -> forbidden
#         every PNG blob of every commit is parsed in memory from git cat-file --batch; only counts are printed
PNG_PY='
import sys, struct
f = sys.stdin.buffer; png = bad = err = 0
while True:
    h = f.readline()
    if not h: break
    p = h.split()
    if len(p) != 3 or p[1] != b"blob": err += 1; break
    data = f.read(int(p[2])); f.read(1)
    if data[:8] != b"\x89PNG\r\n\x1a\n": err += 1; continue
    png += 1; i = 8; hit = False
    while i + 8 <= len(data):
        n, t = struct.unpack(">I4s", data[i:i+8])
        if t == b"zTXt": hit = True
        if t == b"iTXt":
            body = data[i+8:i+8+n]; k = body.find(b"\0")
            if k >= 0 and k + 1 < len(body) and body[k+1] == 1: hit = True
        if t == b"IEND": break
        i += 12 + n
    bad += hit
print(png, bad, err)
'
RES=$(git rev-list --all --objects | awk 'tolower($0) ~ /\.png$/ { print $1 }' | awk '!s[$0]++' \
      | git cat-file --batch | python3 -I -c "$PNG_PY"; echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"   # all 5 stages must exit 0 and python3 must print exactly 3 numbers
if ! rcok "0 0 0 0 0" || ! [[ $OUT =~ ^[0-9]+\ [0-9]+\ [0-9]+$ ]]; then fail SEC-F "rc=$RCS (command error)"
elif ! read -r F_PNG F_BAD F_ERR <<< "$OUT"; then fail SEC-F "read"
elif [ "$F_PNG" -lt 1 ]; then fail SEC-F-CTRL "png=0 (no PNG parsed)"
elif [ "$F_BAD" -gt 0 ] || [ "$F_ERR" -gt 0 ]; then fail SEC-F "n=$F_BAD err=$F_ERR png=$F_PNG"
else pass SEC-F "n=0 png=$F_PNG"; fi

# SEC-G · Release asset adapter.tar.gz (owner only, together with SECRETS_FILE) · streamed with tar -O, never extracted to disk
#         every command is judged by its own exit code (round 5 finding 1): tar -t / tar -x must exit 0 · each grep must exit
#         0 or 1 (2 = error) · grep -c must print a number, and rc 0 <=> count > 0 · any other state = FAIL "<check> ... rc=..."
#         positive controls (SEC-G-CTRL): >= 1 member · a member named adapter_config.json · its "peft_type" key is counted
#         >= 1 in the decompressed stream (proves tar really decompressed member content and grep really read it)
#         "SEC-G PASS" is printed only when no SEC-G or SEC-G-CTRL check failed
#         member NAMES are checked too (round 9 finding 1): token formats and SECRETS_FILE values · names are listed raw
#         (GNU tar --quoting-style=literal) and piped, never put in a here-string · SEC-G never prints a member name
tcount() { { tar -xOzf "$RELEASE_ASSET" | grep -ca "$@"; echo "${PIPESTATUS[0]} ${PIPESTATUS[1]}"; } 2>/dev/null | paste -sd' ' -; }
tcheck() { # $1 check name  $2 output of tcount ("<count> <tar rc> <grep rc>") -> TN = count, or FAIL and return 1
  TN=
  if ! [[ $2 =~ ^([0-9]+)\ ([0-9]+)\ ([0-9]+)$ ]]; then fail SEC-G "$1 no-count rc=${2//[^0-9 ]/}"; return 1; fi
  local n=${BASH_REMATCH[1]} t=${BASH_REMATCH[2]} g=${BASH_REMATCH[3]}
  if [ "$t" -ne 0 ]; then fail SEC-G "$1 tar -x rc=$t"; return 1; fi
  if ! { [ "$g" -eq 0 ] && [ "$n" -gt 0 ]; } && ! { [ "$g" -eq 1 ] && [ "$n" -eq 0 ]; }; then fail SEC-G "$1 grep rc=$g"; return 1; fi
  TN=$n
}
if [ -n "${RELEASE_ASSET:-}" ]; then
  F0=$FAIL; FAIL=0
  if [ ! -r "$RELEASE_ASSET" ]; then fail SEC-G "asset-unreadable"
  elif [ "$PATS_OK" -ne 1 ]; then fail SEC-G "needs readable SECRETS_FILE with pats>=1"
  else
    NAMES=$(tar --quoting-style=literal -tzf "$RELEASE_ASSET" 2>/dev/null); rc=$?
    if [ "$rc" -ne 0 ] || [ -z "$NAMES" ]; then fail SEC-G "tar -t rc=$rc members=$(nlines "$NAMES")"
    else
      RES=$(printf '%s\n' "$NAMES" | grep -iE "$SECC_RE" | grep -vE '(^|/)\.env\.example$'; echo "__RC__ ${PIPESTATUS[*]}")
      rcsplit "$RES"
      if ! rcok "0 1 1"; then fail SEC-G "names grep rc=$RCS"
      elif [ -n "$OUT" ]; then fail SEC-G "forbidden-names n=$(nlines "$OUT")"; fi   # count only, never the names
      for m in A B; do   # A = token formats · B = secret values (PATS_OK=1 is guaranteed here)
        RES=$(printf '%s\n' "$NAMES" | mgrep "$m"; echo "__RC__ ${PIPESTATUS[*]}")
        if ! mjudge "$RES" "0 1"; then fail SEC-G "member-name-$m rc=$RCS (command error)"
        elif [ "$MN" -gt 0 ]; then fail SEC-G "member-name-$m n=$MN"; fi
      done
      RES=$(printf '%s\n' "$NAMES" | grep -c -E '(^|/)adapter_config\.json$'; echo "__RC__ ${PIPESTATUS[*]}")
      mjudge "$RES" "0 1" && [ "$MN" -ge 1 ] || fail SEC-G-CTRL "adapter_config.json member rc=$RCS"
      tcheck control "$(tcount -F '"peft_type"')" && { [ "$TN" -ge 1 ] || fail SEC-G-CTRL "peft_type n=0 (member content not read)"; }
      tcheck token-format "$(tcount -E "$SEC_RE")" && { [ "$TN" -eq 0 ] || fail SEC-G "token-format n=$TN"; }
      tcheck secret-value "$(tcount -F -f <(printf '%s\n' "$PATS"))" && { [ "$TN" -eq 0 ] || fail SEC-G "secret-value n=$TN"; }
    fi
  fi
  [ "$FAIL" -eq 0 ] && pass SEC-G "n=0 members=$(nlines "$NAMES")"
  FAIL=$((FAIL | F0))
else echo "SEC-G SKIP (owner runs with RELEASE_ASSET)"; fi

# MEDIA · pixels of images/video cannot be text-scanned -> lists for TC-SEC-1 step (3)
#         unit = blob (one content version), taken from git ls-tree of EVERY commit in REVS (all refs), so every version
#         of every media path is listed: edited, deleted, and other-branch versions too · one line per distinct blob
#         every blob lands in exactly ONE of two lists (review + skip = blobs, checked by MEDIA-CTRL):
#         "  media: <blob> <commit> <path>"      -> viewed by eye in step (3): every png/jpg/jpeg/webp blob (whole image)
#                                                  except unsampled timelapse frames · every gif/mp4/webm blob (5 frames)
#         "  media-skip: <blob> <commit> <path>" -> NOT viewed: timelapse/frames/<phase>_<n>.jpg whose n is not 1, 11, 21, ...
#                                                  and not the highest n of its phase (declared outside the visual review)
#         git rev-parse <commit>:<path> = <blob> on every line · open with git cat-file blob <blob>
ALL=$(for c in "${REVS[@]}"; do
        git -c core.quotePath=false ls-tree -r "$c" | awk -v c="$c" -F'\t' '
          { split($1, m, " "); p = tolower($2) }
          m[2] == "blob" && p ~ /[.](png|jpe?g|gif|webp|mp4|webm)$/ { print m[3] "\t" c "\t" $2 }'
        [ "${PIPESTATUS[*]}" = "0 0" ] || echo "__LS_TREE_ERROR__"   # ls-tree AND awk of this commit
      done | awk -F'\t' '!s[$1 FS $3]++') \
  || fail MEDIA "list rc=$? (command error)"   # pipefail: the dedup awk is judged too · one commit per (blob, path)
haserr "$ALL" && fail MEDIA "ls-tree error"
# every later stage is judged with rcsplit/rcok (round 6) · a failed stage prints "MEDIA FAIL <what> rc=<codes>"
RES=$(printf '%s\n' "$ALL" | grep -vE '^(__LS_TREE_ERROR__)?$' | awk -F'\t' '
  { line[NR] = $0; p = $3 }
  p ~ /timelapse\/frames\/[a-z]+_[0-9]+[.]jpg$/ {
    ph = p; sub(/_[0-9]+[.]jpg$/, "", ph); n = p; sub(/.*_/, "", n); sub(/[.]jpg$/, "", n); n += 0
    fr[NR] = ph; num[NR] = n; if (n > mx[ph]) mx[ph] = n }
  END { for (i = 1; i <= NR; i++)
          print ((!(i in fr) || num[i] % 10 == 1 || num[i] == mx[fr[i]]) ? "R" : "S") "\t" line[i] }' \
  | sort -t$'\t' -k1,1 -k4,4 -k3,3 | awk -F'\t' '!s[$2]++'; echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"; rcok "0 1 0 0 0" || fail MEDIA "lists rc=$RCS (command error)"
LISTS=$OUT   # one line per distinct blob · a blob seen at a reviewed path is reviewed
pick() { # $1 = R (review) or S (skip) -> PICK = "<blob>\t<commit>\t<path>" lines of that list
  local res; res=$(printf '%s\n' "$LISTS" | awk -F'\t' -v k="$1" '$1 == k { print $2 "\t" $3 "\t" $4 }'; echo "__RC__ ${PIPESTATUS[*]}")
  rcsplit "$res"; rcok "0 0" || fail MEDIA "pick $1 rc=$RCS (command error)"; PICK=$OUT; }
pick R; MEDIA=$PICK; pick S; SKIP=$PICK
RES=$(printf '%s\n' "$ALL" | awk -F'\t' 'NF == 3 { if (!($1 in b)) { b[$1]; nb++ }; if (!($3 in q)) { q[$3]; np++ } }
                                         END { printf "%d %d\n", nb, np }'; echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"; N_ALL=-1; N_PATHS=-1
if rcok "0 0" && [[ $OUT =~ ^[0-9]+\ [0-9]+$ ]]; then read -r N_ALL N_PATHS <<< "$OUT"; else fail MEDIA "count rc=$RCS (command error)"; fi
N_REVIEW=$(nlines "$MEDIA"); N_SKIP=$(nlines "$SKIP")
isnum "$N_REVIEW" && isnum "$N_SKIP" || { fail MEDIA "count lines"; N_REVIEW=0; N_SKIP=-1; }
echo "MEDIA review=$N_REVIEW skip=$N_SKIP blobs=$N_ALL paths=$N_PATHS"
[ "$N_REVIEW" -ge 1 ] || fail MEDIA-CTRL "review=0 (PRE-2 found a PNG, so the list cannot be empty)"
[ $((N_REVIEW + N_SKIP)) -eq "$N_ALL" ] || fail MEDIA-CTRL "review+skip=$((N_REVIEW + N_SKIP)) blobs=$N_ALL"
# the path column follows the PATHS rule: "[path withheld]" unless SHOWP=1 (run (3) reads run (2), which must show paths)
if [ -n "$MEDIA" ]; then printf '%s\n' "$MEDIA" | awk -F'\t' -v s="$SHOWP" '{ print "  media: " $1 " " $2 " " (s == 1 ? $3 : "[path withheld]") }' || fail MEDIA "print rc=$?"; fi
if [ -n "$SKIP" ]; then printf '%s\n' "$SKIP" | awk -F'\t' -v s="$SHOWP" '{ print "  media-skip: " $1 " " $2 " " (s == 1 ? $3 : "[path withheld]") }' || fail MEDIA "print rc=$?"; fi

if [ "$FAIL" -ne 0 ]; then echo "TC-SEC-1 FAIL"; exit 1
elif [ -z "${SECRETS_FILE:-}" ] || [ -z "${RELEASE_ASSET:-}" ]; then echo "TC-SEC-1 INCOMPLETE (SEC-B/SEC-G pending)"; exit 3
else echo "TC-SEC-1 PASS"; exit 0; fi
```

**ลำดับการรันและขอบเขต commit ของ TC-SEC-1 (แก้ตามผลตรวจไขว้รอบ 4 ข้อ 1 และรอบ 5 ข้อ 2):** ผลตรวจต้องบันทึกอยู่ใน repo แต่ commit ที่บันทึกผลเกิดหลังการค้นเสมอ จึงแยกเป็น 2 commit ที่ระบุตัวได้ คือ `C` (commit ที่ถูกค้น) และ `R` (commit บันทึกผล ซึ่งเป็นลูกของ `C` โดยตรง) · **B14 ไม่ push ในขั้นใดเลย** · การ push เป็นของเจ้าของงานหลัง `R` ผ่านการตรวจ และไม่สร้าง commit ใหม่ · **ไม่ลบหรือแก้อะไรใน repo ทำงาน** (ไม่มี `git branch -D` · `git stash clear`/`drop` · `reset` · `--prune` ในขั้นใด): ขั้น (0) สร้าง **scan clone** `$SCAN` ใหม่ที่มีเฉพาะ ref ที่จะส่ง แล้วขั้น (1)–(6) ทำใน `$SCAN` · branch ทดลองและ stash ของ repo ทำงานยังอยู่ครบ เพียงไม่ถูกคัดลอก จึงไม่ถูกส่งและไม่อยู่ในชุดที่ค้น

| ขั้น | ผู้ทำ | สิ่งที่ทำ | ผลที่ต้องได้ |
|---|---|---|---|
| (0) แช่แข็ง | เจ้าของงาน (รอบซ้อมของ B14 รันได้โดยไม่ตั้ง `REMOTE`) | หลังทำลายเครื่องเช่าแล้ว (ไม่มี push เข้า `evidence-live` อีก) · commit งานที่จะส่งทั้งหมดลง `main` ของ repo ทำงาน รวม `hw/test/TEST-REPORT.md` ที่มีผล TC อื่นครบแล้ว (แถว TC-SEC-1 ในตารางผลเขียนว่า `ดูหัวข้อ TC-SEC-1 result`) · ที่รากของ repo ทำงาน: `SCAN=/tmp/rr-scan REMOTE=origin bash hw/test/e2e/prep-clone.sh; echo $?` (บล็อก **PREP-CLONE** · `REMOTE` = ชื่อ remote ของ GitHub · รอบส่งจริงต้องตั้ง `REMOTE` ถ้า repo มี remote แล้ว) · `C` = ค่า `C=` ในบรรทัด `PREP PASS` | exit `0` · บรรทัดสุดท้าย `PREP PASS C=<40 hex> refs=<n>` · ตั้งแต่ขั้นนี้ห้ามมี commit ใหม่ใน ref ใดของ `$SCAN` และของ GitHub นอกจาก `R` ของขั้น (4) |
| (1) | B14 | `cd "$SCAN"` · `bash hw/test/e2e/sec-check.sh > /tmp/sec-check-1.txt; echo $?` | ตามเกณฑ์ (1) ของ TC-SEC-1 |
| (2) | เจ้าของงาน | ใน `$SCAN`: `SECRETS_FILE=<…> RELEASE_ASSET=<…> bash hw/test/e2e/sec-check.sh > /tmp/sec-check-2.txt; echo $?` · ถ้ามี `SEC-A-META FAIL` หรือ `SEC-B-META FAIL` (ความลับอยู่ในชื่อ path · ข้อความ commit · ชื่อ ref) = Critical: หยุด ไม่ทำขั้น (3)–(6) · ยกเลิก key นั้น · แก้ประวัติใน repo ทำงาน แล้วเริ่มใหม่ที่ (0) (ไฟล์ `/tmp/sec-check-*.txt` ไม่มีชื่อเหล่านั้นเพราะ path ถูก withheld) | ตามเกณฑ์ (2) |
| (3) | B14 | ใน `$SCAN`: บล็อก **MEDIA-OPEN** อ่าน `/tmp/sec-check-2.txt` · ตรวจด้วยตาทุก blob ในบรรทัด `media:` · ลบ `$REVIEW_DIR` | ตามเกณฑ์ (3) |
| (4) บันทึก | B14 | ใน `$SCAN`: เพิ่มเนื้อหาตามแม่แบบ **REC-TEMPLATE** ลง `hw/test/TEST-REPORT.md` (ไม่แก้บรรทัดอื่นของไฟล์) · `git add hw/test/TEST-REPORT.md && git commit` (ไม่ใช้ `--amend`) · `R` = `git rev-parse HEAD` | `git rev-parse HEAD^` = `C` |
| (5) ตรวจ `R` | B14 | ใน `$SCAN` ที่ `R`: รัน `bash hw/test/e2e/media-table.sh` และ `SEC_OUT1=/tmp/sec-check-1.txt SEC_OUT2=/tmp/sec-check-2.txt bash hw/test/e2e/rec-diff.sh` · จากนั้นลบไฟล์ `/tmp/sec-check-*.txt` (เป็นผลลัพธ์ที่คัดลงรายงานแล้ว) | ตามเกณฑ์ (4) |
| (6) ส่ง | เจ้าของงาน (นอกขอบเขตของ B14) | จาก `$SCAN`: `git push origin main` (branch อื่นใน `$SCAN` คัดมาจาก GitHub ที่ commit เดิม จึงไม่มีอะไรต้อง push) · `git tag hw-final "$R" && git push origin hw-final` (lightweight tag) · Release `hw-final` แนบ `adapter.tar.gz` ไฟล์เดียวกับขั้น (2) (sha256 ตรงกับบรรทัด `head=` ของรายงาน) · ไม่สร้าง commit ใหม่ · นำ `R` กลับเข้า repo ทำงานแบบ fast-forward เท่านั้นได้: `git fetch "$SCAN" main && git merge --ff-only FETCH_HEAD` | — |
| (7) ตรวจหลังส่ง | เจ้าของงาน หรือผู้ตรวจคนใดก็ได้ | `git clone <repo> && cd <repo> && git fetch --all --tags` · checkout `main` · รัน `media-table.sh` และ `rec-diff.sh` (ไม่มีไฟล์ `/tmp` จึงได้ `REC-DIFF verbatim SKIP`) · ผ่านแล้วเก็บหรือลบ `$SCAN` ได้ (เป็นสำเนา ทุก commit อยู่บน GitHub แล้ว) | ตามเกณฑ์ (5) = สิ่งที่อยู่บน GitHub คือชุด commit ที่ถูกค้น + `R` พอดี |

**PREP-CLONE** (TC-SEC-1 ขั้น (0) · B14 คัดไปไว้ที่ `hw/test/e2e/prep-clone.sh` ตรงตัว · อ่าน repo ทำงานอย่างเดียว คำสั่งที่เขียนมีเพียง `git fetch` เข้า remote-tracking ref `refs/remotes/<REMOTE>/*` (ไม่ prune) และการสร้าง `$SCAN` ใหม่ · ถ้า `$SCAN` มีอยู่แล้วสคริปต์หยุดโดยไม่แตะ)

```bash
# PREP-CLONE · TC-SEC-1 (0) · run at the root of the owner's working repo, after the rented machine is destroyed
# builds a NEW scan clone holding exactly the refs to be submitted; the working repo is only read: no branch is deleted,
# no stash entry is dropped, nothing is reset, rewritten or pruned (round 5 finding 2) · local branches other than main
# and the stash are simply not copied (not submitted, not scanned) · only objects reachable from the copied refs are fetched
# refs copied: local main + every branch that exists on GitHub now (ls-remote) · GitHub must have no tags yet
# usage: SCAN=<new path> [REMOTE=<GitHub remote name>] bash hw/test/e2e/prep-clone.sh   (no REMOTE: main only, rehearsal)
# PASS: last line "PREP PASS C=<40 hex> refs=<n>" and exit 0 · then steps (1)-(6) run inside $SCAN
set -u -o pipefail
export LC_ALL=C
die() { echo "PREP FAIL $1"; exit 1; }
SRC=$(git rev-parse --show-toplevel 2>/dev/null) || die "not-a-git-repo"
{ [ -n "${SCAN:-}" ] && [ ! -e "$SCAN" ]; } || die "SCAN must name a path that does not exist yet"
ST=$(git -C "$SRC" status --porcelain) || die "status"
[ -z "$ST" ] || die "uncommitted or untracked files n=$(printf '%s\n' "$ST" | wc -l) (commit what is submitted first)"
MAIN=$(git -C "$SRC" rev-parse -q --verify refs/heads/main) || die "no local branch main"
SPECS=("+refs/heads/main:refs/heads/main")
if [ -n "${REMOTE:-}" ]; then
  RH=$(git -C "$SRC" ls-remote --heads "$REMOTE") || die "ls-remote --heads $REMOTE"
  RT=$(git -C "$SRC" ls-remote --tags "$REMOTE") || die "ls-remote --tags $REMOTE"
  [ -z "$RT" ] || die "remote tags n=$(printf '%s\n' "$RT" | wc -l) (hw-final is created in step (6) only)"
  git -C "$SRC" fetch -q --no-tags "$REMOTE" "+refs/heads/*:refs/remotes/$REMOTE/*" || die "fetch $REMOTE"
  while read -r h r; do
    [ -n "$h" ] || continue
    b=${r#refs/heads/}
    [ "$(git -C "$SRC" rev-parse -q --verify "refs/remotes/$REMOTE/$b")" = "$h" ] || die "remote branch moved: $b"
    if [ "$b" = main ]; then git -C "$SRC" merge-base --is-ancestor "$h" "$MAIN" || die "local main does not contain $REMOTE/main"
    else SPECS+=("+refs/remotes/$REMOTE/$b:refs/heads/$b"); fi
  done <<< "$RH"
fi
git init -q --initial-branch=prep-unborn "$SCAN" || die "init"
git -C "$SCAN" fetch -q --no-tags "$SRC" "${SPECS[@]}" || die "fetch into scan clone"
git -C "$SCAN" checkout -q main || die "checkout main"
for k in user.name user.email; do v=$(git -C "$SRC" config "$k") && git -C "$SCAN" config "$k" "$v"; done
if [ -n "${REMOTE:-}" ]; then
  URL=$(git -C "$SRC" remote get-url "$REMOTE") && git -C "$SCAN" remote add origin "$URL" || die "remote add"
fi
REFS=$(git -C "$SCAN" for-each-ref --format='%(refname)') || die "for-each-ref"
# "<count> <printf rc> <grep rc>" from one pipeline (round 6: a failed grep -c must not read as a count)
N_OTHER=$({ printf '%s\n' "$REFS" | grep -cv '^refs/heads/'; echo "${PIPESTATUS[*]}"; } | paste -sd' ' -)
[ "$N_OTHER" = "0 0 1" ] || die "non-branch refs or grep error: $N_OTHER"   # count 0 <=> grep -c rc 1
N_REFS=$({ printf '%s\n' "$REFS" | grep -c .; echo "${PIPESTATUS[*]}"; } | paste -sd' ' -)
[[ $N_REFS =~ ^([0-9]+)\ 0\ 0$ ]] && N_REFS=${BASH_REMATCH[1]} || die "refs count error: $N_REFS"
[ "$N_REFS" -eq "${#SPECS[@]}" ] || die "refs=$N_REFS expected=${#SPECS[@]}"
[ "$(git -C "$SCAN" rev-parse HEAD)" = "$MAIN" ] || die "scan HEAD is not the working repo main"
ST2=$(git -C "$SCAN" status --porcelain) || die "scan status"   # a failed status must not read as "clean"
[ -z "$ST2" ] || die "scan clone not clean"
echo "PREP PASS C=$MAIN refs=$N_REFS"
```

**ขอบเขต commit ที่ตรวจ:** SEC-CHECK ค้น **ทุก commit ใน `git rev-list --all` ณ `C`** (`head=` ของ (1) และ (2) = `C` · `set=` = git hash ของรายชื่อ commit ที่ค้นทั้งหมดเรียงลำดับ ใช้ระบุชุด commit ที่ค้นรวม branch `evidence-live` ที่ไม่อยู่ในประวัติของ `main`) · commit `R` ไม่ถูกค้นด้วย SEC-CHECK แต่ถูกตรวจด้วย **REC-DIFF** ซึ่งพิสูจน์ว่า (ก) `R` มี parent เดียวคือ `C` (ข) `git rev-list --all` ตอนตรวจ = ชุดที่ค้น (`set=` เดียวกัน) + `R` เท่านั้น จึงไม่มี commit อื่นใน branch · tag · remote ref ใดเพิ่มหลังการค้น (ค) `R` แก้ไฟล์เดียวคือ `hw/test/TEST-REPORT.md` (ง) tag ทุกตัวเป็น lightweight (ข้อความของ annotated tag ไม่ถูกค้น) (จ) บล็อกผลลัพธ์ทั้ง 2 บล็อกในรายงานมี `head=` = `C` และ (ขั้น (5)) ตรงกับไฟล์ `/tmp` ทุกไบต์ (ฉ) **ทุกบรรทัดที่ `R` เพิ่ม** ตรงรูปแบบในรายการปิดของ REC-DIFF (หัวข้อคงที่ · รั้วโค้ด · บรรทัดผลของ SEC-CHECK ที่เป็น PASS/SKIP พร้อมตัวเลข · hex ของ commit/blob ที่มีอยู่จริง · path ที่มีอยู่จริงใน commit นั้น · คำคงที่ `ทั้งภาพ` `0,25,50,75,100` `ไม่พบ` `พบ`) จึงไม่มีช่องให้ข้อความอิสระ (เช่น token ที่พิมพ์ผิดลงรายงาน) เข้ามาใน `R` · ถ้ามี commit ใหม่หลัง `C` นอกจาก `R` (เช่น แก้รายงานรอบสอง หรือมี push เข้า `evidence-live` เพิ่ม) REC-DIFF FAIL และต้องเริ่มใหม่ที่ขั้น (0) · **ห้ามคัดลอกค่าที่พบลงรายงาน** · ถ้าพบ = Critical ต้องยกเลิก key นั้นทันทีและล้างประวัติก่อนส่ง

**REC-TEMPLATE** (สิ่งที่ `R` เพิ่มลง `hw/test/TEST-REPORT.md` ทั้งหมด · `<…>` แทนด้วยค่าจริง · บรรทัดนอกแม่แบบทำให้ REC-DIFF FAIL · ตารางไม่ใส่ backtick · 1 แถวต่อ 1 บรรทัด `media:` ของ (2) · คัด `blob` `commit` `path` จากบรรทัดนั้น)

````text
### TC-SEC-1 result

head=<C 40 hex> · exit (1)=<exit code ของ (1)> · exit (2)=<exit code ของ (2)> · adapter.tar.gz sha256=<sha256 64 hex ของไฟล์ที่ใช้ใน (2) = ไฟล์ใน Release hw-final>

```text
<stdout ทั้งหมดของ (1) ตรงตัว = /tmp/sec-check-1.txt>
```

```text
<stdout ทั้งหมดของ (2) ตรงตัว = /tmp/sec-check-2.txt>
```

### TC-SEC-1 media review

| blob | commit | path | เฟรมที่ดู | ผล |
|---|---|---|---|---|
| <blob> | <commit> | <path> | <ทั้งภาพ หรือ 0,25,50,75,100> | <ไม่พบ หรือ พบ> |
````

**ขั้น (3) ของ TC-SEC-1 · ขอบเขตการตรวจภาพด้วยตา (แก้ตามผลตรวจไขว้รอบ 3 และรอบ 4 ข้อ 3 · ระบุเฉพาะสิ่งที่ตรวจจริง):** หน่วยคือ **blob** (เนื้อไฟล์ 1 รุ่น) ไม่ใช่ชื่อ path · รายการสร้างจาก `git ls-tree -r` ของ **ทุก commit ใน `git rev-list --all`** จึงรวมรุ่นที่ถูกแก้ ถูกลบ และอยู่เฉพาะ branch อื่น · blob เดียวกันที่อยู่หลาย path หรือหลาย commit นับครั้งเดียว · ทุก blob ของภาพ/วิดีโออยู่ใน **รายการใดรายการหนึ่งพอดี** (`review` + `skip` = `blobs` ตรวจโดย `MEDIA-CTRL`):

| รายการ | blob ที่อยู่ในรายการ | สิ่งที่ตรวจจริง | สิ่งที่ **ไม่ได้** ตรวจ |
|---|---|---|---|
| `  media: <blob> <commit> <path>` (`review=<N>`) | ทุก blob ของ png/jpg/jpeg/webp ยกเว้นเฟรม timelapse ที่ไม่ถูกเลือก · ทุก blob ของ gif/mp4/webm · เฟรม timelapse `timelapse/frames/<phase>_<n>.jpg` ที่ `n` = 1, 11, 21, … หรือเลขสูงสุดของ phase (ทุก blob ของ path นั้น) | ภาพนิ่ง: ดูทั้งภาพที่ 100% · gif/mp4/webm: ดู 5 เฟรมที่ 0% 25% 50% 75% 100% ของความยาว | เฟรมของ gif/mp4/webm นอก 5 เฟรมนั้น |
| `  media-skip: <blob> <commit> <path>` (`skip=<S>`) | เฟรม timelapse ที่เหลือ (`n` ไม่ใช่ 1, 11, 21, … และไม่ใช่เลขสูงสุด) ที่ blob ไม่ปรากฏใน `media:` | — (ไม่เปิดดู) | พิกเซลทั้งภาพ |

ส่วนที่ไม่ได้ตรวจด้วยตายังผ่าน SEC-A · SEC-B · SEC-D (ไบต์ดิบรวม metadata) และ SEC-F (PNG) แล้ว แต่พิกเซลไม่ถูกตรวจ · TC-SEC-1 **ไม่อ้าง** ว่าภาพทุกพิกเซลถูกตรวจ · ความเสี่ยงที่เหลือและการรับมืออยู่ในหัวข้อ 10 · ตัวเลข `review=` `skip=` `blobs=` อยู่ในบล็อกผลของ (2) ใน `TEST-REPORT.md` · B14 คัดบล็อก MEDIA-OPEN · MEDIA-TABLE · REC-DIFF ไปไว้ที่ `hw/test/e2e/media-open.sh` · `hw/test/e2e/media-table.sh` · `hw/test/e2e/rec-diff.sh` ตรงตัว · ต้องมี `git` `ffmpeg` `ffprobe` (`/tmp/sec-check-2.txt` ไม่มีค่าความลับ เพราะสคริปต์ไม่พิมพ์ค่าที่พบ และพิมพ์ path เฉพาะหลัง `PATHS shown` · MEDIA-OPEN หยุดทันที `MEDIA-OPEN STOP …` exit `1` ถ้าผลของ (2) ไม่มีทั้งบรรทัด `PATHS shown` และ `TC-SEC-1 PASS`):

```bash
# MEDIA-OPEN · TC-SEC-1 (3) · needs git, ffmpeg, ffprobe · writes media bytes only (the same bytes already stored in .git/objects) outside the repo
# opens the "  media:" lines only ("  media-skip:" lines are not reviewed, see the scope table)
SEC_OUT=/tmp/sec-check-2.txt
# run (2) must have passed with paths shown (round 9): otherwise its media lines carry "[path withheld]" and nothing is opened
grep -qx 'PATHS shown' "$SEC_OUT" && grep -qx 'TC-SEC-1 PASS' "$SEC_OUT" || { echo "MEDIA-OPEN STOP run (2) is not PASS with PATHS shown"; exit 1; }
REVIEW_DIR=$(mktemp -d /tmp/sec-media.XXXXXX)
sed -n 's/^  media: //p' "$SEC_OUT" | while read -r b c p; do
  [ "$(git rev-parse "$c:$p")" = "$b" ] || echo "MISMATCH $b"          # PASS: never printed
  ext=${p##*.}; git cat-file blob "$b" > "$REVIEW_DIR/$b.${ext,,}" && [ -s "$REVIEW_DIR/$b.${ext,,}" ] \
    || { echo "MISMATCH $b cat-file"; rm -f "$REVIEW_DIR/$b.${ext,,}"; }    # PASS: never printed (a failed copy is not counted as opened)
done
echo "OPENED $(ls "$REVIEW_DIR" | wc -l) of $(sed -n 's/^MEDIA review=\([0-9]*\) .*/\1/p' "$SEC_OUT")"   # PASS: the two numbers are equal
# still image (png/jpg/jpeg/webp): open $REVIEW_DIR/<blob>.<ext> and view the whole image at 100 %
# gif/mp4/webm: extract the frames at 0 %, 25 %, 50 %, 75 %, 100 % of the duration and view each
for f in "$REVIEW_DIR"/*.gif "$REVIEW_DIR"/*.mp4 "$REVIEW_DIR"/*.webm; do
  [ -e "$f" ] || continue
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f") && [ -n "$d" ] || { echo "FRAME-ERROR $f duration"; continue; }
  for q in 0 25 50 75 100; do
    t=$(awk -v d="$d" -v q="$q" 'BEGIN { t = d * q / 100; if (q == 100) t = d - 0.05; if (t < 0) t = 0; print t }')
    ffmpeg -v error -y -ss "$t" -i "$f" -frames:v 1 "${f%.*}_q$q.png" && [ -s "${f%.*}_q$q.png" ] || echo "FRAME-ERROR $f q=$q"
  done
done   # PASS: no MISMATCH and no FRAME-ERROR line (a FRAME-ERROR blob cannot be marked ไม่พบ; fix the tool and rerun)
# after the table is written: rm -rf "$REVIEW_DIR"
```

ตาราง media review: `เฟรมที่ดู` = `ทั้งภาพ` สำหรับ png/jpg/jpeg/webp และ `0,25,50,75,100` สำหรับ gif/mp4/webm · `ผล` = `ไม่พบ` (ไม่เห็น key · token · รหัสผ่าน · ค่า cookie ที่อ่านออก) หรือ `พบ` · ตรวจตารางด้วย **MEDIA-TABLE** (อ่านเฉพาะ `TEST-REPORT.md` และ git จึงรันซ้ำได้ใน clone ใดก็ได้ · เทียบชุด `blob path` เพราะ `commit` ในตารางเป็น commit ใดก็ได้ที่มี blob นั้นที่ path นั้น ซึ่งตรวจด้วย `git rev-parse`):

```bash
# MEDIA-TABLE · TC-SEC-1 (5) and (7) · run at repo root · reads hw/test/TEST-REPORT.md and git only
# PASS: last line "MEDIA-TABLE PASS rows=<N>" and exit 0
set -u -o pipefail
export LC_ALL=C
REPORT=hw/test/TEST-REPORT.md; BAD=0
sect() { awk -v h="### TC-SEC-1 $1" '$0 == h { f = 1; next } f && /^#/ { f = 0 } f' "$REPORT"; }
block() { sect result | awk -v k="$1" '/^```/ { if (inb) inb = 0; else { n++; inb = 1 }; next } inb && n == k'; }
OUT2=$(block 2)                                                      # stdout of run (2) as recorded in the report
N_EXP=$(sed -n 's/^MEDIA review=\([0-9][0-9]*\) .*/\1/p' <<< "$OUT2")
EXP=$(sed -n 's/^  media: \([0-9a-f]*\) [0-9a-f]* /\1 /p' <<< "$OUT2" | sort)   # "blob path"
ROWS=$(sect "media review" | grep -E '^[|] *[0-9a-f]{40} *[|]' \
       | awk -F'|' '{ for (i = 2; i <= 6; i++) { gsub(/^ +| +$/, "", $i) } print $2 "\t" $3 "\t" $4 "\t" $5 "\t" $6 }')
N_ROWS=$(printf '%s' "$ROWS" | grep -c .)
[ -n "$N_EXP" ] && [ "$N_EXP" -ge 1 ] && [ "$N_ROWS" -eq "$N_EXP" ] || { echo "MEDIA-TABLE FAIL rows=$N_ROWS expected=${N_EXP:-none}"; BAD=1; }
GOT=$(printf '%s\n' "$ROWS" | awk -F'\t' 'NF { print $1 " " $3 }' | sort)
[ "$GOT" = "$EXP" ] || { echo "MEDIA-TABLE FAIL set-differs"; diff <(printf '%s\n' "$EXP") <(printf '%s\n' "$GOT") | sed 's/^/  /'; BAD=1; }
CHK=$(printf '%s\n' "$ROWS" | awk -F'\t' 'NF {
    e = tolower($3); sub(/.*[.]/, "", e); want = (e ~ /^(gif|mp4|webm)$/) ? "0,25,50,75,100" : "ทั้งภาพ"
    if ($4 != want) print "MEDIA-TABLE FAIL frames " $1
    if ($5 != "ไม่พบ") print "MEDIA-TABLE FAIL result " $1 }
    END { print "__END__ " NR }'; echo "__RC__ ${PIPESTATUS[*]}")   # awk must exit 0 and reach END (round 6)
[[ ${CHK##*$'\n'} == "__RC__ 0 0" ]] && grep -qx "__END__ $(printf '%s\n' "$ROWS" | wc -l)" <<< "$CHK" \
  || { echo "MEDIA-TABLE FAIL check rc=${CHK##*__RC__ }"; BAD=1; }
case $CHK in *"MEDIA-TABLE FAIL "*) printf '%s\n' "$CHK" | grep '^MEDIA-TABLE FAIL '; BAD=1 ;; esac   # case: cannot fail
while IFS=$'\t' read -r b c p _; do
  [ -n "$b" ] && [ "$(git rev-parse -q --verify "$c:$p" 2>/dev/null)" != "$b" ] && { echo "MEDIA-TABLE FAIL location $b"; BAD=1; }
done <<< "$ROWS"
[ "$BAD" -eq 0 ] && echo "MEDIA-TABLE PASS rows=$N_ROWS" || { echo "MEDIA-TABLE FAIL"; exit 1; }
```

**REC-DIFF** (TC-SEC-1 ขั้น (5) และ (7) · ตรวจ commit `R` ตามข้อ (ก)–(ฉ) ข้างบน · ไม่พิมพ์เนื้อหาของบรรทัดใด พิมพ์เพียงชื่อข้อ จำนวน และเลขบรรทัด · อ่านบรรทัดที่เพิ่มผ่าน pipe ไม่ผ่าน here-string)

```bash
# REC-DIFF · TC-SEC-1 (5) and (7) · run at repo root with HEAD = R (the record commit) · reads git and hw/test/TEST-REPORT.md
# optional SEC_OUT1=/tmp/sec-check-1.txt SEC_OUT2=/tmp/sec-check-2.txt -> verbatim check (step (5)); without them: verbatim SKIP
# PASS: last line "REC-DIFF PASS" and exit 0
set -u -o pipefail
export LC_ALL=C
REPORT=hw/test/TEST-REPORT.md; BAD=0
bad() { echo "REC-DIFF FAIL $1"; BAD=1; }
sect() { awk -v h="### TC-SEC-1 $1" '$0 == h { f = 1; next } f && /^#/ { f = 0 } f' "$REPORT"; }
block() { sect result | awk -v k="$1" '/^```/ { if (inb) inb = 0; else { n++; inb = 1 }; next } inb && n == k'; }
C=$(sect result | sed -n 's/^head=\([0-9a-f]\{40\}\) · .*/\1/p')
[ "$(printf '%s' "$C" | grep -c .)" -eq 1 ] || { bad "head-line (need exactly 1)"; echo "REC-DIFF FAIL"; exit 1; }
R=$(git rev-parse HEAD) || { bad "rev-parse HEAD"; echo "REC-DIFF FAIL"; exit 1; }
PRE_RE='^PRE-1 PASS revs=[0-9]+ head=([0-9a-f]{40}) set=([0-9a-f]{40})$'
# (e) both recorded runs scanned C, and the same commit set
SET=(none none-1 none-2)
for k in 1 2; do
  L=$(block "$k" | grep -E '^PRE-1 ')
  if [[ $L =~ $PRE_RE ]] && [ "${BASH_REMATCH[1]}" = "$C" ]; then SET[$k]=${BASH_REMATCH[2]}; else bad "run$k head"; fi
done
[ "${SET[1]}" = "${SET[2]}" ] || bad "run1-run2 set differs"
# (a) R has exactly one parent and it is C
[ "$(git rev-list --parents -n1 "$R")" = "$R $C" ] || bad "parent (HEAD^ is not C, or merge)"
# (b) all refs now = the scanned commit set + R, nothing else (other branches, tags and remote refs included)
NOW=$(git rev-list --all | grep -vxF "$R" | sort | git hash-object --stdin) || bad "rev-list"
[ "$NOW" = "${SET[2]}" ] || bad "commit-set changed after scan"
[ "$(git rev-list --all | grep -cxF "$R")" -eq 1 ] || bad "R not reachable"
# (c) R changes exactly one file: the report
FILES=$(git diff --name-only "$C" "$R") || bad "diff"
[ "$FILES" = "$REPORT" ] || bad "files changed n=$(printf '%s' "$FILES" | grep -c .)"
# (d) every tag is lightweight (annotated tag messages are not scanned by SEC-CHECK)
NT=$({ git for-each-ref --format='%(objecttype)' refs/tags | grep -cvx commit; echo "${PIPESTATUS[*]}"; } | paste -sd' ' -)
[ "$NT" = "0 0 1" ] || bad "annotated tags or command error: $NT"   # "<count> <for-each-ref rc> <grep rc>" · count 0 <=> grep -c rc 1
# (f) every line added by R has a closed, known shape · hex must name a real object and paths must exist in that commit
SHAPES=('^$' '^### TC-SEC-1 (result|media review)$' '^```(text)?$'
  '^head=[0-9a-f]{40} · exit \(1\)=[0-9]+ · exit \(2\)=[0-9]+ · adapter\.tar\.gz sha256=[0-9a-f]{64}$'
  '^PRE-1 PASS revs=[0-9]+ head=[0-9a-f]{40} set=[0-9a-f]{40}$' '^PRE-2 PASS (text|binary png=[0-9]+)$'
  '^SEC-(A|B|C|D|E|E-LFS|F|G) PASS n=0( (files|values|png|members)=[0-9]+)?$' '^  SEC-B pats=[0-9]+ entries=[0-9]+ empty=[0-9]+$'
  '^SEC-(A|B)-META PASS n=0 commits=[0-9]+$' '^SEC-B-META SKIP \(owner runs with SECRETS_FILE\)$'
  '^PATHS (shown|withheld \(shown only after SEC-META-CTRL, SEC-A-META and SEC-B-META PASS\))$'
  '^SEC-B SKIP \(owner runs with SECRETS_FILE\)$' '^SEC-G SKIP \(owner runs with RELEASE_ASSET\)$'
  '^MEDIA review=[0-9]+ skip=[0-9]+ blobs=[0-9]+ paths=[0-9]+$' '^TC-SEC-1 (PASS|INCOMPLETE \(SEC-B/SEC-G pending\))$'
  '^[|] *blob *[|] *commit *[|] *path *[|] *เฟรมที่ดู *[|] *ผล *[|]$' '^[|]( *:?-{3,}:? *[|]){5}$')
MEDIA_RE='^  media(-skip)?: ([0-9a-f]{40}) ([0-9a-f]{40}) (.+)$'
WMEDIA_RE='^  media(-skip)?: ([0-9a-f]{40}) ([0-9a-f]{40}) \[path withheld\]$'   # run (1): no path, so blob and commit are checked by type
ROW_RE='^[|] *([0-9a-f]{40}) *[|] *([0-9a-f]{40}) *[|] *([^|]*[^| ]) *[|] *(ทั้งภาพ|0,25,50,75,100) *[|] *(ไม่พบ|พบ) *[|]$'
N=0
while IFS= read -r l; do
  N=$((N + 1)); ok=0
  for re in "${SHAPES[@]}"; do [[ $l =~ $re ]] && { ok=1; break; }; done
  [ "$ok" -eq 1 ] && continue
  if [[ $l =~ $WMEDIA_RE ]]; then
    [ "$(git cat-file -t "${BASH_REMATCH[2]}" 2>/dev/null) $(git cat-file -t "${BASH_REMATCH[3]}" 2>/dev/null)" = "blob commit" ] \
      || bad "object added-line=$N"; continue
  elif [[ $l =~ $MEDIA_RE ]]; then b=${BASH_REMATCH[2]}; c=${BASH_REMATCH[3]}; p=${BASH_REMATCH[4]}
  elif [[ $l =~ $ROW_RE ]]; then b=${BASH_REMATCH[1]}; c=${BASH_REMATCH[2]}; p=${BASH_REMATCH[3]}
  else bad "shape added-line=$N"; continue; fi
  [ "$(git rev-parse -q --verify "$c:$p" 2>/dev/null)" = "$b" ] || bad "object added-line=$N"
done < <(git diff -U0 "$C" "$R" -- "$REPORT" | sed -n '/^+++ /d; s/^+//p')
wait $! || bad "diff -U0 rc=$? (command error)"   # status of the process substitution (pipefail: git diff and sed)
[ "$N" -ge 1 ] || bad "added lines=0"
echo "REC-DIFF added=$N"
# (e) verbatim: the recorded blocks equal the files written by runs (1) and (2) byte for byte
if [ -n "${SEC_OUT1:-}" ] && [ -n "${SEC_OUT2:-}" ]; then
  if cmp -s <(block 1) "$SEC_OUT1" && cmp -s <(block 2) "$SEC_OUT2"; then echo "REC-DIFF verbatim PASS"; else bad "verbatim"; fi
else echo "REC-DIFF verbatim SKIP (no /tmp outputs)"; fi
[ "$BAD" -eq 0 ] && echo "REC-DIFF PASS" || { echo "REC-DIFF FAIL"; exit 1; }
```

### 4.12 BUG_MODE และสคริปต์ AI

| รหัส | P | ระดับ | ขั้นตอนและข้อมูล | เกณฑ์ผ่าน |
|---|---|---|---|---|
| TC-BUG-1 | P1 | E2E (รอบ B + C) | รอบ B (`BUG_MODE=1`) รัน TC ระดับ `E2E` และ `API` ทั้งหมดของรอบ A · จัด TC ที่ไม่ผ่านเข้ากติกาตาม prefix ของรหัส: `TC-R1-*`→R1 · `TC-R2-*`→R2 · `TC-R3-*`→R3 · `TC-R4-*`→R4 · `TC-G3-*`→G3 · `TC-G4-*`→G4 · `TC-G5-*`→G5 · `TC-G6-*`→G6 (TC prefix อื่นที่ล้มบันทึกไว้แต่ไม่นับ) · รอบ C รันซ้ำ TC ที่ล้ม (V17) | (1) จำนวนกติกาที่ต่างกันจาก TC ที่ไม่ผ่านในรอบ B ≥ 3 **และ** (2) TC ที่ไม่ผ่านในรอบ B ผ่านทุกข้อในรอบ C · ผลดิบอยู่ใน `hw/test/evidence/bughunt/` |
| TC-AI-1 | P2 | SCR | (a) บล็อก **AI1-RE** ในหัวข้อ 4.11 (b) `hw/results/train/prompt.md` (c) `loadPrompt("hw/results/train/prompt.md")` จาก `hw/app/web/lib/ai-client.mjs` | (a) ผลลัพธ์มี 2 บรรทัดพอดี: บรรทัดที่ 1 ตรง regex `^ *[0-9]+ 512$` และบรรทัดที่ 2 = `rc=0 0 0 0` (exit code ของทั้ง 4 คำสั่ง · ค่าอื่นเช่น `rc=1 …` หรือ `rc=128 …` = ไม่ผ่าน) (b) ไฟล์มีอยู่ · มีบรรทัดที่เท่ากับ ```` ```system ```` 1 บรรทัดพอดี และ ```` ```user ```` 1 บรรทัดพอดี (c) คืน object ที่ `system` และ `user` เป็นสตริงยาว > 0 ทั้งคู่ |
| TC-AI-2 | P2 | SCR | ตัวอย่างคำนวณด้วยมือ PROBLEM §6 (5 ใบ) ป้อนให้ฟังก์ชันตัวชี้วัดใน `hw/app/ai/eval/` (`metrics.py`) | `json_valid_pct` = 100.0 · `total_exact_pct` = 80.0 · `items_exact_pct` = 60.0 (เทียบตรง ไม่มี epsilon) |
| TC-AI-3 | P2 | SCR | (a) `python3 -m unittest discover -s hw/app/ai/train -p "test_*.py"` (b) บล็อก **AI3-GREP** ในหัวข้อ 4.11 | (a) exit code `0` (b) ไม่มีผลลัพธ์และ exit code `1` |
| TC-AI-4 | P2 | GPU | ไฟล์ `hw/results/quality/manifest.csv` · `baseline_predictions.jsonl` · `predictions.jsonl` · `hw/results/train/val_predictions.jsonl` · `COMPARE.md` | ทั้ง 2 ไฟล์ predictions: เซตของ `id` = เซต `id` ใน `manifest.csv` และแต่ละ `id` ปรากฏ 1 บรรทัดพอดี · ทุกบรรทัด `answer` deep-equal `answerFromRaw(raw)` · ทุกบรรทัดที่ `error` เป็น `null` มี `raw.logprobs` ยาว ≥ 1 · ค่า `total_exact_pct` บน validation ของ baseline และ trained ใน `COMPARE.md` = ค่าที่คำนวณซ้ำจาก `val_predictions.jsonl` ที่ทศนิยม 1 ตำแหน่ง |
| TC-AI-5 | P2 | GPU | `hw/results/serving/loadgen_raw.jsonl` · `failover_timeline.json` · `summary.json` · คำนวณซ้ำลงไฟล์นอก repo: `python3 hw/app/ai/loadgen/summarize.py --raw hw/results/serving/loadgen_raw.jsonl --timeline hw/results/serving/failover_timeline.json --output /tmp/summary-recheck.json` | `summary.json` มี key `c1` `c2` `c3` `failover` · **ตรวจแยกทีละ config** `k` ∈ {`c1` `c2` `c3`} เทียบกับค่าคำนวณซ้ำของ `k` เดียวกันเท่านั้น (แก้ตามผลตรวจไขว้รอบ 4 ข้อ 2 · c1 c2 c3 เป็น serving คนละรูปแบบ จึง **ไม่** เทียบค่าข้าม config): (a) จำนวนรายการใน `levels` ของ `k` เท่ากัน และชุดคู่ (`n`, `run`) เท่ากัน (b) ทุกรายการ: `n` `run` `requests` `errors` `pass` เท่ากันพอดี · ค่าตัวเลขอื่นทุกค่า (`error_rate_pct` `throughput_rps` `ttft_p95_ms` `speed_p5_tps` `tokens_per_s`) ต่างจากค่าคำนวณซ้ำ ≤ 1% ของค่าคำนวณซ้ำ (ค่าคำนวณซ้ำ = 0 ต้องเป็น 0 · ค่าคำนวณซ้ำ = `null` ต้องเป็น `null`) (c) `summary.json[k].capacity` = `/tmp/summary-recheck.json[k].capacity` (จำนวนเต็ม เทียบตรง) และ = ค่า `n` สูงสุดในรายการ `levels` ของ `k` ที่ `run` เป็น run ที่น้อยที่สุดของ `n` นั้นและ `pass` = `true` (`0` ถ้าไม่มี) · `failover.errors_40_90` = ค่าคำนวณซ้ำ · ผ่านเมื่อ (a)(b)(c) จริงครบทั้ง 3 config |
| TC-AI-6 | P2 | GPU | `hw/results/cost.md` · `evidence/live/vast_billing.csv` · `instances_empty.txt` · `heartbeat.jsonl` (branch `evidence-live`) | \|ยอดรวมใน `cost.md` − ผลรวมแถวของ instance ใน `vast_billing.csv`\| ÷ ผลรวมนั้น ≤ 0.01 · เวลาใน `instances_empty.txt` > `ts` ของ heartbeat บรรทัดสุดท้าย · `instances_empty.txt` ไม่มีสตริง `hw-12b-` |
| TC-AI-7 | P2 | GPU | `hw/results/train/split.json` · `train-config.json` · `train-log.csv` · `val-log.csv` | `split.json`: `len(train)` = 800 · `len(val)` = 100 · ทุก `sha256` ตรง `^[0-9a-f]{64}$` · เซต sha256 ของ train ∩ val = ∅ · `train-config.json` มี key `tag` `base_model` (= `"Qwen/Qwen3-VL-2B-Instruct"`) `method` (= `"lora"`) `seed` `epochs` `batch_size` `learning_rate` `image_size` `lora_rank` `gpus` `selected_checkpoint` · บรรทัดแรกของ `train-log.csv` = `tag,ts_utc,step,epoch,train_loss,lr,gpu_mem_mb` · ของ `val-log.csv` = `tag,ts_utc,epoch,step,val_loss,val_metric` · ช่อง `tag` ทุกบรรทัด = ค่า `tag` ใน `train-config.json` · `seed` = `int(sha256(NONCE)[:8], 16)` (เจ้าของงานตรวจด้วย NONCE จาก env ไม่พิมพ์ค่า) |

**จำนวน Test Case ทั้งหมด: 138 ข้อ** (4.1: 18 · 4.2: 13 · 4.3: 17 · 4.4: 5 · 4.5: 8 · 4.6: 10 · 4.7: 12 · 4.8: 15 · 4.9: 10 · 4.10: 22 · 4.12: 8 · หัวข้อ 4.11 เป็นคำสั่งตรวจ ไม่ใช่ TC) · รอบ A รัน 133 ข้อ (ไม่รวม TC-BUG-1 และ TC-AI-4 – TC-AI-7) · ผลใน `TEST-REPORT.md` ต้องมีครบ 138 แถว

---

## 5. ตาราง V1–V17 (ชุดทดสอบของผู้สอน) → Test Case

| V | สิ่งที่ผู้สอนตรวจ | Test Case |
|---|---|---|
| V1 | เปิดระบบ · `/api/health` · ล็อกอิน 4 บัญชี · รหัสผิด · รายการปกติได้ `OK` | TC-SYS-1 · TC-G12-10 · TC-R3-3 |
| V2 | R1 ค่าขอบ 3 จุด | TC-R1-1 · TC-R1-2 · TC-R1-3 |
| V3 | R2 ค่าขอบ 3 จุด (ทั้ง 2 ด้าน) | TC-R2-1 – TC-R2-6 |
| V4 | R3 ค่าขอบ 3 จุด | TC-R3-1 · TC-R3-2 · TC-R3-3 |
| V5 | R4 ค่าขอบ 3 จุด | TC-R4-1 · TC-R4-2 · TC-R4-3 |
| V6 | G7 | TC-PRI-1 · TC-PRI-2 · TC-PRI-5 |
| V7 | G1 · G2 | TC-G1-1 · TC-G1-2 · TC-G2-1 · TC-G2-2 · TC-G2-7 |
| V8 | G3 · `data-urgent` | TC-G3-2 · TC-G3-3 · TC-G3-4 |
| V9 | G4 | TC-G4-1 |
| V10 | G5 | TC-G5-1 · TC-G5-2 · TC-G5-4 |
| V11 | G6 | TC-G6-2 · TC-G6-3 · TC-G6-4 · TC-G6-5 |
| V12 | G8 | TC-G8-1 · TC-G8-2 · TC-G8-3 · TC-G8-8 |
| V13 | G9 · G10 · G11 | TC-G10-1 · TC-G10-2 · TC-G10-3 · TC-G9-1 · TC-G9-4 · TC-G11-1 · TC-G11-2 |
| V14 | G12 | TC-G12-1 · TC-G12-4 · TC-G12-5 · TC-G12-7 |
| V15 | 2 upstream · `nginx_access.log` | TC-LB-1 |
| V16 | หยุด `mock-ai-1` แล้ว 20 รายการไม่ `ERROR` | TC-FO-1 |
| V17 | `BUG_MODE=1` ไม่ผ่าน ≥ 3 กติกา | TC-BUG-1 |

---

## 6. Traceability

### 6.1 Functional Requirement → Test Case (FR-01 – FR-23 ครบ 23 ข้อ)

| FR | เรื่อง | Test Case |
|---|---|---|
| FR-01 | เข้าสู่ระบบ 4 บัญชี · รหัสผิด | TC-G12-10 · TC-SEC-2 |
| FR-02 | หน้า `/submit` หลายไฟล์ · ด่วน | TC-G1-1 · TC-G1-4 · TC-G3-1 · TC-G3-2 · TC-G3-4 |
| FR-03 | ตรวจชุด G12 → G1 → G3 → G2 → G6 · ปฏิเสธทั้งชุด | TC-G1-2 · TC-G1-3 · TC-G2-2 · TC-G2-4 – TC-G2-7 · TC-G3-3 · TC-G6-4 · TC-G6-6 – TC-G6-8 · TC-VAL-1 · TC-G12-4 |
| FR-04 | บันทึก Outbox ใน transaction เดียว | TC-G1-1 · TC-RES-2 · TC-OUT-1 |
| FR-05 | Dispatcher G4 · `data-seq` | TC-G4-1 – TC-G4-5 · TC-OUT-1 |
| FR-06 | คำขอไป NGINX (stream · 512 · logprobs · data URL) | TC-REQ-1 · TC-LB-1 |
| FR-07 | รวมสตรีม → `raw` → `answer` · `moneyToInt` · `conf_pct` · ถูกตัด | TC-ANS-3 · TC-ANS-4 · TC-ANS-5 · TC-G5-5 · TC-G5-6 |
| FR-08 | ตัดสินสถานะ R1–R4 · G7 | TC-R1-1 … TC-MOCK-1 (หัวข้อ 4.1) · TC-PRI-3 – TC-PRI-5 · TC-ANS-1 · TC-ANS-2 |
| FR-09 | ลองซ้ำ ≤ 3 → `ERROR` | TC-G5-1 – TC-G5-8 |
| FR-10 | หน้า `/results` · แอตทริบิวต์ · ≥ 300 แถว · โหลดซ้ำ | TC-RES-1 · TC-RES-2 · TC-RES-3 · TC-G12-1 – TC-G12-3 |
| FR-11 | แก้ผล G8 · เก็บประวัติ | TC-G8-1 – TC-G8-12 |
| FR-12 | รายงานรายวัน G9 · G10 | TC-G9-1 – TC-G9-8 · TC-G10-1 – TC-G10-3 |
| FR-13 | CSV G11 | TC-G11-1 – TC-G11-4 |
| FR-14 | หน้า `/telemetry` | TC-TEL-1 · TC-TEL-2 · TC-LB-1 · TC-G12-6 |
| FR-15 | ป้องกันหน้าและ API ตาม G12 | TC-G12-1 – TC-G12-9 · TC-G8-8 · TC-G8-9 · TC-SEC-3 |
| FR-16 | `build-stamp` ทุกหน้า | TC-BLD-1 |
| FR-17 | `/api/health` · API ทดสอบ | TC-SYS-1 · TC-TAPI-1 · TC-TAPI-2 · TC-TAPI-3 |
| FR-18 | mock-ai จากชื่อไฟล์ · `poison` · `fail2` | TC-MOCK-1 – TC-MOCK-4 · TC-ANS-5 · TC-G5-1 · TC-G5-2 |
| FR-19 | NGINX Bearer · `least_conn` · Failover · ล็อก | TC-AUTH-1 · TC-AUTH-2 · TC-LB-1 · TC-NGX-1 · TC-FO-1 |
| FR-20 | สคริปต์เทรน LoRA · ไฟล์ผลการเทรน | TC-AI-3 · TC-AI-7 |
| FR-21 | สคริปต์วัดคุณภาพ · predictions · ตัวชี้วัด | TC-AI-2 · TC-AI-4 |
| FR-22 | serving + loadgen + Failover บน GPU | TC-AI-5 · TC-AI-1 |
| FR-23 | หลักฐานสดและการปิดเครื่อง | TC-AI-6 |

### 6.2 Business Rule → Test Case (R1–R4 · G1–G12 ครบ 16 ข้อ)

| BR | ค่าขอบ | Test Case |
|---|---|---|
| BR-R1 | T = 499,999 · 500,000 · 500,001 | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-PRI-3 · TC-PRI-5 · TC-MOCK-2 |
| BR-R2 | ต่าง 999 · 1,000 · 1,001 (ขาดและเกิน) | TC-R2-1 – TC-R2-6 · TC-PRI-4 · TC-MOCK-3 |
| BR-R3 | I = 0 · 1 · 2 | TC-R3-1 · TC-R3-2 · TC-R3-3 |
| BR-R4 | T = null · 1 · 2 (+ T = 0) | TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-ANS-1 |
| BR-G1 | 0 · 30 · 31 (+ 1) | TC-G1-1 · TC-G1-2 · TC-G1-3 · TC-G1-4 · TC-VAL-1 |
| BR-G2 | 5,242,879 · 5,242,880 · 5,242,881 ไบต์ · ชนิด · 0 ไบต์ | TC-G2-1 – TC-G2-8 |
| BR-G3 | ด่วน 4 · 5 · 6 | TC-G3-1 · TC-G3-2 · TC-G3-3 · TC-G3-4 · TC-VAL-1 |
| BR-G4 | ด่วนติดกัน 3 · 4 · ไม่มีปกติรอ | TC-G4-1 – TC-G4-5 |
| BR-G5 | ล้ม 2 + สำเร็จ · ล้ม 3 · ไม่มีครั้งที่ 4 | TC-G5-1 – TC-G5-8 |
| BR-G6 | P + n = 199 · 200 · 201 · `Retry-After` | TC-G6-1 – TC-G6-10 |
| BR-G7 | `INVALID` > `ALERT` > `WARN` > `OK` | TC-PRI-1 – TC-PRI-5 · TC-R3-1 |
| BR-G8 | เหตุผล 9 · 10 · 11 · สิทธิ์ · ประวัติ | TC-G8-1 – TC-G8-12 |
| BR-G9 | อัตราปกติ · ไม่นับ INVALID ERROR · หลังแก้ · NA · วันไทย | TC-G9-1 – TC-G9-8 |
| BR-G10 | 79.9 · 80.0 · 80.1 | TC-G10-1 · TC-G10-2 · TC-G10-3 · TC-G9-2 · TC-G9-6 |
| BR-G11 | คอลัมน์ CSV · ตัวเลขตรง `report-row` | TC-G11-1 – TC-G11-4 |
| BR-G12 | สิทธิ์ 3 บทบาท | TC-G12-1 – TC-G12-10 · TC-G8-8 · TC-G8-9 · TC-TEL-1 |

### 6.3 Non-Functional Requirement → Test Case

| NFR | Test Case |
|---|---|
| NFR-01 · NFR-02 · NFR-03 (SLO) | TC-AI-5 (ค่าที่รายงานตรงกับข้อมูลดิบ) · EX-9 |
| NFR-04 · NFR-05 (คุณภาพ) | TC-AI-4 (ตัวแทนบน validation · ชุดลับผู้สอนวัด) · EX-8 |
| NFR-06 (Failover) | TC-FO-1 · TC-TEL-2 · TC-AI-5 (`errors_40_90`) |
| NFR-07 (ไม่หายเมื่อรีสตาร์ต) | TC-OUT-1 |
| NFR-08 (ความปลอดภัย) | TC-SEC-1 · TC-SEC-2 · TC-SEC-3 · TC-AUTH-1 · TC-AUTH-2 |
| NFR-09 (ความเป็นส่วนตัว) | TC-TEL-1 · TC-G12-5 · TC-NGX-1 |
| NFR-10 (เปิดระบบ ≤ 600 วินาที · 30 รายการ ≤ 60 วินาที) | TC-SYS-1 · TC-G1-1 |
| NFR-11 (ค่าใช้จ่าย) | TC-AI-6 |
| NFR-12 (การเทรน) | TC-AI-3 · TC-AI-7 · TC-AI-1 |
| NFR-13 (ผลที่รายงานคำนวณซ้ำได้) | TC-AI-4 · TC-ANS-5 · TC-NGX-1 · TC-RES-2 |
| NFR-14 (UI ไทย · 300 แถว · โหลดซ้ำ) | TC-RES-1 · TC-RES-3 · TC-G6-4 · ทุก TC ระดับ `E2E` ที่ใช้ REJ (ส่วน REJ-UI (f)) |

### 6.4 User Story (Must · US-01 – US-30) → Test Case (ใช้ใน `DELIVERY.md` · E3a)

| US | Test Case | US | Test Case |
|---|---|---|---|
| US-01 อัปโหลดเป็นชุด | TC-G1-1 · TC-G1-4 · TC-OUT-1 | US-16 เลือกวัน | TC-G9-7 · TC-G9-8 · TC-G11-4 |
| US-02 ขนาดชุด 1–30 | TC-G1-1 – TC-G1-4 | US-17 สีแดง < 80.0 | TC-G10-1 – TC-G10-3 |
| US-03 ชนิดและขนาดไฟล์ | TC-G2-1 – TC-G2-8 | US-18 CSV | TC-G11-1 – TC-G11-4 |
| US-04 ชุดด่วน ≤ 5 | TC-G3-1 – TC-G3-4 | US-19 เห็นเฉพาะแผนกตัวเอง | TC-G12-1 · TC-G12-2 |
| US-05 ด่วนแซงคิว 4 : 1 | TC-G4-1 – TC-G4-5 | US-20 ผู้ตรวจทานเห็นทุกแผนก | TC-G12-3 |
| US-06 อ่านรายการและยอดรวม | TC-ANS-5 · TC-REQ-1 · TC-RES-2 | US-21 ผู้ดูแลระบบดูสถานะอย่างเดียว | TC-G12-4 – TC-G12-6 · TC-TEL-1 |
| US-07 ยอดเงินคิดจากตัวเลข | TC-ANS-3 · TC-ANS-5 | US-22 หน้าสถานะระบบ | TC-TEL-1 · TC-TEL-2 · TC-LB-1 |
| US-08 เกินวงเงิน R1 | TC-R1-1 – TC-R1-3 | US-23 ลองซ้ำ 3 ครั้ง | TC-G5-1 – TC-G5-8 |
| US-09 รายการไม่ตรงยอด R2 | TC-R2-1 – TC-R2-6 | US-24 คิวเต็ม 429 | TC-G6-1 – TC-G6-10 |
| US-10 ไม่มีรายการ R3 | TC-R3-1 – TC-R3-3 | US-25 ผลขึ้นไวและไหลต่อเนื่อง | TC-REQ-1 · TC-AI-5 |
| US-11 อ่านยอดรวมไม่ได้ R4 | TC-R4-1 – TC-R4-3 · TC-ANS-1 | US-26 ไม่สำเร็จ < 1% | TC-AI-5 |
| US-12 เข้าหลายข้อ G7 | TC-PRI-1 – TC-PRI-5 | US-27 ยอดรวมแม่น ≥ 85 | TC-AI-2 · TC-AI-3 · TC-AI-4 · TC-AI-7 |
| US-13 แก้ผลพร้อมเหตุผล | TC-G8-1 – TC-G8-9 | US-28 ข้อมูลภายในและ key | TC-SEC-1 – TC-SEC-3 · TC-AUTH-1 · TC-AUTH-2 |
| US-14 ผลเดิมยังอยู่ | TC-G8-2 · TC-G8-10 · TC-G8-12 | US-29 GPU 2 ใบ Failover · ไม่หาย | TC-FO-1 · TC-OUT-1 · TC-AI-5 |
| US-15 รายงานรายวัน | TC-G9-1 – TC-G9-5 | US-30 ปิดเครื่องคืน | TC-AI-6 |

---

## 7. Exit Criteria (ข้อสรุป "ส่งมอบได้" ต้องผ่านครบทุกข้อ · ตัวเลขทั้งหมดนับจาก `TEST-REPORT.md` และไฟล์ผลดิบ)

| รหัส | เงื่อนไข (ตัวเลข) | แหล่งตัวเลข |
|---|---|---|
| EX-1 | TC ขั้นต่ำของโจทย์ (หัวข้อ 4.1) ผ่าน **18 / 18** ข้อ | `TEST-REPORT.md` |
| EX-2 | TC ที่อยู่ในตาราง V1–V16 (หัวข้อ 5) ผ่าน **100%** | `TEST-REPORT.md` |
| EX-3 | รอบ A ผ่าน **≥ 95%** ของ 133 ข้อ (≥ 127 ข้อ) **และ** ข้อบกพร่องระดับ Critical หรือ High ที่จัดเป็น "เว็บผิด" ค้างอยู่ = **0** | `TEST-REPORT.md` หัวข้อสรุป |
| EX-4 | TC-BUG-1: จำนวนกติกาที่จับได้ **≥ 3** และ TC ที่ล้มในรอบ B ผ่านรอบ C **100%** | `BUG-HUNT.md` · `hw/test/evidence/bughunt/` |
| EX-5 | TC-SEC-1: ในหัวข้อ `### TC-SEC-1 result` ของ `TEST-REPORT.md`: `exit (2)=` = **0** · จำนวนบรรทัดที่มีคำว่า `FAIL` ในบล็อกผลทั้ง 2 บล็อก = **0** · ในบรรทัด `MEDIA review=<N> skip=<S> blobs=<B>` ของบล็อก (2): `N` ≥ **1** และ `N` + `S` − `B` = **0** · แถวที่ `ผล` = `พบ` ในตาราง media review = **0** · รัน `bash hw/test/e2e/media-table.sh` และ `bash hw/test/e2e/rec-diff.sh` บน `main` ของ clone ใหม่จาก GitHub ได้ exit code = **0** ทั้งคู่ (exit code `3` ของ SEC-CHECK = ยังไม่ผ่าน) | `TEST-REPORT.md` · ผลการรันสคริปต์ซ้ำ (ผู้ตรวจรันเองได้) |
| EX-6 | GIF: จำนวน `hw/evidence/gif/TC-*.gif` = **138** (1 ไฟล์ต่อ TC) · ทุกไฟล์ ≤ **3,145,728** ไบต์ · กว้าง **960** px · ยาว ≤ **20.0** วินาที (`ffprobe`) · ขนาดรวมทุก GIF ใน `hw/evidence/gif/` ≤ **94,371,840** ไบต์ (90 MB) | `ls` · `stat` · `ffprobe` |
| EX-7 | TC-SYS-1 health 200 ภายใน **≤ 600** วินาทีนับจากก่อนสั่ง `docker compose up` (`total_s` ของ SYS1-TIME) · TC-G1-1 ชุด 30 รายการ FINAL ภายใน **≤ 60** วินาที | log ของ TC |
| EX-8 | (รอบ G) บน validation: `total_exact_pct` ของ trained **≥ 85.0** และ trained − baseline **≥ 5.0** (ค่าที่คำนวณซ้ำใน TC-AI-4) | `val_predictions.jsonl` · `COMPARE.md` |
| EX-9 | (รอบ G) TC-AI-5 ผ่าน · `summary.json` `failover.errors_40_90` = **0** · `c3.capacity` **≥ 1** | `summary.json` · `loadgen_raw.jsonl` |
| EX-10 | (รอบ G) TC-AI-4 · TC-AI-6 · TC-AI-7 ผ่าน (ส่วนต่างค่าใช้จ่าย **≤ 1%**) | ไฟล์ผลตาม TC |

**กติกาสรุปใน `DELIVERY.md`:** ผ่านครบ EX-1 – EX-10 → "ส่งมอบได้" · ไม่ผ่านข้อใด → "ส่งมอบไม่ได้" พร้อมรายการรหัส EX ที่ไม่ผ่านและตัวเลขจริง · ก่อนเช่าเครื่อง EX-8 – EX-10 นับว่าไม่ผ่าน (ยังไม่มีข้อมูล) · ข้อสรุปต้องตรงกับ `TEST-REPORT.md` และ `summary.json` (E3b)

---

## 8. Suspension และ Resumption

| เหตุหยุด | ทำต่อเมื่อ |
|---|---|
| `/api/health` ไม่ตอบ 200 เกิน 600 วินาที (TC-SYS-1 ล้ม) | แก้แล้ว TC-SYS-1 ผ่านใน clone สะอาด · รันรอบ A ใหม่ทั้งหมด |
| ใน 1 RU มี TC ล้มด้วยสาเหตุสภาพแวดล้อม (service หยุด · พอร์ตชน · ดิสก์เต็ม) ≥ 3 ข้อ | แก้สภาพแวดล้อม → reset → รัน RU นั้นใหม่ทั้ง RU · บันทึกทั้งสองผลใน log |
| TC-SEC-1 พบความลับ | หยุดทุกงานที่ commit/push · ยกเลิก key · ล้างประวัติ · รัน TC-SEC-1 ใหม่จน exit code = 0 |
| ผู้รันเปิด `BUGS-SECRET.md` ก่อนจบรอบ B | ผลรอบ B ใช้ไม่ได้สำหรับ D5 · บันทึกตามจริงใน `BUG-HUNT.md` |

---

## 9. การจัดระดับข้อบกพร่องและสาเหตุ (D4b)

| ระดับ | นิยาม |
|---|---|
| Critical | ข้อมูลรั่ว (ความลับใน repo · ผู้ใช้เห็นข้อมูลหน่วยงานอื่น) · รายการที่รับแล้วหาย · health ไม่ขึ้น |
| High | TC ที่เป็น P1 ไม่ผ่าน · กติกา R1–R4 / G1–G12 ผิดที่ค่าขอบ · สิทธิ์ G12 ผิด |
| Medium | TC P2 ไม่ผ่านโดยกติกาหลักยังถูก (เช่น รูปแบบ `data-*` · ข้อความไม่เป็นภาษาไทย · `Retry-After` ผิดเฉพาะกรณี > 201) |
| Low | ความสวยงาม · ข้อความไม่ชัด · P3 ที่ไม่กระทบกติกา |

| สาเหตุ | ใช้เมื่อ (ต้องมีหลักฐานแนบ) |
|---|---|
| เว็บผิด | ผลจริงขัดกับผลที่คาดซึ่งอ้างบรรทัดของ PROBLEM · WEB-SPEC · กติกากลาง หรือ CONTRACT ได้ |
| แผนผิด | ผลที่คาดในแผนขัดกับไฟล์โจทย์ (อ้างบรรทัดที่ขัด) **หรือ** เกณฑ์ผ่านตรวจไม่ได้ตามที่เขียน · ห้ามใช้เพียงเพราะเว็บทำต่างจากแผน · การแก้แผนต้องบันทึกในหัวข้อ 12 พร้อมเหตุผล |
| สคริปต์ผิด | สคริปต์ทดสอบ/ตัวสร้างข้อมูลทำต่างจากที่แผนเขียน (เช่น selector ผิด · ไม่รอ WAIT · ไฟล์ขนาดไม่ตรง) · แก้สคริปต์แล้วรันใหม่ บันทึกทั้งสองผล |

---

## 10. ความเสี่ยงของการทดสอบ

| ความเสี่ยง | ผลกระทบ | การรับมือ |
|---|---|---|
| ค่าความลับที่สั้นมาก (เช่น ≤ 4 อักขระ) ใน `SECRETS_FILE` บังเอิญตรงกับไบต์ในไฟล์ไบนารี (ภาพ · วิดีโอ) | SEC-B/SEC-G รายงาน `FAIL` ทั้งที่ไม่ได้รั่ว (ไม่มีผ่านปลอม · ผิดได้ทางเดียวคือล้มเกิน) | เจ้าของงานเปิด `commit:path` ที่รายงานดูเองโดยไม่พิมพ์ค่า · ถ้าเป็นการตรงกันโดยบังเอิญ: เปลี่ยนความลับนั้นเป็นค่าสุ่ม ≥ 16 อักขระในทุกระบบที่ใช้ (ค่าเดิมไม่ปลอดภัยอยู่แล้ว) ใส่ค่าใหม่ใน `SECRETS_FILE` แล้วรันขั้น (2) ใหม่ · **ห้ามลบค่าเดิมออกจากไฟล์โดยไม่เปลี่ยนความลับ** |
| ค่าความลับที่อยู่ใน **ชื่อ** เท่านั้น (path · ข้อความ commit · ชื่อ ref) และไม่ใช่รูปแบบ token | รัน (1) ของ B14 ไม่มี `SECRETS_FILE` จึงจับไม่ได้ (`SEC-B-META SKIP`) | รัน (1) พิมพ์ `PATHS withheld` เสมอ ชื่อจึงไม่อยู่ในผล · รัน (2) ของเจ้าของงาน `SEC-B-META` จับได้ (ทดสอบแล้วรอบ 9) และ TC-SEC-1 ผ่านได้เฉพาะเมื่อ (2) มี `SEC-B-META PASS n=0` + `PATHS shown` |
| ค่าความลับสั้นที่เป็นอักขระ hex ล้วน (เช่น `ab12`) | `SEC-B-META` อาจพบใน hash ของ `tree`/`parent` ใน commit object แล้ว FAIL ทั้งที่ไม่ได้รั่ว (ผิดได้ทางเดียวคือล้มเกิน) | เจ้าของงานดู commit ที่ `hit: commit-object` ชี้ เอง · ถ้าเป็น hash จริงให้เปลี่ยนรหัสผ่านนั้นเป็นค่าที่ยาวกว่า (ค่าที่สั้นขนาดนี้ไม่ควรเป็นความลับอยู่แล้ว) แล้วรัน (2) ใหม่ |
| TC-SYS-1 บนเครื่องที่มี cache ของ base image (`node` · `postgres` · `nginx`) | เวลาที่วัดได้น้อยกว่าเครื่องตรวจที่ต้อง pull ใหม่ | SYS1-TIME ใช้ชื่อโปรเจกต์ใหม่ทุกครั้ง image ที่ build จึงเป็น tag ใหม่เสมอ แต่ไม่ลบ base image และ build cache (ใช้ร่วมกับงานอื่น · รอบ 10–11) · บันทึก `total_s` ใน TEST-REPORT · ถ้า `total_s` > 400 ให้ถือเป็นความเสี่ยงและลดเวลา build ก่อนส่ง |
| วันเปลี่ยนตอนเที่ยงคืนเวลาไทยระหว่าง RU-REP | ตัวเลขรายงานผิดวัน | ห้ามรัน RU-REP-* 23:50–00:10 น. เวลาไทย |
| G6 ทำงานระหว่าง TC ที่ส่งหลายชุด (TC-RES-1 · RU-REP-B/C) | ได้ 429 ไม่คาด | WAIT ทีละชุด · P ไม่เกิน 30 ระหว่างส่ง |
| `nginx_access.log` สะสมข้ามรอบ | RID-IN-LOG เจอซ้ำ | `request_id` เป็น 32 hex สุ่ม โอกาสซ้ำ ≈ 0 · ตรวจ "เท่ากับ 1 บรรทัดพอดี" ถ้าพบ 2 บรรทัดให้บันทึกเป็นข้อบกพร่อง ไม่ลบล็อก |
| เวลา mock + ลองซ้ำทำให้ WAIT เกิน 60 วินาที | TC ล้มด้วย timeout | `MOCK_DELAY_MS=200` · `RETRY_BACKOFF_MS=200` · ถ้าเกินบันทึกเวลาจริงเพื่อจัดสาเหตุ |
| TC-FO-1 / TC-OUT-1 / TC-TAPI-3 เปลี่ยนสถานะ service | RU ถัดไปล้ม | รันท้ายสุด · ขั้น "ล้างหลังจบ" บังคับทำแม้ TC ล้ม |
| ผู้รันเห็น `BUGS-SECRET.md` ก่อนรอบ B | D5 ไม่น่าเชื่อถือ | B14 เปิดไฟล์หลังบันทึกผลรอบ B ลง `hw/test/evidence/bughunt/` แล้วเท่านั้น |
| TC-SEC-1 ไม่ได้ตรวจพิกเซลของเฟรม timelapse ใน `media-skip:` และเฟรม GIF/MP4/WebM นอก 5 เฟรมที่ดู | ภาพหน้าจอที่บังเอิญแสดง key อาจหลุดโดยไม่ถูกพบ | ประกาศเป็นข้อจำกัดในเกณฑ์ (ไม่อ้างว่าตรวจแล้ว) · ไบต์ดิบของ blob เหล่านี้ผ่าน SEC-A/B/D แล้ว · เฟรม timelapse ถ่ายด้วย `capture.cjs` ที่เรียก `protect()` ของ `hw/app/dashboard/privacy.cjs` (เบลอ `input` และข้อความที่มีคำ `api key` `secret` `token` `balance` ก่อนถ่ายทุกภาพ) · เฟรมที่ถูกเลือก (ทุก 10 เฟรม + เฟรมสุดท้าย) เป็นตัวอย่างของหน้าเดียวกัน · ถ้าเฟรมที่ดูพบค่าใด = Critical และต้องเปิดดูทุกเฟรมของ phase นั้น |
| commit ใหม่หลังการค้น (แก้รายงานซ้ำ · recorder push `evidence-live` ช้า) | ส่วนที่เพิ่มไม่ถูกค้น | ขั้น (0) ทำหลังทำลายเครื่องเช่า · REC-DIFF FAIL เมื่อชุด commit ≠ `set=` + `R` · ต้องเริ่มใหม่ที่ขั้น (0) ด้วย `$SCAN` ใหม่ |
| เจ้าของงาน push จาก repo ทำงานแทน `$SCAN` (เช่น `git push --all` ที่พา branch ทดลองขึ้น GitHub) | branch ที่ไม่ถูกค้นขึ้นไปอยู่บน GitHub | push จาก `$SCAN` เท่านั้นตามขั้น (6) · ขั้น (7) REC-DIFF ใน clone ใหม่ FAIL `commit-set changed after scan` (ทดสอบแล้วในรอบ 5) · ลบ branch นั้นบน GitHub ได้เฉพาะเมื่อเจ้าของงานตัดสินใจเอง แล้วรัน (7) ซ้ำ |

---

## 11. ตารางเวลาและผู้รับผิดชอบ

| งาน | ผู้รับผิดชอบ | เวลาโดยประมาณ |
|---|---|---|
| เขียน Test Plan · Charter · ผลที่คาดของ EXPLORATION | B13 (Claude `yolo1`) | 40 นาที |
| ตรวจไขว้ Test Plan (D3) | Codex `cyolo1` (team.py `reviewer: cyolo`) | 15 นาที |
| แก้ตามผลตรวจ (ข้อรุนแรงสูงทุกข้อ) | B13 | 15 นาที |
| เขียน e2e · รอบ A · สำรวจตาม Charter · รอบ B · รอบ C · GIF | B14 | 3–4 ชั่วโมง |
| TC-SEC-1 ลำดับ (0)–(7) (ขั้น (0) PREP-CLONE · ขั้น (2) SEC-B · SEC-G และขั้น (6) push = เจ้าของงาน · ขั้น (1) (3) (4) (5) = B14 ใน `$SCAN`) · รอบ G (TC-AI-4 – TC-AI-7 · ส่วน seed ของ TC-AI-7) | เจ้าของงาน + B14 | หลังคืนเครื่องเช่า |

---

## 12. บันทึกการตรวจไขว้ (D3)

ผู้เขียน: Claude Code บัญชี `yolo1` (รอบเขียน) และ `yolo2` (รอบแก้) · ผู้ตรวจ: Codex CLI บัญชี `cyolo1` (ต่างค่าย) · หลักฐานการเรียกอยู่ใน `ledger.jsonl` ของ run `id12-receiptrush-b-20261221-172727` (แถวของบล็อก B13) · ข้อรุนแรงสูงทุกข้อต้องมีผลการแก้ก่อน B14 เริ่ม

| รอบ | ผู้ตรวจ | ข้อที่พบ (รุนแรง · เรื่อง) | ผลการแก้ (ส่วนที่แก้ในแผน) |
|---|---|---|---|
| 1 | Codex `cyolo1` (`gpt-6.1-terra` · ledger แถว `B13#r1` 2026-12-21 18:28–18:29) | **ข้อ 1 · สูง** นิยาม `REJ` บังคับตรวจ `submit-error` ใน UI แม้ TC ยิง API อย่างเดียว (TC-G2-5 · TC-G6-6 – TC-G6-8) จึงตัดสินผลไม่ได้ | แยกเป็น **REJ-API(http, code)** (a)–(d) ตรวจจากคำตอบ HTTP และ `items.length` อย่างเดียว · **REJ-UI** (e)–(g) ตรวจจากหน้า `/submit` · **REJ** เลือกตามคอลัมน์ "ระดับ" (หัวข้อ 2.1) · เปลี่ยน TC-G2-5 · TC-VAL-1 · TC-G6-6 · TC-G6-7 · TC-G6-8 (ระดับ `API`) เป็น REJ-API · TC-G1-3 ส่วน UI ใช้ REJ-UI และเทียบ `items.length` (UI อาจไม่ส่งคำขอ) · ส่วน API ใช้ REJ-API · แถว NFR-14 ในหัวข้อ 6.3 ชี้ไปที่ REJ-UI (f) |
| 1 | 〃 | **ข้อ 2 · สูง** TC-SEC-1 อาจรายงานผ่าน `0` ทั้งที่คำสั่งค้นล้ม หรืออ่านไฟล์ความลับไม่ได้ เพราะส่งผลผ่าน `wc -l` | เขียนบล็อก SEC ในหัวข้อ 4.11 ใหม่เป็นสคริปต์ **SEC-CHECK**: `set -o pipefail` · ตัดสินจาก exit code ของ `git grep` (0 = พบ · 1 + ผลว่าง = ไม่พบ · อื่น ๆ = ล้ม) · PRE-1 (commit ≥ 1) · PRE-2 และ `*-CTRL` เป็นตัวควบคุมบวก · SEC-B ตรวจว่าไฟล์อ่านได้และ `pats` ≥ 1 · exit code 0/1/2/3 และเกณฑ์ของ TC-SEC-1 และ EX-5 อ้าง exit code และบรรทัด `PASS`/`FAIL` แทนการนับ `0` · ยืนยันข้อบกพร่องเดิมได้จริง: repo นี้ยังไม่มี commit ซึ่งบล็อกเดิมจะพิมพ์ `0` (ผ่านปลอม) แต่สคริปต์ใหม่ให้ `PRE-1 FAIL` · ทดสอบกรณีบวกและลบใน repo ชั่วคราวแล้ว (ผลในหัวข้อ 4.11) |
| 1 | 〃 | ข้อ 3 · บันทึกหัวข้อ 12 ยังว่าง | เติมตารางนี้ |
| 1 (ผู้ทำพบเพิ่มระหว่างแก้ข้อ 2) | Claude `yolo2` | SEC-D เดิมจะ FAIL ผิดกับค่า default ของ compose `${AI_API_KEY:-mock-only-not-a-secret}` (ได้ค่า `-mock-…`) และ fixture `integration-session` ของ `hw/app/web/test/api.test.mjs` (ค่าทดสอบในเครื่อง ไม่ใช่ความลับ) | regex รับ `:-` ของ compose (`[:=]-?`) · ตัดชื่อตัวแปรด้วย regex ของชื่อ key · allow-list เพิ่ม `integration-[a-z-]+` (fixture ของ integration test ที่ใช้พอร์ตสุ่มในเครื่อง) |
| 2 | Codex `cyolo1` (team.py ตรวจซ้ำ · ledger แถว `B13#r1` 2026-12-21 22:30) | ข้อ 1 และข้อ 2 ของรอบ 1 แก้แล้ว · **ข้อ 1 · สูง** SEC-D เขียนค่าที่อาจเป็นความลับลงไฟล์ชั่วคราว `d0` `d1` ขัดกติกาห้ามเขียนความลับลงไฟล์ | เขียน SEC-CHECK ใหม่ให้ **ไม่มีไฟล์ชั่วคราวเลย** (ตัด `mktemp` ทุกขั้นเก็บในตัวแปร/pipe) · SEC-D จัดกลุ่มใน `awk` และพิมพ์เฉพาะตัวเลข · SEC-B ผ่าน process substitution · SEC-G stream ด้วย `tar -xOzf` · ทดสอบด้วยค่าปลอม: `TMPDIR` ว่างหลังรัน · ไม่มีไฟล์ใดในเครื่องที่เปลี่ยนระหว่างรันแล้วมีค่าปลอม · stdout มีค่าปลอม 0 ครั้ง (หัวข้อ 4.11) |
| 2 | 〃 | **ข้อ 2 · สูง** `git grep -I` ข้ามไฟล์ไบนารี แม้แผนระบุว่าตรวจทุกไฟล์ในทุก commit | ตัด `-I` ทุกจุด (SEC-A/B `-l` · SEC-D `-a`) + ตัวควบคุม `PRE-2 binary` · เพิ่มตารางขอบเขตในหัวข้อ 4.11 และวิธีตรวจส่วนที่ grep มองไม่เห็น: SEC-E (ห้าม archive/PDF/office/โมเดล) · SEC-E-LFS · SEC-F (ห้าม PNG `zTXt`/`iTXt` บีบอัด) · SEC-G (Release `adapter.tar.gz`) · ขั้น (3) ตรวจพิกเซลด้วยตาตามรายการ `MEDIA` · ยืนยันข้อบกพร่องเดิมได้จริง: สคริปต์รอบ 1 ให้ 0 hit กับไฟล์ไบนารีที่มีค่าปลอม · สคริปต์ใหม่ FAIL ครบ · ปรับ TC-SEC-1 (ขั้น (3)) และ EX-5 ตาม |
| 2 (ผู้ทำพบเพิ่มระหว่างแก้) | Claude `yolo2` | `rc=${PIPESTATUS[0]}` ที่อ่านหลัง `X=$(a \| b)` ได้ exit code ของ substitution ไม่ใช่ของคำสั่งแรก (SEC-G นับ `grep -c` ที่ได้ 0 เป็น `tar -x rc=1` และ SEC-C อาจกลบ error ของ grep ตัวแรก) | อ่าน `PIPESTATUS` ภายใน substitution เดียวกัน (`…; echo "rc=${PIPESTATUS[0]}"`) ทุกจุด · ทดสอบซ้ำแล้ว |
| 3 | Codex `cyolo1` (team.py ตรวจซ้ำ · ledger แถว `B13#r2` 2026-12-21 22:38) | ข้อ 1 และข้อ 2 ของรอบ 2 ไม่ถูกยกขึ้นอีก · **ข้อ 1 · สูง** รายการ `MEDIA` สร้างจากชื่อ path ที่ตัดซ้ำโดยไม่ระบุ commit จึงตรวจภาพรุ่นเก่าที่ถูกแก้หรือลบ และภาพใน branch อื่นไม่ครบตามขอบเขตทุก commit | เปลี่ยนหน่วยตรวจเป็น **blob**: MEDIA อ่าน `git ls-tree -r` ของทุก commit ใน `rev-list --all` และพิมพ์ `  media: <blob> <commit> <path>` 1 บรรทัดต่อ blob (ทุกรุ่น · รุ่นที่ถูกลบ · branch อื่น · blob ซ้ำตรวจครั้งเดียว) · `MEDIA review=<N> blobs=<B> paths=<P>` + ตัวควบคุม `MEDIA-CTRL` · เพิ่มบล็อก **MEDIA-OPEN** (เปิดด้วย `git cat-file blob` · แยกเฟรม GIF/MP4 · พิมพ์ `MISMATCH`/`FRAME-ERROR` ถ้าผิด) และ **MEDIA-TABLE** (ตรวจตารางรายงานด้วยเครื่อง: จำนวนแถว · ชุด `blob commit path` · `rev-parse` · `เฟรมที่ดู` · `ผล`) · ปรับ TC-SEC-1 ขั้น (3) · ตารางขอบเขต · EX-5 · ทดสอบใน repo ชั่วคราว (ผลในหัวข้อ 4.11 แถว "รอบ 3") |
| 3 (ข้อสังเกตของผู้ทำ) | Claude `yolo2` | ส่วนแยกเฟรม GIF/MP4 ของ MEDIA-OPEN ยังไม่ได้รันจริงเพราะเครื่องที่ทดสอบไม่มี `ffmpeg` | ทำให้ล้มแบบเห็นได้ (`FRAME-ERROR` = ขั้น (3) ไม่ผ่าน) · B14 ต้องรันบนเครื่องที่มี `ffmpeg`/`ffprobe` (B12 ใช้อยู่แล้ว) |
| 4 | Codex `cyolo1` (team.py ตรวจซ้ำ · ledger แถว `B13#r1` 2026-12-21 22:45 · ไฟล์ `B13.r1.review.md`) | ข้อ 1 ของรอบ 3 ไม่ถูกยกขึ้นอีก · **ข้อ 1 · สูง** TC-SEC-1 ให้ตรวจ "หลัง commit และ push สุดท้าย" แต่บันทึกผลลง `TEST-REPORT.md` ภายหลัง จึงไม่ครอบคลุม commit ที่บันทึกผล และขัดข้อห้าม push | กำหนด **ลำดับการรัน (0)–(7)** ในหัวข้อ 4.11: ค้นที่ commit `C` ที่แช่แข็งแล้ว (ไม่ต้อง push) · บันทึกผลใน commit `R` ลูกของ `C` · SEC-CHECK พิมพ์ `set=` (hash ของชุด commit ที่ค้น) · บล็อกใหม่ **REC-DIFF** พิสูจน์ว่า `R` มี parent = `C` · ชุด commit ทุก ref = `set=` + `R` · แก้ไฟล์เดียว · tag เป็น lightweight · ทุกบรรทัดที่เพิ่มตรงรูปแบบในรายการปิด (แม่แบบ **REC-TEMPLATE**) · บล็อกผลตรงไฟล์ `/tmp` ทุกไบต์ · B14 ไม่ push · การ push เป็นของเจ้าของงานและตรวจซ้ำได้ใน clone ใหม่ (ขั้น (7)) · MEDIA-TABLE อ่านจาก `TEST-REPORT.md` อย่างเดียวและเทียบชุด `blob path` จึงรันซ้ำหลัง push ได้ · ปรับ TC-SEC-1 · ตารางขอบเขต (เพิ่มแถว commit `R`) · EX-5 · หัวข้อ 10 · 11 · ทดสอบกรณีบวกและลบ 10 กรณี (หัวข้อ 4.11 แถว "รอบ 4") |
| 4 | 〃 | **ข้อ 2 · สูง** TC-AI-5 บังคับ `capacity` ของ c1 c2 c3 ให้เท่ากัน ทั้งที่เป็น serving คนละรูปแบบ | เปลี่ยนเป็นตรวจแยกทีละ config: `summary.json[k].capacity` = ค่าคำนวณซ้ำของ `k` เดียวกัน และ = `n` สูงสุดที่ผ่านใน run แรก (นิยามเดียวกับ `summarize.py`) · ระบุคำสั่งคำนวณซ้ำ · ฟิลด์ที่เทียบตรง (`n` `run` `requests` `errors` `pass`) และฟิลด์ที่คลาดได้ 1% |
| 4 | 〃 | **ข้อ 3 · สูง** TC-SEC-1 อ้างว่าตรวจภาพทุกรุ่น แต่สคริปต์ตัดเฟรม timelapse บางส่วนออก | ปรับขอบเขตให้ตรงสิ่งที่ตรวจจริง: MEDIA แบ่ง blob ทุกตัวเป็น 2 รายการ `media:` (ตรวจด้วยตา) และ `media-skip:` (ไม่ได้ตรวจ) · `MEDIA review=<N> skip=<S> blobs=<B>` + `MEDIA-CTRL` บังคับ `N` + `S` = `B` · ตารางขอบเขตของขั้น (3) แยก "สิ่งที่ตรวจจริง" กับ "สิ่งที่ไม่ได้ตรวจ" (รวมเฟรมวิดีโอนอก 5 เฟรม) · เกณฑ์ TC-SEC-1 ระบุ "ขอบเขตที่อ้าง" · เพิ่มความเสี่ยงและการรับมือในหัวข้อ 10 · MEDIA-OPEN พิมพ์ `OPENED <x> of <y>` |
| 5 | Codex `cyolo1` (team.py ตรวจซ้ำ · ledger แถว `B13#r2` 2026-12-21 22:58 · ไฟล์ `B13.r2.review.md`) | ข้อ 1–3 ของรอบ 4 ไม่ถูกยกขึ้นอีก · **ข้อ 1 · สูง** SEC-G ไม่ตรวจ exit code ของ `tar` และ `grep` ในการค้นค่าความลับ จึงรายงานผ่านได้เมื่อคำสั่งล้มและนับผลเป็นศูนย์ | เขียน SEC-G ใหม่: ฟังก์ชัน `tcount` คืน `<count> <tar rc> <grep rc>` จาก `PIPESTATUS` ของ pipeline เดียว · `tcheck` FAIL เมื่อไม่มีตัวเลข · `tar -x` ≠ 0 · `grep` ไม่ใช่ (0 และจำนวน > 0) หรือ (1 และจำนวน = 0) · `tar -t` ต้อง exit 0 และมีสมาชิก ≥ 1 · `grep` ของชื่อสมาชิกตรวจ rc ทั้ง 2 ตัวใน pipeline · ตัวควบคุมบวก `SEC-G-CTRL` (`adapter_config.json` + `"peft_type"` ≥ 1) · ต้องมี `SECRETS_FILE` ที่ `pats` ≥ 1 · `SEC-G PASS` พิมพ์เมื่อไม่มีข้อย่อยใด FAIL · ทดสอบกรณีคำสั่งล้ม 6 กรณีด้วย shim และกรณีเนื้อหา 7 แบบ (หัวข้อ 4.11 แถว "รอบ 5") |
| 5 | 〃 | **ข้อ 2 · สูง** ขั้น (0) สั่งลบ branch และ `git stash clear` ซึ่งอาจทำลายงานที่ยังต้องใช้ | ตัดคำสั่งลบทั้งหมด · ขั้น (0) ใช้บล็อกใหม่ **PREP-CLONE** สร้าง scan clone `$SCAN` ที่มีเฉพาะ `main` + branch ที่อยู่บน GitHub (อ่าน repo ทำงานอย่างเดียว · ไม่ `branch -D` · ไม่ `stash clear/drop` · ไม่ `reset` · ไม่ `--prune` · หยุดถ้า `$SCAN` มีอยู่แล้ว) · ขั้น (1)–(6) ทำใน `$SCAN` · push จาก `$SCAN` · นำ `R` กลับ repo ทำงานแบบ `--ff-only` · เกณฑ์ (0) ของ TC-SEC-1 ตรวจว่า branch และ stash ของ repo ทำงานไม่เปลี่ยน · เพิ่มความเสี่ยง "push จาก repo ทำงาน" ในหัวข้อ 10 · ทดสอบลำดับ (0)–(7) ครบ (หัวข้อ 4.11 แถว "รอบ 5") |
| 5 (ผู้ทำพบเพิ่มระหว่างแก้) | Claude `yolo2` | SEC-E-LFS ใช้ `git grep -F` กับข้อความ LFS ตรงตัว ซึ่งอยู่ในตัว `sec-check.sh` และ `TEST-PLAN.md` เอง เมื่อ commit สองไฟล์นี้ TC-SEC-1 จะ FAIL เสมอ (รอบก่อนทดสอบใน repo ที่ไม่มีสองไฟล์นี้จึงไม่เห็น) | เปลี่ยนเป็น `git grep -lE '^version https://git-lfs[.]github[.]com/spec/'` (ข้อความของ pattern ไม่ตรงตัวเอง และจับเฉพาะบรรทัดแรกของ pointer) · ทดสอบ SEC-CHECK กับสำเนาต้นไม้จริงของทีมที่รวมสคริปต์ทั้ง 5 แล้วได้ exit `3` ไม่มี FAIL · LFS pointer จริงยัง FAIL |
| 6 | Codex `cyolo1` (team.py ตรวจซ้ำ · ledger แถว `B13#r1` 2026-12-21 23:10 · ไฟล์ `B13.r1.review.md`) | ข้อ 1–2 ของรอบ 5 ไม่ถูกยกขึ้นอีก · **ข้อ 1 · สูง** SEC-C ตรวจ exit code เฉพาะ `grep` ตัวแรก ถ้า `grep -vE` ตัวที่สองล้ม ผลว่างและรายงาน `SEC-C PASS` ผิด | ยืนยันจริง: บล็อกรอบ 5 กับประวัติที่มี `hw/app/.env` + shim ให้ `grep -vE` ตัวที่สอง exit `2` → `SEC-C PASS n=0` (ผ่านปลอม) · แก้ **แบบทั้งสคริปต์ ไม่ใช่เฉพาะ SEC-C**: ฟังก์ชันกลาง `rcsplit`/`rcok` อ่าน `${PIPESTATUS[*]}` (exit code ทุก stage) จากบรรทัด `__RC__` ท้าย substitution เดียวกัน และกำหนดค่าสูงสุดที่ยอมรับต่อ stage (`grep` = 1 · คำสั่งอื่น = 0) · SEC-C ใช้ `rcok "1 1"` → `SEC-C FAIL rc=0 2` · ไล่หาจุดที่ผลว่าง/0 อ่านเป็นผ่านได้อีกและแก้ทุกจุด (ดูแถว "รอบ 6" ในหัวข้อ 4.11) |
| 6 (ผู้ทำพบเพิ่มระหว่างแก้) | Claude `yolo2` | จุดอื่นที่มีรูปแบบเดียวกัน: SEC-D อ่าน rc ของ `git grep` อย่างเดียว (ไม่อ่าน `awk`) · `TREE` และ MEDIA ไม่ตรวจ `awk` ที่ตัดซ้ำ · MEDIA ตรวจ `ls-tree` แต่ไม่ตรวจ `awk` ต่อ commit · `pats` ถูกเรียกซ้ำ 3 ครั้งโดยไม่ตรวจ rc (ถ้า `sed` ล้มกลางทางจะค้นด้วยค่าที่ขาดไป) · REC-DIFF ข้อ (ง) `for-each-ref \| grep -c` ที่ล้มได้ `0` = ผ่าน · REC-DIFF ไม่ตรวจ process substitution ของ `git diff -U0` · MEDIA-TABLE ตรวจ frames/ผลด้วย `awk \| grep . && BAD=1` (awk ล้ม = ผ่าน) · PREP-CLONE `[ -z "$(git status)" ]` (status ล้ม = สะอาด) · MEDIA-OPEN ไม่ตรวจ `git cat-file` · AI1-RE ใช้ `xargs grep` ที่ล้มบาง batch ได้ | SEC-D `rcok "1 0"` + ต้องได้ตัวเลข 3 ตัว · SEC-F `rcok "0 0 0 0 0"` · `TREE`/MEDIA ใช้ `pipefail` ของ substitution + `"${PIPESTATUS[*]}" = "0 0"` ต่อ commit · MEDIA lists/pick/count ใช้ `rcok` · `pats` คืน 0 เฉพาะเมื่อทั้ง 4 stage สำเร็จ และอ่านครั้งเดียวเข้าตัวแปร `PATS` (หน่วยความจำ ส่งต่อผ่าน process substitution) · SEC-G ใช้ `PATS_OK` · REC-DIFF (ง) ต้องได้ `0 0 1` (`<จำนวน> <rc for-each-ref> <rc grep>`) และ `wait $!` ตรวจ process substitution · MEDIA-TABLE ตรวจ rc ของ `awk` และบรรทัด `__END__ <NR>` · PREP-CLONE ตรวจ status และ `grep -c` · MEDIA-OPEN `cat-file` ล้ม → `MISMATCH … cat-file` · AI1-RE ใช้ `git grep` คำสั่งเดียวและเกณฑ์ `rc=0 0 0 0` · ทดสอบกรณีลบ 25 กรณี (คำสั่งล้มด้วย shim 24 + annotated tag 1) ทุกกรณี FAIL ถูกต้อง |
| 7 | Codex `cyolo1` (team.py ตรวจซ้ำ · ledger แถว `B13#r1` 2026-12-22 07:17 · ไฟล์ `B13.r1.review.md`) | ข้อ 1 ของรอบ 6 ไม่ถูกยกขึ้นอีก · **ข้อ 1 · สูง** TC-SEC-1: `pats()` ข้ามค่าความลับที่สั้นกว่า 12 อักขระ แต่ SEC-B และ SEC-G ยังผ่านได้เมื่อมีค่าที่ยาวกว่าอย่างน้อย 1 ค่า จึงพลาดรหัสผ่านจริงที่สั้นได้ | ยืนยันผ่านปลอมด้วยรหัสผ่านปลอม 6 อักขระ (หัวข้อ 4.11 ตารางกรณี แถวรอบ 7) · ตัดตัวกรองความยาว: ทุกค่าที่ไม่ว่างถูกค้นทั้งใน SEC-B และ SEC-G · เพิ่มการนับ `entries` (`grep -c` ตรวจ rc) และพิมพ์ `pats=<p> entries=<e> empty=<m>` · เกณฑ์ (2) ของ TC-SEC-1 ต้อง `p` + `m` = `e` และ `e` ตรงกับจำนวนที่เจ้าของงานนับ · ระบุรูปแบบและเนื้อหาของ `SECRETS_FILE` · เพิ่มความเสี่ยงค่าสั้นตรงกันโดยบังเอิญในหัวข้อ 10 (ผิดได้ทางล้มเกินเท่านั้น) · ปรับ `SHAPES` ของ REC-DIFF ให้รับบรรทัดใหม่ |
| 8 | Codex `cyolo1` (team.py ตรวจซ้ำ · ledger แถว `B13#r2` 2026-12-22 07:23 · ไฟล์ `B13.r2.review.md`) | ข้อ 1–2 ของรอบ 7 ไม่ถูกยกขึ้นอีก · **ข้อ 1 · สูง** TC-SEC-1: แผนรับค่าดิบบรรทัดละค่า แต่ `pats()` ใช้ `cut -d= -f2-` ค่าดิบ `abc123=` จึงกลายเป็นค่าว่าง ถูกนับเป็น `empty` และไม่ถูกค้น ถ้ามีความลับอื่นที่ไม่ว่าง SEC-B/SEC-G ผ่านได้ทั้งที่ค่านั้นอยู่ในประวัติ Git หรือ Release asset | ยืนยันผ่านปลอมด้วยบล็อกรอบ 7 (หัวข้อ 4.11 ตารางกรณี แถวรอบ 8) · `pats()` ใหม่: บรรทัดเป็น `KEY=value` เฉพาะเมื่อขึ้นต้นด้วยชื่อตัวแปร (`export ` ไม่บังคับ) + `=` · อื่น ๆ = ค่าดิบทั้งบรรทัด · ทุกกติกาตัดอักขระที่ขอบเท่านั้น (ค่าที่ค้นเป็น substring ของบรรทัด → ผิดได้ทางเดียวคือ FAIL เกิน) · **ค่าว่างใด ๆ = `SEC-B FAIL empty=<m>`** (ไม่มีรายการใดถูกทิ้งเงียบ) · prefix `v:` กันค่าว่างท้ายไฟล์หายใน `$(…)` · `vsplit` แยกค่าในหน่วยความจำ (ไม่ใช้ here-string) · `SEC-B-CTRL`: `pats + empty = entries` และทุกบรรทัดมี prefix · เกณฑ์ (2) เปลี่ยนเป็น `m` = `0` และ `p` = `e` · ทดสอบทั้งสองขอบเขต (ประวัติ Git และ `adapter.tar.gz`) และอีก 18 กรณี |
| 7 | 〃 | **ข้อ 2 · สูง** TC-SYS-1 เริ่มนับ 600 วินาทีหลัง `docker compose up` จบ จึงไม่นับเวลาสร้างและเริ่มระบบ | เพิ่มบล็อก **SYS1-TIME** (หัวข้อ 4.11): จับ `T0` ก่อนสั่ง `up` · ล้าง container/volume/image ของโปรเจกต์ก่อนเริ่ม (ไม่มี image ค้าง = FAIL) · เกณฑ์ผ่าน `total_s` = `T1 − T0` ≤ 600 + `up_rc=0` + `code=200` + `json_ok=1` + `dirty=0` · ทดสอบ 7 กรณีด้วยนาฬิกาจำลอง (แถวรอบ 7) · EX-7 อ้าง `total_s` |
| 9 | Codex `cyolo1` (team.py ตรวจซ้ำ · ledger แถว `B13#r1` 2026-12-22 07:31 · ไฟล์ `B13.r1.review.md`) | ข้อ 1 ของรอบ 8 ไม่ถูกยกขึ้นอีก · **ข้อ 1 · สูง** TC-SEC-1: SEC-A และ SEC-B ค้นเนื้อ blob แต่ไม่ค้นชื่อ path ในทุก commit จึงผ่านได้ทั้งที่ชื่อไฟล์มี token หรือค่าความลับจริง | ยืนยันผ่านปลอมด้วยบล็อกรอบ 8 (หัวข้อ 4.11 ตารางกรณี แถวรอบ 9) · เพิ่ม **SEC-A-META** · **SEC-B-META** ค้นทุก path ของทุก commit เป็นไบต์ดิบ (`ls-tree -z`) + commit object (ผู้เขียน · ข้อความ) + ชื่อ ref ด้วย `SEC_RE` และทุกค่าจาก `SECRETS_FILE` · ตัวควบคุม **SEC-META-CTRL** · SEC-G ค้นชื่อสมาชิก tar ด้วยทั้งสองแบบ (`member-name-A` `member-name-B`) · เกณฑ์ (1) และ (2) ของ TC-SEC-1 บังคับบรรทัด `SEC-A-META PASS n=0` / `SEC-B-META PASS n=0` · ทดสอบทั้งกรณีพบและไม่พบ (รวมค่าที่มี `"` ซึ่ง `ls-tree` แบบปกติ quote จนมองไม่เห็น) |
| 9 | 〃 | **ข้อ 2 · สูง** สคริปต์พิมพ์ `commit:path` แล้วบันทึก stdout ลง `/tmp/sec-check-*.txt` ถ้า path มีความลับ ผลตรวจจะเปิดเผยความลับนั้น | **กติกา `PATHS`**: พิมพ์ path ได้เฉพาะเมื่อ SEC-META-CTRL · SEC-A-META · SEC-B-META ผ่านทั้งสาม (`PATHS shown`) · กรณีอื่นทุก `  hit:` และ `  media:`/`  media-skip:` พิมพ์ `[path withheld]` (รัน (1) ไม่มี `SECRETS_FILE` จึงไม่มี path เลย) · SEC-G ไม่พิมพ์ชื่อสมาชิก · ชื่อ path/สมาชิกส่งผ่าน `printf … \|` แทน here-string ที่อาจพักลงดิสก์ · MEDIA-OPEN หยุดถ้าผลของ (2) ไม่มี `PATHS shown` · REC-DIFF รับบรรทัดใหม่ (`PATHS …` · `SEC-*-META …` · media แบบ withheld ซึ่งตรวจชนิด object ของ blob/commit) · ทดสอบแล้ว token และค่าปลอมใน stdout `0` ครั้งทุกกรณี และไม่มีไฟล์ใดบนดิสก์มีค่าปลอม · ลำดับ (1)–(5) ผ่านครบกับบล็อกใหม่ |
| 10 | Codex `cyolo1` (team.py ตรวจซ้ำ · ledger แถว `B13#r2` 2026-12-22 07:43 · ไฟล์ `B13.r2.review.md`) | ข้อ 1–2 ของรอบ 9 ไม่ถูกยกขึ้นอีก · **ข้อ 1 · สูง** TC-SYS-1: SYS1-TIME รัน `docker compose down -v --rmi all` ใน clone ที่อยู่ในโฟลเดอร์ชื่อ `app` เหมือน repo ทำงาน Compose จึงใช้ชื่อโปรเจกต์ `app` เดียวกันและลบ volume `pgdata` เดิมได้ | ทุกคำสั่ง compose ใน SYS1-TIME ใช้ `-p rr-sys1` และ `export COMPOSE_PROJECT_NAME=rr-sys1` · ตรวจว่า `config` ได้ชื่อ `rr-sys1` ก่อนล้าง · `--rmi all` → `--rmi local` (ไม่ลบ base image ที่ใช้ร่วม) · เทียบรายการ container/volume/image ที่ไม่ใช่ของ `rr-sys1` ก่อนล้าง หลังล้าง และตอนจบ (`foreign_lost=0` อยู่ใน regex ของเกณฑ์ผ่าน) · ตรวจพอร์ต 3430 ว่างก่อน `T0` · เพิ่มแถว "โปรเจกต์ Compose" ในหัวข้อ 2: ทุกคำสั่ง compose หลัง TC-SYS-1 จนจบรอบ C ใช้ `rr-sys1` ใน `/tmp/rr-clean/hw/app` · ยืนยันข้อบกพร่องและทดสอบ 15 กรณี (แถวรอบ 10 ในหัวข้อ 4.11) |
| 11 | Codex `cyolo1` (team.py ตรวจซ้ำ · ledger แถว `B13#r1` 2026-12-22 08:25 · ไฟล์ `B13.r1.review.md`) | ข้อ 1 ของรอบ 10 แก้ไปแล้วบางส่วน · **ข้อ 1 · สูง** TC-SYS-1 ใช้ชื่อโปรเจกต์คงที่ `rr-sys1` แล้วสั่ง `down -v` โดยไม่ตรวจว่ามีโปรเจกต์เดิมชื่อนี้อยู่หรือไม่ จึงลบ container และ volume ของงานอื่นได้ และ `foreign_lost` ไม่เห็นความเสียหายเพราะนับทรัพยากรชื่อนี้เป็นของการทดสอบตั้งแต่ต้น | SYS1-TIME สุ่มชื่อใหม่ทุกครั้ง `rr-sys1-<hex 8>` (บันทึกที่ `/tmp/rr-clean.project`) · ตรวจก่อนสร้างว่าไม่มี container/volume/network/image ที่มี label ของชื่อนี้หรือชื่อขึ้นต้น `P-`/`P_` ถ้ามีให้ `SYS1 FAIL project name in use … (nothing deleted)` · **ตัด `down -v` ออกจาก SYS1-TIME ทั้งหมด** (สคริปต์ไม่ลบอะไร) · `foreign_lost` นับทุกทรัพยากรที่มีตอนเริ่ม (รวม network) · ตรวจ `config` เพิ่มว่า volume/network ไม่ external และไม่มี `container_name`/`image:` คงที่ · เพิ่มบล็อก SYS1-DOWN (คำสั่ง `down -v` เดียวที่อนุญาต · เฉพาะชื่อในไฟล์ · ไม่ลบถ้ามี container ของชื่อนี้ที่เปิดจากที่อื่น) · ปรับแถว "โปรเจกต์ Compose" · RU-SYS · TC-SYS-1 · ความเสี่ยง · ทดสอบ 26 กรณีกับ docker ปลอม (รวมชื่อชน 5 แบบ) และกรณีชื่อชน 2 แบบกับ Docker จริง (แถวรอบ 11 ในหัวข้อ 4.11) |
| 12 | Codex `cyolo1` (team.py ตรวจซ้ำ) | _(รอผลตรวจซ้ำว่าข้อ 1 ของรอบ 11 แก้ครบ)_ | — |
