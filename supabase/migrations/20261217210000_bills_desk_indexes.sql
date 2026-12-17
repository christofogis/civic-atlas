-- The home page's "President's desk" and /week ask bills for the few hundred rows with a recent
-- presented, vetoed or became-law date. With no index on those columns each request read all ~40,000
-- rows (82 MB); through the API they averaged 0.5-1.7 s and peaked at 8 s, past the anonymous role's
-- 3 s statement timeout, so the cards intermittently failed (500, "canceling statement due to
-- statement timeout"; site check, Dec 17, 2026). Partial indexes hold only the dated rows (under 500
-- each), so they're small and cheap to keep up to date.
create index if not exists bills_presented_date_idx on bills (presented_date) where presented_date is not null;
create index if not exists bills_vetoed_date_idx on bills (vetoed_date) where vetoed_date is not null;
create index if not exists bills_became_law_date_idx on bills (became_law_date) where became_law_date is not null;
