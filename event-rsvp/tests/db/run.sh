#!/usr/bin/env bash
# Build a fresh local PostgreSQL database from supabase/migrations and run the attack checks
# as Supabase's public "anon" role (the role every visitor's browser uses).
#
#   PGHOST=/tmp/pgsock PGPORT=5433 bash tests/db/run.sh [migration-cutoff]
#
# Needs a running PostgreSQL 15+ and psql. The optional cutoff (e.g. 20261208130021) applies only
# migrations up to that one, so you can compare Bolt's original schema with the fixed one.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$HERE/../.."
DB=rsvp_test_$$
CUTOFF="${1:-99999999999999}"
P="psql -U ${PGUSER:-postgres} -X -q -v ON_ERROR_STOP=1"
$P -c "CREATE DATABASE $DB" >/dev/null
trap '$P -c "DROP DATABASE IF EXISTS $DB" >/dev/null' EXIT
$P -d $DB -f "$HERE/supabase-roles.sql" >/dev/null
for f in "$ROOT"/supabase/migrations/*.sql; do
  ts=$(basename "$f" | cut -d_ -f1)
  [ "$ts" -le "$CUTOFF" ] || continue
  $P -d $DB -f "$f" >/dev/null 2>&1 || { echo "migration failed: $f"; exit 1; }
  echo "applied $(basename "$f")"
done
echo
echo "# Attacks (should FAIL after the fixes)"
bash "$HERE/attacks.sh" $DB
echo
echo "# Normal app flow as anon (should PASS)"
bash "$HERE/app-flow.sh" $DB
