import { TenantStatus, SubscriptionPlan } from '../enums';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  primaryDomain?: string;
  status: TenantStatus;
  planId: SubscriptionPlan;
  billingStatus: string;
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  tenantId: string;
  name: string;
  legalName?: string;
  country?: string;
  timezone: string;
  defaultLanguage: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}
