import {
  Controller, Get, Post, Put, Delete, Param, Body,
  Query, UseGuards, Sse, MessageEvent,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Observable, interval, map, switchMap, from } from 'rxjs';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AlertsService } from './alerts.service';

@ApiTags('alerts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard)
@Controller({ path: 'alerts', version: '1' })
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  // ── Inbox ────────────────────────────────────────────────────────────────────

  @Get('inbox')
  @ApiOperation({ summary: 'Alert inbox for current user' })
  getInbox(
    @CurrentUser() user: any,
    @Query('unread') unread?: string,
    @Query('limit') limit?: string,
  ) {
    return this.alertsService.getInbox(user.tenantId, user.id, {
      unread: unread === 'true',
      limit: limit ? parseInt(limit) : 50,
    });
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Unread alert count' })
  getUnreadCount(@CurrentUser() user: any) {
    return this.alertsService.getUnreadCount(user.tenantId, user.id);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Alert stats for current user' })
  getStats(@CurrentUser() user: any) {
    return this.alertsService.getStats(user.tenantId, user.id);
  }

  @Put('inbox/:id/read')
  @ApiOperation({ summary: 'Mark alert as read' })
  markRead(@Param('id') id: string, @CurrentUser() user: any) {
    return this.alertsService.markRead(id, user.tenantId, user.id);
  }

  @Put('inbox/read-all')
  @ApiOperation({ summary: 'Mark all alerts as read' })
  markAllRead(@CurrentUser() user: any) {
    return this.alertsService.markAllRead(user.tenantId, user.id);
  }

  // ── SSE stream ───────────────────────────────────────────────────────────────

  @Sse('stream')
  @SkipThrottle()
  @ApiOperation({ summary: 'SSE stream for real-time alert notifications' })
  alertStream(@CurrentUser() user: any): Observable<MessageEvent> {
    return interval(15000).pipe(
      switchMap(() => from(this.alertsService.getUnreadCount(user.tenantId, user.id))),
      map(data => ({ data: JSON.stringify(data) }) as MessageEvent),
    );
  }

  // ── Rules ────────────────────────────────────────────────────────────────────

  @Get('rules')
  @ApiOperation({ summary: 'List alert rules for current user' })
  getRules(@CurrentUser() user: any) {
    return this.alertsService.getRules(user.tenantId, user.id);
  }

  @Post('rules')
  @ApiOperation({ summary: 'Create an alert rule' })
  createRule(@CurrentUser() user: any, @Body() body: {
    name: string;
    symbol?: string;
    ruleType: string;
    conditions: Record<string, any>;
  }) {
    return this.alertsService.createRule(user.tenantId, user.id, body);
  }

  @Put('rules/:id')
  @ApiOperation({ summary: 'Update an alert rule' })
  updateRule(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() body: { name?: string; isActive?: boolean; conditions?: Record<string, any> },
  ) {
    return this.alertsService.updateRule(id, user.tenantId, user.id, body);
  }

  @Delete('rules/:id')
  @ApiOperation({ summary: 'Delete an alert rule' })
  deleteRule(@Param('id') id: string, @CurrentUser() user: any) {
    return this.alertsService.deleteRule(id, user.tenantId, user.id);
  }
}
