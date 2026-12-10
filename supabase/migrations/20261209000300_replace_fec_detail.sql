-- Replace one candidate-cycle's FEC detail rows in a single transaction.
-- The ingest used to delete a candidate-cycle's rows and then insert the new ones in separate requests; a timeout or
-- API/network failure between the two left that member with no donors, employers or PACs, which the site shows as a
-- real zero. A function body runs as one transaction, so either all of the new rows replace the old ones or nothing
-- changes. A NULL argument leaves that table's rows alone (for example when the PAC bulk file could not be read).
create function replace_fec_detail(
  p_cand text, p_cycle smallint,
  p_by_size jsonb, p_employers jsonb, p_outside jsonb, p_by_state jsonb, p_committees jsonb
) returns integer
language plpgsql
set search_path = public
as $$
declare n integer := 0; c integer;
begin
  if p_by_size is not null then
    delete from finance_by_size where fec_candidate_id = p_cand and cycle = p_cycle;
    insert into finance_by_size select * from jsonb_populate_recordset(null::finance_by_size, p_by_size);
    get diagnostics c = row_count; n := n + c;
  end if;
  if p_employers is not null then
    delete from finance_top_employers where fec_candidate_id = p_cand and cycle = p_cycle;
    insert into finance_top_employers select * from jsonb_populate_recordset(null::finance_top_employers, p_employers);
    get diagnostics c = row_count; n := n + c;
  end if;
  if p_outside is not null then
    delete from outside_spending where fec_candidate_id = p_cand and cycle = p_cycle;
    insert into outside_spending select * from jsonb_populate_recordset(null::outside_spending, p_outside);
    get diagnostics c = row_count; n := n + c;
  end if;
  if p_by_state is not null then
    delete from finance_by_state where fec_candidate_id = p_cand and cycle = p_cycle;
    insert into finance_by_state select * from jsonb_populate_recordset(null::finance_by_state, p_by_state);
    get diagnostics c = row_count; n := n + c;
  end if;
  if p_committees is not null then
    delete from finance_committee_contributions where fec_candidate_id = p_cand and cycle = p_cycle;
    insert into finance_committee_contributions select * from jsonb_populate_recordset(null::finance_committee_contributions, p_committees);
    get diagnostics c = row_count; n := n + c;
  end if;
  return n;
end;
$$;

revoke all on function replace_fec_detail(text, smallint, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function replace_fec_detail(text, smallint, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
