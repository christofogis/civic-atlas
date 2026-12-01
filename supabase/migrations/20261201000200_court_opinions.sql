-- Supreme Court rulings: every opinion on the Court's opinion lists (supremecourt.gov,
-- /opinions/slipopinion/{term}) from October Term 2023 on, read from the Court's own PDFs by
-- scripts/ingest/court-opinions.mjs (parsing rules in scripts/ingest/courtParse.mjs; described on
-- /methods#court). AI summaries are written by scripts/ingest/court-summaries.mjs and shown only
-- after a second check against the Court's text. Orders lists are not included.

-- One row per case as the opinion list shows it. Text fields are verbatim from the Court.
create table court_cases (
  term              smallint not null,           -- October Term, e.g. 2024
  docket            text not null,               -- as listed, e.g. '23-1122' or '24A884'
  list_number       smallint,                    -- the list's "R-" number
  case_name         text not null,               -- as listed
  decided           date not null,
  argued            date,                        -- from "Argued <date>—Decided <date>"; null if not argued
  author_initials   text,                        -- the list's "J." column ('PC' = per curiam)
  per_curiam        boolean not null,
  citation          text,                        -- as listed, e.g. '603 U.S. 799'
  pdf_url           text not null,               -- the PDF the list links to
  list_summary      text,                        -- the one-sentence summary the list shows for the case
  proceeding        text,                        -- e.g. 'on writ of certiorari to the united states court of appeals for the fifth circuit'
  opinion_line      text,                        -- who wrote and who joined, verbatim (per curiam: its headings and noted votes)
  syllabus          text,                        -- prepared by the Reporter of Decisions; not part of the opinion
  syllabus_hash     text,                        -- sha256 (hex) of syllabus
  disposition       text,                        -- as the syllabus states it, e.g. 'reversed and remanded'
  constitution_refs text[] not null default '{}', -- /constitution anchors the syllabus names, e.g. {amend1,art1-s8}
  vote_majority     smallint,
  vote_dissent      smallint,
  vote_partial      smallint,                    -- concurring in part and dissenting in part
  parse_status      text not null check (parse_status in ('ok', 'review')),
  parse_notes       jsonb,                       -- what couldn't be read (status 'review')
  pdf_hash          text not null,
  fetched_at        timestamptz not null default now(),
  primary key (term, docket)
);
create index court_cases_decided_idx on court_cases (decided desc);

-- Each justice's position in each case (parse_status 'ok' only), from the opinion line.
create table court_positions (
  term      smallint not null,
  docket    text not null,
  justice   text not null,                       -- surname key, e.g. 'barrett' (public/data/justices.json)
  position  text not null check (position in ('majority', 'concurring', 'concurring_in_judgment', 'concurring_dissenting', 'dissenting', 'no_part')),
  wrote_court_opinion  boolean not null default false,
  joined_court_opinion boolean not null default false,
  detail    text,                                -- limits as printed, e.g. 'joined the Court's opinion except as to Part III–C'
  primary key (term, docket, justice),
  foreign key (term, docket) references court_cases on delete cascade
);
create index court_positions_justice_idx on court_positions (justice);

-- The opinions in each case, in printed order: seq 1 is the Court's opinion (or per curiam).
create table court_opinions (
  term       smallint not null,
  docket     text not null,
  seq        smallint not null,
  kind       text not null check (kind in ('court', 'per_curiam', 'concurrence', 'concur_judgment', 'concur_part',
               'concur_part_judgment', 'concur_dissent_in_part', 'dissent', 'statement')),
  heading    text not null,                       -- as printed
  authors    text[] not null default '{}',        -- surname keys; empty for a per curiam
  joined_by  jsonb not null default '[]',         -- [{justice, limit}], from the heading
  word_count integer not null,
  text_hash  text not null,                       -- sha256 (hex) of the opinion's text
  primary key (term, docket, seq),
  foreign key (term, docket) references court_cases on delete cascade
);
create index court_opinions_authors_idx on court_opinions using gin (authors);

-- The opinions' text, for the summary job only (the site links the Court's PDF).
create table court_opinion_texts (
  term   smallint not null,
  docket text not null,
  seq    smallint not null,
  text   text not null,
  primary key (term, docket, seq),
  foreign key (term, docket, seq) references court_opinions on delete cascade
);

-- AI summary of the case (question, decision, reasoning as stated, what happens next), English and
-- Spanish, from the syllabus (or, without one, the per curiam opinion). Same review flow as the
-- bill and floor summaries: checked by a second request; flagged once, rewritten once; flagged
-- twice, held and never shown.
create table court_case_summaries (
  term         smallint not null,
  docket       text not null,
  source       text not null check (source in ('syllabus', 'opinion')),
  source_hash  text not null,
  question_en  text not null,
  decision_en  text not null,
  reasoning_en text not null,
  next_en      text not null,
  question_es  text not null,
  decision_es  text not null,
  reasoning_es text not null,
  next_es      text not null,
  model        text not null,
  batch_id     text,
  status       text not null default 'unchecked' check (status in ('unchecked', 'passed', 'flagged', 'held')),
  attempts     smallint not null default 1,
  check_notes  jsonb,
  check_model  text,
  published    boolean not null default false,
  created_at   timestamptz not null default now(),
  primary key (term, docket),
  constraint published_only_if_passed check (not published or status = 'passed')
);

-- AI summary of each opinion (the Court's and each separate one), attributed to its author(s),
-- from that opinion's own text. Same length range for every opinion.
create table court_opinion_summaries (
  term         smallint not null,
  docket       text not null,
  seq          smallint not null,
  source_hash  text not null,                     -- court_opinions.text_hash when summarized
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
  primary key (term, docket, seq),
  constraint published_only_if_passed check (not published or status = 'passed')
);

alter table court_cases enable row level security;
alter table court_positions enable row level security;
alter table court_opinions enable row level security;
alter table court_opinion_texts enable row level security;
alter table court_case_summaries enable row level security;
alter table court_opinion_summaries enable row level security;
create policy "public read" on court_cases for select using (true);
create policy "public read" on court_positions for select using (true);
create policy "public read" on court_opinions for select using (true);
-- court_opinion_texts: no policy; only the service role (ingest jobs) reads it.
-- A summary is shown only once it passed its check, and only while it still describes the text stored.
create policy "public read when published and current" on court_case_summaries for select using (
  published and exists (
    select 1 from court_cases c
    where c.term = court_case_summaries.term and c.docket = court_case_summaries.docket
      and (
        (court_case_summaries.source = 'syllabus' and c.syllabus_hash = court_case_summaries.source_hash)
        or (court_case_summaries.source = 'opinion' and exists (
          select 1 from court_opinions o where o.term = c.term and o.docket = c.docket and o.seq = 1
            and o.text_hash = court_case_summaries.source_hash))
      )
  )
);
create policy "public read when published and current" on court_opinion_summaries for select using (
  published and exists (
    select 1 from court_opinions o
    where o.term = court_opinion_summaries.term and o.docket = court_opinion_summaries.docket
      and o.seq = court_opinion_summaries.seq and o.text_hash = court_opinion_summaries.source_hash
  )
);
-- No insert/update/delete policies: only the service role (ingest jobs) writes.
