import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalysisService {
  private readonly logger = new Logger(AnalysisService.name);
  constructor(private prisma: PrismaService) {}

  async getLatestBySymbol(symbol: string) {
    return this.prisma.aiAnalysisRun.findFirst({
      where: { symbol: symbol.toUpperCase(), status: 'completed' },
      orderBy: { createdAt: 'desc' },
      include: { agentOutputs: { orderBy: { agentName: 'asc' } } },
    });
  }

  async getHistoryBySymbol(symbol: string, limit = 10) {
    return this.prisma.aiAnalysisRun.findMany({
      where: { symbol: symbol.toUpperCase() },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true, symbol: true, status: true, finalLabel: true,
        finalScore: true, confidenceScore: true, riskScore: true,
        createdAt: true, completedAt: true, durationMs: true,
        agentsRun: true, agentsFailed: true, totalCostUsd: true,
      },
    });
  }

  async getRunById(id: string) {
    return this.prisma.aiAnalysisRun.findUnique({
      where: { id },
      include: { agentOutputs: { orderBy: { agentName: 'asc' } } },
    });
  }

  async getRecentRuns(limit = 20) {
    return this.prisma.aiAnalysisRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true, symbol: true, status: true, finalLabel: true,
        finalScore: true, confidenceScore: true, riskScore: true,
        createdAt: true, completedAt: true, durationMs: true,
        agentsRun: true, agentsFailed: true,
      },
    });
  }

  async getStats() {
    const [total, completed, failed, running] = await Promise.all([
      this.prisma.aiAnalysisRun.count(),
      this.prisma.aiAnalysisRun.count({ where: { status: 'completed' } }),
      this.prisma.aiAnalysisRun.count({ where: { status: 'failed' } }),
      this.prisma.aiAnalysisRun.count({ where: { status: 'running' } }),
    ]);
    const last24h = await this.prisma.aiAnalysisRun.count({
      where: { createdAt: { gte: new Date(Date.now() - 86400000) } },
    });
    return { total, completed, failed, running, last24h };
  }

  async createRun(data: {
    symbol: string;
    triggeredBy: string;
    triggeredByUserId?: string;
    tenantId?: string;
  }) {
    const run = await this.prisma.aiAnalysisRun.create({
      data: {
        ...data,
        symbol: data.symbol.toUpperCase(),
        status: 'pending',
      },
    });

    // Fire-and-forget: dispatch Celery task via the AI service HTTP trigger.
    // The AI service enqueues analyze_symbol on queue.ai; failures here do not
    // block the API response — the orchestrator will mark the run as failed.
    const aiUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
    fetch(`${aiUrl}/api/v1/ai/analyze/${encodeURIComponent(run.symbol)}?run_id=${run.id}`, {
      method: 'POST',
    }).catch((err) => {
      this.logger.warn(
        `Failed to dispatch analyze_symbol task for run ${run.id}: ${err?.message ?? err}`,
      );
    });

    return run;
  }
}
