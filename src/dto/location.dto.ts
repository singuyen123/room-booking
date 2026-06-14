import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { LocationType, WeekDay } from '../interfaces/models/location.interface';
import { Vm } from '../utils/i18n-validation';

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/;

export class CreateLocationDto {
  @ApiProperty({ example: 'Meeting Room 3A', maxLength: 150 })
  @IsString(Vm.isString)
  @MaxLength(150, Vm.maxLength)
  name: string;

  @ApiProperty({ enum: LocationType })
  @IsEnum(LocationType, Vm.isEnum)
  type: LocationType;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Parent node id. Omit for BUILDING (root). Required for FLOOR and ROOM.',
  })
  @IsOptional()
  @IsUUID(undefined, Vm.isUUID)
  parentId?: string;

  @ApiPropertyOptional({ description: 'Free-text description.' })
  @IsOptional()
  @IsString(Vm.isString)
  @MaxLength(2000, Vm.maxLength)
  description?: string;

  @ApiPropertyOptional({ description: 'Seating capacity. Required for ROOM.', example: 12 })
  @IsOptional()
  @IsInt(Vm.isInt)
  @Min(1, Vm.min)
  capacity?: number;

  @ApiPropertyOptional({
    description: 'Opening time HH:mm or HH:mm:ss. ROOM only.',
    example: '08:00',
  })
  @IsOptional()
  @Matches(TIME_REGEX, Vm.timeFormat)
  openTime?: string;

  @ApiPropertyOptional({
    description: 'Closing time HH:mm or HH:mm:ss. ROOM only.',
    example: '18:00',
  })
  @IsOptional()
  @Matches(TIME_REGEX, Vm.timeFormat)
  closeTime?: string;

  @ApiPropertyOptional({
    description:
      'Weekdays the location is open (multi-select). Omit for open every day. ' +
      "Must be a subset of the parent's open days.",
    enum: WeekDay,
    isArray: true,
    example: [WeekDay.MON, WeekDay.TUE, WeekDay.WED, WeekDay.THU, WeekDay.FRI],
  })
  @IsOptional()
  @IsEnum(WeekDay, Vm.isEnumEach)
  @ArrayMinSize(1, Vm.arrayMinSize)
  @ArrayUnique(Vm.arrayUnique)
  openDays?: WeekDay[];

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Owning department id (ROOM only, optional). When set, only that department may book the room.',
  })
  @IsOptional()
  @IsUUID(undefined, Vm.isUUID)
  departmentId?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean(Vm.isBoolean)
  isActive?: boolean;
}

/**
 * Mutable location attributes. A node's `type` and tree position (`parentId`)
 * are intentionally immutable to preserve hierarchy invariants.
 */
export class UpdateLocationDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString(Vm.isString)
  @MaxLength(150, Vm.maxLength)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString(Vm.isString)
  @MaxLength(2000, Vm.maxLength)
  description?: string;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @IsInt(Vm.isInt)
  @Min(1, Vm.min)
  capacity?: number;

  @ApiPropertyOptional({ example: '08:00' })
  @IsOptional()
  @Matches(TIME_REGEX, Vm.timeFormat)
  openTime?: string;

  @ApiPropertyOptional({ example: '18:00' })
  @IsOptional()
  @Matches(TIME_REGEX, Vm.timeFormat)
  closeTime?: string;

  @ApiPropertyOptional({
    enum: WeekDay,
    isArray: true,
    example: [WeekDay.MON, WeekDay.TUE, WeekDay.WED, WeekDay.THU, WeekDay.FRI],
  })
  @IsOptional()
  @IsEnum(WeekDay, Vm.isEnumEach)
  @ArrayMinSize(1, Vm.arrayMinSize)
  @ArrayUnique(Vm.arrayUnique)
  openDays?: WeekDay[];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Owning department id (ROOM only). Null clears ownership.',
  })
  @IsOptional()
  @IsUUID(undefined, Vm.isUUID)
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean(Vm.isBoolean)
  isActive?: boolean;
}

/** Optional filters for the flat location listing endpoint. */
export class FindLocationsQueryDto {
  @ApiPropertyOptional({ enum: LocationType })
  @IsOptional()
  @IsEnum(LocationType, Vm.isEnum)
  type?: LocationType;

  @ApiPropertyOptional({ format: 'uuid', description: 'Filter by owning department id.' })
  @IsOptional()
  @IsUUID(undefined, Vm.isUUID)
  departmentId?: string;

  @ApiPropertyOptional({ description: 'Filter by active flag.' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean(Vm.isBoolean)
  isActive?: boolean;
}
