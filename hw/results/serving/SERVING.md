# SERVING.md - ReceiptRush (Track B, config c1/c2/c3)

Measured on instance 67281433 (2x RTX 4090, Spain), vLLM 0.34.0, model Qwen3-VL-2B-Instruct + LoRA `trained`, load generator on the same machine against NGINX :8080. Level = N concurrent users, warm-up 10 s + measure 60 s. SLO: p95 `ttft_ms` <= 2000, p5 `speed_tps` >= 15.0, error rate < 1 %. Raw data: `loadgen_raw.jsonl`, per-level numbers: `summary.json`.

## Capacity (max N that passes the SLO)

| Config | What runs | Capacity (N) | Throughput at capacity | p95 TTFT at capacity | p5 speed at capacity |
|---|---|---:|---:|---:|---:|
| c1 | 1 replica on GPU 0, `--max-num-seqs 1` | **2** | 2.1 req/s | 995 ms | 154.5 tok/s |
| c2 | 1 replica on GPU 0, `--max-num-seqs 256` | **128** | 42.8 req/s | 1215 ms | 22.5 tok/s |
| c3 | 2 replicas (GPU 0 :8001, GPU 1 :8002) behind NGINX `least_conn` | **512** | 84.2 req/s | 1885 ms | 15.7 tok/s |

Ratios: **c2 / c1 = 128 / 2 = 64x** (continuous batching), **c3 / c2 = 512 / 128 = 4.0x** (two GPUs). c3 passed every level up to the largest one we run (512), so 512 is a lower bound of its real capacity, and the 4.0x ratio is a lower bound too. Error rate was 0.0 % at all levels of all three configs.

## Settings actually used

- vLLM: 1 process per GPU, `--max-num-seqs` 1 (c1) / 256 (c2, c3), `--gpu-memory-utilization 0.90`, `--max-model-len 4096`, `--limit-mm-per-prompt image=1`, LoRA enabled (`baseline` + `trained` served by the same replica), `--generation-config vllm`, image `max_pixels` set for 1024 px input.
- NGINX: `least_conn`, `proxy_buffering off`, `max_fails=1 fail_timeout=30s` on each upstream. No `MAX_BATCH`/multi-process settings (that is the Track-A style server; here batching is vLLM's own).
- Failover (c3): N_f = max(1, floor(512 x 0.5)) = 256 users for 90 s, replica on port 8002 stopped at t0+30 s (30.0 s measured). Errors: 0 in 0-30 s, **3 in 30-40 s**, **0 in 40-90 s** (stream_broken 0 in all windows) -> pass.

## Bottleneck (with numbers)

- **c1 is bound by serialization.** With one sequence at a time, p95 TTFT grows with the queue: 328 ms (N=1) -> 995 ms (N=2) -> 2409 ms (N=4, fails). Per-user speed stays 154 tok/s because each request is served alone; throughput is flat at ~2 req/s (1.7-2.1) whatever N is, so adding users only adds waiting.
- **c2 is bound by GPU decode capacity shared across users.** Throughput climbs 1.8 -> 42.8 req/s from N=1 to N=128, then saturates (43.6 at N=256, 46.3 at N=512). The first SLO to fail is p5 speed (22.5 -> 12.4 tok/s at N=256), then TTFT explodes at N=512 (7173 ms) because new requests queue behind 256 running sequences.
- **c3 doubles the decode budget.** Throughput at N=512 is 84.2 req/s vs 46.3 for c2 (1.8x; ~2x at the same N=256: 79.3 vs 43.6). At N=512 p5 speed is 15.7 tok/s (limit 15.0) and p95 TTFT 1885 ms (limit 2000), so the next level would likely fail on per-user decode speed, i.e. still the GPU decode rate (c3 had 0.0 % errors at every level; the network was not measured separately).
## Notes and limits (read with the numbers)

- c3's 512 is the highest level we run, so the real c3 capacity is >= 512 and c3 / c2 >= 4.0x. c1's capacity of 2 comes from the level grid (1, 2, 4, ...): N=3 was not measured.
- While c1 and c2 were measured, 
ginx_error.log shows connect() failed to port 8002 (no replica there): NGINX still listed 8002 in that period, probed it about once per ail_timeout (30 s) and retried on 8001 (11 of 563 requests in the c1 window, 61 of about 17,100 in the c2 window went `8002, 8001` in 
ginx_access.log). The retry succeeded each time, so the c1/c2 error rate stays 0.0 %, and the effect on latency is negligible, but the saved 
ginx_c1.conf/
ginx_c2.conf list only 8001 while the running NGINX evidently still had the c3 upstream list in that period.
- At c2 N=512 (an already failing level) NGINX hit Too many open files (10 HTTP 500 within one second at 09:17:22 UTC); this did not affect any level that counts as a pass.
- `nginx_access.log` has 14 rows whose `$upstream_addr` is not a `127.0.0.1:800x` address: 10 HTTP 500 with `-` or empty (NGINX hit `Too many open files` at c2 N=512, see above) and 4 HTTP 502 with `gpu_backend` (alone or after a failed attempt) at 09:37:22-09:37:43 UTC. The 10 HTTP 500 rows (09:17:22.793-09:17:23.018) are `loadgen_raw` requests whose `x_upstream` does not match the log; the 4 HTTP 502 rows are not in `loadgen_raw`. They happened about 3 minutes after the 90 s failover window (09:34:43-09:36:13), while the replicas were being stopped for teardown with the web feeder still sending requests, not during the failover test (which counted 3 errors in 30-40 s and 0 in 40-90 s, as reported above). These are raw log lines, left unedited.
