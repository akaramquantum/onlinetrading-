import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { WatchlistsService } from './watchlists.service';

@ApiTags('watchlists')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard)
@Controller({ path: 'watchlists', version: '1' })
export class WatchlistsController {
  constructor(private readonly watchlistsService: WatchlistsService) {}

  @Get()
  @ApiOperation({ summary: 'List watchlists for current user' })
  findAll(@CurrentUser() user: any) {
    return this.watchlistsService.findAll(user.tenantId, user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a watchlist' })
  create(@CurrentUser() user: any, @Body() body: { name: string; symbols?: string[] }) {
    return this.watchlistsService.create(user.tenantId, user.id, body.name, body.symbols);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a watchlist' })
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.watchlistsService.findOne(id, user.tenantId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Rename a watchlist' })
  update(@Param('id') id: string, @CurrentUser() user: any, @Body() body: { name: string }) {
    return this.watchlistsService.update(id, user.tenantId, user.id, body.name);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a watchlist' })
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.watchlistsService.delete(id, user.tenantId, user.id);
  }

  @Post(':id/symbols')
  @ApiOperation({ summary: 'Add symbol to watchlist' })
  addSymbol(@Param('id') id: string, @CurrentUser() user: any, @Body() body: { symbol: string }) {
    return this.watchlistsService.addSymbol(id, user.tenantId, user.id, body.symbol);
  }

  @Delete(':id/symbols/:symbol')
  @ApiOperation({ summary: 'Remove symbol from watchlist' })
  removeSymbol(@Param('id') id: string, @Param('symbol') symbol: string, @CurrentUser() user: any) {
    return this.watchlistsService.removeSymbol(id, user.tenantId, user.id, symbol);
  }
}
