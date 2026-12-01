#!/usr/bin/env bash
# Sample the AI summaries on a few debates: read the statements (dry run), then write, check and
# rewrite their summaries through the Batch API and print them. Writes nothing to the database.
set -euo pipefail
export SUPABASE_URL=https://fkbzxaoeyrtzviyfzulq.supabase.co
export SUPABASE_SERVICE_ROLE_KEY=sb_publishable_M_uX1gyqB4R-7cqapPLdTQ_D4lbhVdT   # publishable key, read-only by RLS
node scripts/ingest/floor-debates.mjs --dry-run --out /tmp/floor-dry.json \
  --votes "house-119-1-102,senate-119-1-237,house-119-1-145,senate-119-1-411,house-119-1-23,senate-119-1-7" > /tmp/floor-read.log
tail -3 /tmp/floor-read.log
node scripts/ingest/floor-summaries.mjs --from-file /tmp/floor-dry.json --print-only --wait 60
