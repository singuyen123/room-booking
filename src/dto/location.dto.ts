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

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/;

export class CreateLocationDto {
  @ApiProperty({ example: 'Meeting Room 3A', maxLength: 150 })
  @IsString()
  @MaxLength(150)
  name: string;

  @ApiProperty({ enum: LocationType })
  @IsEnum(LocationType)
  type: LocationType;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Parent node id. Omit for BUILDING (root). Required for FLOOR and ROOM.',
  })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({ description: 'Free-text description.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Seating capacity. Required for ROOM.', example: 12 })
  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @ApiPropertyOptional({
    description: 'Opening time HH:mm or HH:mm:ss. ROOM only.',
    example: '08:00',
  })
  @IsOptional()
  @Matches(TIME_REGEX, { message: 'openTime must be in HH:mm or HH:mm:ss format' })
  openTime?: string;

  @ApiPropertyOptional({
    description: 'Closing time HH:mm or HH:mm:ss. ROOM only.',
    example: '18:00',
  })
  @IsOptional()
  @Matches(TIME_REGEX, { message: 'closeTime must be in HH:mm or HH:mm:ss format' })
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
  @IsEnum(WeekDay, { each: true })
  @ArrayMinSize(1)
  @ArrayUnique()
  openDays?: WeekDay[];

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Owning department id (ROOM only, optional). When set, only that department may book the room.',
  })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/**
 * Mutable location attributes. A node's `type` and tree position (`parentId`)
 * are intentionally immutable to preserve hierarchy invariants.
 */
export class UpdateLocationDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @ApiPropertyOptional({ example: '08:00' })
  @IsOptional()
  @Matches(TIME_REGEX, { message: 'openTime must be in HH:mm or HH:mm:ss format' })
  openTime?: string;

  @ApiPropertyOptional({ example: '18:00' })
  @IsOptional()
  @Matches(TIME_REGEX, { message: 'closeTime must be in HH:mm or HH:mm:ss format' })
  closeTime?: string;

  @ApiPropertyOptional({
    enum: WeekDay,
    isArray: true,
    example: [WeekDay.MON, WeekDay.TUE, WeekDay.WED, WeekDay.THU, WeekDay.FRI],
  })
  @IsOptional()
  @IsEnum(WeekDay, { each: true })
  @ArrayMinSize(1)
  @ArrayUnique()
  openDays?: WeekDay[];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Owning department id (ROOM only). Null clears ownership.',
  })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/** Optional filters for the flat location listing endpoint. */
export class FindLocationsQueryDto {
  @ApiPropertyOptional({ enum: LocationType })
  @IsOptional()
  @IsEnum(LocationType)
  type?: LocationType;

  @ApiPropertyOptional({ format: 'uuid', description: 'Filter by owning department id.' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ description: 'Filter by active flag.' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isActive?: boolean;
}
