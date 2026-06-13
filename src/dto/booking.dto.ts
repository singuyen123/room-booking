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

export class CreateBookingDto {
  @ApiProperty({ format: 'uuid', description: 'Id of the ROOM being booked.' })
  @IsUUID()
  roomId: string;

  @ApiProperty({ example: 'Sprint Planning', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  title: string;

  @ApiProperty({ example: 'jane.doe@acme.com', maxLength: 150 })
  @IsString()
  @MaxLength(150)
  organizer: string;

  @ApiProperty({ example: 8, minimum: 1 })
  @IsInt()
  @Min(1)
  attendeesCount: number;

  @ApiPropertyOptional({
    type: [String],
    description: 'Email addresses to invite. Each receives a notification.',
    example: ['alice@acme.com', 'bob@acme.com'],
  })
  @IsOptional()
  @ArrayMaxSize(100)
  @IsEmail({}, { each: true })
  invitees?: string[];

  @ApiProperty({ type: String, format: 'date-time', example: '2026-06-15T09:00:00.000Z' })
  @Type(() => Date)
  @IsDate()
  startTime: Date;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-06-15T10:00:00.000Z' })
  @Type(() => Date)
  @IsDate()
  endTime: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/** Filters + pagination for listing bookings. */
export class FindBookingsQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Filter by room.' })
  @IsOptional()
  @IsUUID()
  roomId?: string;

  @ApiPropertyOptional({ enum: BookingStatus })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Bookings ending at/after this instant.',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Bookings starting at/before this instant.',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
