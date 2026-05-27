import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // ── Data Sources ────────────────────────────────────────────────────────────
  const sources = [
    {
      name: 'Yahoo Finance (EGX)',
      sourceType: 'market_prices',
      accessMethod: 'api',
      baseUrl: 'https://finance.yahoo.com',
      apiBaseUrl: 'https://query1.finance.yahoo.com',
      authType: 'none',
      enabled: true,
      priority: 2,
      trustScore: 0.75,
      refreshIntervalSeconds: 900,
      termsNote: 'Yahoo Finance public API — personal/non-commercial use. No guarantee of accuracy.',
    },
    {
      name: 'EGX Official Website',
      sourceType: 'securities_list',
      accessMethod: 'scrape',
      baseUrl: 'https://www.egx.com.eg',
      authType: 'none',
      enabled: true,
      priority: 1,
      trustScore: 1.0,
      refreshIntervalSeconds: 86400,
      termsNote: 'EGX official public website — securities master list. Respect crawl rate.',
    },
    {
      name: 'Twelve Data (EGX)',
      sourceType: 'market_prices',
      accessMethod: 'api',
      baseUrl: 'https://twelvedata.com',
      apiBaseUrl: 'https://api.twelvedata.com',
      authType: 'api_key',
      enabled: false,
      priority: 1,
      trustScore: 0.9,
      refreshIntervalSeconds: 60,
      rateLimitPerMinute: 8,
      termsNote: 'Twelve Data API — requires paid subscription for EGX real-time data.',
    },
    {
      name: 'EODHD (EGX)',
      sourceType: 'historical_prices',
      accessMethod: 'api',
      baseUrl: 'https://eodhd.com',
      apiBaseUrl: 'https://eodhd.com/api',
      authType: 'api_key',
      enabled: false,
      priority: 3,
      trustScore: 0.85,
      refreshIntervalSeconds: 3600,
      termsNote: 'EODHD historical data API — requires paid subscription.',
    },
  ];

  for (const source of sources) {
    await prisma.dataSource.upsert({
      where: { name: source.name },
      update: source,
      create: source,
    });
  }
  console.log('✓ Data sources seeded');

  // ── Sectors ─────────────────────────────────────────────────────────────────
  const sectors = [
    { code: 'BANK', nameEn: 'Banks', nameAr: 'البنوك', marketId: 'EGX' },
    { code: 'TELE', nameEn: 'Telecommunications', nameAr: 'الاتصالات', marketId: 'EGX' },
    { code: 'REAL', nameEn: 'Real Estate', nameAr: 'العقارات', marketId: 'EGX' },
    { code: 'FOOD', nameEn: 'Food & Beverages', nameAr: 'الأغذية والمشروبات', marketId: 'EGX' },
    { code: 'CHEM', nameEn: 'Chemicals', nameAr: 'الكيماويات', marketId: 'EGX' },
    { code: 'CONS', nameEn: 'Construction', nameAr: 'البناء والتشييد', marketId: 'EGX' },
    { code: 'ENGR', nameEn: 'Engineering', nameAr: 'الهندسة', marketId: 'EGX' },
    { code: 'HLTH', nameEn: 'Healthcare', nameAr: 'الرعاية الصحية', marketId: 'EGX' },
    { code: 'INSR', nameEn: 'Insurance', nameAr: 'التأمين', marketId: 'EGX' },
    { code: 'INFO', nameEn: 'Information Technology', nameAr: 'تكنولوجيا المعلومات', marketId: 'EGX' },
    { code: 'TRNS', nameEn: 'Transportation', nameAr: 'النقل', marketId: 'EGX' },
    { code: 'UTIL', nameEn: 'Utilities', nameAr: 'المرافق', marketId: 'EGX' },
    { code: 'TEXT', nameEn: 'Textiles', nameAr: 'المنسوجات', marketId: 'EGX' },
    { code: 'TOUR', nameEn: 'Tourism', nameAr: 'السياحة', marketId: 'EGX' },
    { code: 'MDIA', nameEn: 'Media', nameAr: 'الإعلام', marketId: 'EGX' },
  ];

  for (const sector of sectors) {
    await prisma.sector.upsert({
      where: { code: sector.code },
      update: sector,
      create: sector,
    });
  }
  console.log('✓ Sectors seeded');

  // ── Data Freshness Categories ────────────────────────────────────────────────
  const freshnessCategories = [
    'market_prices', 'indices', 'disclosures', 'news',
    'social', 'macro', 'technical_indicators', 'ai_scores',
  ];

  for (const category of freshnessCategories) {
    await prisma.dataFreshness.upsert({
      where: { category },
      update: {},
      create: { category, status: 'unknown' },
    });
  }
  console.log('✓ Data freshness categories seeded');

  // ── Demo Tenant + Admin User ─────────────────────────────────────────────────
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'demo' },
    update: {},
    create: {
      name: 'EGX Demo Tenant',
      slug: 'demo',
      status: 'active',
      planId: 'pro',
      billingStatus: 'active',
    },
  });
  console.log('✓ Demo tenant seeded');

  const org = await prisma.organization.upsert({
    where: { id: 'org-demo-01' },
    update: {},
    create: {
      id: 'org-demo-01',
      tenantId: tenant.id,
      name: 'Demo Organization',
      timezone: 'Africa/Cairo',
      defaultLanguage: 'en',
      status: 'active',
    },
  });

  const adminRole = await prisma.role.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Admin' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Admin',
      description: 'Full access',
      isSystemRole: true,
    },
  });

  const memberRole = await prisma.role.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Member' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Member',
      description: 'Standard user — read access to dashboards, watchlists, alerts',
      isSystemRole: true,
    },
  });

  // Admin user
  const adminPassword = await bcrypt.hash('EGX@demo2026!', 12);
  const adminUser = await prisma.user.upsert({
    where: { tenantId_email: { tenantId: tenant.id, email: 'admin@egxdemo.com' } },
    update: {},
    create: {
      tenantId: tenant.id,
      orgId: org.id,
      fullName: 'Demo Admin',
      email: 'admin@egxdemo.com',
      passwordHash: adminPassword,
      status: 'active',
    },
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUser.id, roleId: adminRole.id } },
    update: {},
    create: { userId: adminUser.id, roleId: adminRole.id },
  });

  // Member user
  const memberPassword = await bcrypt.hash('Member@2026!', 12);
  const memberUser = await prisma.user.upsert({
    where: { tenantId_email: { tenantId: tenant.id, email: 'member@egxdemo.com' } },
    update: {},
    create: {
      tenantId: tenant.id,
      orgId: org.id,
      fullName: 'Demo Member',
      email: 'member@egxdemo.com',
      passwordHash: memberPassword,
      status: 'active',
    },
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: memberUser.id, roleId: memberRole.id } },
    update: {},
    create: { userId: memberUser.id, roleId: memberRole.id },
  });

  console.log('✓ Demo admin user seeded: admin@egxdemo.com / EGX@demo2026!');
  console.log('✓ Demo member user seeded: member@egxdemo.com / Member@2026!');

  // ── News Sources ─────────────────────────────────────────────────────────────
  const newsSources = [
    {
      name: 'EGX Official News',
      tenantScope: 'global',
      sourceType: 'official',
      url: 'https://www.egx.com.eg/en/News.aspx',
      feedUrl: null,
      accessMethod: 'html',
      language: 'ar',
      country: 'EG',
      enabled: true,
      trustScore: 1.0,
      refreshIntervalMinutes: 10,
      termsNote: 'EGX official news — public access. Respect crawl rate.',
    },
    {
      name: 'Mubasher Egypt',
      tenantScope: 'global',
      sourceType: 'financial',
      url: 'https://www.mubasher.info/countries/eg/news',
      feedUrl: 'https://www.mubasher.info/countries/eg/news/rss',
      accessMethod: 'rss',
      language: 'ar',
      country: 'EG',
      enabled: true,
      trustScore: 0.8,
      refreshIntervalMinutes: 15,
      termsNote: 'Mubasher financial news — public RSS. Non-commercial use.',
    },
    {
      name: 'Al Borsa News',
      tenantScope: 'global',
      sourceType: 'financial',
      url: 'https://alborsanews.com',
      feedUrl: 'https://alborsanews.com/feed',
      accessMethod: 'rss',
      language: 'ar',
      country: 'EG',
      enabled: true,
      trustScore: 0.75,
      refreshIntervalMinutes: 15,
      termsNote: 'Al Borsa financial news — public RSS.',
    },
    {
      name: 'Amwal Al Ghad',
      tenantScope: 'global',
      sourceType: 'financial',
      url: 'https://www.amwalalghad.com',
      feedUrl: 'https://www.amwalalghad.com/feed',
      accessMethod: 'rss',
      language: 'ar',
      country: 'EG',
      enabled: true,
      trustScore: 0.75,
      refreshIntervalMinutes: 20,
      termsNote: 'Amwal Al Ghad financial news — public RSS.',
    },
    {
      name: 'Daily News Egypt',
      tenantScope: 'global',
      sourceType: 'financial',
      url: 'https://dailynewsegypt.com',
      feedUrl: 'https://dailynewsegypt.com/feed',
      accessMethod: 'rss',
      language: 'en',
      country: 'EG',
      enabled: true,
      trustScore: 0.7,
      refreshIntervalMinutes: 30,
      termsNote: 'Daily News Egypt — public RSS.',
    },
    {
      name: 'EGX Disclosures',
      tenantScope: 'global',
      sourceType: 'official',
      url: 'https://www.egx.com.eg/en/disclosures.aspx',
      feedUrl: null,
      accessMethod: 'html',
      language: 'ar',
      country: 'EG',
      enabled: true,
      trustScore: 1.0,
      refreshIntervalMinutes: 5,
      termsNote: 'EGX official disclosures — authoritative source.',
    },
  ];

  for (const ns of newsSources) {
    await prisma.newsSource.upsert({
      where: { name: ns.name },
      update: ns,
      create: ns,
    });
  }
  console.log('✓ News sources seeded');

  console.log('\nSeed complete.');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
