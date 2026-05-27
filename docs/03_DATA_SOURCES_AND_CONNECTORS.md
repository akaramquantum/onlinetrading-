# 03 — Data Sources and Connectors

## Goal

Automatically collect all required data without manual upload.

The system must support multiple provider types:

- Official EGX public pages.
- Licensed vendor APIs.
- Financial news sources.
- Macro sources.
- Public social sources.
- Future paid data feeds.

## Important Legal Rule

Use official APIs where available.

For scraping:

- Respect robots.txt where applicable.
- Respect source terms.
- Do not bypass login.
- Do not scrape private content.
- Do not overload source websites.
- Store source URL and timestamp.
- Prefer storing summaries and metadata over republishing copyrighted full articles.

## Official EGX Sources

Use EGX official site for:

- Listed securities.
- Today's market watch.
- Indices.
- Disclosures.
- Financial statements.
- News.
- Reports and publications.

EGX official website states it displays stocks, bonds, financial securities, EGX indices, trading/listing rules and regulations, plus market information pages.

## Vendor Sources

Prepare adapters for:

### ICE

Potential use:

- Streaming EGX data.
- Equities/ETFs.
- Bonds.
- Indices.
- Level 1.
- Level 2.
- Historical.
- End-of-day.
- APIs.

### Twelve Data

Potential use:

- Exchange metadata.
- Trading hours.
- API data endpoints.
- Market status.
- Historical prices if subscribed.

### EODHD

Potential use:

- Historical prices.
- Market holidays.
- Trading hours.
- Exchange metadata.
- End-of-day data.

## Provider Adapter Interface

Every provider must implement:

```text
id
name
provider_type
supports_realtime
supports_delayed
supports_historical
supports_disclosures
supports_news
supports_social
rate_limit_policy
fetch()
parse()
normalize()
validate()
health_check()
```

## Source Registry Table

```text
data_sources
- id
- name
- type
- access_method
- base_url
- api_base_url
- auth_type
- enabled
- priority
- trust_score
- refresh_interval_seconds
- rate_limit_per_minute
- last_success_at
- last_failure_at
- failure_count
- terms_note
- created_at
- updated_at
```

## Market Data Priority

Use source priority:

```text
1. Licensed real-time vendor if available.
2. Licensed delayed vendor if available.
3. EGX official source.
4. Secondary public source for validation.
5. Manual emergency override only, not primary operation.
```

## Data Types

### Securities Master

Fields:

- symbol
- isin
- company_name_ar
- company_name_en
- sector
- market
- board
- currency
- status
- listing_date
- aliases

### Price Data

Fields:

- symbol
- session_date
- timestamp
- open
- high
- low
- close
- last
- change
- change_percent
- volume
- turnover
- trades_count
- source_id
- quality_score

### Indices

Fields:

- index_code
- index_name
- last_value
- change
- change_percent
- timestamp
- source_id

### Disclosures

Fields:

- symbol
- title
- published_at
- document_url
- document_type
- raw_text
- pdf_path
- source_id

### Financial Statements

Fields:

- symbol
- period
- statement_type
- values_json
- document_url
- extracted_at
- source_id

## Connector Jobs

```text
sync_listed_securities
collect_market_prices
collect_indices
collect_disclosures
collect_financial_statements
collect_egx_news
collect_reports
collect_vendor_prices
validate_market_data
reconcile_provider_prices
```

## Data Quality Rules

Reject or flag:

- Negative volume.
- Price = 0 during active session unless valid.
- Huge change beyond configured threshold.
- Timestamp older than allowed.
- Missing symbol mapping.
- Duplicate disclosure.
- Same URL already processed.
- Same title and content hash already processed.

## Data Freshness Rules

Each source has SLA:

```text
market_prices: must refresh during session every configured interval
disclosures: must refresh every 2-5 minutes during session
news: every 5-15 minutes
social: every 5-15 minutes
macro: every 15-60 minutes
```

## Fallback Rules

If primary source fails:

1. Mark source unhealthy.
2. Log failure.
3. Retry with backoff.
4. Use secondary source if available.
5. Show UI warning.
6. Do not silently continue with stale data.
7. Create source health event.

## Source Health UI

Show:

- Source name.
- Status.
- Last success.
- Last failure.
- Freshness.
- Rows collected.
- Error message.
- Retry count.
- Queue status.
- Next scheduled run.
