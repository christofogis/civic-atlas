-- /money/compare: a reader-built comparison of one group of members (a committee's roster for a Congress, or a
-- hearing's committee at the time) with one employer (chosen spellings) or one company PAC (chosen committees).
-- One read-only request returns, for the latest cycle with money and the one before (same scope as the
-- /money lookups): every roster member's amount, number of gifts and context total, and for the chamber(s) of
-- the group's members the figures over every serving voting member whose campaign committee has been read,
-- zeros included (member count, how many received anything, median per member, total). Delegates and the
-- resident commissioner are not counted in the chamber figures, as in the /money medians.
--
-- Same rules as the lookups: employers are the spellings the reader checked, exactly as filed; each member's
-- committee is the principal campaign committee for the chamber they serve in. A member whose committee for a
-- cycle has not been read yet gets no figure (shown as "not collected"), never a zero. PAC gifts are gifts
-- to the member's committee for the chamber they serve in; context is the FEC's total from PACs and other
-- non-party committees (finance_summaries.pac_contributions).
--
-- Runs as the caller (RLS applies); no table is written. Every reference is schema-qualified.
create or replace function money_compare_group(
  p_committee_ids text[], p_congress integer, p_mode text,
  p_employer_ids integer[] default '{}', p_pac_ids text[] default '{}')
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_committee text;
  v_congress  integer;
  v_latest    integer;
  v_cycles    integer[];
  v_out       jsonb;
begin
  if p_mode not in ('employer', 'pac') then raise exception 'mode must be employer or pac'; end if;
  if coalesce(array_length(p_employer_ids, 1), 0) > 500 or coalesce(array_length(p_pac_ids, 1), 0) > 300
     or coalesce(array_length(p_committee_ids, 1), 0) > 10 then
    raise exception 'too many ids';
  end if;

  -- The roster, as the hearing page lists it: the first listed committee that has one (a subcommittee first),
  -- for the meeting's Congress when it is on file, otherwise the latest.
  select u.x into v_committee from unnest(p_committee_ids) with ordinality as u(x, n)
    where exists (select 1 from public.committee_memberships cm where cm.committee_id = u.x) order by u.n limit 1;
  if v_committee is null then return jsonb_build_object('roster_committee', null, 'members', '[]'::jsonb); end if;
  select case when exists (select 1 from public.committee_memberships cm where cm.committee_id = v_committee and cm.congress = p_congress)
              then p_congress else (select max(cm.congress) from public.committee_memberships cm where cm.committee_id = v_committee) end
    into v_congress;

  -- Latest cycle with money in the data read, and the one before.
  if p_mode = 'employer' then
    select max(c.cycle) into v_latest from public.finance_employer_committees c where c.employers_fetched_at is not null;
  else
    select max(g.cycle) into v_latest from public.finance_pac_gifts g;
  end if;
  v_cycles := case when v_latest is null then '{}'::integer[] else array[v_latest, v_latest - 2] end;

  with roster as (
    select cm.bioguide_id from public.committee_memberships cm where cm.committee_id = v_committee and cm.congress = v_congress),
  people as (
    select d.bioguide_id, d.name, d.first_name, d.last_name, d.party, d.chamber, d.state, d.district, d.serving,
           case d.chamber when 'senate' then 'S%' else 'H%' end as cand_like,
           not (d.chamber = 'house' and d.state in ('DC', 'PR', 'GU', 'VI', 'AS', 'MP')) as voting
    from public.member_directory d),
  -- Employer: what the chosen spellings add up to in each committee-cycle, from the primary-key index on spellings.
  amt as (
    select t.committee_cycle_id, sum(t.total) as total, sum(t.contributions) as gifts, array_agg(e.employer order by e.employer) as labels
    from public.finance_employer_totals t join public.fec_employers e on e.id = t.employer_id
    where p_mode = 'employer' and t.employer_id = any(p_employer_ids) group by t.committee_cycle_id),
  fig_e as (
    select distinct on (c.bioguide_id, c.cycle) c.bioguide_id, c.cycle, c.committee_id as link_id,
           coalesce(a.total, 0) as total, coalesce(a.gifts, 0) as gifts, c.itemized_individual as ctx, coalesce(a.labels, '{}'::text[]) as labels
    from public.finance_employer_committees c
    join people p on p.bioguide_id = c.bioguide_id and c.fec_candidate_id like p.cand_like
    left join amt a on a.committee_cycle_id = c.id
    where p_mode = 'employer' and c.cycle = any(v_cycles) and c.employers_fetched_at is not null
    order by c.bioguide_id, c.cycle, c.committee_id),
  -- PAC: what the chosen committees gave each member's committee, net of refunds; context is the FEC's PAC total.
  pg as (
    select f.fec_candidate_id, f.cycle, min(f.recipient_committee_id) as link_id, sum(f.total) as total, sum(f.contributions) as gifts,
           array_agg(distinct f.giver_committee_id) as labels
    from public.finance_pac_gifts f
    where p_mode = 'pac' and f.giver_committee_id = any(p_pac_ids) and f.cycle = any(v_cycles) group by f.fec_candidate_id, f.cycle),
  fig_p as (
    select distinct on (s.bioguide_id, s.cycle) s.bioguide_id, s.cycle, g.link_id,
           coalesce(g.total, 0) as total, coalesce(g.gifts, 0) as gifts, s.pac_contributions as ctx, coalesce(g.labels, '{}'::text[]) as labels
    from public.finance_summaries s
    join people p on p.bioguide_id = s.bioguide_id and s.fec_candidate_id like p.cand_like
    left join pg g on g.fec_candidate_id = s.fec_candidate_id and g.cycle = s.cycle
    where p_mode = 'pac' and s.cycle = any(v_cycles) and s.receipts > 0
    order by s.bioguide_id, s.cycle, s.receipts desc),
  fig as (select * from fig_e union all select * from fig_p),
  chambers as (select distinct p.chamber from roster r join people p on p.bioguide_id = r.bioguide_id),
  stats as (
    select p.chamber, f.cycle, count(*) as members, count(*) filter (where f.total <> 0) as receiving,
           coalesce(sum(f.total), 0) as total, round((percentile_cont(0.5) within group (order by f.total::float8))::numeric, 2) as median
    from fig f join people p on p.bioguide_id = f.bioguide_id
    where p.serving and p.voting and p.chamber in (select chamber from chambers) group by p.chamber, f.cycle),
  population as (
    select p.chamber, count(*) as voting_members from people p
    where p.serving and p.voting and p.chamber in (select chamber from chambers) group by p.chamber)
  select jsonb_build_object(
    'roster_committee', v_committee, 'roster_congress', v_congress, 'cycles', to_jsonb(v_cycles),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', p.bioguide_id, 'name', p.name, 'first_name', p.first_name, 'last_name', p.last_name,
        'party', p.party, 'chamber', p.chamber, 'state', p.state, 'district', p.district, 'serving', p.serving))
      from roster r join people p on p.bioguide_id = r.bioguide_id), '[]'::jsonb),
    'figures', coalesce((select jsonb_agg(jsonb_build_object('id', f.bioguide_id, 'cycle', f.cycle, 'link_id', f.link_id,
        'total', f.total, 'gifts', f.gifts, 'context', f.ctx, 'labels', to_jsonb(f.labels)))
      from fig f where f.bioguide_id in (select bioguide_id from roster)), '[]'::jsonb),
    'chambers', coalesce((select jsonb_agg(jsonb_build_object('chamber', s.chamber, 'cycle', s.cycle, 'members', s.members, 'receiving', s.receiving,
        'total', s.total, 'median', s.median, 'voting_members', pop.voting_members))
      from stats s join population pop on pop.chamber = s.chamber), '[]'::jsonb))
  into v_out;
  return v_out;
end;
$$;
revoke all on function money_compare_group(text[], integer, text, integer[], text[]) from public;
grant execute on function money_compare_group(text[], integer, text, integer[], text[]) to anon, authenticated;
