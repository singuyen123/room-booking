import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { I18nService } from 'nestjs-i18n';
import { UserRole } from '../interfaces/models/user.interface';
import { resolveRequestLang } from '../utils/request-lang';
import { ROLES_KEY } from './auth.decorators';

/**
 * Global authorization guard. Runs after {@link JwtAuthGuard} and enforces the
 * roles declared via `@Roles(...)`. A route with no `@Roles` allows any
 * authenticated user.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly i18n: I18nService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const { user } = request;
    if (!user || !required.includes(user.role)) {
      throw new ForbiddenException(
        this.i18n.translate('auth.forbiddenRole', {
          lang: resolveRequestLang(request),
          args: { roles: required.join(', ') },
        }),
      );
    }
    return true;
  }
}
