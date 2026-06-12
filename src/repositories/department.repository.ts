import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { IDepartment } from '../interfaces/models/department.interface';
import {
  DepartmentFilter,
  IDepartmentRepository,
} from '../interfaces/repositories/department.repository.interface';
import { Department } from '../models/department.model';

/** TypeORM-backed implementation of {@link IDepartmentRepository}. */
@Injectable()
export class DepartmentRepository implements IDepartmentRepository {
  constructor(@InjectRepository(Department) private readonly repo: Repository<Department>) {}

  save(data: Partial<IDepartment>): Promise<Department> {
    return this.repo.save(this.repo.create(data as Partial<Department>));
  }

  findById(id: string): Promise<Department | null> {
    return this.repo.findOne({ where: { id } });
  }

  findByName(name: string): Promise<Department | null> {
    return this.repo.findOne({ where: { name } });
  }

  findMany(filter: DepartmentFilter): Promise<Department[]> {
    const where: FindOptionsWhere<Department> = {};
    if (filter.isActive !== undefined) where.isActive = filter.isActive;
    return this.repo.find({ where, order: { name: 'ASC' } });
  }

  async remove(entity: IDepartment): Promise<void> {
    await this.repo.remove(entity as Department);
  }
}
