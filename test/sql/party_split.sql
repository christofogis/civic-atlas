-- Fixture for member_party_split (run by test/partySplitSql.test.js against a scratch Postgres).
-- Minimal copies of only the tables the migration reads.
do $$ begin create role anon; exception when duplicate_object then null; end $$; do $$ begin create role authenticated; exception when duplicate_object then null; end $$; do $$ begin create role service_role; exception when duplicate_object then null; end $$;
create table congresses (n smallint primary key);
create table members (bioguide_id text primary key);
create table terms (bioguide_id text, chamber text, start_date date, end_date date, caucus text);
create table bills (congress smallint, bill_type text, number integer, short_title text, title text, policy_area text,
  primary key (congress, bill_type, number));
create table votes (vote_key integer generated always as identity unique,
  vote_id text primary key, chamber text, congress smallint, voted_at timestamptz, question text, description text, document_name text,
  result text, source_url text, bill_congress smallint, bill_type text, bill_number integer,
  yea_total smallint, nay_total smallint, required text, amendment_ref text);
create table vote_positions (vote_key integer references votes (vote_key), bioguide_id text,
  position text, position_category text, party_at_vote text, state_at_vote char(2), primary key (vote_key, bioguide_id));
create table member_vote_stats (bioguide_id text, congress smallint, chamber text, scoring_party text, roll_calls int,
  missed int, party_split_votes int, with_party int, computed_at timestamptz default now(), primary key (bioguide_id, congress, chamber));
create function refresh_member_vote_stats() returns integer language sql as 'select 0';

insert into bills values (119, 'hr', 1, 'Test Act', 'A test', 'Taxation');
insert into votes (vote_id, chamber, congress, voted_at, question, result, source_url, bill_congress, bill_type, bill_number) values
 ('house-119-1-1','house',119,'2026-01-01','On Passage','Passed','u1',119,'hr',1),   -- split
 ('house-119-1-2','house',119,'2026-01-02','On Motion','Agreed','u2',null,null,null), -- everyone yes: not split
 ('house-119-1-3','house',119,'2026-01-03','On Passage','Failed','u3',null,null,null), -- split, D no / R yes
 ('house-119-1-4','house',119,'2026-01-04','On Motion','Agreed','u4',null,null,null), -- D tied 2-2: not split
 ('house-118-2-5','house',118,'2024-01-05','On Passage','Passed','u5',null,null,null); -- split, other Congress

-- vote 1: D side yes (D1 D2 D3 yes, D4 no), R side no (R1 yes, R2 R3 R4 no); I1 no; I2 yes; DEL has no vote
insert into vote_positions (vote_key, bioguide_id, position, position_category, party_at_vote, state_at_vote)
select v.vote_key, x.b, x.pos, x.cat, x.party, 'CA'
from votes v join (values
 ('house-119-1-1','D1','Yea','yes','Democrat'),('house-119-1-1','D2','Yea','yes','Democrat'),('house-119-1-1','D3','Yea','yes','Democrat'),('house-119-1-1','D4','Nay','no','Democrat'),
 ('house-119-1-1','R1','Yea','yes','Republican'),('house-119-1-1','R2','Nay','no','Republican'),('house-119-1-1','R3','Nay','no','Republican'),('house-119-1-1','R4','Nay','no','Republican'),
 ('house-119-1-1','I1','Nay','no','Independent'),('house-119-1-1','I2','Yea','yes','Independent'),
 ('house-119-1-2','D1','Yea','yes','Democrat'),('house-119-1-2','R1','Yea','yes','Republican'),
 -- vote 3: D side no (D1 D2 D3 no, D4 yes; D1 not voting instead), R side yes
 ('house-119-1-3','D1','Not Voting','not_voting','Democrat'),('house-119-1-3','D2','Nay','no','Democrat'),('house-119-1-3','D3','Nay','no','Democrat'),('house-119-1-3','D4','Yea','yes','Democrat'),
 ('house-119-1-3','R1','Yea','yes','Republican'),('house-119-1-3','R2','Present','present','Republican'),('house-119-1-3','R3','Yea','yes','Republican'),('house-119-1-3','R4','Nay','no','Republican'),
 ('house-119-1-3','I1','Nay','no','Independent'),('house-119-1-3','I2','Yea','yes','Independent'),
 ('house-119-1-4','D1','Yea','yes','Democrat'),('house-119-1-4','D2','Yea','yes','Democrat'),('house-119-1-4','D3','Nay','no','Democrat'),('house-119-1-4','D4','Nay','no','Democrat'),('house-119-1-4','R1','Nay','no','Republican'),
 ('house-118-2-5','D1','Yea','yes','Democrat'),('house-118-2-5','D4','Yea','yes','Democrat'),('house-118-2-5','R1','Nay','no','Republican'),('house-118-2-5','R2','Nay','no','Republican')
) as x(vid, b, pos, cat, party) on x.vid = v.vote_id;

-- I1 caucuses with Democrats (scored as such); I2 has no caucus recorded.
insert into member_vote_stats (bioguide_id, congress, chamber, scoring_party) values ('I1', 119, 'house', 'Democrat'), ('I2', 119, 'house', 'Independent');
