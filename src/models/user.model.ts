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
import { IUser, UserRole } from '../interfaces/models/user.interface';
import { Department } from './department.model';

/**
 * An application user. The password is stored **hashed** and the column is
 * `select: false`, so it is never loaded by default queries nor exposed in API
 * responses (the entity also implements {@link IUser}, which omits it).
 */
@Entity('users')
export class User implements IUser {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Jane Doe' })
  @Column({ length: 150 })
  name: string;

  @ApiProperty({ example: 'jane.doe@acme.com' })
  @Index({ unique: true })
  @Column({ length: 180 })
  email: string;

  @ApiPropertyOptional({ example: '+84 901 234 567', nullable: true })
  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  /** Hashed password. Never selected by default, never serialised. */
  @Column({ length: 255, select: false })
  password: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Department the user belongs to.',
  })
  @Index()
  @Column({ type: 'uuid', name: 'departmentId', nullable: true })
  departmentId: string | null;

  @ManyToOne(() => Department, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'departmentId' })
  department?: Department | null;

  @ApiProperty({ enum: UserRole })
  @Column({ type: 'enum', enum: UserRole, default: UserRole.MEMBER })
  role: UserRole;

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
