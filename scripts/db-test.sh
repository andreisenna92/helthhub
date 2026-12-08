#!/usr/bin/env bash
# Aplica todas as migrations num Postgres limpo e roda os testes pgTAP.
# Uso local:  DATABASE_URL=postgres://postgres@localhost:5432/postgres npm run test:db
# No CI, o workflow sobe um Postgres e define DATABASE_URL.
set -euo pipefail

: "${DATABASE_URL:?Defina DATABASE_URL apontando para um Postgres de teste (nunca o de produção).}"
DB_NAME="healthhub_test_$$"
ADMIN_URL="$DATABASE_URL"
TEST_URL="${DATABASE_URL%/*}/$DB_NAME"

cleanup() { psql "$ADMIN_URL" -qc "drop database if exists $DB_NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT

psql "$ADMIN_URL" -qc "create database $DB_NAME" >/dev/null
# Stubs mínimos do Supabase (schemas e papéis que existem no projeto real).
psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f supabase/tests/_supabase_stubs.sql >/dev/null

for f in supabase/migrations/*.sql; do
  psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null
done

status=0
for t in supabase/tests/*.test.sql; do
  out=$(psql "$TEST_URL" -q -X -t -A -v ON_ERROR_STOP=1 -f "$t" 2>&1) || status=1
  echo "# $t"
  echo "$out"
  if echo "$out" | grep -qE '^not ok|Looks like|ERROR'; then status=1; fi
done
exit $status
