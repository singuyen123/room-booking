import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DepartmentController } from '../controllers/department.controller';
import { DEPARTMENT_REPOSITORY } from '../interfaces/repositories/department.repository.interface';
import { DEPARTMENT_SERVICE } from '../interfaces/services/department.service.interface';
import { Department } from '../models/department.model';
import { DepartmentRepository } from '../repositories/department.repository';
import { DepartmentService } from '../services/department.service';

/**
 * Department feature wiring. Exports DEPARTMENT_REPOSITORY so other features
 * (e.g. locations validating a room's owning department) can reuse it.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Department])],
  controllers: [DepartmentController],
  providers: [
    { provide: DEPARTMENT_REPOSITORY, useClass: DepartmentRepository },
    { provide: DEPARTMENT_SERVICE, useClass: DepartmentService },
  ],
  exports: [DEPARTMENT_REPOSITORY],
})
export class DepartmentRoutesModule {}
