-- Who has filed for each seat, for every election the site shows (House 2028; Senate 2028, 2030,
-- 2032). Adds what the FEC records about when and how a candidate registered. Not applied yet.
alter table candidates
  add column first_file_date date,        -- OpenFEC first_file_date: first Form 2 / report on file
  add column candidate_status text,       -- OpenFEC candidate_status: C statutory, F future, N not yet, P prior
  add column has_raised_funds boolean;    -- OpenFEC has_raised_funds: any receipts reported
comment on column candidates.first_file_date is 'Date the FEC first received a filing from this candidate (OpenFEC first_file_date).';
comment on column candidates.has_raised_funds is 'OpenFEC has_raised_funds: whether the candidate has reported raising money.';
