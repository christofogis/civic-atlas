-- State legislative floor votes (#50), California first, from the Legislative Counsel's bulk export
-- (pubinfo). Written by scripts/ingest/ca_floor_votes.py. Tallies, motions and printed names as recorded.
create table if not exists state_floor_votes (
  vote_key text primary key,             -- "<bill_id>|<location>|<vote date-time>|<seq>"
  state text not null,
  session text not null,                 -- "20252026"
  bill_id text not null,                 -- "202520260SB895"
  bill_label text not null,              -- "SB 895"
  house text not null,                   -- 'assembly' | 'senate'
  voted_at timestamp not null,           -- as recorded (Pacific time, no zone in the source)
  motion text,
  ayes int not null,
  noes int not null,
  not_voting int not null,
  result text,
  subject text                           -- the bill's subject line at its latest version, as printed
);
create index if not exists state_floor_votes_date_idx on state_floor_votes (state, house, voted_at desc);
create table if not exists state_floor_positions (
  vote_key text not null references state_floor_votes (vote_key) on delete cascade,
  printed_name text not null,            -- the member's name as printed on the roll call
  district text,                         -- "AD70" / "SD11", from the session's legislator table
  party text,
  vote text not null,                    -- 'AYE' | 'NOE' | 'ABS'
  primary key (vote_key, printed_name)
);
create index if not exists state_floor_positions_member_idx on state_floor_positions (district, printed_name);
alter table state_floor_votes enable row level security;
alter table state_floor_positions enable row level security;
create policy "public read state_floor_votes" on state_floor_votes for select using (true);
create policy "public read state_floor_positions" on state_floor_positions for select using (true);
