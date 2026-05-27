import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const VALID_BACKTEST_STRATEGIES = [
  'ma_crossover',
  'rsi_threshold',
  'vol_disclosure',
] as const;
export type BacktestStrategy = (typeof VALID_BACKTEST_STRATEGIES)[number];

@Injectable()
export class BacktestingService {
  constructor(private prisma: PrismaService) {}

  async createRun(data: {
    tenantId?: string;
    userId?: string;
    symbol: string;
    strategy: string;
    strategyParams: object;
    dateFrom: Date;
    dateTo: Date;
  }) {
    if (!VALID_BACKTEST_STRATEGIES.includes(data.strategy as BacktestStrategy)) {
      throw new BadRequestException(
        `Invalid strategy "${data.strategy}". Valid: ${VALID_BACKTEST_STRATEGIES.join(', ')}`,
      );
    }
    if (!data.symbol || !data.symbol.trim()) {
      throw new BadRequestException('symbol is required');
    }
    if (!(data.dateFrom instanceof Date) || isNaN(data.dateFrom.getTime())) {
      throw new BadRequestException('dateFrom must be a valid date');
    }
    if (!(data.dateTo instanceof Date) || isNaN(data.dateTo.getTime())) {
      throw new BadRequestException('dateTo must be a valid date');
    }
    if (data.dateFrom >= data.dateTo) {
      throw new BadRequestException('dateFrom must be before dateTo');
    }

    return this.prisma.backtestRun.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId,
        symbol: data.symbol.toUpperCase(),
        strategy: data.strategy,
        strategyParams: data.strategyParams,
        dateFrom: data.dateFrom,
        dateTo: data.dateTo,
        status: 'pending',
      },
    });
  }

  async getRunById(runId: string) {
    return this.prisma.backtestRun.findUnique({
      where: { id: runId },
      include: {
        result: true,
        signals: {
          orderBy: { signalDate: 'asc' },
          take: 200,
        },
      },
    });
  }

  async getRunsBySymbol(symbol: string) {
    return this.prisma.backtestRun.findMany({
      where: { symbol: symbol.toUpperCase() },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        result: {
          select: {
            totalTrades: true,
            winRate: true,
            totalReturnPct: true,
            maxDrawdownPct: true,
            sharpeRatio: true,
            disclaimer: true,
          },
        },
      },
    });
  }

  async getRecentRuns(limit = 30) {
    return this.prisma.backtestRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        result: {
          select: {
            totalTrades: true,
            winRate: true,
            totalReturnPct: true,
            maxDrawdownPct: true,
            sharpeRatio: true,
            disclaimer: true,
          },
        },
      },
    });
  }

  async deleteRun(runId: string) {
    await this.prisma.backtestRun.delete({ where: { id: runId } });
  }
}
