import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { NewsService } from './news.service';

@ApiTags('News')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'news', version: '1' })
export class NewsController {
  constructor(private news: NewsService) {}

  @Get()
  @ApiOperation({ summary: 'List news articles' })
  @ApiQuery({ name: 'symbol', required: false })
  @ApiQuery({ name: 'sentiment', required: false, enum: ['positive', 'negative', 'neutral', 'mixed'] })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  findAll(
    @Query('symbol') symbol?: string,
    @Query('sentiment') sentiment?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.news.findAll({
      symbol, sentiment,
      limit: limit ? parseInt(limit) : 50,
      offset: offset ? parseInt(offset) : 0,
    });
  }

  @Get('high-impact')
  @ApiOperation({ summary: 'Get high-impact news articles' })
  findHighImpact(@Query('limit') limit?: string) {
    return this.news.findHighImpact(limit ? parseInt(limit) : 20);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get news collection statistics' })
  getStats() {
    return this.news.getStats();
  }

  @Get('sources')
  @ApiOperation({ summary: 'List news sources' })
  getSources() {
    return this.news.getSources();
  }

  @Get('by-symbol/:symbol')
  @ApiOperation({ summary: 'Get news for a specific symbol' })
  findBySymbol(@Param('symbol') symbol: string, @Query('limit') limit?: string) {
    return this.news.findBySymbol(symbol, limit ? parseInt(limit) : 20);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get news article by ID' })
  findById(@Param('id') id: string) {
    return this.news.findById(id);
  }
}
