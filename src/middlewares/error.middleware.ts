import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

/**
 * The canonical error shape returned by every endpoint.
 */
export interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

/**
 * Global error handler (implemented as a NestJS exception filter — the Nest
 * equivalent of Express error-handling middleware).
 *
 * Converts every unhandled exception into a consistent JSON envelope so the API
 * never leaks stack traces or framework internals, and maps known Postgres
 * error codes to meaningful HTTP statuses.
 */
@Catch()
export class ErrorMiddleware implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, error, message } = this.normalise(exception);

    const body: ErrorResponseBody = {
      statusCode: status,
      error,
      message,
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    };

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.originalUrl} -> ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(
        `${request.method} ${request.originalUrl} -> ${status}: ${JSON.stringify(message)}`,
      );
    }

    response.status(status).json(body);
  }

  private normalise(exception: unknown): {
    status: number;
    error: string;
    message: string | string[];
  } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        return { status, error: exception.name, message: res };
      }
      const obj = res as Record<string, unknown>;
      return {
        status,
        error: (obj.error as string) ?? exception.name,
        message: (obj.message as string | string[]) ?? exception.message,
      };
    }

    if (exception instanceof QueryFailedError) {
      const driverCode = (exception as unknown as { code?: string }).code;
      // Known, client-caused constraint violations are reported as 4xx.
      if (driverCode === '23505') {
        return {
          status: HttpStatus.CONFLICT,
          error: 'Conflict',
          message: 'A record with the same unique value already exists.',
        };
      }
      if (driverCode === '23503') {
        return {
          status: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: 'The operation violates a foreign-key constraint.',
        };
      }
      // Any other database failure is unexpected (infrastructure / programming
      // error): treat it as a 500 so it is logged at `error` level with a stack
      // and routed to error-*.log. The client only sees a generic message.
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        error: 'Internal Server Error',
        message: 'An unexpected database error occurred.',
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'An unexpected error occurred.',
    };
  }
}
