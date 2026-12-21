-- Which version of the bill the stored CRS summary describes (#27), as Bill Status prints it:
-- the action the summary was written for ("Introduced in House", "Passed Senate") and its date.
alter table bills add column if not exists crs_summary_action text;
alter table bills add column if not exists crs_summary_action_date date;
alter table bills add column if not exists crs_summary_version text;
