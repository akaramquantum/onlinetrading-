import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JobsService {
  constructor(private prisma: PrismaService) {}

  async getOverview() {
    const [running, queued, failed, retrying, deadLetter] = await Promise.all([
      this.prisma.backgroundJob.count({ where: { status: 'running' } }),
      this.prisma.backgroundJob.count({ where: { status: 'queued' } }),
      this.prisma.backgroundJob.count({ where: { status: 'failed' } }),
      this.prisma.backgroundJob.count({ where: { status: 'retrying' } }),
      this.prisma.backgroundJob.count({ where: { status: 'dead_letter' } }),
    ]);

    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [totalLast24h, successLast24h] = await Promise.all([
      this.prisma.backgroundJob.count({ where: { createdAt: { gte: last24h } } }),
      this.prisma.backgroundJob.count({
        where: { createdAt: { gte: last24h }, status: 'success' },
      }),
    ]);

    const recentJobs = await this.prisma.backgroundJob.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return {
      running,
      queued,
      failed,
      retrying,
      deadLetter,
      successRateLast24h: totalLast24h > 0 ? Math.round((successLast24h / totalLast24h) * 100) : 0,
      recentJobs,
    };
  }

  async getByStatus(status: string) {
    return this.prisma.backgroundJob.findMany({
      where: { status },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async retryJob(jobId: string) {
    return this.prisma.backgroundJob.update({
      where: { id: jobId },
      data: { status: 'queued', retryCount: { increment: 1 } },
    });
  }

  async getSourceHealth() {
    return this.prisma.sourceHealth.findMany({ orderBy: { sourceName: 'asc' } });
  }

  async createJob(data: {
    jobType: string;
    sourceId?: string;
    tenantId?: string;
    workerName?: string;
    traceId?: string;
  }) {
    return this.prisma.backgroundJob.create({
      data: { ...data, status: 'queued' },
    });
  }

  async updateJobStatus(
    jobId: string,
    status: string,
    extras?: {
      errors?: string;
      rowsIn?: number;
      rowsOut?: number;
      durationMs?: number;
    },
  ) {
    const data: Record<string, any> = { status };
    if (status === 'running') data.startedAt = new Date();
    if (['success', 'failed', 'dead_letter'].includes(status)) data.completedAt = new Date();
    if (extras) Object.assign(data, extras);

    return this.prisma.backgroundJob.update({ where: { id: jobId }, data });
  }

  // Aggregated job type stats: last run, next scheduled, success count, failure count per jobType
  async getJobTypeStats() {
    const rows = await this.prisma.$queryRaw`
      SELECT
        job_type,
        COUNT(*) FILTER (WHERE status = 'success') as success_count,
        COUNT(*) FILTER (WHERE status = 'failed') as failed_count,
        COUNT(*) FILTER (WHERE status = 'running') as running_count,
        MAX(completed_at) FILTER (WHERE status = 'success') as last_success,
        MAX(completed_at) FILTER (WHERE status = 'failed') as last_failure,
        AVG(duration_ms) FILTER (WHERE status = 'success' AND created_at > NOW()-INTERVAL '7 days') as avg_duration_ms,
        MAX(rows_out) FILTER (WHERE status = 'success') as last_rows_out
      FROM background_jobs
      WHERE created_at > NOW() - INTERVAL '30 days'
      GROUP BY job_type
      ORDER BY job_type
    `;
    return rows;
  }

  // Last 7 days success/fail counts per day for sparklines
  async getJobSparklines(jobType?: string) {
    const where = jobType ? `AND job_type = '${jobType}'` : '';
    const rows = await this.prisma.$queryRawUnsafe(`
      SELECT
        DATE(created_at) as day,
        COUNT(*) FILTER (WHERE status = 'success') as success,
        COUNT(*) FILTER (WHERE status = 'failed') as failed
      FROM background_jobs
      WHERE created_at > NOW() - INTERVAL '7 days' ${where}
      GROUP BY DATE(created_at)
      ORDER BY day
    `);
    return rows;
  }

  // All data freshness categories
  async getDataFreshness() {
    return this.prisma.dataFreshness.findMany({ orderBy: { category: 'asc' } });
  }

  // Recent admin action audit
  async getAdminAudit(limit = 50) {
    return this.prisma.adminActionAudit.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  // Record an admin action
  async recordAdminAction(data: {
    tenantId?: string;
    userId?: string;
    action: string;
    targetType?: string;
    targetId?: string;
    reason?: string;
    resultJson?: Record<string, unknown>;
    ipAddress?: string;
  }) {
    return this.prisma.adminActionAudit.create({
      data: {
        ...data,
        resultJson: data.resultJson ? (data.resultJson as any) : undefined,
      },
    });
  }

  // Agent outputs summary — last run per agent across all recent analysis runs
  async getAgentOpsStats() {
    const rows = await this.prisma.$queryRaw`
      SELECT
        ao.agent_name,
        COUNT(*) as total_runs,
        COUNT(*) FILTER (WHERE ao.status = 'completed') as completed,
        COUNT(*) FILTER (WHERE ao.status = 'failed') as failed,
        AVG(ao.duration_ms) as avg_duration_ms,
        MAX(ao.created_at) as last_run,
        AVG(ao.confidence_score) as avg_confidence,
        SUM(ao.cost_usd) as total_cost_usd
      FROM agent_outputs ao
      WHERE ao.created_at > NOW() - INTERVAL '7 days'
      GROUP BY ao.agent_name
      ORDER BY ao.agent_name
    `;
    return rows;
  }

  // Full jobs list with pagination
  async getJobsPaginated(page = 1, limit = 50, status?: string, jobType?: string) {
    const skip = (page - 1) * limit;
    const where: any = {};
    if (status) where.status = status;
    if (jobType) where.jobType = jobType;
    const [jobs, total] = await Promise.all([
      this.prisma.backgroundJob.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.backgroundJob.count({ where }),
    ]);
    return { jobs, total, page, limit, pages: Math.ceil(total / limit) };
  }

  // Source health checks history for a source
  async getSourceHealthHistory(sourceName: string, limit = 20) {
    const source = await this.prisma.dataSource.findFirst({ where: { name: sourceName } });
    if (!source) return [];
    return this.prisma.sourceHealthCheck.findMany({
      where: { sourceId: source.id },
      orderBy: { checkedAt: 'desc' },
      take: limit,
    });
  }
}
