import { IDepartment } from './department.interface';

/** Coarse-grained authorization role for a user. */
export enum UserRole {
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  MEMBER = 'MEMBER',
}

/**
 * Public domain contract for a user. Deliberately excludes the password hash so
 * it can never be leaked through a response typed as `IUser`.
 */
export interface IUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  departmentId: string | null;
  department?: IDepartment | null;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
