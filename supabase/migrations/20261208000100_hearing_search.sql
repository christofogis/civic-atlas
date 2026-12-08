-- Hearings index: find meetings by who testified, and link the printed transcript.
--
-- witness_orgs: every witness's organization and position as the record prints them, joined into one
-- searchable string (kept by a trigger from `witnesses`, so the ingest job needs no change). The
-- /hearings page searches it with ILIKE, e.g. "NVIDIA". Individual names are not in it.
-- transcripts: the printed hearing transcripts the Congress.gov record lists, each with the GPO
-- jacket number and the GovInfo page (package CHRG-{congress}{hhrg|shrg|jhrg}{jacket}).
alter table committee_meetings
  add column if not exists witness_orgs text not null default '',
  add column if not exists transcripts jsonb not null default '[]';

create or replace function committee_meetings_witness_orgs() returns trigger
language plpgsql as $$
begin
  new.witness_orgs := coalesce((
    select string_agg(distinct nullif(trim(concat_ws(' | ', w->>'organization', w->>'position')), ''), ' ; ')
    from jsonb_array_elements(coalesce(new.witnesses, '[]'::jsonb)) w), '');
  return new;
end;
$$;

drop trigger if exists committee_meetings_witness_orgs on committee_meetings;
create trigger committee_meetings_witness_orgs before insert or update of witnesses on committee_meetings
  for each row execute function committee_meetings_witness_orgs();

-- Fill the column for meetings already stored.
update committee_meetings set witnesses = witnesses where jsonb_array_length(witnesses) > 0;

create extension if not exists pg_trgm with schema extensions;
create index if not exists committee_meetings_witness_orgs_trgm on committee_meetings
  using gin (witness_orgs extensions.gin_trgm_ops) where witness_orgs <> '';
create index if not exists committee_meetings_chamber_when_idx on committee_meetings (chamber, meeting_at desc);
create index if not exists committee_meetings_congress_when_idx on committee_meetings (congress, meeting_at desc);
