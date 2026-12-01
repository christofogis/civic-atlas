#!/usr/bin/env bash
# Dry run with every candidate article and turn printed, for checking the floor-debates rule on
# a few votes. Public read-only key; writes nothing.
set -euo pipefail
export SUPABASE_URL=https://fkbzxaoeyrtzviyfzulq.supabase.co
export SUPABASE_READ_KEY=sb_publishable_M_uX1gyqB4R-7cqapPLdTQ_D4lbhVdT   # the public publishable key (read-only under RLS)
node scripts/ingest/floor-debates.mjs --dry-run --explain \
  --votes "${FLOOR_VOTES:-house-119-1-199,senate-119-1-318,senate-119-1-411,senate-119-1-237,senate-119-1-372}"
