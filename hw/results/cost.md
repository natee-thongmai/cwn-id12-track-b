# Cost Report - ReceiptRush (Track B) (`hw-12b-fcjziz`)

- **Instance ID:** `67281433` (offer 29301934, Spain, ES)
- **Label:** `hw-12b-fcjziz`
- **Hardware:** `2 x NVIDIA GeForce RTX 4090 (24 GB each)` - 48 vCPU, 504 GB RAM - 80 GB disk
- **Image:** `pytorch/pytorch:2.8.0-cuda12.8-cudnn9-runtime`
- **Status:** **DESTROYED** (`vastai show instances` = 0 rows, saved in `evidence/live/instances_empty.txt`)

## Rental period and rates

| item | value |
|---|---|
| created (`start_date`, UTC) | `2026-12-22T07:33:50Z` |
| `vast_instance_end.json` saved, then destroyed (UTC) | `2026-12-22T09:42:20Z` |
| GPU rate (`dph_base`) | `$0.8800 /h` |
| disk rate (`storage_total_cost`) | `$0.0519 /h` |
| total rate (`dph_total`) | **`$0.9319 /h`** |

## Cost (rows of this instance in `evidence/live/vast_billing.csv`)

| item | CSV row | USD |
|---|---|---:|
| GPU charge (hours x rate) | `GPU charge, 2.132 h` | `$1.876` |
| Disk (storage charge) | `storage charge` | `$0.111` |
| Data transfer (upload + download) | `upload charge + download charge` | `$0.140` |
| **Total** | | **`$2.127`** |

Total from the CSV rows of instance `67281433`: **$2.127**. The account-wide CSV also lists other instances (Track A 67256013 and an unrelated earlier one 66902582); they are not counted here. Data-transfer cost is higher than Track A because the base model and dataset were downloaded on the rented machine.