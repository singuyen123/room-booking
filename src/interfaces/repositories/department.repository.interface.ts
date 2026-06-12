import { IDepartment } from '../models/department.interface';

/** Injection token for the department repository implementation. */
export const DEPARTMENT_REPOSITORY = 'DEPARTMENT_REPOSITORY';

/** Optional filters for listing departments. */
export interface DepartmentFilter {
  isActive?: boolean;
}

/**
 * Persistence contract for departments. The implementation lives in
 * `repositories/department.repository.ts`.
 */
export interface IDepartmentRepository {
  save(data: Partial<IDepartment>): Promise<IDepartment>;
  findById(id: string): Promise<IDepartment | null>;
  findByName(name: string): Promise<IDepartment | null>;
  findMany(filter: DepartmentFilter): Promise<IDepartment[]>;
  remove(entity: IDepartment): Promise<void>;
}
