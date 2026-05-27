import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { TenantsModule } from './tenants/tenants.module';
import { UsersModule } from './users/users.module';
import { JobsModule } from './jobs/jobs.module';
import { PrismaModule } from './prisma/prisma.module';
import { MarketModule } from './market/market.module';
import { NewsModule } from './news/news.module';
import { DisclosuresModule } from './disclosures/disclosures.module';
import { TimelineModule } from './timeline/timeline.module';
import { IndicatorsModule } from './indicators/indicators.module';
import { AnalysisModule } from './analysis/analysis.module';
import { WatchlistsModule } from './watchlists/watchlists.module';
import { AlertsModule } from './alerts/alerts.module';
import { SocialModule } from './social/social.module';
import { BacktestingModule } from './backtesting/backtesting.module';
import { MetricsModule } from './metrics/metrics.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Prefer the backend-local .env, fall back to repo-root .env
      envFilePath: ['.env', '../.env'],
    }),
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 10 },      // 10 req/sec
      { name: 'medium', ttl: 60000, limit: 100 },   // 100 req/min
      { name: 'long', ttl: 3600000, limit: 1000 },  // 1000 req/hour
    ]),
    ScheduleModule.forRoot(),
    PrismaModule,
    HealthModule,
    AuthModule,
    TenantsModule,
    UsersModule,
    JobsModule,
    MarketModule,
    NewsModule,
    DisclosuresModule,
    TimelineModule,
    IndicatorsModule,
    AnalysisModule,
    WatchlistsModule,
    AlertsModule,
    SocialModule,
    BacktestingModule,
    MetricsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
