-- All roll calls on one page (/votes): search every vote by chamber, Congress, date range, result,
-- policy area and words in the clerk's wording or the bill's title, newest first, 50 at a time.
-- Read-only and stable. It starts from votes (the new indexes below serve the date and chamber/
-- Congress filters) and looks the bill up by its primary key, so a search never scans bills.
-- Nothing is stored or computed in advance; no data changes.

-- Newest first across both chambers, and within one Congress. (votes_recent_idx covers chamber + date.)
create index if not exists votes_voted_at_idx on votes (voted_at desc);
create index if not exists votes_congress_voted_at_idx on votes (congress, voted_at desc);

-- p_outcome 'passed' / 'failed' groups results by the clerk's own words with the same rule as
-- outcome() in src/lib/voteMeaning.js (keep the two in step); null = any result. Votes whose result
-- is neither (for example "Guilty") appear only when no outcome is chosen.
-- p_q: every word must appear (case-insensitive) in the question, description, document name, or the
-- bill's name, short title or official title. p_area is a policy area exactly as the Library of Congress
-- names it. The date range is in Washington time (where the vote is taken), both ends included.
-- total_count is the number of matches before limit/offset, repeated on every row.
create or replace function search_votes(
  p_chamber text default null,
  p_congress smallint default null,
  p_from date default null,
  p_to date default null,
  p_outcome text default null,
  p_area text default null,
  p_q text default null,
  p_limit integer default 50,
  p_offset integer default 0)
returns table (
  vote_id text, chamber text, congress smallint, session smallint, roll_number integer, voted_at timestamptz,
  question text, description text, document_name text, result text, required text, amendment_ref text,
  yea_total smallint, nay_total smallint, present_total smallint, not_voting_total smallint, source_url text,
  bill_congress smallint, bill_type text, bill_number integer, bill_title text, policy_area text,
  total_count bigint)
language sql stable set search_path = '' as $$
  with words as (
    select '%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat
    from regexp_split_to_table(btrim(coalesce(p_q, '')), '\s+') as w
    where w <> ''
  ), hits as (
    select v.vote_id, v.chamber, v.congress, v.session, v.roll_number, v.voted_at,
           v.question, v.description, v.document_name, v.result, v.required, v.amendment_ref,
           v.yea_total, v.nay_total, v.present_total, v.not_voting_total, v.source_url,
           v.bill_congress, v.bill_type, v.bill_number,
           coalesce(b.name, b.short_title, b.title) as bill_title, b.policy_area,
           b.title as official_title, b.short_title
    from public.votes v
    left join public.bills b on b.congress = v.bill_congress and b.bill_type = v.bill_type and b.number = v.bill_number
    where (p_chamber is null or v.chamber = p_chamber)
      and (p_congress is null or v.congress = p_congress)
      and (p_from is null or v.voted_at >= (p_from::timestamp at time zone 'America/New_York'))
      and (p_to is null or v.voted_at < ((p_to + 1)::timestamp at time zone 'America/New_York'))
      and (p_area is null or b.policy_area = p_area)
      and (p_outcome is null
           or (p_outcome = 'failed' and (v.result ~* '\m(Failed|Rejected|Defeated|Not Sustained|Not Well Taken)\M' or v.result ~* '^Veto Sustained'))
           or (p_outcome = 'passed' and not (v.result ~* '\m(Failed|Rejected|Defeated|Not Sustained|Not Well Taken)\M' or v.result ~* '^Veto Sustained')
               and v.result ~* '\m(Passed|Agreed to|Confirmed|Well Taken|Sustained|Overridden)\M'))
      and not exists (
        select 1 from words w
        where not (v.question ilike w.pat or coalesce(v.description, '') ilike w.pat or coalesce(v.document_name, '') ilike w.pat
                   or coalesce(b.name, '') ilike w.pat or coalesce(b.short_title, '') ilike w.pat or coalesce(b.title, '') ilike w.pat))
  )
  select h.vote_id, h.chamber, h.congress, h.session, h.roll_number, h.voted_at,
         h.question, h.description, h.document_name, h.result, h.required, h.amendment_ref,
         h.yea_total, h.nay_total, h.present_total, h.not_voting_total, h.source_url,
         h.bill_congress, h.bill_type, h.bill_number, h.bill_title, h.policy_area,
         count(*) over () as total_count
  from hits h
  order by h.voted_at desc, h.chamber, h.roll_number desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0)
$$;
grant execute on function search_votes(text, smallint, date, date, text, text, text, integer, integer) to anon, authenticated;
