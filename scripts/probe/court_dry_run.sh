#!/bin/bash
# Dry run of scripts/ingest/court-opinions.mjs over every opinion OT2023 to now: prints what each
# case reads as (positions, opinions, problems); writes nothing. Args via DOCKETS env if set.
set -e
python3 -m venv /tmp/venv && /tmp/venv/bin/pip install -q pypdf
PYTHON=/tmp/venv/bin/python node scripts/ingest/court-opinions.mjs --dry-run --all --dump-review ${DOCKETS:+--dockets $DOCKETS}
