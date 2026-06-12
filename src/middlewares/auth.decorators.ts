import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../interfaces/models/user.interface';

/** Metadata key marking a route/controller as not requiring authentication. */
export const IS_PUBLIC_KEY = 'isPublic';

/** Marks a handler or controller as public (skips the JWT guard). */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);

/** Metadata key carrying the roles allowed to access a route/controller. */
export const ROLES_KEY = 'roles';

/**
 * Restricts a handler or controller to the given roles. With no `@Roles`,
 * any authenticated user is allowed.
 */
export const Roles = (...roles: UserRole[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
