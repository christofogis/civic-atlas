-- "What each side said on the floor": for each recorded passage (or adoption) vote on a bill or
-- joint/concurrent resolution, the debate before it in the Congressional Record and one opening
-- statement per party, chosen by a fixed rule (scripts/ingest/floorRecord.mjs, selectStatements;
-- described on /methods#floor-statements). Source: GovInfo CREC (public domain). Written by
-- scripts/ingest/floor-debates.mjs; AI summaries by scripts/ingest/floor-summaries.mjs.

-- One row per passage vote read: whether its debate was found, the Record days read, and the sides
-- shown: D and R always (each gets a statement or a "no member spoke" line), and any other party on
-- the roll call (Independents) only when one of its members made a statement in the debate.
create table floor_debates (
  vote_id        text primary key references votes on delete cascade,
  congress       smallint not null,
  bill_type      text not null,
  number         integer not null,
  chamber        text not null check (chamber in ('house', 'senate')),
  vote_date      date not null,            -- Eastern time
  question       text not null,            -- as the clerk worded it
  status         text not null check (status in ('found', 'none', 'waiting')),
  sides          text[] not null default '{}',   -- party letters shown, e.g. {D,R} or {D,I,R}
  window_start   date,                     -- first Record day read for the debate
  window_end     date,                     -- last Record day read (the roll call's day)
  debate_granule text,                     -- House: the debate's Record article
  notes          text,
  checked_at     timestamptz not null default now()
);
create index floor_debates_bill_idx on floor_debates (congress, bill_type, number);

-- The selected statements, whole and as printed. party: the letter GovInfo's Record metadata gives
-- the speaker (D, R, I, ...).
create table floor_statements (
  vote_id       text not null references floor_debates on delete cascade,
  party         text not null,
  congress      smallint not null,
  bill_type     text not null,
  number        integer not null,
  chamber       text not null check (chamber in ('house', 'senate')),
  bioguide_id   text not null references members,
  printed_name  text not null,            -- as printed, e.g. 'Mr. BOYLE of Pennsylvania'
  speaker_name  text,                     -- GovInfo's full name, e.g. 'Brendan F. Boyle'
  last_name     text,
  state         text,
  record_date   date not null,
  granule_id    text not null,            -- e.g. 'CREC-2025-05-21-pt2-PgH2235-2'
  granule_title text,
  page          text,                     -- page where the statement starts, e.g. 'H2236'
  source_url    text not null,            -- govinfo details page for the article
  pdf_url       text not null,
  text          text not null,
  text_hash     text not null,            -- sha256 (hex) of text
  word_count    integer not null,
  selected_by   text not null check (selected_by in ('manager', 'first')),
  created_at    timestamptz not null default now(),
  primary key (vote_id, party)
);
create index floor_statements_bill_idx on floor_statements (congress, bill_type, number);
create index floor_statements_member_idx on floor_statements (bioguide_id);

-- AI summaries (2-3 attributed sentences, English and Spanish). Same review flow as
-- bill_plain_summaries: checked against the statement by a second request; a flagged one is
-- rewritten once; flagged twice it is held and never shown. Kept apart from floor_statements (no
-- cascade), so re-reading a debate keeps a summary whose statement text didn't change.
create table floor_statement_summaries (
  vote_id      text not null,
  party        text not null,
  source_hash  text not null,             -- sha256 (hex) of floor_statements.text when summarized
  summary_en   text not null,
  summary_es   text not null,
  model        text not null,
  batch_id     text,
  status       text not null default 'unchecked' check (status in ('unchecked', 'passed', 'flagged', 'held')),
  attempts     smallint not null default 1,
  check_notes  jsonb,
  check_model  text,
  published    boolean not null default false,
  created_at   timestamptz not null default now(),
  primary key (vote_id, party),
  constraint published_only_if_passed check (not published or status = 'passed')
);

alter table floor_debates enable row level security;
alter table floor_statements enable row level security;
alter table floor_statement_summaries enable row level security;
create policy "public read" on floor_debates for select using (true);
create policy "public read" on floor_statements for select using (true);
-- A summary is shown only once it passed its check, and only while it still describes the
-- statement stored (same text hash).
create policy "public read when published and current" on floor_statement_summaries for select using (
  published and exists (
    select 1 from floor_statements s
    where s.vote_id = floor_statement_summaries.vote_id and s.party = floor_statement_summaries.party
      and s.text_hash = floor_statement_summaries.source_hash
  )
);
-- No insert/update/delete policies: only the service role (ingest jobs) writes.
