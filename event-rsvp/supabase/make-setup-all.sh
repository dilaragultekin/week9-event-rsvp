#!/usr/bin/env bash
# Concatenate supabase/migrations/*.sql (in filename order) into supabase/setup-all.sql.
cd "$(dirname "$0")"
{ echo "-- setup-all.sql: every file in supabase/migrations/, in order, for pasting into the Supabase SQL Editor."
  echo "-- Generated; do not edit by hand. Re-create with:  bash supabase/make-setup-all.sh"
  for f in migrations/*.sql; do echo; echo "-- ============ $(basename "$f") ============"; cat "$f"; done
} > setup-all.sql
