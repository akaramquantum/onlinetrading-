import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const tenantId = request.params?.tenantId || request.body?.tenantId;

    if (!user) return false;
    if (!tenantId) return true;

    if (user.tenantId !== tenantId) {
      throw new ForbiddenException('Cross-tenant access is not allowed');
    }

    return true;
  }
}
