#!/usr/bin/env bash
# SYS1-DOWN · optional, after round C · removes ONLY the stack that SYS1-TIME created in this run (project in /tmp/rr-clean.project)
# The only `down -v` allowed in this plan. It refuses unless every container of P was started from /tmp/rr-clean/hw/app.
set -u -o pipefail
P=$(cat /tmp/rr-clean.project) && [[ $P =~ ^rr-sys1-[0-9a-f]{8}$ ]] || { echo "DOWN FAIL project file"; exit 1; }
cd /tmp/rr-clean/hw/app || { echo "DOWN FAIL cd"; exit 1; }
W=$(docker ps -a --filter "label=com.docker.compose.project=$P" --format '{{.Label "com.docker.compose.project.working_dir"}}') \
  || { echo "DOWN FAIL docker ps"; exit 1; }
W=$(printf '%s\n' "$W" | sort -u)
[ "$W" = /tmp/rr-clean/hw/app ] || { echo "DOWN FAIL containers of $P are not all from /tmp/rr-clean/hw/app"; exit 1; }
docker compose -p "$P" down -v --rmi local --remove-orphans >/dev/null || { echo "DOWN FAIL compose down"; exit 1; }
# PASS: last line = DOWN PASS project=<P> and exit 0
echo "DOWN PASS project=$P"
