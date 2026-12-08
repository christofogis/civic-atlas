-- /money employer and PAC lookups: every employer total, and every company-connected PAC's giving, per
-- member campaign committee and two-year cycle. Written by scripts/ingest/fec-employers.mjs.
--
-- Employers (OpenFEC schedule_a/by_employer, one request series per principal campaign committee and cycle):
-- itemized individual contributions (over $200 in a cycle) added up by the employer text donors wrote,
-- exactly as filed. No donor names. Entries that don't name an employer (Retired, N/A, ...) are not stored.
-- Spellings live once in fec_employers; finance_employer_totals holds one small row per spelling per
-- committee-cycle, so a lookup reads only the spellings it matched.
create table fec_employers (
  id        integer generated always as identity primary key,
  employer  text not null unique
);
create extension if not exists pg_trgm with schema extensions;
create index fec_employers_trgm on fec_employers using gin (employer extensions.gin_trgm_ops);

-- One row per principal campaign committee and cycle that was read, with the context a number needs to be
-- read fairly: the committee's total itemized individual contributions that cycle (FEC committee totals).
create table finance_employer_committees (
  id                   integer generated always as identity primary key,
  committee_id         text not null,
  cycle                smallint not null,
  fec_candidate_id     text not null,
  bioguide_id          text references members,
  itemized_individual  numeric(14, 2),      -- FEC committee totals: individual_itemized_contributions
  employer_rows        integer,             -- spellings stored for this committee-cycle
  employers_fetched_at timestamptz,         -- null until the employer list has been read in full
  unique (committee_id, cycle)
);
create index finance_employer_committees_member_idx on finance_employer_committees (bioguide_id, cycle);
create index finance_employer_committees_cand_idx on finance_employer_committees (fec_candidate_id, cycle);

create table finance_employer_totals (
  committee_cycle_id  integer not null references finance_employer_committees on delete cascade,
  employer_id         integer not null references fec_employers,
  total               numeric(14, 2) not null,
  contributions       integer,
  primary key (employer_id, committee_cycle_id)
);
create index finance_employer_totals_committee_idx on finance_employer_totals (committee_cycle_id);

-- Replace one committee-cycle's employer list in a single transaction, so a reader never sees half a list.
-- p_rows: [{ "employer": text, "total": number, "contributions": integer }, ...] with each spelling once.
create function replace_employer_totals(p_cc integer, p_rows jsonb) returns integer
language plpgsql as $$
declare n integer;
begin
  insert into fec_employers (employer)
    select distinct r.employer from jsonb_to_recordset(p_rows) as r(employer text) where r.employer is not null
    on conflict (employer) do nothing;
  delete from finance_employer_totals where committee_cycle_id = p_cc;
  insert into finance_employer_totals (committee_cycle_id, employer_id, total, contributions)
    select p_cc, e.id, r.total, r.contributions
    from jsonb_to_recordset(p_rows) as r(employer text, total numeric, contributions integer)
    join fec_employers e on e.employer = r.employer;
  get diagnostics n = row_count;
  update finance_employer_committees set employer_rows = n, employers_fetched_at = now() where id = p_cc;
  return n;
end;
$$;
revoke all on function replace_employer_totals(integer, jsonb) from public, anon, authenticated;
grant execute on function replace_employer_totals(integer, jsonb) to service_role;

-- Spellings that contain the typed text (at least 3 characters), each with how many members' committees
-- and how many dollars it covers. The page decides which are whole-word matches and lets the visitor pick.
create function employer_spellings(q text, lim integer default 300)
returns table (employer_id integer, employer text, members bigint, total numeric)
language sql stable as $$
  with hit as (
    select e.id, e.employer from fec_employers e
    where length(trim(q)) >= 3
      and e.employer ilike '%' || replace(replace(replace(trim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    order by e.employer limit least(greatest(lim, 1), 500) + 1)
  select h.id, h.employer, count(distinct c.bioguide_id), coalesce(sum(t.total), 0)
  from hit h
  join finance_employer_totals t on t.employer_id = h.id
  join finance_employer_committees c on c.id = t.committee_cycle_id
  group by h.id, h.employer
  order by h.employer;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- Committees that give to campaigns (PACs and other committees with a connected organization), from the FEC
-- bulk files: the committee master (cm{yy}) and committees' contributions to candidates (pas2{yy}). No API calls.
-- Only committees whose FEC record names a connected organization (a company, union, trade or membership
-- group that sponsors the PAC) are stored: those are the ones a company search can mean.
create table fec_committees (
  committee_id    text primary key,
  name            text not null,
  committee_type  text,        -- FEC CMTE_TP code, e.g. Q (PAC, qualified), N (PAC, non-qualified)
  org_type        text,        -- FEC ORG_TP code: C corporation, L labor, M membership, T trade, V cooperative, W corporation without capital stock
  connected_org   text,        -- as the FEC records it (CONNECTED_ORG_NM)
  designation     text,        -- FEC CMTE_DSGN code
  cycle           smallint not null   -- the cycle's committee master this row came from
);
create index fec_committees_name_trgm on fec_committees using gin (name extensions.gin_trgm_ops);
create index fec_committees_org_trgm on fec_committees using gin (connected_org extensions.gin_trgm_ops);

-- What each such committee gave, net of refunds it reported, to each member campaign committee in a cycle
-- (transaction types 24K and 24Z, same rules as the member page's PAC list; see /methods).
create table finance_pac_gifts (
  giver_committee_id      text not null,
  cycle                   smallint not null,
  recipient_committee_id  text not null,
  fec_candidate_id        text not null,
  bioguide_id             text references members,
  total                   numeric(14, 2) not null,
  contributions           integer,
  source_date             date,
  primary key (giver_committee_id, cycle, recipient_committee_id)
);
create index finance_pac_gifts_member_idx on finance_pac_gifts (bioguide_id, cycle);

create function pac_search(q text, lim integer default 100)
returns table (committee_id text, name text, committee_type text, org_type text, connected_org text, designation text, members bigint, total numeric)
language sql stable as $$
  with hit as (
    select c.* from fec_committees c
    where length(trim(q)) >= 3
      and (c.name ilike '%' || replace(replace(replace(trim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%'
        or c.connected_org ilike '%' || replace(replace(replace(trim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%')
    order by c.name limit least(greatest(lim, 1), 300) + 1)
  select h.committee_id, h.name, h.committee_type, h.org_type, h.connected_org, h.designation,
         count(distinct g.bioguide_id), coalesce(sum(g.total), 0)
  from hit h
  join finance_pac_gifts g on g.giver_committee_id = h.committee_id
  group by h.committee_id, h.name, h.committee_type, h.org_type, h.connected_org, h.designation
  order by h.name;
$$;

do $$
declare t text;
begin
  foreach t in array array['fec_employers', 'finance_employer_committees', 'finance_employer_totals', 'fec_committees', 'finance_pac_gifts'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "public read" on %I for select using (true)', t);
  end loop;
end;
$$;
