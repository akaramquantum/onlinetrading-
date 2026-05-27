import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DisclosuresService {
  constructor(private prisma: PrismaService) {}

  async findAll(params?: {
    symbol?: string;
    eventType?: string;
    limit?: number;
    offset?: number;
  }) {
    const where: Record<string, any> = {};
    if (params?.symbol) where.symbol = params.symbol.toUpperCase();
    if (params?.eventType) where.eventType = params.eventType;

    const [items, total] = await Promise.all([
      this.prisma.disclosure.findMany({
        where,
        include: { symbolLinks: { select: { symbol: true } } },
        orderBy: { publishedAt: 'desc' },
        take: params?.limit ?? 50,
        skip: params?.offset ?? 0,
      }),
      this.prisma.disclosure.count({ where }),
    ]);

    return { items, total, limit: params?.limit ?? 50, offset: params?.offset ?? 0 };
  }

  async findById(id: string) {
    return this.prisma.disclosure.findUnique({
      where: { id },
      include: { symbolLinks: true },
    });
  }

  async findBySymbol(symbol: string, limit = 20) {
    return this.prisma.disclosure.findMany({
      where: { symbol: symbol.toUpperCase() },
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
  }

  async findLatest(limit = 10) {
    return this.prisma.disclosure.findMany({
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
  }

  async findHighImpact(limit = 20) {
    return this.prisma.disclosure.findMany({
      where: { impactScore: { gte: 70 } },
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
  }

  async getStats() {
    const last24h = new Date(Date.now() - 86400000);
    const [total, last24hCount, withImpact] = await Promise.all([
      this.prisma.disclosure.count(),
      this.prisma.disclosure.count({ where: { publishedAt: { gte: last24h } } }),
      this.prisma.disclosure.count({ where: { impactScore: { not: null } } }),
    ]);
    return { total, last24hCount, withImpact };
  }
}
