# CONTRACT · ReceiptRush (id12 · Track B · ข้อ 8)

สัญญากลางที่ทุกบล็อก (B02–B14) ต้องอ่านก่อนเขียนโค้ดหรือเอกสาร · เจ้าของ: **B01** · ฉบับ 1 (2026-12-21)

## 0. วิธีใช้สัญญานี้

- **ลำดับความสำคัญ:** ไฟล์ใน `/workspace/final-hw/brief-b/` (PROBLEM · WEB-SPEC · EVIDENCE-AND-SERVING · FORMATS-AND-REPO · RUBRIC · TRAINING-RECIPE · CENTRAL-README) > สัญญานี้ > ทางเลือกของแต่ละบล็อก · ถ้าสัญญานี้ขัดกับ brief ให้ทำตาม brief แล้วรายงานด้วยบรรทัด `BOARD: CONTRACT-ISSUE <หัวข้อ> <รายละเอียด>`
- **ห้ามแก้ไฟล์นี้** ยกเว้น B01 หรือผู้ควบคุม · บล็อกอื่นที่ต้องการเปลี่ยนสัญญาให้รายงาน `BOARD: CONTRACT-ISSUE ...` แล้วทำตามสัญญาเดิมไปก่อน
- path ทั้งหมดนับจากรากของ repo (`/workspace/final-hw/track-b` = `/workspace/plans/id12-receiptrush-b/app`)
- ค่าที่เป็นตัวพิมพ์ `โค้ด` คือค่าตายตัว ให้ใช้ตรงตัวอักษร (ตัวพิมพ์เล็ก/ใหญ่ต้องตรง)
- ป้ายเครื่องของข้อนี้: `hw-12b-<nonce6>` · ใน repo ใช้ `hw-12b-xxxxxx` แทนจนถึงวัน T0 · **ห้ามเขียนค่า nonce เต็ม, API key, token, HF token หรือรหัสผ่านจริงลงไฟล์ใด** (ใช้ `<AI_API_KEY>`)

### 0.1 ค่าตายตัวของข้อ 8 (จาก brief · ห้ามเปลี่ยน)

| เรื่อง | ค่า | ที่มา |
|---|---|---|
| โมเดลตั้งต้น · วิธีเทรน | `Qwen/Qwen3-VL-2B-Instruct` · LoRA · split `train` 800 · `validation` 100 · **ห้ามใช้ split `test`** | PROBLEM §2–§3 |
| Baseline | โมเดลตั้งต้น **ไม่ใส่ adapter** · system prompt · ขนาดภาพ · `temperature = 0` · `max_tokens` ชุดเดียวกับโมเดลที่เทรน · เปิดด้วย vLLM หลัง NGINX เหมือนกัน | PROBLEM §3 |
| `max_tokens` | **512** ทุกที่ (Dispatcher · eval · loadgen · val metric ตอนเทรน) | PROBLEM §3 |
| คำตอบของโมเดล (`raw.text`) | JSON 1 ก้อน ช่องเรียง `{"items": [{"name": "...", "qty": "...", "price": "..."}], "total": "..."}` · ยอดเงินเป็นข้อความตามที่พิมพ์ในใบ · อ่านยอดรวมไม่ได้ → `"total": null` | PROBLEM §4 |
| แปลงยอดเงิน | ตัดทุกตัวอักษรที่ไม่ใช่ `0`–`9` แล้วอ่านเป็นจำนวนเต็ม · `"60.000"` → 60000 · `"Rp 1,346,000"` → 1346000 · ไม่เหลือเลข → `null` | PROBLEM §2 |
| `answer` | `{"total": int\|null, "n_items": int, "sum_items": int, "conf_pct": int}` · JSON แปลงไม่ได้ (รวมคำตอบที่ถูกตัดที่ `max_tokens`) → `answer = null` และรายการเป็น `ERROR` ตาม G5 | PROBLEM §4 |
| ช่องคำตอบหลัก · ความมั่นใจ | `total` · `conf` = exp(ผลรวม `logprob` ของ token ที่ประกอบเป็นค่าของช่อง `total`) · `conf_pct` = ⌊`conf` × 100⌋ · **ห้ามให้โมเดลพิมพ์ความมั่นใจเอง** | WEB-SPEC กติกากลาง |
| โหมดจำลอง | ชื่อไฟล์ `i<I>_s<S>_t<T>` (มีข้อความต่อท้ายได้ เช่น `_a`) · `t0` = `total` เป็น `null` · `conf_pct` = 90 · ชื่อไฟล์แบบอื่น = `i2_s21000_t21000` | PROBLEM §4 |
| R1–R4 | R1 T ≥ 500000 → อย่างน้อย `WARN` · R2 \|S − T\| × 100 > T → อย่างน้อย `WARN` · R3 I = 0 → `ALERT` · R4 T เป็น `null` หรือ T ≤ 0 → `INVALID` · ไม่เข้าข้อใด → `OK` · G7 `INVALID` > `ALERT` > `WARN` > `OK` | PROBLEM §5 |
| เกณฑ์สีแดง G10 | อัตราปกติ **< 80.0** | PROBLEM §5 |
| SLO serving | p95 `ttft_ms` ≤ **2000** · p5 `speed_tps` ≥ **15.0** · error rate < **1%** | PROBLEM §8 |
| เป้าคุณภาพ | `total_exact_pct` ของ `trained` ≥ **85.0** และ ≥ Baseline + **5.0** | PROBLEM §7 |
| ขั้นผู้ใช้พร้อมกัน (แทร็ก B) | `1, 2, 4, 8, 16, 32, 64, 128, 256, 512` · warm-up 10 s + วัด 60 s · หยุดเมื่อไม่ผ่าน SLO 2 ขั้นติดกัน | EVIDENCE-AND-SERVING |
| พอร์ต | web `3430` · NGINX `8080` · upstream GPU 0 = `8001` · GPU 1 = `8002` | CENTRAL-README "2 แทร็ก" |

### 0.2 การตัดสินใจที่สัญญานี้กำหนด (brief ไม่ได้ระบุ)

| รหัส | การตัดสินใจ | เหตุผล |
|---|---|---|
| D1 | upstream API = **OpenAI-compatible `POST /v1/chat/completions`** ของ vLLM แบบ `stream: true` (SSE) · ภาพเป็น data URL base64 · mock · Dispatcher · eval · loadgen ใช้รูปแบบเดียวกันทุกตัวอักษร (§3.2) | serving แทร็ก B เป็น vLLM · loadgen ต้องสตรีม · ใช้ทางเดียวทั้งระบบ |
| D2 | vLLM 1 process ต่อ GPU เสิร์ฟ 2 ชื่อ: `baseline` (`--served-model-name baseline` = โมเดลตั้งต้น ไม่ใส่ adapter) และ `trained` (`--enable-lora --lora-modules trained=<ADAPTER_DIR>`) · web ใช้ `AI_MODEL=trained` | Baseline เปิดด้วย vLLM หลัง NGINX เหมือนกัน · ไม่ต้องรีสตาร์ตระหว่างวัด 2 รอบ |
| D3 | `mock-ai-0` และ `mock-ai-1` ใช้ network namespace ของ `nginx` (`network_mode: "service:nginx"`) แล้วฟังที่ `8001` และ `8002` → upstream โหมดจำลองคือ `127.0.0.1:8001` และ `127.0.0.1:8002` | `X-Upstream` รูปแบบเดียวกับโหมด GPU · `docker compose stop mock-ai-1` → พอร์ต 8002 ปฏิเสธทันที → NGINX failover (V16) |
| D4 | Dispatcher ส่ง header `X-Attempt: <1-3>` และ `X-Item-Name: <encodeURIComponent(ชื่อไฟล์)>` · mock ใช้ 2 ค่านี้ตัดสินผล · vLLM ไม่สนใจ header ทั้งสอง | ภาพเป็น data URL ไม่มีชื่อไฟล์ · ครั้งที่ 1–3 อาจไปคนละ mock จึงห้ามใช้ตัวนับภายใน |
| D5 | ชนิดไฟล์ของ G2 ตัดสินจาก **นามสกุล** `.jpg` `.jpeg` `.png` (ไม่สนตัวพิมพ์) · ไม่ตรวจ magic bytes · ไฟล์ 0 ไบต์ → `G2_EMPTY` · MIME ของ data URL: `.png` → `image/png` · อื่น → `image/jpeg` | ชุดทดสอบของผู้สอนอาจสร้างไฟล์ขนาดพอดี 5 MB ด้วยไบต์สังเคราะห์ · โหมด GPU ไฟล์ที่ไม่ใช่ภาพจริงจะได้ HTTP 400 จาก vLLM → `ERROR` ตาม G5 |
| D6 | ลำดับการตรวจชุด: G12 (สิทธิ์) → G1 → G3 → G2 → G6 · ปฏิเสธที่ข้อแรกที่ผิด ไม่บันทึกรายการใด | ข้อความ error คาดเดาได้ |
| D7 | G5 ลองซ้ำ **ใน worker เดิม** (ไม่คืนเข้าคิว) รอ `RETRY_BACKOFF_MS` ระหว่างครั้ง · `data-seq` ได้ครั้งเดียวตอนหยิบครั้งแรก | G4 วัดจาก `data-seq` ของการหยิบครั้งแรก |
| D8 | `original_status` = สถานะที่กติกาตัดสิน (ตั้งครั้งเดียวตอนได้สถานะสุดท้าย ไม่เปลี่ยนเมื่อแก้ผล) · `status` = สถานะปัจจุบันหลังแก้ผล · ประวัติทุกครั้งอยู่ในตาราง `overrides` | G8 "เก็บสถานะเดิม ผู้แก้ และเวลา" |
| D9 | แก้ผลได้เฉพาะรายการที่มีสถานะสุดท้ายแล้ว (`OK` `WARN` `ALERT` `INVALID` `ERROR`) · สถานะใหม่ ∈ `OK` `WARN` `ALERT` `INVALID` | `QUEUED`/`PROCESSING` ยังไม่มีผลให้แก้ |
| D10 | ไม่ได้ล็อกอิน → 302 ไป `/login` · ล็อกอินแล้วแต่บทบาทไม่มีสิทธิ์ → HTTP 403 · หน้า `/login` **ไม่** พาผู้ที่ล็อกอินแล้วไปหน้าอื่นเอง | WEB-SPEC "ถูกพากลับ /login หรือได้รหัส 403" |
| D11 | `/api/test/reset` ใช้ `TRUNCATE` **ไม่** `RESTART IDENTITY` · Dispatcher เขียนผลด้วย `WHERE id=$1 AND status='PROCESSING'` | กันผลของคำขอที่ค้างก่อน reset ทับรายการใหม่ |
| D12 | โค้ดฝั่งเซิร์ฟเวอร์เรียกกติกาผ่าน `hw/app/web/lib/active-rules.mjs` เท่านั้น (`BUG_MODE=1` สลับเป็นชุดที่มีบั๊ก) · ห้าม import `rules.mjs` ตรงนอกจากในชุดทดสอบ | BUG_MODE เปลี่ยนที่จุดเดียว |
| D13 | คำตอบ 200 ที่ `answer = null` (JSON เสีย / ถูกตัด) **นับเป็นครั้งที่ไม่สำเร็จ** ของ G5 (`error="bad_json"` / `"truncated"`) → ลองซ้ำ → ครบ 3 ครั้ง = `ERROR` · สตรีมขาดก่อน `[DONE]` ก็นับเป็นไม่สำเร็จ (`"stream_broken"`) · สคริปต์วัดผลส่ง 1 ครั้งต่อรายการ ไม่ลองซ้ำ | PROBLEM §4 "รายการเป็น `ERROR` ตาม G5" |
| D14 | บรรทัดผลที่ **การเรียกล้ม** (HTTP ≠ 200 · timeout · เชื่อมต่อไม่ได้ · สตรีมขาด) ใช้ `"raw": {"text": "", "logprobs": [], "completion_tokens": 0}` (รายละเอียดใส่ใน `error`) · บรรทัดที่ **คำตอบแปลงไม่ได้** เก็บ `raw` เต็มตามที่ได้รับ · ทั้ง 2 แบบ `answer = null` | `answer` ต้องคำนวณซ้ำจาก `raw` ได้ตรงทุกบรรทัด (K9) |
| D15 | หน้า `report` แสดง `report-row` ครบ 2 แถว (`U1` `U2`) เสมอ แม้ไม่มีรายการ (`data-ok-rate="NA"` · `data-alert="none"`) | "1 แถวต่อ 1 หน่วยงาน" |
| D16 | web = Next.js (pages router) ที่ถูกโหลดใน custom server `hw/app/web/server.mjs` ซึ่งรับ `/api/*` เอง ตรวจสิทธิ์หน้า และรัน Dispatcher ใน process เดียวกัน | แยกเจ้าของไฟล์ API (B05) กับ UI (B06) ได้ชัด |
| D17 | ค่ายอดเงินที่ไม่ใช่ string ใช้ข้อความแบบ Python `str()` ของค่าที่ `json.loads` ได้ (int `60000` → `"60000"` · float `60.0` → `"60.0"` → 600) · array/object → `null` · JSON ต้องเป็น RFC 8259 (ปฏิเสธ `NaN` `Infinity`) | ผู้ตรวจคำนวณซ้ำด้วย Python · JS เลียนแบบด้วย `JSON.parse` reviver `context.source` (Node 22) |
| D18 | token ของค่า `total` เลือกจาก **ช่วงไบต์ UTF-8** ที่ทับกับค่า (ไม่รวมเครื่องหมายคำพูดของ string) โดยใช้ `bytes` ของ vLLM · `raw.logprobs` เก็บเฉพาะ token ที่เลือก · ไม่มี token (ไม่มี key `total`) → `[]` → `conf_pct = 100` ตามสูตร exp(0) | `conf_pct` คำนวณซ้ำได้จาก `raw.logprobs` อย่างเดียว · ทนต่อการถอดรหัส token ภาษาไทย |
| D19 | ขนาดภาพควบคุมที่จุดเดียว: `max_pixels = IMAGE_SIZE × IMAGE_SIZE` ของ processor Qwen (เทรน) = `--mm-processor-kwargs` ของ vLLM (serve) · ผู้เรียกทุกตัวส่ง **ไบต์ภาพเดิม** ไม่ย่อเอง | "ขนาดภาพชุดเดียวกัน" ทั้ง Baseline · trained · serving · web ไม่ต้องมีไลบรารีภาพ |
| D20 | prompt มีแหล่งเดียว `hw/results/train/prompt.md` (B08) รูปแบบตาม §6.6 · web อ่านจาก `PROMPT_FILE` (compose mount `../results/train` แบบอ่านอย่างเดียว) · eval/loadgen อ่านไฟล์เดียวกัน | "prompt ชุดเดียว" PROBLEM §10 |
| D21 | "ถูกตัดที่ `max_tokens`" = `completion_tokens` ≥ 512 **หรือ** `finish_reason == "length"` → `answer = null` | คำนวณซ้ำจาก `raw.completion_tokens` ได้ |
| D22 | `predictions.jsonl` และ `loadgen_raw.jsonl` มีเฉพาะช่องตาม brief (§6) ไม่เพิ่มช่อง · `ttft_ms` · `speed_tps` เป็นค่าที่คำนวณจาก `t_*` ไม่เขียนลงไฟล์ | กัน schema ไม่ตรง (K9 · K10) |
| D23 | ข้อความของ mock กำหนดแน่นอนจากชื่อไฟล์ (§3.4) · คำพิเศษสำหรับทดสอบของทีม: `mockbadjson` (ข้อความไม่ใช่ JSON) · `mocktrunc` (ตัดครึ่ง + `finish_reason="length"`) | ทดสอบเส้นทาง `ERROR` ของ D13 ได้ในโหมดจำลอง |

---

## 1. Service และพอร์ต

### 1.1 docker compose (โหมดจำลอง · เครื่องเรา · `hw/app/docker-compose.yml`)

| service | build / image | พอร์ตใน container | เปิดออก host | หน้าที่ |
|---|---|---|---|---|
| `web` | build `./web` (Node 22 bookworm-slim) | `3430` | `3430:3430` | Next.js UI + `/api/*` + Dispatcher (in-process) |
| `db` | `postgres:16-alpine` | `5432` | ไม่เปิด | PostgreSQL · บัญชี รายการ ผล ประวัติแก้ผล · Outbox · volume `pgdata` |
| `nginx` | `nginx:1.27-alpine` + template (envsubst) | `8080` | ไม่เปิด | `least_conn` + Passive Failover · `proxy_buffering off` · ตรวจ Bearer · `log_format hw` · ล็อกที่ `hw/app/logs/` |
| `mock-ai-0` | build `./mock-ai` · `network_mode: "service:nginx"` | `8001` (ใน netns ของ nginx) | ไม่เปิด | upstream กลุ่ม GPU 0 จำลอง (OpenAI-compatible stream) |
| `mock-ai-1` | build `./mock-ai` · `network_mode: "service:nginx"` | `8002` (ใน netns ของ nginx) | ไม่เปิด | upstream กลุ่ม GPU 1 จำลอง |

- ชื่อ service ต้องเป็น 5 ชื่อนี้เท่านั้น (WEB-SPEC §1) · ห้ามเปิดพอร์ตอื่นออก host (กันชนพอร์ตในเครื่องตรวจ)
- `web` `depends_on`: `db` (condition `service_healthy` · healthcheck `pg_isready`) · `nginx` (started) · `mock-ai-*` `depends_on: nginx`
- `web` ตั้ง `extra_hosts: ["host.docker.internal:host-gateway"]` เพื่อใช้ SSH tunnel ในโหมด GPU
- `web` mount `../../.git:/repo-git:ro` (อ่านรหัส commit แบบสั้นจาก `HEAD`) · อ่านไม่ได้ใช้ env `GIT_COMMIT` · ไม่มีอีกแสดง `unknown`
- `web` mount `../results/train:/app/prompt:ro` → `PROMPT_FILE=/app/prompt/prompt.md` (D20)
- `nginx` mount `./logs:/var/log/hw` → ได้ `hw/app/logs/nginx_access.log` และ `hw/app/logs/nginx_error.log` บน host
- เปิดระบบ: `cd hw/app && cp .env.example .env && docker compose up -d --build` → `GET http://127.0.0.1:3430/api/health` = 200 `{"status":"ok"}` ภายใน 600 วินาที · ชุด 30 รายการได้สถานะสุดท้ายครบภายใน 60 วินาที

### 1.2 เครื่องที่เช่า (โหมด GPU · 1 โหนด × 2 GPU)

| ส่วน | ที่อยู่ | หมายเหตุ |
|---|---|---|
| NGINX | `0.0.0.0:8080` (พอร์ตเดียวที่เปิดออก) | `least_conn` · `proxy_buffering off` · `proxy_next_upstream error timeout non_idempotent` · `max_fails=1 fail_timeout=30s` (ค่าเริ่มของบทเรียน ปรับได้ รายงานใน `SERVING.md`) |
| กลุ่ม GPU 0 | `127.0.0.1:8001` · `CUDA_VISIBLE_DEVICES=0` | vLLM 1 replica · `--host 127.0.0.1` |
| กลุ่ม GPU 1 | `127.0.0.1:8002` · `CUDA_VISIBLE_DEVICES=1` | Failover หยุด replica นี้ที่วินาทีที่ 30 |
| ล็อก NGINX | `/root/hw/results/serving/nginx_access.log` · `/root/hw/results/serving/nginx_error.log` | เขียนตรงขณะรัน ไฟล์เดียวต่อเนื่องตั้งแต่ช่วง `eval` ถึงจบ `failover` ห้ามหมุน/ตัดไฟล์ (reload NGINX ได้) |
| eval · loadgen | ยิงที่ `http://127.0.0.1:8080` เท่านั้น | ห้ามเรียก upstream ตรง |

| แบบ | upstream ใน NGINX | vLLM | ไฟล์ conf ที่ commit |
|---|---|---|---|
| `c1` | `127.0.0.1:8001` | 1 replica GPU 0 · `--max-num-seqs 1` | `hw/results/serving/nginx_c1.conf` |
| `c2` | `127.0.0.1:8001` | 1 replica GPU 0 · Continuous Batching `--max-num-seqs 256` (≥ 2) | `hw/results/serving/nginx_c2.conf` |
| `c3` · eval · failover | `127.0.0.1:8001` + `127.0.0.1:8002` | 2 replica (GPU 0 และ GPU 1) · `--max-num-seqs 256` | `hw/results/serving/nginx.conf` |

- คำสั่ง vLLM แนะนำ (B10 ตรวจกับรุ่นที่ pin): `vllm serve Qwen/Qwen3-VL-2B-Instruct --host 127.0.0.1 --port <8001|8002> --served-model-name baseline --enable-lora --max-lora-rank <≥ lora_rank> --lora-modules trained=<ADAPTER_DIR> --max-model-len <MAX_MODEL_LEN> --max-num-seqs <n> --gpu-memory-utilization 0.90 --limit-mm-per-prompt '{"image":1}' --mm-processor-kwargs '<processor_kwargs ของ D19>' --generation-config vllm`
- `--generation-config vllm` กันค่า sampling จาก `generation_config.json` ของโมเดล (เช่น `top_k`, penalty) มาปนกับคำขอ · คำขอทุกครั้งตั้ง `temperature: 0`
- เว็บบนเครื่องเราเรียกเครื่องที่เช่าผ่าน SSH tunnel: `ssh -N -L 18080:127.0.0.1:8080 root@<vast-host> -p <port>` แล้วตั้ง `AI_BASE_URL=http://host.docker.internal:18080` (หรือ URL สาธารณะของพอร์ต 8080 ที่ Vast.ai map ให้)
- NGINX ถือว่า `8001` = กลุ่ม GPU 0 · `8002` = กลุ่ม GPU 1 · ห้ามมี upstream นอก `127.0.0.1`

---

## 2. Environment และ `.env.example`

ไฟล์ `hw/app/.env.example` (เจ้าของ B01) คือค่าโหมดจำลองที่ใช้ได้ทันที · `.env` จริงไม่ commit (`.gitignore` มีแล้ว) · compose ควรส่งค่าแบบ `environment: KEY: ${KEY:-<ค่าเริ่ม>}` เพื่อให้ทั้ง `.env` และ shell env (เช่น `BUG_MODE=1 docker compose up -d`) ใช้ได้

### 2.1 ตัวแปรของเครื่องเรา (`hw/app/.env`)

| ตัวแปร | ค่าใน `.env.example` | ผู้ใช้ | ความหมาย |
|---|---|---|---|
| `AI_MODE` | `mock` | web | `mock` หรือ `gpu` · แสดงใน `build-stamp` · โค้ดกติกาและ Dispatcher เป็นชุดเดียวกันทั้ง 2 โหมด |
| `ENABLE_TEST_API` | `1` | web | `1` เปิด `/api/test/*` · ค่าอื่น → `/api/test/*` ตอบ 404 |
| `TEST_KEY` | `hw-test-key` | web | ค่าที่ต้องตรงกับ header `X-Test-Key` |
| `BUG_MODE` | `0` | web | `1` → `active-rules.mjs` ใช้กติกาที่มีบั๊ก 3 ข้อ (§8.6) |
| `MOCK_DELAY_MS` | `200` | mock-ai-0/1 | เวลาต่อรายการ (มิลลิวินาที) ก่อนเริ่มตอบ ทั้ง 200 และ 500 |
| `STUDENT_TAG` | `hw-12b-xxxxxx` | web · nginx · mock | ป้ายเครื่อง · วัน T0 เจ้าของงานแก้เป็น `hw-12b-<nonce6>` ทั้งใน `.env.example` และ `.env` |
| `SEED_PASSWORD` | `Hw-test-pass` | web | รหัสผ่านของ 4 บัญชีที่ seed ตอนเริ่ม (โหมด GPU ตั้งค่าของตัวเองใน `.env`) |
| `SESSION_SECRET` | `mock-only-session-secret-not-for-gpu-mode` | web | กุญแจ HMAC ของ cookie session (ค่าจำลอง ไม่ใช่ความลับจริง) |
| `GIT_COMMIT` | ว่าง | web | สำรองเมื่ออ่าน `/repo-git` ไม่ได้ |
| `VAST_INSTANCE_ID` | ว่าง | web | โหมด GPU แสดงใน `build-stamp` |
| `POSTGRES_USER` · `POSTGRES_PASSWORD` · `POSTGRES_DB` | `receiptrush` · `receiptrush-local-only` · `receiptrush` | db | ค่าของ container ในเครื่อง (ไม่ใช่ความลับจริง) |
| `DATABASE_URL` | `postgres://receiptrush:receiptrush-local-only@db:5432/receiptrush` | web | |
| `AI_BASE_URL` | `http://nginx:8080` | web (Dispatcher) | ต่อท้ายด้วย `/v1/chat/completions` · โหมด GPU: `http://host.docker.internal:18080` |
| `AI_API_KEY` | `mock-only-not-a-secret` | web · nginx · mock | Bearer key · โหมด GPU ใส่ค่าจริงใน `.env` เท่านั้น |
| `AI_MODEL` | `trained` | web | ชื่อโมเดลในคำขอ (`trained` หรือ `baseline`) |
| `AI_MAX_TOKENS` | `512` | web | ต้องเป็น 512 (PROBLEM §3) |
| `AI_TIMEOUT_MS` | `60000` | web | timeout ต่อครั้ง นับถึง chunk สุดท้าย (G5: เกิน 60 วินาที = ไม่สำเร็จ) |
| `PROMPT_FILE` | `/app/prompt/prompt.md` | web | prompt ชุดเดียว (D20) · อ่านไม่ได้: `mock` ใช้ prompt สำรอง `{"system":"ReceiptRush mock prompt","user":"Read this receipt."}` และ log เตือน · `gpu` ไม่ส่งคำขอ ตั้ง `error="prompt_missing"` (นับเป็นครั้งที่ไม่สำเร็จ) |
| `AI_UPSTREAMS` | `127.0.0.1:8001,127.0.0.1:8002` | web (telemetry) | รายการแถว `upstream-row` ที่แสดงเสมอ (ทั้ง 2 โหมด) |
| `DISPATCH_CONCURRENCY` | `4` | web | จำนวน worker ที่ส่งพร้อมกัน |
| `DISPATCH_POLL_MS` | `100` | web | รอบตรวจคิวเมื่อคิวว่างหรือหยุดอยู่ |
| `RETRY_BACKOFF_MS` | `200` | web | รอก่อนลองซ้ำ (G5) |
| `MOCK_TOKEN_MS` | `0` | mock | หน่วงระหว่าง chunk ของสตรีม (มิลลิวินาที) · ใช้ทดสอบ loadgen |

ตัวแปรที่ compose ตั้งเองต่อ service (ไม่อยู่ใน `.env`): `MOCK_PORT=8001` / `8002` · `MOCK_NAME=mock-ai-0` / `mock-ai-1` · `PORT=3430` (web) · `TZ=UTC` ทุก container (วันของรายงานคิดเป็น Asia/Bangkok ในโค้ด)

**การเพิ่มตัวแปร:** B05 และ B07 เพิ่ม key ใหม่ต่อท้าย `.env.example` ได้ในหัวข้อ `# --- added by Bxx ---` โดยไม่แก้ key เดิม และต้องแจ้ง `BOARD:` · บล็อกอื่นแจ้ง `BOARD: CONTRACT-ISSUE`

### 2.2 ตัวแปรของเครื่องที่เช่า (ตั้งใน shell หรือ `~/hw/serve.env` ที่ไม่ commit)

| ตัวแปร | ใช้ใน | ความหมาย |
|---|---|---|
| `NONCE` | train · eval · loadgen · dashboard | **อ่านจาก env เท่านั้น ห้ามเขียนลงไฟล์ ห้ามพิมพ์ลงล็อก** · ใช้คำนวณ `SEED` และ `ORDER` |
| `STUDENT_TAG` | ทุกสคริปต์ | ค่า `tag` ของทุกบรรทัดในทุกล็อก · ต้องตรง `^hw-12b-[a-z0-9]{6}$` และเท่ากับ `hw-12b-` + 6 ตัวแรกของ `NONCE` (สคริปต์ตรวจแล้วหยุดถ้าไม่ตรง) |
| `AI_API_KEY` | nginx · eval · loadgen | Bearer key (NGINX อ่านจากไฟล์ include ที่ไม่ commit) |
| `HF_TOKEN` | train (ถ้าจำเป็น) | อ่านจาก env เท่านั้น · **ไม่ตั้ง `HF_HUB_OFFLINE=1` ตอนเทรน** |
| `BASE_MODEL` | train · serve | `Qwen/Qwen3-VL-2B-Instruct` |
| `ADAPTER_DIR` | train · serve | ค่าเริ่ม `/root/hw/results/train/weights/adapter` · `adapter.tar.gz` อยู่ที่ `/root/hw/results/train/weights/adapter.tar.gz` (asset ของ Release · sha256 ต้องอยู่ใน heartbeat ก่อน `teardown`) |
| `IMAGE_SIZE` | train · serve | ด้านของภาพสูงสุดแบบพื้นที่ · `max_pixels = IMAGE_SIZE²` (D19) · B08 เลือก (แนะนำเริ่ม 1024) และบันทึกใน `train-config.json` |
| `MAX_TOKENS` | train (val metric) · eval · loadgen | `512` |
| `MAX_MODEL_LEN` | serve | ค่าเริ่ม `4096` (ต้องพอสำหรับ token ภาพ + prompt + 512) |
| `MAX_NUM_SEQS` · `GPU_MEMORY_UTILIZATION` · `MAX_LORA_RANK` | serve | `c1` = 1 · อื่น 256 · `0.90` · ≥ `lora_rank` |
| `VLLM_VERSION` | serve (setup) | รุ่นที่ pin · บันทึกใน `model-card.json` ช่อง `vllm_version` และ `SERVING.md` |
| `PROMPT_FILE` | train · eval · loadgen | ค่าเริ่ม `/root/hw/results/train/prompt.md` (สำเนาของไฟล์ใน repo ไบต์ต่อไบต์ เพื่อให้ sha256 อยู่ใน heartbeat) |
| `AI_BASE_URL` | eval · loadgen | ค่าเริ่ม `http://127.0.0.1:8080` |
| `HW_RESULTS` | train · eval · loadgen · failover | ค่าเริ่ม `/root/hw/results` · phase file `~/hw/PHASE` |

- `SEED = int(sha256(NONCE)[:8], 16)` (ใส่ใน `train-config.json` ช่อง `seed` และใช้กับทุกไลบรารี) · `ORDER = sorted(IDS, key=lambda i: sha256(f"{NONCE}:{i}"))` (IDS = คอลัมน์ `id` ของ `manifest.csv`) · loadgen: ผู้ใช้ `u` คำขอที่ `j` ใช้ `ORDER[(u + j) % len(ORDER)]`
- เวลาในทุกไฟล์ผล: UTC ISO 8601 ละเอียดมิลลิวินาที ลงท้าย `Z` เช่น `2026-12-20T08:15:30.123Z` (JS `new Date().toISOString()` · Python `datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")`)
- ทุกไฟล์ผลเขียนผ่าน `.tmp` แล้ว rename (ไฟล์ทั้งก้อน) หรือ append + flush ต่อบรรทัด (JSONL/CSV ที่เขียนขณะรัน) · สคริปต์ resume ได้ ไม่เขียนทับของเดิมที่ถูกต้อง

---

## 3. HTTP contract: เบราว์เซอร์ → web → NGINX → vLLM

```text
เบราว์เซอร์ --HTTP :3430--> web (server.mjs: /api/* + Next.js pages)
                              |  INSERT items (QUEUED) + item_files     PostgreSQL (Outbox)
                              |  Dispatcher: pick (G4) -> PROCESSING
                              +--POST /v1/chat/completions (stream) + Bearer + X-Attempt + X-Item-Name--> NGINX :8080
                              |                                         --least_conn--> vLLM 8001 / 8002 (mock-ai-0 / mock-ai-1)
                              <--200 text/event-stream + X-Request-Id + X-Upstream--  <-- SSE chunks ... [DONE]
                              |  sseCollect -> raw {text, logprobs, completion_tokens} -> parseModelText -> decideStatus -> UPDATE items
```

### 3.1 Web API (B05 เขียน · B06 และชุดทดสอบเรียก)

ทุก error ตอบ JSON `{"error": "<CODE>", "message": "<ข้อความภาษาไทย>"}` · ทุกคำตอบเป็น `application/json; charset=utf-8` ยกเว้น CSV · ห้ามเพิ่ม route/ตัวกรองที่ WEB-SPEC ไม่ได้กำหนดนอกจากตารางนี้

| Method · path | สิทธิ์ | Request | สำเร็จ | ผิดพลาด |
|---|---|---|---|---|
| `GET /api/health` | ทุกคน | — | 200 `{"status":"ok"}` (เมื่อ DB พร้อมและ migrate แล้ว · ไม่ขึ้นกับ AI) | 503 `{"status":"starting"}` |
| `GET /api/build` | ทุกคน | — | 200 `{"tag","mode","commit","utc","instance"}` | — |
| `POST /api/login` | ทุกคน | JSON `{"username","password"}` | 200 `{"user":{"username","role","unit"},"home":"/submit"}` + `Set-Cookie: rc_session=...` | 401 `BAD_CREDENTIALS` |
| `POST /api/logout` | ทุกคน | — | 200 `{"ok":true}` + ลบ cookie | — |
| `GET /api/me` | ล็อกอิน | — | 200 `{"username","role","unit"}` | 401 `UNAUTHENTICATED` |
| `POST /api/batches` | `staff` | `multipart/form-data`: `files` (ซ้ำได้ 0–n ไฟล์) · `urgent` (`true` `1` `on` = ด่วน · อื่น ๆ/ไม่มี = ปกติ) | 201 `{"batch_id","accepted":n,"items":[{"id","item","status":"QUEUED"}]}` | 400 `G1_EMPTY` `G1_TOO_MANY` `G3_URGENT_LIMIT` `G2_TYPE` `G2_EMPTY` `G2_SIZE` · 429 `G6_CAPACITY` + header `Retry-After: <วินาที>` + body `"retry_after"` · 401 · 403 |
| `GET /api/items` | `staff` (หน่วยงานตัวเอง) · `reviewer` (ทุกหน่วย) | — | 200 `{"items":[Item…]}` ใหม่อยู่บน (`id DESC`) **ไม่แบ่งหน้า** | 401 · 403 |
| `GET /api/items/:id` | เหมือน `GET /api/items` | — | 200 `{"item":Item,"raw":{"text","logprobs","completion_tokens"}\|null,"overrides":[{"old_status","new_status","reason","by","at"}…]}` (ใช้แสดง "เดิมระบบอ่านออกมาว่าอะไร") | 401 · 403 · 404 `NOT_FOUND` |
| `POST /api/items/:id/override` | `reviewer` | JSON `{"status","reason"}` | 200 `{"item":Item}` | 400 `G8_REASON_SHORT` `BAD_STATUS` `NOT_FINAL` · 403 `FORBIDDEN` · 404 `NOT_FOUND` |
| `GET /api/report?date=YYYY-MM-DD` | `reviewer` | ไม่ใส่ `date` = วันนี้ตาม Asia/Bangkok | 200 `{"date","threshold":"80.0","rows":[ReportRow U1, ReportRow U2]}` | 400 `BAD_DATE` · 401 · 403 |
| `GET /api/report.csv?date=YYYY-MM-DD` | `reviewer` | เหมือนด้านบน | 200 `text/csv; charset=utf-8` · `Content-Disposition: attachment; filename="report-<date>.csv"` · header G11 + 1 บรรทัดต่อหน่วย (`U1` แล้ว `U2`) · ขึ้นบรรทัดด้วย `\n` | เหมือนด้านบน |
| `GET /api/telemetry` | `admin` | — | 200 `{"pending":P,"dispatcher":{"paused","urgent_streak","last_seq"},"upstreams":[{"upstream","state","count","last_ok_at","last_status"}]}` | 401 · 403 |
| `POST /api/test/reset` | header `X-Test-Key` | — | 200 `{"ok":true}` (ล้างรายการ ผล ประวัติแก้ผล attempts · คงบัญชี · Dispatcher ทำงาน · `last_seq=0` · `urgent_streak=0`) | 404 `TEST_API_DISABLED` · 403 `BAD_TEST_KEY` |
| `POST /api/test/dispatcher` | header `X-Test-Key` | JSON `{"paused":true}` หรือ `{"paused":false}` | 200 `{"paused":<bool>}` | 400 · 404 · 403 |

**Item (JSON)**

```json
{"id": 41, "item": "i2_s21000_t21000_a.jpg", "unit": "U1", "urgent": false,
 "status": "OK", "original_status": "OK", "seq": 7, "attempts": 1,
 "upstream": "127.0.0.1:8002", "request_id": "5b1e0c7a9d2f4e6b8a1c3d5e7f901234",
 "received_at": "2026-12-21T04:10:00.000Z", "finished_at": "2026-12-21T04:10:00.420Z",
 "answer": {"total": 21000, "n_items": 2, "sum_items": 21000, "conf_pct": 90}, "error": null,
 "override": null}
```

- `original_status` เป็น `null` จนกว่าจะได้สถานะสุดท้าย · `seq` `upstream` `request_id` `answer` `finished_at` เป็น `null` เมื่อยังไม่มี · `ERROR` มี `answer = null` และ `error` = สาเหตุของครั้งสุดท้าย
- `override` = `null` หรือ `{"old_status","new_status","reason","by","at"}` ของการแก้ครั้งล่าสุด

**ReportRow (JSON):** `{"unit":"U1","total":10,"ok":8,"warn":1,"alert":1,"invalid":0,"error":0,"ok_rate":"80.0","alert_flag":"none"}` · `total` = OK+WARN+ALERT+INVALID+ERROR ของรายการที่ `received_at` ตรงวันนั้นตาม Asia/Bangkok · ใช้ `status` หลังแก้ผล

**ข้อความไทยที่แนะนำ** (แสดงใน `submit-error` / `override-error` / `login-error`): `G1_EMPTY` "กรุณาเลือกภาพใบเสร็จอย่างน้อย 1 ภาพ" · `G1_TOO_MANY` "ส่งได้ไม่เกิน 30 ภาพต่อชุด" · `G2_TYPE` "รับเฉพาะไฟล์ JPG หรือ PNG" · `G2_EMPTY` "ไฟล์ว่าง (0 ไบต์) ส่งไม่ได้" · `G2_SIZE` "ไฟล์ต้องมีขนาดไม่เกิน 5 MB" · `G3_URGENT_LIMIT` "ชุดด่วนส่งได้ไม่เกิน 5 ภาพ" · `G6_CAPACITY` "คิวงานปกติเต็ม กรุณาส่งใหม่ในอีก {retry_after} วินาที" · `G8_REASON_SHORT` "เหตุผลต้องยาวอย่างน้อย 10 ตัวอักษร" · `BAD_CREDENTIALS` "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"

**บัญชีและ session**

| ชื่อผู้ใช้ | `role` | `unit` | หน้าแรกหลังล็อกอิน |
|---|---|---|---|
| `staff1` | `staff` | `U1` (แผนกขาย) | `/submit` |
| `staff2` | `staff` | `U2` (แผนกที่ปรึกษา) | `/submit` |
| `reviewer1` | `reviewer` | `null` | `/results` |
| `admin1` | `admin` | `null` | `/telemetry` |

- seed ตอนเริ่ม web แบบ idempotent · รหัสผ่าน = `SEED_PASSWORD` · hash ด้วย `node:crypto` scrypt (รูปแบบ `scrypt$<salt_b64>$<hash_b64>`) ไม่ใช้ native dependency
- cookie `rc_session` = `base64url(JSON payload).base64url(HMAC-SHA256(SESSION_SECRET))` · payload `{"uid","username","role","unit","iat"}` · `HttpOnly` · `SameSite=Lax` · `Path=/` · อายุ 12 ชั่วโมง · `/api/test/reset` ไม่ล้าง session

**การป้องกันหน้า (server.mjs ทำก่อนส่งต่อให้ Next.js)**

| path | บทบาทที่เข้าได้ | ไม่ได้ล็อกอิน | บทบาทไม่มีสิทธิ์ |
|---|---|---|---|
| `/login` | ทุกคน | แสดงฟอร์ม | แสดงฟอร์ม (ไม่ redirect) |
| `/` | — | 302 `/login` | 302 ไปหน้าแรกของบทบาท |
| `/submit` | `staff` | 302 `/login` | 403 |
| `/results` | `staff` · `reviewer` | 302 `/login` | 403 |
| `/report` | `reviewer` | 302 `/login` | 403 |
| `/telemetry` | `admin` | 302 `/login` | 403 |

หน้า 403 เป็น HTML ภาษาไทย ("ไม่มีสิทธิ์เข้าหน้านี้") มี `data-testid="forbidden-message"` และ `build-stamp` · API ตอบ 401 `UNAUTHENTICATED` / 403 `FORBIDDEN`

### 3.2 Dispatcher → NGINX → vLLM: `POST /v1/chat/completions` (OpenAI-compatible)

**คำขอ** (Dispatcher · สคริปต์ eval · loadgen ใช้รูปแบบเดียวกัน)

```http
POST /v1/chat/completions HTTP/1.1
Host: <host ของ AI_BASE_URL>
Authorization: Bearer <AI_API_KEY>
Content-Type: application/json
Accept: text/event-stream
X-Attempt: 2                         (Dispatcher ส่งเสมอ 1–3 · eval/loadgen ส่ง 1)
X-Item-Name: i2_s21000_t21000_a.jpg  (encodeURIComponent ของชื่อไฟล์ · eval/loadgen ส่ง basename ของไฟล์ input)
```

```json
{"model": "trained",
 "messages": [
   {"role": "system", "content": "<SYSTEM จาก prompt.md>"},
   {"role": "user", "content": [
     {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,<ไบต์ภาพเดิม base64>"}},
     {"type": "text", "text": "<USER จาก prompt.md>"}]}],
 "temperature": 0,
 "max_tokens": 512,
 "stream": true,
 "stream_options": {"include_usage": true},
 "logprobs": true,
 "top_logprobs": 1}
```

| ช่อง | ข้อกำหนด |
|---|---|
| `model` | `trained` (LoRA) หรือ `baseline` (โมเดลตั้งต้นไม่ใส่ adapter) ตาม D2 · web ใช้ `AI_MODEL` · eval รอบแรก `baseline` รอบสอง `trained` · loadgen ใช้ `trained` |
| `messages` | system 1 ข้อความ + user 1 ข้อความที่มี **ภาพก่อน ข้อความทีหลัง** · ข้อความจาก `prompt.md` ตรงตัวอักษร (D20) · ห้ามใส่ชื่อไฟล์หรือข้อมูลอื่นลงใน prompt |
| ภาพ | data URL `data:<mime>;base64,<...>` ของ **ไบต์ไฟล์เดิม** (D19 · ไม่ย่อเอง) · mime ตาม D5 (eval/loadgen ใช้ magic bytes: PNG `89504e47` → `image/png` · อื่น → `image/jpeg`) · ภาพ 5 MB ≈ 6.7 MB หลัง base64 (NGINX `client_max_body_size 32m`) |
| sampling | `temperature: 0` · `max_tokens: 512` เสมอ · ไม่ส่ง `seed` `top_p` `stop` |
| สตรีม | `stream: true` + `stream_options.include_usage: true` ทุกผู้เรียก · timeout ฝั่งผู้เรียก 60 วินาทีนับถึง chunk สุดท้าย |
| logprobs | `logprobs: true` · `top_logprobs: 1` · ผู้เรียกเก็บ `token` · `logprob` · `bytes` ของทุก token แล้วเลือกเฉพาะ token ของค่า `total` (§8.3) |

**คำตอบ 200 = `text/event-stream`** (รูปแบบของ vLLM · mock ต้องเลียนแบบตามนี้)

```text
data: {"id":"chatcmpl-1a2b","object":"chat.completion.chunk","created":1766300000,"model":"trained","choices":[{"index":0,"delta":{"role":"assistant","content":""},"logprobs":null,"finish_reason":null}]}

data: {"id":"chatcmpl-1a2b","object":"chat.completion.chunk","created":1766300000,"model":"trained","choices":[{"index":0,"delta":{"content":"{\""},"logprobs":{"content":[{"token":"{\"","logprob":-0.0001,"bytes":[123,34],"top_logprobs":[{"token":"{\"","logprob":-0.0001,"bytes":[123,34]}]}]},"finish_reason":null}]}

... (1 token ต่อ chunk)

data: {"id":"chatcmpl-1a2b","object":"chat.completion.chunk","created":1766300000,"model":"trained","choices":[{"index":0,"delta":{"content":""},"logprobs":null,"finish_reason":"stop","stop_reason":null}]}

data: {"id":"chatcmpl-1a2b","object":"chat.completion.chunk","created":1766300000,"model":"trained","choices":[],"usage":{"prompt_tokens":1180,"total_tokens":1238,"completion_tokens":58}}

data: [DONE]
```

**การรวมสตรีม (`sseCollect` / `sse_collect` · §8.1)** — อ่านทีละบรรทัดที่ขึ้นต้น `data: ` (ข้ามบรรทัดว่างและบรรทัด `:` comment)

| ค่า | วิธีได้ |
|---|---|
| `text` | ต่อ `choices[0].delta.content` ทุก chunk ตามลำดับ |
| `tokens` | ต่อ `choices[0].logprobs.content[]` ทุก chunk ตามลำดับ (`token` · `logprob` · `bytes`) |
| `finish_reason` | ค่าแรกที่ไม่เป็น `null` |
| `completion_tokens` | `usage.completion_tokens` ของ chunk usage · ถ้าไม่มี chunk usage = จำนวน `tokens` ที่ได้ |
| `done` | ได้ `data: [DONE]` |
| `t_first` | เวลาที่ได้ chunk แรกที่ `delta.content` ไม่ว่าง (**ไม่นับ** chunk เปิด `role` ที่ `content` ว่าง) |

**ผลของ 1 ครั้งที่เรียก** (Dispatcher ใช้ตัดสิน G5 · eval ใช้ตั้ง `error` · ใช้ลำดับนี้ ข้อแรกที่เข้าคือผล)

| เงื่อนไข | `ok` | `error` | `raw` (D14) |
|---|---|---|---|
| เชื่อมต่อไม่ได้ | false | `"connect: <ข้อความ>"` (`status = 0`) | ว่าง |
| เกิน 60 วินาทีก่อน `[DONE]` | false | `"timeout"` (`status = 0` ถ้ายังไม่ได้ header · ได้ header แล้วเก็บรหัสที่ได้) | ว่าง |
| HTTP ≠ 200 | false | `"http_<code>"` เช่น `"http_500"` | ว่าง |
| 200 แต่สตรีมจบก่อน `[DONE]` | false | `"stream_broken"` (ต่อท้ายจำนวน token ที่ได้ เช่น `"stream_broken: 37 tokens"`) | ว่าง |
| 200 + `[DONE]` แต่ถูกตัด (D21) | false | `"truncated"` | เต็ม |
| 200 + `[DONE]` แต่ `parseModelText` = `null` | false | `"bad_json"` | เต็ม |
| 200 + `[DONE]` + `answer` ไม่เป็น `null` | true | `null` | เต็ม |

`raw` ว่าง = `{"text": "", "logprobs": [], "completion_tokens": 0}` · `raw` เต็ม = `{"text": <text>, "logprobs": selectTotalLogprobs(text, tokens), "completion_tokens": <completion_tokens>}`

**คำตอบที่ไม่ใช่ 200** เป็น JSON แบบ OpenAI: `{"error": {"message": "...", "type": "...", "code": <http>}}` · รหัสที่คาด: 400 (คำขอ/ภาพเสีย) · 401 (Bearer ไม่ตรง ที่ NGINX) · 404 (ชื่อโมเดลไม่รู้จัก) · 413 (เกิน `client_max_body_size`) · 500 (mock: `poison` · `fail2` ครั้งที่ 1–2) · 502/504 (NGINX ไม่มี upstream ที่ตอบได้/หมดเวลา) · 503 (upstream ยังไม่พร้อม)

**header ที่ NGINX เพิ่มในคำตอบ** (ผู้เรียกบันทึก "ตามที่ได้รับ" ห้ามสร้างเอง · ไม่มี header → `null`)

| header | ค่า | ผู้เรียกเก็บเป็น |
|---|---|---|
| `X-Request-Id` | `$request_id` (32 ตัวฐาน 16) · NGINX ส่งค่าเดียวกันไป upstream ด้วย `proxy_set_header X-Request-Id $request_id` | `request_id` |
| `X-Upstream` | `$upstream_addr` เช่น `127.0.0.1:8002` · เมื่อ NGINX ลองซ้ำ: `127.0.0.1:8002, 127.0.0.1:8001` (ตัวสุดท้ายคือตัวที่ตอบ) | `x_upstream` / `items.upstream` |

**endpoint อื่นของ upstream:** `GET /health` → 200 (vLLM ตอบ body ว่าง · mock ตอบ `{"status":"ok","model":"mock","port":8001}`) · `GET /v1/models` → `{"object":"list","data":[{"id":"baseline",…},{"id":"trained",…}]}` · เรียกตรงที่ `127.0.0.1:<port>` ไม่ต้องมี Bearer · ผ่าน NGINX ต้องมี Bearer

### 3.3 ข้อกำหนด NGINX (ทั้ง mock `hw/app/nginx/` และ GPU `hw/app/ai/serve/`)

```nginx
log_format hw '$request_id|$msec|$upstream_addr|$upstream_response_time|$request_time|$status|$request_method|$uri|hw-12b-xxxxxx';
map $http_authorization $hw_auth_ok { default 0; "Bearer <AI_API_KEY>" 1; }   # GPU: อยู่ในไฟล์ include ที่ไม่ commit
upstream hw_ai {
    least_conn;
    server 127.0.0.1:8001 max_fails=1 fail_timeout=30s;
    server 127.0.0.1:8002 max_fails=1 fail_timeout=30s;   # c1/c2: เหลือเฉพาะ 8001
}
server {
    listen 8080;
    client_max_body_size 32m;
    access_log /var/log/hw/nginx_access.log hw;            # GPU: /root/hw/results/serving/nginx_access.log
    error_log  /var/log/hw/nginx_error.log warn;           # GPU: /root/hw/results/serving/nginx_error.log
    add_header X-Request-Id $request_id always;
    add_header X-Upstream   $upstream_addr always;
    location / {
        if ($hw_auth_ok = 0) { return 401 '{"error":{"message":"unauthorized","type":"auth","code":401}}'; }
        proxy_pass http://hw_ai;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header X-Request-Id $request_id;
        proxy_hide_header X-Request-Id;
        proxy_hide_header X-Upstream;
        proxy_buffering off;
        proxy_cache off;
        proxy_next_upstream error timeout non_idempotent;
        proxy_connect_timeout 2s;
        proxy_send_timeout 65s;
        proxy_read_timeout 65s;
    }
}
```

- ช่องสุดท้ายของ `log_format hw` เป็นข้อความตายตัว = ป้ายเครื่อง · โหมดจำลองแทนค่าจาก `STUDENT_TAG` ด้วย envsubst (แทนเฉพาะ `${STUDENT_TAG}` `${AI_API_KEY}` · `$request_id` ฯลฯ ไม่ถูกแทน)
- `proxy_buffering off` จำเป็นสำหรับสตรีม (TTFT จริง) · สตรีมที่ขาดกลางทาง NGINX ลองซ้ำไม่ได้ → ผู้เรียกได้ `stream_broken`
- ไฟล์ `nginx*.conf` ที่ commit ห้ามมี key จริง: ใช้ `include` ไฟล์ key ที่ไม่ commit หรือแทนเป็น `<AI_API_KEY>`
- upstream ทุกตัวเป็น `127.0.0.1:8001` / `127.0.0.1:8002` เท่านั้น

### 3.4 mock-ai (`hw/app/mock-ai/` · B07)

- Node 22 ไม่มี dependency (`node:http`) · ฟังที่ `MOCK_PORT` · ตรวจ Bearer เมื่อมี env `AI_API_KEY` · รับ `stream: true` (SSE ตาม §3.2) และ `stream: false` (JSON `chat.completion` เดียว มี `choices[0].message.content` · `choices[0].logprobs.content` · `usage`)
- หน่วง `MOCK_DELAY_MS` ก่อนตอบ (ทั้ง 200 และ 500) · ส่ง chunk ห่างกัน `MOCK_TOKEN_MS`
- ชื่อรายการ = `decodeURIComponent(X-Item-Name)` (ถอดไม่ได้ใช้ค่าดิบ · ไม่มี header = `""`) แล้วใช้แบบตัวพิมพ์เล็ก:
  - มี `poison` → 500 ทุกครั้ง
  - มี `fail2` → 500 เมื่อ attempt ≤ 2 · attempt = header `X-Attempt` (จำนวนเต็ม · ไม่มี = 1)
  - ค่า I · S · T: regex `/(?:^|[^a-z0-9])i(\d{1,3})_s(\d{1,12})_t(\d{1,12})(?![0-9])/i` (ครั้งแรกที่พบ) · ข้อความต่อท้ายได้ เช่น `i2_s21000_t21000_a.jpg` · ไม่พบ → `i2_s21000_t21000` (TC-MOCK-1)
  - มี `mockbadjson` → ข้อความ `MOCK NOT JSON <ชื่อรายการ>` · มี `mocktrunc` → ครึ่งแรก (ปัดลง) ของข้อความปกติ · `finish_reason="length"` · `usage.completion_tokens=512` (D23)
- `model` ต้องเป็น `baseline` หรือ `trained` (อื่น → 404) · ตอบ `model` ตามที่ขอ
- **ข้อความปกติ** (ตรงตัวอักษร · ฟังก์ชัน `mockText` §8.1):
  `{"items": [<item_1>, …, <item_I>], "total": <TOT>}` · `item_k` = `{"name": "MOCK ITEM <k>", "qty": "1", "price": "<p_k>"}` · `p_k = floor(S / I)` สำหรับ k < I และ `p_I = S − floor(S / I) × (I − 1)` · I = 0 → `"items": []` · `<TOT>` = `"<T>"` หรือ `null` เมื่อ T = 0 · ตัวเลขทุกตัวเขียนแบบคั่นหลักพันด้วย `.` (เช่น `21000` → `21.000` · `1` → `1`) · คั่นช่องด้วย `", "` และ `": "` ตามตัวอย่าง
  - ตัวอย่าง `i2_s21000_t21000` → `{"items": [{"name": "MOCK ITEM 1", "qty": "1", "price": "10.500"}, {"name": "MOCK ITEM 2", "qty": "1", "price": "10.500"}], "total": "21.000"}`
  - ข้อจำกัด: I = 0 แต่ S > 0 → `sum_items` เป็น 0 เสมอ (ไม่มีรายการให้ใส่ราคา)
- **token ของ mock:** แยกข้อความด้วย regex `/[A-Za-z]+|[0-9]|\s+|[^A-Za-z0-9\s]/g` (1 token ต่อ chunk) · `bytes` = ไบต์ UTF-8 ของ token · `logprob`: token แรกที่ทับช่วงค่า `total` (§8.3) = `Math.log(0.905)` · token อื่นในช่วงค่า = `0` · token นอกช่วงค่า = `-0.5` → `conf_pct` = 90 ทุกกรณี (รวม `t0` ที่ค่าเป็น `null`) · `usage.prompt_tokens = 1000` · `completion_tokens` = จำนวน token
- mock **ไม่** ตัดสินสถานะ · ฟังก์ชันล้วนอยู่ใน `hw/app/mock-ai/mock-rules.mjs` (export `mockParse` · `mockHttpStatus` · `mockText` · `mockTokens`) เพื่อรัน vector scope `mock`

### 3.5 serve บนเครื่องที่เช่า (`hw/app/ai/serve/` · B10)

- vLLM OpenAI server ตาม §1.2 และ D2 · ฟังที่ `127.0.0.1` เท่านั้น · ไม่ใส่ header `X-Request-Id` / `X-Upstream` เอง (NGINX ใส่)
- `setup_rented.sh`: image `pytorch/pytorch:*-cuda12.x-cudnn9-runtime` · ติดตั้ง vLLM ที่ pin (`VLLM_VERSION`) ใน venv แยก · ตรวจ `torch.cuda.is_available(), torch.cuda.device_count()` = `True 2` · ติดตั้ง `nginx` `libgl1` `libglib2.0-0` · คัดลอก `hw/results/train/prompt.md` ไป `~/hw/results/train/prompt.md` ไบต์ต่อไบต์
- `start_cluster.sh <c1|c2|c3>` · `stop_group.sh` (หยุด replica พอร์ต 8002 · `CUDA_VISIBLE_DEVICES=1` · ตรวจ `nvidia-smi` ว่าหน่วยความจำ GPU 1 ลด) · ตรวจ process `VLLM::EngineCore` ที่ค้างก่อนเปิดแบบถัดไป · healthcheck ที่ `127.0.0.1:<port>/health` และ `/v1/models` ต้องมีทั้ง `baseline` และ `trained`

---

## 4. ตาราง DB และ Outbox (PostgreSQL 16 · `hw/app/web/db/schema.sql` · B04)

`schema.sql` เป็น idempotent (`CREATE TABLE IF NOT EXISTS`) · web รัน migrate ตอนเริ่ม แล้ว seed บัญชีและแถว `dispatcher_state` · Outbox = แถวใน `items` ที่ `status='QUEUED'` (ไม่มีโบรกเกอร์ข้อความ)

| ตาราง | คอลัมน์ (ชนิด · ข้อบังคับ) |
|---|---|
| `users` | `id serial PK` · `username text UNIQUE NOT NULL` · `password_hash text NOT NULL` · `role text NOT NULL CHECK (role IN ('staff','reviewer','admin'))` · `unit text NULL CHECK (unit IN ('U1','U2'))` · `created_at timestamptz DEFAULT now()` |
| `batches` | `id bigserial PK` · `user_id int REFERENCES users` · `unit text NOT NULL` · `urgent boolean NOT NULL` · `n_items int NOT NULL CHECK (n_items BETWEEN 1 AND 30)` · `created_at timestamptz NOT NULL DEFAULT now()` |
| `items` | `id bigserial PK` · `batch_id bigint REFERENCES batches ON DELETE CASCADE` · `unit text NOT NULL` · `urgent boolean NOT NULL` · `item_label text NOT NULL` (ชื่อไฟล์เดิม = `data-item`) · `mime text NOT NULL` (`image/jpeg` / `image/png`) · `bytes int NOT NULL` · `received_at timestamptz NOT NULL DEFAULT now()` · `status text NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED','PROCESSING','OK','WARN','ALERT','INVALID','ERROR'))` · `original_status text NULL CHECK (original_status IN ('OK','WARN','ALERT','INVALID','ERROR'))` · `seq int NULL UNIQUE` · `attempts int NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3)` · `request_id text NULL` · `upstream text NULL` · `raw jsonb NULL` (`{"text","logprobs","completion_tokens"}` ของครั้งล่าสุด) · `answer jsonb NULL` (`{"total","n_items","sum_items","conf_pct"}`) · `error text NULL` · `picked_at timestamptz NULL` · `finished_at timestamptz NULL` · `updated_at timestamptz NOT NULL DEFAULT now()` |
| `item_files` | `item_id bigint PK REFERENCES items ON DELETE CASCADE` · `data bytea NOT NULL` |
| `attempts` | `id bigserial PK` · `item_id bigint REFERENCES items ON DELETE CASCADE` · `attempt_no int NOT NULL CHECK (attempt_no BETWEEN 1 AND 3)` · `t_send timestamptz` · `t_first timestamptz` · `t_recv timestamptz` · `http_status int` (0 = เชื่อมต่อไม่ได้/timeout) · `request_id text` · `x_upstream text` · `completion_tokens int` · `stream_broken boolean NOT NULL DEFAULT false` · `ok boolean NOT NULL` · `error text` · `UNIQUE (item_id, attempt_no)` |
| `overrides` | `id bigserial PK` · `item_id bigint REFERENCES items ON DELETE CASCADE` · `old_status text NOT NULL` · `new_status text NOT NULL` · `reason text NOT NULL` · `by_user_id int REFERENCES users` · `at timestamptz NOT NULL DEFAULT now()` |
| `dispatcher_state` | `id int PK CHECK (id = 1)` · `paused boolean NOT NULL DEFAULT false` · `urgent_streak int NOT NULL DEFAULT 0` · `last_seq int NOT NULL DEFAULT 0` · `updated_at timestamptz NOT NULL DEFAULT now()` |

ดัชนี: `items_outbox_idx ON items (urgent, received_at, id) WHERE status = 'QUEUED'` · `items_pending_idx ON items (urgent, status)` · `items_unit_idx ON items (unit, id DESC)` · `attempts_item_idx ON attempts (item_id)`

ความสัมพันธ์: `users 1—n batches 1—n items` · `items 1—1 item_files` · `items 1—n attempts` (≤ 3) · `items 1—n overrides` · `dispatcher_state` มี 1 แถว

### 4.1 การทำงานของ Outbox / Dispatcher (G3–G6)

| ขั้น | SQL / ตรรกะ | กติกา |
|---|---|---|
| รับชุด | ตรวจตาม D6 · ชุดปกติ: `BEGIN; SELECT pg_advisory_xact_lock(4208); SELECT count(*) AS p FROM items WHERE NOT urgent AND status IN ('QUEUED','PROCESSING');` → `g6Check(p, n, false)` → ผ่านจึง INSERT `batches` + `items` (`QUEUED`) + `item_files` → `COMMIT` · ชุดด่วนไม่นับ/ไม่ถูกปฏิเสธด้วย G6 | G1 G2 G3 G6 |
| หยิบ (1 transaction) | `SELECT paused, urgent_streak, last_seq FROM dispatcher_state WHERE id=1 FOR UPDATE` → ถ้า `paused` จบ · หา `urgentWaiting` / `normalWaiting` (EXISTS `QUEUED`) → `g4Next(...)` → `SELECT id FROM items WHERE status='QUEUED' AND urgent=$pick ORDER BY received_at, id LIMIT 1 FOR UPDATE SKIP LOCKED` → `UPDATE items SET status='PROCESSING', seq=COALESCE(seq, last_seq+1), picked_at=COALESCE(picked_at, now())` → `UPDATE dispatcher_state SET urgent_streak=<ใหม่>, last_seq=<ใหม่>` → `COMMIT` | G4 · ล็อกแถว state ทำให้การหยิบเรียงกันแม้มีหลาย worker |
| ส่ง | ก่อนส่งแต่ละครั้ง `UPDATE items SET attempts=attempts+1 WHERE id=$1 AND status='PROCESSING' RETURNING attempts` → `POST /v1/chat/completions` (§3.2) พร้อม `X-Attempt` `X-Item-Name` · อ่านสตรีมด้วย `sseCollect` · AbortController 60 วินาทีนับถึง `[DONE]` → INSERT `attempts` 1 แถว | G5 |
| ผลแต่ละครั้ง | ผลตามตาราง "ผลของ 1 ครั้งที่เรียก" §3.2 → `g5AfterAttempt(attempt, ok)` → `SUCCESS` · `RETRY` (รอ `RETRY_BACKOFF_MS` แล้วส่งใหม่ใน worker เดิม) · `ERROR` | G5 ไม่มีครั้งที่ 4 · D13 |
| บันทึกผล | สำเร็จ: `answer = parseModelText(raw.text, raw.logprobs, raw.completion_tokens)` · `s = decideStatus(answer)` · ไม่สำเร็จครบ 3: `s = 'ERROR'` · `answer = null` → `UPDATE items SET status=s, original_status=s, raw, answer, request_id, upstream, error, finished_at=now() WHERE id=$1 AND status='PROCESSING'` | R1–R4 · G7 |
| แก้ผล | `BEGIN; SELECT … FOR UPDATE` → ต้องเป็นสถานะสุดท้าย → `g8Reason(reason, role)` → INSERT `overrides(old_status=status, new_status)` → `UPDATE items SET status=new` (`original_status` ไม่เปลี่ยน) | G8 |
| reset | `TRUNCATE overrides, attempts, item_files, items, batches;` (ไม่ RESTART IDENTITY) → `UPDATE dispatcher_state SET paused=false, urgent_streak=0, last_seq=0` | test API |
| เริ่ม process | `PROCESSING` ที่ `attempts < 3` → `QUEUED` (คง `seq`) · `PROCESSING` ที่ `attempts = 3` → `ERROR` (`error='interrupted'`) | ทนต่อการรีสตาร์ต |

- `P` ของ `telemetry-pending` ใช้ SQL เดียวกับ G6
- ค่า `request_id` · `upstream` · `raw` ของ `items` = ค่าของครั้งล่าสุด · ทุกครั้งอยู่ใน `attempts`
- telemetry: แต่ละครั้งที่เรียก → `attemptUpstreamOutcomes(x_upstream, ok_upstream)` (ok_upstream = HTTP 200 และได้ `[DONE]` · คำตอบ `bad_json`/`truncated` ยังนับว่า upstream ตอบได้) · `data-count` = จำนวนครั้งที่ upstream นั้นเป็นตัวสุดท้ายใน `X-Upstream` และได้ 200 + `[DONE]` ตั้งแต่ reset
- Dispatcher รับ `db` · `rules` · `fetch` · `config` · `prompt` แบบ inject เพื่อให้ทดสอบด้วย DB ปลอมและสตรีมปลอมได้ (`node --test` ไม่ต้องมี PostgreSQL)

---

## 5. `data-testid` และ `data-*` ทั้งหมด (B06 เขียน · B13/B14 และชุดทดสอบของผู้สอนใช้)

UI ภาษาไทยทั้งหมด · element ของ error (`login-error` `submit-error` `override-error`) **แสดงเฉพาะเมื่อมีข้อความ** · ค่า `data-*` เป็น string ตามตาราง (ว่าง = `""`)

### 5.1 ตามหน้า (ตายตัวจาก WEB-SPEC §4)

| หน้า | path | `data-testid` | element / พฤติกรรม |
|---|---|---|---|
| เข้าสู่ระบบ | `/login` | `login-username` | `<input>` ชื่อผู้ใช้ |
| | | `login-password` | `<input type="password">` |
| | | `login-submit` | ปุ่ม submit ของ `<form>` (กด Enter ได้) → สำเร็จไปหน้าแรกของบทบาท |
| | | `login-error` | ข้อความเมื่อรหัสผิด |
| ส่งงาน | `/submit` | `submit-files` | `<input type="file" multiple accept=".jpg,.jpeg,.png">` (ไม่มี `submit-text` เพราะโจทย์เป็นภาพ) |
| | | `submit-urgent` | `<input type="checkbox">` ด่วนทั้งชุด |
| | | `submit-send` | ปุ่มส่ง → `POST /api/batches` |
| | | `submit-error` | ข้อความเมื่อถูกปฏิเสธ (G1 G2 G3 G6 · 429 แสดงจำนวนวินาทีของ `Retry-After`) |
| ผล | `/results` | `result-row` | 1 แถวต่อ 1 รายการ · ใหม่อยู่บน · ไม่แบ่งหน้า (≥ 300 แถว) · โหลดซ้ำอัตโนมัติทุก 1 วินาที · แสดงยอดรวม จำนวนรายการ ผลรวมรายการ และ `conf_pct` ที่โมเดลอ่าน |
| | | `override-open` | ปุ่มในแถว · **มีใน DOM เฉพาะ `reviewer`** · disabled เมื่อยังไม่ได้สถานะสุดท้าย |
| แก้ผล | กล่องโต้ตอบ | `override-status` | `<select>` ค่า option = `OK` `WARN` `ALERT` `INVALID` |
| | | `override-reason` | `<textarea>` หรือ `<input>` |
| | | `override-submit` | ปุ่มยืนยัน → `POST /api/items/:id/override` · สำเร็จปิดกล่องและแถวอัปเดต |
| | | `override-error` | ข้อความเมื่อถูกปฏิเสธ (G8) |
| รายงานรายวัน | `/report` | `report-date` | `<input type="date">` ค่าเริ่ม = วันนี้ Asia/Bangkok (`YYYY-MM-DD`) · เปลี่ยนแล้วโหลดใหม่ |
| | | `report-row` | 2 แถว: `U1` แล้ว `U2` (D15) |
| | | `report-export-csv` | `<a href="/api/report.csv?date=<วันที่เลือก>" download>` |
| สถานะระบบ | `/telemetry` | `telemetry-pending` | ข้อความภายในเป็น **ตัวเลขล้วน** = P (ปกติ `QUEUED`+`PROCESSING`) · โหลดซ้ำทุก 1 วินาที |
| | | `upstream-row` | 1 แถวต่อ upstream (`AI_UPSTREAMS` + ที่อยู่อื่นที่เคยเห็น) เรียงตามที่อยู่ |
| ทุกหน้า | — | `build-stamp` | ท้ายหน้า (รวม `/login` และหน้า 403) |

### 5.2 แอตทริบิวต์

| element | แอตทริบิวต์ | ค่า |
|---|---|---|
| `result-row` | `data-item` | `items.item_label` (ชื่อไฟล์เดิม เช่น `i2_s21000_t21000_a.jpg`) |
| | `data-unit` | `U1` / `U2` |
| | `data-urgent` | `true` / `false` |
| | `data-status` | `QUEUED` `PROCESSING` `OK` `WARN` `ALERT` `INVALID` `ERROR` (หลังแก้ผล) |
| | `data-original-status` | สถานะที่กติกาตัดสิน (D8) · `""` ก่อนได้สถานะสุดท้าย |
| | `data-seq` | เลขการหยิบครั้งแรก เริ่ม 1 · `""` เมื่อยังไม่ถูกหยิบ |
| | `data-attempts` | `0`–`3` |
| | `data-upstream` | `X-Upstream` ของครั้งล่าสุดตามที่ได้รับ · `""` เมื่อไม่มี |
| | `data-request-id` | `X-Request-Id` ของครั้งล่าสุด · `""` เมื่อไม่มี |
| | `data-id` (เพิ่มเอง) | `items.id` |
| | `data-total` · `data-n-items` · `data-sum-items` · `data-conf-pct` (เพิ่มเอง) | ค่าจาก `answer` · `""` เมื่อ `answer` เป็น `null` หรือ `total` เป็น `null` |
| `report-row` | `data-unit` | `U1` / `U2` |
| | `data-ok-rate` | `g9OkRate(...).text` เช่น `90.0` หรือ `NA` |
| | `data-alert` | `red` / `none` (`g10Alert`) |
| | `data-total` · `data-n-ok` · `data-n-warn` · `data-n-alert` · `data-n-invalid` · `data-n-error` | จำนวนเต็ม |
| | `data-date` (เพิ่มเอง) | `YYYY-MM-DD` |
| `upstream-row` | `data-upstream` | ที่อยู่เดี่ยว เช่น `127.0.0.1:8002` (ค่าเดียวกับใน `X-Upstream`) |
| | `data-state` | `up` / `down` (`upstreamStates` §8.1) |
| | `data-count` | จำนวนคำตอบ 200 + `[DONE]` ที่ upstream นี้เป็นผู้ตอบ ตั้งแต่ reset |
| `telemetry-pending` | `data-value` (เพิ่มเอง) | P |
| `build-stamp` | ข้อความ | `<STUDENT_TAG> · <AI_MODE> · <commit 7 ตัว> · <UTC YYYY-MM-DDTHH:MM:SSZ>` และโหมด GPU ต่อท้าย ` · vast:<VAST_INSTANCE_ID>` · เวลาเป็นของเซิร์ฟเวอร์ (จาก `/api/build`) เดินทุก 1 วินาที |
| | `data-tag` · `data-mode` · `data-commit` · `data-utc` · `data-instance` | ค่าเดียวกับข้อความ |

### 5.3 `data-testid` ที่เพิ่มเอง (ไม่บังคับ ถ้ามีต้องใช้ชื่อนี้)

`nav-user` (ชื่อผู้ใช้และบทบาท) · `nav-logout` · `submit-ok` (ข้อความ "รับแล้ว N ภาพ" หลังส่งสำเร็จ · ล้างช่องเลือกไฟล์) · `results-empty` · `override-dialog` · `override-original` (ในกล่องแก้ผล: สถานะเดิม + `answer` เดิม + `raw.text` จาก `GET /api/items/:id`) · `override-cancel` · `forbidden-message` · `telemetry-paused` (`data-paused="true|false"`) · `app-logo` (ภาพ `/receiptrush-logo.png` ของ B03)

---

## 6. Schema ของไฟล์ผล

ทุกบรรทัด/ไฟล์มี `tag` = `STUDENT_TAG` · เวลาตาม §2.2 · JSON Lines = 1 JSON ต่อบรรทัด UTF-8 ขึ้นบรรทัดด้วย `\n` · เขียนลง `~/hw/results/` **ขณะรัน** (append + flush ต่อบรรทัด) · ห้ามสร้างทีหลังหรือแก้หลังลบเครื่อง · ห้ามเพิ่มช่องนอก schema (D22)

### 6.1 `predictions.jsonl` · `baseline_predictions.jsonl` (`results/quality/`) · `val_predictions.jsonl` (`results/train/`)

| ช่อง | ชนิด | ค่า |
|---|---|---|
| `tag` | string | ป้ายเครื่อง |
| `id` | string | `id` ใน `manifest.csv` (validation: `id` ใน `split.json` เช่น `val_000`) |
| `model` | string | `baseline` / `trained` |
| `request_id` | string \| null | `X-Request-Id` ตามที่ได้รับ (32 ตัวฐาน 16 · `null` เมื่อไม่ได้ header) |
| `x_upstream` | string \| null | `X-Upstream` ตามที่ได้รับ เช่น `127.0.0.1:8002` (อาจมีหลายที่อยู่คั่นด้วย `, `) |
| `t_send` · `t_recv` | string | ISO 8601 ms `Z` · `t_recv` = ได้ `[DONE]` (หรือเวลาที่ล้ม) |
| `status` | integer | รหัส HTTP · `0` = เชื่อมต่อไม่ได้/timeout ก่อนได้ header |
| `raw` | object | **แทร็ก B:** `{"text", "logprobs", "completion_tokens"}` เท่านั้น · `text` = ข้อความเต็มที่โมเดลตอบ · `logprobs` = รายการ `{"token": "...", "logprob": -x}` (top 1) ของ token ที่ประกอบเป็นค่าของ `total` ตามลำดับ (§8.3) · `completion_tokens` = integer · บรรทัดที่การเรียกล้มใช้ `raw` ว่าง (D14) |
| `answer` | object \| null | `parseModelText(raw.text, raw.logprobs, raw.completion_tokens)` = `{"total", "n_items", "sum_items", "conf_pct"}` · error = `null` |
| `truth` | object | **เฉพาะ** `val_predictions.jsonl`: `truthFromCord(ground_truth)` (§8.1) รูปแบบเดียวกับ `answer` (`conf_pct` = 100) |
| `error` | string \| null | ตามตาราง "ผลของ 1 ครั้งที่เรียก" §3.2 (`http_500` · `timeout` · `connect: …` · `stream_broken…` · `truncated` · `bad_json`) |

ตัวอย่าง 1 บรรทัด (ขึ้นบรรทัดใหม่เพื่อให้อ่านง่าย ในไฟล์จริงอยู่บรรทัดเดียว)

```json
{"tag": "hw-12b-xxxxxx", "id": "f3a91c0d", "model": "trained", "request_id": "5b1e0c7a9d2f4e6b8a1c3d5e7f901234",
 "x_upstream": "127.0.0.1:8002", "t_send": "2026-12-20T08:15:30.123Z", "t_recv": "2026-12-20T08:15:32.871Z", "status": 200,
 "raw": {"text": "{\"items\": [{\"name\": \"ES TEH\", \"qty\": \"2\", \"price\": \"16.000\"}, {\"name\": \"NASI GORENG\", \"qty\": \"1\", \"price\": \"44.000\"}], \"total\": \"60.000\"}",
         "logprobs": [{"token": "6", "logprob": -0.0012}, {"token": "0", "logprob": -0.0003}, {"token": ".", "logprob": -0.0101},
                      {"token": "0", "logprob": 0.0}, {"token": "0", "logprob": -0.0002}, {"token": "0", "logprob": 0.0}],
         "completion_tokens": 58},
 "answer": {"total": 60000, "n_items": 2, "sum_items": 60000, "conf_pct": 98}, "error": null}
```

- 1 บรรทัดต่อ 1 `id` ครบตาม `manifest.csv` ไม่ซ้ำ · ส่งตาม `ORDER` · พร้อมกัน 4 คำขอ · 1 คำขอต่อรายการ ไม่ส่งซ้ำ ไม่ตัดบรรทัด error · **baseline ก่อน trained** · ผ่าน `http://127.0.0.1:8080` (NGINX แบบที่ 3)
- `val_predictions.jsonl` มีทั้ง `baseline` และ `trained` (100 + 100 บรรทัด) ยิงผ่าน NGINX แบบเดียวกัน
- `logprob` เก็บตามที่ vLLM ส่ง (ไม่ปัด) เพื่อให้ `conf_pct` คำนวณซ้ำได้ตรง

### 6.2 `results/serving/loadgen_raw.jsonl` (1 บรรทัดต่อทุกคำขอ รวม warm-up และ error)

| ช่อง | ชนิด | ค่า |
|---|---|---|
| `tag` | string | ป้ายเครื่อง |
| `config` | string | `c1` · `c2` · `c3` · `failover` |
| `n` | integer | จำนวนผู้ใช้พร้อมกันของขั้น (failover = `N_f`) |
| `run` | integer | รอบของขั้นนั้น เริ่ม 1 (hw_checker ใช้รอบแรก) |
| `user` | integer | ผู้ใช้จำลอง เริ่ม 0 |
| `item_id` | string | `ORDER[(user + j) % len(ORDER)]` |
| `level_start` | string | เวลาเริ่มขั้น (ก่อน warm-up 10 วินาที) · failover = `t0_utc` |
| `t_start` · `t_first` · `t_end` | string \| null | ส่ง · chunk แรกที่ `delta.content` ไม่ว่าง (ไม่นับ chunk เปิด) · จบ (ได้ `[DONE]` หรือเวลาที่ล้ม) · `null` เมื่อไม่เกิด |
| `request_id` · `x_upstream` | string \| null | ตามที่ได้รับ · ไม่ได้ header → `null` |
| `status` | integer | รหัส HTTP · `0` = timeout / เชื่อมต่อไม่ได้ก่อนได้ header |
| `error` | string \| null | error ตามนิยามแทร็ก B: HTTP ≠ 200 (`http_<code>`) · timeout 60 วินาทีนับถึง chunk สุดท้าย (`timeout`) · เชื่อมต่อไม่ได้ (`connect: …`) · สตรีมขาดก่อน `[DONE]` (`stream_broken`) · `completion_tokens` < 2 (`few_tokens`) |
| `completion_tokens` | integer | `usage.completion_tokens` · ไม่มี chunk usage = จำนวน token ที่ได้ (0 เมื่อไม่ได้อะไร) |
| `stream_broken` | boolean | `true` เมื่อได้ HTTP 200 (สตรีมเริ่มแล้ว) แต่ไม่ได้ `[DONE]` (รวมกรณีหมดเวลาระหว่างสตรีม) |

ตัวอย่าง: `{"tag":"hw-12b-xxxxxx","config":"c3","n":16,"run":1,"user":3,"item_id":"f3a91c0d","level_start":"2026-12-20T09:00:00.000Z","t_start":"2026-12-20T09:00:12.345Z","t_first":"2026-12-20T09:00:12.901Z","t_end":"2026-12-20T09:00:15.020Z","request_id":"5b1e0c7a9d2f4e6b8a1c3d5e7f901234","x_upstream":"127.0.0.1:8001","status":200,"error":null,"completion_tokens":58,"stream_broken":false}`

**ค่าที่คำนวณต่อคำขอ** (ไม่เขียนลงไฟล์ · D22 · ใช้ใน `summarize.py` และ `SERVING.md`)

- `ttft_ms` = (`t_first` − `t_start`) เป็นมิลลิวินาที
- `speed_tps` = (`completion_tokens` − 1) ÷ max(`t_end` − `t_first`, 0.001) โดยเวลาเป็นวินาที
- คำขอสำเร็จ = `error` เป็น `null` (จึงมี `t_first` และ `completion_tokens` ≥ 2 เสมอ · 200 + `[DONE]` แต่ไม่มี content → `error="few_tokens"`)
- loadgen ไม่แปลง JSON ของคำตอบ (JSON เสียไม่ใช่ error ของ serving) · closed-loop think time 0 · `stream: true` · `temperature: 0` · `max_tokens: 512` · `stream_options: {"include_usage": true}` · prompt และภาพจาก `hidden_eval/` ตาม `ORDER` (ภาพเดิม · `IMAGE_SIZE` เดียวกับตอนวัดคุณภาพผ่าน vLLM ตาม D19) · `model: "trained"`

### 6.3 `results/serving/summary.json`

```json
{"tag": "hw-12b-xxxxxx",
 "slo": {"ttft_p95_ms": 2000, "speed_p5_tps": 15.0, "error_rate_pct": 1.0},
 "c1": {"capacity": 1, "levels": [
   {"n": 1, "run": 1, "requests": 30, "error_rate_pct": 0.0, "throughput_rps": 0.5,
    "ttft_p95_ms": 310.0, "speed_p5_tps": 52.4, "tokens_per_s": 29.1, "pass": true}]},
 "c2": {"capacity": 0, "levels": []},
 "c3": {"capacity": 0, "levels": []},
 "failover": {"n_users": 1, "errors_0_30": 0, "errors_30_40": 0, "errors_40_90": 0,
              "stream_broken_0_30": 0, "stream_broken_30_40": 0, "stream_broken_40_90": 0, "pass": true}}
```

(ตัวเลขในตัวอย่างไม่ใช่ผลจริง)

| key | นิยาม (เหมือน hw_checker · คำนวณจาก `loadgen_raw.jsonl` เท่านั้น) |
|---|---|
| `slo` | ผ่านเมื่อ `ttft_p95_ms` ≤ 2000 **และ** `speed_p5_tps` ≥ 15.0 **และ** `error_rate_pct` < 1.0 |
| `levels[]` | 1 รายการต่อ (`n`, `run`) ที่รัน เรียงตามลำดับที่รัน · `requests` = คำขอที่ `t_start` ∈ [`level_start`+10 s, `level_start`+70 s) (เริ่มในช่วงแต่จบหลังช่วงยังนับ) · `error_rate_pct` = error ÷ `requests` × 100 · `throughput_rps` = สำเร็จ ÷ 60 · `ttft_p95_ms` = nearest-rank `xs[ceil(0.95·len)−1]` ของ `ttft_ms` ของคำขอที่นับและสำเร็จ · `speed_p5_tps` = nearest-rank `xs[ceil(0.05·len)−1]` ของ `speed_tps` · `tokens_per_s` = ผลรวม `completion_tokens` ของคำขอที่นับและสำเร็จ ÷ 60 · ไม่มีคำขอสำเร็จ → `ttft_p95_ms`/`speed_p5_tps` = `null` · `pass` ตาม `slo` (`requests = 0` หรือค่าเป็น `null` → `false`) |
| `capacity` | N สูงสุดของ `run = 1` ที่ `pass` · ไม่มี = 0 · รันจากขั้นแรกตามลำดับ หยุดเมื่อไม่ผ่าน 2 ขั้นติดกันหรือครบทุกขั้น |
| `failover` | `n_users = max(1, floor(c3.capacity × 0.5))` · ช่วงของคำขอตาม `d = t_start − t0_utc` (วินาที): d < 30 และ (`t_end` เป็น `null` หรือ `t_end` > `stop_utc`) → `[30,40)` · d < 30 นอกนั้น → `[0,30)` · 30 ≤ d < 40 → `[30,40)` · 40 ≤ d < 90 → `[40,90)` · `errors_*` = จำนวน error ต่อช่วง · `stream_broken_*` = จำนวน `stream_broken = true` ต่อช่วง · `pass` = `errors_40_90 == 0` |

- เขียนตัวเลขแบบไม่ปัด (float เต็ม) เพื่อให้ต่างจาก hw_checker ไม่เกิน 1% · ความจุและจำนวน error ต้องเท่ากันพอดี

### 6.4 `results/serving/failover_timeline.json`

```json
{"tag": "hw-12b-xxxxxx", "t0_utc": "2026-12-20T09:00:00.000Z", "stop_utc": "2026-12-20T09:00:30.012Z",
 "restart_utc": "2026-12-20T09:01:30.400Z", "stopped_upstreams": ["127.0.0.1:8002"], "n_users": 8}
```

- 90 วินาที ไม่มี warm-up · `stop_utc` = วินาทีที่ 30 ±2 · หยุด replica พอร์ต `8002` (กลุ่ม GPU 1) · `restart_utc` ≥ `t0_utc` + 90 วินาที · `stopped_upstreams` = ที่อยู่ที่หยุดจริง · หลักฐานคู่: บรรทัด `nginx_error.log` ว่าต่อ `127.0.0.1:8002` ไม่ได้ ภายใน 10 วินาทีหลัง `stop_utc` และหน่วยความจำ GPU 1 ใน heartbeat ลดภายใน 15 วินาที

### 6.5 ไฟล์อื่นที่เกี่ยวข้อง (รูปแบบเต็มอยู่ใน FORMATS-AND-REPO.md)

| ไฟล์ | สรุปรูปแบบ |
|---|---|
| `nginx_access.log` | `$request_id\|$msec\|$upstream_addr\|$upstream_response_time\|$request_time\|$status\|$request_method\|$uri\|hw-12b-<nonce6>` |
| `results/train/train-log.csv` | `tag,ts_utc,step,epoch,train_loss,lr,gpu_mem_mb` · 1 บรรทัดต่อ optimizer step (`epoch` = ทศนิยมของ epoch ที่ผ่าน เช่น `1.2500`) · ทุก `ts_utc` อยู่ในช่วง `train` |
| `results/train/val-log.csv` | `tag,ts_utc,epoch,step,val_loss,val_metric` · **1 แถวต่อ epoch จริง** (`epoch` = 1…E · ไม่มีแถวซ้ำจาก callback) · `val_metric` = `total_exact_pct` บน validation 100 ใบ (greedy · `max_tokens` 512 · prompt เดียวกัน · ทศนิยม 1 ตำแหน่ง) |
| `results/train/split.json` | `{"train":[{"id","sha256"}…800], "val":[{"id","sha256"}…100]}` · `id` = `train_000`…`train_799` · `val_000`…`val_099` ตามลำดับใน split ของ HF · `sha256` = ของ **ไบต์ไฟล์ภาพเดิมใน dataset** (`datasets.Image(decode=False)` ไม่เข้ารหัสใหม่) |
| `results/train/train-config.json` | `tag` `base_model`=`Qwen/Qwen3-VL-2B-Instruct` `method`=`lora` `seed` `epochs` `batch_size` `learning_rate` `image_size` (= `IMAGE_SIZE`) `lora_rank` `gpus` (1 หรือ 2) `selected_checkpoint` (+ `lora_alpha` `grad_accum` `warmup_steps` `max_tokens`=512 `processor_kwargs` ที่ใช้จริง) · ไม่มี `conf_threshold` (แทร็ก A) |
| `results/train/model-card.json` | `tag` `base_model` `train_seconds` `best_epoch` `files[{name,sha256,bytes}]` (มี `adapter.tar.gz`) (+ `vllm_version`) |
| `results/train/DATA-CARD.md` · `AUDIT.md` · `curves.png` · `COMPARE.md` | B08 สร้าง DATA-CARD (จำนวน train 800 / val 100 · การกระจาย `n_items` · ช่วง `total`) และ AUDIT (chat template · mask loss รวม `<\|im_end\|>` · ความยาว token คำตอบสูงสุด < 512 · ขนาดภาพ) · COMPARE จากผลจริง (§7) |

### 6.6 `results/train/prompt.md` (B08 · แหล่งเดียวของ prompt · D20)

````text
# prompt.md · ReceiptRush (id12 · Track B)
(คำอธิบายภาษาไทยได้ตามสบาย)

```system
<system prompt ทั้งหมด>
```

```user
<ข้อความที่ส่งหลังภาพ>
```
````

- ตัวแยก: บรรทัดที่เป็น `` ```system `` และ `` ```user `` พอดี (ไม่มีช่องว่าง) ปิดด้วยบรรทัด `` ``` `` · ค่าที่ใช้ = ข้อความระหว่างบรรทัดเปิดกับบรรทัดปิด (ไม่รวมขึ้นบรรทัดสุดท้ายก่อนบรรทัดปิด) · ใช้บล็อกแรกของแต่ละชื่อ · ข้างในห้ามมีบรรทัดที่เป็น `` ``` `` พอดี
- JS `loadPrompt(path)` (B04 ใน `lib/ai-client.mjs`) และ Python `load_prompt(path)` (B08 · B09 · B11) ต้องได้ `{"system", "user"}` เดียวกัน
- prompt ระบุรูปแบบคำตอบ `{"items": [{"name": "...", "qty": "...", "price": "..."}], "total": "..."}` · ยอดเงินเป็นข้อความตามที่พิมพ์ · ไม่มียอดรวม → `"total": null` · **ห้ามขอให้โมเดลพิมพ์ความมั่นใจ** · เป้าหมายของการเทรนคือข้อความรูปแบบเดียวกันนี้ (1 รายการต่อ 1 สมาชิกของ `gt_parse.menu` · ไม่แยก `sub` เป็นรายการใหม่ เพื่อให้ `n_items` ตรงกับเฉลย)

---

## 7. แผนที่ไฟล์ → บล็อกเจ้าของ

แก้ได้เฉพาะไฟล์ของบล็อกตัวเอง · พบข้อบกพร่องในไฟล์ของบล็อกอื่น → `BOARD:` (ยกเว้น B14 แก้บั๊กที่ทดสอบพบได้และบันทึกใน `TEST-REPORT.md`) · ไฟล์ `.gitkeep` ในโครงเป็นของ B01 ลบได้เมื่อโฟลเดอร์มีไฟล์จริงแล้ว

| path | เจ้าของ | หมายเหตุ |
|---|---|---|
| `hw/docs/CONTRACT.md` · `hw/app/.env.example` · `hw/**/.gitkeep` | B01 | `.env.example`: B05/B07 เพิ่ม key ต่อท้ายได้ตาม §2.1 |
| `hw/docs/USER-STORIES.md` · `REQUIREMENTS.md` · `DESIGN.md` · `TEST-DATA.md` · `BUGS-SECRET.md` | B02 | DESIGN มีข้อกำหนดเว็บเพื่อการตรวจครบ 5 ส่วน · BUGS-SECRET ไม่บอกใครล่วงหน้า |
| `hw/app/web/public/receiptrush-logo.png` · `hw/app/web/public/receiptrush-empty.png` (ถ้ามี) | B03 | ตอนนี้มีเฉพาะโลโก้ · UI ต้องทำงานได้แม้ไม่มีภาพสถานะว่าง |
| `hw/app/web/lib/rules.mjs` · `lib/ai-client.mjs` · `lib/db.mjs` · `lib/outbox.mjs` · `lib/dispatcher.mjs` · `hw/app/web/db/schema.sql` · `hw/app/web/test/rules.test.mjs` · `test/rules-vectors.test.mjs` · `test/ai-client.test.mjs` · `test/dispatcher.test.mjs` · `hw/test/vectors/rules-vectors.json` | B04 | `rules.mjs` `ai-client.mjs` `outbox.mjs` `dispatcher.mjs` ไม่มี dependency ภายนอก · `db.mjs` เท่านั้นที่ import `pg` · `ai-client.mjs` = สร้างคำขอ §3.2 · `sseCollect` · `loadPrompt` |
| `hw/app/web/server.mjs` · `lib/active-rules.mjs` · `lib/auth.mjs` · `lib/api.mjs` · `lib/api/*.mjs` · `lib/multipart.mjs` · `lib/report.mjs` · `lib/telemetry.mjs` · `lib/buildinfo.mjs` · `hw/app/web/package.json` · `package-lock.json` · `Dockerfile` · `.dockerignore` · `hw/app/web/test/api*.test.mjs` | B05 | `package.json` มี `next` (^14.2.25) · `react` / `react-dom` (18.3.1) · `pg` · `busboy` ตั้งแต่ต้น · scripts: `build`=`next build` · `start`=`node server.mjs` · `test`=`node --test test/` · `NEXT_DISABLED=1` รันเฉพาะ API (ใช้ในชุดทดสอบ) |
| `hw/app/web/pages/**` · `components/**` · `styles/**` · `next.config.mjs` | B06 | ไม่เพิ่ม dependency (ต้องการ → `BOARD:` ถึง B05) · CSS ล้วน |
| `hw/app/docker-compose.yml` · `hw/app/nginx/**` · `hw/app/mock-ai/**` · `hw/app/web/lib/bug-rules.mjs` | B07 | |
| `hw/app/ai/train/**` (`prepare.py` · `train.py` · `audit.py` · `select.py` · `textrules.py` · `test_*.py` ฯลฯ) · `hw/results/train/prompt.md` | B08 | `prompt.md` สร้างได้ทันที (ไม่ใช่ผลรัน) · ไฟล์อื่นใน `results/train/` สร้างตอนรันบนเครื่องที่เช่า |
| `hw/app/ai/eval/**` (`evaluate.py` · `rules.py` · `metrics.py` · `compare.py` · `test_*.py`) | B09 | เขียน `results/quality/*.jsonl` · `results/train/val_predictions.jsonl` ตอนรันจริง |
| `hw/app/ai/serve/**` (`setup_rented.sh` · `start_cluster.sh` · `stop_group.sh` · `healthcheck.sh` · `nginx_gpu.conf` (template) · `test_*.py`) | B10 | `results/serving/nginx*.conf` เป็นสำเนาที่ใช้จริง (ไม่มี key) |
| `hw/app/ai/loadgen/**` (`loadgen.py` · `failover.py` · `summarize.py` · `selfcheck.py` · `test_*.py`) | B11 | เขียน `results/serving/loadgen_raw.jsonl` · `summary.json` · `failover_timeline.json` ตอนรันจริง |
| `hw/app/dashboard/**` | B12 | storage state อ่าน path จาก env เท่านั้น ห้ามอยู่ใน repo · ป้าย `hw-12b-…` |
| `hw/test/TEST-PLAN.md` · `hw/test/CHARTERS.md` | B13 | |
| `hw/test/e2e/**` · `hw/test/EXPLORATION.md` · `TEST-REPORT.md` · `BUG-HUNT.md` · `PLAN-REVIEW.md` · `hw/test/evidence/**` · `hw/evidence/gif/TC-*.gif` · `hw/DELIVERY.md` · `hw/PROMPTS.md` · `hw/rubric-check.md` · `submission.json` | B14 | **ห้ามเปิด** `BUGS-SECRET.md` และ `bug-rules.mjs` ก่อนรัน BUG-HUNT · **ห้ามแตะ `README.md` ที่รากของ repo** |
| `hw/plan/blocks.json` · `PLAN.md` · `REPORT.md` · `dag.png` · `gantt-plan.png` · `gantt-actual.png` · `hw/agent-team/*` · `hw/results/answers/**` · `README.md` | ผู้ควบคุม | คัดลอกจาก `/workspace/plans/id12-receiptrush-b/` และโฟลเดอร์ run ของ agent-team |
| `hw/results/**` ที่เป็นผลรันจริง · `hw/results/deploy/E2E.md` · `hw/results/cost.md` · `hw/results/serving/SERVING.md` · `hw/results/train/COMPARE.md` · `hw/evidence/gif/gpu-*.gif` · `hw/app/logs/*.log` | เจ้าของงาน (ช่วง GPU) | **agent ห้ามสร้างผลทดลอง/หลักฐานปลอม** · ใช้สคริปต์ของ B08–B12 สร้าง |

---

## 8. Interface ฟังก์ชันกติกา R1–R4 · G1–G12 · การแปลง `raw.text` → `answer` และ test vectors

- JS: `hw/app/web/lib/rules.mjs` (B04) · ES module ไม่มี dependency · ฟังก์ชันล้วน ไม่อ่าน env ไม่แตะ DB · `sseCollect` / `loadPrompt` อยู่ใน `lib/ai-client.mjs`
- Python mirror: `hw/app/ai/eval/rules.py` (B09) · stdlib เท่านั้น · Python ≥ 3.10 · ชื่อ snake_case ตามคอลัมน์ "vector `fn`" · **predictions ทุกไฟล์คำนวณ `answer` ด้วย Python ตัวนี้** · B08 มีสำเนาย่อ `hw/app/ai/train/textrules.py` (`money_to_int` · `parse_model_text` · `truth_from_cord` · `total_exact_pct`) ที่ต้องผ่าน vector scope `answer` + `metric` ชุดเดียวกัน · loadgen (B11) มี `sse_collect` ของตัวเองที่ต้องผ่าน vector scope `stream`
- ทุกฟังก์ชันรับอาร์กิวเมนต์ **ตามตำแหน่ง** ตามลำดับในตาราง · object ที่คืนใช้ key แบบ snake_case **เหมือนกันทั้ง 2 ภาษา** เพื่อเทียบกับ vector ได้ตรง
- ค่าขอบที่เป็นทศนิยม/ร้อยละเทียบด้วยจำนวนเต็มเสมอ · จำนวนตัวอักษร = Unicode code point หลัง trim

### 8.1 ตารางฟังก์ชัน

**การแปลงคำตอบของโมเดล (`rule` = `ANSWER`)**

| vector `fn` | JS | อาร์กิวเมนต์ → คืนค่า |
|---|---|---|
| `money_to_int` | `moneyToInt` | `(v)` → int \| null · `null` → null · string → ตัดทุกตัวที่ไม่ใช่ `0`–`9` (ASCII เท่านั้น เลขไทย/Unicode ถูกตัด) → ว่าง = null · ไม่ว่าง = จำนวนเต็ม (ศูนย์นำหน้าได้ · ไม่มีเครื่องหมายลบ จึงไม่ติดลบ) · boolean → null · number → ใช้ข้อความแบบ Python `str()` (D17: int → `"60000"` · float → repr ของ Python เช่น `60.0` → `"60.0"` → 600 · JS ต้องรู้ว่า literal เป็น int/float จาก `context.source`) · array/object → null |
| `extract_json_body` | `extractJsonBody` | `(text)` → `{"body", "offset"}` · `s = text.trim()` (Python `strip()`) · ถ้า `s` ตรง `^```(?:json)?\s*(.*?)\s*```$` (dotall) ใช้กลุ่มที่ 1 · `offset` = ตำแหน่งเริ่มของ `body` ใน `text` (หน่วยตัวอักษรของภาษานั้น) |
| `parse_json_object` | `parseJsonObject` | `(text)` → object \| null · `JSON.parse(body)` / `json.loads(body, parse_constant=<raise>)` · แปลงไม่ได้ · ไม่ใช่ object (array/string/number/null) · มี `NaN`/`Infinity` → null · key ซ้ำใช้ตัวสุดท้าย |
| `is_truncated` | `isTruncated` | `(completion_tokens, finish_reason)` → bool · `completion_tokens` ≥ 512 **หรือ** `finish_reason == "length"` (D21) · `finish_reason` = null ได้ |
| `find_total_span` | `findTotalSpan` | `(text)` → `[start, end]` \| null · ช่วง **ไบต์ UTF-8 ใน `text` เต็ม** ของค่าของ key `total` ระดับบนสุด (ความลึก 1 · ตัวสุดท้ายถ้าซ้ำ) · string → ไม่รวมเครื่องหมายคำพูด · `null`/number/literal อื่น → ทั้ง literal · object/array → ทั้งก้อน · `parse_json_object` เป็น null หรือไม่มี key → null |
| `select_total_logprobs` | `selectTotalLogprobs` | `(text, tokens[{"token","logprob","bytes"?}])` → `[{"token","logprob"}]` · ช่วงไบต์ของ token สะสมจาก `bytes.length` (ไม่มี `bytes` ใช้ความยาว UTF-8 ของ `token`) · เลือก token ที่ `b0 < end` และ `b1 > start` ตามลำดับ · span null หรือช่วงว่าง (`start == end`) → `[]` · คืนเฉพาะ `token` และ `logprob` |
| `conf_pct` | `confPct` | `(logprobs[{"logprob"}])` → int · `s` = ผลบวกจากซ้ายไปขวาแบบ float ธรรมดา (ไม่ใช้ `fsum`) · `floor(exp(s) × 100)` แล้วบีบให้อยู่ 0–100 · `[]` → 100 (D18) |
| `parse_model_text` | `parseModelText` | `(text, total_logprobs, completion_tokens)` → answer \| null · `is_truncated(completion_tokens, null)` → null · `o = parse_json_object(text)` → null ถ้า null · `items = o.items` ถ้าเป็น array ไม่เช่นนั้น `[]` · `n_items = len(items)` (นับทุกสมาชิก) · `sum_items` = Σ `money_to_int(it.price)` ของสมาชิกที่เป็น object (null/ไม่ใช่ object → 0) · `total = money_to_int(o.total)` (ไม่มี key → null) · `conf_pct = conf_pct(total_logprobs)` → `{"total","n_items","sum_items","conf_pct"}` |
| `answer_from_raw` | `answerFromRaw` | `(raw)` → `parse_model_text(raw.text, raw.logprobs, raw.completion_tokens)` (ใช้ตรวจ K9 ซ้ำ) |
| `truth_from_cord` | `truthFromCord` | `(ground_truth_json_string)` → `{"total","n_items","sum_items","conf_pct":100}` · `g = json.loads(gt)["gt_parse"]` · `menu` = list หรือ object เดียว (→ list 1 ตัว) หรือไม่มี (→ `[]`) · `n_items = len(menu)` · `sum_items` = Σ `money_to_int(first(m.price))` (null → 0) · `total = money_to_int(first(first(g.total).total_price))` (`first(x)` = ตัวแรกถ้าเป็น list) · ไม่มี → null |

**กติกาสถานะและกติกากลาง**

| vector `fn` | JS | อาร์กิวเมนต์ → คืนค่า | กติกา |
|---|---|---|---|
| `r1` | `r1` | `(answer)` → `WARN` เมื่อ T ≠ null และ T ≥ 500000 · ไม่เข้า → `null` | R1 |
| `r2` | `r2` | `(answer)` → `WARN` เมื่อ T ≠ null และ \|S − T\| × 100 > T · ไม่เข้า → `null` | R2 |
| `r3` | `r3` | `(answer)` → `ALERT` เมื่อ I = 0 · ไม่เข้า → `null` | R3 |
| `r4` | `r4` | `(answer)` → `INVALID` เมื่อ T เป็น `null` หรือ T ≤ 0 · ไม่เข้า → `null` | R4 |
| `g7_pick` | `g7Pick` | `(statuses[])` → ตัวที่สำคัญที่สุด `INVALID` > `ALERT` > `WARN` > `OK` (ข้าม `null` · ทุกตัว null → `OK`) | G7 |
| `decide_status` | `decideStatus` | `(answer)` → answer `null` → `ERROR` · ไม่เช่นนั้น `g7Pick([r1, r2, r3, r4])` | R1–R4 · G7 · G5 |
| `g1_batch_size` | `g1BatchSize` | `(n)` → `{"ok","code"}` · n < 1 `G1_EMPTY` · n > 30 `G1_TOO_MANY` · ok → `code: null` | G1 |
| `g2_item` | `g2Item` | `(name, bytes)` → `{"ok","code"}` · นามสกุลไม่ใช่ `.jpg` `.jpeg` `.png` (ไม่สนตัวพิมพ์) → `G2_TYPE` · bytes = 0 → `G2_EMPTY` · bytes > 5242880 → `G2_SIZE` (ตรวจตามลำดับนี้ · D5) | G2 |
| `g3_urgent` | `g3Urgent` | `(n, urgent)` → `{"ok","code"}` · urgent และ n > 5 `G3_URGENT_LIMIT` | G3 |
| `g4_next` | `g4Next` | `(urgent_waiting, normal_waiting, urgent_streak)` → `{"pick": "urgent"\|"normal"\|null, "urgent_streak"}` · มีด่วนรอ และ (ไม่มีปกติรอ หรือ streak < 4) → `urgent`, streak+1 · ไม่เช่นนั้นมีปกติรอ → `normal`, 0 · ไม่มีอะไร → `null`, streak เดิม | G4 |
| `g4_sequence` | `g4Sequence` | `(queue[{"id","urgent"}] ตามลำดับที่รับ, urgent_streak)` → `[id…]` ตามลำดับการหยิบ (ทุกรายการรออยู่ก่อนเริ่ม) | G4 |
| `g5_after_attempt` | `g5AfterAttempt` | `(attempt, ok)` → `"SUCCESS"` · `"RETRY"` (ไม่สำเร็จและ attempt < 3) · `"ERROR"` (ไม่สำเร็จและ attempt ≥ 3) | G5 |
| `g6_check` | `g6Check` | `(pending, n, urgent)` → `{"ok","http","retry_after"}` · ด่วน → ok 201 · P+n ≤ 200 → ok 201 · ไม่เช่นนั้น 429 และ `retry_after = max(60, ceil((P+n−200)/8)×60)` (ok → `retry_after: null`) | G6 |
| `code_point_length` | `codePointLength` | `(s)` → จำนวน code point หลัง trim | G8 |
| `g8_reason` | `g8Reason` | `(reason, role)` → `{"ok","code"}` · role ≠ `reviewer` `G8_FORBIDDEN` · ความยาว < 10 `G8_REASON_SHORT` | G8 |
| `g9_ok_rate` | `g9OkRate` | `(ok, warn, alert)` → `{"x10","text"}` · D = ok+warn+alert · D = 0 → `{"x10": null, "text": "NA"}` · `x10 = floor((ok×2000 + D) / (2×D))` (ปัดครึ่งขึ้น) · `text = floor(x10/10) + "." + (x10 % 10)` | G9 |
| `g10_alert` | `g10Alert` | `(x10)` → `"red"` เมื่อ x10 ≠ null และ x10 < 800 · ไม่เช่นนั้น `"none"` | G10 (เกณฑ์ 80.0) |
| `g11_header` | `g11Header` | `()` → `"date,unit,total,ok,warn,alert,invalid,error,ok_rate"` | G11 |
| `g11_row` | `g11Row` | `(row{date,unit,total,ok,warn,alert,invalid,error,ok_rate})` → บรรทัด CSV ตามลำดับคอลัมน์ G11 | G11 |
| `g12_can` | `g12Can` | `(role, action)` → bool · action ∈ `submit` `view_results` `view_all_units` `override` `view_report` `view_telemetry` (ตารางด้านล่าง) | G12 |
| `bangkok_date` | `bangkokDate` | `(iso_utc)` → `YYYY-MM-DD` ตาม UTC+7 | G9 |
| `attempt_upstream_outcomes` | `attemptUpstreamOutcomes` | `(x_upstream, ok)` → `[{"upstream","ok"}]` · แยกด้วย `,` (และ ` : `) แล้ว trim · ทุกตัวยกเว้นตัวสุดท้าย ok=false · ตัวสุดท้าย ok = ค่า `ok` ที่ส่งมา · `null`/`""`/`-` → `[]` | telemetry |
| `upstream_states` | `upstreamStates` | `(now_ms, upstreams[{"upstream","last_attempt_ok","last_ok_ms"}])` → `{"<addr>": "up"\|"down"}` · `down` เมื่อ `last_attempt_ok == false` หรือ (ไม่มีคำตอบสำเร็จใน 30 000 ms ล่าสุด **และ** มี upstream อื่นที่มี) · ห่าง 30 000 ms พอดียังนับว่า "ใน 30 วินาที" | telemetry |

| action | `staff` | `reviewer` | `admin` |
|---|---|---|---|
| `submit` | ✓ | ✗ | ✗ |
| `view_results` | ✓ (หน่วยตัวเอง) | ✓ | ✗ |
| `view_all_units` | ✗ | ✓ | ✗ |
| `override` | ✗ | ✓ | ✗ |
| `view_report` | ✗ | ✓ | ✗ |
| `view_telemetry` | ✗ | ✗ | ✓ |

**สตรีมและ mock**

| vector `fn` | ที่อยู่ | อาร์กิวเมนต์ → คืนค่า |
|---|---|---|
| `sse_collect` | JS `ai-client.mjs` `sseCollect` · Python `rules.py` · loadgen | `(data_payloads[])` (ข้อความหลัง `data: ` ของแต่ละ event ตามลำดับ รวม `"[DONE]"`) → `{"text","tokens","finish_reason","completion_tokens","done","first_content_index"}` ตาม §3.2 · `first_content_index` = ลำดับ (เริ่ม 0) ของ event แรกที่ `delta.content` ไม่ว่าง หรือ null |
| `mock_parse` | `mock-rules.mjs` `mockParse` | `(name)` → `{"n_items","sum_items","total","poison","fail2","badjson","trunc"}` (`total` = null เมื่อ T = 0) |
| `mock_http_status` | `mockHttpStatus` | `(name, attempt)` → 200 / 500 |
| `mock_text` | `mockText` | `(name)` → ข้อความปกติตาม §3.4 |

ค่าคงที่ (export `LIMITS` ทั้ง 2 ภาษา): `BATCH_MIN=1` `BATCH_MAX=30` `FILE_MAX_BYTES=5242880` `URGENT_MAX=5` `URGENT_STREAK_MAX=4` `MAX_ATTEMPTS=3` `ATTEMPT_TIMEOUT_MS=60000` `PENDING_CAP=200` `RETRY_AFTER_MIN_S=60` `REASON_MIN=10` `OK_RATE_RED_X10=800` `UPSTREAM_STALE_MS=30000` `MAX_TOKENS=512` `R1_TOTAL_MIN=500000` `R2_TOLERANCE_PCT=1`

### 8.2 ไฟล์ vector: `hw/test/vectors/rules-vectors.json` (B04)

```json
{"version": 1,
 "sources": ["PROBLEM.md §2 §4 §5 §6", "WEB-SPEC.md กติกากลาง G1–G12", "hw/docs/CONTRACT.md §8"],
 "cases": [
  {"id": "R1-500000-eq", "rule": "R1", "scope": "rules", "fn": "decide_status",
   "args": [{"total": 500000, "n_items": 2, "sum_items": 500000, "conf_pct": 90}], "expect": "WARN", "tc": "TC-R1-2",
   "note": "T = 500,000 (i2_s500000_t500000)"}
 ]}
```

| ช่อง | ความหมาย |
|---|---|
| `id` | ไม่ซ้ำ |
| `rule` | `R1`–`R4` · `G1`–`G12` · `ANSWER` · `STREAM` · `MOCK` · `METRIC` · `TELEMETRY` |
| `scope` | `rules` = JS `rules.mjs` และ Python `rules.py` ต้องผ่านทุกข้อ · `answer` = `rules` + สำเนาของ B08 (`textrules.py`) · `stream` = JS `sseCollect` · Python `rules.py` · loadgen ของ B11 · `mock` = `hw/app/mock-ai/mock-rules.mjs` · `metric` = Python `metrics.py` (B09) และสำเนาของ B08 |
| `fn` · `args` · `expect` | ผู้รันเรียก `fn(...args)` แล้วเทียบ deep-equal กับ `expect` (จำนวนจริงเทียบตรง · ไม่มี epsilon) |
| `tc` · `note` | รหัส Test Case ที่เกี่ยว (ถ้ามี) · คำอธิบาย |

ผู้รัน: JS `node --test hw/app/web/test/rules-vectors.test.mjs` (B04) · Python `python3 -m unittest discover -s hw/app/ai/eval -p "test_*.py"` (B09 · ไฟล์ `test_rules_vectors.py`) · B08 `python3 -m unittest discover -s hw/app/ai/train -p "test_*.py"` · B11 `python3 -m unittest discover -s hw/app/ai/loadgen -p "test_*.py"` · mock `node --test hw/app/mock-ai/` (B07) · **ห้ามแก้ `expect` เพื่อให้ผ่าน** · ไฟล์ vector ยังไม่มี → ใช้ตาราง §8.3 ทดสอบไปก่อน แล้วรันกับไฟล์จริงเมื่อมี · ความต่างระหว่างภาษาให้รายงาน `BOARD:`

### 8.3 vector ขั้นต่ำ (B04 ต้องมีทุกข้อ เพิ่มได้ · บล็อกที่มาก่อน B04 ใช้ทดสอบได้ทันที)

`decide_status` ด้วย `answer` จากชื่อไฟล์จำลอง (`conf_pct` = 90 · `t0` → `total: null`) ตรงกับตารางค่าขอบ PROBLEM §5 และ Test Case ขั้นต่ำ PROBLEM §9

| ชื่อไฟล์ (I · S · T) | คาด | ที่มา |
|---|---|---|
| `i2_s499999_t499999` · `i2_s500000_t500000` · `i2_s500001_t500001` | `OK` · `WARN` · `WARN` | R1 (TC-R1-1..3) |
| `i2_s99001_t100000` · `i2_s99000_t100000` · `i2_s98999_t100000` | `OK` · `OK` · `WARN` | R2 ด้านขาด (TC-R2-1..3) |
| `i2_s100999_t100000` · `i2_s101000_t100000` · `i2_s101001_t100000` | `OK` · `OK` · `WARN` | R2 ด้านเกิน (TC-R2-4..6) |
| `i0_s0_t21000` · `i1_s21000_t21000` · `i2_s21000_t21000` | `ALERT` · `OK` · `OK` | R3 (TC-R3-1..3) |
| `i2_s21000_t0` · `i1_s1_t1` · `i1_s2_t2` | `INVALID` · `OK` · `OK` | R4 (TC-R4-1..3) |
| `i0_s0_t600000` | `ALERT` | G7 (TC-PRI-1) |
| `i0_s0_t0` | `INVALID` | G7 (TC-PRI-2) |
| `lunch.jpg` (ค่าตั้งต้น `i2_s21000_t21000`) | `OK` | TC-MOCK-1 |
| answer `null` | `ERROR` | G5 · D13 |
| `{"total": 0, "n_items": 2, "sum_items": 0}` | `INVALID` | R4 T ≤ 0 |

`money_to_int`: `"60.000"` → 60000 · `"Rp 1,346,000"` → 1346000 · `"abc"` → null · `""` → null · `null` → null · `"-5,000"` → 5000 · `"๑๒๓"` → null · `"007"` → 7 · `60000` (int) → 60000 · `true` → null · `["60"]` → null

`parse_model_text` (`text`, `total_logprobs`, `completion_tokens`) → `expect`

| text | logprobs | ct | คาด |
|---|---|---|---|
| `{"items": [{"name": "A", "qty": "1", "price": "10.500"}, {"name": "B", "qty": "1", "price": "10.500"}], "total": "21.000"}` | `[{"token":"2","logprob":-0.1},{"token":"1","logprob":-0.05}]` | 60 | `{"total":21000,"n_items":2,"sum_items":21000,"conf_pct":86}` |
| เหมือนแถวแรกแต่ครอบด้วย `` ```json\n…\n``` `` และมีช่องว่าง/ขึ้นบรรทัดหัวท้าย | `[]` | 60 | `{"total":21000,"n_items":2,"sum_items":21000,"conf_pct":100}` |
| แถวแรก | `[]` | 512 | `null` (ถูกตัด D21) |
| `{"items": [{"name": "A", "qty": "1", "price": "10.5` | `[]` | 40 | `null` (JSON เสีย) |
| `Here is the JSON: {"items": [], "total": "5"}` | `[]` | 20 | `null` (มีข้อความนำหน้า) |
| `[{"total": "5"}]` | `[]` | 10 | `null` (ไม่ใช่ object) |
| `{"items": [], "total": null}` | `[{"token":"null","logprob":-2.3}]` | 12 | `{"total":null,"n_items":0,"sum_items":0,"conf_pct":10}` |
| `{"items": [{"name": "A", "qty": "1", "price": null}, "x", {"name": "C", "qty": "1", "price": "free"}], "total": "Rp 1,346,000"}` | `[]` | 50 | `{"total":1346000,"n_items":3,"sum_items":0,"conf_pct":100}` |
| `{"total": 60000}` | `[]` | 8 | `{"total":60000,"n_items":0,"sum_items":0,"conf_pct":100}` |
| `{"items": [], "total": 60.0}` | `[]` | 10 | `{"total":600,"n_items":0,"sum_items":0,"conf_pct":100}` (D17) |
| `{"items": [], "total": NaN}` | `[]` | 10 | `null` |
| `{"items": [], "total": "5"}` | `[{"token":"5","logprob":-10}]` | 10 | `{"total":5,"n_items":0,"sum_items":0,"conf_pct":0}` |

`find_total_span` / `select_total_logprobs`

| text · tokens | คาด |
|---|---|
| `{"total": "60.000"}` | span `[11, 17]` |
| `{"items": [{"name": "ข้าว", "qty": "1", "price": "5"}], "total": "5"}` | span เป็นไบต์ (ชื่อไทย 4 ตัวอักษร = 12 ไบต์) = `[74, 75]` |
| `{"items": [], "total": null}` | span ของ `null` = `[23, 27]` |
| `{"items": []}` | `null` · `select` → `[]` |
| text `{"total": "21"}` · tokens `{"` `total` `":` ` "` `2` `1` `"}` (logprob −0.1 ทุกตัว) | `[{"token":"2","logprob":-0.1},{"token":"1","logprob":-0.1}]` |
| text เดียวกัน · tokens `{"total":` ` "21` `"}` | `[{"token":" \"21","logprob":…}]` (token คร่อมขอบถูกเลือก) |
| ข้อความที่มีชื่อภาษาไทยก่อน `total` และ tokens ที่ `token` เป็น `"�"` แต่ `bytes` ถูกต้อง | เลือก token ของค่า `total` ถูกตัว (ใช้ `bytes`) |

`conf_pct`: `[]` → 100 · `[{"logprob": Math.log(0.905)}]` → 90 · `[{"logprob":-0.1},{"logprob":-0.05}]` → 86 · `[{"logprob":-9999.0}]` → 0

`is_truncated`: (511, `"stop"`) → false · (512, `"stop"`) → true · (300, `"length"`) → true · (511, null) → false

`sse_collect`: ลำดับ role chunk (`content: ""`) → 2 content chunk (`"{"`, `"}"` พร้อม logprobs) → chunk `finish_reason: "stop"` → usage chunk (`completion_tokens: 2`) → `"[DONE]"` → `{"text":"{}","tokens":[2 ตัว],"finish_reason":"stop","completion_tokens":2,"done":true,"first_content_index":1}` · ลำดับเดียวกันแต่ไม่มี usage และไม่มี `[DONE]` → `completion_tokens` = 2 · `done` = false

`mock_parse` / `mock_text` / `mock_http_status`: `i2_s21000_t21000.jpg` → 2 · 21000 · 21000 · `mock_text` ตรงตัวอย่าง §3.4 · `lunch.jpg` → 2 · 21000 · 21000 (TC-MOCK-1) · `i2_s21000_t0_a.png` → total null · `I0_S0_T600000.JPG` → 0 · 0 · 600000 · `taxi2_s5_t5.jpg` → ค่าตั้งต้น (ไม่ตรง regex) · `poison_i1_s1_t1.jpg` → poison · attempt 1–3 → 500 · `i2_s21000_t21000_fail2.jpg` → attempt 1, 2, 3 → 500, 500, 200 · `i2_s99001_t100000.jpg` → price `49.500` และ `49.501`

| fn | args → expect |
|---|---|
| `g1_batch_size` | 0 → `G1_EMPTY` · 1 → ok · 30 → ok · 31 → `G1_TOO_MANY` |
| `g2_item` | (`a.jpg`, 5242880) → ok · (`a.jpg`, 5242881) → `G2_SIZE` · (`a.PNG`, 100) → ok · (`a.JPEG`, 100) → ok · (`a.pdf`, 100) → `G2_TYPE` · (`a.gif`, 100) → `G2_TYPE` · (`noext`, 100) → `G2_TYPE` · (`a.jpg`, 0) → `G2_EMPTY` |
| `g3_urgent` | (5, true) → ok · (6, true) → `G3_URGENT_LIMIT` · (6, false) → ok |
| `g4_next` | (true, true, 3) → urgent, 4 · (true, true, 4) → normal, 0 · (true, false, 4) → urgent, 5 · (false, true, 2) → normal, 0 · (false, false, 1) → null, 1 |
| `g4_sequence` | ปกติ N1–N10 แล้วด่วน U1–U10 (streak 0) → `U1 U2 U3 U4 N1 U5 U6 U7 U8 N2 U9 U10 N3 N4 N5 N6 N7 N8 N9 N10` (V9) |
| `g5_after_attempt` | (1,false) → RETRY · (2,false) → RETRY · (3,true) → SUCCESS · (3,false) → ERROR |
| `g6_check` | (198,1,false) → ok (P+n = 199) · (190,10,false) → ok (P+n = 200) · (200,1,false) → 429, 60 · (200,8,false) → 429, 60 · (200,9,false) → 429, 120 · (200,5,true) → ok |
| `g7_pick` | [OK, WARN] → WARN · [WARN, ALERT, INVALID] → INVALID · [null, null, null, null] → OK |
| `g8_reason` | (9 ตัว, reviewer) → `G8_REASON_SHORT` · (10 ตัว) → ok · (11 ตัว) → ok · ("␠␠abcdefghi␠␠", reviewer) → `G8_REASON_SHORT` (␠ = ช่องว่าง · หลัง trim เหลือ 9) · (10 ตัว, staff) → `G8_FORBIDDEN` · ข้อความไทยมีสระ/วรรณยุกต์ ที่ code point = 10 → ok |
| `g9_ok_rate` | (0,0,0) → null/`NA` · (9,1,0) → 900/`90.0` · (2,1,0) → 667/`66.7` · (1,15,0) → 63/`6.3` (ครึ่งขึ้น) · (8,2,0) → 800/`80.0` · (799,201,0) → 799/`79.9` · (801,199,0) → 801/`80.1` · (1,0,0) → 1000/`100.0` |
| `g10_alert` | 799 → red · 800 → none · 801 → none · null → none |
| `bangkok_date` | `2026-12-20T16:59:59.999Z` → `2026-12-20` · `2026-12-20T17:00:00.000Z` → `2026-12-21` |
| `attempt_upstream_outcomes` | (`127.0.0.1:8002, 127.0.0.1:8001`, true) → 8002 false · 8001 true · (`-`, false) → `[]` |
| `upstream_states` | now = 100000: A(last_ok 95000, ok) · B(last_ok 60000, ok) → A up · B down · ทั้งคู่ไม่มีคำตอบ → up ทั้งคู่ · A(last_attempt_ok=false) → A down · B(last_ok 70000) กับ A(last_ok 99000) → B up (ห่าง 30 000 พอดี) |
| `json_valid_pct` / `total_exact_pct` / `items_exact_pct` (`metric` · `(answers[], truths[])` → float 1 ตำแหน่ง ปัดครึ่งขึ้นด้วยจำนวนเต็มแบบ G9 · `answer = null` นับว่าผิดทุกตัวชี้วัด) | ตัวอย่าง 5 ใบของ PROBLEM §6 → **100.0 · 80.0 · 60.0** |

### 8.4 การคิด `answer` ให้ตรงกันทุกที่

web (Dispatcher) · eval (B09) · val metric ตอนเทรน (B08) · selfcheck (B11) ใช้ `parse_model_text` / `parseModelText` และ `select_total_logprobs` ตาม §8.1 เสมอ · ห้ามคำนวณ `answer` ด้วยสูตรอื่น · ห้ามปัด `logprob` ก่อนเก็บ · `answer` ในไฟล์ผลต้องเท่ากับ `answer_from_raw(raw)` ทุกบรรทัด (K9 · M3b)

### 8.5 ตัวชี้วัดคุณภาพ (PROBLEM §6 · `metrics.py` B09)

- M = จำนวนใบของชุดที่วัด · บรรทัดที่ `answer` เป็น `null` นับว่าผิดทุกตัวชี้วัด · เฉลยคิดด้วย `truth_from_cord`
- `json_valid_pct` = จำนวน `answer` ไม่เป็น `null` ÷ M × 100 · `total_exact_pct` (ตัวชี้วัดหลัก) = จำนวนใบที่ `answer.total == truth.total` ÷ M × 100 (เฉลย `total` เป็น `null` และตอบ `null` นับว่าตรง) · `items_exact_pct` = จำนวนใบที่ `n_items` และ `sum_items` ตรงทั้งคู่ ÷ M × 100 · ทศนิยม 1 ตำแหน่ง
- `COMPARE.md` รายงานค่าบน validation ของทั้ง `baseline` และ `trained` ที่คำนวณซ้ำได้จาก `val_predictions.jsonl` · รายการ `id` ของชุดลับที่ตอบผิด (M4b) ให้เจ้าของงานดูภาพด้วยตาเอง **ห้ามส่งภาพชุดลับให้ LLM ใด**

### 8.6 BUG_MODE

- `rules.mjs` export `makeRules(overrides = {})` → object ที่มีทุกฟังก์ชันใน §8.1 โดย `decideStatus` เรียก `r1`–`r4` / `g7Pick` **ผ่าน object นั้น** และ Dispatcher/web เรียก `g3Urgent` `g4Next` `g5AfterAttempt` `g6Check` ผ่าน object นั้น (override แล้วมีผลต่อการตัดสินจริง) · export `RULES = makeRules()` และฟังก์ชันเดี่ยวที่ถูกต้อง
- `hw/app/web/lib/bug-rules.mjs` (B07) export `BUG_OVERRIDES` = 3 key จาก `r1` `r2` `r3` `r4` `g3Urgent` `g4Next` `g5AfterAttempt` `g6Check` ที่ผิดเฉพาะที่ค่าขอบ ตามที่ B02 กำหนดใน `hw/docs/BUGS-SECRET.md` (สัญญานี้ **ไม่ระบุ** ว่าเป็นข้อใด เพื่อให้ B14 ล่าบั๊กแบบไม่รู้ล่วงหน้า) · V17 ต้องการให้ชุดทดสอบไม่ผ่าน ≥ 3 กติกาในกลุ่ม R1–R4 และ G3–G6
- `hw/app/web/lib/active-rules.mjs` (B05): `export const rules = makeRules(process.env.BUG_MODE === "1" ? BUG_OVERRIDES : {})` · web และ Dispatcher ใช้ `rules` นี้เท่านั้น (D12)
- `BUGS-SECRET.md` แต่ละข้อมี: รหัสกติกา · ค่าขอบที่ถูก · พฤติกรรมที่ผิด · input ที่ค่าขอบ · ผลที่ถูก · ผลเมื่อ `BUG_MODE=1` · Test Case ที่ควรจับได้ · ถ้า B07 เริ่มก่อนไฟล์นี้มี ให้แจ้ง `BOARD:` (ไม่ระบุว่าเลือกข้อใด) แล้วรอหรือเลือกเองตามรูปแบบนี้
- Python mirror มีเฉพาะกติกาที่ถูก · BUG_MODE ไม่กระทบ mock และสคริปต์ฝั่ง GPU

---

## ภาคผนวก · บันทึกการเปลี่ยนแปลง

| ฉบับ | วันที่ | ผู้แก้ | เปลี่ยนอะไร |
|---|---|---|---|
| 1 | 2026-12-21 | B01 | ฉบับแรก |
