import { IDepartment } from './department.interface';

/**
 * Domain contract for a location node, independent of the persistence model.
 *
 * The TypeORM entity in `models/location.model.ts` implements this interface so
 * that services and repositories can depend on the shape, not the ORM class.
 */

/**
 * The kind of node within the location hierarchy.
 *
 * The tree is strictly ordered: BUILDING > FLOOR > ROOM.
 *  - BUILDING is always a root (no parent).
 *  - FLOOR must be a child of a BUILDING.
 *  - ROOM must be a child of a FLOOR and is the only bookable node type.
 */
export enum LocationType {
  BUILDING = 'BUILDING',
  FLOOR = 'FLOOR',
  ROOM = 'ROOM',
}

/**
 * Maps each location type to the type its parent must be.
 * `null` means the type must be a root node.
 */
export const REQUIRED_PARENT_TYPE: Record<LocationType, LocationType | null> = {
  [LocationType.BUILDING]: null,
  [LocationType.FLOOR]: LocationType.BUILDING,
  [LocationType.ROOM]: LocationType.FLOOR,
};

/**
 * Days of the week a location is open. A location may be open on several days
 * (multi-select). The list is stored in a canonical Monday-first order.
 */
export enum WeekDay {
  MON = 'MON',
  TUE = 'TUE',
  WED = 'WED',
  THU = 'THU',
  FRI = 'FRI',
  SAT = 'SAT',
  SUN = 'SUN',
}

/** Canonical ordering used to normalise and display open-day lists. */
export const WEEKDAY_ORDER: WeekDay[] = [
  WeekDay.MON,
  WeekDay.TUE,
  WeekDay.WED,
  WeekDay.THU,
  WeekDay.FRI,
  WeekDay.SAT,
  WeekDay.SUN,
];

export interface ILocation {
  id: string;
  name: string;
  type: LocationType;
  description: string | null;
  capacity: number | null;
  openTime: string | null;
  closeTime: string | null;
  /** Weekdays the location is open. `null` means open every day (unrestricted). */
  openDays: WeekDay[] | null;
  /** Owning department id (ROOM only, nullable). When set, only that department may book the room. */
  departmentId: string | null;
  department?: IDepartment | null;
  isActive: boolean;
  parentId: string | null;
  parent?: ILocation | null;
  children?: ILocation[];
  createdAt: Date;
  updatedAt: Date;
}
