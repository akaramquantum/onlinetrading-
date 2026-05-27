import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, SocialHypeScore, SocialPost, SocialSource } from '@prisma/client';

@Injectable()
export class SocialService {
  constructor(private prisma: PrismaService) {}

  /**
   * Get the latest hype score record for a given symbol (most recent score_date).
   */
  async getHypeScore(symbol: string): Promise<SocialHypeScore | null> {
    return this.prisma.socialHypeScore.findFirst({
      where: { symbol: symbol.toUpperCase() },
      orderBy: { scoreDate: 'desc' },
    });
  }

  /**
   * Get hype score history for a symbol over the last N days (default 30),
   * ordered by score_date descending.
   */
  async getHypeHistory(symbol: string, days = 30): Promise<SocialHypeScore[]> {
    const since = new Date(Date.now() - days * 86400000);
    return this.prisma.socialHypeScore.findMany({
      where: {
        symbol: symbol.toUpperCase(),
        scoreDate: { gte: since },
      },
      orderBy: { scoreDate: 'desc' },
    });
  }

  /**
   * Get top hype symbols: latest score per symbol where hypeScore exceeds the
   * threshold (default 30) and scoreDate is within the last 3 days.
   * Returns up to 20 results sorted by hypeScore descending.
   */
  async getTopHype(minScore = 30): Promise<SocialHypeScore[]> {
    const since = new Date(Date.now() - 3 * 86400000);
    return this.prisma.socialHypeScore.findMany({
      where: {
        hypeScore: { gte: minScore },
        scoreDate: { gte: since },
      },
      orderBy: { hypeScore: 'desc' },
      take: 20,
    });
  }

  /**
   * Get recent social posts for a symbol (last 48 h, excluding spam, limit 50).
   * Uses $queryRaw because Prisma does not generate a native array-contains
   * filter for String[] columns — we need the PostgreSQL @> operator.
   */
  async getPostsBySymbol(symbol: string, limit = 50): Promise<SocialPost[]> {
    const since = new Date(Date.now() - 48 * 3600000);
    const upperSymbol = symbol.toUpperCase();

    // ARRAY[cast] keeps the query safe via Prisma's tagged-template interpolation.
    const rows = await this.prisma.$queryRaw<SocialPost[]>(
      Prisma.sql`
        SELECT *
        FROM social_posts
        WHERE ${upperSymbol} = ANY(symbols)
          AND is_spam = false
          AND published_at >= ${since}
        ORDER BY published_at DESC
        LIMIT ${limit}
      `,
    );

    return rows;
  }

  /**
   * Aggregate social statistics:
   *  - totalSources       : number of enabled social sources
   *  - postsLast24h       : posts collected in the last 24 h
   *  - rumorRiskSymbols   : distinct symbols flagged as rumor risk today
   *  - avgHypeScore       : average hypeScore across all scores recorded today
   */
  async getStats(): Promise<{
    totalSources: number;
    postsLast24h: number;
    rumorRiskSymbols: number;
    avgHypeScore: number;
  }> {
    const now = new Date();
    const last24h = new Date(now.getTime() - 86400000);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [totalSources, postsLast24h, rumorRiskSymbols, avgHypeResult] = await Promise.all([
      this.prisma.socialSource.count({ where: { enabled: true } }),

      this.prisma.socialPost.count({
        where: { publishedAt: { gte: last24h } },
      }),

      this.prisma.socialHypeScore.count({
        where: {
          rumorRisk: true,
          scoreDate: { gte: todayStart },
        },
      }),

      this.prisma.socialHypeScore.aggregate({
        _avg: { hypeScore: true },
        where: { scoreDate: { gte: todayStart } },
      }),
    ]);

    return {
      totalSources,
      postsLast24h,
      rumorRiskSymbols,
      avgHypeScore: avgHypeResult._avg.hypeScore ?? 0,
    };
  }

  /**
   * Return all social sources ordered by trust score descending.
   */
  async getSources(): Promise<SocialSource[]> {
    return this.prisma.socialSource.findMany({
      orderBy: { trustScore: 'desc' },
    });
  }
}
