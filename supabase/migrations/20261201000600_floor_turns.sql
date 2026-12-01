-- "Their words and their votes" (member pages): a lightweight index of every member's speaking
-- turns in the debate before each passage-type roll call (passage, suspend-and-pass, adoption,
-- concur, veto override, conference report), 119th Congress on. A turn is indexed when it is on the
-- measure and has at least 100 words besides address and procedure (the same rule as the opening
-- statements in floor_statements). Only where it is, its length and its opening words as printed;
-- no summaries. Source: GovInfo CREC (public domain). Written by scripts/ingest/floor-debates.mjs;
-- described on /methods#words-and-votes.

-- Progress: one row per passage-type vote read for the index (the turn index has its own, since it
-- also reads conference-report votes, which the opening-statement section does not).
create table floor_turn_votes (
  vote_id     text primary key references votes on delete cascade,
  congress    smallint not null,
  bill_type   text not null,
  number      integer not null,
  chamber     text not null check (chamber in ('house', 'senate')),
  vote_date   date not null,               -- Eastern time
  status      text not null check (status in ('found', 'none', 'waiting')),
  turns       integer not null default 0,
  checked_at  timestamptz not null default now()
);

create table floor_turns (
  granule_id        text not null,          -- Record article, e.g. 'CREC-2025-05-21-pt2-PgH2235-2'
  seq               smallint not null,      -- the turn's place among the article's turns
  congress          smallint not null,
  bill_type         text not null,
  number            integer not null,
  vote_id           text not null references floor_turn_votes on delete cascade,   -- the vote whose debate it was read for
  chamber           text not null check (chamber in ('house', 'senate')),
  bioguide_id       text not null references members,
  party             text,                   -- the letter GovInfo's Record metadata gives the speaker
  printed_name      text not null,          -- as printed, e.g. 'Mr. BOYLE of Pennsylvania'
  record_date       date not null,
  page              text,                   -- page where the turn starts, e.g. 'H2236'
  source_url        text not null,          -- govinfo details page for the article
  pdf_url           text not null,
  word_count        integer not null,
  substantive_words integer not null,
  excerpt           text not null,          -- first ~300 characters as printed
  created_at        timestamptz not null default now(),
  primary key (granule_id, seq, congress, bill_type, number)
);
-- Member pages read one member's turns, newest first.
create index floor_turns_member_idx on floor_turns (bioguide_id, record_date desc);
create index floor_turns_bill_idx on floor_turns (congress, bill_type, number);
create index floor_turns_vote_idx on floor_turns (vote_id);

alter table floor_turn_votes enable row level security;
alter table floor_turns enable row level security;
create policy "public read" on floor_turn_votes for select using (true);
create policy "public read" on floor_turns for select using (true);
-- No insert/update/delete policies: only the service role (ingest jobs) writes.
