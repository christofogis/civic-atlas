-- From GovInfo Bill Status, the parts of a bill's record that say what it costs, which committee
-- wrote it up, and which other bills it is tied to. All stored as published; nothing is derived.
--   bill_cbo_estimates:       <cboCostEstimates>: Congressional Budget Office publications listed on the bill
--   bill_committee_reports:   <committeeReports>: the report citation as printed ("H. Rept. 119-106,Book 1")
--   bill_related_bills:       <relatedBills>: the other bill, with every relationship label as printed
--   committee_reports:        issue date of each report, from the Congress.gov committee-report endpoint
--                             (Bill Status carries a citation only; no date and no link)
-- Written by scripts/ingest/bills.mjs (every run for changed files; --extras re-reads all files).

create table bill_cbo_estimates (
  congress    smallint not null,
  bill_type   text not null,
  number      integer not null,
  seq         smallint not null,    -- order in the Bill Status file
  pub_date    date,                 -- <pubDate> (date part, as CBO printed it)
  title       text not null,        -- <title>, as published
  url         text not null,        -- <url> (cbo.gov)
  description text,                 -- <description>, as published (e.g. "As passed by the House ...")
  primary key (congress, bill_type, number, seq)
);

create table bill_committee_reports (
  congress        smallint not null,
  bill_type       text not null,
  number          integer not null,
  seq             smallint not null,
  citation        text not null,    -- as printed, e.g. 'H. Rept. 119-106,Book 1'
  report_chamber  text,             -- 'house' | 'senate', read from the citation's "H. Rept." / "S. Rept." (null if unreadable)
  report_congress smallint,
  report_number   integer,
  url             text,             -- Congress.gov report page, built from chamber, Congress and number (null if unreadable)
  primary key (congress, bill_type, number, seq)
);

create table bill_related_bills (
  congress         smallint not null,
  bill_type        text not null,
  number           integer not null,
  seq              smallint not null,
  related_congress smallint not null,
  related_type     text not null,   -- lower case, as in bills.bill_type
  related_number   integer not null,
  title            text,            -- the related bill's title as printed in this file
  latest_action_date date,
  latest_action_text text,
  relationships    jsonb not null,  -- [{"type": "Identical bill", "identified_by": "CRS"}], labels exactly as printed
  primary key (congress, bill_type, number, seq)
);
create index bill_related_bills_target_idx on bill_related_bills (related_congress, related_type, related_number);

create table committee_reports (
  chamber     text not null,        -- 'house' | 'senate'
  congress    smallint not null,
  number      integer not null,
  issue_date  date,                 -- issueDate from Congress.gov; null when it has none on file
  checked_at  timestamptz not null default now(),
  primary key (chamber, congress, number)
);

alter table bill_cbo_estimates enable row level security;
alter table bill_committee_reports enable row level security;
alter table bill_related_bills enable row level security;
alter table committee_reports enable row level security;
create policy "public read" on bill_cbo_estimates for select using (true);
create policy "public read" on bill_committee_reports for select using (true);
create policy "public read" on bill_related_bills for select using (true);
create policy "public read" on committee_reports for select using (true);

-- A bill's reports with their issue dates (null until looked up).
create view bill_committee_report_details with (security_invoker = true) as
select r.congress, r.bill_type, r.number, r.seq, r.citation, r.report_chamber, r.report_congress,
       r.report_number, r.url, c.issue_date
from bill_committee_reports r
left join committee_reports c
  on c.chamber = r.report_chamber and c.congress = r.report_congress and c.number = r.report_number;

-- Replace the CBO estimates, reports and related bills of the given bills in one statement each
-- (an entry can drop out of a later file). keys: [{congress, bill_type, number}]; the three row lists
-- carry the columns above. Returns the number of rows inserted.
create or replace function replace_bill_extras(keys jsonb, cbo jsonb, reports jsonb, related jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer := 0; k integer;
begin
  delete from public.bill_cbo_estimates t
  using jsonb_to_recordset(keys) as x(congress smallint, bill_type text, number integer)
  where t.congress = x.congress and t.bill_type = x.bill_type and t.number = x.number;
  delete from public.bill_committee_reports t
  using jsonb_to_recordset(keys) as x(congress smallint, bill_type text, number integer)
  where t.congress = x.congress and t.bill_type = x.bill_type and t.number = x.number;
  delete from public.bill_related_bills t
  using jsonb_to_recordset(keys) as x(congress smallint, bill_type text, number integer)
  where t.congress = x.congress and t.bill_type = x.bill_type and t.number = x.number;

  insert into public.bill_cbo_estimates (congress, bill_type, number, seq, pub_date, title, url, description)
  select r.congress, r.bill_type, r.number, r.seq, r.pub_date, r.title, r.url, r.description
  from jsonb_to_recordset(cbo) as r(congress smallint, bill_type text, number integer, seq smallint,
    pub_date date, title text, url text, description text);
  get diagnostics k = row_count; n := n + k;

  insert into public.bill_committee_reports (congress, bill_type, number, seq, citation, report_chamber, report_congress, report_number, url)
  select r.congress, r.bill_type, r.number, r.seq, r.citation, r.report_chamber, r.report_congress, r.report_number, r.url
  from jsonb_to_recordset(reports) as r(congress smallint, bill_type text, number integer, seq smallint,
    citation text, report_chamber text, report_congress smallint, report_number integer, url text);
  get diagnostics k = row_count; n := n + k;

  insert into public.bill_related_bills (congress, bill_type, number, seq, related_congress, related_type, related_number,
    title, latest_action_date, latest_action_text, relationships)
  select r.congress, r.bill_type, r.number, r.seq, r.related_congress, r.related_type, r.related_number,
    r.title, r.latest_action_date, r.latest_action_text, r.relationships
  from jsonb_to_recordset(related) as r(congress smallint, bill_type text, number integer, seq smallint,
    related_congress smallint, related_type text, related_number integer, title text,
    latest_action_date date, latest_action_text text, relationships jsonb);
  get diagnostics k = row_count; n := n + k;
  return n;
end;
$$;
revoke all on function replace_bill_extras(jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function replace_bill_extras(jsonb, jsonb, jsonb, jsonb) to service_role;
