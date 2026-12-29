-- White House notices of bills signed or vetoed (#90, Chris approved Dec 28, 2026). Congress.gov can
-- take days to post a signature; the White House posts "Congressional Bill(s) … Signed into Law" or
-- "… Vetoed" the same day. Pages use a notice only while Congress.gov hasn't posted that action, and
-- label it as the White House's. Only the date, the action, the bill and the link are kept; the
-- notices' own descriptions of each bill are not stored or shown.
create table if not exists white_house_notices (
  congress int not null,
  bill_type text not null,         -- hr, s, hjres, sjres (as in bills)
  number int not null,
  action text not null check (action in ('signed', 'vetoed')),
  action_date date not null,       -- the date printed in the notice ("On Monday, December 28, 2026, …")
  url text not null,
  retrieved_at timestamptz not null default now(),
  primary key (congress, bill_type, number, action)
);
alter table white_house_notices enable row level security;
create policy "public read white_house_notices" on white_house_notices for select using (true);
