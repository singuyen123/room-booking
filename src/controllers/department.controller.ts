import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  CreateDepartmentDto,
  FindDepartmentsQueryDto,
  UpdateDepartmentDto,
} from '../dto/department.dto';
import { IDepartment } from '../interfaces/models/department.interface';
import { UserRole } from '../interfaces/models/user.interface';
import {
  DEPARTMENT_SERVICE,
  IDepartmentService,
} from '../interfaces/services/department.service.interface';
import { Department } from '../models/department.model';
import { Roles } from '../middlewares/auth.decorators';

@ApiTags('departments')
@ApiBearerAuth()
@Roles(UserRole.ADMIN, UserRole.MANAGER)
@Controller({ path: 'departments', version: '1' })
export class DepartmentController {
  constructor(@Inject(DEPARTMENT_SERVICE) private readonly departmentService: IDepartmentService) {}

  @Post()
  @ApiOperation({ summary: 'Create a department' })
  @ApiCreatedResponse({ type: Department })
  @ApiConflictResponse({ description: 'A department with the same name already exists.' })
  create(@Body() dto: CreateDepartmentDto): Promise<IDepartment> {
    return this.departmentService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List departments' })
  @ApiOkResponse({ type: [Department] })
  findAll(@Query() query: FindDepartmentsQueryDto): Promise<IDepartment[]> {
    return this.departmentService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: Department })
  @ApiNotFoundResponse({ description: 'Department not found.' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IDepartment> {
    return this.departmentService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: Department })
  @ApiNotFoundResponse({ description: 'Department not found.' })
  @ApiConflictResponse({ description: 'A department with the same name already exists.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDepartmentDto,
  ): Promise<IDepartment> {
    return this.departmentService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete a department',
    description: 'Rooms owned by this department have their ownership cleared.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Deleted.' })
  @ApiNotFoundResponse({ description: 'Department not found.' })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<{ id: string }> {
    return this.departmentService.remove(id);
  }
}
