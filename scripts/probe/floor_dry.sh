#!/usr/bin/env bash
# Dry run of the floor-debates reader on well-known 119th Congress measures. Reads the database
# with the public read-only key (the tables it reads are public); writes nothing.
set -euo pipefail
export SUPABASE_URL=https://fkbzxaoeyrtzviyfzulq.supabase.co
export SUPABASE_READ_KEY=sb_publishable_M_uX1gyqB4R-7cqapPLdTQ_D4lbhVdT   # the public publishable key (read-only under RLS)
node scripts/ingest/floor-debates.mjs --dry-run --out /tmp/floor-dry.json \
  --bills "${FLOOR_BILLS:-119-hr-1,119-hr-22,119-s-5,119-hjres-35,119-hr-3633,119-s-1582,119-sjres-13,119-hr-4,119-hr-5371,119-s-1071,119-hr-29}"
