-- Per member: floor votes cast by kind, and the chamber median of "not voting", for the member pages (#50; principle 6).
create materialized view if not exists state_floor_member_counts as
select v.state, v.session, v.house, p.district, p.printed_name,
       count(*) as votes,
       count(*) filter (where p.vote = 'AYE') as ayes,
       count(*) filter (where p.vote = 'NOE') as noes,
       count(*) filter (where p.vote = 'ABS') as not_voting
from state_floor_positions p join state_floor_votes v using (vote_key)
group by 1, 2, 3, 4, 5;
create unique index if not exists state_floor_member_counts_pk on state_floor_member_counts (state, session, house, district, printed_name);
grant select on state_floor_member_counts to anon, authenticated;

create or replace view state_floor_medians with (security_invoker = true) as
select m.state, m.session, m.house, count(*) as members, percentile_cont(0.5) within group (order by m.not_voting) as median_not_voting,
       (select count(*) from state_floor_votes v where v.state = m.state and v.session = m.session and v.house = m.house) as roll_calls
from state_floor_member_counts m group by 1, 2, 3;

-- Called by scripts/ingest/ca_floor_votes.py after each run (service role only).
create or replace function refresh_state_floor_counts() returns void language sql security definer set search_path = public as
$$ refresh materialized view concurrently state_floor_member_counts $$;
revoke all on function refresh_state_floor_counts() from public, anon, authenticated;
