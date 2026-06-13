import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BookingStatus, IBooking } from '../interfaces/models/booking.interface';
import { Location } from './location.model';

/**
 * Persistence model for a room reservation. Implements {@link IBooking}.
 *
 * The composite index on (`roomId`, `startTime`, `endTime`) accelerates the
 * overlap-detection query that guards against double-booking.
 */
@Entity('bookings')
@Index(['roomId', 'startTime', 'endTime'])
export class Booking implements IBooking {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Location, { onDelete: 'CASCADE', eager: true })
  @JoinColumn({ name: 'roomId' })
  room: Location;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  roomId: string;

  @ApiProperty({ example: 'Sprint Planning' })
  @Column({ length: 200 })
  title: string;

  @ApiProperty({ description: 'Person who made the booking.', example: 'jane.doe@acme.com' })
  @Column({ length: 150 })
  organizer: string;

  @ApiProperty({ example: 8 })
  @Column({ type: 'int' })
  attendeesCount: number;

  @ApiProperty({
    type: [String],
    description: 'Invited attendee email addresses (notified on creation).',
    example: ['alice@acme.com', 'bob@acme.com'],
  })
  @Column({ type: 'varchar', length: 320, array: true, default: '{}' })
  invitees: string[];

  @ApiProperty({ type: String, format: 'date-time' })
  @Column({ type: 'timestamptz' })
  startTime: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  @Column({ type: 'timestamptz' })
  endTime: Date;

  @ApiProperty({ enum: BookingStatus })
  @Index()
  @Column({ type: 'enum', enum: BookingStatus, default: BookingStatus.CONFIRMED })
  status: BookingStatus;

  @ApiPropertyOptional()
  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @ApiProperty()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ApiProperty()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
