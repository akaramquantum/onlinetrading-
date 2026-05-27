import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findByEmail(email: string) {
    return this.prisma.user.findFirst({ where: { email } });
  }

  async findByTenant(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId },
      select: {
        id: true, fullName: true, email: true,
        status: true, lastLoginAt: true, createdAt: true,
        userRoles: { include: { role: true } },
      },
    });
  }

  async create(data: {
    tenantId: string;
    orgId?: string;
    fullName: string;
    email: string;
    password: string;
  }) {
    const existing = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: data.tenantId, email: data.email } },
    });
    if (existing) throw new ConflictException('User with this email already exists in tenant');

    const passwordHash = await bcrypt.hash(data.password, 12);

    return this.prisma.user.create({
      data: {
        tenantId: data.tenantId,
        orgId: data.orgId,
        fullName: data.fullName,
        email: data.email,
        passwordHash,
        status: 'active',
      },
    });
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: {
            role: { include: { rolePermissions: { include: { permission: true } } } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
