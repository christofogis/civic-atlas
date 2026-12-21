-- Nominees in group ("en bloc") Senate confirmation votes (#55). One row per position in a nomination
-- (PN number with its partition), from the Congress.gov API nomination endpoint, as printed there.
-- Written by scripts/ingest/nomination-parts.mjs; read by the en bloc nominations view below.
create table if not exists nomination_parts (
  congress int not null,
  document_name text not null,          -- "PN1479-14", as the Senate's vote question prints it
  ordinal int not null,                 -- the position's ordinal within the nomination
  position_title text,
  organization text,
  nominee_count int,
  nominees jsonb not null default '[]', -- [{first, middle, last, suffix, state}] when the API lists them
  description text,
  received_date date,
  fetched_at timestamptz not null default now(),
  primary key (congress, document_name, ordinal)
);
alter table nomination_parts enable row level security;
create policy "public read nomination_parts" on nomination_parts for select using (true);

-- Each nomination in a group vote, with the vote it was decided in and how many nominations that vote covered.
create or replace view nominations_en_bloc with (security_invoker = true) as
with v as (
  select vote_id, congress, voted_at, result, yea_total, nay_total, source_url, question,
         regexp_split_to_array(regexp_replace(question, '^On the Nomination\s+', ''), '\s+and\s+') as pns
  from votes
  where chamber = 'senate' and question ~ '^On the Nomination PN\S+ and PN'
)
select v.congress, pn as document_name, v.vote_id, v.voted_at, v.result, v.yea_total, v.nay_total, v.source_url,
       cardinality(v.pns) as group_size
from v, unnest(v.pns) as pn;
