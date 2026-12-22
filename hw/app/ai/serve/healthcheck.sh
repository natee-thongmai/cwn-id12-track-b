#!/usr/bin/env bash
set -euo pipefail
mode=${1:-c3}
case "$mode" in c1|c2) ports=(8001);; c3) ports=(8001 8002);; *) echo 'Usage: healthcheck.sh c1|c2|c3' >&2; exit 2;; esac
for port in "${ports[@]}"; do
    curl -fsS --max-time 5 "http://127.0.0.1:$port/health" >/dev/null
    curl -fsS --max-time 5 "http://127.0.0.1:$port/v1/models" | python3 -c 'import json,sys; ids={x["id"] for x in json.load(sys.stdin)["data"]}; assert {"baseline", "trained"} <= ids, ids'
    echo "Replica $port healthy (baseline, trained)"
done
