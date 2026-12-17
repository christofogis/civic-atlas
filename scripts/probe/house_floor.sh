#!/usr/bin/env bash
# Is the House Clerk's floor-proceedings XML usable for same-day milestones? Prints robots.txt, today's
# and Dec 16-17 2026 files (veto message on H.R. 185, override vote), headers, and the element names.
set -u
UA="CivicAtlas/1.0 (+https://civic-atlas-cub.pages.dev; probe)"
echo "== robots.txt"; curl -s -A "$UA" https://clerk.house.gov/robots.txt | head -40
for d in 20261216 20261217 $(TZ=America/New_York date +%Y%m%d); do
  echo; echo "== $d headers"; curl -sI -A "$UA" "https://clerk.house.gov/floor/$d.xml" | grep -iE "^HTTP|content-type|last-modified|cache-control|etag|date:"
  f=/tmp/floor-$d.xml; curl -s -A "$UA" "https://clerk.house.gov/floor/$d.xml" -o $f
  echo "bytes: $(wc -c < $f)"; echo "elements:"; grep -oE "<[a-z_]+" $f | sort | uniq -c | sort -rn | head -20
  echo "-- first 2 floor actions"; awk '/<floor_action /{n++} n>=1 && n<=2' $f | head -30
  echo "-- veto/override/passed lines"; grep -iE "veto|objections of the president|on passage|passed|PRESIDENT" $f | head -20
  echo "-- an action with a bill reference"; grep -B2 -A8 "<action_item" $f | head -30
done
echo; echo "== Terms page"; curl -s -A "$UA" https://clerk.house.gov/TermsOfService | sed 's/<[^>]*>/ /g' | tr -s ' \n' | grep -ioE ".{0,200}(automat|scrap|crawl|xml|data).{0,200}" | head -10
