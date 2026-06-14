import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsDate,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BookingStatus } from '../interfaces/models/booking.interface';
import { Vm } from '../utils/i18n-validation';

export class CreateBookingDto {
  @ApiProperty({ format: 'uuid', description: 'Id of the ROOM being booked.' })
  @IsUUID(undefined, Vm.isUUID)
  roomId: string;

  @ApiProperty({ example: 'Sprint Planning', maxLength: 200 })
  @IsString(Vm.isString)
  @MaxLength(200, Vm.maxLength)
  title: string;

  @ApiProperty({ example: 'jane.doe@acme.com', maxLength: 150 })
  @IsString(Vm.isString)
  @MaxLength(150, Vm.maxLength)
  organizer: string;

  @ApiProperty({ example: 8, minimum: 1 })
  @IsInt(Vm.isInt)
  @Min(1, Vm.min)
  attendeesCount: number;

  @ApiPropertyOptional({
    type: [String],
    description: 'Email addresses to invite. Each receives a notification.',
    example: ['alice@acme.com', 'bob@acme.com'],
  })
  @IsOptional()
  @ArrayMaxSize(100, Vm.arrayMaxSize)
  @IsEmail({}, Vm.isEmailEach)
  invitees?: string[];

  @ApiProperty({ type: String, format: 'date-time', example: '2026-06-15T09:00:00.000Z' })
  @Type(() => Date)
  @IsDate(Vm.isDate)
  startTime: Date;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-06-15T10:00:00.000Z' })
  @Type(() => Date)
  @IsDate(Vm.isDate)
  endTime: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString(Vm.isString)
  @MaxLength(2000, Vm.maxLength)
  notes?: string;
}

/** Filters + pagination for listing bookings. */
export class FindBookingsQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Filter by room.' })
  @IsOptional()
  @IsUUID(undefined, Vm.isUUID)
  roomId?: string;

  @ApiPropertyOptional({ enum: BookingStatus })
  @IsOptional()
  @IsEnum(BookingStatus, Vm.isEnum)
  status?: BookingStatus;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Bookings ending at/after this instant.',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate(Vm.isDate)
  from?: Date;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Bookings starting at/before this instant.',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate(Vm.isDate)
  to?: Date;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt(Vm.isInt)
  @Min(1, Vm.min)
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt(Vm.isInt)
  @Min(1, Vm.min)
  @Max(100, Vm.max)
  limit = 20;
}
