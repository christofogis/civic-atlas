-- topic_totals_at (the Topics page's "same point in the previous Congress" line) counted a whole
-- Congress of bills on every call: ~3,200 heap pages (bills has no all-visible pages, so an
-- index-only scan wouldn't help). About 15 ms on a quiet database, but 1.3 s on average and up to
-- 3 s for anon in pg_stat_statements, hitting the anon statement timeout when the database is busy.
--
-- The answer only changes when bills change, so keep running totals per Congress and day, refreshed
-- with topic_stats after each bills job, and have topic_totals_at read one row by primary key.
-- Same signature, same result: checked against the old function on 82 dates in the 118th and
-- 119th Congresses with no difference.
--
-- A bill counts on a day once it was introduced by then; "passed" once it was also passed by
-- either chamber by then; "law" once it also became law by then. So each count steps up on the
-- later of the two dates, and a running sum over those days gives the old counts.
create table topic_totals_daily (
  congress    smallint not null,
  day         date not null,
  bills       integer not null,   -- introduced by this day (with a policy area, like topic_stats)
  passed_any  integer not null,   -- of those, passed a chamber by this day
  laws        integer not null,   -- of those, became law by this day
  primary key (congress, day)
);
alter table topic_totals_daily enable row level security;
create policy "public read" on topic_totals_daily for select using (true);

create or replace function refresh_topic_totals_daily() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.topic_totals_daily where true;  -- explicit WHERE: pg-safeupdate
  insert into public.topic_totals_daily (congress, day, bills, passed_any, laws)
  with ev as (
    select b.congress, b.introduced_date as d, 1 as bills, 0 as passed_any, 0 as laws
    from public.bills b where b.policy_area is not null and b.introduced_date is not null
    union all
    select b.congress, greatest(b.introduced_date, least(b.passed_house_date, b.passed_senate_date)), 0, 1, 0
    from public.bills b
    where b.policy_area is not null and b.introduced_date is not null
      and coalesce(b.passed_house_date, b.passed_senate_date) is not null
    union all
    select b.congress, greatest(b.introduced_date, b.became_law_date), 0, 0, 1
    from public.bills b
    where b.policy_area is not null and b.introduced_date is not null and b.became_law_date is not null
  ), per_day as (
    select congress, d, sum(bills) bills, sum(passed_any) passed_any, sum(laws) laws from ev group by 1, 2
  )
  select congress, d, sum(bills) over w, sum(passed_any) over w, sum(laws) over w
  from per_day window w as (partition by congress order by d);
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function refresh_topic_totals_daily() from public, anon, authenticated;
grant execute on function refresh_topic_totals_daily() to service_role;

-- The bills job already calls refresh_topic_stats() after each run; refresh the running totals with it,
-- so no job changes. Body otherwise as in 20261124002400_topics.sql.
create or replace function refresh_topic_stats() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.topic_stats where true;  -- explicit WHERE: pg-safeupdate
  insert into public.topic_stats (congress, policy_area, bills, passed_any, laws, roll_calls)
  select b.congress, b.policy_area, count(*),
         count(*) filter (where b.passed_house_date is not null or b.passed_senate_date is not null),
         count(*) filter (where b.became_law_date is not null),
         coalesce(sum(v.n), 0)
  from public.bills b
  left join (select bill_congress, bill_type, bill_number, count(*) n from public.votes
             where bill_type is not null group by 1, 2, 3) v
    on v.bill_congress = b.congress and v.bill_type = b.bill_type and v.bill_number = b.number
  where b.policy_area is not null
  group by b.congress, b.policy_area;
  get diagnostics n = row_count;
  perform public.refresh_topic_totals_daily();
  return n;
end;
$$;
revoke all on function refresh_topic_stats() from public, anon, authenticated;
grant execute on function refresh_topic_stats() to service_role;

-- Fill it now, so the page has totals before the next bills run.
select refresh_topic_totals_daily();

-- The latest running total on or before `through` (zeros before the first bill of that Congress).
create or replace function topic_totals_at(c smallint, through date)
returns table (bills bigint, passed_any bigint, laws bigint)
language sql stable set search_path = '' as $$
  select coalesce(max(t.bills), 0)::bigint, coalesce(max(t.passed_any), 0)::bigint, coalesce(max(t.laws), 0)::bigint
  from (select d.bills, d.passed_any, d.laws from public.topic_totals_daily d
        where d.congress = c and d.day <= through order by d.day desc limit 1) t;
$$;
grant execute on function topic_totals_at(smallint, date) to anon, authenticated;
