-- Loans to a campaign, per FEC candidate ID and cycle, from the OpenFEC candidate totals the weekly
-- FEC job already reads (no new calls): loans_made_by_candidate (Form 3 line 13a, loans the
-- candidate made or guaranteed) and all_other_loans (line 13b, e.g. bank loans). Shown beside the
-- candidate's own contributions (candidate_self_funding), which are not loans. Null until the next
-- FEC run after this migration; scripts/ingest/fec.mjs writes them only once these columns exist.
alter table finance_summaries
  add column loans_from_candidate numeric(14, 2),
  add column other_loans          numeric(14, 2);

comment on column finance_summaries.loans_from_candidate is 'OpenFEC loans_made_by_candidate: loans made or guaranteed by the candidate in the cycle.';
comment on column finance_summaries.other_loans is 'OpenFEC all_other_loans: loans from other sources (e.g. banks) in the cycle.';
