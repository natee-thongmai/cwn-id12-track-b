# E2E (C1) - first 10 items of ORDER via the web (AI_MODE=gpu)

Run on 2026-12-22, phase `serve`; system = configuration c3 (vLLM replica per GPU: 8001 = GPU 0, 8002 = GPU 1) behind NGINX `least_conn`; web on the owner's machine (port 3430) through an SSH tunnel.

| # | hidden id | request_id | x_upstream | status |
|---|---|---|---|---|
| 1 | daa25b31 | 7fe6cc0e54dc7c1ee4a9191ed75e8937 | 127.0.0.1:8002 | WARN |
| 2 | 50a65be9 | 910b708e10d01f84e1fd5ed30abe4ea1 | 127.0.0.1:8001 | WARN |
| 3 | a93a0481 | 096e79f77c194b110a23edd480f8379e | 127.0.0.1:8001 | OK |
| 4 | 2048db43 | 2f426820b0011e2e78dad9f455c5ae43 | 127.0.0.1:8002 | OK |
| 5 | b34b1d66 | f690c1be94f53c2a2704edc048065fab | 127.0.0.1:8002 | OK |
| 6 | 7225e883 | dc1672da951d6f36f91b009a1179f99c | 127.0.0.1:8001 | OK |
| 7 | 3bbe2fae | bee3ba6d78f71948061f224258746dec | 127.0.0.1:8002 | WARN |
| 8 | 7dd49cb0 | 9569f6ec05f5736a015cfa47e043e593 | 127.0.0.1:8001 | WARN |
| 9 | 1ef10a14 | 1c10ece77b83706ebfa54c6de0c46c99 | 127.0.0.1:8002 | OK |
| 10 | 7c47c9d5 | 3f055aeb1d1d2fd1c3a7d1bcf5472f25 | 127.0.0.1:8001 | WARN |

Every request_id above is present in `results/serving/nginx_access.log` (checked on the rented machine: 10 of 10). Upstreams of both GPU groups appear (8001 = GPU 0, 8002 = GPU 1).
