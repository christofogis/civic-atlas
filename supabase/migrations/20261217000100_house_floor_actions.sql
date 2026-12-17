-- The House Clerk's floor proceedings (clerk.house.gov/floor/YYYYMMDD.xml), as printed, loaded every
-- 15 minutes by scripts/ingest/house-floor.mjs. Used for "On the House floor" and same-day bill milestones.
create table if not exists house_floor_actions (
  unique_id integer primary key,            -- the Clerk's unique-id
  legislative_day date not null,
  congress integer not null,
  session integer not null,
  action_at timestamptz,                    -- action_time for-search, Eastern time
  act_id text,                              -- the Clerk's action code (same codes as Congress.gov House actions)
  item text,                                -- action_item as printed, e.g. "H.R. 185"
  bill_congress integer,
  bill_type text,
  bill_number integer,
  description text not null,                -- action_description, tags removed, words as printed
  vote_roll integer,                        -- roll number when the action links a roll call
  updated_at timestamptz not null default now()
);
create index if not exists house_floor_actions_day on house_floor_actions (legislative_day desc, action_at desc);
create index if not exists house_floor_actions_bill on house_floor_actions (bill_congress, bill_type, bill_number);

-- One row per legislative day: whether it has ended and when the House next meets, as the Clerk printed it.
create table if not exists house_floor_days (
  legislative_day date primary key,
  congress integer not null,
  session integer not null,
  finished boolean not null default false,
  next_convenes timestamptz,
  updated_at timestamptz not null default now()
);

alter table house_floor_actions enable row level security;
alter table house_floor_days enable row level security;
create policy "public read" on house_floor_actions for select using (true);
create policy "public read" on house_floor_days for select using (true);
