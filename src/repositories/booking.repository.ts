import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { I18nService } from 'nestjs-i18n';
import { DataSource, Repository } from 'typeorm';
import {
  BookingCreateData,
  BookingFilter,
  IBookingRepository,
} from '../interfaces/repositories/booking.repository.interface';
import { BookingStatus, IBooking } from '../interfaces/models/booking.interface';
import { Booking } from '../models/booking.model';
import { BusinessRuleException } from '../utils/helpers';

/**
 * TypeORM-backed implementation of {@link IBookingRepository}.
 *
 * `createConfirmed` runs the overlap check and the insert inside a single
 * SERIALIZABLE transaction so two concurrent requests cannot both pass the
 * check and double-book the same room.
 */
@Injectable()
export class BookingRepository implements IBookingRepository {
  constructor(
    @InjectRepository(Booking) private readonly repo: Repository<Booking>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly i18n: I18nService,
  ) {}

  createConfirmed(data: BookingCreateData): Promise<Booking> {
    return this.dataSource.transaction('SERIALIZABLE', async (manager) => {
      const conflict = await manager
        .getRepository(Booking)
        .createQueryBuilder('booking')
        .where('booking.roomId = :roomId', { roomId: data.roomId })
        .andWhere('booking.status = :status', { status: BookingStatus.CONFIRMED })
        .andWhere('booking.startTime < :end', { end: data.endTime })
        .andWhere('booking.endTime > :start', { start: data.startTime })
        .getOne();

      if (conflict) {
        throw new BusinessRuleException(
          this.i18n.translate('booking.slotConflict', {
            args: {
              start: conflict.startTime.toISOString(),
              end: conflict.endTime.toISOString(),
            },
          }),
        );
      }

      const booking = manager.create(Booking, {
        ...data,
        status: BookingStatus.CONFIRMED,
      });
      return manager.save(booking);
    });
  }

  save(entity: IBooking): Promise<Booking> {
    return this.repo.save(entity as Booking);
  }

  findById(id: string): Promise<Booking | null> {
    return this.repo.findOne({ where: { id } });
  }

  findManyPaginated(filter: BookingFilter): Promise<[Booking[], number]> {
    const qb = this.repo.createQueryBuilder('booking');

    if (filter.roomId) qb.andWhere('booking.roomId = :roomId', { roomId: filter.roomId });
    if (filter.status) qb.andWhere('booking.status = :status', { status: filter.status });
    if (filter.from) qb.andWhere('booking.endTime >= :from', { from: filter.from });
    if (filter.to) qb.andWhere('booking.startTime <= :to', { to: filter.to });

    qb.orderBy('booking.startTime', 'ASC')
      .skip((filter.page - 1) * filter.limit)
      .take(filter.limit);

    return qb.getManyAndCount();
  }
}
