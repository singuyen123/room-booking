import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { I18nService } from 'nestjs-i18n';
import { UserRole } from '../interfaces/models/user.interface';
import { resolveRequestLang } from '../utils/request-lang';
import { IS_PUBLIC_KEY } from './auth.decorators';

/** The authenticated principal attached to the request by the JWT guard. */
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

/** Claims carried in the signed JWT. */
export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

/**
 * Global authentication guard. Verifies the `Authorization: Bearer <jwt>` token
 * and attaches the principal (id, email, role) to the request. Routes marked
 * with `@Public()` bypass the check.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly i18n: I18nService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const lang = resolveRequestLang(request);
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException(this.i18n.translate('auth.missingToken', { lang }));
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      request.user = { id: payload.sub, email: payload.email, role: payload.role };
      return true;
    } catch {
      throw new UnauthorizedException(this.i18n.translate('auth.invalidToken', { lang }));
    }
  }

  private extractToken(request: Request): string | undefined {
    const header = request.headers.authorization;
    if (!header) {
      return undefined;
    }
    const [scheme, value] = header.split(' ');
    return scheme === 'Bearer' && value ? value : undefined;
  }
}
