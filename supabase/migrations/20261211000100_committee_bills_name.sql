-- committee_bills was created as `l.*` over bill_list before bills.name existed (20261204000100_bill_name.sql).
-- Postgres fixes a view's columns when the view is created, so committee_bills never gained `name`, and every
-- committee page's "Bills referred" list has failed since it started asking for it (Dec 4). Recreating the
-- view picks up bill_list's current columns; `name` is bill_list's last column, so it is appended at the end
-- and `create or replace` keeps the view's grants.
create or replace view committee_bills with (security_invoker = true) as
select c.committee_id, c.first_activity_date, c.activities, l.*
from bill_committees c
join bill_list l using (congress, bill_type, number);
