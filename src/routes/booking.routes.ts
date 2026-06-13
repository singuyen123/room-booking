import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingController } from '../controllers/booking.controller';
import { BOOKING_REPOSITORY } from '../interfaces/repositories/booking.repository.interface';
import { BOOKING_SERVICE } from '../interfaces/services/booking.service.interface';
import { MAIL_SERVICE } from '../interfaces/services/mail.service.interface';
import { Booking } from '../models/booking.model';
import { BookingRepository } from '../repositories/booking.repository';
import { BookingService } from '../services/booking.service';
import { LogMailService } from '../services/mail.service';
import { LocationRoutesModule } from './location.routes';
import { UserRoutesModule } from './user.routes';

/**
 * Booking feature wiring. Imports {@link LocationRoutesModule} (to read the room)
 * and {@link UserRoutesModule} (to check the booking user's department) — reusing
 * their exported repositories.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Booking]), LocationRoutesModule, UserRoutesModule],
  controllers: [BookingController],
  providers: [
    { provide: BOOKING_REPOSITORY, useClass: BookingRepository },
    { provide: BOOKING_SERVICE, useClass: BookingService },
    { provide: MAIL_SERVICE, useClass: LogMailService },
  ],
})
export class BookingRoutesModule {}
