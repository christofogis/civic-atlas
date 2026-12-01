-- Stock trades page (/trades): aggregates over stock_trades_dedup (each trade once, from the
-- earliest filing that reported it), computed in the database so the browser never loads the
-- transactions. Values are disclosed only as ranges, so sums are kept as two numbers: the sum of
-- the lower bounds and the sum of the upper bounds. A range with no upper limit ("Over
-- $1,000,000") makes the upper sum unknown (null); open_ended counts those rows.
-- Use of this data is limited by 5 U.S.C. § 13107; nothing here prices, ranks or scores trades.

-- One key per security: the ticker as filed, else the asset name with entities and spacing
-- normalized. The same key is used to list a security's transactions below.
create or replace function trade_security_key(p_ticker text, p_name text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(upper(btrim(p_ticker)), ''),
                  lower(btrim(regexp_replace(replace(p_name, '&amp;', '&'), '\s+', ' ', 'g'))))
$$;

-- Period by transaction date as filed (null = no limit on that side).
-- Members and securities come back unsorted by value: the page sorts them and defaults to
-- alphabetical (members) or by number of transactions (securities, which ranks securities, not people).
-- Securities are the 300 with the most transactions in the period (ties by key); `securities_total`
-- says how many there were.
create or replace function trades_overview(p_from date default null, p_to date default null) returns jsonb
language sql stable set search_path = public as $$
  with t as (
    select d.*, trade_security_key(d.ticker, d.asset_name) as k
    from stock_trades_dedup d
    where (p_from is null or d.transaction_date >= p_from) and (p_to is null or d.transaction_date <= p_to)
  ),
  mem as (
    select bioguide_id, count(*) as n,
      count(*) filter (where transaction_type = 'purchase') as purchases,
      count(*) filter (where transaction_type like 'sale%') as sales,
      count(*) filter (where transaction_type = 'exchange') as exchanges,
      sum(amount_min) as vmin,
      case when count(*) filter (where amount_max is null) = 0 then sum(amount_max) end as vmax,
      count(*) filter (where amount_max is null) as open_ended,
      count(distinct ticker) as tickers,
      max(transaction_date) as last_date,
      count(*) filter (where days_to_file > 45 and not is_amendment) as late,
      count(*) filter (where not is_amendment) as original
    from t group by bioguide_id
  ),
  sec as (
    select k, mode() within group (order by btrim(replace(asset_name, '&amp;', '&'))) as name,
      max(upper(btrim(ticker))) filter (where nullif(btrim(ticker), '') is not null) as ticker,
      count(*) as n, count(distinct bioguide_id) as members,
      count(*) filter (where transaction_type = 'purchase') as purchases,
      count(*) filter (where transaction_type like 'sale%') as sales,
      count(*) filter (where transaction_type = 'exchange') as exchanges,
      sum(amount_min) as vmin,
      case when count(*) filter (where amount_max is null) = 0 then sum(amount_max) end as vmax,
      count(*) filter (where amount_max is null) as open_ended
    from t group by k
  ),
  top_sec as (select * from sec order by n desc, k limit 300)
  select jsonb_build_object(
    'summary', (select jsonb_build_object(
        'trades', count(*),
        'members', count(distinct bioguide_id),
        'purchases', count(*) filter (where transaction_type = 'purchase'),
        'sales', count(*) filter (where transaction_type like 'sale%'),
        'exchanges', count(*) filter (where transaction_type = 'exchange'),
        'vmin', sum(amount_min),
        'vmax', case when count(*) filter (where amount_max is null) = 0 then sum(amount_max) end,
        'open_ended', count(*) filter (where amount_max is null),
        'late', count(*) filter (where days_to_file > 45 and not is_amendment),
        'original', count(*) filter (where not is_amendment),
        'owner_self', count(*) filter (where owner = 'self'),
        'owner_spouse', count(*) filter (where owner = 'spouse'),
        'owner_joint', count(*) filter (where owner = 'joint'),
        'owner_child', count(*) filter (where owner = 'dependent child'),
        'owner_other', count(*) filter (where owner is null or owner not in ('self', 'spouse', 'joint', 'dependent child')),
        'first_date', min(transaction_date), 'last_date', max(transaction_date)) from t),
    'scanned_filings', (select count(*) from ptr_filings f where f.format = 'scanned'
        and (p_from is null or f.filed_date >= p_from) and (p_to is null or f.filed_date <= p_to)),
    'members', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.bioguide_id, 'name', d.name, 'last_name', d.last_name, 'party', d.party,
        'chamber', d.chamber, 'state', d.state, 'n', m.n, 'purchases', m.purchases, 'sales', m.sales,
        'exchanges', m.exchanges, 'vmin', m.vmin, 'vmax', m.vmax, 'open_ended', m.open_ended,
        'tickers', m.tickers, 'last_date', m.last_date, 'late', m.late, 'original', m.original)
        order by d.last_name, d.name)
      from mem m join member_directory d on d.bioguide_id = m.bioguide_id), '[]'::jsonb),
    'securities_total', (select count(*) from sec),
    'securities', coalesce((select jsonb_agg(to_jsonb(s) order by s.n desc, s.k) from top_sec s), '[]'::jsonb),
    'months', coalesce((select jsonb_agg(jsonb_build_object('m', mo, 'purchase', p, 'sale', s, 'exchange', x) order by mo)
      from (select to_char(transaction_date, 'YYYY-MM') as mo,
              count(*) filter (where transaction_type = 'purchase') as p,
              count(*) filter (where transaction_type like 'sale%') as s,
              count(*) filter (where transaction_type = 'exchange') as x
            from t group by 1) q), '[]'::jsonb)
  )
$$;

-- The transactions in one security (key from trades_overview) in the same period, newest first,
-- at most 300, with the member and the filing each came from; and every member who reported it
-- in the period with how many transactions, A to Z.
create or replace function trades_security(p_key text, p_from date default null, p_to date default null) returns jsonb
language sql stable set search_path = public as $$
  with t as (
    select d.*, trade_security_key(d.ticker, d.asset_name) as k
    from stock_trades_dedup d
    where (p_from is null or d.transaction_date >= p_from) and (p_to is null or d.transaction_date <= p_to)
  ), pick as (select * from t where k = p_key)
  select jsonb_build_object(
    'total', (select count(*) from pick),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', g.bioguide_id, 'name', g.name, 'party', g.party,
        'chamber', g.chamber, 'state', g.state, 'n', g.n) order by g.last_name, g.name)
      from (select p.bioguide_id, d.name, d.last_name, d.party, d.chamber, d.state, count(*) as n
            from pick p join member_directory d on d.bioguide_id = p.bioguide_id
            group by 1, 2, 3, 4, 5, 6) g), '[]'::jsonb),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.bioguide_id, 'name', d.name, 'party', d.party, 'chamber', d.chamber, 'state', d.state,
        'owner', x.owner, 'type', x.transaction_type, 'date', x.transaction_date, 'amount', x.amount_text,
        'asset', x.asset_name, 'filed', x.filed_date, 'url', x.source_url, 'amended', x.is_amendment,
        'days', x.days_to_file) order by x.transaction_date desc, d.last_name)
      from (select * from pick order by transaction_date desc limit 300) x
      join member_directory d on d.bioguide_id = x.bioguide_id), '[]'::jsonb))
$$;
