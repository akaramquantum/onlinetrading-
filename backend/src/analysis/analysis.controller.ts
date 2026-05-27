import { Controller, Get, Post, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import { AnalysisService } from './analysis.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('analysis')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard)
@Controller({ path: 'analysis', version: '1' })
export class AnalysisController {
  constructor(private readonly analysisService: AnalysisService) {}

  @Get('recent')
  @ApiOperation({ summary: 'Get recent AI analysis runs' })
  getRecent(@Query('limit') limit?: string) {
    return this.analysisService.getRecentRuns(limit ? parseInt(limit) : 20);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Analysis engine statistics' })
  getStats() {
    return this.analysisService.getStats();
  }

  @Get(':symbol/latest')
  @ApiOperation({ summary: 'Get latest completed analysis for a symbol' })
  getLatest(@Param('symbol') symbol: string) {
    return this.analysisService.getLatestBySymbol(symbol);
  }

  @Get(':symbol/history')
  @ApiOperation({ summary: 'Get analysis history for a symbol' })
  getHistory(@Param('symbol') symbol: string, @Query('limit') limit?: string) {
    return this.analysisService.getHistoryBySymbol(symbol, limit ? parseInt(limit) : 10);
  }

  @Get('run/:id')
  @ApiOperation({ summary: 'Get a specific analysis run with all agent outputs' })
  getRun(@Param('id') id: string) {
    return this.analysisService.getRunById(id);
  }

  @Post(':symbol/trigger')
  @ApiOperation({ summary: 'Trigger on-demand analysis for a symbol' })
  triggerAnalysis(@Param('symbol') symbol: string, @CurrentUser() user: any) {
    return this.analysisService.createRun({
      symbol,
      triggeredBy: 'manual',
      triggeredByUserId: user?.id,
      tenantId: user?.tenantId,
    });
  }
}
