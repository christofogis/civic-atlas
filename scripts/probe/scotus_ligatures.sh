#!/bin/bash
# Runs scotus_ligatures.py with pypdf available (the runner's default Python has no pip packages).
set -e
python3 -m pip --version || true
python3 -m venv /tmp/venv && /tmp/venv/bin/pip install -q pypdf && /tmp/venv/bin/python scripts/probe/scotus_ligatures.py
