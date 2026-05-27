const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('egx_access_token');
}

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });

  if (res.status === 401) {
    if (typeof window !== 'undefined') window.location.href = '/login';
    throw new Error('Unauthorized');
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || 'API error');
  }

  return res.json();
}

export const api = {
  health: {
    live: () => apiFetch<{ status: string; service: string; timestamp: string }>('/api/health/live'),
  },
  operations: {
    overview: () => apiFetch<{
      running: number;
      queued: number;
      failed: number;
      retrying: number;
      deadLetter: number;
      successRateLast24h: number;
      recentJobs: Array<{
        id: string;
        jobType: string;
        status: string;
        startedAt?: string;
        completedAt?: string;
        durationMs?: number;
        errors?: string;
        createdAt: string;
      }>;
    }>('/api/v1/operations/jobs/overview'),
    sourceHealth: () => apiFetch<Array<{
      id: string;
      sourceName: string;
      sourceType: string;
      status: string;
      lastSuccess?: string;
      lastFailure?: string;
      consecutiveFailures: number;
      trustScore?: number;
      responseTimeMs?: number;
    }>>('/api/v1/operations/sources/health'),

    // New operations endpoints
    jobTypes: () => apiFetch<Array<{
      jobType: string;
      lastSuccess: string | null;
      lastFailure: string | null;
      successCount7d: number;
      avgDurationMs: number | null;
      running: number;
    }>>('/api/v1/operations/jobs/types'),

    sparklines: (jobType?: string) => apiFetch<Array<{
      day: string;
      success: number;
      failed: number;
    }>>(`/api/v1/operations/jobs/sparklines${jobType ? `?jobType=${jobType}` : ''}`),

    jobsPaginated: (params?: { page?: number; limit?: number; status?: string; jobType?: string }) => {
      const q = new URLSearchParams();
      if (params?.page) q.set('page', String(params.page));
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.status) q.set('status', params.status);
      if (params?.jobType) q.set('jobType', params.jobType);
      return apiFetch<{
        items: Array<{
          id: string;
          jobType: string;
          status: string;
          createdAt: string;
          startedAt: string | null;
          completedAt: string | null;
          durationMs: number | null;
          rowsIn: number | null;
          rowsOut: number | null;
          worker: string | null;
          errors: string | null;
        }>;
        total: number;
        page: number;
        limit: number;
      }>(`/api/v1/operations/jobs/paginated?${q}`);
    },

    retry: (id: string) => apiFetch<{ id: string; status: string }>(`/api/v1/operations/jobs/${id}/retry`, { method: 'POST' }),

    freshness: () => apiFetch<Array<{
      category: string;
      status: string;
      lastUpdatedAt: string | null;
      staleSinceMinutes: number | null;
    }>>('/api/v1/operations/freshness'),

    agentOps: () => apiFetch<Array<{
      agentName: string;
      totalRuns7d: number;
      completed7d: number;
      failed7d: number;
      avgDurationMs: number | null;
      avgConfidenceScore: number | null;
      lastRunAt: string | null;
    }>>('/api/v1/operations/agents'),

    adminAudit: (limit?: number) => apiFetch<Array<{
      id: string;
      symbol: string;
      agentName: string;
      modelName: string | null;
      promptVersion: string | null;
      finalLabel: string | null;
      confidenceScore: number | null;
      riskScore: number | null;
      runTimestamp: string;
    }>>(`/api/v1/operations/audit${limit ? `?limit=${limit}` : ''}`),

    sourceHistory: (name: string) => apiFetch<Array<{
      checkedAt: string;
      status: string;
      responseTimeMs: number | null;
      errorMessage: string | null;
    }>>(`/api/v1/operations/sources/${encodeURIComponent(name)}/history`),
  },

  // AI service (Python FastAPI) — proxied through NestJS /api/v1 prefix (matching existing pattern)
  aiService: {
    queueStats: () => apiFetch<{
      activeWorkers: number;
      activeTasks: number;
      reservedTasks: number;
      scheduledTasks: number;
    }>('/api/v1/ai/ops/queue/stats'),
    workerStats: () => apiFetch<Array<{
      workerName: string;
      status: string;
      activeTasks: number;
      processedTotal: number;
    }>>('/api/v1/ai/ops/workers/stats'),
    beatSchedules: () => apiFetch<Array<{
      name: string;
      task: string;
      schedule: string;
      lastRunAt: string | null;
      enabled: boolean;
    }>>('/api/v1/ai/ops/celery/beat/schedules'),
    systemInfo: () => apiFetch<{
      cpuPercent: number;
      memoryPercent: number;
      diskPercent: number;
      uptime: number;
    }>('/api/v1/ai/ops/system/info'),
  },
  market: {
    stats: () => apiFetch<{
      securitiesCount: number;
      egx30Count: number;
      latestPriceDate: string | null;
      dataFreshStatus: string;
      latestSession: { sessionDate: string; status: string } | null;
    }>('/api/v1/market/stats'),

    securities: (params?: {
      search?: string;
      sector?: string;
      status?: string;
      filter?: 'all' | 'egx30' | 'egx70' | 'egx100' | 'watchlist';
    }) => {
      const qs = new URLSearchParams();
      if (params?.search) qs.set('search', params.search);
      if (params?.sector) qs.set('sector', params.sector);
      if (params?.status) qs.set('status', params.status);
      if (params?.filter) qs.set('filter', params.filter);
      const q = qs.toString();
      return apiFetch<Array<{
        id: string;
        symbol: string;
        companyNameEn: string;
        companyNameAr: string;
        lastPriceEgp: number | null;
        lastChangePct: number | null;
        lastVolume: string | null;
        lastUpdatedAt: string | null;
        status: string;
        isEgx30: boolean;
        isEgx70: boolean;
        isEgx100: boolean;
        sector: { code: string; nameEn: string; nameAr: string } | null;
      }>>(`/api/v1/market/securities${q ? '?' + q : ''}`);
    },

    intraday: (symbol: string, hours = 24) =>
      apiFetch<Array<{
        capturedAt: string;
        lastPrice: number;
        change: number | null;
        changePct: number | null;
        isDelayed: boolean;
        sourceName: string;
      }>>(`/api/v1/market/securities/${symbol}/intraday?hours=${hours}`),

    history: (symbol: string, range?: '1W' | '1M' | '3M' | '6M' | '1Y' | '5Y' | number) => {
      const map: Record<string, number> = {
        '1W': 7, '1M': 30, '3M': 90, '6M': 180, '1Y': 365, '5Y': 1825,
      };
      const days = typeof range === 'number' ? range : (range ? map[range] : undefined);
      return apiFetch<Array<{
        sessionDate: string;
        open: number | null;
        high: number | null;
        low: number | null;
        close: number | null;
        volume: string | null;
      }>>(`/api/v1/market/securities/${symbol}/history${days ? `?days=${days}` : ''}`);
    },

    movers: (
      type: 'gainers' | 'losers' | 'new_high' | 'new_low' | 'overbought' | 'oversold' | 'unusual_volume' | 'most_volatile' | 'most_active',
      limit = 10,
    ) =>
      apiFetch<Array<{
        symbol: string;
        companyNameEn: string;
        companyNameAr: string;
        close: number | null;
        changePct: number | null;
        volume: string | null;
        avgVol20: string | null;
        volumeRatio: number | null;
        rsi14: number | null;
        hi252: number | null;
        lo252: number | null;
        atrPct: number | null;
        signalLabel: string | null;
      }>>(`/api/v1/market/movers?type=${type}&limit=${limit}`),

    breadth: () => apiFetch<{
      total: number;
      advancing: number;
      declining: number;
      unchanged: number;
      newHigh: number;
      newLow: number;
      aboveMa50: number;
      belowMa50: number;
      aboveMa200: number;
      belowMa200: number;
      bullPct: number;
      bearPct: number;
    }>('/api/v1/market/breadth'),

    heatmap: () => apiFetch<Array<{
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
    }>>('/api/v1/market/heatmap'),

    indexHistory: (indexCode: string, days = 30) =>
      apiFetch<Array<{
        sessionDate: string;
        lastValue: number;
        change: number | null;
        changePct: number | null;
      }>>(`/api/v1/market/indices/${indexCode}/history?days=${days}`),

    heartbeat: () => apiFetch<{
      timestamp: string;
      cairoTime: string;
      sessionStatus: 'open' | 'pre_open' | 'closed';
      isTradingDay: boolean;
      secondsToOpen: number;
      secondsToClose: number;
      latestPriceSessionDate: string | null;
      latestPriceWrittenAt: string | null;
    }>('/api/v1/market/heartbeat'),

    security: (symbol: string) => apiFetch<{
      id: string;
      symbol: string;
      companyNameEn: string;
      companyNameAr: string;
      lastPriceEgp: number | null;
      lastChangePct: number | null;
      lastVolume: string | null;
      lastUpdatedAt: string | null;
      sector: { code: string; nameEn: string; nameAr?: string } | null;
      pricesDaily: Array<{
        sessionDate: string;
        open: number | null;
        high: number | null;
        low: number | null;
        close: number | null;
        last: number | null;
        change: number | null;
        changePct: number | null;
        volume: number | string | null;
      }>;
    }>(`/api/v1/market/securities/${symbol}`),

    indices: () => apiFetch<Array<{
      indexCode: string;
      indexName: string;
      lastValue: number;
      change: number | null;
      changePct: number | null;
      sessionDate: string;
    }>>('/api/v1/market/indices'),

    freshness: () => apiFetch<Array<{
      category: string;
      status: string;
      lastUpdatedAt: string | null;
      staleSinceMinutes: number | null;
    }>>('/api/v1/market/freshness'),

    sessions: () => apiFetch<Array<{
      sessionDate: string;
      openTime: string;
      closeTime: string;
      status: string;
      isHoliday: boolean;
      advancingCount: number | null;
      decliningCount: number | null;
    }>>('/api/v1/market/sessions'),
  },

  news: {
    list: (params?: { symbol?: string; sentiment?: string; limit?: number; offset?: number }) => {
      const qs = new URLSearchParams();
      if (params?.symbol) qs.set('symbol', params.symbol);
      if (params?.sentiment) qs.set('sentiment', params.sentiment);
      if (params?.limit) qs.set('limit', String(params.limit));
      if (params?.offset) qs.set('offset', String(params.offset));
      const q = qs.toString();
      return apiFetch<{
        items: Array<{
          id: string; title: string; titleAr: string | null; summary: string | null;
          sourceUrl: string; publishedAt: string; language: string;
          sentiment: string | null; impactScore: number | null;
          isOfficial: boolean; eventType: string | null;
          source: { name: string; trustScore: number; sourceType: string };
          symbolLinks: Array<{ symbol: string; matchMethod: string }>;
        }>;
        total: number; limit: number; offset: number;
      }>(`/api/v1/news${q ? '?' + q : ''}`);
    },
    bySymbol: (symbol: string, limit = 20) =>
      apiFetch<Array<{ id: string; title: string; publishedAt: string; sentiment: string | null; impactScore: number | null; isOfficial: boolean; source: { name: string; trustScore: number } }>>(
        `/api/v1/news/by-symbol/${symbol}?limit=${limit}`
      ),
    highImpact: () => apiFetch<Array<{ id: string; title: string; publishedAt: string; impactScore: number; sentiment: string | null; source: { name: string; trustScore: number }; symbolLinks: Array<{ symbol: string }> }>>('/api/v1/news/high-impact'),
    stats: () => apiFetch<{ total: number; last24hCount: number; last1hCount: number; withSymbols: number; highImpact: number }>('/api/v1/news/stats'),
    sources: () => apiFetch<Array<{ id: string; name: string; sourceType: string; language: string; trustScore: number; enabled: boolean; lastSuccessAt: string | null; lastFailureAt: string | null; consecutiveFailures: number }>>('/api/v1/news/sources'),
  },

  disclosures: {
    list: (params?: { symbol?: string; eventType?: string; limit?: number; offset?: number }) => {
      const qs = new URLSearchParams();
      if (params?.symbol) qs.set('symbol', params.symbol);
      if (params?.eventType) qs.set('eventType', params.eventType);
      if (params?.limit) qs.set('limit', String(params.limit));
      if (params?.offset) qs.set('offset', String(params.offset));
      const q = qs.toString();
      return apiFetch<{
        items: Array<{
          id: string; symbol: string; title: string; titleAr: string | null;
          publishedAt: string; documentUrl: string | null; documentType: string;
          eventType: string | null; isOfficial: boolean;
          impactScore: number | null; summaryAr: string | null; summaryEn: string | null;
        }>;
        total: number; limit: number; offset: number;
      }>(`/api/v1/disclosures${q ? '?' + q : ''}`);
    },
    latest: (limit = 10) => apiFetch<Array<{ id: string; symbol: string; title: string; publishedAt: string; documentType: string; isOfficial: boolean }>>(`/api/v1/disclosures/latest?limit=${limit}`),
    bySymbol: (symbol: string, limit = 20) => apiFetch<Array<{ id: string; symbol: string; title: string; publishedAt: string; documentUrl: string | null; eventType: string | null }>>(`/api/v1/disclosures/by-symbol/${symbol}?limit=${limit}`),
    stats: () => apiFetch<{ total: number; last24hCount: number; withImpact: number }>('/api/v1/disclosures/stats'),
  },

  timeline: {
    bySymbol: (symbol: string, limit = 50) => apiFetch<Array<{ id: string; symbol: string; eventType: string; eventTime: string; title: string; description: string | null; sourceType: string; confidenceScore: number | null }>>(`/api/v1/timeline/${symbol}?limit=${limit}`),
    recent: (limit = 30) => apiFetch<Array<{ id: string; symbol: string; eventType: string; eventTime: string; title: string; sourceType: string }>>(`/api/v1/timeline/recent?limit=${limit}`),
  },

  indicators: {
    getLatest: (symbol: string) =>
      apiFetch<any>(`/api/v1/market/indicators/${symbol}`),
    getHistory: (symbol: string, days = 60) =>
      apiFetch<any[]>(`/api/v1/market/indicators/${symbol}/history?days=${days}`),
    getTop: (limit = 20, minScore = 60) =>
      apiFetch<any[]>(`/api/v1/market/indicators/top?limit=${limit}&minScore=${minScore}`),
  },

  analysis: {
    getLatest: (symbol: string) =>
      apiFetch<{
        id: string; symbol: string; status: string;
        finalLabel: string | null; finalScore: number | null;
        confidenceScore: number | null; riskScore: number | null;
        summaryEn: string | null; reasons: string[]; warnings: string[];
        monitorConditions: string[]; disclaimer: string;
        createdAt: string; completedAt: string | null;
        agentsRun: number; agentsFailed: number;
        agentOutputs: Array<{
          id: string; agentName: string; status: string;
          signalLabel: string | null; confidenceScore: number | null;
          riskScore: number | null; reasoningText: string | null;
          outputJson: any; durationMs: number | null;
        }>;
      } | null>(`/api/v1/analysis/${symbol}/latest`),
    getHistory: (symbol: string, limit = 10) =>
      apiFetch<Array<{
        id: string; symbol: string; status: string; finalLabel: string | null;
        finalScore: number | null; confidenceScore: number | null;
        riskScore: number | null; createdAt: string; completedAt: string | null;
        durationMs: number | null; agentsRun: number; agentsFailed: number;
      }>>(`/api/v1/analysis/${symbol}/history?limit=${limit}`),
    trigger: (symbol: string) =>
      apiFetch<{ id: string; symbol: string; status: string }>(`/api/v1/analysis/${symbol}/trigger`, { method: 'POST' }),
    getRecent: (limit = 20) =>
      apiFetch<Array<{
        id: string; symbol: string; status: string; finalLabel: string | null;
        finalScore: number | null; confidenceScore: number | null;
        riskScore: number | null; createdAt: string; agentsRun: number;
      }>>(`/api/v1/analysis/recent?limit=${limit}`),
    getStats: () =>
      apiFetch<{ total: number; completed: number; failed: number; running: number; last24h: number }>('/api/v1/analysis/stats'),
    getRun: (id: string) =>
      apiFetch<any>(`/api/v1/analysis/run/${id}`),
  },

  watchlists: {
    list: () => apiFetch<Array<{
      id: string; name: string; symbols: string[];
      createdAt: string; updatedAt: string;
    }>>('/api/v1/watchlists'),
    create: (name: string, symbols?: string[]) =>
      apiFetch<{ id: string; name: string; symbols: string[] }>('/api/v1/watchlists', {
        method: 'POST', body: JSON.stringify({ name, symbols }),
      }),
    update: (id: string, name: string) =>
      apiFetch<{ id: string; name: string }>(`/api/v1/watchlists/${id}`, {
        method: 'PUT', body: JSON.stringify({ name }),
      }),
    delete: (id: string) =>
      apiFetch<void>(`/api/v1/watchlists/${id}`, { method: 'DELETE' }),
    addSymbol: (id: string, symbol: string) =>
      apiFetch<{ id: string; symbols: string[] }>(`/api/v1/watchlists/${id}/symbols`, {
        method: 'POST', body: JSON.stringify({ symbol }),
      }),
    removeSymbol: (id: string, symbol: string) =>
      apiFetch<{ id: string; symbols: string[] }>(`/api/v1/watchlists/${id}/symbols/${symbol}`, {
        method: 'DELETE',
      }),
  },

  alerts: {
    inbox: (params?: { unread?: boolean; limit?: number }) => {
      const qs = new URLSearchParams();
      if (params?.unread) qs.set('unread', 'true');
      if (params?.limit) qs.set('limit', String(params.limit));
      const q = qs.toString();
      return apiFetch<Array<{
        id: string; symbol: string; ruleType: string; triggerDetail: string | null;
        triggerValue: number | null; channel: string; status: string;
        readAt: string | null; createdAt: string;
        rule: { name: string; ruleType: string } | null;
      }>>(`/api/v1/alerts/inbox${q ? '?' + q : ''}`);
    },
    unreadCount: () => apiFetch<{ count: number }>('/api/v1/alerts/unread-count'),
    stats: () => apiFetch<{
      totalRules: number; activeRules: number; totalAlerts: number; unreadAlerts: number;
    }>('/api/v1/alerts/stats'),
    markRead: (id: string) =>
      apiFetch<void>(`/api/v1/alerts/inbox/${id}/read`, { method: 'PUT' }),
    markAllRead: () =>
      apiFetch<void>('/api/v1/alerts/inbox/read-all', { method: 'PUT' }),
    rules: () => apiFetch<Array<{
      id: string; name: string; symbol: string | null; ruleType: string;
      conditions: any; isActive: boolean; lastTriggeredAt: string | null; createdAt: string;
    }>>('/api/v1/alerts/rules'),
    createRule: (data: { name: string; symbol?: string; ruleType: string; conditions: any }) =>
      apiFetch<{ id: string; name: string }>('/api/v1/alerts/rules', {
        method: 'POST', body: JSON.stringify(data),
      }),
    updateRule: (id: string, data: { name?: string; isActive?: boolean; conditions?: any }) =>
      apiFetch<{ id: string }>(`/api/v1/alerts/rules/${id}`, {
        method: 'PUT', body: JSON.stringify(data),
      }),
    deleteRule: (id: string) =>
      apiFetch<void>(`/api/v1/alerts/rules/${id}`, { method: 'DELETE' }),
  },

  backtesting: {
    create: (body: {
      symbol: string;
      strategy: string;
      strategyParams: Record<string, unknown>;
      dateFrom: string;
      dateTo: string;
    }) => apiFetch<{
      id: string; symbol: string; strategy: string; status: string; createdAt: string;
    }>('/api/v1/backtesting', { method: 'POST', body: JSON.stringify(body) }),

    recent: (limit = 30) =>
      apiFetch<Array<{
        id: string; symbol: string; strategy: string; strategyParams: Record<string, unknown>;
        dateFrom: string; dateTo: string; status: string; barsUsed: number | null;
        durationMs: number | null; errors: string | null; createdAt: string;
        result: {
          totalTrades: number; winRate: number | null; totalReturnPct: number | null;
          maxDrawdownPct: number | null; sharpeRatio: number | null; disclaimer: string;
        } | null;
      }>>(`/api/v1/backtesting/recent?limit=${limit}`),

    bySymbol: (symbol: string) =>
      apiFetch<Array<{
        id: string; symbol: string; strategy: string; strategyParams: Record<string, unknown>;
        dateFrom: string; dateTo: string; status: string; barsUsed: number | null;
        durationMs: number | null; errors: string | null; createdAt: string;
        result: {
          totalTrades: number; winRate: number | null; totalReturnPct: number | null;
          maxDrawdownPct: number | null; sharpeRatio: number | null; disclaimer: string;
        } | null;
      }>>(`/api/v1/backtesting/${symbol}`),

    getById: (id: string) =>
      apiFetch<{
        id: string; symbol: string; strategy: string; strategyParams: Record<string, unknown>;
        dateFrom: string; dateTo: string; status: string; barsUsed: number | null;
        durationMs: number | null; errors: string | null; createdAt: string;
        startedAt: string | null; completedAt: string | null;
        result: {
          id: string; totalTrades: number; winningTrades: number; losingTrades: number;
          winRate: number | null; totalReturnPct: number | null; annualizedReturn: number | null;
          avgWinPct: number | null; avgLossPct: number | null; profitFactor: number | null;
          maxDrawdownPct: number | null; sharpeRatio: number | null; maxConsecLosses: number | null;
          startPrice: number | null; endPrice: number | null; buyHoldReturn: number | null;
          disclaimer: string;
        } | null;
        signals: Array<{
          id: string; signalDate: string; signalType: string;
          price: number; pnlPct: number | null; reasonCode: string | null; reasonText: string | null;
        }>;
      } | null>(`/api/v1/backtesting/run/${id}`),

    deleteRun: (id: string) =>
      apiFetch<{ deleted: boolean; id: string }>(`/api/v1/backtesting/run/${id}`, { method: 'DELETE' }),
  },

  social: {
    stats: () =>
      apiFetch<{
        totalSources: number;
        posts24h: number;
        rumorRiskCount: number;
        avgHypeScore: number;
      }>('/api/v1/social/stats'),

    sources: () =>
      apiFetch<Array<{
        id: string;
        name: string;
        sourceType: string;
        enabled: boolean;
        trustScore: number;
        lastSuccessAt: string | null;
        lastFailureAt: string | null;
        consecutiveFailures: number;
      }>>('/api/v1/social/sources'),

    topHype: (minScore?: number) =>
      apiFetch<Array<{
        symbol: string;
        hypeScore: number;
        postCount: number;
        netSentiment: number;
        signalLabel: string;
        rumorRisk: boolean;
      }>>(`/api/v1/social/top${minScore != null ? `?minScore=${minScore}` : ''}`),

    hypeScore: (symbol: string) =>
      apiFetch<{
        symbol: string;
        hypeScore: number;
        postCount: number;
        netSentiment: number;
        signalLabel: string;
        rumorRisk: boolean;
        calculatedAt: string;
      }>(`/api/v1/social/${symbol}/hype`),

    hypeHistory: (symbol: string, days?: number) =>
      apiFetch<Array<{
        date: string;
        hypeScore: number;
        postCount: number;
        netSentiment: number;
      }>>(`/api/v1/social/${symbol}/history${days != null ? `?days=${days}` : ''}`),

    posts: (symbol: string, limit?: number) =>
      apiFetch<Array<{
        id: string;
        content: string;
        publishedAt: string;
        sentiment: string | null;
        source: string;
        url: string | null;
      }>>(`/api/v1/social/${symbol}/posts${limit != null ? `?limit=${limit}` : ''}`),
  },
};
