import {
  CreateLocationDto,
  FindLocationsQueryDto,
  UpdateLocationDto,
} from '../../dto/location.dto';
import { ILocation } from '../models/location.interface';

/** Injection token for the location service implementation. */
export const LOCATION_SERVICE = 'LOCATION_SERVICE';

/** Result of deleting a node. */
export interface RemoveLocationResult {
  id: string;
  deletedDescendants: number;
}

/**
 * Business-logic contract for the location hierarchy. Controllers depend on
 * this abstraction; the implementation lives in `services/location.service.ts`.
 */
export interface ILocationService {
  create(dto: CreateLocationDto): Promise<ILocation>;
  findTree(rootId?: string): Promise<ILocation[]>;
  findAll(query: FindLocationsQueryDto): Promise<ILocation[]>;
  findOne(id: string): Promise<ILocation>;
  update(id: string, dto: UpdateLocationDto): Promise<ILocation>;
  remove(id: string): Promise<RemoveLocationResult>;
}
