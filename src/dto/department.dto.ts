import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { Vm } from '../utils/i18n-validation';

export class CreateDepartmentDto {
  @ApiProperty({ example: 'Engineering', maxLength: 120 })
  @IsString(Vm.isString)
  @MaxLength(120, Vm.maxLength)
  name: string;

  @ApiPropertyOptional({ description: 'Free-text description.' })
  @IsOptional()
  @IsString(Vm.isString)
  @MaxLength(2000, Vm.maxLength)
  description?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean(Vm.isBoolean)
  isActive?: boolean;
}

export class UpdateDepartmentDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString(Vm.isString)
  @MaxLength(120, Vm.maxLength)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString(Vm.isString)
  @MaxLength(2000, Vm.maxLength)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean(Vm.isBoolean)
  isActive?: boolean;
}

/** Optional filters for the department listing endpoint. */
export class FindDepartmentsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by active flag.' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean(Vm.isBoolean)
  isActive?: boolean;
}
