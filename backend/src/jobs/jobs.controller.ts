import { Controller, Get, Param, Post, UseGuards, Query, Sse, MessageEvent } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { JobsService } from './jobs.service';
import { Observable, interval, from } from 'rxjs';
import { switchMap, map } from 'rxjs/operators';

@ApiTags('Operations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'operations', version: '1' })
export class JobsController {
  constructor(private jobs: JobsService) {}

  @Get('jobs/overview')
  @ApiOperation({ summary: 'Get background jobs overview' })
  getOverview() {
    return this.jobs.getOverview();
  }

  @Get('jobs')
  @ApiOperation({ summary: 'Get jobs by status' })
  @ApiQuery({ name: 'status', required: false })
  getByStatus(@Query('status') status: string) {
    return this.jobs.getByStatus(status || 'running');
  }

  @Post('jobs/:id/retry')
  @ApiOperation({ summary: 'Retry a failed job' })
  retryJob(@Param('id') id: string) {
    return this.jobs.retryJob(id);
  }

  @Get('sources/health')
  @ApiOperation({ summary: 'Get source health status' })
  getSourceHealth() {
    return this.jobs.getSourceHealth();
  }

  @Get('jobs/types')
  @ApiOperation({ summary: 'Get aggregated job type stats (30d)' })
  getJobTypeStats() {
    return this.jobs.getJobTypeStats();
  }

  @Get('jobs/sparklines')
  @ApiOperation({ summary: 'Get last 7 days success/fail sparklines' })
  @ApiQuery({ name: 'jobType', required: false })
  getSparklines(@Query('jobType') jobType?: string) {
    return this.jobs.getJobSparklines(jobType);
  }

  @Get('jobs/paginated')
  @ApiOperation({ summary: 'Get paginated jobs list' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'jobType', required: false })
  getJobsPaginated(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('jobType') jobType?: string,
  ) {
    return this.jobs.getJobsPaginated(
      page ? parseInt(page) : 1,
      limit ? parseInt(limit) : 50,
      status,
      jobType,
    );
  }

  @Get('freshness')
  @ApiOperation({ summary: 'Get all data freshness categories' })
  getDataFreshness() {
    return this.jobs.getDataFreshness();
  }

  @Get('agents')
  @ApiOperation({ summary: 'Get agent ops stats (last 7 days)' })
  getAgentOpsStats() {
    return this.jobs.getAgentOpsStats();
  }

  @Get('audit')
  @ApiOperation({ summary: 'Get recent admin action audit log' })
  @ApiQuery({ name: 'limit', required: false })
  getAdminAudit(@Query('limit') limit?: string) {
    return this.jobs.getAdminAudit(limit ? parseInt(limit) : 50);
  }

  @Get('sources/:name/history')
  @ApiOperation({ summary: 'Get source health check history' })
  getSourceHistory(@Param('name') name: string) {
    return this.jobs.getSourceHealthHistory(name);
  }

  @Sse('stream')
  @SkipThrottle()
  opsStream(): Observable<MessageEvent> {
    return interval(8000).pipe(
      switchMap(() => from(this.jobs.getOverview())),
      map((data) => ({ data: JSON.stringify(data) }) as MessageEvent),
    );
  }
}
