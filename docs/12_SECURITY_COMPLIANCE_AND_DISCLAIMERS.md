# 12 — Security, Compliance, and Disclaimers

## Scope

The portal provides decision-support analysis only.

It must not execute trades or claim guaranteed results.

## Required Disclaimer

Show in footer and AI outputs:

> This platform provides data analysis and decision-support insights only. It is not financial advice. All investments involve risk. Users are responsible for their own investment decisions.

Arabic:

> هذه المنصة تقدم تحليلات وبيانات مساعدة لاتخاذ القرار فقط، ولا تعتبر نصيحة استثمارية أو ضمانًا للربح. جميع الاستثمارات تحمل مخاطر، والمستخدم مسؤول عن قراراته الاستثمارية.

## Prohibited Phrases

Do not use:

- اشتري فورًا
- بيع فورًا
- مكسب مضمون
- ربح أكيد
- بدون مخاطرة
- السهم سيصعد مؤكد
- ادخل بكل رأس المال
- فرصة لا تعوض مضمونة

## Allowed Labels

Use:

- Strong Watch.
- Watch.
- Wait for Confirmation.
- Neutral.
- High Risk.
- Avoid for Now.
- Positive Momentum.
- Negative Pressure.
- Rumor Risk.
- Data Insufficient.

## Data Compliance

For sources:

- Use official APIs when possible.
- Respect website terms.
- Do not bypass authentication.
- Do not scrape private content.
- Do not overload websites.
- Keep source references.
- Avoid redistributing copyrighted articles.
- Store summaries and metadata unless licensed.

## Social Compliance

Do not:

- Collect private messages.
- Collect private group data.
- Reveal personal profiles.
- Create fake users.
- Circumvent platform restrictions.
- Encourage coordinated market behavior.

Store social data as aggregated intelligence whenever possible.

## SaaS Security

Required:

- JWT access and refresh tokens.
- Secure password hashing.
- Optional 2FA.
- Tenant isolation.
- RBAC.
- Rate limiting.
- API validation.
- Input sanitization.
- SQL injection protection through ORM/parameterized queries.
- XSS protection.
- CSRF protection where applicable.
- Secure headers.
- Audit logs.
- Secret management.
- Environment separation.

## Secrets

Never commit:

- API keys.
- DB passwords.
- JWT secrets.
- SMTP credentials.
- Cloud keys.
- LLM provider keys.

Use:

- `.env.example`
- secret manager in production.
- CI secret scan.

## Tenant Isolation Checks

Every API must check:

- authenticated user.
- tenant_id.
- permission.
- resource ownership.

## Admin Controls

Admin actions must be audited:

- source pause/resume.
- job retry.
- role changes.
- feature flags.
- tenant status changes.
- data export.

## AI Safety

AI output must:

- Be explainable.
- Include confidence.
- Include risk.
- Include data freshness.
- Include disclaimer.
- Include source references.
- Avoid certainty.
- Avoid market manipulation language.

## Source Reliability

Each source must have trust score.

Official disclosures receive high trust.

Social posts receive low trust unless confirmed.

## Risk Warning Rules

If social hype exists without official confirmation:

- Mark Rumor Risk.
- Reduce confidence.
- Show warning.

If data is stale:

- Show stale data warning.
- Reduce confidence.
- Avoid strong labels.

If AI agents disagree:

- Show conflict.
- Use Wait for Confirmation or Data Insufficient.

## Production Security Checklist

- HTTPS enforced.
- Secure cookies.
- Rate limits.
- CORS restricted.
- Swagger disabled or protected in production.
- Backups encrypted.
- Logs do not expose secrets.
- Error messages do not leak internals.
- Dependency scan.
- Container scan.
- Database least privilege.
