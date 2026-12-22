# REC-DIFF · TC-SEC-1 (5) and (7) · run at repo root with HEAD = R (the record commit) · reads git and hw/test/TEST-REPORT.md
# optional SEC_OUT1=/tmp/sec-check-1.txt SEC_OUT2=/tmp/sec-check-2.txt -> verbatim check (step (5)); without them: verbatim SKIP
# PASS: last line "REC-DIFF PASS" and exit 0
set -u -o pipefail
export LC_ALL=C
REPORT=hw/test/TEST-REPORT.md; BAD=0
bad() { echo "REC-DIFF FAIL $1"; BAD=1; }
sect() { awk -v h="### TC-SEC-1 $1" '$0 == h { f = 1; next } f && /^#/ { f = 0 } f' "$REPORT"; }
block() { sect result | awk -v k="$1" '/^```/ { if (inb) inb = 0; else { n++; inb = 1 }; next } inb && n == k'; }
C=$(sect result | sed -n 's/^head=\([0-9a-f]\{40\}\) · .*/\1/p')
[ "$(printf '%s' "$C" | grep -c .)" -eq 1 ] || { bad "head-line (need exactly 1)"; echo "REC-DIFF FAIL"; exit 1; }
R=$(git rev-parse HEAD) || { bad "rev-parse HEAD"; echo "REC-DIFF FAIL"; exit 1; }
PRE_RE='^PRE-1 PASS revs=[0-9]+ head=([0-9a-f]{40}) set=([0-9a-f]{40})$'
# (e) both recorded runs scanned C, and the same commit set
SET=(none none-1 none-2)
for k in 1 2; do
  L=$(block "$k" | grep -E '^PRE-1 ')
  if [[ $L =~ $PRE_RE ]] && [ "${BASH_REMATCH[1]}" = "$C" ]; then SET[$k]=${BASH_REMATCH[2]}; else bad "run$k head"; fi
done
[ "${SET[1]}" = "${SET[2]}" ] || bad "run1-run2 set differs"
# (a) R has exactly one parent and it is C
[ "$(git rev-list --parents -n1 "$R")" = "$R $C" ] || bad "parent (HEAD^ is not C, or merge)"
# (b) all refs now = the scanned commit set + R, nothing else (other branches, tags and remote refs included)
NOW=$(git rev-list --all | grep -vxF "$R" | sort | git hash-object --stdin) || bad "rev-list"
[ "$NOW" = "${SET[2]}" ] || bad "commit-set changed after scan"
[ "$(git rev-list --all | grep -cxF "$R")" -eq 1 ] || bad "R not reachable"
# (c) R changes exactly one file: the report
FILES=$(git diff --name-only "$C" "$R") || bad "diff"
[ "$FILES" = "$REPORT" ] || bad "files changed n=$(printf '%s' "$FILES" | grep -c .)"
# (d) every tag is lightweight (annotated tag messages are not scanned by SEC-CHECK)
NT=$({ git for-each-ref --format='%(objecttype)' refs/tags | grep -cvx commit; echo "${PIPESTATUS[*]}"; } | paste -sd' ' -)
[ "$NT" = "0 0 1" ] || bad "annotated tags or command error: $NT"   # "<count> <for-each-ref rc> <grep rc>" · count 0 <=> grep -c rc 1
# (f) every line added by R has a closed, known shape · hex must name a real object and paths must exist in that commit
SHAPES=('^$' '^### TC-SEC-1 (result|media review)$' '^```(text)?$'
  '^head=[0-9a-f]{40} · exit \(1\)=[0-9]+ · exit \(2\)=[0-9]+ · adapter\.tar\.gz sha256=[0-9a-f]{64}$'
  '^PRE-1 PASS revs=[0-9]+ head=[0-9a-f]{40} set=[0-9a-f]{40}$' '^PRE-2 PASS (text|binary png=[0-9]+)$'
  '^SEC-(A|B|C|D|E|E-LFS|F|G) PASS n=0( (files|values|png|members)=[0-9]+)?$' '^  SEC-B pats=[0-9]+ entries=[0-9]+ empty=[0-9]+$'
  '^SEC-(A|B)-META PASS n=0 commits=[0-9]+$' '^SEC-B-META SKIP \(owner runs with SECRETS_FILE\)$'
  '^PATHS (shown|withheld \(shown only after SEC-META-CTRL, SEC-A-META and SEC-B-META PASS\))$'
  '^SEC-B SKIP \(owner runs with SECRETS_FILE\)$' '^SEC-G SKIP \(owner runs with RELEASE_ASSET\)$'
  '^MEDIA review=[0-9]+ skip=[0-9]+ blobs=[0-9]+ paths=[0-9]+$' '^TC-SEC-1 (PASS|INCOMPLETE \(SEC-B/SEC-G pending\))$'
  '^[|] *blob *[|] *commit *[|] *path *[|] *เฟรมที่ดู *[|] *ผล *[|]$' '^[|]( *:?-{3,}:? *[|]){5}$')
MEDIA_RE='^  media(-skip)?: ([0-9a-f]{40}) ([0-9a-f]{40}) (.+)$'
WMEDIA_RE='^  media(-skip)?: ([0-9a-f]{40}) ([0-9a-f]{40}) \[path withheld\]$'   # run (1): no path, so blob and commit are checked by type
ROW_RE='^[|] *([0-9a-f]{40}) *[|] *([0-9a-f]{40}) *[|] *([^|]*[^| ]) *[|] *(ทั้งภาพ|0,25,50,75,100) *[|] *(ไม่พบ|พบ) *[|]$'
N=0
while IFS= read -r l; do
  N=$((N + 1)); ok=0
  for re in "${SHAPES[@]}"; do [[ $l =~ $re ]] && { ok=1; break; }; done
  [ "$ok" -eq 1 ] && continue
  if [[ $l =~ $WMEDIA_RE ]]; then
    [ "$(git cat-file -t "${BASH_REMATCH[2]}" 2>/dev/null) $(git cat-file -t "${BASH_REMATCH[3]}" 2>/dev/null)" = "blob commit" ] \
      || bad "object added-line=$N"; continue
  elif [[ $l =~ $MEDIA_RE ]]; then b=${BASH_REMATCH[2]}; c=${BASH_REMATCH[3]}; p=${BASH_REMATCH[4]}
  elif [[ $l =~ $ROW_RE ]]; then b=${BASH_REMATCH[1]}; c=${BASH_REMATCH[2]}; p=${BASH_REMATCH[3]}
  else bad "shape added-line=$N"; continue; fi
  [ "$(git rev-parse -q --verify "$c:$p" 2>/dev/null)" = "$b" ] || bad "object added-line=$N"
done < <(git diff -U0 "$C" "$R" -- "$REPORT" | sed -n '/^+++ /d; s/^+//p')
wait $! || bad "diff -U0 rc=$? (command error)"   # status of the process substitution (pipefail: git diff and sed)
[ "$N" -ge 1 ] || bad "added lines=0"
echo "REC-DIFF added=$N"
# (e) verbatim: the recorded blocks equal the files written by runs (1) and (2) byte for byte
if [ -n "${SEC_OUT1:-}" ] && [ -n "${SEC_OUT2:-}" ]; then
  if cmp -s <(block 1) "$SEC_OUT1" && cmp -s <(block 2) "$SEC_OUT2"; then echo "REC-DIFF verbatim PASS"; else bad "verbatim"; fi
else echo "REC-DIFF verbatim SKIP (no /tmp outputs)"; fi
[ "$BAD" -eq 0 ] && echo "REC-DIFF PASS" || { echo "REC-DIFF FAIL"; exit 1; }
