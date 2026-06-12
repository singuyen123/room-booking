import { IUser, UserRole } from '../models/user.interface';

/** Injection token for the user repository implementation. */
export const USER_REPOSITORY = 'USER_REPOSITORY';

/** Persisted user fields, including the already-hashed password. */
export interface UserWriteData {
  name: string;
  email: string;
  phone: string | null;
  password: string;
  departmentId: string | null;
  role: UserRole;
  isActive: boolean;
}

/** Optional filters for listing users. */
export interface UserFilter {
  departmentId?: string;
  role?: UserRole;
  isActive?: boolean;
}

/**
 * Persistence contract for users. Reads never return the password hash (the
 * column is `select: false`); writes accept the already-hashed password.
 */
export interface IUserRepository {
  create(data: UserWriteData): Promise<IUser>;
  update(id: string, patch: Partial<UserWriteData>): Promise<IUser>;
  findById(id: string): Promise<IUser | null>;
  findByEmail(email: string): Promise<IUser | null>;
  /** Loads a user including the password hash (for credential verification). */
  findByEmailWithPassword(email: string): Promise<(IUser & { password: string }) | null>;
  findMany(filter: UserFilter): Promise<IUser[]>;
  remove(id: string): Promise<void>;
}
