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

/** Ensure `open` is strictly earlier than `close`; throws otherwise. */
export function assertTimeOrder(open: string, close: string): void {
  if (timeToSeconds(open) >= timeToSeconds(close)) {
    throw new BusinessRuleException(
      `openTime (${open}) must be earlier than closeTime (${close}).`,
    );
  }
}

/** Maps the `en-US` short weekday name to the corresponding {@link WeekDay}. */
const WEEKDAY_BY_NAME: Record<string, WeekDay> = {
  Sun: WeekDay.SUN,
  Mon: WeekDay.MON,
  Tue: WeekDay.TUE,
  Wed: WeekDay.WED,
  Thu: WeekDay.THU,
  Fri: WeekDay.FRI,
  Sat: WeekDay.SAT,
};

/** A Date's wall-clock calendar parts as observed in a given IANA timezone. */
export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  /** Seconds since local midnight (0..86399). */
  secondsOfDay: number;
  weekday: WeekDay;
}

/**
 * Resolve an absolute instant to its wall-clock parts in `timeZone`. Used so
 * booking rules (open days, operating hours) compare against the room's *local*
 * time rather than UTC. DST-correct via the platform Intl database.
 */
export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
  }).formatToParts(date);
  const find = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? '';
  return {
    year: Number(find('year')),
    month: Number(find('month')),
    day: Number(find('day')),
    secondsOfDay:
      Number(find('hour')) * 3600 + Number(find('minute')) * 60 + Number(find('second')),
    weekday: WEEKDAY_BY_NAME[find('weekday')],
  };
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
