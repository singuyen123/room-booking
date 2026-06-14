import { ForbiddenException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { I18nService } from 'nestjs-i18n';
import { AppConfig } from '../config/env';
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
import { IMailService, MAIL_SERVICE } from '../interfaces/services/mail.service.interface';
import { AuthUser } from '../middlewares/jwt-auth.guard';
import {
  BusinessRuleException,
  effectiveOpenDays,
  PaginatedResult,
  timeToSeconds,
  zonedParts,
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
  /** Business timezone used to evaluate open days and operating hours. */
  private readonly timezone: string;

  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookingRepository: IBookingRepository,
    @Inject(LOCATION_REPOSITORY) private readonly locationRepository: ILocationRepository,
    @Inject(USER_REPOSITORY) private readonly userRepository: IUserRepository,
    @Inject(MAIL_SERVICE) private readonly mailService: IMailService,
    private readonly i18n: I18nService,
    configService: ConfigService,
  ) {
    this.timezone = configService.getOrThrow<AppConfig>('app').timezone;
  }

  @LogExecutionTime()
  async create(dto: CreateBookingDto, actor: AuthUser): Promise<IBooking> {
    this.validateWindow(dto.startTime, dto.endTime);

    const room = await this.locationRepository.findById(dto.roomId);
    if (!room) {
      throw new NotFoundException(
        this.i18n.translate('booking.roomNotFound', { args: { id: dto.roomId } }),
      );
    }

    this.validateRoom(room, dto);
    await this.assertActorBelongsToRoomDepartment(room, actor);
    await this.validateOpenDays(room, dto.startTime, dto.endTime);
    this.validateOperatingHours(room, dto.startTime, dto.endTime);

    const saved = await this.bookingRepository.createConfirmed({
      roomId: dto.roomId,
      title: dto.title,
      organizer: dto.organizer,
      attendeesCount: dto.attendeesCount,
      invitees: dto.invitees ?? [],
      startTime: dto.startTime,
      endTime: dto.endTime,
      notes: dto.notes ?? null,
    });

    this.logger.log(
      `Booked room ${room.name} (${room.id}) for "${saved.title}" ` +
        `[${saved.startTime.toISOString()} – ${saved.endTime.toISOString()}]`,
    );

    await this.notifyInvitees(saved, room);
    return saved;
  }

  /**
   * Email every invitee that they have been added to a booking. Delivery is
   * best-effort: a transport failure is logged but never fails the booking,
   * which is already committed by this point.
   */
  private async notifyInvitees(booking: IBooking, room: ILocation): Promise<void> {
    if (!booking.invitees.length) {
      return;
    }

    const subject = `Invitation: ${booking.title}`;
    const body =
      `You have been invited to "${booking.title}".\n` +
      `Room: ${room.name}\n` +
      `When: ${booking.startTime.toISOString()} – ${booking.endTime.toISOString()}\n` +
      `Organizer: ${booking.organizer}` +
      (booking.notes ? `\nNotes: ${booking.notes}` : '');

    const results = await Promise.allSettled(
      booking.invitees.map((to) => this.mailService.send({ to, subject, body })),
    );
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed > 0) {
      this.logger.warn(
        `Sent ${booking.invitees.length - failed}/${booking.invitees.length} ` +
          `invitation email(s) for booking ${booking.id}; ${failed} failed.`,
      );
    } else {
      this.logger.log(
        `Sent ${booking.invitees.length} invitation email(s) for booking ${booking.id}.`,
      );
    }
  }

  @LogExecutionTime()
  async findAll(query: FindBookingsQueryDto): Promise<PaginatedResult<IBooking>> {
    const [data, total] = await this.bookingRepository.findManyPaginated(query);
    return new PaginatedResult(data, total, query.page, query.limit);
  }

  async findOne(id: string): Promise<IBooking> {
    const booking = await this.bookingRepository.findById(id);
    if (!booking) {
      throw new NotFoundException(this.i18n.translate('booking.notFound', { args: { id } }));
    }
    return booking;
  }

  @LogExecutionTime()
  async cancel(id: string): Promise<IBooking> {
    const booking = await this.findOne(id);
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BusinessRuleException(this.i18n.translate('booking.alreadyCancelled'));
    }
    booking.status = BookingStatus.CANCELLED;
    const saved = await this.bookingRepository.save(booking);
    this.logger.log(`Cancelled booking ${id}.`);
    return saved;
  }

  private validateWindow(start: Date, end: Date): void {
    if (end.getTime() <= start.getTime()) {
      throw new BusinessRuleException(this.i18n.translate('booking.endAfterStart'));
    }
    if (start.getTime() < Date.now()) {
      throw new BusinessRuleException(this.i18n.translate('booking.notInPast'));
    }
  }

  private validateRoom(room: ILocation, dto: CreateBookingDto): void {
    if (room.type !== LocationType.ROOM) {
      throw new BusinessRuleException(
        this.i18n.translate('booking.notARoom', { args: { id: room.id, type: room.type } }),
      );
    }
    if (!room.isActive) {
      throw new BusinessRuleException(
        this.i18n.translate('booking.roomInactive', { args: { name: room.name } }),
      );
    }
    if (room.capacity != null && dto.attendeesCount > room.capacity) {
      throw new BusinessRuleException(
        this.i18n.translate('booking.capacityExceeded', {
          args: { count: dto.attendeesCount, capacity: room.capacity },
        }),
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
        this.i18n.translate('booking.departmentForbidden', {
          args: { department: room.department?.name ?? 'owning' },
        }),
      );
    }
  }

  private async validateOpenDays(room: ILocation, start: Date, end: Date): Promise<void> {
    const chain = await this.locationRepository.findSelfAndAncestors(room);
    const openDays = effectiveOpenDays(chain);
    if (openDays === null) {
      return; // Open every day.
    }

    const bookedDays = new Set([
      zonedParts(start, this.timezone).weekday,
      zonedParts(end, this.timezone).weekday,
    ]);
    const closedDays = [...bookedDays].filter((d) => !openDays.includes(d));
    if (closedDays.length > 0) {
      throw new BusinessRuleException(
        this.i18n.translate('booking.closedOnDays', {
          args: {
            name: room.name,
            closedDays: closedDays.join(', '),
            openDays: openDays.join(', '),
          },
        }),
      );
    }
  }

  private validateOperatingHours(room: ILocation, start: Date, end: Date): void {
    if (!room.openTime || !room.closeTime) {
      return;
    }

    const s = zonedParts(start, this.timezone);
    const e = zonedParts(end, this.timezone);

    const sameDay = s.year === e.year && s.month === e.month && s.day === e.day;
    if (!sameDay) {
      throw new BusinessRuleException(this.i18n.translate('booking.notSameDay'));
    }

    const open = timeToSeconds(room.openTime);
    const close = timeToSeconds(room.closeTime);
    if (s.secondsOfDay < open || e.secondsOfDay > close) {
      throw new BusinessRuleException(
        this.i18n.translate('booking.outsideHours', {
          args: { open: room.openTime, close: room.closeTime, tz: this.timezone },
        }),
      );
    }
  }
}
