import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery, ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import { SocialService } from './social.service';

@ApiTags('Social')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard)
@Controller({ path: 'social', version: '1' })
export class SocialController {
  constructor(private readonly social: SocialService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get social intelligence statistics' })
  getStats() {
    return this.social.getStats();
  }

  @Get('sources')
  @ApiOperation({ summary: 'List all enabled social sources with health status' })
  getSources() {
    return this.social.getSources();
  }

  @Get('top')
  @ApiOperation({ summary: 'Get top hype symbols (last 3 days)' })
  @ApiQuery({ name: 'minScore', required: false, type: Number, description: 'Minimum hype score threshold (0–100, default 30)' })
  getTopHype(@Query('minScore') minScore?: string) {
    return this.social.getTopHype(minScore ? parseFloat(minScore) : 30);
  }

  @Get(':symbol/hype')
  @ApiOperation({ summary: 'Get latest hype score for a symbol' })
  @ApiParam({ name: 'symbol', description: 'EGX stock symbol, e.g. COMI' })
  getHypeScore(@Param('symbol') symbol: string) {
    return this.social.getHypeScore(symbol);
  }

  @Get(':symbol/history')
  @ApiOperation({ summary: 'Get hype score history for a symbol' })
  @ApiParam({ name: 'symbol', description: 'EGX stock symbol' })
  @ApiQuery({ name: 'days', required: false, type: Number, description: 'Number of days of history to return (default 30)' })
  getHypeHistory(
    @Param('symbol') symbol: string,
    @Query('days') days?: string,
  ) {
    return this.social.getHypeHistory(symbol, days ? parseInt(days) : 30);
  }

  @Get(':symbol/posts')
  @ApiOperation({ summary: 'Get recent social posts mentioning a symbol (last 48 h)' })
  @ApiParam({ name: 'symbol', description: 'EGX stock symbol' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Maximum number of posts to return (default 50)' })
  getPostsBySymbol(
    @Param('symbol') symbol: string,
    @Query('limit') limit?: string,
  ) {
    return this.social.getPostsBySymbol(symbol, limit ? parseInt(limit) : 50);
  }
}
