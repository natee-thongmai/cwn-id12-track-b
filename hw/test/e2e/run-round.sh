#!/usr/bin/env bash
# run-round.sh <evidence dir name> [playwright args ...] · runs the e2e suite against the stack on 127.0.0.1:3430
# env: RR_REPO (repo under test, default = this repo) · RR_APP (default RR_REPO/hw/app) · COMPOSE_PROJECT_NAME (stack under test)
# results: hw/test/evidence/<name>/results/<TC>.json · frames/ · logs/ · playwright-report.json (written to THIS repo)
set -u
cd "$(dirname "$0")"
ROUND=$1; shift
[ -f /tmp/rr-data/r1/i2_s499999_t499999.jpg ] || python3 -I gen_testdata.py /tmp/rr-data
export RR_ROUND="$ROUND" RR_RUN_ID="${RR_RUN_ID:-$(date -u +%Y%m%dT%H%M%SZ)}" RR_DATA=/tmp/rr-data
npx playwright test "$@"
