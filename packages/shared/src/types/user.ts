import { UserStatus } from '../enums';

export interface User {
  id: string;
  tenantId: string;
  orgId?: string;
  fullName: string;
  email: string;
  status: UserStatus;
  lastLoginAt?: string;
  twoFactorEnabled: boolean;
  roles: string[];
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Role {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  isSystemRole: boolean;
  permissions: string[];
}
