import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '../interfaces/models/user.interface';
import { Vm } from '../utils/i18n-validation';

const PHONE_REGEX = /^[+]?[\d\s\-()]{7,20}$/;

export class CreateUserDto {
  @ApiProperty({ example: 'Jane Doe', maxLength: 150 })
  @IsString(Vm.isString)
  @MaxLength(150, Vm.maxLength)
  name: string;

  @ApiProperty({ example: 'jane.doe@acme.com' })
  @IsEmail({}, Vm.isEmail)
  @MaxLength(180, Vm.maxLength)
  email: string;

  @ApiPropertyOptional({ example: '+84 901 234 567' })
  @IsOptional()
  @Matches(PHONE_REGEX, Vm.matches)
  phone?: string;

  @ApiProperty({ description: 'Plain password; stored hashed.', minLength: 8, writeOnly: true })
  @IsString(Vm.isString)
  @MinLength(8, Vm.minLength)
  @MaxLength(72, Vm.maxLength)
  password: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Department the user belongs to.' })
  @IsOptional()
  @IsUUID(undefined, Vm.isUUID)
  departmentId?: string;

  @ApiPropertyOptional({ enum: UserRole, default: UserRole.MEMBER })
  @IsOptional()
  @IsEnum(UserRole, Vm.isEnum)
  role?: UserRole;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean(Vm.isBoolean)
  isActive?: boolean;
}

export class UpdateUserDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString(Vm.isString)
  @MaxLength(150, Vm.maxLength)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail({}, Vm.isEmail)
  @MaxLength(180, Vm.maxLength)
  email?: string;

  @ApiPropertyOptional({ example: '+84 901 234 567' })
  @IsOptional()
  @Matches(PHONE_REGEX, Vm.matches)
  phone?: string;

  @ApiPropertyOptional({ minLength: 8, writeOnly: true })
  @IsOptional()
  @IsString(Vm.isString)
  @MinLength(8, Vm.minLength)
  @MaxLength(72, Vm.maxLength)
  password?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID(undefined, Vm.isUUID)
  departmentId?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole, Vm.isEnum)
  role?: UserRole;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean(Vm.isBoolean)
  isActive?: boolean;
}

/** Optional filters for the user listing endpoint. */
export class FindUsersQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Filter by department.' })
  @IsOptional()
  @IsUUID(undefined, Vm.isUUID)
  departmentId?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole, Vm.isEnum)
  role?: UserRole;

  @ApiPropertyOptional({ description: 'Filter by active flag.' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean(Vm.isBoolean)
  isActive?: boolean;
}
