import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LocationController } from '../controllers/location.controller';
import { LOCATION_REPOSITORY } from '../interfaces/repositories/location.repository.interface';
import { LOCATION_SERVICE } from '../interfaces/services/location.service.interface';
import { Location } from '../models/location.model';
import { LocationRepository } from '../repositories/location.repository';
import { LocationService } from '../services/location.service';
import { DepartmentRoutesModule } from './department.routes';

/**
 * Location feature wiring (the NestJS equivalent of an Express router).
 *
 * Binds the controller to the service contract and the service to the
 * repository contract via DI tokens, then exports both so other features
 * (e.g. bookings) can reuse them.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Location]), DepartmentRoutesModule],
  controllers: [LocationController],
  providers: [
    { provide: LOCATION_REPOSITORY, useClass: LocationRepository },
    { provide: LOCATION_SERVICE, useClass: LocationService },
  ],
  exports: [LOCATION_REPOSITORY, LOCATION_SERVICE],
})
export class LocationRoutesModule {}
