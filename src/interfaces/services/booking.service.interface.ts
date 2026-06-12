import { CreateBookingDto, FindBookingsQueryDto } from '../../dto/booking.dto';
import { AuthUser } from '../../middlewares/jwt-auth.guard';
import { PaginatedResult } from '../../utils/helpers';
import { IBooking } from '../models/booking.interface';

/** Injection token for the booking service implementation. */
export const BOOKING_SERVICE = 'BOOKING_SERVICE';

/**
 * Business-logic contract for bookings. Controllers depend on this abstraction;
 * the implementation lives in `services/booking.service.ts`.
 */
export interface IBookingService {
  create(dto: CreateBookingDto, actor: AuthUser): Promise<IBooking>;
  findAll(query: FindBookingsQueryDto): Promise<PaginatedResult<IBooking>>;
  findOne(id: string): Promise<IBooking>;
  cancel(id: string): Promise<IBooking>;
}
