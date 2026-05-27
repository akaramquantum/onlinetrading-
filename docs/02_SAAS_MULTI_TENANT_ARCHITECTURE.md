# 02 — SaaS Multi-Tenant Architecture

## Goal

Build the portal as a SaaS platform where multiple organizations can subscribe and use the same platform safely.

Example tenants:

- Retail investor group.
- Investment education company.
- Internal analyst team.
- Financial content provider.
- Research office.

## Tenant Model

```text
Tenant
  └─ Organizations
      └─ Users
          └─ Roles
              └─ Permissions
```

## Recommended Entities

### tenants

Fields:

- id
- name
- slug
- primary_domain
- status
- plan_id
- billing_status
- created_at
- updated_at

### organizations

Fields:

- id
- tenant_id
- name
- legal_name
- country
- timezone
- default_language
- status
- created_at
- updated_at

### users

Fields:

- id
- tenant_id
- org_id
- full_name
- email
- password_hash
- status
- last_login_at
- two_factor_enabled
- created_at
- updated_at

### roles

Fields:

- id
- tenant_id
- name
- description
- is_system_role

### permissions

Fields:

- id
- key
- name
- description
- category

### role_permissions

Fields:

- role_id
- permission_id

### user_roles

Fields:

- user_id
- role_id

## Permission Keys

Use granular permissions.

```text
market.view
stocks.view
stocks.analysis.view
watchlist.manage
alerts.manage
news.view
disclosures.view
social.view
ai.run
ai.view_audit
operations.view
operations.retry_jobs
admin.users.manage
admin.roles.manage
admin.tenant.manage
billing.manage
```

## Plans

### Free / Trial

- Delayed data.
- Limited watchlist.
- Limited alerts.
- Basic AI summaries.
- No advanced operations visibility.

### Pro

- More watchlists.
- More alerts.
- AI hot stocks.
- Social sentiment.
- Daily summaries.
- Backtesting.

### Business

- Team users.
- Advanced audit.
- Operations center.
- Custom alert rules.
- Export reports.
- API access if allowed.

### Enterprise

- Dedicated deployment optional.
- Custom data vendors.
- SSO.
- SLA.
- Custom source integrations.

## Tenant Isolation Rules

Every tenant-specific query must filter by:

```text
tenant_id
org_id when applicable
```

Never expose:

- Watchlists across tenants.
- Alerts across tenants.
- Saved reports across tenants.
- User portfolios across tenants.
- Billing records across tenants.
- Audit records across tenants.

## Shared Data Rules

Market-wide public data can be shared:

- Securities master.
- Prices.
- EGX disclosures.
- Public news.
- Aggregated social signals.
- Global AI stock scores.

But tenant-specific interpretations must be separate if customized by:

- Tenant preferences.
- Alert rules.
- Watchlist.
- Portfolio context.
- Risk profile.

## Tenant Settings

Allow each tenant to configure:

- Default language.
- Timezone.
- Market refresh preference.
- Enabled notification channels.
- AI analysis depth.
- Risk appetite labels.
- Watchlist limits.
- Alert limits.
- Social sources allowed.
- News sources allowed.

## SaaS Admin Screens

### Platform Super Admin

- Tenants.
- Plans.
- System health.
- Global source health.
- Job queues.
- AI cost.
- Usage by tenant.
- Billing status.
- Feature flags.

### Tenant Admin

- Users.
- Roles.
- Watchlist policies.
- Alert policies.
- Notification settings.
- Tenant audit logs.
- Subscription usage.

### Normal User

- Dashboard.
- Stock intelligence.
- Watchlists.
- Alerts.
- Saved reports.

## Usage Metering

Track:

- AI analysis runs per tenant.
- Alerts sent per tenant.
- Watchlist count.
- Users count.
- API calls if enabled.
- Storage usage.
- Social scans consumed.
- Backtests run.

## Billing-Ready Events

Create usage events:

```text
AI_ANALYSIS_RUN
ALERT_SENT
WATCHLIST_SYMBOL_ADDED
BACKTEST_RUN
REPORT_GENERATED
SOCIAL_SCAN_RUN
API_CALL
```

## Feature Flags

Support feature flags:

```text
feature.social_intelligence
feature.backtesting
feature.advanced_alerts
feature.operations_center
feature.export_reports
feature.api_access
feature.real_time_data
```

## SaaS Security

Must include:

- Tenant guard in every API.
- Permission guard.
- Rate limits per tenant.
- Audit logs.
- Session management.
- Optional 2FA.
- Password policy.
- Invite flow.
- User disable flow.
- Data export control.
