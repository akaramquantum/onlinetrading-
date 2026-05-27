import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TimelineService {
  constructor(private prisma: PrismaService) {}

  async findBySymbol(symbol: string, params?: { limit?: number; eventTypes?: string[] }) {
    const where: Record<string, any> = { symbol: symbol.toUpperCase() };
    if (params?.eventTypes?.length) where.eventType = { in: params.eventTypes };

    return this.prisma.stockTimelineEvent.findMany({
      where,
      orderBy: { eventTime: 'desc' },
      take: params?.limit ?? 50,
    });
  }

  async createEvent(data: {
    symbol: string;
    eventType: string;
    eventTime: Date;
    title: string;
    description?: string;
    sourceType: string;
    sourceId?: string;
    confidenceScore?: number;
    riskScore?: number;
    payloadJson?: Record<string, unknown>;
    tenantId?: string;
  }) {
    return this.prisma.stockTimelineEvent.create({
      data: {
        ...data,
        payloadJson: data.payloadJson ? (data.payloadJson as any) : undefined,
      },
    });
  }

  async getRecentEvents(limit = 30) {
    return this.prisma.stockTimelineEvent.findMany({
      orderBy: { eventTime: 'desc' },
      take: limit,
    });
  }
}
