import { ForbiddenException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CreateBookingDto, FindBookingsQueryDto } from '../dto/booking.dto';
import { BookingStatus, IBooking } from '../interfaces/models/booking.interface';
import { ILocation, LocationType } from '../interfaces/models/location.interface';
import { UserRole } from '../interfaces/models/user.interface';
import {
  BOOKING_REPOSITORY,
  IBookingRepository,
} from '../interfaces/repositories/booking.repository.interface';
import {
  ILocationRepository,
  LOCATION_REPOSITORY,
} from '../interfaces/repositories/location.repository.interface';
import {
  IUserRepository,
  USER_REPOSITORY,
} from '../interfaces/repositories/user.repository.interface';
import { IBookingService } from '../interfaces/services/booking.service.interface';
import { AuthUser } from '../middlewares/jwt-auth.guard';
import {
  BusinessRuleException,
  effectiveOpenDays,
  PaginatedResult,
  secondsOfDayUTC,
  timeToSeconds,
  weekdayOfUTC,
} from '../utils/helpers';
import { LogExecutionTime } from '../utils/log-execution-time.decorator';

/**
 * Business logic for room bookings. Enforces all booking rules (room type,
 * active state, capacity, department, operating hours) and delegates the
 * overlap-guarded, transactional insert to {@link IBookingRepository}.
 */
@Injectable()
export class BookingService implements IBookingService {
  private readonly logger = new Logger(BookingService.name);

  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookingRepository: IBookingRepository,
    @Inject(LOCATION_REPOSITORY) private readonly locationRepository: ILocationRepository,
    @Inject(USER_REPOSITORY) private readonly userRepository: IUserRepository,
  ) {}

  @LogExecutionTime()
  async create(dto: CreateBookingDto, actor: AuthUser): Promise<IBooking> {
    this.validateWindow(dto.startTime, dto.endTime);

    const room = await this.locationRepository.findById(dto.roomId);
    if (!room) {
      throw new NotFoundException(`Room ${dto.roomId} not found.`);
    }

    this.validateRoom(room, dto);
    await this.assertActorBelongsToRoomDepartment(room, actor);
    await this.validateOpenDays(room, dto.startTime, dto.endTime);
    this.validateOperatingHours(room, dto.startTime, dto.endTime);

    const saved = await this.bookingRepository.createConfirmed({
      roomId: dto.roomId,
      title: dto.title,
      organizer: dto.organizer,
      department: dto.department,
      attendeesCount: dto.attendeesCount,
      startTime: dto.startTime,
      endTime: dto.endTime,
      notes: dto.notes ?? null,
    });

    this.logger.log(
      `Booked room ${room.name} (${room.id}) for "${saved.title}" ` +
        `[${saved.startTime.toISOString()} – ${saved.endTime.toISOString()}]`,
    );
    return saved;
  }

  @LogExecutionTime()
  async findAll(query: FindBookingsQueryDto): Promise<PaginatedResult<IBooking>> {
    const [data, total] = await this.bookingRepository.findManyPaginated(query);
    return new PaginatedResult(data, total, query.page, query.limit);
  }

  async findOne(id: string): Promise<IBooking> {
    const booking = await this.bookingRepository.findById(id);
    if (!booking) {
      throw new NotFoundException(`Booking ${id} not found.`);
    }
    return booking;
  }

  @LogExecutionTime()
  async cancel(id: string): Promise<IBooking> {
    const booking = await this.findOne(id);
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BusinessRuleException('Booking is already cancelled.');
    }
    booking.status = BookingStatus.CANCELLED;
    const saved = await this.bookingRepository.save(booking);
    this.logger.log(`Cancelled booking ${id}.`);
    return saved;
  }

  private validateWindow(start: Date, end: Date): void {
    if (end.getTime() <= start.getTime()) {
      throw new BusinessRuleException('endTime must be after startTime.');
    }
    if (start.getTime() < Date.now()) {
      throw new BusinessRuleException('Cannot create a booking that starts in the past.');
    }
  }

  private validateRoom(room: ILocation, dto: CreateBookingDto): void {
    if (room.type !== LocationType.ROOM) {
      throw new BusinessRuleException(
        `Location ${room.id} is a ${room.type}; only ROOM locations can be booked.`,
      );
    }
    if (!room.isActive) {
      throw new BusinessRuleException(`Room "${room.name}" is not active.`);
    }
    if (room.capacity != null && dto.attendeesCount > room.capacity) {
      throw new BusinessRuleException(
        `Attendees (${dto.attendeesCount}) exceed room capacity (${room.capacity}).`,
      );
    }
  }

  /**
   * Department-ownership rule. If the room is owned by a department, the user
   * making the booking must belong to that same department. ADMINs bypass this
   * check; rooms with no owner can be booked by anyone.
   */
  private async assertActorBelongsToRoomDepartment(
    room: ILocation,
    actor: AuthUser,
  ): Promise<void> {
    if (!room.departmentId || actor.role === UserRole.ADMIN) {
      return;
    }
    const user = await this.userRepository.findById(actor.id);
    if (!user || user.departmentId !== room.departmentId) {
      throw new ForbiddenException(
        `You must belong to the "${room.department?.name ?? 'owning'}" department to book this room.`,
      );
    }
  }

  private async validateOpenDays(room: ILocation, start: Date, end: Date): Promise<void> {
    const chain = await this.locationRepository.findSelfAndAncestors(room);
    const openDays = effectiveOpenDays(chain);
    if (openDays === null) {
      return; // Open every day.
    }

    const bookedDays = new Set([weekdayOfUTC(start), weekdayOfUTC(end)]);
    const closedDays = [...bookedDays].filter((d) => !openDays.includes(d));
    if (closedDays.length > 0) {
      throw new BusinessRuleException(
        `Room "${room.name}" is not open on [${closedDays.join(', ')}]; ` +
          `open days are [${openDays.join(', ')}].`,
      );
    }
  }

  private validateOperatingHours(room: ILocation, start: Date, end: Date): void {
    if (!room.openTime || !room.closeTime) {
      return;
    }

    const sameDay =
      start.getUTCFullYear() === end.getUTCFullYear() &&
      start.getUTCMonth() === end.getUTCMonth() &&
      start.getUTCDate() === end.getUTCDate();
    if (!sameDay) {
      throw new BusinessRuleException(
        'A booking must start and end on the same day to satisfy operating hours.',
      );
    }

    const open = timeToSeconds(room.openTime);
    const close = timeToSeconds(room.closeTime);
    if (secondsOfDayUTC(start) < open || secondsOfDayUTC(end) > close) {
      throw new BusinessRuleException(
        `Booking must be within the room's operating hours (${room.openTime}–${room.closeTime} UTC).`,
      );
    }
  }
}
