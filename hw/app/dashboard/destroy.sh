#!/bin/sh
set -eu
[ "$#" -eq 2 ] || { echo 'Usage: destroy.sh INSTANCE_ID instances_empty.txt' >&2; exit 2; }
case "$1" in *[!0-9]*|'') echo 'Invalid instance id' >&2; exit 2;; esac
vastai destroy instance "$1" -y
{ date -u '+%Y-%m-%dT%H:%M:%SZ'; vastai show instances; } > "$2.tmp"
mv "$2.tmp" "$2"
