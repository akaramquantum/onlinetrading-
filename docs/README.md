# EGX AI Decision Intelligence Portal — Markdown Pack

This repository pack defines a SaaS multi-tenant portal for Egyptian Exchange (EGX) decision intelligence.

## Product Goal

Build a fully automated AI-powered market intelligence portal for the Egyptian Exchange.

The portal must:

- Collect market data automatically.
- Collect EGX disclosures automatically.
- Collect financial news automatically.
- Collect macro news automatically.
- Collect public social signals automatically where legally allowed.
- Run background agents automatically.
- Save every analysis with timeline, source references, agent outputs, confidence, risk score, and audit trail.
- Show the user everything happening in the background through a live operations dashboard.
- Support SaaS multi-tenancy with organizations, users, plans, permissions, and isolated data.
- Provide decision-support insights only.
- Never execute trades in Phase 1.
- Never claim guaranteed profit.
- Never require manual upload for normal operation.

## Files

1. `CLAUDE.md` — Root agent rules for Claude/Cursor.
2. `00_MASTER_IMPLEMENTATION_PLAN.md` — Full implementation roadmap.
3. `01_TARGET_ARCHITECTURE.md` — Full platform architecture.
4. `02_SAAS_MULTI_TENANT_ARCHITECTURE.md` — SaaS tenant/org architecture.
5. `03_DATA_SOURCES_AND_CONNECTORS.md` — APIs/scraping/data source architecture.
6. `04_AUTOMATED_NEWS_SCRAPING_ARCHITECTURE.md` — News crawling and intelligence.
7. `05_SOCIAL_INTELLIGENCE_ARCHITECTURE.md` — Public social monitoring and sentiment.
8. `06_AI_MULTI_AGENT_ORCHESTRATOR.md` — AI agents and orchestrator.
9. `07_BACKGROUND_AUTOMATION_AND_LIVE_OPS.md` — Jobs, queues, visible background operations.
10. `08_DATABASE_ERD_AND_DATA_MODEL.md` — Database design and table inventory.
11. `09_BACKEND_API_CONTRACTS.md` — Backend services and endpoints.
12. `10_FRONTEND_PORTAL_REQUIREMENTS.md` — User/admin UI requirements.
13. `11_MONITORING_AUDIT_AND_OBSERVABILITY.md` — Logs, metrics, tracing, audit.
14. `12_SECURITY_COMPLIANCE_AND_DISCLAIMERS.md` — Security and safe investment wording.
15. `13_TESTING_ACCEPTANCE_AND_EVIDENCE.md` — Test plan and proof artifacts.
16. `14_WORK_LOG_AND_PROGRESS_RULES.md` — Work log and anti-drift progress rules.
17. `15_ENVIRONMENT_AND_DEPLOYMENT.md` — Dev/staging/prod deployment requirements.
18. `16_PROMPTS_FOR_CLAUDE_EXECUTION.md` — Ready prompts to give Claude.

## Non-Negotiable Requirements

- No manual upload dependency.
- No fake completed work.
- No hidden background processes.
- No analysis without source traceability.
- No AI output without confidence, risk score, agent breakdown, model version, prompt version, and timestamp.
- No direct trading or broker execution in Phase 1.
- No scraping that violates source terms.
- No storing private social data.
- No SaaS tenant data leakage.
