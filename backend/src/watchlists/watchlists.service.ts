import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class WatchlistsService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, userId: string) {
    return this.prisma.watchlist.findMany({
      where: { tenantId, userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const wl = await this.prisma.watchlist.findUnique({ where: { id } });
    if (!wl || wl.tenantId !== tenantId) throw new NotFoundException('Watchlist not found');
    return wl;
  }

  async create(tenantId: string, userId: string, name: string, symbols: string[] = []) {
    return this.prisma.watchlist.create({
      data: { tenantId, userId, name, symbols: symbols.map(s => s.toUpperCase()) },
    });
  }

  async update(id: string, tenantId: string, userId: string, name: string) {
    await this.guardOwner(id, tenantId, userId);
    return this.prisma.watchlist.update({ where: { id }, data: { name } });
  }

  async delete(id: string, tenantId: string, userId: string) {
    await this.guardOwner(id, tenantId, userId);
    return this.prisma.watchlist.delete({ where: { id } });
  }

  async addSymbol(id: string, tenantId: string, userId: string, symbol: string) {
    const wl = await this.guardOwner(id, tenantId, userId);
    const upper = symbol.toUpperCase();
    if (wl.symbols.includes(upper)) return wl;
    return this.prisma.watchlist.update({
      where: { id },
      data: { symbols: [...wl.symbols, upper] },
    });
  }

  async removeSymbol(id: string, tenantId: string, userId: string, symbol: string) {
    const wl = await this.guardOwner(id, tenantId, userId);
    return this.prisma.watchlist.update({
      where: { id },
      data: { symbols: wl.symbols.filter(s => s !== symbol.toUpperCase()) },
    });
  }

  private async guardOwner(id: string, tenantId: string, userId: string) {
    const wl = await this.prisma.watchlist.findUnique({ where: { id } });
    if (!wl || wl.tenantId !== tenantId) throw new NotFoundException('Watchlist not found');
    if (wl.userId !== userId) throw new ForbiddenException('Not your watchlist');
    return wl;
  }
}
