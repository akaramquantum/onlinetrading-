import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AlertsService {
  constructor(private prisma: PrismaService) {}

  // ── Alert Rules ──────────────────────────────────────────────────────────────

  async getRules(tenantId: string, userId: string) {
    return this.prisma.alertRule.findMany({
      where: { tenantId, userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRule(tenantId: string, userId: string, data: {
    name: string;
    symbol?: string;
    ruleType: string;
    conditions: Record<string, any>;
  }) {
    return this.prisma.alertRule.create({
      data: {
        tenantId, userId,
        name: data.name,
        symbol: data.symbol?.toUpperCase(),
        ruleType: data.ruleType,
        conditions: data.conditions,
        isActive: true,
      },
    });
  }

  async updateRule(id: string, tenantId: string, userId: string, data: {
    name?: string;
    isActive?: boolean;
    conditions?: Record<string, any>;
  }) {
    await this.guardRuleOwner(id, tenantId, userId);
    return this.prisma.alertRule.update({ where: { id }, data });
  }

  async deleteRule(id: string, tenantId: string, userId: string) {
    await this.guardRuleOwner(id, tenantId, userId);
    return this.prisma.alertRule.delete({ where: { id } });
  }

  // ── Alert Inbox ──────────────────────────────────────────────────────────────

  async getInbox(tenantId: string, userId: string, params?: { unread?: boolean; limit?: number }) {
    const where: Record<string, any> = { tenantId, userId };
    if (params?.unread) where.readAt = null;
    return this.prisma.alertDeliveryLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: params?.limit ?? 50,
      include: { rule: { select: { name: true, ruleType: true } } },
    });
  }

  async markRead(id: string, tenantId: string, userId: string) {
    const log = await this.prisma.alertDeliveryLog.findUnique({ where: { id } });
    if (!log || log.tenantId !== tenantId || log.userId !== userId) {
      throw new NotFoundException('Alert not found');
    }
    return this.prisma.alertDeliveryLog.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  async markAllRead(tenantId: string, userId: string) {
    return this.prisma.alertDeliveryLog.updateMany({
      where: { tenantId, userId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  async getUnreadCount(tenantId: string, userId: string) {
    const count = await this.prisma.alertDeliveryLog.count({
      where: { tenantId, userId, readAt: null },
    });
    return { count };
  }

  async getStats(tenantId: string, userId: string) {
    const [totalRules, activeRules, totalAlerts, unreadAlerts] = await Promise.all([
      this.prisma.alertRule.count({ where: { tenantId, userId } }),
      this.prisma.alertRule.count({ where: { tenantId, userId, isActive: true } }),
      this.prisma.alertDeliveryLog.count({ where: { tenantId, userId } }),
      this.prisma.alertDeliveryLog.count({ where: { tenantId, userId, readAt: null } }),
    ]);
    return { totalRules, activeRules, totalAlerts, unreadAlerts };
  }

  private async guardRuleOwner(id: string, tenantId: string, userId: string) {
    const rule = await this.prisma.alertRule.findUnique({ where: { id } });
    if (!rule || rule.tenantId !== tenantId) throw new NotFoundException('Rule not found');
    if (rule.userId !== userId) throw new ForbiddenException('Not your rule');
    return rule;
  }
}
