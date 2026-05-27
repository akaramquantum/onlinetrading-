import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { Request, Response } from 'express';
import { MetricsService } from './metrics.service';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const route = (req.route?.path as string | undefined) ?? req.path ?? 'unknown';
    if (route === '/metrics' || route === '/api/v1/health/live') {
      return next.handle();
    }
    const stop = this.metrics.httpRequestDurationSeconds.startTimer({
      method: req.method,
      route,
    });
    return next.handle().pipe(
      tap({
        next: () => {
          const status = String(res.statusCode ?? 200);
          this.metrics.httpRequestsTotal.inc({ method: req.method, route, status });
          stop({ status });
        },
        error: () => {
          const status = String(res.statusCode ?? 500);
          this.metrics.httpRequestsTotal.inc({ method: req.method, route, status });
          stop({ status });
        },
      }),
    );
  }
}
