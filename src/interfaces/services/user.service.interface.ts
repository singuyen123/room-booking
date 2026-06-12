import { CreateUserDto, FindUsersQueryDto, UpdateUserDto } from '../../dto/user.dto';
import { IUser } from '../models/user.interface';

/** Injection token for the user service implementation. */
export const USER_SERVICE = 'USER_SERVICE';

/**
 * Business-logic contract for users. The implementation lives in
 * `services/user.service.ts`.
 */
export interface IUserService {
  create(dto: CreateUserDto): Promise<IUser>;
  findAll(query: FindUsersQueryDto): Promise<IUser[]>;
  findOne(id: string): Promise<IUser>;
  update(id: string, dto: UpdateUserDto): Promise<IUser>;
  remove(id: string): Promise<{ id: string }>;
}
