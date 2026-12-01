#!/bin/bash
# Dry run of scripts/ingest/court-opinions.mjs: prints what each case reads as (positions, opinions,
# problems); writes nothing. Dockets listed in scripts/probe/court_dry_run.dockets (one line,
# comma-separated) limit it; without that file it reads every opinion OT2023 to now.
set -e
python3 -m venv /tmp/venv && /tmp/venv/bin/pip install -q pypdf
D=$(cat scripts/probe/court_dry_run.dockets 2>/dev/null | tr -d ' \n' || true)
PYTHON=/tmp/venv/bin/python node scripts/ingest/court-opinions.mjs --dry-run --all --dump-review --verbose ${D:+--dockets $D}
