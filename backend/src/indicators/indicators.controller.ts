import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { IndicatorsService } from './indicators.service';

@ApiTags('indicators')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'market/indicators', version: '1' })
export class IndicatorsController {
  constructor(private readonly indicatorsService: IndicatorsService) {}

  @Get('top')
  @ApiOperation({ summary: 'Get top stocks by technical score' })
  getTop(@Query('limit') limit?: string, @Query('minScore') minScore?: string) {
    return this.indicatorsService.getTopByScore(
      limit ? parseInt(limit) : 20,
      minScore ? parseFloat(minScore) : 60,
    );
  }

  @Get(':symbol')
  @ApiOperation({ summary: 'Get latest technical indicators for a symbol' })
  getLatest(@Param('symbol') symbol: string) {
    return this.indicatorsService.getLatestBySymbol(symbol);
  }

  @Get(':symbol/history')
  @ApiOperation({ summary: 'Get indicator history for a symbol' })
  getHistory(@Param('symbol') symbol: string, @Query('days') days?: string) {
    return this.indicatorsService.getHistoryBySymbol(symbol, days ? parseInt(days) : 60);
  }
}
