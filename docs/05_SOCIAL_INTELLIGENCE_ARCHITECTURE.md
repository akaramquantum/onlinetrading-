# 05 — Social Intelligence Architecture

## Goal

Automatically monitor legally accessible public social content to detect market attention, hype, fear, rumor risk, and sentiment around EGX stocks.

The platform must never depend on private content or terms-violating scraping.

## Sources

Potential sources:

- X/Twitter public data through official API if available.
- Telegram public channels where legally allowed.
- YouTube public comments from public market videos.
- Public Facebook pages only if terms allow.
- Public forums and blogs.
- Google Trends for attention signals.

## Compliance Rules

Do not:

- Scrape private groups.
- Bypass login.
- Use fake accounts.
- Store personal private data.
- Expose personal author identities in UI unless public and legally allowed.
- Encourage pump/dump behavior.

Prefer storing:

- Aggregated counts.
- Hashed author ID.
- Source URL.
- Text snippet only if allowed.
- Sentiment result.
- Symbol link.
- Risk category.

## Pipeline

```text
Social Source Registry
  ↓
Collector Worker
  ↓
Raw Social Store
  ↓
Text Cleaner
  ↓
Spam/Bot Filter
  ↓
Symbol Matcher
  ↓
Arabic Sentiment Processor
  ↓
Hype/Rumor Detector
  ↓
Aggregate Metrics
  ↓
Timeline Event
  ↓
Alert Rules
```

## Source Registry

```text
social_sources
- id
- name
- platform
- url_or_api_query
- access_method
- enabled
- trust_score
- legal_note
- refresh_interval_minutes
- last_success_at
- last_failure_at
```

## Social Post Storage

```text
social_posts
- id
- source_id
- platform
- external_post_id_hash
- author_hash
- text
- published_at
- collected_at
- url
- language
- raw_json_path
```

## Processing

### Text Cleaner

- Normalize Arabic letters.
- Remove repeated emojis.
- Remove spam links.
- Detect language.
- Extract hashtags.
- Extract cashtags.
- Extract company names.
- Extract slang.

### Spam/Bot Filter

Score based on:

- Repeated text.
- Same author repeated frequency.
- Excessive emojis.
- Link-only posts.
- Same message across many channels.
- Newly seen source with high volume.

### Symbol Matching

Use:

- Symbol aliases.
- Arabic names.
- English names.
- Abbreviations.
- Hashtags.
- Common slang.

### Sentiment

Scores:

- sentiment_score: -100 to +100.
- hype_score: 0 to 100.
- fear_score: 0 to 100.
- rumor_risk: 0 to 100.
- pump_risk: 0 to 100.
- confidence_score: 0 to 100.

## Rumor Rules

### High Rumor Risk

```text
IF social_volume_spike > 300%
AND official_disclosure_found = false
AND trusted_news_confirmation = false
THEN status = High Rumor Risk
```

### Confirmed Momentum Candidate

```text
IF social_sentiment positive
AND volume_spike confirmed
AND price_breakout confirmed
AND official_news_or_disclosure positive
THEN status = Positive Momentum Candidate
```

### Pump Risk

```text
IF hype_score > 85
AND repeated phrases detected
AND low liquidity
AND no official confirmation
THEN pump_risk = high
```

## Aggregates

Create hourly/daily aggregates:

```text
social_symbol_metrics
- symbol
- bucket_start
- bucket_end
- mentions_count
- unique_author_count
- sentiment_score
- hype_score
- fear_score
- rumor_risk
- pump_risk
- top_keywords
```

## UI

### Social Monitor Page

Show:

- Trending symbols.
- Mention volume.
- Sentiment.
- Hype.
- Rumor risk.
- Pump risk.
- Top keywords.
- Source breakdown.
- Official confirmation status.

### Stock Page Social Tab

Show:

- Social sentiment chart.
- Mentions over time.
- Hype vs price.
- Rumor warning.
- Top keywords.
- Related timeline events.

## Operations Visibility

Admin must see:

- Social collectors status.
- Source failures.
- Posts collected.
- Posts discarded as spam.
- Symbol match rate.
- Sentiment processing latency.
- Aggregation jobs.
