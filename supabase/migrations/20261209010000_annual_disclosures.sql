-- Members' annual financial disclosure reports, stage 1: which reports are on file, when, and a link to the
-- official filing. No figures from the reports (CLAUDE.md, Money; Chris, Dec 9, 2026).
-- Sources: House Clerk {year}FD.xml index (FilingType O annual, A amendment, H new filer, T termination);
-- Senate eFD search, report type "annual" (which also lists amendments and terminations).
-- Use is limited by 5 U.S.C. § 13107 (no commercial use other than news media dissemination to the public;
-- no use for credit ratings or soliciting money). Same rule as ptr_filings.
-- Written by the disclosures ingest (service role); the browser only reads.

create table annual_disclosures (
  filing_id      text primary key,          -- 'house-<DocID>' or 'senate-<uuid>', as in ptr_filings
  chamber        text not null check (chamber in ('house', 'senate')),
  bioguide_id    text not null references members,
  filer_name     text not null,             -- as listed by the clerk / eFD
  report_year    smallint,                  -- calendar year the report covers: the House index's Year, the Senate's "CY ####"
  filing_kind    text not null check (filing_kind in ('annual', 'amendment', 'new_filer', 'termination')),
  type_code      text,                      -- House FilingType letter (O, A, H, T); null for the Senate
  type_printed   text not null,             -- House: the clerk's name for the type; Senate: the report title as listed
  filed_date     date not null,
  source_url     text not null,             -- the filing itself (House PDF; Senate report page or scanned copy)
  fetched_at     timestamptz not null default now()
);
create index annual_disclosures_member_idx on annual_disclosures (bioguide_id, filed_date desc);

-- Filings that matched no member (staff, candidates, former members past the one-year window, names that didn't
-- match), recorded so they are counted and can be checked. Cleared when a later run matches them.
create table disclosure_filings_unmatched (
  filing_id      text primary key,
  chamber        text not null check (chamber in ('house', 'senate')),
  filer_name     text not null,
  report_year    smallint,
  filing_kind    text not null,
  filed_date     date,
  source_url     text not null,
  detail         text,                      -- the fields the matcher used
  first_seen_at  timestamptz not null default now()
);
create index disclosure_filings_unmatched_chamber_idx on disclosure_filings_unmatched (chamber, filed_date desc);

alter table annual_disclosures enable row level security;
create policy "public read" on annual_disclosures for select using (true);
alter table disclosure_filings_unmatched enable row level security;
create policy "public read" on disclosure_filings_unmatched for select using (true);
