-- Stock-trade filings that matched no member (candidates, filers whose name didn't match, former members past the
-- one-year window) used to be dropped with only a console line. Record them so they are counted and can be checked.
-- Rows are written by the trades ingest (service role); the ingest clears a row if the filing is later matched.
create table trade_filings_unmatched (
  filing_id       text primary key,                 -- 'house-<DocID>' or 'senate-<uuid>', as in ptr_filings
  chamber         text not null check (chamber in ('house', 'senate')),
  filer_name      text not null,                    -- as listed by the clerk / eFD
  filed_date      date,
  source_url      text not null,
  detail          text,                             -- the fields the matcher used (surname, state/district or first name)
  first_seen_at   timestamptz not null default now()
);
create index trade_filings_unmatched_chamber_idx on trade_filings_unmatched (chamber, filed_date desc);

alter table trade_filings_unmatched enable row level security;
create policy "public read" on trade_filings_unmatched for select using (true);

-- A short public note on a run (e.g. how many filings matched nobody, or which votes' positions don't add up).
-- Never put secrets in it: ingest_runs is publicly readable.
alter table ingest_runs add column note text;
