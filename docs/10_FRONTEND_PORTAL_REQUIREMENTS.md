# 10 — Frontend Portal Requirements

## Goal

Create a premium SaaS portal where users can analyze EGX stocks and admins can see all background processes.

## Design Standard

Use:

- Next.js App Router.
- TypeScript.
- Tailwind.
- shadcn/ui.
- Dark/light mode.
- Arabic/English ready.
- RTL support.
- Responsive layout.
- Premium glass/neon SaaS aesthetic.
- Clear financial dashboard components.
- Status chips.
- Skeleton loaders.
- Empty states.
- Toast notifications.
- Inline errors.
- Audit drawers.

## Layout

Main shell:

- Topbar.
- Sidebar.
- Tenant switcher if allowed.
- Search bar for symbols/news.
- Notification bell.
- Theme toggle.
- Language toggle.
- User menu.

## Core Pages

## 1. Market Dashboard

Widgets:

- EGX indices.
- Market status.
- Top gainers.
- Top losers.
- Most active.
- Sector performance.
- AI hot stocks.
- Latest high-impact news.
- Latest disclosures.
- Alert feed.
- Data freshness banner.

## 2. Stock Intelligence Page

Sections:

- Header: symbol, company, sector, last price.
- Price chart.
- Volume chart.
- AI Decision Card.
- Confidence meter.
- Risk meter.
- Technical indicators.
- News impact.
- Disclosure impact.
- Social sentiment.
- Timeline.
- Agent outputs.
- Watchlist button.
- Alert rule shortcut.

Decision card shows:

- Final label.
- Final score.
- Confidence.
- Risk.
- Reasons.
- Warnings.
- Monitoring conditions.
- Last analysis time.
- Disclaimer.

## 3. AI Hot Stocks

Table:

- Symbol.
- Company.
- Price.
- Change.
- Volume spike.
- Technical score.
- News score.
- Social score.
- Risk score.
- Final label.
- Last analysis time.

Filters:

- Sector.
- Label.
- Risk.
- Volume.
- News impact.
- Social hype.
- Watchlist only.

## 4. News Intelligence

Features:

- News list.
- Source filter.
- Symbol filter.
- Sentiment filter.
- Impact filter.
- Cluster view.
- AI summary.
- Original source link.
- Timeline link.

## 5. Disclosure Intelligence

Features:

- EGX disclosures.
- Financial statements.
- Event type.
- AI summary.
- Impact score.
- Official source badge.
- PDF/text viewer.
- Extracted key numbers.
- Related stock link.

## 6. Social Monitor

Features:

- Trending symbols.
- Mention volume.
- Hype score.
- Rumor risk.
- Pump risk.
- Sentiment trend.
- Top keywords.
- Source breakdown.
- Confirmation status.

## 7. Watchlists

Features:

- Multiple watchlists.
- Symbol cards.
- Latest AI status.
- Latest alerts.
- Latest news/disclosures.
- Risk changes.
- Bulk alert configuration.

## 8. Alerts Center

Features:

- Alert inbox.
- Alert rules.
- Delivery status.
- Alert timeline.
- Mark read.
- Configure channels.
- Test rule.

## 9. Backtesting

Features:

- Strategy selection.
- Symbol selection.
- Date range.
- Results metrics.
- Chart.
- Trades table.
- Drawdown.
- Win rate.
- Disclaimer.

## 10. Operations Center

This is critical.

Sub-pages:

- Jobs.
- Scrapers.
- Agents.
- Queues.
- Sources.
- Data Freshness.
- AI Cost.
- Errors.
- Traces.

## Operations UI Requirements

### Jobs Page

Show:

- Running.
- Queued.
- Failed.
- Retrying.
- Dead letter.
- Last success.
- Duration.
- Retry button.
- Logs drawer.

### Agents Page

Show each agent card:

- Status.
- Running runs.
- Last run.
- Success rate.
- Latency.
- Model.
- Prompt version.
- Last error.
- Cost.
- Open latest output.

### Sources Page

Show:

- Source name.
- Type.
- Health.
- Last success.
- Last failure.
- Freshness.
- Rate limit.
- Collected rows.
- Error.
- Pause/resume controls.

### Data Freshness Page

Show:

- Market prices freshness.
- News freshness.
- Disclosures freshness.
- Social freshness.
- AI scores freshness.
- Indicators freshness.

## UX Rule

Never hide stale data.

If data is stale:

- Show banner.
- Show source status.
- Mark analysis as based on stale data.
- Reduce confidence score if appropriate.

## Arabic/English

All UI text must be localizable.

Support:

- Arabic labels.
- English labels.
- RTL layout.
- Arabic summaries.
- English summaries where available.

## Accessibility

- Keyboard navigation.
- Sufficient contrast.
- Clear loading states.
- Clear error states.
- Tooltips for financial indicators.

## Mobile Responsiveness

The portal should be usable on tablet and mobile, but primary target is desktop web.

## No Fake UI

Do not build static fake dashboards.

Every card must be connected to real backend endpoint or explicitly marked as placeholder during development with work log note.
