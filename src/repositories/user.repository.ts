import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { IUser } from '../interfaces/models/user.interface';
import {
  IUserRepository,
  UserFilter,
  UserWriteData,
} from '../interfaces/repositories/user.repository.interface';
import { User } from '../models/user.model';

/**
 * TypeORM-backed implementation of {@link IUserRepository}.
 *
 * The password column is `select: false`, so reads never return it. On create
 * we additionally strip the hash from the in-memory entity before returning.
 */
@Injectable()
export class UserRepository implements IUserRepository {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  async create(data: UserWriteData): Promise<IUser> {
    const saved = await this.repo.save(this.repo.create(data));
    delete (saved as { password?: string }).password;
    return saved;
  }

  async update(id: string, patch: Partial<UserWriteData>): Promise<IUser> {
    await this.repo.update(id, patch);
    return (await this.findById(id)) as IUser;
  }

  findById(id: string): Promise<User | null> {
    return this.repo.findOne({ where: { id }, relations: { department: true } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.repo.findOne({ where: { email } });
  }

  findByEmailWithPassword(email: string): Promise<User | null> {
    // The password column is select:false, so request it explicitly.
    return this.repo
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .getOne();
  }

  findMany(filter: UserFilter): Promise<User[]> {
    const where: FindOptionsWhere<User> = {};
    if (filter.departmentId) where.departmentId = filter.departmentId;
    if (filter.role) where.role = filter.role;
    if (filter.isActive !== undefined) where.isActive = filter.isActive;
    return this.repo.find({ where, relations: { department: true }, order: { name: 'ASC' } });
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
