#!/usr/bin/env bash
# Regenerates src/lib/database.types.ts from a scratch database that already
# has the migrations applied (run ./scripts/test-db.sh against it first).
#   DATABASE_URL=postgres://... ./scripts/gen-types.sh
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to the scratch database used by test-db.sh}"
cd "$(dirname "$0")/.."
npx --yes supabase@3.5.0 gen types typescript --remote="$DATABASE_URL" --schema public </dev/null > src/lib/database.types.ts
