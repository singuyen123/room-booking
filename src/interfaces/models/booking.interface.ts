import { ILocation } from './location.interface';

/**
 * Lifecycle state of a booking. Only CONFIRMED bookings occupy a time slot;
 * CANCELLED bookings are retained for audit but free their slot for reuse.
 */
export enum BookingStatus {
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

/**
 * Domain contract for a booking, independent of the persistence model.
 */
export interface IBooking {
  id: string;
  roomId: string;
  room?: ILocation;
  title: string;
  organizer: string;
  department: string;
  attendeesCount: number;
  startTime: Date;
  endTime: Date;
  status: BookingStatus;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}
