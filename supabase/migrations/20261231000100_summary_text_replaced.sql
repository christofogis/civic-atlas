-- A bill's text can be replaced after its official (CRS) summary was written: S. 1353, a memorial bill,
-- became a FISA extension, and our AI line still described the memorial after it was signed (#100).
-- Fixed rule, the same for every bill: the summary describes the introduced or reported text, and a later
-- version has more than twice as many words as any version up to the summary's date, and over 200 more.
-- Those bills' AI summaries are withheld until CRS summarizes the newer text; the official summary stays,
-- with its version and the "text changed" line. Recomputed after each bill-text run.
alter table bills add column if not exists summary_text_replaced boolean not null default false;

create or replace function refresh_summary_text_replaced() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with words as (
    select congress, bill_type, number, from_code as code, words_from as w from bill_version_changes
    union select congress, bill_type, number, to_code, words_to from bill_version_changes
  ), v as (
    select b.congress, b.bill_type, b.number,
      max(w.w) filter (where t.version_date <= b.crs_summary_action_date) as before,
      max(w.w) filter (where t.version_date > b.crs_summary_action_date) as after
    from bills b
    join words w using (congress, bill_type, number)
    join bill_text_versions t on t.congress = b.congress and t.bill_type = b.bill_type and t.number = b.number and t.version_code = w.code
    where b.crs_summary is not null and b.crs_summary_action ~ '^(Introduced|Reported)'
    group by 1, 2, 3
  ), hit as (select * from v where after > 2 * before and after - before > 200)
  update bills b set summary_text_replaced = not b.summary_text_replaced
  where b.summary_text_replaced <> exists (select 1 from hit h where h.congress = b.congress and h.bill_type = b.bill_type and h.number = b.number);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function refresh_summary_text_replaced() from public, anon, authenticated;
grant execute on function refresh_summary_text_replaced() to service_role;

drop policy "public read when published and current" on bill_plain_summaries;
create policy "public read when published and current" on bill_plain_summaries for select using (
  published and exists (select 1 from bills b where b.congress = bill_plain_summaries.congress and b.bill_type = bill_plain_summaries.bill_type and b.number = bill_plain_summaries.number
    and not b.summary_text_replaced and encode(sha256(convert_to(b.crs_summary, 'UTF8')), 'hex') = bill_plain_summaries.source_hash));
drop policy "public read when published and current" on bill_simple_summaries;
create policy "public read when published and current" on bill_simple_summaries for select using (
  published and exists (select 1 from bills b where b.congress = bill_simple_summaries.congress and b.bill_type = bill_simple_summaries.bill_type and b.number = bill_simple_summaries.number
    and not b.summary_text_replaced and encode(sha256(convert_to(b.crs_summary, 'UTF8')), 'hex') = bill_simple_summaries.source_hash));
