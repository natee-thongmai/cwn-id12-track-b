# Validation comparison

| Model | JSON valid % | Total exact % | Items exact % |
|---|---:|---:|---:|
| baseline | 97.0 | 87.0 | 42.0 |
| trained | 100.0 | 97.0 | 92.0 |

## Hidden evaluation: owner visual review (M4b)

On the rental machine, inspect the trained predictions below against the corresponding original images yourself. Select 3–10 confirmed wrong IDs (fewer than 10 only if fewer are actually wrong), and record each ID and its reason here. Do not send hidden images to any LLM. Candidate IDs alone are not claims of error.

| Confirmed wrong ID | Reason |
|---|---|
| 288da034 | ยอดรวมจริง 60,500 แต่โมเดลตอบ 40,500 |
| 47a205bb | ตกรายการ GORENGAN 6 ชิ้น รวม 6,000 |
| 79f14871 | BUBUR GO 2 ที่รวม 40,000 แต่โมเดลใส่ 20,000 ซึ่งเป็นราคาต่อที่ |
| 7c47c9d5 | ตกรายการ TRUFFLE CREAM 1 ที่ ราคา 77,000 |
| 7dd49cb0 | ยอดจ่ายจริง 36,000 จากเงินสด 50,000 หักเงินทอน 14,000 แต่โมเดลตอบ 38,000 |
| 8d970efb | ตกรายการ ADD CHICKEN BOX ราคา 909 |
| 973edab7 | โมเดลใช้ชื่อหมวดแทนชื่อสินค้า โดยรายการจริงคือ Nasi Cap Cay Porsi Besar, Teh Tawar และ Fu Yung Hai |
| a73e02c3 | โมเดลรวม Chili Pepper Croquette กับ Cheese Croquette เป็นรายการเดียว ทั้งที่บิลแยกเป็นสองรายการ ราคาที่ละ 14,000 |
| aa498e3c | ตกรายการ Extra Jelly Lychee 1 ที่ ราคา 5,000 |
| f540eadd | ตกรายการ Topping Milo Sparkle ราคา 1,250 และอ่านขนาดแพ็ก 14 ชิ้นเป็นจำนวนสั่ง ทั้งที่บิลระบุ 2 แพ็ก |

### IDs available for manual review

- `daa25b31`
- `50a65be9`
- `a93a0481`
- `2048db43`
- `b34b1d66`
- `7225e883`
- `3bbe2fae`
- `7dd49cb0`
- `1ef10a14`
- `7c47c9d5`
- `f003e7c8`
- `b334cc13`
- `cf9ed25e`
- `3b9cc7b4`
- `b8ad358c`
- `8d970efb`
- `6eb0a508`
- `cb8d3e5b`
- `92afb5ea`
- `0fda3745`
- `5b3f687d`
- `2e246826`
- `08b930bf`
- `dbb0c303`
- `3d9e6749`
- `8030e1c4`
- `47a205bb`
- `4aa20d88`
- `aa498e3c`
- `f815c08e`
- `33d70a70`
- `8b22b0fc`
- `8d402c90`
- `de7d9ce6`
- `c47e751e`
- `4e39698a`
- `0fbb5468`
- `26ce98c3`
- `283e5ddd`
- `f1cf79ba`
- `4a4776a2`
- `48d7aa85`
- `f700eb74`
- `9a467da7`
- `2d4c1dbd`
- `b321e5af`
- `a296d0e2`
- `ebc1303f`
- `1b9471e2`
- `79f14871`
- `3a51a151`
- `59bdc67b`
- `1577c06c`
- `e606970a`
- `1a31e410`
- `973edab7`
- `b962c724`
- `a73e02c3`
- `1f625d55`
- `a2a6d736`
- `60307d22`
- `bb865344`
- `5938abae`
- `39a97eb7`
- `2e8d2e65`
- `236c0ee6`
- `02a6422c`
- `abc09d53`
- `5125c881`
- `910a0cf2`
- `5b5e3f11`
- `44173f4f`
- `7d36b0bc`
- `288da034`
- `f21ff5f6`
- `79f9f8c0`
- `2d508c3e`
- `c7260d41`
- `865c7bb1`
- `b0e16161`
- `6dc3067e`
- `1c725c41`
- `e7c66c37`
- `a4e1c1f7`
- `db57f730`
- `66f20e76`
- `63cff81c`
- `c3ccdd3f`
- `3ac669b1`
- `6bd74a1b`
- `05ac78fa`
- `44454bdc`
- `2c3f121b`
- `3234f165`
- `f540eadd`
- `1f702863`
- `d8dbc09f`
- `7c8e573f`
- `1cf0452d`
- `37b7993d`

## Overfitting check (from `train-log.csv` and `val-log.csv`)

`train_loss` is the mean of the logged steps of each epoch; `val_loss` is the value logged at the end of that epoch (`val-log.csv`).

| epoch | train_loss | val_loss | val total_exact_pct |
|---:|---:|---:|---:|
| 1 | 0.0680 | 0.044124 | 97.0 |
| 2 | 0.0311 | 0.047665 | 95.0 |
| 3 | 0.0155 | 0.044795 | 97.0 |

Reading: train_loss drops by about 4x from epoch 1 to epoch 3 (0.0680 -> 0.0155) while val_loss does not improve (0.0441 -> 0.0477 -> 0.0448) and val total_exact_pct stays 95-97: after epoch 1 the model only memorizes the 800 training receipts, a mild overfit. The selected checkpoint is epoch 1 (best val_loss 0.044124, total_exact 97.0).
What to do next: (1) train for 1 epoch (or evaluate every half epoch), which would also cut training time, (2) add more receipts or augmentation, since 100 validation receipts give a coarse 1-point step in total_exact, (3) compare epochs on a larger held-out set before choosing a longer schedule.
