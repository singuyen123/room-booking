import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { Request, Response } from 'express';
import { I18nContext, I18nValidationException } from 'nestjs-i18n';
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
 * never leaks stack traces or framework internals, maps known Postgres error
 * codes to meaningful HTTP statuses, and translates its own generated messages
 * (validation, database and generic errors) into the request's language via
 * {@link I18nContext}. Messages thrown by services are already translated.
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
    // Validation errors carry i18n-encoded constraint messages that must be
    // translated into the request language here.
    if (exception instanceof I18nValidationException) {
      return {
        status: HttpStatus.BAD_REQUEST,
        error: 'Bad Request',
        message: this.translateValidationErrors(exception.errors),
      };
    }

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
          message: this.t(
            'common.uniqueViolation',
            'A record with the same unique value already exists.',
          ),
        };
      }
      if (driverCode === '23503') {
        return {
          status: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: this.t('common.fkViolation', 'The operation violates a foreign-key constraint.'),
        };
      }
      // Any other database failure is unexpected (infrastructure / programming
      // error): treat it as a 500 so it is logged at `error` level with a stack
      // and routed to error-*.log. The client only sees a generic message.
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        error: 'Internal Server Error',
        message: this.t('common.unexpectedDbError', 'An unexpected database error occurred.'),
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: this.t('common.unexpectedError', 'An unexpected error occurred.'),
    };
  }

  /** Translate a key via the request's i18n context, falling back to English. */
  private t(key: string, fallback: string, args?: Record<string, unknown>): string {
    const i18n = I18nContext.current();
    if (!i18n) {
      return fallback;
    }
    const translated = i18n.translate(key, { args });
    return typeof translated === 'string' ? translated : fallback;
  }

  /**
   * Flatten and translate class-validator errors. Each raw constraint message
   * is encoded as `validation.KEY|{json-args}` by `i18nValidationMessage`.
   */
  private translateValidationErrors(errors: ValidationError[]): string[] {
    const out: string[] = [];
    const walk = (errs: ValidationError[]): void => {
      for (const err of errs) {
        for (const raw of Object.values(err.constraints ?? {})) {
          out.push(this.translateConstraint(raw, err));
        }
        if (err.children?.length) {
          walk(err.children);
        }
      }
    };
    walk(errors);
    return out;
  }

  private translateConstraint(raw: string, err: ValidationError): string {
    const sep = raw.indexOf('|');
    const key = sep === -1 ? raw : raw.slice(0, sep);
    let parsed: Record<string, unknown> = {};
    if (sep !== -1) {
      try {
        parsed = JSON.parse(raw.slice(sep + 1)) as Record<string, unknown>;
      } catch {
        parsed = {};
      }
    }
    const rawConstraints = parsed.constraints;
    const constraints = Array.isArray(rawConstraints)
      ? rawConstraints.reduce<Record<string, unknown>>((acc, cur, index) => {
          acc[index.toString()] = cur;
          return acc;
        }, {})
      : err.constraints;

    const args = { property: err.property, value: err.value, ...parsed, constraints };
    const i18n = I18nContext.current();
    if (!i18n) {
      return key;
    }
    const translated = i18n.translate(key, { args });
    return typeof translated === 'string' ? translated : key;
  }
}
