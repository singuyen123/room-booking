import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingController } from '../controllers/booking.controller';
import { BOOKING_REPOSITORY } from '../interfaces/repositories/booking.repository.interface';
import { BOOKING_SERVICE } from '../interfaces/services/booking.service.interface';
import { Booking } from '../models/booking.model';
import { BookingRepository } from '../repositories/booking.repository';
import { BookingService } from '../services/booking.service';
import { LocationRoutesModule } from './location.routes';

/**
 * Booking feature wiring. Imports {@link LocationRoutesModule} to reuse the
 * exported LOCATION_REPOSITORY (the booking service needs to read the room).
 */
@Module({
  imports: [TypeOrmModule.forFeature([Booking]), LocationRoutesModule],
  controllers: [BookingController],
  providers: [
    { provide: BOOKING_REPOSITORY, useClass: BookingRepository },
    { provide: BOOKING_SERVICE, useClass: BookingService },
  ],
})
export class BookingRoutesModule {}
