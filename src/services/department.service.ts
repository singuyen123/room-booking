import { ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';
import {
  CreateDepartmentDto,
  FindDepartmentsQueryDto,
  UpdateDepartmentDto,
} from '../dto/department.dto';
import { IDepartment } from '../interfaces/models/department.interface';
import {
  DEPARTMENT_REPOSITORY,
  IDepartmentRepository,
} from '../interfaces/repositories/department.repository.interface';
import { IDepartmentService } from '../interfaces/services/department.service.interface';
import { LogExecutionTime } from '../utils/log-execution-time.decorator';

/** Business logic for departments (CRUD with a unique-name guard). */
@Injectable()
export class DepartmentService implements IDepartmentService {
  private readonly logger = new Logger(DepartmentService.name);

  constructor(
    @Inject(DEPARTMENT_REPOSITORY) private readonly repository: IDepartmentRepository,
    private readonly i18n: I18nService,
  ) {}

  @LogExecutionTime()
  async create(dto: CreateDepartmentDto): Promise<IDepartment> {
    await this.assertNameAvailable(dto.name);
    const saved = await this.repository.save({
      name: dto.name,
      description: dto.description ?? null,
      isActive: dto.isActive ?? true,
    });
    this.logger.log(`Created department "${saved.name}" (${saved.id})`);
    return saved;
  }

  @LogExecutionTime()
  findAll(query: FindDepartmentsQueryDto): Promise<IDepartment[]> {
    return this.repository.findMany(query);
  }

  async findOne(id: string): Promise<IDepartment> {
    return this.getOrThrow(id);
  }

  @LogExecutionTime()
  async update(id: string, dto: UpdateDepartmentDto): Promise<IDepartment> {
    const department = await this.getOrThrow(id);

    if (dto.name !== undefined && dto.name !== department.name) {
      await this.assertNameAvailable(dto.name);
      department.name = dto.name;
    }
    if (dto.description !== undefined) department.description = dto.description;
    if (dto.isActive !== undefined) department.isActive = dto.isActive;

    const saved = await this.repository.save(department);
    this.logger.log(`Updated department ${saved.id}`);
    return saved;
  }

  @LogExecutionTime()
  async remove(id: string): Promise<{ id: string }> {
    const department = await this.getOrThrow(id);
    await this.repository.remove(department);
    // Rooms owned by this department have their ownership cleared (FK ON DELETE SET NULL).
    this.logger.warn(`Deleted department ${id}; owned rooms were unassigned.`);
    return { id };
  }

  private async getOrThrow(id: string): Promise<IDepartment> {
    const department = await this.repository.findById(id);
    if (!department) {
      throw new NotFoundException(this.i18n.translate('department.notFound', { args: { id } }));
    }
    return department;
  }

  private async assertNameAvailable(name: string): Promise<void> {
    const existing = await this.repository.findByName(name);
    if (existing) {
      throw new ConflictException(this.i18n.translate('department.nameExists', { args: { name } }));
    }
  }
}
