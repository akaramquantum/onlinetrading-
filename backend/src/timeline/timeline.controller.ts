import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TimelineService } from './timeline.service';

@ApiTags('Timeline')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'timeline', version: '1' })
export class TimelineController {
  constructor(private timeline: TimelineService) {}

  @Get('recent')
  @ApiOperation({ summary: 'Get recent timeline events across all symbols' })
  getRecent(@Query('limit') limit?: string) {
    return this.timeline.getRecentEvents(limit ? parseInt(limit) : 30);
  }

  @Get(':symbol')
  @ApiOperation({ summary: 'Get timeline events for a symbol' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findBySymbol(
    @Param('symbol') symbol: string,
    @Query('limit') limit?: string,
  ) {
    return this.timeline.findBySymbol(symbol, { limit: limit ? parseInt(limit) : 50 });
  }
}
