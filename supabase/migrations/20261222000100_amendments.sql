-- House and Senate amendments (#22), from the Congress.gov API (Library of Congress), as printed there.
-- Written by scripts/ingest/amendments.mjs. Purposes and actions are stored verbatim, never summarized.
create table if not exists amendments (
  congress int not null,
  amendment_type text not null,            -- 'hamdt' | 'samdt'
  number int not null,
  chamber text,                             -- 'house' | 'senate'
  sponsor_bioguide_id text,
  sponsor_name text,
  on_behalf_of_bioguide_id text,            -- a committee or member the sponsor offered it for, as printed
  on_behalf_of_name text,
  cosponsor_count int,
  purpose text,
  description text,
  amended_bill_type text,                   -- lower case, as in bills ('hr', 's', ...)
  amended_bill_number int,
  amended_amendment text,                   -- "S.Amdt. 6883" when it amends another amendment
  submitted_date date,
  proposed_date date,
  latest_action_date date,
  latest_action_text text,
  update_date timestamptz,
  fetched_at timestamptz not null default now(),
  primary key (congress, amendment_type, number)
);
create index if not exists amendments_sponsor_idx on amendments (sponsor_bioguide_id, congress);
create index if not exists amendments_bill_idx on amendments (congress, amended_bill_type, amended_bill_number);
alter table amendments enable row level security;
create policy "public read amendments" on amendments for select using (true);
