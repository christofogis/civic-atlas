-- District and state offices of current members of Congress, as listed in
-- unitedstates/congress-legislators (legislators-district-offices.yaml; public domain). Shown on the
-- member page's "Your say" block next to the Washington office the terms table already has.
-- A member without rows simply has none listed in the source; nothing is filled in by us.
create table member_offices (
  bioguide_id  text not null references members on delete cascade,
  office_id    text not null,              -- the source's id, e.g. 'P000197-san_francisco'
  address      text,
  suite        text,
  building     text,
  city         text,
  state        char(2),
  zip          text,
  phone        text,
  fax          text,
  hours        text,
  latitude     numeric(9, 6),
  longitude    numeric(9, 6),
  updated_at   timestamptz not null default now(),
  primary key (bioguide_id, office_id)
);

comment on table member_offices is
  'Local offices of members, from congress-legislators legislators-district-offices.yaml. Verbatim; replaced as the source changes.';

alter table member_offices enable row level security;
create policy "public read" on member_offices for select using (true);

create trigger member_offices_updated_at before update on member_offices
  for each row execute function set_updated_at();
