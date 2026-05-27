import { JobStatus, JobType, DataFreshnessStatus } from '../enums';

export interface BackgroundJob {
  id: string;
  jobType: JobType;
  sourceId?: string;
  tenantId?: string;
  status: JobStatus;
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
  rowsIn?: number;
  rowsOut?: number;
  errors?: string;
  retryCount: number;
  workerName?: string;
  traceId?: string;
  createdTimelineEventsCount?: number;
  createdAt: string;
}

export interface SourceHealth {
  id: string;
  sourceName: string;
  sourceType: string;
  status: string;
  httpStatus?: number;
  lastResponseTimeMs?: number;
  lastSuccess?: string;
  lastFailure?: string;
  lastError?: string;
  consecutiveFailures: number;
  rateLimitStatus?: string;
  termsNote?: string;
  createdAt: string;
}

export interface DataFreshness {
  category: string;
  status: DataFreshnessStatus;
  lastUpdatedAt?: string;
  staleSinceMinutes?: number;
}

export interface JobsOverview {
  running: number;
  queued: number;
  failed: number;
  retrying: number;
  deadLetter: number;
  successRateLast24h: number;
  recentJobs: BackgroundJob[];
}
