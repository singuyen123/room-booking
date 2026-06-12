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
import { CreateUserDto, FindUsersQueryDto, UpdateUserDto } from '../dto/user.dto';
import { IUser, UserRole } from '../interfaces/models/user.interface';
import { IUserService, USER_SERVICE } from '../interfaces/services/user.service.interface';
import { User } from '../models/user.model';
import { Roles } from '../middlewares/auth.decorators';

@ApiTags('users')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller({ path: 'users', version: '1' })
export class UserController {
  constructor(@Inject(USER_SERVICE) private readonly userService: IUserService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a user',
    description: 'The password is stored hashed and never returned.',
  })
  @ApiCreatedResponse({ type: User })
  @ApiConflictResponse({ description: 'Email already in use.' })
  @ApiNotFoundResponse({ description: 'Department not found.' })
  create(@Body() dto: CreateUserDto): Promise<IUser> {
    return this.userService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List users' })
  @ApiOkResponse({ type: [User] })
  findAll(@Query() query: FindUsersQueryDto): Promise<IUser[]> {
    return this.userService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single user' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: User })
  @ApiNotFoundResponse({ description: 'User not found.' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IUser> {
    return this.userService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a user' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: User })
  @ApiNotFoundResponse({ description: 'User or department not found.' })
  @ApiConflictResponse({ description: 'Email already in use.' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto): Promise<IUser> {
    return this.userService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a user' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Deleted.' })
  @ApiNotFoundResponse({ description: 'User not found.' })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<{ id: string }> {
    return this.userService.remove(id);
  }
}
