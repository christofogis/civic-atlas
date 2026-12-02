-- "Votes that differed from most of their party": the party-split roll calls on which a member
-- voted the other way from their own party's majority (same definition as the party-line rate).
-- Per-vote party counts are stored once (vote_party_sides, split votes only), so a member's list is
-- one indexed lookup of their own positions joined to it, not a scan of every vote.
-- Backfills vote_party_sides itself when applied.

create table vote_party_sides (
  vote_key  integer primary key references votes (vote_key) on delete cascade,
  d_yes     smallint not null,
  d_no      smallint not null,
  r_yes     smallint not null,
  r_no      smallint not null,
  d_side    text not null check (d_side in ('yes', 'no')),   -- what most voting Democrats did
  r_side    text not null check (r_side in ('yes', 'no'))    -- what most voting Republicans did
);
alter table vote_party_sides enable row level security;
create policy "public read" on vote_party_sides for select using (true);

-- Split vote = a majority of voting Democrats and a majority of voting Republicans on opposite
-- sides (a tied party doesn't count). Not Voting, Present and other positions are not counted.
create or replace function refresh_vote_party_sides() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.vote_party_sides where true;  -- explicit WHERE: the API connection runs pg-safeupdate
  insert into public.vote_party_sides
  with sides as (
    select vote_key,
      count(*) filter (where party_at_vote = 'Democrat' and position_category = 'yes') as d_yes,
      count(*) filter (where party_at_vote = 'Democrat' and position_category = 'no') as d_no,
      count(*) filter (where party_at_vote = 'Republican' and position_category = 'yes') as r_yes,
      count(*) filter (where party_at_vote = 'Republican' and position_category = 'no') as r_no
    from public.vote_positions group by vote_key)
  select vote_key, d_yes, d_no, r_yes, r_no,
    case when d_yes > d_no then 'yes' else 'no' end,
    case when r_yes > r_no then 'yes' else 'no' end
  from sides
  where d_yes <> d_no and r_yes <> r_no and (d_yes > d_no) <> (r_yes > r_no);
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function refresh_vote_party_sides() from public, anon, authenticated;
grant execute on function refresh_vote_party_sides() to service_role;

-- Same figures as before; the split-vote step now reads vote_party_sides.
create or replace function refresh_member_vote_stats() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  create temporary table _pos on commit drop as
  select p.vote_key, p.bioguide_id, p.position_category, p.party_at_vote,
         v.congress, v.chamber,
         -- Only independents need the caucus lookup; everyone else is scored by party.
         case when p.party_at_vote in ('Democrat', 'Republican') then p.party_at_vote else coalesce(
           (select t.caucus from public.terms t
             where t.bioguide_id = p.bioguide_id and t.chamber = v.chamber
               and v.voted_at::date >= t.start_date and v.voted_at::date <= t.end_date
             order by t.start_date desc limit 1),
           p.party_at_vote) end as scoring_party
  from public.vote_positions p
  join public.votes v using (vote_key);

  -- Per-vote party counts and sides (also read by member_party_split below).
  perform public.refresh_vote_party_sides();
  create temporary table _split on commit drop as
  select vote_key, d_side, r_side from public.vote_party_sides;

  delete from public.member_vote_stats where true;  -- explicit WHERE: the API connection runs pg-safeupdate
  insert into public.member_vote_stats
    (bioguide_id, congress, chamber, scoring_party, roll_calls, missed, party_split_votes, with_party)
  select p.bioguide_id, p.congress, p.chamber,
    mode() within group (order by p.scoring_party),
    count(*),
    count(*) filter (where p.position_category = 'not_voting'),
    count(*) filter (where s.vote_key is not null and p.position_category in ('yes', 'no')
                       and p.scoring_party in ('Democrat', 'Republican')),
    count(*) filter (where s.vote_key is not null and p.position_category =
                       case p.scoring_party when 'Democrat' then s.d_side when 'Republican' then s.r_side end)
  from _pos p left join _split s using (vote_key)
  group by p.bioguide_id, p.congress, p.chamber;

  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function refresh_member_vote_stats() from public, anon, authenticated;
grant execute on function refresh_member_vote_stats() to service_role;


select refresh_vote_party_sides();

-- A member's party-split votes in one Congress, with the side being compared and whether they
-- differed from it. Compared side: the party recorded on that vote for Democrats and Republicans;
-- for anyone else, the party they caucus with (as the party-line rate does), or if none is recorded,
-- the side they voted with more often in that chamber and Congress (a tie goes to the Democratic
-- side, a fixed rule). counted = a Yea/Nay vote; differed = counted and not the compared side's way.
-- p_only_differed (default) returns just the votes where they differed, newest first.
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
         v.bill_congress, v.bill_type, v.bill_number, coalesce(b.short_title, b.title), b.policy_area,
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

-- The counts for the top of the list: N of M, and the split votes not counted (Not Voting, Present).
create or replace function member_party_split_summary(p_bioguide text, p_congress smallint)
returns table (compared_party text, split_votes integer, differed integer, not_counted integer)
language sql stable set search_path = '' as $$
  select mode() within group (order by compared_party),
         count(*) filter (where counted)::integer,
         count(*) filter (where differed)::integer,
         count(*) filter (where not counted)::integer
  from public.member_party_split(p_bioguide, p_congress, false)
$$;
