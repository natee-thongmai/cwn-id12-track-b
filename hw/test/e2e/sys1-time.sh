#!/usr/bin/env bash
# SYS1-TIME · TC-SYS-1 · usage: bash sys1-time.sh <repo URL or path> · the clone goes to a new directory /tmp/rr-clean
# The clock T0 starts BEFORE `docker compose up -d --build` is issued, so image build + container start + app boot all count
# (WEB-SPEC §1 counts from the end of `up`; T1 - T0 <= 600 implies T1 - TU <= 600, so passing here passes either reading)
# Round 11: every run gets its own Compose project name P=rr-sys1-<8 random hex>, saved to /tmp/rr-clean.project.
# P must be unused before anything is created: no container/volume/network/image labeled com.docker.compose.project=P
# and none whose name starts with "P-" or "P_". If P is in use the script stops (`SYS1 FAIL project name in use`) and
# deletes nothing. This script never runs `docker compose down`, `docker rm` or `prune`: it deletes nothing at all, and
# every container/volume/network/image that existed at the start must still exist at the end (foreign_lost=0).
set -u -o pipefail
DIR=/tmp/rr-clean
PF=/tmp/rr-clean.project
[ -e "$DIR" ] && { echo "SYS1 FAIL $DIR already exists"; exit 1; }
[ -e "$PF" ] && { echo "SYS1 FAIL $PF already exists"; exit 1; }
if [ -n "${SYS1_PROJECT:-}" ]; then P=$SYS1_PROJECT  # tests only: force a name to exercise the in-use guard
else P=rr-sys1-$(python3 -I -c 'import secrets; print(secrets.token_hex(4))') || { echo "SYS1 FAIL name"; exit 1; }; fi
[[ $P =~ ^rr-sys1-[0-9a-f]{8}$ ]] || { echo "SYS1 FAIL bad project name"; exit 1; }
export COMPOSE_PROJECT_NAME=$P
inv() {  # "<kind> <id> <name>" for every container/volume/network/image on this Docker host
  docker ps -a --no-trunc --format 'c {{.ID}} {{.Names}}' || return 1
  docker volume ls --format 'v {{.Name}} {{.Name}}' || return 1
  docker network ls --no-trunc --format 'n {{.ID}} {{.Name}}' || return 1
  docker image ls -a --no-trunc --format 'i {{.ID}} {{.Repository}}:{{.Tag}}' || return 1
}
labeled() {  # ids of everything labeled com.docker.compose.project=$P
  local f="label=com.docker.compose.project=$P"
  docker ps -aq --no-trunc --filter "$f" && docker volume ls -q --filter "$f" \
    && docker network ls -q --no-trunc --filter "$f" && docker image ls -aq --no-trunc --filter "$f"
}
lost() {  # number of lines of $1 that are missing from $2
  python3 -I -c 'import sys; print(len(set(sys.argv[1].splitlines()) - set(sys.argv[2].splitlines())))' "$1" "$2"
}
git clone -q "$1" "$DIR" || { echo "SYS1 FAIL clone"; exit 1; }
cd "$DIR/hw/app" || { echo "SYS1 FAIL cd"; exit 1; }
cp .env.example .env || { echo "SYS1 FAIL cp"; exit 1; }
# every resource the compose file can create must be scoped to P: project name = P · volume/network names start with
# "P_" and are not external · no fixed container_name · no fixed image: on a built service
S=$(docker compose -p "$P" config --format json | python3 -I -c '
import json, sys
d = json.load(sys.stdin); p = sys.argv[1]; bad = [] if d.get("name") == p else ["name"]
for kind in ("volumes", "networks"):
    for k, v in (d.get(kind) or {}).items():
        if v.get("external") or not str(v.get("name", "")).startswith(p + "_"): bad.append(kind[0] + ":" + k)
for s, v in d["services"].items():
    if v.get("container_name"): bad.append("container_name:" + s)
    if v.get("build") and v.get("image"): bad.append("image:" + s)
print(" ".join(bad) or "ok")' "$P") && [ "$S" = ok ] || { echo "SYS1 FAIL compose resources not scoped to $P: ${S:-config error}"; exit 1; }
# port 3430 must be free, or the health poll would read another stack (stop it with `docker compose stop`, never `down`)
PRE=$(curl -s -o /dev/null -m 3 -w '%{http_code}' http://127.0.0.1:3430/api/health)
[ "$PRE" = 000 ] || { echo "SYS1 FAIL port 3430 already answers code=$PRE"; exit 1; }
BEFORE=$(inv) || { echo "SYS1 FAIL docker ls"; exit 1; }
LAB=$(labeled) || { echo "SYS1 FAIL docker ls"; exit 1; }
U=$(python3 -I -c '
import sys; p = sys.argv[1]
named = sum(1 for l in sys.argv[2].splitlines() if len(l.split()) >= 3 and l.split()[2].startswith((p + "-", p + "_")))
print(len([l for l in sys.argv[3].splitlines() if l.strip()]), named)' "$P" "$BEFORE" "$LAB") || { echo "SYS1 FAIL count"; exit 1; }
[ "$U" = "0 0" ] || { echo "SYS1 FAIL project name in use $P labeled=${U% *} named=${U#* } (nothing deleted)"; exit 1; }
printf '%s\n' "$P" > "$PF" || { echo "SYS1 FAIL write $PF"; exit 1; }
T0=$(date +%s)
docker compose -p "$P" up -d --build; UP_RC=$?
TU=$(date +%s); CODE=000; BODY=
while :; do
  RES=$(curl -s -m 5 -w '\n%{http_code}' http://127.0.0.1:3430/api/health); CODE=${RES##*$'\n'}; BODY=${RES%$'\n'*}
  T1=$(date +%s)
  [ "$CODE" = 200 ] && break
  [ $((T1 - T0)) -gt 600 ] && break
  sleep 2
done
J=0; python3 -I -c 'import json,sys; sys.exit(0 if json.loads(sys.argv[1]) == {"status": "ok"} else 1)' "$BODY" 2>/dev/null && J=1
DIRTY=$(git -C "$DIR" status --porcelain) || DIRTY="__STATUS_ERROR__"
END=$(inv) && FE=$(lost "$BEFORE" "$END") || FE=ERR
echo "SYS1 project=$P up_rc=$UP_RC up_s=$((TU - T0)) total_s=$((T1 - T0)) code=$CODE json_ok=$J dirty=$(printf '%s' "$DIRTY" | grep -c .) foreign_lost=$FE"
# PASS: last line = SYS1 PASS and exit 0 · i.e. up_rc=0 · code=200 · json_ok=1 · total_s <= 600 · dirty=0 · foreign_lost=0
if [ "$UP_RC" -eq 0 ] && [ "$CODE" = 200 ] && [ "$J" -eq 1 ] && [ $((T1 - T0)) -le 600 ] && [ -z "$DIRTY" ] && [ "$FE" = 0 ]; then
  echo "SYS1 PASS"; exit 0; else echo "SYS1 FAIL"; exit 1; fi
