import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type SecurityFilter = 'all' | 'egx30' | 'egx70' | 'egx100' | 'watchlist';

@Injectable()
export class MarketService {
  constructor(private prisma: PrismaService) {}

  /**
   * List securities with optional filter:
   *  - all       (default): every active EGX listing
   *  - egx30 / egx70 / egx100 : index membership filter
   *  - watchlist : symbols in any of the user's watchlists (requires userId+tenantId)
   *
   * Each row includes the latest `lastPriceEgp` and `lastChangePct` for the dashboard.
   */
  async getSecurities(params?: {
    sector?: string;
    status?: string;
    search?: string;
    filter?: SecurityFilter;
    userId?: string;
    tenantId?: string;
  }) {
    const status = params?.status ?? 'active';
    const filter = params?.filter ?? 'all';
    const search = (params?.search ?? '').trim().toLowerCase();

    // Watchlist filter — resolve symbol list first
    let watchlistSymbols: string[] | null = null;
    if (filter === 'watchlist') {
      if (!params?.userId || !params?.tenantId) return [];
      const lists = await this.prisma.watchlist.findMany({
        where: { tenantId: params.tenantId, userId: params.userId },
        select: { symbols: true },
      });
      watchlistSymbols = Array.from(new Set(lists.flatMap((l) => l.symbols)));
      if (watchlistSymbols.length === 0) return [];
    }

    // Single raw query joins security ↔ sector ↔ latest 2 price bars so we
    // can compute live change% and volume even when the denormalized fields
    // on the security row are stale.
    type Row = {
      id: string;
      symbol: string;
      isin: string | null;
      company_name_en: string;
      company_name_ar: string;
      market: string;
      status: string;
      is_egx30: boolean;
      is_egx70: boolean;
      is_egx100: boolean;
      sector_code: string | null;
      sector_name_en: string | null;
      sector_name_ar: string | null;
      last_price: number | null;
      prev_close: number | null;
      change_abs: number | null;
      change_pct: number | null;
      last_volume: bigint | null;
      last_session_date: Date | null;
    };

    // Build the WHERE clause with parameterized values
    const clauses: string[] = ['sec.status = $1'];
    const args: unknown[] = [status];

    if (filter === 'egx30')      { clauses.push('sec.is_egx30 = true'); }
    else if (filter === 'egx70') { clauses.push('sec.is_egx70 = true'); }
    else if (filter === 'egx100'){ clauses.push('sec.is_egx100 = true'); }
    else if (filter === 'watchlist' && watchlistSymbols) {
      args.push(watchlistSymbols);
      clauses.push(`sec.symbol = ANY($${args.length}::text[])`);
    }

    if (params?.sector) {
      args.push(params.sector);
      clauses.push(`sec.sector_id = $${args.length}::uuid`);
    }
    if (search) {
      args.push(`%${search}%`);
      const i = args.length;
      clauses.push(
        `(LOWER(sec.symbol) LIKE $${i} OR LOWER(sec.company_name_en) LIKE $${i} OR sec.company_name_ar LIKE $${i})`,
      );
    }

    const where = clauses.join(' AND ');
    // The change% is computed from the two most recent *completed* bars
    // (where close IS NOT NULL). Today's partial intraday bar can have a
    // stale or differently-scaled `last` value before market close that
    // would produce wildly wrong day-over-day numbers if mixed with
    // yesterday's close. Once the session ends, the close fills in and
    // the calc becomes today-vs-yesterday again automatically.
    const sql = `
      WITH latest AS (
        SELECT DISTINCT ON (pd.symbol)
          pd.symbol,
          pd.close             AS last_price,
          pd.volume            AS last_volume,
          pd.session_date      AS last_session_date
        FROM price_daily pd
        WHERE pd.close IS NOT NULL
        ORDER BY pd.symbol, pd.session_date DESC
      ),
      prev AS (
        SELECT DISTINCT ON (pd.symbol)
          pd.symbol,
          pd.close AS prev_close
        FROM price_daily pd
        JOIN latest l ON l.symbol = pd.symbol
        WHERE pd.session_date < l.last_session_date
          AND pd.close IS NOT NULL
        ORDER BY pd.symbol, pd.session_date DESC
      )
      SELECT
        sec.id,
        sec.symbol,
        sec.isin,
        sec.company_name_en,
        sec.company_name_ar,
        sec.market,
        sec.status,
        sec.is_egx30,
        sec.is_egx70,
        sec.is_egx100,
        s.code     AS sector_code,
        s.name_en  AS sector_name_en,
        s.name_ar  AS sector_name_ar,
        l.last_price,
        p.prev_close,
        (CASE WHEN p.prev_close IS NOT NULL AND l.last_price IS NOT NULL
              THEN (l.last_price - p.prev_close)::float END) AS change_abs,
        (CASE WHEN p.prev_close IS NOT NULL AND p.prev_close > 0 AND l.last_price IS NOT NULL
              THEN ((l.last_price - p.prev_close) / p.prev_close * 100)::float END) AS change_pct,
        l.last_volume,
        l.last_session_date
      FROM securities sec
      LEFT JOIN sectors s   ON s.id = sec.sector_id
      LEFT JOIN latest  l   ON l.symbol = sec.symbol
      LEFT JOIN prev    p   ON p.symbol = sec.symbol
      WHERE ${where}
      -- Sort: symbols with live price first, then EGX30 weight, then alphabetical.
      ORDER BY (l.last_price IS NULL) ASC, sec.is_egx30 DESC, sec.symbol ASC
      LIMIT 500
    `;

    const rows = await this.prisma.$queryRawUnsafe<Row[]>(sql, ...args);

    return rows.map((r) => ({
      id: r.id,
      symbol: r.symbol,
      isin: r.isin,
      companyNameEn: r.company_name_en,
      companyNameAr: r.company_name_ar,
      market: r.market,
      status: r.status,
      isEgx30: r.is_egx30,
      isEgx70: r.is_egx70,
      isEgx100: r.is_egx100,
      sector: r.sector_code
        ? { code: r.sector_code, nameEn: r.sector_name_en ?? r.sector_code, nameAr: r.sector_name_ar ?? r.sector_code }
        : null,
      lastPriceEgp: r.last_price,
      lastChangePct: r.change_pct,
      lastChange: r.change_abs,
      lastVolume: r.last_volume == null ? null : r.last_volume.toString(),
      lastUpdatedAt: r.last_session_date,
    }));
  }

  async getSecurityBySymbol(symbol: string) {
    const sym = symbol.toUpperCase();
    const security = await this.prisma.security.findUnique({
      where: { symbol: sym },
      include: {
        sector: true,
        pricesDaily: {
          orderBy: { sessionDate: 'desc' },
          take: 30,
        },
      },
    });
    if (!security) return null;

    // Compute live last-price + change% from the latest two *completed* bars
    // so the page header never goes stale against the chart. The `lastPriceEgp`
    // denormalized column on the security row can drift, so we override it
    // here from the source of truth (price_daily).
    type Row = { last_price: number | null; prev_close: number | null; change_pct: number | null; last_volume: bigint | null; last_session_date: Date | null };
    const live = await this.prisma.$queryRaw<Row[]>`
      WITH latest AS (
        SELECT pd.close AS last_price, pd.volume AS last_volume, pd.session_date AS last_session_date
        FROM price_daily pd
        WHERE pd.symbol = ${sym} AND pd.close IS NOT NULL
        ORDER BY pd.session_date DESC
        LIMIT 1
      ),
      prev AS (
        SELECT pd.close AS prev_close
        FROM price_daily pd, latest l
        WHERE pd.symbol = ${sym}
          AND pd.session_date < l.last_session_date
          AND pd.close IS NOT NULL
        ORDER BY pd.session_date DESC
        LIMIT 1
      )
      SELECT
        l.last_price,
        p.prev_close,
        (CASE WHEN p.prev_close IS NOT NULL AND p.prev_close > 0 AND l.last_price IS NOT NULL
              THEN ((l.last_price - p.prev_close) / p.prev_close * 100)::float END) AS change_pct,
        l.last_volume,
        l.last_session_date
      FROM latest l LEFT JOIN prev p ON TRUE
    `;
    const r = live[0];

    return {
      ...security,
      lastPriceEgp:  r?.last_price  ?? security.lastPriceEgp,
      lastChangePct: r?.change_pct  ?? null,
      lastVolume:    r?.last_volume == null ? null : r.last_volume.toString(),
      lastUpdatedAt: r?.last_session_date ?? security.lastUpdatedAt,
    };
  }

  /**
   * Intraday snapshots for today — used by the "Today" tab on stock detail.
   * Each row is one Mubasher snapshot taken every 5 min during the session.
   * Returns oldest-first so chart libraries can render without re-sorting.
   */
  async getIntradayHistory(symbol: string, hours = 24) {
    const since = new Date();
    since.setHours(since.getHours() - hours);
    const rows = await this.prisma.priceIntraday.findMany({
      where: { symbol: symbol.toUpperCase(), capturedAt: { gte: since } },
      orderBy: { capturedAt: 'asc' },
    });
    return rows.map((r) => ({
      capturedAt: r.capturedAt,
      lastPrice: r.lastPrice,
      change: r.change,
      changePct: r.changePct,
      isDelayed: r.isDelayed,
      sourceName: r.sourceName,
    }));
  }

  /**
   * Full price history for a symbol — used by the historical chart on the
   * stock detail page. Returns oldest-first so chart libraries can render
   * without re-sorting.
   */
  async getPriceHistory(symbol: string, days?: number) {
    const take = days && days > 0 ? days : 1825; // 5 years default
    const bars = await this.prisma.priceDaily.findMany({
      where: { symbol: symbol.toUpperCase() },
      orderBy: { sessionDate: 'desc' },
      take,
    });
    return bars.reverse();
  }

  async getSessions(limit = 10) {
    return this.prisma.marketSession.findMany({
      orderBy: { sessionDate: 'desc' },
      take: limit,
    });
  }

  async getCurrentSession() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.prisma.marketSession.findUnique({
      where: { sessionDate: today },
    });
  }

  async getDataSources() {
    return this.prisma.dataSource.findMany({
      orderBy: { priority: 'asc' },
    });
  }

  async getDataFreshness() {
    const categories = ['market_prices', 'indices', 'disclosures', 'news', 'social', 'macro', 'technical_indicators', 'ai_scores'];
    const stored = await this.prisma.dataFreshness.findMany();
    const storedMap = new Map(stored.map((s) => [s.category, s]));

    return categories.map((cat) => {
      const row = storedMap.get(cat);
      if (!row || !row.lastUpdatedAt) {
        return { category: cat, status: 'unknown', lastUpdatedAt: null, staleSinceMinutes: null };
      }
      const staleMins = Math.floor((Date.now() - row.lastUpdatedAt.getTime()) / 60000);
      return {
        category: cat,
        status: row.status,
        lastUpdatedAt: row.lastUpdatedAt,
        staleSinceMinutes: staleMins,
      };
    });
  }

  async getIndices(date?: string) {
    if (date) {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      return this.prisma.indexPrice.findMany({ where: { sessionDate: d }, orderBy: { indexCode: 'asc' } });
    }
    // Latest available per index — no date arg means "the most recent we have"
    const rows = await this.prisma.indexPrice.findMany({
      orderBy: { sessionDate: 'desc' },
      take: 50,
    });
    const seen = new Set<string>();
    const latest = [] as typeof rows;
    for (const r of rows) {
      if (seen.has(r.indexCode)) continue;
      seen.add(r.indexCode);
      latest.push(r);
    }
    return latest.sort((a, b) => a.indexCode.localeCompare(b.indexCode));
  }

  async getMarketStats() {
    const [securitiesCount, egx30Count, activeSessions, latestSession] = await Promise.all([
      this.prisma.security.count({ where: { status: 'active' } }),
      this.prisma.security.count({ where: { status: 'active', isEgx30: true } }),
      this.prisma.marketSession.count({ where: { status: 'open' } }),
      this.prisma.marketSession.findFirst({ orderBy: { sessionDate: 'desc' } }),
    ]);

    const latestPriceDate = await this.prisma.priceDaily.findFirst({
      orderBy: { sessionDate: 'desc' },
      select: { sessionDate: true },
    });

    return {
      securitiesCount,
      egx30Count,
      activeSessions,
      latestSession,
      latestPriceDate: latestPriceDate?.sessionDate ?? null,
      dataFreshStatus: latestPriceDate ? 'connected' : 'no_data',
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Trading-terminal endpoints — movers, breadth, heatmap.
  // ────────────────────────────────────────────────────────────────────────────

  /**
   * Top movers by category. Computed from the latest available bar per symbol
   * using a SQL window function so it works whether bars are intraday or daily.
   *
   *  - gainers / losers     : top by 1-day change %
   *  - new_high / new_low   : new 52-week (252-bar) high/low on the latest bar
   *  - overbought / oversold: RSI14 ≥ 70 / ≤ 30 from technical_indicators
   *  - unusual_volume       : volume > 2× 20-day avg
   *  - most_volatile        : top by ATR14 / close (relative volatility)
   *  - most_active          : top by today's volume
   */
  async getMovers(type: string, limit = 10) {
    const lim = Math.max(1, Math.min(50, limit));
    type Row = {
      symbol: string;
      company_name_en: string;
      company_name_ar: string;
      close: number | null;
      change_pct: number | null;
      volume: bigint | null;
      avg_vol20: bigint | null;
      ratio: number | null;
      rsi14: number | null;
      hi252: number | null;
      lo252: number | null;
      atr_pct: number | null;
      signal_label: string | null;
    };

    let order = 'change_pct DESC NULLS LAST';
    let where = 'TRUE';
    switch (type) {
      case 'gainers':        order = 'change_pct DESC NULLS LAST'; where = 'change_pct IS NOT NULL'; break;
      case 'losers':         order = 'change_pct ASC NULLS LAST';  where = 'change_pct IS NOT NULL'; break;
      case 'new_high':       where = 'hi252 IS NOT NULL AND close >= hi252'; order = 'change_pct DESC NULLS LAST'; break;
      case 'new_low':        where = 'lo252 IS NOT NULL AND close <= lo252'; order = 'change_pct ASC NULLS LAST'; break;
      case 'overbought':     where = 'rsi14 IS NOT NULL AND rsi14 >= 70';    order = 'rsi14 DESC'; break;
      case 'oversold':       where = 'rsi14 IS NOT NULL AND rsi14 <= 30';    order = 'rsi14 ASC'; break;
      case 'unusual_volume': where = 'ratio IS NOT NULL AND ratio >= 2';     order = 'ratio DESC'; break;
      case 'most_volatile':  where = 'atr_pct IS NOT NULL';                  order = 'atr_pct DESC'; break;
      case 'most_active':    where = 'volume IS NOT NULL AND volume > 0';    order = 'volume DESC'; break;
      default:               order = 'change_pct DESC NULLS LAST';
    }

    // Note: we wrap the per-symbol derivations in an inner SELECT so the WHERE
    // clause can reference computed aliases (ratio, atr_pct) — PostgreSQL
    // doesn't allow referencing SELECT aliases at the same query level.
    // Two "latest" CTEs:
    //   latest      — newest bar per symbol (used for close, change_pct)
    //   latest_vol  — newest bar with non-null volume (used for volume metrics)
    // This avoids 0-row results when today's pre-open bar has no volume yet.
    const sql = `
      WITH latest AS (
        SELECT DISTINCT ON (pd.symbol)
          pd.symbol,
          COALESCE(pd.close, pd.last) AS close,
          pd.change_pct,
          pd.session_date
        FROM price_daily pd
        WHERE COALESCE(pd.close, pd.last) IS NOT NULL
        ORDER BY pd.symbol, pd.session_date DESC
      ),
      latest_vol AS (
        SELECT DISTINCT ON (pd.symbol)
          pd.symbol,
          pd.volume,
          pd.session_date AS vol_date
        FROM price_daily pd
        WHERE pd.volume IS NOT NULL AND pd.volume > 0
        ORDER BY pd.symbol, pd.session_date DESC
      ),
      vol20 AS (
        SELECT pd.symbol, AVG(pd.volume::numeric) AS avg_vol20
        FROM price_daily pd
        JOIN latest_vol lv ON lv.symbol = pd.symbol
        WHERE pd.session_date > lv.vol_date - INTERVAL '30 days'
          AND pd.session_date <= lv.vol_date
          AND pd.volume IS NOT NULL AND pd.volume > 0
        GROUP BY pd.symbol
      ),
      range252 AS (
        SELECT pd.symbol,
               MAX(pd.high) AS hi252,
               MIN(pd.low)  AS lo252
        FROM price_daily pd
        JOIN latest l ON l.symbol = pd.symbol
        WHERE pd.session_date > l.session_date - INTERVAL '365 days'
        GROUP BY pd.symbol
      ),
      ind AS (
        SELECT DISTINCT ON (symbol) symbol, rsi14, atr14, signal_label, session_date
        FROM technical_indicators
        ORDER BY symbol, session_date DESC
      ),
      base AS (
        SELECT
          l.symbol,
          sec.company_name_en,
          sec.company_name_ar,
          l.close,
          l.change_pct,
          lv.volume,
          v.avg_vol20::bigint AS avg_vol20,
          (CASE WHEN v.avg_vol20 > 0 AND lv.volume IS NOT NULL
                THEN lv.volume::numeric / v.avg_vol20 ELSE NULL END)::float AS ratio,
          ind.rsi14,
          r.hi252,
          r.lo252,
          (CASE WHEN l.close > 0 AND ind.atr14 IS NOT NULL
                THEN ind.atr14 / l.close * 100 ELSE NULL END)::float AS atr_pct,
          ind.signal_label
        FROM latest l
        JOIN securities sec ON sec.symbol = l.symbol
        LEFT JOIN latest_vol lv ON lv.symbol = l.symbol
        LEFT JOIN vol20      v  ON v.symbol  = l.symbol
        LEFT JOIN range252   r  ON r.symbol  = l.symbol
        LEFT JOIN ind           ON ind.symbol = l.symbol
      )
      SELECT *
      FROM base
      WHERE ${where}
      ORDER BY ${order}
      LIMIT ${lim}
    `;

    const rows = await this.prisma.$queryRawUnsafe<Row[]>(sql);

    return rows.map((r) => ({
      symbol: r.symbol,
      companyNameEn: r.company_name_en,
      companyNameAr: r.company_name_ar,
      close: r.close,
      changePct: r.change_pct,
      volume: r.volume == null ? null : r.volume.toString(),
      avgVol20: r.avg_vol20 == null ? null : r.avg_vol20.toString(),
      volumeRatio: r.ratio,
      rsi14: r.rsi14,
      hi252: r.hi252,
      lo252: r.lo252,
      atrPct: r.atr_pct,
      signalLabel: r.signal_label,
    }));
  }

  /**
   * Market breadth — used for the Advancing/Declining, New High/Low,
   * % above SMA50 / SMA200, and bull/bear sentiment gauges.
   */
  async getBreadth() {
    type Row = {
      total: bigint;
      advancing: bigint;
      declining: bigint;
      unchanged: bigint;
      new_high: bigint;
      new_low: bigint;
      above_ma50: bigint;
      below_ma50: bigint;
      above_ma200: bigint;
      below_ma200: bigint;
    };
    const rows = await this.prisma.$queryRaw<Row[]>`
      WITH latest AS (
        SELECT DISTINCT ON (pd.symbol)
          pd.symbol,
          COALESCE(pd.close, pd.last) AS close,
          pd.change_pct,
          pd.session_date
        FROM price_daily pd
        WHERE COALESCE(pd.close, pd.last) IS NOT NULL
        ORDER BY pd.symbol, pd.session_date DESC
      ),
      range252 AS (
        SELECT pd.symbol, MAX(pd.high) AS hi, MIN(pd.low) AS lo
        FROM price_daily pd
        JOIN latest l ON l.symbol = pd.symbol
        WHERE pd.session_date > l.session_date - INTERVAL '365 days'
        GROUP BY pd.symbol
      ),
      ind AS (
        SELECT DISTINCT ON (symbol) symbol, ma50, ma200, session_date
        FROM technical_indicators
        ORDER BY symbol, session_date DESC
      )
      SELECT
        COUNT(*)::bigint                                                            AS total,
        COUNT(*) FILTER (WHERE l.change_pct > 0)::bigint                            AS advancing,
        COUNT(*) FILTER (WHERE l.change_pct < 0)::bigint                            AS declining,
        COUNT(*) FILTER (WHERE l.change_pct = 0)::bigint                            AS unchanged,
        COUNT(*) FILTER (WHERE r.hi IS NOT NULL AND l.close >= r.hi)::bigint        AS new_high,
        COUNT(*) FILTER (WHERE r.lo IS NOT NULL AND l.close <= r.lo)::bigint        AS new_low,
        COUNT(*) FILTER (WHERE ind.ma50 IS NOT NULL AND l.close >= ind.ma50)::bigint AS above_ma50,
        COUNT(*) FILTER (WHERE ind.ma50 IS NOT NULL AND l.close <  ind.ma50)::bigint AS below_ma50,
        COUNT(*) FILTER (WHERE ind.ma200 IS NOT NULL AND l.close >= ind.ma200)::bigint AS above_ma200,
        COUNT(*) FILTER (WHERE ind.ma200 IS NOT NULL AND l.close <  ind.ma200)::bigint AS below_ma200
      FROM latest l
      LEFT JOIN range252 r ON r.symbol = l.symbol
      LEFT JOIN ind        ON ind.symbol = l.symbol
    `;
    const r = rows[0] ?? ({} as Row);
    const total = Number(r.total ?? 0n);
    const advancing = Number(r.advancing ?? 0n);
    const declining = Number(r.declining ?? 0n);
    const bullPct = total > 0 ? Math.round((advancing / total) * 1000) / 10 : 0;
    return {
      total,
      advancing,
      declining,
      unchanged: Number(r.unchanged ?? 0n),
      newHigh: Number(r.new_high ?? 0n),
      newLow: Number(r.new_low ?? 0n),
      aboveMa50: Number(r.above_ma50 ?? 0n),
      belowMa50: Number(r.below_ma50 ?? 0n),
      aboveMa200: Number(r.above_ma200 ?? 0n),
      belowMa200: Number(r.below_ma200 ?? 0n),
      bullPct,
      bearPct: total > 0 ? Math.round(100 - bullPct) : 0,
    };
  }

  /**
   * Sector heatmap — groups of symbols colored by % change.
   * Used for the treemap on the dashboard.
   */
  async getSectorHeatmap() {
    type Row = {
      sector_code: string | null;
      sector_name: string | null;
      symbol: string;
      company_name_en: string;
      company_name_ar: string;
      close: number | null;
      change_pct: number | null;
      volume: bigint | null;
    };
    const rows = await this.prisma.$queryRaw<Row[]>`
      WITH latest AS (
        SELECT DISTINCT ON (pd.symbol)
          pd.symbol,
          COALESCE(pd.close, pd.last) AS close,
          pd.change_pct,
          pd.volume
        FROM price_daily pd
        WHERE COALESCE(pd.close, pd.last) IS NOT NULL
        ORDER BY pd.symbol, pd.session_date DESC
      )
      SELECT
        s.code           AS sector_code,
        s.name_en        AS sector_name,
        sec.symbol       AS symbol,
        sec.company_name_en AS company_name_en,
        sec.company_name_ar AS company_name_ar,
        l.close          AS close,
        l.change_pct     AS change_pct,
        l.volume         AS volume
      FROM securities sec
      LEFT JOIN sectors s ON s.id = sec.sector_id
      JOIN latest      l ON l.symbol = sec.symbol
      WHERE sec.status = 'active'
      ORDER BY s.name_en NULLS LAST, l.volume DESC NULLS LAST
    `;

    const bySector = new Map<
      string,
      {
        sectorCode: string;
        sectorName: string;
        avgChangePct: number;
        stocks: Array<{
          symbol: string;
          companyNameEn: string;
          companyNameAr: string;
          close: number | null;
          changePct: number | null;
          volume: string | null;
        }>;
      }
    >();
    for (const row of rows) {
      const code = row.sector_code ?? 'OTHER';
      const name = row.sector_name ?? 'Other';
      if (!bySector.has(code)) {
        bySector.set(code, { sectorCode: code, sectorName: name, avgChangePct: 0, stocks: [] });
      }
      bySector.get(code)!.stocks.push({
        symbol: row.symbol,
        companyNameEn: row.company_name_en,
        companyNameAr: row.company_name_ar,
        close: row.close,
        changePct: row.change_pct,
        volume: row.volume == null ? null : row.volume.toString(),
      });
    }
    // Compute average change per sector
    for (const sec of bySector.values()) {
      const vals = sec.stocks.map((s) => s.changePct).filter((v): v is number => v != null);
      sec.avgChangePct = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : 0;
    }
    return Array.from(bySector.values()).sort((a, b) => Math.abs(b.avgChangePct) - Math.abs(a.avgChangePct));
  }

  /**
   * Historical bars for an EGX index (EGX30, EGX70, EGX100).
   * Used by the dashboard index mini-charts.
   */
  async getIndexHistory(indexCode: string, days = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);
    const rows = await this.prisma.indexPrice.findMany({
      where: { indexCode, sessionDate: { gte: since } },
      orderBy: { sessionDate: 'asc' },
    });
    return rows.map((r) => ({
      sessionDate: r.sessionDate,
      lastValue: r.lastValue,
      change: r.change,
      changePct: r.changePct,
    }));
  }

  /**
   * EGX trading-session heartbeat — used by the dashboard live banner.
   * EGX trades Sunday–Thursday 10:00 → 15:30 Africa/Cairo (UTC+2 standard, UTC+3 in DST).
   * Returns the current session state, plus seconds-until-open / seconds-until-close.
   */
  async getHeartbeat() {
    const now = new Date();
    // Cairo time: UTC+2 (Egypt does not observe DST since 2015 except briefly)
    const CAIRO_OFFSET_MIN = 2 * 60;
    const cairo = new Date(now.getTime() + (now.getTimezoneOffset() + CAIRO_OFFSET_MIN) * 60000);
    const day = cairo.getDay(); // Sun=0 ... Thu=4 ... Sat=6
    const minutes = cairo.getHours() * 60 + cairo.getMinutes();
    const OPEN = 10 * 60;        // 10:00
    const CLOSE = 15 * 60 + 30;  // 15:30
    const isTradingDay = day >= 0 && day <= 4; // Sun..Thu
    const isOpen = isTradingDay && minutes >= OPEN && minutes < CLOSE;

    // Compute seconds to next open/close
    let secondsToOpen = 0;
    let secondsToClose = 0;
    if (isOpen) {
      secondsToClose = (CLOSE - minutes) * 60 - cairo.getSeconds();
    } else {
      // find next trading day & 10:00
      let daysAhead = 0;
      let probeDay = day;
      let probeMinutes = minutes;
      // If today is a trading day and we're before open → 0 days ahead.
      // If after close, or non-trading day → walk forward.
      if (isTradingDay && minutes < OPEN) {
        daysAhead = 0;
      } else {
        do {
          daysAhead++;
          probeDay = (probeDay + 1) % 7;
        } while (probeDay > 4); // skip Fri (5) + Sat (6)
        probeMinutes = 0;
      }
      const ms = daysAhead * 86400_000
        + (OPEN - probeMinutes) * 60_000
        - cairo.getSeconds() * 1000;
      secondsToOpen = Math.max(0, Math.floor(ms / 1000));
    }

    const latestPrice = await this.prisma.priceDaily.findFirst({
      orderBy: { sessionDate: 'desc' },
      select: { sessionDate: true, createdAt: true },
    });

    return {
      timestamp: now.toISOString(),
      cairoTime: cairo.toISOString(),
      sessionStatus: isOpen ? 'open' : (isTradingDay && minutes < OPEN ? 'pre_open' : 'closed'),
      isTradingDay,
      secondsToOpen,
      secondsToClose,
      latestPriceSessionDate: latestPrice?.sessionDate ?? null,
      latestPriceWrittenAt: latestPrice?.createdAt ?? null,
    };
  }
}
