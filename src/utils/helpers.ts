import { HttpException, HttpStatus } from '@nestjs/common';
import { WeekDay, WEEKDAY_ORDER } from '../interfaces/models/location.interface';

/**
 * Shared, framework-light helpers: the domain exception, time utilities used by
 * the hierarchy/booking rules, and the standard paginated response envelope.
 */

/**
 * Raised when a request is syntactically valid but violates a domain rule
 * (e.g. a booking outside operating hours). Surfaced as HTTP 422 to distinguish
 * business-rule failures from plain input-validation errors (400).
 */
export class BusinessRuleException extends HttpException {
  constructor(message: string) {
    super(
      { statusCode: HttpStatus.UNPROCESSABLE_ENTITY, error: 'Business Rule Violation', message },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

/**
 * Normalise a `HH:mm` or `HH:mm:ss` string to the canonical `HH:mm:ss`
 * representation stored by Postgres `time` columns.
 */
export function normaliseTime(value: string): string {
  return value.length === 5 ? `${value}:00` : value;
}

/** Convert an `HH:mm:ss` time string into seconds since midnight. */
export function timeToSeconds(value: string): number {
  const [h, m, s = '0'] = value.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

/** Seconds-of-day for a Date, computed in UTC. */
export function secondsOfDayUTC(date: Date): number {
  return date.getUTCHours() * 3600 + date.getUTCMinutes() * 60 + date.getUTCSeconds();
}

/** Ensure `open` is strictly earlier than `close`; throws otherwise. */
export function assertTimeOrder(open: string, close: string): void {
  if (timeToSeconds(open) >= timeToSeconds(close)) {
    throw new BusinessRuleException(
      `openTime (${open}) must be earlier than closeTime (${close}).`,
    );
  }
}

/** Maps `Date.getUTCDay()` (0 = Sunday) to the corresponding {@link WeekDay}. */
const WEEKDAY_BY_UTC_INDEX: WeekDay[] = [
  WeekDay.SUN,
  WeekDay.MON,
  WeekDay.TUE,
  WeekDay.WED,
  WeekDay.THU,
  WeekDay.FRI,
  WeekDay.SAT,
];

/** The weekday a Date falls on, computed in UTC. */
export function weekdayOfUTC(date: Date): WeekDay {
  return WEEKDAY_BY_UTC_INDEX[date.getUTCDay()];
}

/** Sort an open-days list into the canonical Monday-first order, de-duplicated. */
export function normaliseOpenDays(days: WeekDay[]): WeekDay[] {
  const set = new Set(days);
  return WEEKDAY_ORDER.filter((d) => set.has(d));
}

/** Return the elements of `subset` that are not present in `superset`. */
export function daysNotIn(subset: WeekDay[], superset: WeekDay[]): WeekDay[] {
  const allowed = new Set(superset);
  return subset.filter((d) => !allowed.has(d));
}

/** Set intersection of two open-day lists, in canonical order. */
export function intersectDays(a: WeekDay[], b: WeekDay[]): WeekDay[] {
  const inB = new Set(b);
  return normaliseOpenDays(a.filter((d) => inB.has(d)));
}

/**
 * The effective open days for a node given its ancestry chain (node + ancestors).
 * Equals the intersection of every specified `openDays` along the chain; returns
 * `null` (unrestricted — open every day) when no node in the chain restricts.
 * Order-independent thanks to the child ⊆ parent invariant.
 */
export function effectiveOpenDays(chain: { openDays: WeekDay[] | null }[]): WeekDay[] | null {
  const specified = chain
    .map((n) => n.openDays)
    .filter((d): d is WeekDay[] => Array.isArray(d) && d.length > 0);
  if (specified.length === 0) {
    return null;
  }
  return specified.reduce((acc, days) => intersectDays(acc, days));
}

/** Standard paginated payload returned by list endpoints. */
export class PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;

  constructor(data: T[], total: number, page: number, limit: number) {
    this.data = data;
    this.total = total;
    this.page = page;
    this.limit = limit;
    this.totalPages = Math.ceil(total / limit) || 1;
  }
}
