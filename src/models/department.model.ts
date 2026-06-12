import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { IDepartment } from '../interfaces/models/department.interface';

/**
 * An organisational unit that can own rooms. A ROOM may reference a department
 * as its owner (nullable); when set, only that department may book the room.
 */
@Entity('departments')
export class Department implements IDepartment {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Engineering' })
  @Column({ length: 120, unique: true })
  name: string;

  @ApiPropertyOptional({ description: 'Free-text description.' })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ApiProperty()
  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @ApiProperty()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ApiProperty()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
