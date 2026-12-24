#!/usr/bin/env bash
# The same parts Supabase runs, on this machine only: Postgres, the real sign-in service (supabase/auth) and PostgREST, behind one
# address. No hosted project, no real mail, nothing to pay. Run as root in a throwaway container: backend/dev/stack.sh [folder]
# Needs AUTH_BIN (supabase/auth folder with bin/auth and its migrations) and REST_BIN (postgrest), for example from nixpkgs:
#   nix-build '<nixpkgs>' -A postgrest -A gotrue-supabase --no-out-link
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd); D=${1:-/tmp/dq-stack}; PG=$(ls -d /usr/lib/postgresql/*/bin | tail -1); PORT=54330
SECRET=local-test-secret-that-is-long-enough-000
"$here/dev/stop.sh" "$D" 2>/dev/null || true; rm -rf "$D"; mkdir -p "$D"; chown postgres "$D"
su postgres -c "$PG/initdb -D $D/pg -A trust -U postgres >/dev/null && $PG/pg_ctl -D $D/pg -o '-p $PORT -k $D -c listen_addresses=127.0.0.1 -c fsync=off -c max_connections=120' -l $D/pg.log -w start >/dev/null"
q() { psql -h 127.0.0.1 -p $PORT -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
q <<'SQL'
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
create role supabase_auth_admin login superuser; create schema auth authorization supabase_auth_admin; alter role supabase_auth_admin set search_path = auth;
grant usage on schema auth to anon, authenticated, service_role; create extension if not exists pgcrypto;
SQL
cat > "$D/env" <<ENV
GOTRUE_API_HOST=127.0.0.1
PORT=54332
API_EXTERNAL_URL=http://127.0.0.1:54331/auth/v1
GOTRUE_SITE_URL=http://127.0.0.1:54340/
GOTRUE_URI_ALLOW_LIST=http://127.0.0.1:*/**
GOTRUE_DB_DRIVER=postgres
DATABASE_URL=postgres://supabase_auth_admin@127.0.0.1:$PORT/postgres
GOTRUE_JWT_SECRET=$SECRET
GOTRUE_JWT_EXP=3600
GOTRUE_JWT_AUD=authenticated
GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated
GOTRUE_EXTERNAL_EMAIL_ENABLED=true
GOTRUE_MAILER_AUTOCONFIRM=false
GOTRUE_SMTP_HOST=127.0.0.1
GOTRUE_SMTP_PORT=54335
GOTRUE_SMTP_ADMIN_EMAIL=test@example.com
GOTRUE_SMTP_MAX_FREQUENCY=1ns
GOTRUE_RATE_LIMIT_EMAIL_SENT=10000
GOTRUE_RATE_LIMIT_TOKEN_REFRESH=10000
GOTRUE_RATE_LIMIT_VERIFY=10000
GOTRUE_PASSWORD_MIN_LENGTH=8
GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED=true
GOTRUE_SECURITY_REFRESH_TOKEN_REUSE_INTERVAL=10
GOTRUE_MAILER_URLPATHS_CONFIRMATION=/auth/v1/verify
GOTRUE_MAILER_URLPATHS_RECOVERY=/auth/v1/verify
GOTRUE_MAILER_URLPATHS_EMAIL_CHANGE=/auth/v1/verify
GOTRUE_LOG_LEVEL=warn
ENV
A=$(ls -d "$AUTH_BIN" | tail -1); M=$(find "$A" -type d -name migrations | head -1); [ -n "$M" ] && echo "GOTRUE_DB_MIGRATIONS_PATH=$M" >> "$D/env"
( set -a; . "$D/env"; set +a; cd "$D"; "$A"/bin/auth migrate > "$D/migrate.log" 2>&1; nohup "$A"/bin/auth serve > "$D/auth.log" 2>&1 & echo $! > "$D/auth.pid" )
for f in "$here"/supabase/migrations/*.sql; do q -f "$f"; done
q -c "grant usage on schema public to anon, authenticated, service_role"
cat > "$D/rest.conf" <<ENV
db-uri = "postgres://authenticator@127.0.0.1:$PORT/postgres"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "$SECRET"
jwt-aud = "authenticated"
server-port = 54333
server-host = "127.0.0.1"
db-pool = 30
ENV
nohup "$REST_BIN" "$D/rest.conf" > "$D/rest.log" 2>&1 & echo $! > "$D/rest.pid"
nohup node "$here/dev/gateway.mjs" "$D" > "$D/gate.log" 2>&1 & echo $! > "$D/gate.pid"
for i in $(seq 40); do curl -sf http://127.0.0.1:54331/auth/v1/health >/dev/null && curl -s -o /dev/null http://127.0.0.1:54333/ && { echo "ready http://127.0.0.1:54331"; exit 0; }; sleep .25; done; echo "did not start, see $D/*.log"; exit 1
