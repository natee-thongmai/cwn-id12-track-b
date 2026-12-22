#!/usr/bin/env bash
# checks.sh · TEST-PLAN §4.11 blocks NGX-RE · AI1-RE · AI3-GREP copied verbatim · usage: bash hw/test/e2e/checks.sh <ngx|ai1|ai3> (run at repo root)
case "$1" in
ngx)
NGX_RE='^[0-9a-f]{32}\|[0-9]{10}\.[0-9]{3}\|(-|127\.0\.0\.1:800[12]((, | : )127\.0\.0\.1:800[12])*)\|[^|]*\|[0-9]+\.[0-9]{3}\|[0-9]{3}\|[A-Z]+\|/[^|]*\|hw-12b-[a-z0-9]{6}$'
grep -cvE "$NGX_RE" hw/app/logs/nginx_access.log        # PASS: พิมพ์ 0 (ไม่มีบรรทัดที่ไม่ตรง)
test "$(wc -l < hw/app/logs/nginx_access.log)" -ge 30    # PASS: exit 0
;;
ai1)
set -o pipefail   # one git grep over the tracked files (no xargs batches) · every stage's exit code is printed on the last line
git grep -hoE "(max_tokens|MAX_TOKENS)[\"']?[[:space:]]*[:=][[:space:]]*[\"']?[0-9]+" -- hw/app \
  | grep -oE '[0-9]+$' | sort | uniq -c; echo "rc=${PIPESTATUS[*]}"
# PASS: exactly 2 lines · line 1 matches ^ *[0-9]+ 512$ · line 2 = rc=0 0 0 0 (git grep rc 1 = no max_tokens at all = FAIL)
;;
ai3)
grep -rnE "data/test-[0-9]{5}-of|split[[:space:]]*=[[:space:]]*['\"]test['\"]|load_dataset\([^)]*['\"]test['\"]" \
  hw/app/ai --include='*.py'                              # PASS: ไม่มีผลลัพธ์ และ exit code 1
;;
*) echo "usage: checks.sh ngx|ai1|ai3"; exit 2;;
esac
