import { Injectable, OnModuleInit } from '@nestjs/common';
import { collectDefaultMetrics, Counter, Histogram, Registry } from 'prom-client';

@Injectable()
export class MetricsService implements OnModuleInit {
  public readonly registry = new Registry();

  public readonly httpRequestsTotal = new Counter({
    name: 'http_requests_total',
    help: 'Total HTTP requests',
    labelNames: ['method', 'route', 'status'] as const,
    registers: [this.registry],
  });

  public readonly httpRequestDurationSeconds = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration in seconds',
    labelNames: ['method', 'route', 'status'] as const,
    buckets: [0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5, 10],
    registers: [this.registry],
  });

  public readonly backgroundJobsTotal = new Counter({
    name: 'background_jobs_total',
    help: 'Background jobs processed',
    labelNames: ['job_type', 'status'] as const,
    registers: [this.registry],
  });

  public readonly backgroundJobsFailedTotal = new Counter({
    name: 'background_jobs_failed_total',
    help: 'Background job failures',
    labelNames: ['job_type'] as const,
    registers: [this.registry],
  });

  public readonly dbConnectionErrorsTotal = new Counter({
    name: 'db_connection_errors_total',
    help: 'Database connection errors',
    registers: [this.registry],
  });

  onModuleInit(): void {
    collectDefaultMetrics({ register: this.registry });
  }

  async metrics(): Promise<string> {
    return this.registry.metrics();
  }
}
