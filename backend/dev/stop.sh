#!/usr/bin/env bash
# Stops only what stack.sh started in this folder.
D=${1:-/tmp/dq-stack}; for p in gate rest auth; do [ -f "$D/$p.pid" ] && kill "$(cat "$D/$p.pid")" 2>/dev/null; done
[ -d "$D/pg" ] && su postgres -c "$(ls -d /usr/lib/postgresql/*/bin | tail -1)/pg_ctl -D $D/pg -m immediate stop" >/dev/null 2>&1; true
