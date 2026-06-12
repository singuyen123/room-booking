import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Tree,
  TreeChildren,
  TreeParent,
  UpdateDateColumn,
} from 'typeorm';
import { ILocation, LocationType, WeekDay } from '../interfaces/models/location.interface';
import { Department } from './department.model';

/**
 * Persistence model for a node in the building-location hierarchy.
 *
 * Stored with a TypeORM **closure table** (`locations_closure`) which records
 * every ancestor/descendant pair, making whole-subtree reads efficient at any
 * depth while the base table stays a simple adjacency list (`parentId`).
 *
 * Implements {@link ILocation} so the rest of the app depends on the domain
 * shape rather than this ORM class.
 */
@Entity('locations')
@Tree('closure-table')
export class Location implements ILocation {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Meeting Room 3A' })
  @Column({ length: 150 })
  name: string;

  @ApiProperty({ enum: LocationType })
  @Index()
  @Column({ type: 'enum', enum: LocationType })
  type: LocationType;

  @ApiPropertyOptional({ description: 'Free-text description.' })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ApiPropertyOptional({
    description: 'Seating capacity. Required for ROOM nodes, null otherwise.',
    example: 12,
  })
  @Column({ type: 'int', nullable: true })
  capacity: number | null;

  @ApiPropertyOptional({
    description: 'Daily opening time (HH:mm:ss). ROOM nodes only.',
    example: '08:00:00',
  })
  @Column({ type: 'time', nullable: true })
  openTime: string | null;

  @ApiPropertyOptional({
    description: 'Daily closing time (HH:mm:ss). ROOM nodes only.',
    example: '18:00:00',
  })
  @Column({ type: 'time', nullable: true })
  closeTime: string | null;

  @ApiPropertyOptional({
    description:
      'Weekdays the location is open (multi-select). Null means open every day. ' +
      "A child's open days must be a subset of its parent's.",
    enum: WeekDay,
    isArray: true,
    example: [WeekDay.MON, WeekDay.TUE, WeekDay.WED, WeekDay.THU, WeekDay.FRI],
  })
  @Column({
    type: 'enum',
    enum: WeekDay,
    enumName: 'locations_open_days_enum',
    array: true,
    nullable: true,
  })
  openDays: WeekDay[] | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Owning department id. When set on a ROOM, only that department may book it.',
  })
  @Index()
  @Column({ type: 'uuid', name: 'departmentId', nullable: true })
  departmentId: string | null;

  @ManyToOne(() => Department, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'departmentId' })
  department?: Department | null;

  @ApiProperty()
  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  /** Adjacency-list parent pointer (also drives the closure table). */
  @TreeParent({ onDelete: 'CASCADE' })
  parent: Location | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Column({ type: 'uuid', name: 'parentId', nullable: true })
  parentId: string | null;

  @TreeChildren()
  children: Location[];

  @ApiProperty()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ApiProperty()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
