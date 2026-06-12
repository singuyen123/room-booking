import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CreateBookingDto, FindBookingsQueryDto } from '../dto/booking.dto';
import { IBooking } from '../interfaces/models/booking.interface';
import { UserRole } from '../interfaces/models/user.interface';
import { BOOKING_SERVICE, IBookingService } from '../interfaces/services/booking.service.interface';
import { Booking } from '../models/booking.model';
import { PaginatedResult } from '../utils/helpers';
import { Roles } from '../middlewares/auth.decorators';
import { CurrentUser } from '../middlewares/current-user.decorator';
import { AuthUser } from '../middlewares/jwt-auth.guard';

@ApiTags('bookings')
@ApiBearerAuth()
@Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER)
@Controller({ path: 'bookings', version: '1' })
export class BookingController {
  constructor(@Inject(BOOKING_SERVICE) private readonly bookingService: IBookingService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a booking',
    description:
      'Books a ROOM for a time window after enforcing capacity, department, ' +
      'operating-hours and overlap rules.',
  })
  @ApiCreatedResponse({ type: Booking })
  @ApiNotFoundResponse({ description: 'Room not found.' })
  @ApiUnprocessableEntityResponse({ description: 'A booking rule was violated.' })
  create(@Body() dto: CreateBookingDto, @CurrentUser() actor: AuthUser): Promise<IBooking> {
    return this.bookingService.create(dto, actor);
  }

  @Get()
  @ApiOperation({ summary: 'List bookings (filterable, paginated)' })
  @ApiOkResponse({ type: PaginatedResult })
  findAll(@Query() query: FindBookingsQueryDto): Promise<PaginatedResult<IBooking>> {
    return this.bookingService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single booking' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: Booking })
  @ApiNotFoundResponse({ description: 'Booking not found.' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IBooking> {
    return this.bookingService.findOne(id);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel a booking' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: Booking })
  @ApiNotFoundResponse({ description: 'Booking not found.' })
  @ApiUnprocessableEntityResponse({ description: 'Booking already cancelled.' })
  cancel(@Param('id', ParseUUIDPipe) id: string): Promise<IBooking> {
    return this.bookingService.cancel(id);
  }
}
