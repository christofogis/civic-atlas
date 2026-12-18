#!/usr/bin/env bash
# Verify senator job-approval figures in Quinnipiac's release PDFs (text via pdftotext -layout).
set -u
sudo apt-get install -y -qq poppler-utils >/dev/null 2>&1
UA="CivicAtlas/1.0 (+https://civic-atlas-cub.pages.dev; verification)"
for u in https://poll.qu.edu/images/polling/pa/pa10072026_pgrx47.pdf https://poll.qu.edu/images/polling/ny/ny09232026_nurk76.pdf https://poll.qu.edu/images/polling/ct/ct09162026_cduc78.pdf; do
  echo "=== $u"; f=/tmp/q.pdf; curl -sL -A "$UA" "$u" -o $f; pdftotext -layout $f /tmp/q.txt
  grep -n -iE "interviewed|margin of sampling error|likely voters" /tmp/q.txt | head -6
  grep -n -i -A8 "handling .* job as United States Senator" /tmp/q.txt | grep -E "Senator|Approve|Disapprove|DK/NA" | head -24
done
