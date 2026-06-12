import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserController } from '../controllers/user.controller';
import { USER_REPOSITORY } from '../interfaces/repositories/user.repository.interface';
import { USER_SERVICE } from '../interfaces/services/user.service.interface';
import { User } from '../models/user.model';
import { UserRepository } from '../repositories/user.repository';
import { UserService } from '../services/user.service';
import { DepartmentRoutesModule } from './department.routes';

/**
 * User feature wiring. Imports {@link DepartmentRoutesModule} to reuse the
 * exported DEPARTMENT_REPOSITORY when validating a user's department.
 */
@Module({
  imports: [TypeOrmModule.forFeature([User]), DepartmentRoutesModule],
  controllers: [UserController],
  providers: [
    { provide: USER_REPOSITORY, useClass: UserRepository },
    { provide: USER_SERVICE, useClass: UserService },
  ],
  exports: [USER_REPOSITORY],
})
export class UserRoutesModule {}
