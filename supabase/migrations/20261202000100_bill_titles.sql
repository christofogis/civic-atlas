-- Every title of every bill, as published in GovInfo Bill Status (official titles as introduced
-- and amended, short titles as introduced/reported/passed/enacted, popular titles, the display
-- title), so search finds a bill by any of its names. `acronyms` holds initials derived from the
-- short, popular and name-like display titles by the fixed rule in lib/billTitles.js (e.g. "BAAJA"
-- for the "Bipartisan American Affordability and Jobs Act of 2026"); nothing is entered by hand.
-- Written by scripts/ingest/bills.mjs (every run for changed files; --titles re-reads all files).
create table bill_titles (
  congress    smallint not null,
  bill_type   text not null,
  number      integer not null,
  seq         smallint not null,    -- order in the Bill Status file
  title_type  text not null,        -- as published, e.g. "Short Titles as Passed Senate"
  title       text not null,        -- as published
  chamber     text,                 -- chamberName as published (null when the file gives none)
  version     text,                 -- billTextVersionName as published
  acronyms    text,                 -- derived initials, space-separated, upper case; null if none
  search      tsvector generated always as (to_tsvector('english', coalesce(acronyms, '') || ' ' || title)) stored,
  primary key (congress, bill_type, number, seq)
);
create index bill_titles_search_idx on bill_titles using gin (search);

alter table bill_titles enable row level security;
create policy "public read" on bill_titles for select using (true);

-- Replace the titles of the given bills in one statement (a title can drop out of a later file).
-- keys: [{congress, bill_type, number}]; rows: bill_titles rows without `search`.
create or replace function replace_bill_titles(keys jsonb, rows jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.bill_titles t
  using jsonb_to_recordset(keys) as k(congress smallint, bill_type text, number integer)
  where t.congress = k.congress and t.bill_type = k.bill_type and t.number = k.number;
  insert into public.bill_titles (congress, bill_type, number, seq, title_type, title, chamber, version, acronyms)
  select r.congress, r.bill_type, r.number, r.seq, r.title_type, r.title, r.chamber, r.version, r.acronyms
  from jsonb_to_recordset(rows) as r(congress smallint, bill_type text, number integer, seq smallint,
    title_type text, title text, chamber text, version text, acronyms text);
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function replace_bill_titles(jsonb, jsonb) from public, anon, authenticated;
grant execute on function replace_bill_titles(jsonb, jsonb) to service_role;

-- Bills whose titles (any type) or derived acronyms match a prefix tsquery built by the site
-- (src/lib/suggest.js prefixTsquery: letters and digits only). One row per bill with the title that
-- matched; a bill whose acronyms include p_acronym exactly comes first, then most recent action.
create or replace function search_bill_titles(p_tsquery text, p_acronym text default null,
  p_congress smallint default null, p_limit integer default 30)
returns table (congress smallint, bill_type text, number integer, title text, short_title text,
  latest_action_date date, policy_area text, sponsor_bioguide_id text, sponsor_name text,
  sponsor_party text, sponsor_chamber text, sponsor_state text, sponsor_district smallint,
  matched_title text, matched_type text, acronym text)
language sql stable set search_path = '' as $$
  with hits as (
    select t.congress, t.bill_type, t.number, t.title, t.title_type,
           (p_acronym is not null and t.acronyms is not null
             and (' ' || t.acronyms || ' ') like ('% ' || upper(p_acronym) || ' %')) as acr
    from public.bill_titles t
    where t.search @@ to_tsquery('english', p_tsquery)
      and (p_congress is null or t.congress = p_congress)
  ), best as (
    select distinct on (h.congress, h.bill_type, h.number) h.*
    from hits h
    order by h.congress, h.bill_type, h.number, h.acr desc,
             (h.title_type ~* '^(short|popular|display)') desc, length(h.title)
  )
  select b.congress, b.bill_type, b.number, b.title, b.short_title, b.latest_action_date, b.policy_area,
         b.sponsor_bioguide_id, s.name, s.party, s.chamber, s.state, s.district::smallint,
         x.title, x.title_type, case when x.acr then upper(p_acronym) end
  from best x
  join public.bills b on b.congress = x.congress and b.bill_type = x.bill_type and b.number = x.number
  left join public.bill_sponsor_details s on s.congress = x.congress and s.bill_type = x.bill_type and s.number = x.number
  order by x.acr desc, b.latest_action_date desc nulls last, b.number
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;
grant execute on function search_bill_titles(text, text, smallint, integer) to anon, authenticated;
