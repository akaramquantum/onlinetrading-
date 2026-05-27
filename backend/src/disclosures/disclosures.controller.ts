import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { DisclosuresService } from './disclosures.service';

@ApiTags('Disclosures')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'disclosures', version: '1' })
export class DisclosuresController {
  constructor(private disclosures: DisclosuresService) {}

  @Get()
  @ApiOperation({ summary: 'List EGX disclosures' })
  @ApiQuery({ name: 'symbol', required: false })
  @ApiQuery({ name: 'eventType', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  findAll(
    @Query('symbol') symbol?: string,
    @Query('eventType') eventType?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.disclosures.findAll({
      symbol, eventType,
      limit: limit ? parseInt(limit) : 50,
      offset: offset ? parseInt(offset) : 0,
    });
  }

  @Get('latest')
  @ApiOperation({ summary: 'Get latest disclosures' })
  findLatest(@Query('limit') limit?: string) {
    return this.disclosures.findLatest(limit ? parseInt(limit) : 10);
  }

  @Get('high-impact')
  @ApiOperation({ summary: 'Get high-impact disclosures' })
  findHighImpact(@Query('limit') limit?: string) {
    return this.disclosures.findHighImpact(limit ? parseInt(limit) : 20);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Disclosure collection statistics' })
  getStats() {
    return this.disclosures.getStats();
  }

  @Get('by-symbol/:symbol')
  @ApiOperation({ summary: 'Get disclosures for a symbol' })
  findBySymbol(@Param('symbol') symbol: string, @Query('limit') limit?: string) {
    return this.disclosures.findBySymbol(symbol, limit ? parseInt(limit) : 20);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get disclosure by ID' })
  findById(@Param('id') id: string) {
    return this.disclosures.findById(id);
  }
}
