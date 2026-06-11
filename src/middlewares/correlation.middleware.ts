import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { runWithRequestContext } from '../utils/request-context';

/** Header used to accept/propagate a correlation id across services. */
export const CORRELATION_ID_HEADER = 'x-correlation-id';

/**
 * Establishes the per-request logging context. Reuses an incoming
 * `x-correlation-id` header when present (so a trace can span multiple
 * services) or generates a new UUID, echoes it back on the response, and runs
 * the remainder of the request inside that context so all downstream logs share
 * the id. Must be registered before any other middleware.
 */
@Injectable()
export class CorrelationMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.headers[CORRELATION_ID_HEADER];
    const correlationId = (Array.isArray(incoming) ? incoming[0] : incoming) || randomUUID();

    res.setHeader(CORRELATION_ID_HEADER, correlationId);
    runWithRequestContext({ correlationId }, () => next());
  }
}
