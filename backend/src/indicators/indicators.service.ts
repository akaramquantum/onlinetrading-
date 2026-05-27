import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class IndicatorsService {
  constructor(private prisma: PrismaService) {}

  async getLatestBySymbol(symbol: string) {
    return this.prisma.technicalIndicator.findFirst({
      where: { symbol: symbol.toUpperCase() },
      orderBy: { sessionDate: 'desc' },
    });
  }

  async getHistoryBySymbol(symbol: string, days = 60) {
    const from = new Date();
    from.setDate(from.getDate() - days);
    return this.prisma.technicalIndicator.findMany({
      where: {
        symbol: symbol.toUpperCase(),
        sessionDate: { gte: from },
      },
      orderBy: { sessionDate: 'asc' },
    });
  }

  async getLatestBatch(symbols: string[]) {
    const upper = symbols.map(s => s.toUpperCase());
    // Get latest indicator per symbol using raw query
    const results = await this.prisma.$queryRaw<any[]>`
      SELECT DISTINCT ON (symbol) *
      FROM technical_indicators
      WHERE symbol = ANY(${upper})
      ORDER BY symbol, session_date DESC
    `;
    return results;
  }

  async getTopByScore(limit = 20, minScore = 60) {
    return this.prisma.technicalIndicator.findMany({
      where: {
        technicalScore: { gte: minScore },
        sessionDate: {
          gte: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        },
      },
      orderBy: { technicalScore: 'desc' },
      take: limit,
    });
  }
}
