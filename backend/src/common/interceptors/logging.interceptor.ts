import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request } from 'express';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest<Request>();
    const start = Date.now();
    const { method, url } = req;
    const userAgent = req.headers['user-agent'] || '';

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - start;
        // Skip noisy health checks
        if (url?.includes('/health/live')) return;
        if (duration > 1000) {
          this.logger.warn(`${method} ${url} ${duration}ms SLOW (UA=${userAgent.slice(0, 40)})`);
        } else {
          this.logger.log(`${method} ${url} ${duration}ms`);
        }
      }),
    );
  }
}
