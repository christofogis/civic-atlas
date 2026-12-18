#!/usr/bin/env bash
# Verify senator job-approval figures in Quinnipiac's release PDFs (text via pdftotext -layout).
set -u
sudo apt-get install -y -qq poppler-utils >/dev/null 2>&1
UA="CivicAtlas/1.0 (+https://civic-atlas-cub.pages.dev; verification)"
for u in https://poll.qu.edu/images/polling/pa/pa10072026_pgrx47.pdf https://poll.qu.edu/images/polling/ny/ny09232026_nurk76.pdf https://poll.qu.edu/images/polling/ct/ct09162026_cduc78.pdf; do
  echo "=== $u"; f=/tmp/q.pdf; curl -sL -A "$UA" "$u" -o $f; pdftotext -layout $f /tmp/q.txt
  grep -n -iE "margin of (sampling )?error|from .* through|were surveyed" /tmp/q.txt | head -4
  for n in Fetterman McCormick Schumer Gillibrand Murphy Blumenthal; do
    grep -n -A14 -E "approve or disapprove of the way( [A-Z][a-z.]+)* $n" /tmp/q.txt | grep -E "approve or disapprove|Approve|Disapprove|DK/NA|Tot" | head -5
  done
done
