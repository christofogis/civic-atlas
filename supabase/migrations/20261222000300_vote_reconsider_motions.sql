-- Motions to reconsider a Senate roll call, as recorded in a bill's actions (#19). Written by
-- scripts/ingest/bill-actions.mjs; the senator's name as printed, matched to a member where only one
-- senator then serving has that surname (and state, when printed).
create table if not exists vote_reconsider_motions (
  congress int not null,
  session int not null,
  roll_number int not null,
  senator_printed text not null,
  bioguide_id text,
  action_date date not null,
  action_text text not null,
  bill_type text not null,
  bill_number int not null,
  primary key (congress, session, roll_number, senator_printed, action_date)
);
alter table vote_reconsider_motions enable row level security;
create policy "public read vote_reconsider_motions" on vote_reconsider_motions for select using (true);
