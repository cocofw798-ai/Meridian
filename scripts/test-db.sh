#!/usr/bin/env bash
# Runs the database migrations and security tests against a throwaway
# PostgreSQL database.
#
#   DATABASE_URL=postgres://user:pass@host:5432/postgres ./scripts/test-db.sh
#
# The target must be an EMPTY scratch database (CI service container or local
# server). It installs a stub of Supabase's auth schema first, so NEVER point
# this at a real Supabase project. For Supabase, paste
# supabase/tests/security_tests.sql into the SQL Editor instead.
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to an empty scratch PostgreSQL database}"
cd "$(dirname "$0")/.."

PSQL=(psql "$DATABASE_URL" --no-psqlrc --quiet --set ON_ERROR_STOP=1)

echo "==> Installing local Supabase stub"
"${PSQL[@]}" -f supabase/tests/local/supabase_stub.sql

for f in supabase/migrations/*.sql; do
  echo "==> Applying $f"
  "${PSQL[@]}" --single-transaction -f "$f"
done

echo "==> Running security tests"
"${PSQL[@]}" -f supabase/tests/security_tests.sql 2>&1 | tee /dev/stderr | grep -q "ALL SECURITY TESTS PASSED"
echo "==> Database security tests passed"
