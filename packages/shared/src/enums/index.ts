export enum TenantStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  TRIAL = 'trial',
  CANCELLED = 'cancelled',
}

export enum UserStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  INVITED = 'invited',
  BLOCKED = 'blocked',
}

export enum JobStatus {
  SCHEDULED = 'scheduled',
  QUEUED = 'queued',
  RUNNING = 'running',
  SUCCESS = 'success',
  FAILED = 'failed',
  RETRYING = 'retrying',
  DEAD_LETTER = 'dead_letter',
  CANCELLED = 'cancelled',
  SKIPPED = 'skipped',
}

export enum JobType {
  SYNC_LISTED_SECURITIES = 'sync_listed_securities_job',
  COLLECT_MARKET_PRICES = 'collect_market_prices_job',
  COLLECT_INDICES = 'collect_indices_job',
  COLLECT_EGX_DISCLOSURES = 'collect_egx_disclosures_job',
  COLLECT_FINANCIAL_STATEMENTS = 'collect_financial_statements_job',
  COLLECT_EGX_NEWS = 'collect_egx_news_job',
  COLLECT_FINANCIAL_NEWS = 'collect_financial_news_job',
  COLLECT_MACRO_NEWS = 'collect_macro_news_job',
  COLLECT_SOCIAL_SIGNALS = 'collect_social_signals_job',
  NORMALIZE_MARKET_DATA = 'normalize_market_data_job',
  NORMALIZE_NEWS = 'normalize_news_job',
  NORMALIZE_DISCLOSURES = 'normalize_disclosures_job',
  CALCULATE_INDICATORS = 'calculate_indicators_job',
  RUN_SYMBOL_AI_ANALYSIS = 'run_symbol_ai_analysis_job',
  RUN_HOT_STOCKS_SCAN = 'run_hot_stocks_scan_job',
  RUN_DAILY_MARKET_SUMMARY = 'run_daily_market_summary_job',
  EVALUATE_ALERT_RULES = 'evaluate_alert_rules_job',
  SOURCE_HEALTH_CHECK = 'source_health_check_job',
  AI_COST_ROLLUP = 'ai_cost_rollup_job',
}

export enum DataFreshnessStatus {
  FRESH = 'fresh',
  SLIGHTLY_STALE = 'slightly_stale',
  STALE = 'stale',
  CRITICAL = 'critical',
  UNKNOWN = 'unknown',
}

export enum DecisionLabel {
  STRONG_WATCH = 'Strong Watch',
  WATCH = 'Watch',
  WAIT_FOR_CONFIRMATION = 'Wait for Confirmation',
  NEUTRAL = 'Neutral',
  HIGH_RISK = 'High Risk',
  AVOID_FOR_NOW = 'Avoid for Now',
  POSITIVE_MOMENTUM = 'Positive Momentum',
  NEGATIVE_PRESSURE = 'Negative Pressure',
  RUMOR_RISK = 'Rumor Risk',
  DATA_INSUFFICIENT = 'Data Insufficient',
}

export enum SubscriptionPlan {
  FREE = 'free',
  PRO = 'pro',
  BUSINESS = 'business',
  ENTERPRISE = 'enterprise',
}

export enum Permission {
  MARKET_VIEW = 'market.view',
  STOCKS_VIEW = 'stocks.view',
  STOCKS_ANALYSIS_VIEW = 'stocks.analysis.view',
  WATCHLIST_MANAGE = 'watchlist.manage',
  ALERTS_MANAGE = 'alerts.manage',
  NEWS_VIEW = 'news.view',
  DISCLOSURES_VIEW = 'disclosures.view',
  SOCIAL_VIEW = 'social.view',
  AI_RUN = 'ai.run',
  AI_VIEW_AUDIT = 'ai.view_audit',
  OPERATIONS_VIEW = 'operations.view',
  OPERATIONS_RETRY_JOBS = 'operations.retry_jobs',
  ADMIN_USERS_MANAGE = 'admin.users.manage',
  ADMIN_ROLES_MANAGE = 'admin.roles.manage',
  ADMIN_TENANT_MANAGE = 'admin.tenant.manage',
  BILLING_MANAGE = 'billing.manage',
}
