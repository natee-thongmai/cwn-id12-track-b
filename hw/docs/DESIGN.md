# DESIGN · ReceiptRush (ข้อ 8 · แทร็ก B · เลขผู้สอบ 12)

ที่มา: [`REQUIREMENTS.md`](REQUIREMENTS.md) · [`USER-STORIES.md`](USER-STORIES.md) · สัญญากลางของทีม [`CONTRACT.md`](CONTRACT.md) (ค่าตายตัว ชื่อไฟล์ ตาราง DB และ API ละเอียดถึงระดับช่อง) · `PROBLEM.md` · `WEB-SPEC.md` · `EVIDENCE-AND-SERVING.md` · ถ้าเอกสารนี้ขัดกับ CONTRACT ให้ถือ CONTRACT (และถ้า CONTRACT ขัดกับ brief ให้ถือ brief)

| หัวข้อ | เนื้อหา | เกณฑ์ |
|---|---|---|
| §1 | สถาปัตยกรรม (Mermaid · Architecture) | A3a |
| §2 | โครงข้อมูล (Mermaid · ER) | A3a |
| §3 | ลำดับการทำงานของ 1 ชุด (Mermaid · Sequence) | A3a |
| §4 | วงจรสถานะของรายการ (Mermaid · State) | A3a |
| §5 | API contract ของ Dispatcher ↔ NGINX ↔ vLLM | A3b |
| §6 | การออกแบบ Outbox และ Dispatcher (G3 · G4 · G5 · G6) | A3b |
| §7 | การแปลงคำตอบของโมเดลเป็น `answer` และสถานะ (R1–R4 · G7) | — |
| §8 | สิทธิ์ (G12) · การแก้ผล (G8) · รายงาน (G9–G11) · หน้าสถานะระบบ | — |
| §9 | ข้อกำหนดของเว็บเพื่อการตรวจ (ครบ 5 ส่วน) | A3c |
| §10 | โหมด GPU บนเครื่องที่เช่า (เทรน · วัดผล · serving) | — |
| §11 | สรุปการตัดสินใจออกแบบ | — |

## 1. สถาปัตยกรรม

ระบบมี 2 ฝั่งที่คุยกันด้วย HTTP โดยตรง ไม่มีโบรกเกอร์ข้อความ: **เครื่องเรา** (web + PostgreSQL + Dispatcher) และ **เครื่องที่เช่า 1 โหนด × 2 GPU** (NGINX + vLLM) · โหมดจำลองแทนฝั่งเครื่องที่เช่าด้วย container `nginx` + `mock-ai-0` + `mock-ai-1` ที่ใช้ API contract และรูปแบบล็อกเดียวกัน

```mermaid
flowchart LR
    subgraph LOCAL["เครื่องเรา · docker compose · hw/app"]
        BR["เบราว์เซอร์<br/>staff1 staff2 reviewer1 admin1"]
        WEB["web<br/>Next.js + server.mjs · พอร์ต 3430<br/>หน้าเว็บ · /api/* · กติกา R1-R4 G1-G12"]
        DSP["Dispatcher<br/>in-process ใน web · 4 worker<br/>G4 หยิบ · G5 ลองซ้ำ"]
        DB[("db · PostgreSQL 16<br/>users batches items attempts overrides<br/>Outbox = items สถานะ QUEUED")]
        NGM["nginx โหมดจำลอง · 8080<br/>Bearer · least_conn · Failover"]
        MK0["mock-ai-0<br/>127.0.0.1:8001"]
        MK1["mock-ai-1<br/>127.0.0.1:8002"]
    end
    subgraph RENT["เครื่องที่เช่า · Vast.ai · 1 โหนด x 2 GPU"]
        NGG["NGINX · 8080 พอร์ตเดียวที่เปิด<br/>Bearer · least_conn · Failover<br/>X-Request-Id · X-Upstream · log_format hw"]
        VL0["vLLM GPU 0 · 127.0.0.1:8001<br/>baseline + trained LoRA"]
        VL1["vLLM GPU 1 · 127.0.0.1:8002<br/>baseline + trained LoRA"]
        SCR["สคริปต์ train eval loadgen failover<br/>+ recorder heartbeat"]
    end
    BR -- "HTTP 3430 · cookie rc_session" --> WEB
    WEB -- "SQL · INSERT QUEUED" --> DB
    DSP -- "SELECT FOR UPDATE SKIP LOCKED" --> DB
    DSP -- "AI_MODE=mock · POST /v1/chat/completions" --> NGM
    NGM --> MK0
    NGM --> MK1
    DSP -- "AI_MODE=gpu · SSH tunnel 18080 · Bearer" --> NGG
    NGG --> VL0
    NGG --> VL1
    SCR -- "ยิงผ่าน 127.0.0.1:8080 เท่านั้น" --> NGG
```

### 1.1 ส่วนประกอบ

| ส่วน | อยู่ที่ | หน้าที่ | เจ้าของโค้ด (CONTRACT §7) |
|---|---|---|---|
| `web` | เครื่องเรา · container `web` · พอร์ต **3430** | หน้าเว็บภาษาไทย (`/login` `/submit` `/results` `/report` `/telemetry`) · `/api/*` · ตรวจสิทธิ์ (G12) · ตรวจชุด (G1 G2 G3 G6) · **แปลงผลของโมเดลเป็นสถานะ** (R1–R4 G7) · รายงาน (G9–G11) | B05 (server/API) · B06 (หน้า) · B04 (กติกา) |
| Dispatcher | ใน process ของ `web` (`lib/dispatcher.mjs`) | หยิบรายการจาก Outbox ตาม G4 → เรียก NGINX ตาม §5 → ลองซ้ำตาม G5 → บันทึกผล | B04 |
| `db` | เครื่องเรา · `postgres:16-alpine` · ไม่เปิดพอร์ตออก host | บัญชี รายการ ไบต์ภาพ ผล ประวัติแก้ผล และเป็นคิวงาน (Outbox) | B04 |
| `nginx` (โหมดจำลอง) | เครื่องเรา · `nginx:1.27-alpine` · 8080 ภายใน | ตรวจ Bearer · `least_conn` + Passive Failover · `proxy_buffering off` · แนบ header · ล็อกที่ `hw/app/logs/nginx_access.log` | B07 |
| `mock-ai-0` · `mock-ai-1` | ใช้ network namespace ของ `nginx` ฟัง `8001` · `8002` | ตอบแบบสตรีม OpenAI-compatible จากชื่อไฟล์ `i<I>_s<S>_t<T>` · `poison` · `fail2` | B07 |
| NGINX (โหมด GPU) | เครื่องที่เช่า `0.0.0.0:8080` | เหมือนโหมดจำลอง · upstream `127.0.0.1:8001` (กลุ่ม GPU 0) · `127.0.0.1:8002` (กลุ่ม GPU 1) | B10 |
| vLLM | เครื่องที่เช่า 1 replica ต่อ GPU | เสิร์ฟ `Qwen/Qwen3-VL-2B-Instruct` ชื่อ `baseline` (ไม่ใส่ adapter) และ `trained` (`--lora-modules trained=<ADAPTER_DIR>`) ใน process เดียว | B10 |
| สคริปต์ GPU | เครื่องที่เช่า | `train` (B08) · `evaluate` (B09) · `loadgen` `failover` `summarize` (B11) · dashboard/recorder (B12) | B08–B12 |

### 1.2 สองโหมด

| ส่วน | โหมดจำลอง (`AI_MODE=mock`) | โหมด GPU (`AI_MODE=gpu`) |
|---|---|---|
| web + PostgreSQL + Dispatcher | เครื่องเรา (โค้ดกติกาและ Dispatcher ชุดเดียวกัน) | เครื่องเรา |
| `AI_BASE_URL` | `http://nginx:8080` | `http://host.docker.internal:18080` (SSH tunnel ไป `127.0.0.1:8080` ของเครื่องที่เช่า) |
| upstream | `mock-ai-0` / `mock-ai-1` | vLLM GPU 0 / GPU 1 |
| ใช้เมื่อ | พัฒนา · ทดสอบระยะ D · ชุดทดสอบของผู้สอน (หมวด V) | ระยะ M และ C |

ข้อที่ต้องจำ: เครื่องที่เช่าเรียกกลับมาเครื่องเราไม่ได้ → Dispatcher เป็นฝ่ายเรียกเสมอ · ฝั่ง GPU ส่งกลับเฉพาะข้อความของโมเดล **กติกาคิดที่เว็บ** · ที่อยู่ของเครื่องที่เช่าเปลี่ยนทุกครั้ง จึงอ่านจาก `.env` (`AI_BASE_URL` · `AI_API_KEY`)

## 2. โครงข้อมูล (ER)

PostgreSQL 16 · `hw/app/web/db/schema.sql` (idempotent) · ชนิดและข้อบังคับเต็มอยู่ใน CONTRACT §4

```mermaid
erDiagram
    users ||--o{ batches : "ส่ง"
    batches ||--|{ items : "มี 1 ถึง 30 รายการ"
    items ||--|| item_files : "ไบต์ภาพเดิม"
    items ||--o{ attempts : "ครั้งที่ส่ง ไม่เกิน 3"
    items ||--o{ overrides : "ประวัติแก้ผล"
    users ||--o{ overrides : "ผู้แก้"
    users {
        serial id PK
        text username UK
        text password_hash "scrypt"
        text role "staff reviewer admin"
        text unit "U1 U2 หรือ null"
        timestamptz created_at
    }
    batches {
        bigserial id PK
        int user_id FK
        text unit
        boolean urgent
        int n_items "1 ถึง 30"
        timestamptz created_at
    }
    items {
        bigserial id PK
        bigint batch_id FK
        text unit
        boolean urgent
        text item_label "ชื่อไฟล์เดิม = data-item"
        text mime
        int bytes
        timestamptz received_at
        text status "QUEUED PROCESSING OK WARN ALERT INVALID ERROR"
        text original_status "สถานะที่กติกาตัดสิน"
        int seq UK "data-seq"
        int attempts "0 ถึง 3"
        text request_id
        text upstream
        jsonb raw "text logprobs completion_tokens"
        jsonb answer "total n_items sum_items conf_pct"
        text error
        timestamptz picked_at
        timestamptz finished_at
        timestamptz updated_at
    }
    item_files {
        bigint item_id PK, FK
        bytea data
    }
    attempts {
        bigserial id PK
        bigint item_id FK
        int attempt_no "1 ถึง 3"
        timestamptz t_send
        timestamptz t_first
        timestamptz t_recv
        int http_status "0 = เชื่อมต่อไม่ได้หรือ timeout"
        text request_id
        text x_upstream
        int completion_tokens
        boolean stream_broken
        boolean ok
        text error
    }
    overrides {
        bigserial id PK
        bigint item_id FK
        text old_status
        text new_status
        text reason "อย่างน้อย 10 code point"
        int by_user_id FK
        timestamptz at
    }
    dispatcher_state {
        int id PK "มีแถวเดียว id = 1"
        boolean paused
        int urgent_streak "G4"
        int last_seq "data-seq ล่าสุด"
        timestamptz updated_at
    }
```

- **Outbox** = แถวใน `items` ที่ `status = 'QUEUED'` · ดัชนี `items_outbox_idx ON items (urgent, received_at, id) WHERE status = 'QUEUED'` ทำให้การหยิบตาม G4 เป็น index scan
- `original_status` ตั้งครั้งเดียวพร้อม `status` ตอนได้สถานะสุดท้าย · การแก้ผลเปลี่ยนเฉพาะ `status` และเพิ่มแถว `overrides` (G8)
- `items.request_id` · `upstream` · `raw` = ค่าของครั้งล่าสุด · ทุกครั้งอยู่ใน `attempts` (≤ 3 แถวต่อรายการ · `UNIQUE (item_id, attempt_no)`)
- ไบต์ภาพเก็บใน `item_files` (bytea) ไม่เขียนลงดิสก์ของ container · ส่งต่อเป็น data URL ตามไบต์เดิม (ไม่ย่อภาพ)

## 3. ลำดับการทำงานของ 1 ชุด (Sequence)

```mermaid
sequenceDiagram
    autonumber
    actor S as ผู้ส่งงาน staff1
    participant W as web /api/batches
    participant DB as PostgreSQL Outbox
    participant D as Dispatcher worker
    participant N as NGINX 8080
    participant U as upstream 8001 หรือ 8002
    S->>W: POST /api/batches files และ urgent
    W->>W: ตรวจ G12 แล้ว G1 แล้ว G3 แล้ว G2
    W->>DB: BEGIN และ advisory lock 4208 แล้วนับ P ของงานปกติ
    alt ผิด G1 G2 G3 หรือ P + n เกิน 200 ของชุดปกติ
        W-->>S: 400 หรือ 429 พร้อม Retry-After และไม่บันทึกรายการใด
    else ผ่านทุกข้อ
        W->>DB: INSERT batches items QUEUED item_files แล้ว COMMIT
        W-->>S: 201 accepted n
    end
    loop ทุก DISPATCH_POLL_MS ขณะคิวไม่ว่างและไม่ paused
        D->>DB: lock dispatcher_state แล้ว g4Next เลือกด่วนหรือปกติ
        DB-->>D: รายการ PROCESSING พร้อม seq
        loop ครั้งที่ 1 ถึง 3 จนกว่าจะสำเร็จ
            D->>DB: attempts เพิ่ม 1
            D->>N: POST /v1/chat/completions stream และ Bearer และ X-Attempt
            N->>U: least_conn
            alt upstream ตอบได้
                U-->>N: 200 text/event-stream ทีละ token จนถึง DONE
            else upstream ตัวแรกเชื่อมต่อไม่ได้
                N->>U: proxy_next_upstream ไปอีกตัว
                U-->>N: 200 text/event-stream
            end
            N-->>D: สตรีม และ X-Request-Id และ X-Upstream
            D->>DB: INSERT attempts 1 แถว
        end
        D->>D: sseCollect แล้ว parseModelText แล้ว decideStatus
        D->>DB: UPDATE items status original_status answer raw WHERE status = PROCESSING
    end
    S->>W: GET /api/items ทุก 1 วินาที
    W-->>S: result-row พร้อม data-status data-seq data-attempts
```

เส้นทางของงาน 1 ชุด (ตรงกับโจทย์กลาง "เส้นทางของงาน 1 ชุด"): 1 เบราว์เซอร์ → web · 2 web → PostgreSQL (`QUEUED` หรือปฏิเสธ) · 3 Dispatcher หยิบตาม G4 (`FOR UPDATE SKIP LOCKED`) → `PROCESSING` · 4 Dispatcher → NGINX → upstream (`least_conn`) · 5 ผล + `X-Upstream` + `X-Request-Id` · 6 web คิดสถานะ R1–R4 G7 แล้วบันทึก · 7 `/results` อ่านจากฐานข้อมูล

## 4. วงจรสถานะของรายการ (State)

```mermaid
stateDiagram-v2
    [*] --> QUEUED: รับชุดแล้ว HTTP 201
    QUEUED --> PROCESSING: Dispatcher หยิบตาม G4 ได้ data-seq
    PROCESSING --> PROCESSING: ครั้งที่ไม่สำเร็จ และ attempts น้อยกว่า 3 ลองซ้ำ G5
    PROCESSING --> QUEUED: web รีสตาร์ต และ attempts น้อยกว่า 3 คง seq
    PROCESSING --> ERROR: ไม่สำเร็จครบ 3 ครั้ง G5
    state decide <<choice>>
    PROCESSING --> decide: สำเร็จ ได้ answer
    decide --> INVALID: R4 T เป็น null หรือ T ไม่เกิน 0
    decide --> ALERT: R3 I เท่ากับ 0 และไม่เข้า R4
    decide --> WARN: เข้าเฉพาะ R1 หรือ R2
    decide --> OK: ไม่เข้ากติกาใด
    OK --> WARN: reviewer แก้ผล G8
    WARN --> OK: reviewer แก้ผล G8
    ALERT --> OK: reviewer แก้ผล G8
    INVALID --> OK: reviewer แก้ผล G8
    ERROR --> OK: reviewer แก้ผล G8
    note right of ERROR
        answer เป็น null
        ผู้ส่งงานส่งใบนั้นใหม่เป็นชุดใหม่ได้
    end note
    note left of OK
        สถานะสุดท้ายทุกตัวแก้เป็น OK WARN ALERT INVALID ได้
        original_status ไม่เปลี่ยน และมีแถว overrides ทุกครั้ง
    end note
```

| สถานะ | ความหมาย (ในเรื่องนี้) | ได้มาจาก |
|---|---|---|
| `QUEUED` | รออยู่ใน Outbox | รับชุดแล้ว (FR-04) |
| `PROCESSING` | Dispatcher กำลังส่ง/ลองซ้ำ | หยิบตาม G4 |
| `OK` | ปกติ ไม่ต้องทำอะไร | ไม่เข้า R1–R4 |
| `WARN` | เตือน ต้องมีคนดูก่อนจ่าย | R1 หรือ R2 |
| `ALERT` | ต้องจัดการทันที | R3 (ชนะ R1/R2 ตาม G7) |
| `INVALID` | ข้อมูลใช้ไม่ได้ ระบบไม่ตัดสิน | R4 (ชนะทุกข้อตาม G7) |
| `ERROR` | อ่านไม่สำเร็จหลังลองครบ 3 ครั้ง | G5 |

แก้ผลได้เฉพาะสถานะสุดท้าย (`OK` `WARN` `ALERT` `INVALID` `ERROR`) · สถานะใหม่เลือกได้ 4 ค่า `OK` `WARN` `ALERT` `INVALID` (ไม่มี `ERROR` ใน `override-status`) · ปุ่ม `override-open` เป็น disabled ขณะ `QUEUED`/`PROCESSING`

## 5. API contract ของ Dispatcher ↔ NGINX ↔ vLLM

รูปแบบเดียวกันทุกผู้เรียก (Dispatcher · `evaluate.py` · `loadgen.py`) และทุก upstream (vLLM · mock) · OpenAI-compatible `POST /v1/chat/completions` แบบสตรีม (CONTRACT §3.2 · D1)

### 5.1 คำขอ

```http
POST /v1/chat/completions HTTP/1.1
Host: <host ของ AI_BASE_URL>
Authorization: Bearer <AI_API_KEY>
Content-Type: application/json
Accept: text/event-stream
X-Attempt: 1                          (Dispatcher 1–3 · eval/loadgen ส่ง 1)
X-Item-Name: i2_s21000_t21000_a.jpg   (encodeURIComponent ของชื่อไฟล์ · mock ใช้ตัดสินผล · vLLM ไม่สนใจ)
```

```json
{"model": "trained",
 "messages": [
   {"role": "system", "content": "<SYSTEM จาก results/train/prompt.md>"},
   {"role": "user", "content": [
     {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,<ไบต์ภาพเดิม>"}},
     {"type": "text", "text": "<USER จาก results/train/prompt.md>"}]}],
 "temperature": 0,
 "max_tokens": 512,
 "stream": true,
 "stream_options": {"include_usage": true},
 "logprobs": true,
 "top_logprobs": 1}
```

| ช่อง | ข้อกำหนด |
|---|---|
| `model` | web ใช้ `AI_MODEL` (`trained`) · eval รอบแรก `baseline` รอบสอง `trained` · loadgen `trained` · ชื่ออื่น → 404 |
| prompt | ข้อความจาก `results/train/prompt.md` ตรงตัวอักษร (แหล่งเดียว · ใช้ทั้ง Baseline · trained · serving) · ภาพก่อนข้อความ · ห้ามใส่ชื่อไฟล์ลงใน prompt · ห้ามขอให้โมเดลพิมพ์ความมั่นใจ |
| ภาพ | data URL ของไบต์ไฟล์เดิม (ไม่ย่อเอง · ขนาดภาพคุมที่ `max_pixels = IMAGE_SIZE²` ของ vLLM `--mm-processor-kwargs`) · mime: `.png` → `image/png` · อื่น → `image/jpeg` · 5 MB ≈ 6.7 MB หลัง base64 → NGINX `client_max_body_size 32m` |
| sampling | `temperature: 0` · `max_tokens: 512` เสมอ · ไม่ส่ง `seed` `top_p` `stop` |
| timeout | ฝั่งผู้เรียก 60 วินาทีนับถึง chunk สุดท้าย (`AbortController` / `AI_TIMEOUT_MS=60000`) |

### 5.2 คำตอบ

- **200** `text/event-stream`: chunk เปิด (`delta.role`, `content: ""`) → 1 token ต่อ chunk (`delta.content` + `logprobs.content[{token, logprob, bytes, top_logprobs}]`) → chunk `finish_reason` (`stop`/`length`) → chunk `usage` (`completion_tokens`) → `data: [DONE]`
- **ไม่ใช่ 200** JSON `{"error": {"message", "type", "code"}}` · 400 (ภาพ/คำขอเสีย) · 401 (Bearer ผิด ที่ NGINX) · 404 (ชื่อโมเดล) · 413 (ใหญ่เกิน) · 500 (mock `poison` · `fail2` ครั้งที่ 1–2) · 502/504 (NGINX ไม่มี upstream ที่ตอบได้/หมดเวลา) · 503 (upstream ยังไม่พร้อม)
- header ที่ NGINX เพิ่มเสมอ: `X-Request-Id` = `$request_id` (32 ตัวฐาน 16 · ส่งต่อให้ upstream ด้วย) · `X-Upstream` = `$upstream_addr` (เมื่อ NGINX ลองซ้ำ เช่น `127.0.0.1:8002, 127.0.0.1:8001` · ตัวสุดท้ายคือผู้ตอบ) · ผู้เรียกบันทึกตามที่ได้รับ ไม่สร้างเอง

การรวมสตรีม `sseCollect`: `text` = ต่อ `delta.content` · `tokens` = ต่อ `logprobs.content` · `finish_reason` = ค่าแรกที่ไม่ null · `completion_tokens` = `usage.completion_tokens` (ไม่มี = จำนวน token) · `done` = ได้ `[DONE]` · `t_first` = chunk แรกที่ `content` ไม่ว่าง

### 5.3 การตีความผลของ 1 ครั้ง (Dispatcher ใช้ตัดสิน G5 · ข้อแรกที่เข้าคือผล)

| เงื่อนไข | สำเร็จ | `error` | `raw` ที่เก็บ |
|---|---|---|---|
| เชื่อมต่อไม่ได้ | ✗ | `connect: <ข้อความ>` (`http_status = 0`) | ว่าง |
| เกิน 60 วินาทีก่อน `[DONE]` | ✗ | `timeout` | ว่าง |
| HTTP ≠ 200 | ✗ | `http_<code>` | ว่าง |
| 200 แต่สตรีมจบก่อน `[DONE]` | ✗ | `stream_broken: <n> tokens` | ว่าง |
| 200 + `[DONE]` แต่ `completion_tokens` ≥ 512 หรือ `finish_reason = "length"` | ✗ | `truncated` | เต็ม |
| 200 + `[DONE]` แต่ `parseModelText` = `null` | ✗ | `bad_json` | เต็ม |
| 200 + `[DONE]` + `answer` ไม่เป็น `null` | ✓ | `null` | เต็ม |

`raw` ว่าง = `{"text": "", "logprobs": [], "completion_tokens": 0}` · `raw` เต็ม = `{"text", "logprobs": selectTotalLogprobs(text, tokens), "completion_tokens"}` · กรณี JSON เสีย/ถูกตัดนับเป็นครั้งที่ไม่สำเร็จของ G5 (CONTRACT D13) เพราะโจทย์ระบุว่า "รายการเป็น `ERROR` ตาม G5"

### 5.4 ฝั่ง NGINX

```nginx
log_format hw '$request_id|$msec|$upstream_addr|$upstream_response_time|$request_time|$status|$request_method|$uri|hw-12b-xxxxxx';
map $http_authorization $hw_auth_ok { default 0; "Bearer <AI_API_KEY>" 1; }   # โหมด GPU: include ไฟล์ที่ไม่ commit
upstream hw_ai {
    least_conn;
    server 127.0.0.1:8001 max_fails=1 fail_timeout=30s;   # กลุ่ม GPU 0
    server 127.0.0.1:8002 max_fails=1 fail_timeout=30s;   # กลุ่ม GPU 1 (c1 · c2 เหลือเฉพาะ 8001)
}
server {
    listen 8080;
    client_max_body_size 32m;
    access_log /var/log/hw/nginx_access.log hw;    # GPU: /root/hw/results/serving/nginx_access.log
    error_log  /var/log/hw/nginx_error.log warn;
    add_header X-Request-Id $request_id always;
    add_header X-Upstream   $upstream_addr always;
    location / {
        if ($hw_auth_ok = 0) { return 401 '{"error":{"message":"unauthorized","type":"auth","code":401}}'; }
        proxy_pass http://hw_ai;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header X-Request-Id $request_id;
        proxy_buffering off;                                  # สตรีม · TTFT จริง
        proxy_next_upstream error timeout non_idempotent;     # Passive Failover
        proxy_connect_timeout 2s;
        proxy_read_timeout 65s;
    }
}
```

- Failover: upstream ที่ต่อไม่ได้ → NGINX ส่งคำขอเดิมไปอีกตัวทันที (`proxy_next_upstream`) และพักตัวที่ล้ม `fail_timeout` · สตรีมที่ขาดกลางทางลองซ้ำที่ NGINX ไม่ได้ → Dispatcher ได้ `stream_broken` → G5 ลองซ้ำ
- ค่า `max_fails` · `fail_timeout` ที่ใช้จริงรายงานใน `results/serving/SERVING.md` · ไฟล์ conf ที่ commit ไม่มี key จริง

### 5.5 สิ่งที่ผู้เรียกบันทึก

| ผู้เรียก | ที่บันทึก | ช่อง |
|---|---|---|
| Dispatcher | `attempts` 1 แถวต่อครั้ง + `items` (ครั้งล่าสุด) | `t_send` `t_first` `t_recv` `http_status` `request_id` `x_upstream` `completion_tokens` `stream_broken` `ok` `error` · `items.raw` `answer` `upstream` `request_id` |
| `evaluate.py` | `predictions.jsonl` · `baseline_predictions.jsonl` · `val_predictions.jsonl` | `tag` `id` `model` `request_id` `x_upstream` `t_send` `t_recv` `status` `raw` `answer` `error` (+ `truth` เฉพาะ val) |
| `loadgen.py` | `loadgen_raw.jsonl` | `tag` `config` `n` `run` `user` `item_id` `level_start` `t_start` `t_first` `t_end` `request_id` `x_upstream` `status` `error` `completion_tokens` `stream_broken` |

## 6. การออกแบบ Outbox และ Dispatcher (G3 · G4 · G5 · G6)

ค่าคงที่ (`LIMITS` ใน `rules.mjs` และ `rules.py`): `BATCH_MAX=30` · `FILE_MAX_BYTES=5242880` · `URGENT_MAX=5` · `URGENT_STREAK_MAX=4` · `MAX_ATTEMPTS=3` · `ATTEMPT_TIMEOUT_MS=60000` · `PENDING_CAP=200` · `RETRY_AFTER_MIN_S=60` · โค้ดฝั่งเซิร์ฟเวอร์เรียกกติกาผ่าน `lib/active-rules.mjs` เท่านั้น (`BUG_MODE=1` สลับชุดที่จุดเดียว)

### 6.1 Outbox และการรับชุด

1. `server.mjs` อ่าน multipart (`busboy`) ทั้งชุดเข้าหน่วยความจำ (≤ 30 × 5 MB) ก่อนตัดสิน
2. ตรวจตามลำดับ G12 (`g12Can(role, "submit")`) → G1 (`g1BatchSize(n)`) → G3 (`g3Urgent(n, urgent)`) → G2 (`g2Item(name, bytes)` ทุกไฟล์) → G6 · ปฏิเสธที่ข้อแรกที่ผิด
3. G6 และการบันทึกอยู่ใน transaction เดียวกัน (§6.5) → `COMMIT` แล้วจึงตอบ 201 · ไม่มีรายการใดถูกบันทึกถ้าถูกปฏิเสธ (ห้ามรับแล้วหาย / ห้ามตัดใบที่ 31 ทิ้งเงียบ ๆ)

### 6.2 G3 · งานด่วน

- `urgent` มาจาก checkbox `submit-urgent` (`true` `1` `on` = ด่วน) · ทั้งชุดเป็นด่วนหรือปกติทั้งชุด · ทุกแถวเก็บ `items.urgent` → `data-urgent`
- `g3Urgent(n, urgent)`: `urgent && n > 5` → `{ok: false, code: "G3_URGENT_LIMIT"}` (HTTP 400) · ไม่เช่นนั้น ok
- ค่าขอบ: ด่วน 5 → 201 · ด่วน 6 → 400 ทั้งชุด · ปกติ 6 → 201
- ชุดด่วนข้าม G6 ทั้งการนับและการปฏิเสธ (§6.5)

### 6.3 G4 · ลำดับการหยิบ 4 : 1

สถานะของตัวเลือกอยู่ในแถวเดียว `dispatcher_state` (`urgent_streak` · `last_seq` · `paused`) และหยิบใน transaction ที่ล็อกแถวนี้ จึงเรียงกันแม้มี 4 worker

```sql
BEGIN;
SELECT paused, urgent_streak, last_seq FROM dispatcher_state WHERE id = 1 FOR UPDATE;   -- paused → ROLLBACK
SELECT EXISTS (SELECT 1 FROM items WHERE status = 'QUEUED' AND urgent)     AS urgent_waiting,
       EXISTS (SELECT 1 FROM items WHERE status = 'QUEUED' AND NOT urgent) AS normal_waiting;
-- g4Next(urgent_waiting, normal_waiting, urgent_streak) → {pick, urgent_streak}
SELECT id FROM items WHERE status = 'QUEUED' AND urgent = $pick
 ORDER BY received_at, id LIMIT 1 FOR UPDATE SKIP LOCKED;
UPDATE items SET status = 'PROCESSING', seq = COALESCE(seq, $last_seq + 1),
                 picked_at = COALESCE(picked_at, now()) WHERE id = $id;
UPDATE dispatcher_state SET urgent_streak = $new_streak, last_seq = $new_last_seq WHERE id = 1;
COMMIT;
```

`g4Next(urgent_waiting, normal_waiting, streak)`:

| มีด่วนรอ | มีปกติรอ | streak | เลือก | streak ใหม่ |
|---|---|---|---|---|
| ✓ | ✗ | ใดก็ได้ | ด่วน | streak + 1 (ไม่มีปกติรอ → ด่วนติดกันกี่รายการก็ได้) |
| ✓ | ✓ | < 4 (เช่น 3) | ด่วน | streak + 1 |
| ✓ | ✓ | ≥ 4 | **ปกติ** | 0 |
| ✗ | ✓ | ใดก็ได้ | ปกติ | 0 |
| ✗ | ✗ | — | ไม่หยิบ | เดิม |

- `data-seq` = `items.seq` ได้ครั้งเดียวตอนหยิบครั้งแรก (`COALESCE`) เริ่ม 1 เพิ่มทีละ 1 ทั้งระบบ · `/api/test/reset` ตั้ง `last_seq = 0` · ลองซ้ำ G5 ไม่ได้เลขใหม่
- ในกลุ่มเดียวกันเรียง `received_at, id` (เวลาที่รับ · ชุดเดียวกันเรียงตามลำดับไฟล์)
- ตัวอย่าง V9: หยุด Dispatcher → ปกติ N1–N10 → ด่วน U1–U5 และ U6–U10 → เปิด → ลำดับ `data-seq`: `U1 U2 U3 U4 N1 U5 U6 U7 U8 N2 U9 U10 N3 N4 … N10` (ด่วนทุกรายการถูกหยิบก่อนปกติรายการที่ 3 · ไม่มีด่วนติดกันเกิน 4 ขณะมีปกติรอ)

### 6.4 G5 · ลองซ้ำไม่เกิน 3 ครั้ง

```text
for attempt in 1..3:
    UPDATE items SET attempts = attempts + 1 WHERE id = $id AND status = 'PROCESSING' RETURNING attempts
    result = callUpstream(item, attempt)          -- §5 · X-Attempt = attempt · timeout 60 s นับถึง [DONE]
    INSERT INTO attempts (...)                    -- 1 แถวต่อครั้ง
    next = g5AfterAttempt(attempt, result.ok)     -- SUCCESS | RETRY | ERROR
    if next == SUCCESS: status = decideStatus(answer); break
    if next == ERROR:   status = 'ERROR'; answer = null; error = result.error; break
    sleep(RETRY_BACKOFF_MS)                        -- RETRY: ลองซ้ำใน worker เดิม ไม่คืนเข้าคิว
UPDATE items SET status, original_status = status, raw, answer, request_id, upstream, error, finished_at = now()
 WHERE id = $id AND status = 'PROCESSING'
```

- `g5AfterAttempt(attempt, ok)`: ok → `SUCCESS` · ไม่ ok และ attempt < 3 → `RETRY` · ไม่ ok และ attempt ≥ 3 → `ERROR` · ไม่มีครั้งที่ 4 · `CHECK (attempts BETWEEN 0 AND 3)` ใน DB กันซ้ำอีกชั้น
- "ไม่สำเร็จ" ตามตาราง §5.3 (HTTP ≠ 200 · เกิน 60 วินาที · เชื่อมต่อไม่ได้ · สตรีมขาด · `truncated` · `bad_json`)
- `fail2`: ครั้งที่ 1–2 ได้ 500 ครั้งที่ 3 ได้ 200 → ผลตามปกติ `data-attempts = 3` · `poison`: 500 ทั้ง 3 ครั้ง → `ERROR` `data-attempts = 3` · รายการอื่นในชุดไม่ถูกกระทบ (แต่ละรายการมี worker ของตัวเอง)
- รีสตาร์ต web: `PROCESSING` ที่ `attempts < 3` → `QUEUED` (คง `seq`) · `attempts = 3` → `ERROR` (`error = 'interrupted'`) → ไม่มีรายการค้างหรือหาย
- ผู้ส่งงานส่งรายการ `ERROR` ใหม่ได้เป็นชุดใหม่ (แถวใหม่ `attempts` เริ่ม 0)

### 6.5 G6 · เพดาน 429

```sql
BEGIN;
SELECT pg_advisory_xact_lock(4208);                       -- การรับชุดปกติทำทีละชุด
SELECT count(*) AS p FROM items WHERE NOT urgent AND status IN ('QUEUED', 'PROCESSING');
-- g6Check(p, n, urgent) → {ok, http, retry_after}
-- ok   → INSERT batches + items (QUEUED) + item_files → COMMIT → 201
-- !ok  → ROLLBACK → 429 + Retry-After
```

- `g6Check(P, n, urgent)`: ด่วน → ok (ไม่นับ ไม่ปฏิเสธ · "งานด่วนห้ามโดนบอกให้รอ") · P + n ≤ 200 → ok · ไม่เช่นนั้น `{ok: false, http: 429, retry_after: max(60, ⌈(P + n − 200) ÷ 8⌉ × 60)}`
- คำตอบ 429: header `Retry-After: <วินาที>` + body `{"error": "G6_CAPACITY", "message": "คิวงานปกติเต็ม กรุณาส่งใหม่ในอีก <retry_after> วินาที", "retry_after": <วินาที>}` → หน้า `/submit` แสดงใน `submit-error`
- ค่าขอบ: P + n = 199 → 201 · 200 → 201 · 201 → 429 `Retry-After: 60` · (P = 200, n = 9 → 429 `Retry-After: 120`)
- P ใช้ SQL เดียวกับ `telemetry-pending` (FR-14) · advisory lock กันสองชุดผ่านพร้อมกันจนเกิน 200
- ทดสอบ: `POST /api/test/dispatcher {"paused": true}` → ส่งชุดปกติจน P = 200 → ชุดถัดไป 429 → ชุดด่วนยัง 201 → `{"paused": false}`

### 6.6 การทำงานพร้อมกัน

- `DISPATCH_CONCURRENCY = 4` worker ใน process เดียว · แต่ละ worker หยิบ 1 รายการ (§6.3) แล้วเรียก NGINX · 2 upstream × 4 worker ทำให้ชุด 30 รายการ (`MOCK_DELAY_MS = 200`) เสร็จภายในไม่กี่วินาที (< 60 วินาทีของข้อกำหนด)
- เขียนผลด้วย `WHERE id = $id AND status = 'PROCESSING'` กันผลของคำขอที่ค้างก่อน reset ทับรายการใหม่ · `/api/test/reset` ใช้ `TRUNCATE` (ไม่ `RESTART IDENTITY`)
- `paused = true` หยุดเฉพาะการหยิบใหม่ · รายการที่ `PROCESSING` อยู่ทำต่อจนจบ

## 7. การแปลงคำตอบของโมเดลเป็น `answer` และสถานะ

### 7.1 `parseModelText(text, total_logprobs, completion_tokens)` → `answer | null`

1. ถูกตัด (`completion_tokens` ≥ 512) → `null`
2. ตัดช่องว่างหัวท้าย · ถ้าครอบด้วย `` ```json … ``` `` ใช้ข้างใน · `JSON.parse` แบบเข้ม (ไม่รับ `NaN` `Infinity` · ไม่ใช่ object → `null` · มีข้อความนำหน้า → `null`)
3. `items` = `o.items` ถ้าเป็น array ไม่เช่นนั้น `[]` · `n_items` = จำนวนสมาชิก · `sum_items` = Σ `moneyToInt(price)` (แปลงไม่ได้ = 0)
4. `total` = `moneyToInt(o.total)` (ไม่มี key / `null` / ไม่เหลือเลข → `null`)
5. `conf_pct` = ⌊exp(Σ logprob ของ token ที่ทับช่วงไบต์ของค่า `total`) × 100⌋ บีบเป็น 0–100 (`[]` → 100) · **โมเดลไม่ได้พิมพ์ความมั่นใจเอง**

`moneyToInt`: ตัดทุกตัวที่ไม่ใช่ `0`–`9` แล้วอ่านเป็นจำนวนเต็ม · `"60.000"` → 60000 · `"Rp 1,346,000"` → 1346000 · `"-5,000"` → 5000 · ไม่เหลือเลข → `null` · ตัวเลข JSON ใช้ข้อความแบบ Python `str()` (D17)

### 7.2 `decideStatus(answer)` = `g7Pick([r1, r2, r3, r4])`

| ฟังก์ชัน | เงื่อนไข (จำนวนเต็มล้วน) | คืน |
|---|---|---|
| `r1` | T ≠ null และ T ≥ 500000 | `WARN` |
| `r2` | T ≠ null และ \|S − T\| × 100 > T | `WARN` |
| `r3` | I = 0 | `ALERT` |
| `r4` | T = null หรือ T ≤ 0 | `INVALID` |
| `g7Pick` | ตัวที่สำคัญที่สุด `INVALID` > `ALERT` > `WARN` > `OK` · ทุกตัว null → `OK` | สถานะ |
| `decideStatus(null)` | answer เป็น null | `ERROR` |

R2 เทียบ `|S − T| × 100 > T` (ไม่หาร) ทำให้ "ต่าง 1% พอดี" (1,000 จาก 100,000) ไม่เตือนอย่างแน่นอนโดยไม่มีปัญหาทศนิยม · ตัวอย่าง `i0_s0_t600000`: r1 `WARN` · r2 `WARN` · r3 `ALERT` · r4 null → `ALERT`

## 8. สิทธิ์ · การแก้ผล · รายงาน · หน้าสถานะระบบ

### 8.1 ตารางสิทธิ์ (G12 · `g12Can(role, action)`)

| action / หน้า | `staff` | `reviewer` | `admin` |
|---|---|---|---|
| `submit` · `/submit` · `POST /api/batches` | ✓ | ✗ (403) | ✗ (403) |
| `view_results` · `/results` · `GET /api/items` | ✓ เฉพาะ `unit` ตัวเอง | ✓ | ✗ (403) |
| `view_all_units` | ✗ | ✓ | ✗ |
| `override` · `POST /api/items/:id/override` · ปุ่ม `override-open` | ✗ (ไม่มีใน DOM · API 403) | ✓ | ✗ (403) |
| `view_report` · `/report` · `/api/report` · `/api/report.csv` | ✗ (403) | ✓ | ✗ (403) |
| `view_telemetry` · `/telemetry` · `/api/telemetry` | ✗ (403) | ✗ (403) | ✓ |

ไม่ได้ล็อกอิน → หน้า 302 `/login` · API 401 `UNAUTHENTICATED` · `staff` ขอ `GET /api/items/:id` ของอีกหน่วย → ไม่ได้ข้อมูล (403 หรือ 404 ตาม CONTRACT §3.1)

### 8.2 G8 · การแก้ผล

`POST /api/items/:id/override {"status", "reason"}` → `BEGIN; SELECT … FOR UPDATE` → ต้องเป็นสถานะสุดท้าย (`NOT_FINAL`) → `status` ∈ `OK WARN ALERT INVALID` (`BAD_STATUS`) → `g8Reason(reason, role)` (role ≠ reviewer → 403 · code point หลัง trim < 10 → `G8_REASON_SHORT`) → `INSERT overrides(old_status = status, new_status, reason, by_user_id, at = now())` → `UPDATE items SET status = new` (`original_status` ไม่เปลี่ยน) → `COMMIT` · กล่องโต้ตอบแสดงสถานะเดิม `answer` เดิม และ `raw.text` ("เดิมระบบอ่านออกมาว่าอะไร")

### 8.3 G9 · G10 · G11 · รายงานรายวัน

- รายการของวัน D = `received_at` ที่ `bangkokDate(received_at) = D` (UTC+7) · นับจาก `status` หลังแก้ผล · `total` = OK + WARN + ALERT + INVALID + ERROR (เฉพาะสถานะสุดท้าย)
- `g9OkRate(ok, warn, alert)`: D = ok + warn + alert · D = 0 → `NA` · `x10 = ⌊(ok × 2000 + D) ÷ (2D)⌋` · ข้อความ `⌊x10/10⌋.(x10 mod 10)` · `g10Alert(x10)` = `red` เมื่อ x10 < 800
- 2 แถวเสมอ (`U1` แล้ว `U2`) แม้ไม่มีรายการ (`data-ok-rate="NA"` · `data-alert="none"`)
- CSV: `GET /api/report.csv?date=D` · `text/csv; charset=utf-8` · `Content-Disposition: attachment; filename="report-D.csv"` · บรรทัดแรก `date,unit,total,ok,warn,alert,invalid,error,ok_rate` · ตามด้วย `U1` และ `U2` · ค่าเดียวกับ `report-row`

### 8.4 หน้าสถานะระบบ

- `telemetry-pending` = P (SQL เดียวกับ G6) เป็นตัวเลขล้วน
- `upstream-row`: แถวของ `AI_UPSTREAMS` (`127.0.0.1:8001`, `127.0.0.1:8002`) + ที่อยู่อื่นที่เคยเห็น · `data-count` = จำนวนครั้งที่ upstream นั้นเป็นตัวสุดท้ายใน `X-Upstream` และได้ 200 + `[DONE]` ตั้งแต่ reset · `data-state` = `down` เมื่อครั้งล่าสุดที่ส่งไป upstream นั้นล้มเหลว (รวมตัวที่ไม่ใช่ตัวสุดท้ายใน `X-Upstream`) หรือไม่มีคำตอบสำเร็จใน 30 วินาทีล่าสุดขณะที่ upstream อื่นมี · ไม่เช่นนั้น `up`
- ไม่แสดงชื่อไฟล์หรือยอดเงินของใบเสร็จ (US-21)

## 9. ข้อกำหนดของเว็บเพื่อการตรวจ

ชุดทดสอบ Playwright ของผู้สอน (ค่าทดสอบไม่เปิดเผย) รันใน GitHub Actions ของ repository ตรวจ กับเว็บโหมดจำลอง · เว็บของเราทำตามข้อกำหนดนี้ทุกข้อ (คัดลอกจาก WEB-SPEC พร้อมค่าของข้อนี้)

### 9.1 · การเปิดระบบ

```bash
cd hw/app
cp .env.example .env
docker compose up -d --build
```

- หลังคำสั่งที่ 3 จบ `GET http://127.0.0.1:3430/api/health` ต้องตอบ 200 พร้อม `{"status":"ok"}` ภายใน **600 วินาที** โดยไม่ต้องแก้ไฟล์ใด (ระหว่างเริ่มตอบ 503 `{"status":"starting"}`)
- ค่าใน `.env.example` เป็นโหมดจำลอง: `AI_MODE=mock` · `ENABLE_TEST_API=1` · `TEST_KEY=hw-test-key` · `BUG_MODE=0` · `MOCK_DELAY_MS=200` · `STUDENT_TAG=hw-12b-xxxxxx` (วัน T0 แก้เป็น `hw-12b-<nonce6>`)
- service ใน `docker-compose.yml` ต้องใช้ชื่อ: `web` · `db` · `nginx` · `mock-ai-0` · `mock-ai-1` · เปิดออก host เฉพาะ `3430`
- NGINX ของโหมดจำลองใช้ `least_conn` + Failover และรูปแบบล็อก NGINX (§5.4: `$request_id|$msec|$upstream_addr|$upstream_response_time|$request_time|$status|$request_method|$uri|<STUDENT_TAG>`) เขียนล็อกที่ `hw/app/logs/nginx_access.log` (mount `./logs:/var/log/hw` ออกมานอก container)
- ชุดขนาด 30 รายการต้องได้สถานะสุดท้ายครบภายใน 60 วินาที

### 9.2 · บัญชีทดสอบ

รหัสผ่านของทุกบัญชีคือ `Hw-test-pass` (ใช้ได้เฉพาะโหมดจำลอง · seed ตอนเริ่ม web จาก `SEED_PASSWORD`)

| ชื่อผู้ใช้ | บทบาท | หน่วยงาน | ในเรื่องนี้ | หน้าแรก |
|---|---|---|---|---|
| `staff1` | ผู้ส่งงาน | `U1` | เลขานุการแผนกขาย | `/submit` |
| `staff2` | ผู้ส่งงาน | `U2` | เลขานุการแผนกที่ปรึกษา | `/submit` |
| `reviewer1` | ผู้ตรวจทาน | ทุกหน่วยงาน | หัวหน้าฝ่ายบุคคล | `/results` |
| `admin1` | ผู้ดูแลระบบ | — | เจ้าหน้าที่ไอที | `/telemetry` |

### 9.3 · ตัวประมวลผลจำลองและ API สำหรับทดสอบ

- `mock-ai-0` และ `mock-ai-1` ใช้ API contract เดียวกับฝั่ง GPU (§5) · ผลของโมเดลมาจาก **ชื่อไฟล์** ตามหัวข้อ "รูปแบบจำลอง" ในไฟล์โจทย์: `i<I>_s<S>_t<T>` เช่น `i2_s21000_t21000.jpg` · `t0` = `total` เป็น `null` · `conf_pct` = 90 · ชื่อไฟล์แบบอื่น = `i2_s21000_t21000` · ใช้เวลา `MOCK_DELAY_MS` มิลลิวินาทีต่อรายการ
- ชื่อไฟล์มีข้อความต่อท้ายรูปแบบได้ เช่น `_a` ก่อนนามสกุลไฟล์ (`i2_s21000_t21000_a.jpg`)
- รายการที่ชื่อไฟล์มีคำว่า `poison` → mock ตอบ HTTP 500 ทุกครั้ง · มีคำว่า `fail2` → mock ตอบ HTTP 500 ใน 2 ครั้งแรกของรายการนั้น แล้วตอบปกติในครั้งที่ 3 (ใช้ทดสอบ G5 · นับครั้งจาก header `X-Attempt`)
- ข้อความที่ mock ตอบ: `{"items": [{"name": "MOCK ITEM 1", "qty": "1", "price": "10.500"}, …], "total": "21.000"}` (ราคา `⌊S/I⌋` ยกเว้นรายการสุดท้ายรับเศษ · ตัวเลขคั่นหลักพันด้วย `.`) → web แปลงด้วยโค้ดเดียวกับโหมด GPU
- API ทดสอบ (เปิดเมื่อ `ENABLE_TEST_API=1` · ต้องมี header `X-Test-Key: hw-test-key` · ไม่เปิด → 404 · key ผิด → 403)

| API | ผล |
|---|---|
| `POST /api/test/reset` | ล้างรายการ ผล และรายงานทั้งหมด คงบัญชีผู้ใช้ · ตั้ง Dispatcher เป็นทำงาน · ตั้งเลข `data-seq` กลับเป็น 0 (`last_seq = 0` · `urgent_streak = 0`) · ล้างตัวนับ `data-count` |
| `POST /api/test/dispatcher` body `{"paused": true}` หรือ `{"paused": false}` | หยุดหรือเปิด Dispatcher (ใช้ทดสอบ G4 และ G6: หยุด → ส่งชุด → เปิด) |

### 9.4 · หน้าเว็บและ data-testid

| หน้า | เส้นทาง | `data-testid` ที่ต้องมี |
|---|---|---|
| เข้าสู่ระบบ | `/login` | `login-username` · `login-password` · `login-submit` · `login-error` |
| ส่งงาน | `/submit` | `submit-files` (`<input type="file" multiple accept=".jpg,.jpeg,.png">`) · `submit-urgent` (checkbox) · `submit-send` · `submit-error` · (โจทย์นี้เป็นภาพ จึงไม่มี `submit-text`) |
| ผล | `/results` | `result-row` (1 แถวต่อ 1 รายการ) · ในแถวมีปุ่ม `override-open` (มีใน DOM เฉพาะ `reviewer`) |
| แก้ผล | กล่องโต้ตอบ | `override-status` (select: `OK` `WARN` `ALERT` `INVALID`) · `override-reason` · `override-submit` · `override-error` |
| รายงานรายวัน | `/report` | `report-date` (input type=date) · `report-row` (1 แถวต่อ 1 หน่วยงาน: `U1` · `U2`) · `report-export-csv` |
| สถานะระบบ | `/telemetry` | `telemetry-pending` (จำนวนรายการปกติที่ `QUEUED` + `PROCESSING`) · `upstream-row` (1 แถวต่อ 1 upstream) |
| ทุกหน้า | — | `build-stamp` ท้ายหน้า แสดง `STUDENT_TAG` · `AI_MODE` · รหัส commit แบบสั้น · เวลา UTC ของเซิร์ฟเวอร์ (โหมด GPU แสดง instance id ของ Vast.ai ด้วย) เช่น `hw-12b-xxxxxx · mock · 1a2b3c4 · 2026-12-21T10:00:00Z` |

| องค์ประกอบ | แอตทริบิวต์ที่ต้องมี |
|---|---|
| `result-row` | `data-item` (ชื่อไฟล์เดิม) · `data-unit` · `data-urgent` (`true`/`false`) · `data-status` · `data-original-status` · `data-seq` (เลขลำดับที่ Dispatcher หยิบครั้งแรก เริ่มที่ 1 เพิ่มทีละ 1 ทั้งระบบ · ว่างเมื่อยังไม่ถูกหยิบ) · `data-attempts` (0–3) · `data-upstream` · `data-request-id` |
| `report-row` | `data-unit` · `data-ok-rate` (เช่น `90.0` หรือ `NA`) · `data-alert` (`red`/`none`) · `data-total` · `data-n-ok` · `data-n-warn` · `data-n-alert` · `data-n-invalid` · `data-n-error` |
| `upstream-row` | `data-upstream` (ค่าเดียวกับ `X-Upstream`) · `data-state` (`up` หรือ `down`: `down` เมื่อคำขอล่าสุดที่ส่งไป upstream นี้ล้มเหลว หรือไม่มีคำตอบจาก upstream นี้ใน 30 วินาทีล่าสุดขณะที่ upstream อื่นมี) · `data-count` (จำนวนคำตอบที่ได้จาก upstream นี้ตั้งแต่ reset) |

- หน้า `/results` แสดงทุกรายการที่ผู้ใช้มีสิทธิ์เห็นในหน้าเดียว **ไม่แบ่งหน้า** (อย่างน้อย 300 แถว) รายการใหม่อยู่บน
- หน้า `/report` เปิดมาเป็นวันนี้ตามเวลา Asia/Bangkok · `total` คือจำนวนรายการที่ได้สถานะสุดท้ายแล้ว (`OK` + `WARN` + `ALERT` + `INVALID` + `ERROR`)
- คำขอที่ถูกปฏิเสธต้องแสดงข้อความใน `submit-error` หรือ `override-error` และ **ไม่บันทึกรายการใดในชุดนั้น** · การปฏิเสธตาม G6 ต้องตอบ HTTP 429 พร้อม `Retry-After` ที่ API ส่งชุด
- ผู้ใช้ที่ไม่มีสิทธิ์เข้าหน้าใด ต้องถูกพากลับ `/login` (ยังไม่ล็อกอิน) หรือได้รหัส 403 (ล็อกอินแล้วแต่บทบาทไม่มีสิทธิ์)
- แอตทริบิวต์ที่ทีมเพิ่มเอง (ไม่บังคับ · CONTRACT §5.2–5.3): `data-id` · `data-total` · `data-n-items` · `data-sum-items` · `data-conf-pct` ใน `result-row` · `data-date` ใน `report-row` · `submit-ok` · `override-original` · `forbidden-message`

### 9.5 · สิ่งที่ชุดทดสอบของผู้สอนตรวจ (หมวด V · 22 คะแนน · K14)

| รหัส | ทดสอบอะไร | กติกา | คะแนน | ข้อมูลของข้อนี้ (TEST-DATA) |
|---|---|---|---|---|
| V1 | เปิดระบบได้ · `/api/health` · ล็อกอินครบ 4 บัญชี · รหัสผิดเข้าไม่ได้ · รายการปกติได้ `OK` | — | 1 | `i2_s21000_t21000.jpg` → `OK` |
| V2 · V3 · V4 · V5 | กติกาเฉพาะของโจทย์ที่ค่าขอบ 3 จุดตามตารางในไฟล์โจทย์ | R1 · R2 · R3 · R4 | ข้อละ 2 | TEST-DATA §1 |
| V6 | รายการที่เข้าหลายเงื่อนไขได้สถานะตามลำดับ | G7 | 1 | `i0_s0_t600000` → `ALERT` · `i0_s0_t0` → `INVALID` |
| V7 | ขนาดชุด 30 และ 31 · ขนาดรายการพอดีขีดจำกัดและเกิน | G1 · G2 | 1 | 5,242,880 / 5,242,881 ไบต์ |
| V8 | ชุดด่วน 5 รายการรับ · 6 รายการปฏิเสธ · `data-urgent` ถูก | G3 | 1 | §6.2 |
| V9 | หยุด Dispatcher → ส่งปกติ 10 และด่วน 5 + 5 → เปิด → ตรวจ `data-seq` ว่าไม่มีด่วนติดกันเกิน 4 ขณะมีปกติรอ และด่วนทุกรายการถูกหยิบก่อนปกติรายการที่ 3 | G4 | 1 | §6.3 |
| V10 | `fail2` ได้ผลปกติ `data-attempts` = 3 · `poison` ได้ `ERROR` `data-attempts` = 3 · รายการอื่นในชุดได้ผลครบ | G5 | 1 | §6.4 |
| V11 | หยุด Dispatcher → ค้าง 200 รับ · รายการที่ 201 ได้ 429 + `Retry-After: 60` · ชุดด่วนยังรับ | G6 | 1 | §6.5 |
| V12 | การแก้ผล: สิทธิ์ · เหตุผล 9 · 10 · 11 ตัวอักษร · สถานะเดิมยังอยู่ | G8 | 1 | §8.2 |
| V13 | อัตราปกติและสีแดงที่ค่าขอบ 3 จุด (79.9 · 80.0 · 80.1) · ไม่นับ `INVALID` · เปลี่ยนตามการแก้ผล (1) · ไฟล์ CSV คอลัมน์ถูกและตัวเลขตรงกับ `report-row` (1) | G9 · G10 · G11 | 2 | §8.3 |
| V14 | `staff2` ไม่เห็นรายการของ `U1` · `admin1` ส่งงานและแก้ผลไม่ได้ · `staff1` เปิด `/telemetry` ไม่ได้ | G12 | 1 | §8.1 |
| V15 | ส่ง 30 รายการ → `upstream-row` 2 แถว `data-count` > 0 ทั้งคู่ และ `nginx_access.log` มี upstream 2 ที่อยู่ | — | 1 | `least_conn` + 4 worker |
| V16 | `docker compose stop mock-ai-1` → รอ 10 วินาที → ส่ง 20 รายการ → ได้สถานะสุดท้ายที่ไม่ใช่ `ERROR` ครบ 20 | — | 1 | `proxy_next_upstream` + G5 |
| V17 | เปิดเว็บด้วย `BUG_MODE=1` แล้วชุดทดสอบของผู้สอนไม่ผ่านอย่างน้อย 3 กติกา (ในกลุ่ม R1–R4 และ G3–G6) | — | 1 | `BUGS-SECRET.md` (B14 ห้ามเปิดก่อน BUG-HUNT) |

V2–V5: ถูกครบ 3 จุดได้ 2 · ผิด 1 จุดได้ 1 · ผิดตั้งแต่ 2 จุดได้ 0 · V13: ได้ส่วนละ 1 ตามวงเล็บในแถว · ข้ออื่นได้คะแนนเมื่อผ่านทุกเงื่อนไขในแถว

## 10. โหมด GPU บนเครื่องที่เช่า

| เรื่อง | การออกแบบ | ค่า |
|---|---|---|
| เครื่อง | Vast.ai 1 โหนด × 2 GPU รุ่นเดียวกัน VRAM ≥ 24 GB · ป้าย `hw-12b-<nonce6>` · เช่าต่อเนื่องครั้งเดียวตั้งแต่ระยะ M ถึงจบระยะ C แล้วลบ | NFR-11 |
| เทรน (B08) | LoRA บน `Qwen/Qwen3-VL-2B-Instruct` · split `train` 800 · เลือก checkpoint ด้วย `validation` 100 (`val_metric` = `total_exact_pct`) · loss เฉพาะ token คำตอบ JSON รวม `<\|im_end\|>` · seed จาก nonce ผ่าน env · ช่วง `train` ≤ 60 นาที · ห้ามใช้ split `test` | NFR-12 |
| เป้าคำตอบของการเทรน | `{"items": [{"name", "qty", "price"}], "total"}` 1 รายการต่อสมาชิกของ `gt_parse.menu` · ยอดเงินเป็นข้อความตามใบ · ไม่มียอดรวม → `"total": null` | PROBLEM §4 |
| serving (B10) | vLLM 1 replica ต่อ GPU: `--served-model-name baseline` + `--enable-lora --lora-modules trained=<ADAPTER_DIR>` · `--max-num-seqs` 1 (`c1`) / 256 (`c2` `c3`) · `--gpu-memory-utilization 0.90` · `--generation-config vllm` · `127.0.0.1:8001` (GPU 0) · `127.0.0.1:8002` (GPU 1) | CONTRACT §1.2 |
| วัดคุณภาพ (B09) | ชุดวัดผลลับ 100 ใบตาม `ORDER` ผ่าน NGINX แบบที่ 3 · `baseline` ก่อน `trained` · พร้อมกัน 4 · 1 คำขอต่อรายการ | NFR-04 · NFR-05 |
| วัด serving (B11) | `c1` · `c2` · `c3` · ขั้นผู้ใช้ 1, 2, 4, 8, 16, 32, 64, 128, 256, 512 · warm-up 10 s + วัด 60 s · หยุดเมื่อไม่ผ่าน SLO 2 ขั้นติดกัน · SLO: p95 `ttft_ms` ≤ 2000 · p5 `speed_tps` ≥ 15.0 · error < 1% · Failover 90 s หยุด GPU 1 ที่วินาทีที่ 30 · `n_users = max(1, ⌊c3.capacity × 0.5⌋)` | NFR-01 – 03 · NFR-06 |
| เว็บโหมด GPU | `AI_MODE=gpu` · `AI_BASE_URL=http://host.docker.internal:18080` ผ่าน `ssh -N -L 18080:127.0.0.1:8080 …` · key จริงอยู่ใน `.env` ที่ไม่ commit | US-28 |

## 11. สรุปการตัดสินใจออกแบบ

| เรื่อง | ตัดสินใจ | เหตุผล | อ้าง |
|---|---|---|---|
| คิวงาน | Outbox ในตาราง `items` + `FOR UPDATE SKIP LOCKED` ไม่มีโบรกเกอร์ | โจทย์กำหนด · รับแล้วไม่หายเพราะ commit ก่อนตอบ 201 | D11 |
| Dispatcher | in-process ใน web · 4 worker · ล็อกแถว `dispatcher_state` ตอนหยิบ | ลำดับ G4 และ `data-seq` แน่นอนแม้ทำงานพร้อมกัน | D7 · D16 |
| API upstream | OpenAI-compatible สตรีมเดียวทั้งระบบ (mock · vLLM · eval · loadgen) | วัด TTFT/speed ได้จริง · mock ทดสอบเส้นทางเดียวกับ GPU | D1 |
| Baseline/trained | vLLM process เดียวต่อ GPU เสิร์ฟ 2 ชื่อ | Baseline ผ่าน NGINX เหมือนกัน ไม่ต้องรีสตาร์ต | D2 |
| JSON เสีย/ถูกตัด | นับเป็นครั้งที่ไม่สำเร็จของ G5 | โจทย์: "รายการเป็น `ERROR` ตาม G5" | D13 |
| ชนิดไฟล์ | ตัดสินจากนามสกุล | ชุดทดสอบอาจใช้ไบต์สังเคราะห์ขนาดพอดี 5 MB | D5 |
| ลำดับตรวจชุด | G12 → G1 → G3 → G2 → G6 | ข้อความ error คาดเดาได้ · G6 อยู่ใน transaction เดียวกับการบันทึก | D6 |
| BUG_MODE | `active-rules.mjs` สลับ 3 ฟังก์ชันจาก `bug-rules.mjs` ที่จุดเดียว | V17 · ล่าบั๊กแบบไม่รู้ล่วงหน้า (`BUGS-SECRET.md`) | D12 · §8.6 |
| ขนาดภาพ | ส่งไบต์เดิม · คุม `max_pixels` ที่ vLLM | ขนาดภาพชุดเดียวกันทั้ง Baseline · trained · serving | D19 |
