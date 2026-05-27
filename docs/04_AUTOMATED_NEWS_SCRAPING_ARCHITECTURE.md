# 04 — Automated News Scraping Architecture

## Goal

Automatically collect, clean, deduplicate, classify, link, and analyze news related to EGX stocks and the Egyptian economy.

No manual upload should be required.

## News Source Types

### Official

- EGX news.
- EGX disclosures.
- EGX financial statements.
- FRA announcements.
- Central Bank of Egypt.
- Ministry of Finance.
- Cabinet.
- Company investor relations pages.

### Financial Media

- Mubasher.
- CNBC Arabia.
- Asharq Business.
- Al Arabiya Business.
- Daily News Egypt.
- Enterprise.
- Local business newspapers.
- Licensed Reuters/Bloomberg if subscribed.

### Macro

- USD/EGP.
- Gold.
- Interest rates.
- Inflation.
- Treasury bills.
- IMF.
- Government offerings.
- Tax/regulatory news.

## Pipeline

```text
Source Registry
  ↓
Scheduler
  ↓
Collector Worker
  ↓
Raw Article Store
  ↓
Parser/Normalizer
  ↓
Deduplication
  ↓
Symbol Matcher
  ↓
Article Classifier
  ↓
AI News Agent
  ↓
Timeline Event
  ↓
Alert Evaluation
```

## Source Registry

```text
news_sources
- id
- tenant_scope: global/custom
- name
- type: official/financial/macro/company_ir
- url
- access_method: rss/api/html/playwright
- language
- country
- enabled
- trust_score
- refresh_interval_minutes
- requires_javascript
- terms_note
- last_success_at
- last_failure_at
```

## Collector Worker

Responsibilities:

- Fetch source content.
- Save raw HTML/JSON/RSS.
- Save source timestamp.
- Calculate content hash.
- Create scraper run record.
- Push to normalization queue.

Never skip raw storage. Raw snapshots are needed for audit.

## Parser/Normalizer

Extract:

- title.
- body.
- author if available.
- source.
- published_at.
- url.
- image url if allowed.
- tags.
- language.
- source category.

## Deduplication

Use:

- URL hash.
- Title hash.
- SimHash/minhash for text similarity.
- Same source + same timestamp.
- Cluster articles about same event.

Create:

```text
news_clusters
- id
- cluster_title
- primary_article_id
- symbols
- first_seen_at
- last_seen_at
- article_count
```

## Symbol Matching

Use:

- Symbol.
- ISIN.
- Arabic company name.
- English company name.
- Brand names.
- Common abbreviations.
- Historical aliases.
- Fuzzy matching.
- Manual alias table created by admin only as configuration, not daily manual process.

## News Classification

Classify news into:

- Earnings.
- Dividend.
- Capital increase.
- Acquisition.
- Contract.
- Legal/regulatory.
- Management change.
- Macro.
- Sector news.
- Rumor.
- Analyst opinion.
- Market summary.
- Trading halt/resume.
- Other.

## AI News Agent Output

```json
{
  "article_id": "ARTICLE_ID",
  "symbols": ["SYMBOL"],
  "event_type": "earnings",
  "summary_ar": "ملخص عربي قصير",
  "summary_en": "Short English summary",
  "sentiment": "positive|neutral|negative|mixed",
  "impact_score": 0,
  "urgency_score": 0,
  "confidence_score": 0,
  "key_numbers": [],
  "risks": [],
  "recommended_label": "Watch",
  "requires_official_confirmation": false
}
```

## Timeline Events

Create event when:

- High impact article detected.
- Official source published.
- Multiple sources confirm same event.
- News sentiment changed materially.
- News is linked to watchlisted stock.

## Alert Rules

Example:

```text
If user watches symbol
AND news impact_score >= 75
AND source trust_score >= 70
THEN send alert.
```

## News UI

### News Intelligence Page

Show:

- Source.
- Time.
- Title.
- Symbols.
- AI summary.
- Sentiment.
- Impact score.
- Trust score.
- Cluster count.
- View raw/source link.
- Timeline link.

### Stock Page News Tab

Show:

- News timeline.
- Official vs non-official.
- Positive/negative/mixed labels.
- AI explanation.
- Impact trend.

## Operations Visibility

Admin must see:

- Active news scrapers.
- Last run by source.
- New articles collected.
- Duplicates removed.
- Parse failures.
- Symbol matching failures.
- AI analysis failures.
- Source health.
- Queue depth.
