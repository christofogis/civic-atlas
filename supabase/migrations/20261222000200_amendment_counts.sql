-- Amendments offered per member, by Congress and chamber, with every member who served there counted
-- (zeros included), and the chamber median for context (#22; principle 6). Read by member pages.
create or replace view member_amendment_counts with (security_invoker = true) as
select tc.congress, t.chamber, tc.bioguide_id,
       (select count(*) from amendments a
         where a.congress = tc.congress and a.chamber = t.chamber and a.sponsor_bioguide_id = tc.bioguide_id) as offered
from (select distinct tc.congress, tc.bioguide_id, tc.term_id from term_congresses tc where tc.congress >= 118) tc
join terms t on t.id = tc.term_id
group by tc.congress, t.chamber, tc.bioguide_id;

create or replace view chamber_amendment_medians with (security_invoker = true) as
select congress, chamber, count(*) as members,
       percentile_cont(0.5) within group (order by offered) as median_offered
from (select congress, chamber, bioguide_id, max(offered) as offered from member_amendment_counts group by 1, 2, 3) x
group by congress, chamber;
