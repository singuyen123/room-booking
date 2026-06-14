import { ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';
import * as bcrypt from 'bcryptjs';
import { CreateUserDto, FindUsersQueryDto, UpdateUserDto } from '../dto/user.dto';
import { IUser, UserRole } from '../interfaces/models/user.interface';
import {
  DEPARTMENT_REPOSITORY,
  IDepartmentRepository,
} from '../interfaces/repositories/department.repository.interface';
import {
  IUserRepository,
  USER_REPOSITORY,
  UserWriteData,
} from '../interfaces/repositories/user.repository.interface';
import { IUserService } from '../interfaces/services/user.service.interface';
import { LogExecutionTime } from '../utils/log-execution-time.decorator';

const BCRYPT_SALT_ROUNDS = 10;

/**
 * Business logic for users. Hashes passwords with bcrypt, guarantees unique
 * emails, validates the optional department reference, and never returns the
 * password hash.
 */
@Injectable()
export class UserService implements IUserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @Inject(USER_REPOSITORY) private readonly repository: IUserRepository,
    @Inject(DEPARTMENT_REPOSITORY) private readonly departmentRepository: IDepartmentRepository,
    private readonly i18n: I18nService,
  ) {}

  @LogExecutionTime()
  async create(dto: CreateUserDto): Promise<IUser> {
    await this.assertEmailAvailable(dto.email);
    await this.assertDepartmentExists(dto.departmentId);

    const data: UserWriteData = {
      name: dto.name,
      email: dto.email,
      phone: dto.phone ?? null,
      password: await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS),
      departmentId: dto.departmentId ?? null,
      role: dto.role ?? UserRole.MEMBER,
      isActive: dto.isActive ?? true,
    };

    const created = await this.repository.create(data);
    this.logger.log(`Created user "${created.email}" (${created.id})`);
    return created;
  }

  @LogExecutionTime()
  findAll(query: FindUsersQueryDto): Promise<IUser[]> {
    return this.repository.findMany(query);
  }

  async findOne(id: string): Promise<IUser> {
    return this.getOrThrow(id);
  }

  @LogExecutionTime()
  async update(id: string, dto: UpdateUserDto): Promise<IUser> {
    const user = await this.getOrThrow(id);

    if (dto.email !== undefined && dto.email !== user.email) {
      await this.assertEmailAvailable(dto.email);
    }
    if (dto.departmentId !== undefined) {
      await this.assertDepartmentExists(dto.departmentId);
    }

    const patch: Partial<UserWriteData> = {};
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.email !== undefined) patch.email = dto.email;
    if (dto.phone !== undefined) patch.phone = dto.phone;
    if (dto.departmentId !== undefined) patch.departmentId = dto.departmentId;
    if (dto.role !== undefined) patch.role = dto.role;
    if (dto.isActive !== undefined) patch.isActive = dto.isActive;
    if (dto.password !== undefined) {
      patch.password = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);
    }

    const saved = await this.repository.update(id, patch);
    this.logger.log(`Updated user ${id}`);
    return saved;
  }

  @LogExecutionTime()
  async remove(id: string): Promise<{ id: string }> {
    await this.getOrThrow(id);
    await this.repository.remove(id);
    this.logger.warn(`Deleted user ${id}.`);
    return { id };
  }

  private async getOrThrow(id: string): Promise<IUser> {
    const user = await this.repository.findById(id);
    if (!user) {
      throw new NotFoundException(this.i18n.translate('user.notFound', { args: { id } }));
    }
    return user;
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    const existing = await this.repository.findByEmail(email);
    if (existing) {
      throw new ConflictException(this.i18n.translate('user.emailExists', { args: { email } }));
    }
  }

  private async assertDepartmentExists(departmentId?: string): Promise<void> {
    if (!departmentId) {
      return;
    }
    const department = await this.departmentRepository.findById(departmentId);
    if (!department) {
      throw new NotFoundException(
        this.i18n.translate('department.notFound', { args: { id: departmentId } }),
      );
    }
  }
}
