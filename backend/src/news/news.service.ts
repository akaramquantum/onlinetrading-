import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NewsService {
  constructor(private prisma: PrismaService) {}

  async findAll(params?: {
    symbol?: string;
    sentiment?: string;
    sourceId?: string;
    limit?: number;
    offset?: number;
  }) {
    const where: Record<string, any> = {};
    if (params?.sentiment) where.sentiment = params.sentiment;
    if (params?.sourceId) where.sourceId = params.sourceId;
    if (params?.symbol) {
      where.symbolLinks = { some: { symbol: params.symbol.toUpperCase() } };
    }

    const [items, total] = await Promise.all([
      this.prisma.newsArticle.findMany({
        where,
        include: {
          source: { select: { name: true, trustScore: true, sourceType: true } },
          symbolLinks: { select: { symbol: true, matchMethod: true } },
        },
        orderBy: { publishedAt: 'desc' },
        take: params?.limit ?? 50,
        skip: params?.offset ?? 0,
      }),
      this.prisma.newsArticle.count({ where }),
    ]);

    return { items, total, limit: params?.limit ?? 50, offset: params?.offset ?? 0 };
  }

  async findById(id: string) {
    return this.prisma.newsArticle.findUnique({
      where: { id },
      include: {
        source: true,
        symbolLinks: true,
        cluster: true,
      },
    });
  }

  async findBySymbol(symbol: string, limit = 20) {
    return this.prisma.newsArticle.findMany({
      where: { symbolLinks: { some: { symbol: symbol.toUpperCase() } } },
      include: {
        source: { select: { name: true, trustScore: true } },
        symbolLinks: { select: { symbol: true } },
      },
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
  }

  async findHighImpact(limit = 20) {
    return this.prisma.newsArticle.findMany({
      where: { impactScore: { gte: 70 } },
      include: {
        source: { select: { name: true, trustScore: true } },
        symbolLinks: { select: { symbol: true } },
      },
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
  }

  async getSources() {
    return this.prisma.newsSource.findMany({
      orderBy: { trustScore: 'desc' },
    });
  }

  async getStats() {
    const now = new Date();
    const last24h = new Date(now.getTime() - 86400000);
    const last1h = new Date(now.getTime() - 3600000);

    const [total, last24hCount, last1hCount, withSymbols, highImpact] = await Promise.all([
      this.prisma.newsArticle.count(),
      this.prisma.newsArticle.count({ where: { publishedAt: { gte: last24h } } }),
      this.prisma.newsArticle.count({ where: { publishedAt: { gte: last1h } } }),
      this.prisma.newsArticle.count({ where: { symbolLinks: { some: {} } } }),
      this.prisma.newsArticle.count({ where: { impactScore: { gte: 70 } } }),
    ]);

    return { total, last24hCount, last1hCount, withSymbols, highImpact };
  }
}
