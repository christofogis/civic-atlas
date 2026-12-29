# Civic Atlas

An "IMDb for politicians": a citizen enters an address and sees who represents them, then
drills into each official's record — votes, sponsored bills, committees, and money — drawn
from primary sources and described in neutral language.

Owner: Chris (christofogis). Solo project. Claude acts as a critical thinking partner, not a
yes-man: flag weak ideas, scope creep, and shortcuts that will cost later.

## Mission (Chris, Dec 17, 2026)
The place people want to visit when they have a political question or something has just happened in politics
(e.g. a veto: what it means, what can happen next, and when). The home page is a summary dashboard of current
events that's easy to follow: what just happened, what's coming up, key dates, each opening the record behind it.
News speed matters: milestones load hourly (Congress.gov API), votes as the clerks post them. The goals and rules
below still apply: the record and the rules, never predictions or judgments.

## Goals (Chris, Nov 25, 2026)
Two goals; every feature should serve at least one. More data sources are not a goal in themselves.
1. **Make politics understandable.** The records are public but hard to follow without daily
   attention or a law degree, and each side describes only the part of a bill that suits it. Show
   the whole picture in plain language: what a bill does in all its parts, what a vote decided, what
   happens next and when.
2. **Hold officials accountable.** One trusted place that logs what each official actually did, with
   dates and primary sources, readable at a glance, so nobody has to wonder about the source's angle.
   Show the record; never judge it.

## Editorial rules (non-negotiable)
- Neutral, descriptive language. No adjectives that judge ("extreme", "bipartisan hero").
- Every fact on a page links to its primary source (Congress.gov, FEC, House/Senate clerks).
- AI-generated text (bill summaries) is labeled as such, links to the official text, and never
  characterizes intent or impact. Prefer CRS summaries from Congress.gov when they exist.
- Floor statements (Chris, Nov 30, 2026): an AI summary may report what a member said on the floor about a
  bill, attributed to them ("Rep. X said…", "X also said…"; "said" only), their own characterizing words in
  quotation marks, nothing about other members, and nothing added. Speeches are chosen by a fixed rule that is the
  same for every party, never for quotability.
- Treat every party and official identically in layout, wording, and data coverage.
- Money (Chris, Dec 1, 2026): donors shown by employer as filed plus the FEC's own PAC categories; no industry
  classification of our own or a third party's. Cross-member money tables are sortable but default to alphabetical
  order. Money is never placed next to a specific vote, and no wording links a donation to a vote. Comparison tool (Chris, Dec 9, 2026): the site never pairs money with a vote or hearing on its own, but a reader may build that comparison (pick a hearing or committee and an employer or PAC); it always shows every member, including zeros, with each member's total and the chamber median for context, and no wording draws a conclusion. Members' personal
  finances (annual disclosures), stage 1 (Chris, Dec 9, 2026): "Annual report filed <date>" with a link to the official
  filing, for every member of both chambers; no itemizing, no totals or net-worth figures until scanned-filing coverage is
  measured by chamber and party.
- Approval polls (Chris, Dec 1, 2026): shown side by side, each with pollster, dates, sample, margin and link; never
  averaged or combined by us. Only pollsters meeting a fixed rule written in Methods (e.g. AAPOR Transparency
  Initiative members), the latest result per pollster within 12 months. Every official's page has the same polling
  block; when no qualifying poll exists it says so. Polls measure opinion, not the record, and are labeled that way.
  (Chris, Dec 6, 2026) Margin and sample shown as the pollster printed them, 'not stated' when absent; every group a
  release reports (adults, RV, LV) is shown.

## Presentation principles (Chris, Dec 10, 2026)
Goal: make the average person want a basic understanding of politics. Evidence and sources: [Methods → "How we present
things"](/methods#presenting). These apply to every page; the editorial rules above still win.
1. Answer first: a page or section opens with what happened, in plain words, before codes, numbers or procedure names.
2. A vote leads with the member's position and a plain topic; the bill number and the clerk's wording go on a second line.
3. One main action per screen; everything else under a short "More" heading.
4. About four items in view at once; detail one tap deeper, chosen by the same rule for every member.
5. Plain words: explain or replace every acronym and legal term at first use; sentences under ~25 words; Spanish
   pages translate record labels too (Sí/No, not Yea/Nay), with the official English one tap away.
6. Every number shows its unit, a comparison (chamber median) and its denominator ("29 of 959").
7. Ask before telling: "how would you have voted?" comes before the result; the result is the recorded vote with its link.
8. Start from the reader's own officials once they've looked up their address.
9. Each fact carries its source on the same line; each AI text carries one plain line saying what it is.
10. Never: urgency, loss framing, social pressure ("most of your neighbors…"), scores or badges about the reader, or
    narrative about who wins or loses.
11. Identical layout, length, order and wording for every party; order alphabetical or by date.
13. Everything is clickable (Chris, Dec 10, 2026): every chart bar, map, tile, count and name opens the records behind it
    (e.g. a funnel stage opens the bill list at that stage); a number that can't be opened says where it comes from.
12. Judge changes by comprehension with real readers (can they say what happened?), never by clicks or time on site.
   Type scale (Chris, Dec 17, 2026): lead 1.125rem, body 1rem, labels 0.875rem, footnotes and sources 0.8125rem (13px,
   the only text under 14px); nothing runs off the screen (scripts/checks/overflow.mjs, screenshots workflow overflow_scan).

## Scope
- **Milestone 1 is federal**: 535 members of Congress, keyed on `bioguide_id`.
- **Decided Nov 24, 2026 (Chris): widen to state and local, eventually, however possible.** Start with
  a California pilot for the 2028 ballot (statewide measures and races), then other states and local
  offices. Each new level needs its own primary sources and must keep the editorial rules: for ballot
  measures, show the official text, the official nonpartisan analysis (e.g. California's Legislative
  Analyst's Office), each side's official arguments unedited, and who is funding each side — never our
  own reading of a measure's effect. Don't start a new level until the federal work it depends on is done.
  **Local pilot: Orange County, CA (Chris, Nov 24, 2026).** Order: county first (Board of Supervisors,
  five districts; elected county officers such as Sheriff, District Attorney, Assessor), then city
  councils (34 cities, each with its own records). Sources: OC Registrar of Voters (ocvote.gov) for
  district boundary files, candidates and certified results; Clerk of the Board (cob.oc.gov) for
  supervisors, agendas and minutes; OC Public Works GIS for city boundaries. State officials come first,
  because a resident's lookup must show every level the same way.
- Photos (Chris, Nov 26, 2026): official portraits only where a data source provides them for a whole
  level: Congress (unitedstates/images) and state officials (Open States photo links, only when hosted on a
  government site: .gov/.us or the legislature's official domain; decided Nov 28, 2026, because campaign and
  caucus photo links made coverage differ by party). In a state legislative chamber where Democrats' and Republicans' photo
  shares differ by more than 20 points (at least 5 members of each), no one there gets a photo (Chris, Nov 28,
  2026; lib/photoBalance.js, rechecked each refresh). No photos for county or city officials anywhere, so every place looks the same; don't
  collect them by hand or ask offices for them. A missing photo just isn't shown.
- Party is shown as a letter badge (D blue, R red, independents and others neutral grey), always with
  the letter, on names only — never as page or section color. One exception (Chris, Nov 24, 2026): the
  map may color districts by the party of the current representative, opt-in and off by default, with a
  legend that gives the letters and says it shows who holds each seat, not vote margins.
  Presidential results (Chris, Dec 2, 2026): the Electoral College maps may shade states (and the county
  dot map may color dots) by the presidential winner, opt-in and off by default, with the party letter and the
  vote margin shown, so a close state doesn't read like a lopsided one.
  Second exception (Chris, Nov 26, 2026): every official's portrait, on every page, is framed in the
  party color with the letter badge in its corner (src/components/Portrait.jsx), and the On the ballot
  seat chart uses the badge colors. The letter is always there, so party never rests on color alone.

## Stack
- Frontend: React + Vite, hosted on Cloudflare Pages (free plan; static assets unlimited).
- Backend: Cloudflare Pages Functions in `/functions` (e.g. `functions/api/lookup.js` →
  `/api/lookup`). Keyed third-party calls (Geocodio) happen here; keys live in the Pages
  project's environment variables, never in GitHub. Free plan: 100k requests/day, 10 ms CPU.
- Ingest jobs run in GitHub Actions, not on the host (see below).
- Database: Supabase (Postgres). Scheduled ingest jobs write to it; the site reads from it.
  The site should not call upstream APIs on every page view.

## Security rules
- No secrets in the repo, ever. `.env` is gitignored; `.env.example` lists names only.
- Server-only secrets never use the `VITE_` prefix (Vite exposes `VITE_*` to the browser).
- No API calls to OpenAI or other keyed services from the browser.
- Google Maps/Places browser keys must be restricted by HTTP referrer in Google Cloud.
- `/api/lookup` requires a Cloudflare Turnstile token once `TURNSTILE_SECRET_KEY` is set in
  Pages; the public site key is `TURNSTILE_SITE_KEY` in `src/lib/config.js`. Set the site key
  first, then the secret, or lookups will be refused.
- Supabase: Row Level Security on every table; the browser gets read-only access via the
  publishable key, which is committed in `src/lib/config.js` by design. The service-role
  key is used only in ingest jobs (GitHub secret).

## Data sources (checked Nov 2026)
- Members, terms, IDs: unitedstates/congress-legislators (public domain; crosswalk of
  bioguide, FEC, GovTrack, etc.)
- Bills, sponsors, cosponsors, CRS summaries: GovInfo Bill Status bulk data (official record
  behind Congress.gov; no key, no rate limit; daily runs read only files modified since the
  last success). Don't page Congress.gov's per-member lists: deep pages take ~8s each.
- Roll-call votes: House Clerk XML and senate.gov XML (no key). The Clerk returns an ordinary
  page, not a 404, past the last roll number. Speaker elections record candidate names.
- Campaign finance: OpenFEC API (~1,000 calls/hour with the `DATA_GOV_API_KEY`; runs weekly). FEC rules bar using
  individual contributor names for solicitation or commercial purposes — display is fine.
- Stock trades: House Clerk FD index ({year}FD.zip) + PTR PDFs (pdftotext -layout), and
  Senate eFD (public-use agreement accepted automatically, authorized by Chris for free,
  non-commercial use). 5 U.S.C. § 13107 bars commercial use of this data other than news
  media dissemination — no paid tiers or paid APIs built on it. Scanned filings: link only.
- Lobbying: LDA.gov REST API (lda.senate.gov retired mid-2026). 25 filings/page; 15 requests/min
  anonymous, 120/min with `LDA_API_KEY`. Bills are read from LD-2 issue text by number only.
  No per-bill dollar amounts (a report's income covers all its issues). Pages must say the Senate
  Office of Public Records can't vouch for data or analyses derived after retrieval.
- Earmarks (deferred): House Appropriations posts a consolidated CPF requests .xlsx per fiscal
  year; appropriations.senate.gov returns "Access Denied" to automated requests. Don't work
  around the block; House-only coverage would break equal treatment of members.
- Orange County agendas: ocagendaext.oc.gov (bosmeetingc upcoming, bosmeetingd past; agenda PDFs) via
  `scripts/data/oc_agendas.py`, twice daily, to `public/data/local/ca-orange-agendas.json`. Items as printed; never summarized.
- Supreme Court (Dec 1, 2026): supremecourt.gov opinion lists (/opinions/slipopinion/{yy}) and opinion PDFs, OT2023 on,
  one request a second (robots.txt Crawl-delay: 1; /rss/, incl. the docket JSON, is disallowed, so it isn't used).
  Preliminary prints map fi/fl ligatures to "f"; `scripts/ingest/court_pdftext.py` (pypdf) fixes the fonts before pdftotext.
  Positions come only from the Court's printed line/headings by fixed rules (`courtParse.mjs`); anything unread is held for review.
- White House notices (Chris, Dec 28, 2026): "Congressional Bill(s) … Signed into Law / Vetoed" pages, found via
  whitehouse.gov's post sitemaps (wp-json is blocked; not used). Bill numbers, action and printed date only, for bills
  already in our record; shown "according to the White House" only until Congress.gov posts the action.
- Address → district: Geocodio `cd` field (free tier 2,500 lookups/day). Results may be stored.
- Do not use: ProPublica Congress API (no new keys issued). Prefer the official sources above
  over third-party aggregators.
- Academic sources (Chris, Dec 2, 2026): when no government source compiles the data (e.g. county presidential
  returns), a published academic dataset is acceptable (e.g. MIT Election Data and Science Lab), cited by name and
  version, with links to each state's own certified results.

## Congress transitions
- The 120th Congress convenes Jan 3, 2027. Several states redrew districts mid-decade; per the
  Census 120th Congress boundary files, lines change in AL, CA, FL, LA, NC, OH, TN, TX and UT
  (Missouri's new plan was not used; see `public/maps/meta.json`, rebuilt by the build-maps workflow). Districts, votes, bills, and committee seats carry a
  `congress` number; terms carry dates (a Senate term spans three Congresses) and map to
  Congresses via the `term_congresses` view. Never assume "current" is fixed. Geocodio's
  `cd` default flips to the 120th on Jan 3, 2027.

## Database
- Schema lives in `supabase/migrations/`. Change it only by adding a new migration file.
- Party is snapshotted on each term and each vote position, so party switches don't
  rewrite history. Clerk wording (`position`, `question`, `result`) is stored verbatim.
- User addresses are never stored.
- Address lookup reads `seat_holders`, not `current_terms`. A `pending_update` seat must be
  shown as "new term began; data updating", never as the current representative — after
  redistricting the previous holder may have represented a different area.

## Ingest jobs (GitHub Actions, `scripts/ingest/`)
- Hourly: votes (:47) and bill milestones from the Congress.gov API (:11, `bill-actions.mjs`).
- Daily: members + committees 4:17am PT, bills 5:23am, trades 5:53am,
  lobbying 6:23am, each again 12 hours later (GitHub sometimes starts schedules hours late;
  the second run also brings evening votes in sooner).
  FEC totals weekly Tue evening, FEC detail (sizes, employers, PACs, outside spending) Wed
  evening (~3 hours, paced under the API limit). Vote and bill stats are recomputed in the database after their jobs.
- Coverage starts with the 118th Congress (2023). Members include anyone who served since then.
- Every run is logged in `ingest_runs` (public); never put secrets in error text.

## Conventions
- Site-wide by default (Chris, Dec 17, 2026): every change applies everywhere it fits, not just the page it was asked
  about. Before finishing, grep for every component, page and style that shows the same thing (e.g. every bill tile:
  home timeline, President's desk, Bills, bill page, member and topic lists) and change them all, or say which were left and why.
- Small, reviewable commits. Explain *why* in commit messages.
- Ingest jobs are idempotent (safe to re-run) and log what they changed.
- No committed build output (`dist/`), logs, zips, or progress files.
- Interface text is bilingual: write English/Spanish pairs where used (`tr("Members", "Miembros")` from
  `src/lib/lang.js`, or `t()` from `useLang()`). Records stay in English as published. Every page is
  bilingual; a new page ships with its Spanish. Long prose pages keep a separate Spanish component
  (`Methods.jsx` / `MethodsEs.jsx`) — change both together.
