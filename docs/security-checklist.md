# Production Security Checklist

Use this checklist before going live and re-review at least quarterly. Every
item must be explicitly verified — do not check by assumption.

> This is decision-support analysis only, not financial advice. All investments
> involve risk.

## Authentication & Authorization

- [ ] `JWT_SECRET` is 64+ characters and unique per environment
- [ ] `JWT_REFRESH_SECRET` is different from `JWT_SECRET`
- [ ] Access tokens expire in <= 15 minutes
- [ ] Refresh tokens expire in <= 7 days
- [ ] Failed login attempts are rate-limited (max 5/min per IP, max 10/hour per email)
- [ ] Password storage uses bcrypt (cost >= 10) or argon2id
- [ ] 2FA enforced for all `admin` role users
- [ ] Session invalidation on password change
- [ ] Token revocation list (or short-lived tokens) supported

## Multi-Tenancy

- [ ] Every business endpoint has a `TenantGuard`
- [ ] All business queries filter by `tenant_id` at the ORM/repository layer
- [ ] Tenant ID is sourced from the JWT, never from request body or query string
- [ ] Cross-tenant access attempts are logged and alerted
- [ ] Tenant isolation tested via a dedicated integration test suite
- [ ] Public (global) data tables are explicitly marked and reviewed

## API Security

- [ ] CORS allowlist matches the production frontend origins only
- [ ] Rate limiting enabled per IP and per authenticated user
- [ ] Input validation on every endpoint (class-validator DTOs)
- [ ] No raw SQL except `$queryRaw` with parameter binding
- [ ] CSRF protection on state-changing requests for browser clients
- [ ] Helmet middleware enabled (CSP, XFO, HSTS, no-sniff)
- [ ] Request body size limits configured (default 100 KB; higher only where needed)

## Data Protection

- [ ] Database connection uses TLS (`sslmode=require`)
- [ ] Backup files encrypted at rest (gpg or storage-level encryption)
- [ ] PII fields (email, names, phone) tagged for GDPR / local compliance
- [ ] Audit log entry for every admin action and every data export
- [ ] No secrets in source code, `.env` files committed, or container image layers
- [ ] Secret scanner runs in CI (e.g. gitleaks, trufflehog)
- [ ] Logs scrubbed of tokens, passwords, and full bearer headers

## Infrastructure

- [ ] HTTPS enforced (HSTS header set, HTTP redirects to HTTPS with 301)
- [ ] TLS >= 1.2 only; legacy ciphers disabled
- [ ] Database NOT exposed to the public internet
- [ ] Redis NOT exposed without authentication
- [ ] MinIO / S3 buckets are private by default
- [ ] Container images scanned for CVEs in CI (Trivy / Grype)
- [ ] Dependencies have weekly Dependabot or Renovate updates
- [ ] Production hosts patched within 30 days of upstream CVE release
- [ ] Network policies / security groups restrict pod-to-pod traffic

## AI Safety

- [ ] No "Buy now", "Sell now", "Guaranteed", "Risk-free", "Sure winner" wording in any AI output
- [ ] Decision-support disclaimer present on every AI surface (UI + exports + emails)
- [ ] AI outputs traceable to source `data_id`, `agent`, `model`, `prompt_version`, `model_version`
- [ ] Compliance Agent enabled for every analysis run; gating is hard, not advisory
- [ ] Confidence and risk scores rendered alongside every label

## Monitoring & Alerting

- [ ] Prometheus alerts configured (`infra/prometheus/alert_rules.yml`)
- [ ] Alertmanager routing tested for both `default` and `pager` receivers
- [ ] Sentry / Loki capturing errors with PII scrubbing
- [ ] Health endpoints monitored by an external uptime service
- [ ] Critical alerts route to on-call (PagerDuty / Opsgenie / Squadcast)
- [ ] Dashboards exist for: API latency/error rate, jobs, source freshness, costs

## Incident Response

- [ ] Runbook reviewed quarterly (`docs/production-runbook.md`)
- [ ] On-call rotation defined and visible to the team
- [ ] Postmortem template ready (blameless format)
- [ ] Public status page configured for customer comms
- [ ] Tabletop exercise run at least once per quarter

## Sign-off

| Reviewer          | Date       | Signature / ticket |
|-------------------|------------|--------------------|
| Engineering lead  |            |                    |
| Security officer  |            |                    |
| Product owner     |            |                    |
| Compliance        |            |                    |
