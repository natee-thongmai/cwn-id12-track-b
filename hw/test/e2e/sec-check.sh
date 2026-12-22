#!/usr/bin/env bash
# TC-SEC-1 · run at repo root · prints only step name, verdict, counts and commit ids (never a matched value) · a PATH is
# printed only after SEC-A-META and SEC-B-META both PASS ("PATHS shown"); otherwise every path prints as "[path withheld]"
# No temp files: every intermediate result stays in shell variables or pipes; matched values never reach disk or stdout.
# Names (paths, tar member names) are piped, never passed through a here-string (round 9: a name may hold a secret).
# usage: bash sec-check.sh                                        -> PRE + SEC-A + SEC-C..SEC-F + MEDIA list (B14 / agent)
#        SECRETS_FILE=<path> RELEASE_ASSET=<adapter.tar.gz> bash sec-check.sh  -> + SEC-B + SEC-G (owner only)
set -u -o pipefail
export LC_ALL=C
FAIL=0
pass() { echo "$1 PASS${2:+ $2}"; }
fail() { echo "$1 FAIL${2:+ $2}"; FAIL=1; }
nlines() { [ -z "$1" ] && echo 0 || printf '%s\n' "$1" | wc -l; }
# git grep -l exit code: 0 = found (FAIL, print commit:path) · 1 = not found (PASS only if output is empty) · other = command error (FAIL)
judge() { # $1 step  $2 rc  $3 output (commit:path list)
  if [ "$2" -eq 1 ] && [ -z "$3" ]; then pass "$1" "n=0"
  elif [ "$2" -eq 0 ]; then fail "$1" "n=$(nlines "$3")"; hits "$3" 1
  else fail "$1" "rc=$2 (command error)"; fi
}
# hits $1 list  $2 = 1 if each line is "<commit>:<path>" (git grep -l) · 0 if each line is a bare path
#   SHOWP=1 (both name checks passed) -> the line as is · otherwise "  hit: <commit> [path withheld]" / "  hit: [path withheld]"
#   SHOWP starts at 0, so nothing prints a path before SEC-A-META and SEC-B-META have run and passed (round 9 finding 2)
SHOWP=0
hits() { if [ "$SHOWP" -eq 1 ]; then printf '%s\n' "$1" | sed 's/^/  hit: /'
         else printf '%s\n' "$1" | awk -v g="$2" '{ c = substr($0, 1, 41)
                print "  hit: " ((g && c ~ /^[0-9a-f]+:$/ && length(c) == 41) ? substr(c, 1, 40) " " : "") "[path withheld]" }'; fi; }
# multi-stage pipelines (round 6 finding): EVERY stage is judged, not only the first or the last one
# RES=$(a | b | c; echo "__RC__ ${PIPESTATUS[*]}") puts the exit code of each stage on the last line of the same substitution
# rcsplit "$RES" -> OUT = the output without that line · RCS = the codes · a missing or garbled line -> RCS=missing, OUT empty
rcsplit() { local last=${1##*$'\n'}
  case $1 in *$'\n'*) OUT=${1%$'\n'*} ;; *) OUT= ;; esac
  if [[ $last =~ ^__RC__\ ([0-9]+( [0-9]+)*)$ ]]; then RCS=${BASH_REMATCH[1]}; else RCS=missing; OUT=; fi; }
# rcok "<highest allowed code of each stage>" -> true only if RCS has exactly that many codes and none is higher
#   grep / git grep: 1 (1 = no line selected, 2 = error) · every other command (awk, sort, cut, git ls-tree, python3 ...): 0
rcok() { [ "$RCS" != missing ] || return 1; local -a r=($RCS) m=($1); local i
  [ "${#r[@]}" -eq "${#m[@]}" ] || return 1
  for i in "${!m[@]}"; do [ "${r[$i]}" -le "${m[$i]}" ] || return 1; done; }
isnum() { [[ ${1:-} =~ ^[0-9]+$ ]]; }
# loops that run one pipeline per commit print this marker on failure; it is searched with case (no command can fail)
haserr() { case $'\n'"$1"$'\n' in *$'\n'__LS_TREE_ERROR__$'\n'*) return 0 ;; esac; return 1; }

# PRE-1 · there are commits to scan (empty history must not count as 0 hits)
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "PRE-1 FAIL not-a-git-repo"; echo "TC-SEC-1 FAIL"; exit 2; }
REVS_TXT=$(git rev-list --all) || { echo "PRE-1 FAIL rev-list"; echo "TC-SEC-1 FAIL"; exit 2; }
[ -n "$REVS_TXT" ] || { echo "PRE-1 FAIL revs=0"; echo "TC-SEC-1 FAIL"; exit 2; }
mapfile -t REVS <<< "$REVS_TXT"
SET=$(printf '%s\n' "$REVS_TXT" | sort | git hash-object --stdin) && [[ $SET =~ ^[0-9a-f]{40}$ ]] \
  || { echo "PRE-1 FAIL set rc=$?"; echo "TC-SEC-1 FAIL"; exit 2; }   # digest of the scanned commit set (read by REC-DIFF)
pass PRE-1 "revs=${#REVS[@]} head=$(git rev-parse HEAD) set=$SET"

# PRE-2 · positive controls: the scanner reads text content, and binary content too (no -I anywhere)
OUT=$(git grep -lF 'AI_MODE=mock' "${REVS[@]}" -- hw/app/.env.example); rc=$?
if [ "$rc" -eq 0 ] && [ -n "$OUT" ]; then pass PRE-2 "text"; else fail PRE-2 "text rc=$rc"; fi
OUT=$(git grep -lF 'IHDR' "${REVS[@]}" -- '*.png'); rc=$?   # every PNG has an IHDR chunk; git treats PNG as binary
if [ "$rc" -eq 0 ] && [ -n "$OUT" ]; then pass PRE-2 "binary png=$(nlines "$OUT")"; else fail PRE-2 "binary rc=$rc (no PNG read)"; fi

# SEC_RE · known token formats: Hugging Face · OpenAI/Anthropic · GitHub · AWS · Slack · PEM private key (SEC-A, -META, -G)
SEC_RE='hf_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN ([A-Z]+ )*PRIVATE KEY-----'
CTRL="hf_$(printf 'Z%.0s' $(seq 34))"   # synthetic in-memory string, never written anywhere
printf '%s\n' "$CTRL" | grep -qE "$SEC_RE" || fail SEC-A-CTRL "regex did not match control"

# SEC-B (read) · exact real secret values (owner only) · read from SECRETS_FILE once into the shell variable PATS (memory),
#         then fed to git grep / grep through process substitution (a pipe) · never printed, never written, never a here-string
#         SECRETS_FILE = one secret per line, either KEY=value (dotenv: optional "export ", spaces around '=' allowed)
#         or a raw value · blank lines and # comments are not entries
#         a line is read as KEY=value ONLY if it starts with an identifier [A-Za-z_][A-Za-z0-9_]* followed by '=' ->
#         value = text after that first '=' · any other line is a raw value (the whole line) · outer spaces/quotes/CR trimmed
#         every rule only REMOVES characters at the edges of the line, so the searched value is always a substring of the
#         line: a raw secret that looks like KEY=value (ab=cd -> cd) can only over-match (FAIL), never be missed
#         the only unsafe case is a line whose value trims to EMPTY: KEY= · KEY="" · or a RAW secret that ends in '='
#         (abc123= reads as key abc123 with no value) -> round 8 finding 1: ANY empty value FAILS SEC-B (empty=0 required)
#         and nothing is ever dropped · write a raw secret that ends in '=' as X=<secret> · delete KEY= lines
#         NO length filter (round 7 finding 1): every value is searched, short ones included
#         pats prints one "v:<value>" line per entry (the prefix keeps empty values visible in $(...), which would strip
#         trailing empty lines) and returns 0 only if every stage succeeded (grep may be 1: only comments -> pats=0 -> FAIL)
#         the values are read BEFORE any scan, because SEC-B-META needs them before the first hit may print a path
pats() { grep -vE '^[[:space:]]*(#|$)' "$SECRETS_FILE" \
         | sed -E "s/^[[:space:]]*(export[[:space:]]+)?[A-Za-z_][A-Za-z0-9_]*[[:space:]]*=//
                   s/^[[:space:]]*[\"']?//; s/[\"']?[[:space:]]*\$//; s/^/v:/"
         local s="${PIPESTATUS[*]}"; [[ $s =~ ^[01]\ 0$ ]]; }
# vsplit: RAWP -> PATS (non-empty values, newline-separated) · N_PATS · N_EMPTY · N_BAD (line without the v: prefix)
#         word splitting on newline only, globbing off: memory only, no here-string · no line is empty thanks to v:
vsplit() { local IFS=$'\n' l; local -a L; set -f; L=($RAWP); set +f
  for l in "${L[@]}"; do
    if [[ $l != v:* ]]; then N_BAD=$((N_BAD + 1))
    elif [ -z "${l#v:}" ]; then N_EMPTY=$((N_EMPTY + 1))
    else PATS+=${PATS:+$'\n'}${l#v:}; N_PATS=$((N_PATS + 1)); fi
  done; }
PATS=; RAWP=; N_PATS=0; N_EMPTY=0; N_BAD=0; N_ENT=0; PATS_OK=0
if [ -n "${SECRETS_FILE:-}" ]; then
  if [ ! -r "$SECRETS_FILE" ]; then fail SEC-B "secrets-file-unreadable"
  elif ! RAWP=$(pats); then RAWP=; fail SEC-B "secrets-file read error"
  else
    vsplit; RAWP=
    N_ENT=$(grep -cvE '^[[:space:]]*(#|$)' "$SECRETS_FILE"); rc=$?   # grep -c: rc 0 <=> count > 0 · rc 1 <=> count 0
    if ! isnum "$N_ENT" || ! { [ "$rc" -eq 0 ] || { [ "$rc" -eq 1 ] && [ "$N_ENT" -eq 0 ]; }; }; then
      PATS=; fail SEC-B "entries rc=$rc (command error)"
    elif [ "$N_BAD" -ne 0 ] || [ $((N_PATS + N_EMPTY)) -ne "$N_ENT" ]; then
      PATS=; fail SEC-B-CTRL "pats=$N_PATS empty=$N_EMPTY bad=$N_BAD entries=$N_ENT (pats+empty must equal entries)"
    elif [ "$N_EMPTY" -ne 0 ]; then
      PATS=; fail SEC-B "empty=$N_EMPTY (every entry must hold a value: raw secret ending in '=' -> X=<secret>)"
      echo "  SEC-B pats=$N_PATS entries=$N_ENT empty=$N_EMPTY"
    elif [ "$N_PATS" -lt 1 ]; then PATS=; fail SEC-B "pats=0"
    else PATS_OK=1; fi
  fi
fi

# SEC-A-META · SEC-B-META (round 9 finding 1) · secrets in NAMES, which SEC-A/SEC-B never read (git grep searches blob content):
#   every path of every commit in REVS · every commit object (author, committer, message) · every ref name
#   A = token formats (SEC_RE) · B = SECRETS_FILE values (PATS) · paths come from ls-tree -z with NUL -> newline, so they are
#   the raw bytes (no C-quoting of " \ or non-ASCII that could split a value) · a value holds no newline, so a value inside a
#   name always stays on one line · names are piped, never stored, never printed: a hit prints only its kind and commit id
#   grep -c (not -q: -q stops early and SIGPIPEs the producer) · every stage is judged · the count must agree with grep's rc
#   SEC-META-CTRL proves the three streams are really read: hw/app/.env.example is a path of HEAD · HEAD has a committer
#   line · refs/heads/ appears among the ref names
mgrep() { if [ "$1" = A ]; then grep -c -a -E "$SEC_RE"; else grep -c -a -F -f <(printf '%s\n' "$PATS"); fi; }
# mjudge "$RES" "<highest allowed code of each stage>" -> MN = count · returns 1 on any command error (MN=0 then)
mjudge() { rcsplit "$1"; MN=0; rcok "$2" && isnum "$OUT" || return 1
  local g=${RCS##* }
  { [ "$g" -eq 0 ] && [ "$OUT" -gt 0 ]; } || { [ "$g" -eq 1 ] && [ "$OUT" -eq 0 ]; } || return 1
  MN=$OUT; }
META_A=no; META_B=no
meta() { # $1 = A or B -> "SEC-<1>-META PASS n=0 commits=<K>" and META_<1>=ok · or FAIL + "  hit: <kind> <commit>" lines
  local c res n=0 e=0 h=
  for c in "${REVS[@]}"; do
    res=$(git ls-tree -r -z --name-only "$c" | tr '\0' '\n' | mgrep "$1"; echo "__RC__ ${PIPESTATUS[*]}")
    if ! mjudge "$res" "0 0 1"; then e=$((e + 1)); elif [ "$MN" -gt 0 ]; then n=$((n + 1)); h+="  hit: path-name $c"$'\n'; fi
    res=$(git cat-file commit "$c" | mgrep "$1"; echo "__RC__ ${PIPESTATUS[*]}")
    if ! mjudge "$res" "0 1"; then e=$((e + 1)); elif [ "$MN" -gt 0 ]; then n=$((n + 1)); h+="  hit: commit-object $c"$'\n'; fi
  done
  res=$(git for-each-ref --format='%(refname)' | mgrep "$1"; echo "__RC__ ${PIPESTATUS[*]}")
  if ! mjudge "$res" "0 1"; then e=$((e + 1)); elif [ "$MN" -gt 0 ]; then n=$((n + 1)); h+="  hit: ref-name"$'\n'; fi
  if [ "$e" -ne 0 ]; then fail "SEC-$1-META" "errors=$e (command error)"
  elif [ "$n" -ne 0 ]; then fail "SEC-$1-META" "n=$n"; printf '%s' "$h"
  else pass "SEC-$1-META" "n=0 commits=${#REVS[@]}"; printf -v "META_$1" ok; fi; }
META_CTRL=ok
RES=$(git ls-tree -r -z --name-only HEAD | tr '\0' '\n' | grep -c -a -x -F 'hw/app/.env.example'; echo "__RC__ ${PIPESTATUS[*]}")
mjudge "$RES" "0 0 1" && [ "$MN" -ge 1 ] || { fail SEC-META-CTRL "path stream rc=$RCS n=$MN"; META_CTRL=no; }
RES=$(git cat-file commit HEAD | grep -c -a '^committer '; echo "__RC__ ${PIPESTATUS[*]}")
mjudge "$RES" "0 1" && [ "$MN" -ge 1 ] || { fail SEC-META-CTRL "commit stream rc=$RCS n=$MN"; META_CTRL=no; }
RES=$(git for-each-ref --format='%(refname)' | grep -c -a '^refs/heads/'; echo "__RC__ ${PIPESTATUS[*]}")
mjudge "$RES" "0 1" && [ "$MN" -ge 1 ] || { fail SEC-META-CTRL "ref stream rc=$RCS n=$MN"; META_CTRL=no; }
meta A
if [ "$PATS_OK" -eq 1 ]; then meta B
elif [ -z "${SECRETS_FILE:-}" ]; then echo "SEC-B-META SKIP (owner runs with SECRETS_FILE)"
else fail SEC-B-META "needs readable SECRETS_FILE with pats>=1"; fi
# PATHS (round 9 finding 2) · paths may be printed only when no name holds a token format NOR an owner secret value
#   run (1) has no SECRETS_FILE, so its output never holds a path · run (2) shows paths only if both name checks passed
#   the controls must pass too (a stream that was not really read proves nothing)
if [ "$META_CTRL" = ok ] && [ "$META_A" = ok ] && [ "$META_B" = ok ]; then SHOWP=1; echo "PATHS shown"
else SHOWP=0; echo "PATHS withheld (shown only after SEC-META-CTRL, SEC-A-META and SEC-B-META PASS)"; fi

# SEC-A · known token formats (SEC_RE) in every blob, text and binary
OUT=$(git grep -lE "$SEC_RE" "${REVS[@]}"); rc=$?
judge SEC-A "$rc" "$OUT"

# SEC-B · the owner's secret values (PATS, read above) in every blob, text and binary
if [ -z "${SECRETS_FILE:-}" ]; then echo "SEC-B SKIP (owner runs with SECRETS_FILE)"
elif [ "$PATS_OK" -eq 1 ]; then
  OUT=$(git grep -lF -f <(printf '%s\n' "$PATS") "${REVS[@]}"); rc=$?
  judge SEC-B "$rc" "$OUT"; echo "  SEC-B pats=$N_PATS entries=$N_ENT empty=$N_EMPTY"; fi

# SEC-C · forbidden tracked file names in any commit: .env (except .env.example) · Playwright storage state · key files
TREE=$(for c in "${REVS[@]}"; do git ls-tree -r --name-only "$c" || echo "__LS_TREE_ERROR__"; done | awk '!s[$0]++') \
  || fail SEC-C "tree rc=$? (command error)"   # pipefail: a failed awk makes the substitution fail
haserr "$TREE" && fail SEC-C "ls-tree error"
SECC_RE='(^|/)\.env(\.[^/]+)?$|storage-?state|(^|/)\.auth/|\.(key|pem|p12|pfx)$|(^|/)id_(rsa|ed25519|ecdsa)'
case $'\n'"$TREE"$'\n' in *$'\n'hw/app/.env.example$'\n'*) ;; *) fail SEC-C-CTRL "hw/app/.env.example not in tree" ;; esac
printf 'hw/app/.env\n' | grep -qiE "$SECC_RE" || fail SEC-C-CTRL "regex did not match control"
# all stages are judged: printf 0 · stage 2 (name filter) <= 1 · stage 3 (drop .env.example) <= 1, else FAIL "rc=<c1> <c2> <c3>"
# TREE holds names, so it is piped with printf, never a here-string (round 9) · hits print paths only when SHOWP=1
RES=$(printf '%s\n' "$TREE" | grep -iE "$SECC_RE" | grep -vE '(^|/)\.env\.example$'; echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"
if ! rcok "0 1 1"; then fail SEC-C "rc=$RCS (command error)"
elif [ -n "$OUT" ]; then fail SEC-C "n=$(nlines "$OUT")"; hits "$OUT" 0
else pass SEC-C "n=0 files=$(nlines "$TREE")"; fi

# SEC-D · literal values assigned to secret variables (text and binary, -a) must be the mock values of .env.example
#         or local integration-test fixtures · values are deduplicated and classified inside awk (memory) and only counted
KEYS='AI_API_KEY|HF_TOKEN|VAST_API_KEY|GH_TOKEN|GITHUB_TOKEN|SESSION_SECRET|POSTGRES_PASSWORD'
SECD_RE="($KEYS)[\"']?[[:space:]]*[:=]-?[[:space:]]*[\"']?[A-Za-z0-9_.-]{8,}"
ALLOW_RE='^(mock-only-not-a-secret|mock-only-session-secret-not-for-gpu-mode|receiptrush-local-only|integration-[a-z-]+)$'
RES=$(git grep -h -a -o -E "$SECD_RE" "${REVS[@]}" \
      | awk -v allow="$ALLOW_RE" '{ sub(/^[A-Z_]+["\047]?[[:space:]]*[:=]-?[[:space:]]*["\047]?/, "")
                                    if (s[$0]++) next; u++; if ($0 ~ allow) a++; else d++
                                    if ($0 == "mock-only-not-a-secret") c = 1 }
                                  END { printf "%d %d %d\n", u, d, c }'
      echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"   # git grep <= 1 AND awk = 0 AND awk printed exactly 3 numbers
if ! rcok "1 0" || ! [[ $OUT =~ ^[0-9]+\ [0-9]+\ [0-9]+$ ]]; then fail SEC-D "rc=$RCS (command error)"
else
  read -r D_U D_BAD D_CTRL <<< "$OUT"
  [ "$D_CTRL" = 1 ] || fail SEC-D-CTRL "mock AI_API_KEY of .env.example not found"
  if [ "$D_BAD" -gt 0 ]; then fail SEC-D "n=$D_BAD"; else pass SEC-D "n=0 values=$D_U"; fi
fi

# SEC-E · containers whose content git grep cannot see (compressed archives, office/PDF, model/data dumps) and Git LFS
#         pointers are forbidden in every commit (adapter.tar.gz belongs to Release hw-final, checked by SEC-G)
SECE_RE='\.(zip|gz|tgz|tar|bz2|xz|zst|7z|rar|jar|whl|docx|xlsx|pptx|odt|ods|odp|pdf|npz|npy|pt|pth|ckpt|bin|safetensors|pkl|pickle|parquet|arrow|sqlite|db|dump)$'
printf 'adapter.tar.gz\n' | grep -qiE "$SECE_RE" || fail SEC-E-CTRL "regex did not match control"
RES=$(printf '%s\n' "$TREE" | grep -iE "$SECE_RE"; echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"
if ! rcok "0 1"; then fail SEC-E "rc=$RCS (command error)"
elif [ -n "$OUT" ]; then fail SEC-E "n=$(nlines "$OUT")"; hits "$OUT" 0
else pass SEC-E "n=0"; fi
# the pattern is written with [.] so this script and TEST-PLAN.md do not match it themselves (round 6: -F literal self-matched)
OUT=$(git grep -lE '^version https://git-lfs[.]github[.]com/spec/' "${REVS[@]}"); rc=$?
judge SEC-E-LFS "$rc" "$OUT"

# SEC-F · PNG compressed text chunks (zTXt, compressed iTXt) would hide text from SEC-A/B/D -> forbidden
#         every PNG blob of every commit is parsed in memory from git cat-file --batch; only counts are printed
PNG_PY='
import sys, struct
f = sys.stdin.buffer; png = bad = err = 0
while True:
    h = f.readline()
    if not h: break
    p = h.split()
    if len(p) != 3 or p[1] != b"blob": err += 1; break
    data = f.read(int(p[2])); f.read(1)
    if data[:8] != b"\x89PNG\r\n\x1a\n": err += 1; continue
    png += 1; i = 8; hit = False
    while i + 8 <= len(data):
        n, t = struct.unpack(">I4s", data[i:i+8])
        if t == b"zTXt": hit = True
        if t == b"iTXt":
            body = data[i+8:i+8+n]; k = body.find(b"\0")
            if k >= 0 and k + 1 < len(body) and body[k+1] == 1: hit = True
        if t == b"IEND": break
        i += 12 + n
    bad += hit
print(png, bad, err)
'
RES=$(git rev-list --all --objects | awk 'tolower($0) ~ /\.png$/ { print $1 }' | awk '!s[$0]++' \
      | git cat-file --batch | python3 -I -c "$PNG_PY"; echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"   # all 5 stages must exit 0 and python3 must print exactly 3 numbers
if ! rcok "0 0 0 0 0" || ! [[ $OUT =~ ^[0-9]+\ [0-9]+\ [0-9]+$ ]]; then fail SEC-F "rc=$RCS (command error)"
elif ! read -r F_PNG F_BAD F_ERR <<< "$OUT"; then fail SEC-F "read"
elif [ "$F_PNG" -lt 1 ]; then fail SEC-F-CTRL "png=0 (no PNG parsed)"
elif [ "$F_BAD" -gt 0 ] || [ "$F_ERR" -gt 0 ]; then fail SEC-F "n=$F_BAD err=$F_ERR png=$F_PNG"
else pass SEC-F "n=0 png=$F_PNG"; fi

# SEC-G · Release asset adapter.tar.gz (owner only, together with SECRETS_FILE) · streamed with tar -O, never extracted to disk
#         every command is judged by its own exit code (round 5 finding 1): tar -t / tar -x must exit 0 · each grep must exit
#         0 or 1 (2 = error) · grep -c must print a number, and rc 0 <=> count > 0 · any other state = FAIL "<check> ... rc=..."
#         positive controls (SEC-G-CTRL): >= 1 member · a member named adapter_config.json · its "peft_type" key is counted
#         >= 1 in the decompressed stream (proves tar really decompressed member content and grep really read it)
#         "SEC-G PASS" is printed only when no SEC-G or SEC-G-CTRL check failed
#         member NAMES are checked too (round 9 finding 1): token formats and SECRETS_FILE values · names are listed raw
#         (GNU tar --quoting-style=literal) and piped, never put in a here-string · SEC-G never prints a member name
tcount() { { tar -xOzf "$RELEASE_ASSET" | grep -ca "$@"; echo "${PIPESTATUS[0]} ${PIPESTATUS[1]}"; } 2>/dev/null | paste -sd' ' -; }
tcheck() { # $1 check name  $2 output of tcount ("<count> <tar rc> <grep rc>") -> TN = count, or FAIL and return 1
  TN=
  if ! [[ $2 =~ ^([0-9]+)\ ([0-9]+)\ ([0-9]+)$ ]]; then fail SEC-G "$1 no-count rc=${2//[^0-9 ]/}"; return 1; fi
  local n=${BASH_REMATCH[1]} t=${BASH_REMATCH[2]} g=${BASH_REMATCH[3]}
  if [ "$t" -ne 0 ]; then fail SEC-G "$1 tar -x rc=$t"; return 1; fi
  if ! { [ "$g" -eq 0 ] && [ "$n" -gt 0 ]; } && ! { [ "$g" -eq 1 ] && [ "$n" -eq 0 ]; }; then fail SEC-G "$1 grep rc=$g"; return 1; fi
  TN=$n
}
if [ -n "${RELEASE_ASSET:-}" ]; then
  F0=$FAIL; FAIL=0
  if [ ! -r "$RELEASE_ASSET" ]; then fail SEC-G "asset-unreadable"
  elif [ "$PATS_OK" -ne 1 ]; then fail SEC-G "needs readable SECRETS_FILE with pats>=1"
  else
    NAMES=$(tar --quoting-style=literal -tzf "$RELEASE_ASSET" 2>/dev/null); rc=$?
    if [ "$rc" -ne 0 ] || [ -z "$NAMES" ]; then fail SEC-G "tar -t rc=$rc members=$(nlines "$NAMES")"
    else
      RES=$(printf '%s\n' "$NAMES" | grep -iE "$SECC_RE" | grep -vE '(^|/)\.env\.example$'; echo "__RC__ ${PIPESTATUS[*]}")
      rcsplit "$RES"
      if ! rcok "0 1 1"; then fail SEC-G "names grep rc=$RCS"
      elif [ -n "$OUT" ]; then fail SEC-G "forbidden-names n=$(nlines "$OUT")"; fi   # count only, never the names
      for m in A B; do   # A = token formats · B = secret values (PATS_OK=1 is guaranteed here)
        RES=$(printf '%s\n' "$NAMES" | mgrep "$m"; echo "__RC__ ${PIPESTATUS[*]}")
        if ! mjudge "$RES" "0 1"; then fail SEC-G "member-name-$m rc=$RCS (command error)"
        elif [ "$MN" -gt 0 ]; then fail SEC-G "member-name-$m n=$MN"; fi
      done
      RES=$(printf '%s\n' "$NAMES" | grep -c -E '(^|/)adapter_config\.json$'; echo "__RC__ ${PIPESTATUS[*]}")
      mjudge "$RES" "0 1" && [ "$MN" -ge 1 ] || fail SEC-G-CTRL "adapter_config.json member rc=$RCS"
      tcheck control "$(tcount -F '"peft_type"')" && { [ "$TN" -ge 1 ] || fail SEC-G-CTRL "peft_type n=0 (member content not read)"; }
      tcheck token-format "$(tcount -E "$SEC_RE")" && { [ "$TN" -eq 0 ] || fail SEC-G "token-format n=$TN"; }
      tcheck secret-value "$(tcount -F -f <(printf '%s\n' "$PATS"))" && { [ "$TN" -eq 0 ] || fail SEC-G "secret-value n=$TN"; }
    fi
  fi
  [ "$FAIL" -eq 0 ] && pass SEC-G "n=0 members=$(nlines "$NAMES")"
  FAIL=$((FAIL | F0))
else echo "SEC-G SKIP (owner runs with RELEASE_ASSET)"; fi

# MEDIA · pixels of images/video cannot be text-scanned -> lists for TC-SEC-1 step (3)
#         unit = blob (one content version), taken from git ls-tree of EVERY commit in REVS (all refs), so every version
#         of every media path is listed: edited, deleted, and other-branch versions too · one line per distinct blob
#         every blob lands in exactly ONE of two lists (review + skip = blobs, checked by MEDIA-CTRL):
#         "  media: <blob> <commit> <path>"      -> viewed by eye in step (3): every png/jpg/jpeg/webp blob (whole image)
#                                                  except unsampled timelapse frames · every gif/mp4/webm blob (5 frames)
#         "  media-skip: <blob> <commit> <path>" -> NOT viewed: timelapse/frames/<phase>_<n>.jpg whose n is not 1, 11, 21, ...
#                                                  and not the highest n of its phase (declared outside the visual review)
#         git rev-parse <commit>:<path> = <blob> on every line · open with git cat-file blob <blob>
ALL=$(for c in "${REVS[@]}"; do
        git -c core.quotePath=false ls-tree -r "$c" | awk -v c="$c" -F'\t' '
          { split($1, m, " "); p = tolower($2) }
          m[2] == "blob" && p ~ /[.](png|jpe?g|gif|webp|mp4|webm)$/ { print m[3] "\t" c "\t" $2 }'
        [ "${PIPESTATUS[*]}" = "0 0" ] || echo "__LS_TREE_ERROR__"   # ls-tree AND awk of this commit
      done | awk -F'\t' '!s[$1 FS $3]++') \
  || fail MEDIA "list rc=$? (command error)"   # pipefail: the dedup awk is judged too · one commit per (blob, path)
haserr "$ALL" && fail MEDIA "ls-tree error"
# every later stage is judged with rcsplit/rcok (round 6) · a failed stage prints "MEDIA FAIL <what> rc=<codes>"
RES=$(printf '%s\n' "$ALL" | grep -vE '^(__LS_TREE_ERROR__)?$' | awk -F'\t' '
  { line[NR] = $0; p = $3 }
  p ~ /timelapse\/frames\/[a-z]+_[0-9]+[.]jpg$/ {
    ph = p; sub(/_[0-9]+[.]jpg$/, "", ph); n = p; sub(/.*_/, "", n); sub(/[.]jpg$/, "", n); n += 0
    fr[NR] = ph; num[NR] = n; if (n > mx[ph]) mx[ph] = n }
  END { for (i = 1; i <= NR; i++)
          print ((!(i in fr) || num[i] % 10 == 1 || num[i] == mx[fr[i]]) ? "R" : "S") "\t" line[i] }' \
  | sort -t$'\t' -k1,1 -k4,4 -k3,3 | awk -F'\t' '!s[$2]++'; echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"; rcok "0 1 0 0 0" || fail MEDIA "lists rc=$RCS (command error)"
LISTS=$OUT   # one line per distinct blob · a blob seen at a reviewed path is reviewed
pick() { # $1 = R (review) or S (skip) -> PICK = "<blob>\t<commit>\t<path>" lines of that list
  local res; res=$(printf '%s\n' "$LISTS" | awk -F'\t' -v k="$1" '$1 == k { print $2 "\t" $3 "\t" $4 }'; echo "__RC__ ${PIPESTATUS[*]}")
  rcsplit "$res"; rcok "0 0" || fail MEDIA "pick $1 rc=$RCS (command error)"; PICK=$OUT; }
pick R; MEDIA=$PICK; pick S; SKIP=$PICK
RES=$(printf '%s\n' "$ALL" | awk -F'\t' 'NF == 3 { if (!($1 in b)) { b[$1]; nb++ }; if (!($3 in q)) { q[$3]; np++ } }
                                         END { printf "%d %d\n", nb, np }'; echo "__RC__ ${PIPESTATUS[*]}")
rcsplit "$RES"; N_ALL=-1; N_PATHS=-1
if rcok "0 0" && [[ $OUT =~ ^[0-9]+\ [0-9]+$ ]]; then read -r N_ALL N_PATHS <<< "$OUT"; else fail MEDIA "count rc=$RCS (command error)"; fi
N_REVIEW=$(nlines "$MEDIA"); N_SKIP=$(nlines "$SKIP")
isnum "$N_REVIEW" && isnum "$N_SKIP" || { fail MEDIA "count lines"; N_REVIEW=0; N_SKIP=-1; }
echo "MEDIA review=$N_REVIEW skip=$N_SKIP blobs=$N_ALL paths=$N_PATHS"
[ "$N_REVIEW" -ge 1 ] || fail MEDIA-CTRL "review=0 (PRE-2 found a PNG, so the list cannot be empty)"
[ $((N_REVIEW + N_SKIP)) -eq "$N_ALL" ] || fail MEDIA-CTRL "review+skip=$((N_REVIEW + N_SKIP)) blobs=$N_ALL"
# the path column follows the PATHS rule: "[path withheld]" unless SHOWP=1 (run (3) reads run (2), which must show paths)
if [ -n "$MEDIA" ]; then printf '%s\n' "$MEDIA" | awk -F'\t' -v s="$SHOWP" '{ print "  media: " $1 " " $2 " " (s == 1 ? $3 : "[path withheld]") }' || fail MEDIA "print rc=$?"; fi
if [ -n "$SKIP" ]; then printf '%s\n' "$SKIP" | awk -F'\t' -v s="$SHOWP" '{ print "  media-skip: " $1 " " $2 " " (s == 1 ? $3 : "[path withheld]") }' || fail MEDIA "print rc=$?"; fi

if [ "$FAIL" -ne 0 ]; then echo "TC-SEC-1 FAIL"; exit 1
elif [ -z "${SECRETS_FILE:-}" ] || [ -z "${RELEASE_ASSET:-}" ]; then echo "TC-SEC-1 INCOMPLETE (SEC-B/SEC-G pending)"; exit 3
else echo "TC-SEC-1 PASS"; exit 0; fi
