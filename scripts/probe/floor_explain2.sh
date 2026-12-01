#!/usr/bin/env bash
# Dry run with every candidate article and turn printed, for checking the floor-debates rule on
# a few votes. Public read-only key; writes nothing.
set -euo pipefail
export SUPABASE_URL=https://fkbzxaoeyrtzviyfzulq.supabase.co
export SUPABASE_SERVICE_ROLE_KEY=sb_publishable_M_uX1gyqB4R-7cqapPLdTQ_D4lbhVdT   # publishable key, read-only by RLS
node scripts/ingest/floor-debates.mjs --dry-run --explain \
  --votes "${FLOOR_VOTES:-house-119-1-8,house-119-1-111,house-119-1-123,house-119-1-36,house-119-1-99}"
