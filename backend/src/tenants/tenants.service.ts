import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TenantsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.tenant.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async findOne(id: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id } });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant;
  }

  async findBySlug(slug: string) {
    return this.prisma.tenant.findUnique({ where: { slug } });
  }

  async getStats(tenantId: string) {
    const [userCount, watchlistCount, alertCount] = await Promise.all([
      this.prisma.user.count({ where: { tenantId } }),
      this.prisma.watchlist.count({ where: { tenantId } }),
      this.prisma.alertRule.count({ where: { tenantId } }),
    ]);
    return { userCount, watchlistCount, alertCount };
  }
}
