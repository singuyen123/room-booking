import { BookingStatus, IBooking } from '../models/booking.interface';

/** Injection token for the booking repository implementation. */
export const BOOKING_REPOSITORY = 'BOOKING_REPOSITORY';

/** Data required to create a CONFIRMED booking. */
export interface BookingCreateData {
  roomId: string;
  title: string;
  organizer: string;
  department: string;
  attendeesCount: number;
  startTime: Date;
  endTime: Date;
  notes: string | null;
}

/** Filters + pagination for listing bookings. */
export interface BookingFilter {
  roomId?: string;
  department?: string;
  status?: BookingStatus;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

/**
 * Persistence contract for bookings. The implementation in
 * `repositories/booking.repository.ts` performs the overlap-guarded insert
 * inside a SERIALIZABLE transaction so concurrent requests cannot double-book.
 */
export interface IBookingRepository {
  /**
   * Atomically verify there is no conflicting CONFIRMED booking and insert a
   * new one. Throws on conflict.
   */
  createConfirmed(data: BookingCreateData): Promise<IBooking>;

  /** Persist changes to an existing booking (e.g. cancellation). */
  save(entity: IBooking): Promise<IBooking>;

  /** Find a single booking by id, or `null`. */
  findById(id: string): Promise<IBooking | null>;

  /** Paginated, filtered listing; returns `[rows, total]`. */
  findManyPaginated(filter: BookingFilter): Promise<[IBooking[], number]>;
}
