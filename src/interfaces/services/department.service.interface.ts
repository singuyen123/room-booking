import {
  CreateDepartmentDto,
  FindDepartmentsQueryDto,
  UpdateDepartmentDto,
} from '../../dto/department.dto';
import { IDepartment } from '../models/department.interface';

/** Injection token for the department service implementation. */
export const DEPARTMENT_SERVICE = 'DEPARTMENT_SERVICE';

/**
 * Business-logic contract for departments. The implementation lives in
 * `services/department.service.ts`.
 */
export interface IDepartmentService {
  create(dto: CreateDepartmentDto): Promise<IDepartment>;
  findAll(query: FindDepartmentsQueryDto): Promise<IDepartment[]>;
  findOne(id: string): Promise<IDepartment>;
  update(id: string, dto: UpdateDepartmentDto): Promise<IDepartment>;
  remove(id: string): Promise<{ id: string }>;
}
