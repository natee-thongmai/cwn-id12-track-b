# AUDIT · ReceiptRush (id12 · Track B) · ตรวจกับ processor / tokenizer เท่านั้น (ไม่โหลดน้ำหนักโมเดล)

> backend `offline`: ผลนี้ใช้ตรวจล่วงหน้า **ต้องรัน `python3 audit.py --backend transformers` อีกครั้งบนเครื่องที่เช่า (phase `setup` หลัง `prepare.py`) เพื่อยืนยันกับ processor จริง**

- สคริปต์: `hw/app/ai/train/audit.py --backend offline` · ผลรวม: **PASS**
- processor: pure-Python byte-level BPE + jinja2 from `Qwen/Qwen3-VL-2B-Instruct` @ `89644892e4d85e24eaac8bacfd4f463576704203` (tokenizer.json, chat_template.json, preprocessor_config.json, tokenizer_config.json)
- ข้อมูล: CORD-v2 ground truth + meta.image_size only (prepare.py --source gt-only, no images) · train 800 · validation 100
- prompt: `prompt.md` sha256 `f04afb304de44ea9006be210619ba169a95451d4284d84233c7da3599701a2ee` · `max_tokens` 512 · `IMAGE_SIZE` 1024 · `processor_kwargs` `{"size": {"longest_edge": 1048576, "shortest_edge": 65536}}`

| ข้อ | ผล | รายละเอียด |
|---|---|---|
| 1 chat template | PASS | system → user (`<\|vision_start\|><\|image_pad\|><\|vision_end\|>` ก่อนข้อความ) → `<\|im_start\|>assistant\n` · ไม่มี `<think>` · ตรงกับข้อความที่คาดทุกตัวอักษร |
| 2 loss mask | PASS | 8 ใบ: prompt + ภาพ = -100 · คำตอบ + `<\|im_end\|>` อยู่ใน loss ทุกใบ |
| 3 answer length < 512 | PASS | สูงสุด 493 token (`train_303` · 21 รายการ) · p95 163 · มัธยฐาน 55 · นับรวม `<\|im_end\|>` · ทั้ง 900 ใบ |
| 4 image size | PASS | IMAGE_SIZE 1024 → max_pixels 1,048,576 · processor size {'longest_edge': 1048576, 'shortest_edge': 65536} · vision token ต่อใบ ต่ำสุด 78 · มัธยฐาน 1008 · สูงสุด 1024 · prompt (ไม่รวมภาพ) 268 token · ลำดับยาวสุด ≈ 1,785 ≤ MAX_MODEL_LEN 4096 |
| 5 target ↔ truth | PASS | 900/900 ใบแปลงกลับได้ `total` · `n_items` · `sum_items` ตรงกับ `truth_from_cord` |
| 6 split | PASS | train 800 · validation 100 · id เรียงตาม HF · ไม่มี split `test` |

### ตัวอย่างการ mask (check 2)

| id | token ทั้งหมด | `<\|image_pad\|>` | prompt (mask = -100) | คำตอบใน loss | 3 token ท้าย prompt | 2 token ท้าย |
|---|---|---|---|---|---|---|
| `train_000` | 1,763 | 1,014 | 1,282 | 481 | `'<\|im_start\|>assistant\n'` | `'"}<\|im_end\|>'` |
| `train_001` | 1,434 | 1,014 | 1,282 | 152 | `'<\|im_start\|>assistant\n'` | `'"}<\|im_end\|>'` |
| `train_002` | 1,278 | 880 | 1,148 | 130 | `'<\|im_start\|>assistant\n'` | `'"}<\|im_end\|>'` |
| `train_003` | 1,314 | 972 | 1,240 | 74 | `'<\|im_start\|>assistant\n'` | `'"}<\|im_end\|>'` |
| `val_000` | 1,357 | 1,014 | 1,282 | 75 | `'<\|im_start\|>assistant\n'` | `'"}<\|im_end\|>'` |
| `val_001` | 1,277 | 972 | 1,240 | 37 | `'<\|im_start\|>assistant\n'` | `'"}<\|im_end\|>'` |
| `val_002` | 606 | 299 | 567 | 39 | `'<\|im_start\|>assistant\n'` | `'"}<\|im_end\|>'` |
| `val_003` | 1,312 | 1,008 | 1,276 | 36 | `'<\|im_start\|>assistant\n'` | `'"}<\|im_end\|>'` |

### คำตอบที่ยาวที่สุด 5 ใบ (check 3)

| id | token (รวม `<\|im_end\|>`) | `n_items` |
|---|---|---|
| `train_303` | 493 | 21 |
| `train_000` | 481 | 22 |
| `train_750` | 469 | 22 |
| `train_065` | 433 | 20 |
| `train_427` | 380 | 17 |
