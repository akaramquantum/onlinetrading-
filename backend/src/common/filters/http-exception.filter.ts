import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.getResponse()
        : 'Internal server error';

    // Log at level appropriate to severity
    const logCtx = `${request.method} ${request.url}`;
    if (status >= 500) {
      this.logger.error(
        `${logCtx} — ${status} — ${
          exception instanceof Error ? exception.message : 'unknown'
        }`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else if (status >= 400) {
      this.logger.warn(`${logCtx} — ${status} — ${JSON.stringify(message)}`);
    }

    // Sanitize 500 errors in production
    const responseBody =
      process.env.NODE_ENV === 'production' && status >= 500
        ? {
            statusCode: status,
            timestamp: new Date().toISOString(),
            message: 'Internal server error',
          }
        : {
            statusCode: status,
            timestamp: new Date().toISOString(),
            path: request.url,
            message,
          };

    response.status(status).json(responseBody);
  }
}
