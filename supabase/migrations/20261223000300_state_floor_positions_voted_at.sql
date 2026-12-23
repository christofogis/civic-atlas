-- The vote's date and session on each position, so a member's votes are read newest first from one index
-- (the joined query timed out under the 3 s limit for the browser role).
alter table state_floor_positions add column if not exists voted_at timestamp;
alter table state_floor_positions add column if not exists session text;
update state_floor_positions p set voted_at = v.voted_at, session = v.session from state_floor_votes v where v.vote_key = p.vote_key and p.voted_at is null;
create index if not exists state_floor_positions_member_date_idx on state_floor_positions (district, printed_name, voted_at desc);
