# PREP-CLONE · TC-SEC-1 (0) · run at the root of the owner's working repo, after the rented machine is destroyed
# builds a NEW scan clone holding exactly the refs to be submitted; the working repo is only read: no branch is deleted,
# no stash entry is dropped, nothing is reset, rewritten or pruned (round 5 finding 2) · local branches other than main
# and the stash are simply not copied (not submitted, not scanned) · only objects reachable from the copied refs are fetched
# refs copied: local main + every branch that exists on GitHub now (ls-remote) · GitHub must have no tags yet
# usage: SCAN=<new path> [REMOTE=<GitHub remote name>] bash hw/test/e2e/prep-clone.sh   (no REMOTE: main only, rehearsal)
# PASS: last line "PREP PASS C=<40 hex> refs=<n>" and exit 0 · then steps (1)-(6) run inside $SCAN
set -u -o pipefail
export LC_ALL=C
die() { echo "PREP FAIL $1"; exit 1; }
SRC=$(git rev-parse --show-toplevel 2>/dev/null) || die "not-a-git-repo"
{ [ -n "${SCAN:-}" ] && [ ! -e "$SCAN" ]; } || die "SCAN must name a path that does not exist yet"
ST=$(git -C "$SRC" status --porcelain) || die "status"
[ -z "$ST" ] || die "uncommitted or untracked files n=$(printf '%s\n' "$ST" | wc -l) (commit what is submitted first)"
MAIN=$(git -C "$SRC" rev-parse -q --verify refs/heads/main) || die "no local branch main"
SPECS=("+refs/heads/main:refs/heads/main")
if [ -n "${REMOTE:-}" ]; then
  RH=$(git -C "$SRC" ls-remote --heads "$REMOTE") || die "ls-remote --heads $REMOTE"
  RT=$(git -C "$SRC" ls-remote --tags "$REMOTE") || die "ls-remote --tags $REMOTE"
  [ -z "$RT" ] || die "remote tags n=$(printf '%s\n' "$RT" | wc -l) (hw-final is created in step (6) only)"
  git -C "$SRC" fetch -q --no-tags "$REMOTE" "+refs/heads/*:refs/remotes/$REMOTE/*" || die "fetch $REMOTE"
  while read -r h r; do
    [ -n "$h" ] || continue
    b=${r#refs/heads/}
    [ "$(git -C "$SRC" rev-parse -q --verify "refs/remotes/$REMOTE/$b")" = "$h" ] || die "remote branch moved: $b"
    if [ "$b" = main ]; then git -C "$SRC" merge-base --is-ancestor "$h" "$MAIN" || die "local main does not contain $REMOTE/main"
    else SPECS+=("+refs/remotes/$REMOTE/$b:refs/heads/$b"); fi
  done <<< "$RH"
fi
git init -q --initial-branch=prep-unborn "$SCAN" || die "init"
git -C "$SCAN" fetch -q --no-tags "$SRC" "${SPECS[@]}" || die "fetch into scan clone"
git -C "$SCAN" checkout -q main || die "checkout main"
for k in user.name user.email; do v=$(git -C "$SRC" config "$k") && git -C "$SCAN" config "$k" "$v"; done
if [ -n "${REMOTE:-}" ]; then
  URL=$(git -C "$SRC" remote get-url "$REMOTE") && git -C "$SCAN" remote add origin "$URL" || die "remote add"
fi
REFS=$(git -C "$SCAN" for-each-ref --format='%(refname)') || die "for-each-ref"
# "<count> <printf rc> <grep rc>" from one pipeline (round 6: a failed grep -c must not read as a count)
N_OTHER=$({ printf '%s\n' "$REFS" | grep -cv '^refs/heads/'; echo "${PIPESTATUS[*]}"; } | paste -sd' ' -)
[ "$N_OTHER" = "0 0 1" ] || die "non-branch refs or grep error: $N_OTHER"   # count 0 <=> grep -c rc 1
N_REFS=$({ printf '%s\n' "$REFS" | grep -c .; echo "${PIPESTATUS[*]}"; } | paste -sd' ' -)
[[ $N_REFS =~ ^([0-9]+)\ 0\ 0$ ]] && N_REFS=${BASH_REMATCH[1]} || die "refs count error: $N_REFS"
[ "$N_REFS" -eq "${#SPECS[@]}" ] || die "refs=$N_REFS expected=${#SPECS[@]}"
[ "$(git -C "$SCAN" rev-parse HEAD)" = "$MAIN" ] || die "scan HEAD is not the working repo main"
ST2=$(git -C "$SCAN" status --porcelain) || die "scan status"   # a failed status must not read as "clean"
[ -z "$ST2" ] || die "scan clone not clean"
echo "PREP PASS C=$MAIN refs=$N_REFS"
