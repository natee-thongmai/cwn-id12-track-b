# MEDIA-TABLE · TC-SEC-1 (5) and (7) · run at repo root · reads hw/test/TEST-REPORT.md and git only
# PASS: last line "MEDIA-TABLE PASS rows=<N>" and exit 0
set -u -o pipefail
export LC_ALL=C
REPORT=hw/test/TEST-REPORT.md; BAD=0
sect() { awk -v h="### TC-SEC-1 $1" '$0 == h { f = 1; next } f && /^#/ { f = 0 } f' "$REPORT"; }
block() { sect result | awk -v k="$1" '/^```/ { if (inb) inb = 0; else { n++; inb = 1 }; next } inb && n == k'; }
OUT2=$(block 2)                                                      # stdout of run (2) as recorded in the report
N_EXP=$(sed -n 's/^MEDIA review=\([0-9][0-9]*\) .*/\1/p' <<< "$OUT2")
EXP=$(sed -n 's/^  media: \([0-9a-f]*\) [0-9a-f]* /\1 /p' <<< "$OUT2" | sort)   # "blob path"
ROWS=$(sect "media review" | grep -E '^[|] *[0-9a-f]{40} *[|]' \
       | awk -F'|' '{ for (i = 2; i <= 6; i++) { gsub(/^ +| +$/, "", $i) } print $2 "\t" $3 "\t" $4 "\t" $5 "\t" $6 }')
N_ROWS=$(printf '%s' "$ROWS" | grep -c .)
[ -n "$N_EXP" ] && [ "$N_EXP" -ge 1 ] && [ "$N_ROWS" -eq "$N_EXP" ] || { echo "MEDIA-TABLE FAIL rows=$N_ROWS expected=${N_EXP:-none}"; BAD=1; }
GOT=$(printf '%s\n' "$ROWS" | awk -F'\t' 'NF { print $1 " " $3 }' | sort)
[ "$GOT" = "$EXP" ] || { echo "MEDIA-TABLE FAIL set-differs"; diff <(printf '%s\n' "$EXP") <(printf '%s\n' "$GOT") | sed 's/^/  /'; BAD=1; }
CHK=$(printf '%s\n' "$ROWS" | awk -F'\t' 'NF {
    e = tolower($3); sub(/.*[.]/, "", e); want = (e ~ /^(gif|mp4|webm)$/) ? "0,25,50,75,100" : "ทั้งภาพ"
    if ($4 != want) print "MEDIA-TABLE FAIL frames " $1
    if ($5 != "ไม่พบ") print "MEDIA-TABLE FAIL result " $1 }
    END { print "__END__ " NR }'; echo "__RC__ ${PIPESTATUS[*]}")   # awk must exit 0 and reach END (round 6)
[[ ${CHK##*$'\n'} == "__RC__ 0 0" ]] && grep -qx "__END__ $(printf '%s\n' "$ROWS" | wc -l)" <<< "$CHK" \
  || { echo "MEDIA-TABLE FAIL check rc=${CHK##*__RC__ }"; BAD=1; }
case $CHK in *"MEDIA-TABLE FAIL "*) printf '%s\n' "$CHK" | grep '^MEDIA-TABLE FAIL '; BAD=1 ;; esac   # case: cannot fail
while IFS=$'\t' read -r b c p _; do
  [ -n "$b" ] && [ "$(git rev-parse -q --verify "$c:$p" 2>/dev/null)" != "$b" ] && { echo "MEDIA-TABLE FAIL location $b"; BAD=1; }
done <<< "$ROWS"
[ "$BAD" -eq 0 ] && echo "MEDIA-TABLE PASS rows=$N_ROWS" || { echo "MEDIA-TABLE FAIL"; exit 1; }
