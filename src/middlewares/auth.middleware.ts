import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

/** Shape attached to the request once (optionally) authenticated. */
export interface AuthenticatedUser {
  id: string;
  department?: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

/**
 * Authentication middleware (placeholder / extension point).
 *
 * This project does not yet require authentication, so the middleware is a
 * pass-through: if a bearer token is present it attaches a stub user to the
 * request for downstream use; otherwise the request proceeds anonymously.
 * Replace the token handling with real JWT verification to enable AuthN/AuthZ.
 */
@Injectable()
export class AuthMiddleware implements NestMiddleware {
  private readonly logger = new Logger('AuthMiddleware');

  use(req: Request, _res: Response, next: NextFunction): void {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) {
      // TODO: verify the JWT and populate the real user.
      req.user = { id: 'stub-user' };
      this.logger.debug('Attached stub user from bearer token.');
    }
    next();
  }
}
