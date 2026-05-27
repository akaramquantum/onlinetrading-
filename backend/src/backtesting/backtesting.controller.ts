import {
  Controller, Get, Post, Delete, Param, Body, Query, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BacktestingService } from './backtesting.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('backtesting')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'backtesting', version: '1' })
export class BacktestingController {
  constructor(private readonly backtestingService: BacktestingService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new backtest run and dispatch to AI service' })
  async createRun(
    @Body() body: {
      symbol: string;
      strategy: string;
      strategyParams: Record<string, unknown>;
      dateFrom: string;
      dateTo: string;
    },
    @CurrentUser() user: any,
  ) {
    const run = await this.backtestingService.createRun({
      tenantId: user?.tenantId,
      userId: user?.id,
      symbol: body.symbol,
      strategy: body.strategy,
      strategyParams: body.strategyParams ?? {},
      dateFrom: new Date(body.dateFrom),
      dateTo: new Date(body.dateTo),
    });

    // Fire-and-forget to Python AI service — do not block the response
    const aiUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
    fetch(`${aiUrl}/api/v1/backtesting/run/${run.id}`, { method: 'POST' }).catch(() => {});

    return run;
  }

  @Get('recent')
  @ApiOperation({ summary: 'Get recent backtest runs across all symbols' })
  getRecent(@Query('limit') limit?: string) {
    return this.backtestingService.getRecentRuns(limit ? parseInt(limit, 10) : 30);
  }

  @Get('run/:id')
  @ApiOperation({ summary: 'Get a specific backtest run with result and signals' })
  getRunById(@Param('id') id: string) {
    return this.backtestingService.getRunById(id);
  }

  @Delete('run/:id')
  @ApiOperation({ summary: 'Delete a backtest run and cascade results/signals' })
  async deleteRun(@Param('id') id: string) {
    await this.backtestingService.deleteRun(id);
    return { deleted: true, id };
  }

  @Get(':symbol')
  @ApiOperation({ summary: 'Get backtest runs for a symbol' })
  getRunsBySymbol(@Param('symbol') symbol: string) {
    return this.backtestingService.getRunsBySymbol(symbol);
  }
}
