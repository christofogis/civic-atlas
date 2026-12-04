-- The bill's current name: Congress.gov's "Display Title" when it is a name, else null.
-- bills.short_title stays the short title stored at introduction and bills.title the official
-- title, both as published. The display title is not a name when it is just one of the bill's
-- official titles (compared ignoring case); then pages fall back to short_title, then title
-- (lib/billTitles.js billName). Same rule as acronymSource() in lib/billTitles.js.
alter table bills add column name text;

-- Set bills.name from bill_titles for the given bills (keys: [{congress, bill_type, number}]) or,
-- with null, for every bill. Writes only rows whose value changes, so reruns touch nothing.
create or replace function refresh_bill_names(keys jsonb default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  with want as (
    select b.congress, b.bill_type, b.number,
      (select d.title from public.bill_titles d
        where d.congress = b.congress and d.bill_type = b.bill_type and d.number = b.number
          and d.title_type ilike 'display title%'
          and not exists (select 1 from public.bill_titles o
                          where o.congress = d.congress and o.bill_type = d.bill_type and o.number = d.number
                            and o.title_type ilike 'official title%'
                            and lower(btrim(o.title)) = lower(btrim(d.title)))
        order by d.seq limit 1) as name
    from public.bills b
    where keys is null
       or exists (select 1 from jsonb_to_recordset(keys) as k(congress smallint, bill_type text, number integer)
                  where k.congress = b.congress and k.bill_type = b.bill_type and k.number = b.number)
  )
  update public.bills b set name = w.name
  from want w
  where b.congress = w.congress and b.bill_type = w.bill_type and b.number = w.number
    and b.name is distinct from w.name;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function refresh_bill_names(jsonb) from public, anon, authenticated;
grant execute on function refresh_bill_names(jsonb) to service_role;

-- replace_bill_titles (same signature and grants) now also keeps bills.name current for the bills
-- it touches. Returns the number of title rows inserted, as before.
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
  perform public.refresh_bill_names(keys);
  return n;
end;
$$;
revoke all on function replace_bill_titles(jsonb, jsonb) from public, anon, authenticated;
grant execute on function replace_bill_titles(jsonb, jsonb) to service_role;

-- Backfill from the titles already stored.
select refresh_bill_names();

-- Views that return the bill's title for display. New columns go at the end.
create or replace view bill_list with (security_invoker = true) as
select b.congress, b.bill_type, b.number, b.title, b.short_title, b.introduced_date,
       b.latest_action_date, b.latest_action_text, b.policy_area, b.search,
       s.bioguide_id as sponsor_bioguide_id, s.name as sponsor_name, s.party as sponsor_party,
       s.chamber as sponsor_chamber, s.state as sponsor_state, s.district as sponsor_district,
       coalesce(l.clients, 0) as lobbying_clients,
       b.name
from bills b
left join bill_sponsor_details s using (congress, bill_type, number)
left join bill_lobbying_totals l using (congress, bill_type, number);

create or replace view bill_list_lobbied with (security_invoker = true) as
select b.congress, b.bill_type, b.number, b.title, b.short_title, b.introduced_date,
       b.latest_action_date, b.latest_action_text, b.policy_area,
       s.bioguide_id as sponsor_bioguide_id, s.name as sponsor_name, s.party as sponsor_party,
       s.chamber as sponsor_chamber, s.state as sponsor_state, s.district as sponsor_district,
       l.clients as lobbying_clients,
       b.name
from bill_lobbying_totals l
join bills b using (congress, bill_type, number)
left join bill_sponsor_details s using (congress, bill_type, number);

-- bill_title (vote lists, topic pages) is the current name, else the short title, else the official title.
create or replace view member_votes with (security_invoker = true) as
select p.bioguide_id, p.position, v.vote_id, v.chamber, v.congress, v.voted_at, v.question,
       v.description, v.document_name, v.result, v.source_url,
       v.bill_congress, v.bill_type, v.bill_number,
       b.policy_area, coalesce(b.name, b.short_title, b.title) as bill_title,
       v.yea_total, v.nay_total, v.present_total, v.not_voting_total, v.required, v.amendment_ref
from vote_positions p
join votes v using (vote_key)
left join bills b on b.congress = v.bill_congress and b.bill_type = v.bill_type and b.number = v.bill_number;

create or replace view vote_list with (security_invoker = true) as
select v.vote_id, v.chamber, v.congress, v.voted_at, v.question, v.description, v.result,
       v.yea_total, v.nay_total, v.source_url, v.bill_congress, v.bill_type, v.bill_number,
       b.policy_area, coalesce(b.name, b.short_title, b.title) as bill_title
from votes v
join bills b on b.congress = v.bill_congress and b.bill_type = v.bill_type and b.number = v.bill_number;

create or replace function member_party_split(p_bioguide text, p_congress smallint, p_only_differed boolean default true)
returns table (
  vote_id text, chamber text, congress smallint, voted_at timestamptz, question text, description text,
  document_name text, result text, source_url text, bill_congress smallint, bill_type text, bill_number integer,
  bill_title text, policy_area text, yea_total smallint, nay_total smallint, required text, amendment_ref text,
  "position" text, position_category text, compared_party text, party_yes smallint, party_no smallint,
  counted boolean, differed boolean)
language sql stable set search_path = '' as $$
  with mine as (
    select p.vote_key, p.position, p.position_category, p.party_at_vote,
           s.d_yes, s.d_no, s.r_yes, s.r_no, s.d_side, s.r_side, v.chamber
    from public.vote_positions p
    join public.votes v on v.vote_key = p.vote_key
    join public.vote_party_sides s on s.vote_key = p.vote_key
    where p.bioguide_id = p_bioguide and v.congress = p_congress
  ), fallback as (
    select chamber,
      case when count(*) filter (where position_category = d_side) >= count(*) filter (where position_category = r_side)
           then 'Democrat' else 'Republican' end as party
    from mine
    where party_at_vote not in ('Democrat', 'Republican') and position_category in ('yes', 'no')
    group by chamber
  ), ref as (
    select m.*,
      case when m.party_at_vote in ('Democrat', 'Republican') then m.party_at_vote
           else coalesce((select st.scoring_party from public.member_vote_stats st
                           where st.bioguide_id = p_bioguide and st.congress = p_congress and st.chamber = m.chamber
                             and st.scoring_party in ('Democrat', 'Republican')),
                         (select f.party from fallback f where f.chamber = m.chamber)) end as ref_party
    from mine m
  ), rows_ as (
    select r.*, r.position_category in ('yes', 'no') as counted,
           r.position_category in ('yes', 'no')
             and r.position_category <> case r.ref_party when 'Democrat' then r.d_side else r.r_side end as differed
    from ref r where r.ref_party is not null
  )
  select v.vote_id, v.chamber, v.congress, v.voted_at, v.question, v.description, v.document_name, v.result, v.source_url,
         v.bill_congress, v.bill_type, v.bill_number, coalesce(b.name, b.short_title, b.title), b.policy_area,
         v.yea_total, v.nay_total, v.required, v.amendment_ref,
         r.position, r.position_category, r.ref_party,
         case r.ref_party when 'Democrat' then r.d_yes else r.r_yes end,
         case r.ref_party when 'Democrat' then r.d_no else r.r_no end,
         r.counted, r.differed
  from rows_ r
  join public.votes v on v.vote_key = r.vote_key
  left join public.bills b on b.congress = v.bill_congress and b.bill_type = v.bill_type and b.number = v.bill_number
  where (not p_only_differed or r.differed)
  order by v.voted_at desc
$$;

-- (grants for member_party_split are unchanged by create or replace)

-- search_bill_titles also returns the current name (new column last; the return type changes, so the
-- function is dropped and recreated with its grants).
drop function search_bill_titles(text, text, smallint, integer);
create function search_bill_titles(p_tsquery text, p_acronym text default null,
  p_congress smallint default null, p_limit integer default 30)
returns table (congress smallint, bill_type text, number integer, title text, short_title text,
  latest_action_date date, policy_area text, sponsor_bioguide_id text, sponsor_name text,
  sponsor_party text, sponsor_chamber text, sponsor_state text, sponsor_district smallint,
  matched_title text, matched_type text, acronym text, name text)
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
         x.title, x.title_type, case when x.acr then upper(p_acronym) end, b.name
  from best x
  join public.bills b on b.congress = x.congress and b.bill_type = x.bill_type and b.number = x.number
  left join public.bill_sponsor_details s on s.congress = x.congress and s.bill_type = x.bill_type and s.number = x.number
  order by x.acr desc, b.latest_action_date desc nulls last, b.number
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;
grant execute on function search_bill_titles(text, text, smallint, integer) to anon, authenticated;
