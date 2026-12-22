# DATA-CARD · ReceiptRush (id12 · Track B)

สร้างโดย `hw/app/ai/train/prepare.py` (รันซ้ำได้ไฟล์เดิมทุกไบต์)

## แหล่งข้อมูล

- Dataset: `naver-clova-ix/cord-v2` · revision `7f0115a4b758a71d6473b8d085751692da2fef98` · สัญญาอนุญาต CC BY 4.0
- ใช้เฉพาะ split `train` (ทั้งหมด) และ `validation` (ทั้งหมด) · **split `test` ไม่ถูกดาวน์โหลด เปิด หรือใช้** · ไม่แตะชุดวัดผลลับ
- ภาพเก็บเป็นไบต์เดิมของ dataset (ไม่เข้ารหัสใหม่) · `sha256` ใน `split.json` = sha256 ของไบต์นั้น
- id = `train_000`…`train_799` · `val_000`…`val_099` ตามลำดับแถวใน split ของ HF

| ไฟล์ | sha256 |
|---|---|
| `data/train-00000-of-00004-b4aaeceff1d90ecb.parquet` | `da3994eee1bf9bd3c57f0d53a72c3a6812c8696c5ba26245987949ddf73483cc` |
| `data/train-00001-of-00004-7dbbe248962764c5.parquet` | `cce4def16a0d6a6c75f80be712f7494c56c318a8829b712f5c62650155c9e58e` |
| `data/train-00002-of-00004-688fe1305a55e5cc.parquet` | `591e2db8fe8b1d364b054f46e8c375b7f00e72578914ba46a573b6858162cab2` |
| `data/train-00003-of-00004-2d0cd200555ed7fd.parquet` | `1ffd9de8d6fbcee7630fd4cdfedff05b9b7fabc0fae4fc17557c5fe7cf178748` |
| `data/validation-00000-of-00001-cc3c5779fe22e8ca.parquet` | `0d0f6dac11fdcc549de2746aa9f53136a3bc22a2a1aff2b0b847f7622ad60c15` |

## จำนวนและช่องคำตอบ

| split | ใบ | รายการรวม (`n_items`) | `n_items` ต่ำสุด · มัธยฐาน · สูงสุด | ใบที่ `total` = null | `total` ต่ำสุด · มัธยฐาน · สูงสุด | ใบที่ `sum_items` = `total` |
|---|---|---|---|---|---|---|
| train | 800 | 2,105 | 1 · 2 · 22 | 21 | 3,100 · 49,000 · 97,500,000 | 406 |
| validation | 100 | 221 | 1 · 2 · 11 | 2 | 6,000 · 42,250 · 7,000,000 | 53 |

รวม 900 ใบ (train 800 + validation 100)

## การกระจายจำนวนรายการต่อใบ (`n_items` = จำนวนสมาชิกของ `gt_parse.menu`)

| split | 0 | 1 | 2 | 3 | 4 | 5 | 6–10 | 11–20 | ≥21 |
|---|---|---|---|---|---|---|---|---|---|
| train | 0 | 346 | 173 | 115 | 52 | 35 | 58 | 18 | 3 |
| validation | 0 | 46 | 27 | 11 | 7 | 4 | 4 | 1 | 0 |

## ช่วงยอดรวม (`total` หลังแปลงเป็นจำนวนเต็ม)

| split | null | 0–9999 | 10000–49999 | 50000–99999 | 100000–499999 | ≥500000 |
|---|---|---|---|---|---|---|
| train | 21 | 15 | 379 | 162 | 140 | 83 |
| validation | 2 | 4 | 49 | 23 | 18 | 4 |

(`≥500000` = ใบที่จะเข้า R1 ถ้าอ่านถูก)

## ภาพ

- train: กว้าง 204 · 864 · 3,024 px · สูง 364 · 1,296 · 4,224 px (ต่ำสุด · มัธยฐาน · สูงสุด) · ชนิดไฟล์ {'png': 800}
- validation: กว้าง 418 · 864 · 2,376 px · สูง 648 · 1,296 · 4,224 px (ต่ำสุด · มัธยฐาน · สูงสุด) · ชนิดไฟล์ {'png': 100}
- ภาพซ้ำ (sha256 เดียวกัน): 2 ค่า · ซ้ำข้าม train/validation: 0 ค่า

## เป้าหมายของการเทรน

- ข้อความเป้าหมาย = `json.dumps({"items": [{"name", "qty", "price"}…], "total"}, ensure_ascii=False, separators=(",", ":"))` (JSON แบบไม่มีช่องว่าง ช่องเรียงตาม PROBLEM §4) · 1 รายการต่อ 1 สมาชิกของ `gt_parse.menu` (ไม่แยก `sub`) · ค่าเป็นข้อความตามที่พิมพ์ (`nm` · `cnt` · `price` · `total.total_price`) · ไม่มีค่า → `null`
- ทุกเป้าหมายแปลงกลับด้วย `parse_model_text` ได้ `total` · `n_items` · `sum_items` ตรงกับ `truth_from_cord` (900/900 ใบ)
- ความยาวข้อความเป้าหมายสูงสุด 1,214 ตัวอักษร (จำนวน token จริงตรวจใน `AUDIT.md`)
