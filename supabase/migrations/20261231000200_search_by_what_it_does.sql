-- Search by what a bill does, not only its titles (Dec 31, 2026). "FISA" missed the FISA extension signed
-- the day before (its title is about a memorial), and results came newest first, so minor bills led.
-- bill_search_docs holds the other official or published words for a bill:
--   heading  the section headings a replacement text added (bills.summary_text_replaced), with the
--            initials of any "... Act" they name: these stand in for the outdated title
--   sections the headings of every section of large bills (bill_section_summaries)
--   summary  the published plain summary, English and Spanish (so Spanish words find bills)
-- Order, a fixed rule for every bill: exact initials; then title matches before other matches; then the
-- furthest step reached (law, sent to the President, passed both, passed one, reported); then newest.
create table if not exists bill_search_docs (
  congress smallint not null,
  bill_type text not null,
  number integer not null,
  kind text not null check (kind in ('heading', 'sections', 'summary')),
  words text not null,
  acronyms text,
  search tsvector generated always as (to_tsvector('english'::regconfig, translate(coalesce(acronyms, '') || ' ' || words, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN'))) stored,
  primary key (congress, bill_type, number, kind)
);
create index if not exists bill_search_docs_search_idx on bill_search_docs using gin (search);
alter table bill_search_docs enable row level security;
create policy "public read bill_search_docs" on bill_search_docs for select using (true);

create or replace function refresh_bill_search_docs() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  create temporary table new_docs on commit drop as
  with heads as (
    select b.congress, b.bill_type, b.number, h.value ->> 'header' as header
    from bills b
    join bill_version_changes c on c.congress = b.congress and c.bill_type = b.bill_type and c.number = b.number and c.words_to > 2 * c.words_from
    cross join lateral jsonb_array_elements(c.added) h
    where b.summary_text_replaced and h.value ->> 'header' is not null
  )
  select congress::smallint, bill_type, number, 'heading'::text as kind, string_agg(distinct header, '; ') as words,
    (select string_agg(distinct regexp_replace(m[1], '([A-Z])[a-z]+ ?', '\1', 'g'), ' ')
       from regexp_matches(string_agg(distinct header, '; '), '((?:[A-Z][a-z]+ ){2,}Act)', 'g') m) as acronyms
  from heads group by 1, 2, 3
  union all
  select congress::smallint, bill_type, number, 'sections', left(string_agg(distinct header, '; '), 200000), null
  from bill_section_summaries where header is not null group by 1, 2, 3
  union all
  select p.congress::smallint, p.bill_type, p.number, 'summary', concat_ws(' ', p.lead_en, p.lead_es, array_to_string(array(select jsonb_array_elements_text(to_jsonb(p.points_en))), ' '), array_to_string(array(select jsonb_array_elements_text(to_jsonb(p.points_es))), ' ')), null
  from bill_plain_summaries p join bills b on b.congress = p.congress and b.bill_type = p.bill_type and b.number = p.number
  where p.published and not b.summary_text_replaced and p.lead_en is not null;

  delete from bill_search_docs d where not exists (select 1 from new_docs x where x.congress = d.congress and x.bill_type = d.bill_type and x.number = d.number and x.kind = d.kind);
  insert into bill_search_docs (congress, bill_type, number, kind, words, acronyms)
  select congress, bill_type, number, kind, words, acronyms from new_docs
  on conflict (congress, bill_type, number, kind) do update set words = excluded.words, acronyms = excluded.acronyms
    where (bill_search_docs.words, bill_search_docs.acronyms) is distinct from (excluded.words, excluded.acronyms);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function refresh_bill_search_docs() from public, anon, authenticated;
grant execute on function refresh_bill_search_docs() to service_role;

drop function if exists search_bill_titles(text, text, smallint, integer);
create function search_bill_titles(p_tsquery text, p_acronym text default null, p_congress smallint default null, p_limit integer default 30)
returns table (congress smallint, bill_type text, number integer, title text, short_title text, latest_action_date date, policy_area text,
  sponsor_bioguide_id text, sponsor_name text, sponsor_party text, sponsor_chamber text, sponsor_state text, sponsor_district smallint,
  matched_title text, matched_type text, acronym text, name text, stage smallint, title_match boolean, summary_text_replaced boolean)
language sql stable set search_path to '' as $$
  with q as (select to_tsquery('english', translate(p_tsquery, 'áéíóúüñ', 'aeiouun')) as tsq),
  hits as (
    select t.congress, t.bill_type, t.number, t.title, t.title_type, true as title_match,
      (p_acronym is not null and t.acronyms is not null and (' ' || t.acronyms || ' ') like ('% ' || upper(p_acronym) || ' %')) as acr
    from public.bill_titles t, q
    where t.search @@ q.tsq and (p_congress is null or t.congress = p_congress)
    union all
    select d.congress, d.bill_type, d.number, case when d.kind = 'heading' then d.words end, d.kind, d.kind = 'heading',
      (p_acronym is not null and d.acronyms is not null and (' ' || d.acronyms || ' ') like ('% ' || upper(p_acronym) || ' %'))
    from public.bill_search_docs d, q
    where d.search @@ q.tsq and (p_congress is null or d.congress = p_congress)
  ), best as (
    select distinct on (h.congress, h.bill_type, h.number) h.*
    from hits h
    order by h.congress, h.bill_type, h.number, h.acr desc, h.title_match desc, (h.title_type ~* '^(short|popular|display)') desc, length(h.title)
  ), ranked as (
    select x.*, b.title as b_title, b.short_title as b_short, b.latest_action_date as lad, b.policy_area as pa, b.name as b_name, b.summary_text_replaced as rep,
      (case when b.became_law_date is not null then 5 when b.presented_date is not null then 4
        when b.passed_house_date is not null and b.passed_senate_date is not null then 3
        when b.passed_house_date is not null or b.passed_senate_date is not null then 2
        when b.reported_date is not null then 1 else 0 end)::smallint as stage
    from best x join public.bills b on b.congress = x.congress and b.bill_type = x.bill_type and b.number = x.number
    order by x.acr desc, x.title_match desc, stage desc, b.latest_action_date desc nulls last, b.number
    limit least(greatest(coalesce(p_limit, 30), 1), 100)
  )
  select r.congress, r.bill_type, r.number, r.b_title, r.b_short, r.lad, r.pa, s.bioguide_id, s.name, s.party, s.chamber, s.state, s.district::smallint,
    r.title, r.title_type, case when r.acr then upper(p_acronym) end, r.b_name, r.stage, r.title_match, r.rep
  from ranked r
  left join public.bill_sponsor_details s on s.congress = r.congress and s.bill_type = r.bill_type and s.number = r.number
  order by r.acr desc, r.title_match desc, r.stage desc, r.lad desc nulls last, r.number;
$$;
grant execute on function search_bill_titles(text, text, smallint, integer) to anon, authenticated;
