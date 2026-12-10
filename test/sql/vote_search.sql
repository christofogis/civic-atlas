-- Fixture for search_votes (run by test/voteSearchSql.test.js against a scratch Postgres).
-- Minimal copies of only the tables the migration reads.
do $$ begin create role anon; exception when duplicate_object then null; end $$; do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create table bills (congress smallint, bill_type text, number integer, name text, short_title text, title text, policy_area text,
  primary key (congress, bill_type, number));
create table votes (vote_key integer generated always as identity unique,
  vote_id text primary key, chamber text, congress smallint, session smallint, roll_number integer, voted_at timestamptz,
  question text not null, description text, document_name text, result text not null, required text, amendment_ref text,
  yea_total smallint, nay_total smallint, present_total smallint, not_voting_total smallint, source_url text,
  bill_congress smallint, bill_type text, bill_number integer);

insert into bills values
 (119, 'hr', 1, 'One Big Farm Act', 'Farm Act', 'To provide for farms', 'Agriculture and Food'),
 (119, 'sjres', 221, null, null, 'A joint resolution on 100% of things_', 'Armed Forces and National Security');
insert into votes (vote_id, chamber, congress, session, roll_number, voted_at, question, description, document_name, result, source_url, bill_congress, bill_type, bill_number) values
 ('house-119-1-1','house',119,1,1,'2026-01-02T03:00:00Z','On Passage','Farm things','H R 1','Passed','u1',119,'hr',1),            -- 2026-01-01 in Washington
 ('house-119-1-2','house',119,1,2,'2026-01-03T17:00:00Z','On Motion to Table','Table the motion','H R 1','Agreed to','u2',119,'hr',1),
 ('senate-119-1-3','senate',119,1,3,'2026-01-03T20:00:00Z','On the Joint Resolution','S.J.Res. 221','S.J.Res. 221','Joint Resolution Rejected','u3',119,'sjres',221),
 ('senate-119-1-4','senate',119,1,4,'2026-01-04T20:00:00Z','On the Nomination','Confirmation: Jane Doe','PN1','Nomination Confirmed','u4',null,null,null),
 ('house-118-2-5','house',118,2,5,'2024-03-05T20:00:00Z','On Motion to Recommit','Recommit','H R 9','Failed','u5',null,null,null),
 ('house-119-1-6','house',119,1,6,'2026-01-05T20:00:00Z','Election of the Speaker','Speaker','','Guilty','u6',null,null,null),
 ('house-119-1-7','house',119,1,7,'2026-01-06T20:00:00Z','On Sustaining the Ruling','Ruling','','Not Well Taken','u7',null,null,null);
