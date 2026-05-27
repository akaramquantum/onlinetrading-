import {
  Controller, Get, Param, Query, UseGuards, Sse, MessageEvent,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Observable, interval, map, switchMap, from } from 'rxjs';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { MarketService, SecurityFilter } from './market.service';

@ApiTags('Market')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'market', version: '1' })
export class MarketController {
  constructor(private market: MarketService) {}

  @Get('securities')
  @ApiOperation({
    summary: 'List EGX securities (filter: all | egx30 | egx70 | egx100 | watchlist)',
  })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'sector', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'filter', required: false, enum: ['all', 'egx30', 'egx70', 'egx100', 'watchlist'] })
  getSecurities(
    @CurrentUser() user: any,
    @Query('search') search?: string,
    @Query('sector') sector?: string,
    @Query('status') status?: string,
    @Query('filter') filter?: SecurityFilter,
  ) {
    return this.market.getSecurities({
      search,
      sector,
      status,
      filter,
      userId: user?.id,
      tenantId: user?.tenantId,
    });
  }

  @Get('securities/:symbol')
  @ApiOperation({ summary: 'Get security details with recent price history' })
  getSecurityBySymbol(@Param('symbol') symbol: string) {
    return this.market.getSecurityBySymbol(symbol);
  }

  @Get('securities/:symbol/history')
  @ApiOperation({ summary: 'Full historical price bars (default last 5 years)' })
  @ApiQuery({ name: 'days', required: false, type: Number })
  getPriceHistory(@Param('symbol') symbol: string, @Query('days') days?: string) {
    return this.market.getPriceHistory(symbol, days ? parseInt(days, 10) : undefined);
  }

  @Get('securities/:symbol/intraday')
  @ApiOperation({ summary: 'Intraday snapshots (delayed ~15 min, Mubasher)' })
  @ApiQuery({ name: 'hours', required: false, type: Number })
  getIntraday(@Param('symbol') symbol: string, @Query('hours') hours?: string) {
    return this.market.getIntradayHistory(symbol, hours ? parseInt(hours, 10) : 24);
  }

  @Get('sessions')
  @ApiOperation({ summary: 'Get recent market sessions' })
  getSessions(@Query('limit') limit?: string) {
    return this.market.getSessions(limit ? parseInt(limit) : 10);
  }

  @Get('sessions/current')
  @ApiOperation({ summary: 'Get current market session status' })
  getCurrentSession() {
    return this.market.getCurrentSession();
  }

  @Get('indices')
  @ApiOperation({ summary: 'Get EGX indices (EGX30, EGX70, EGX100). Omit date for latest.' })
  @ApiQuery({ name: 'date', required: false })
  getIndices(@Query('date') date?: string) {
    return this.market.getIndices(date);
  }

  @Get('sources')
  @ApiOperation({ summary: 'Get registered data sources' })
  getDataSources() {
    return this.market.getDataSources();
  }

  @Get('freshness')
  @ApiOperation({ summary: 'Get data freshness status per category' })
  getDataFreshness() {
    return this.market.getDataFreshness();
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get market overview stats' })
  getMarketStats() {
    return this.market.getMarketStats();
  }

  @Get('heartbeat')
  @ApiOperation({ summary: 'EGX session heartbeat (open/closed + countdown)' })
  getHeartbeat() {
    return this.market.getHeartbeat();
  }

  @Get('movers')
  @ApiOperation({ summary: 'Top movers: gainers, losers, new_high, new_low, overbought, oversold, unusual_volume, most_volatile, most_active' })
  @ApiQuery({ name: 'type', required: true })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  getMovers(@Query('type') type: string, @Query('limit') limit?: string) {
    return this.market.getMovers(type, limit ? parseInt(limit, 10) : 10);
  }

  @Get('breadth')
  @ApiOperation({ summary: 'Market breadth gauges (advancing/declining, %above SMA50/200, bull/bear)' })
  getBreadth() {
    return this.market.getBreadth();
  }

  @Get('heatmap')
  @ApiOperation({ summary: 'Sector heatmap — stocks grouped by sector with % change' })
  getHeatmap() {
    return this.market.getSectorHeatmap();
  }

  @Get('indices/:code/history')
  @ApiOperation({ summary: 'Historical bars for an EGX index (default last 30 days)' })
  @ApiQuery({ name: 'days', required: false, type: Number })
  getIndexHistory(@Param('code') code: string, @Query('days') days?: string) {
    return this.market.getIndexHistory(code, days ? parseInt(days, 10) : 30);
  }

  /**
   * Live dashboard stream — emits market stats + heartbeat every 5 seconds.
   * Used by the dashboard to render the live indicator badge and refresh prices.
   */
  @Sse('stream')
  @SkipThrottle()
  marketStream(): Observable<MessageEvent> {
    return interval(5000).pipe(
      switchMap(() =>
        from(Promise.all([this.market.getHeartbeat(), this.market.getMarketStats()])),
      ),
      map(([heartbeat, stats]) => ({
        data: JSON.stringify({ heartbeat, stats }),
      }) as MessageEvent),
    );
  }
}
