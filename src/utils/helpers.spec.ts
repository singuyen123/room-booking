import {
  assertTimeOrder,
  BusinessRuleException,
  daysNotIn,
  effectiveOpenDays,
  intersectDays,
  normaliseOpenDays,
  normaliseTime,
  timeToSeconds,
  weekdayOfUTC,
} from './helpers';
import { WeekDay } from '../interfaces/models/location.interface';

describe('helpers', () => {
  describe('normaliseTime', () => {
    it('pads HH:mm to HH:mm:ss', () => {
      expect(normaliseTime('08:30')).toBe('08:30:00');
    });
    it('leaves HH:mm:ss untouched', () => {
      expect(normaliseTime('08:30:15')).toBe('08:30:15');
    });
  });

  describe('timeToSeconds', () => {
    it('converts a time string to seconds since midnight', () => {
      expect(timeToSeconds('01:01:01')).toBe(3661);
      expect(timeToSeconds('00:00')).toBe(0);
    });
  });

  describe('assertTimeOrder', () => {
    it('passes when open is before close', () => {
      expect(() => assertTimeOrder('08:00:00', '18:00:00')).not.toThrow();
    });
    it('throws when open equals or exceeds close', () => {
      expect(() => assertTimeOrder('18:00:00', '08:00:00')).toThrow(BusinessRuleException);
      expect(() => assertTimeOrder('08:00:00', '08:00:00')).toThrow(BusinessRuleException);
    });
  });

  describe('weekdays', () => {
    it('weekdayOfUTC maps a date to its UTC weekday', () => {
      // 2026-06-15 is a Monday.
      expect(weekdayOfUTC(new Date('2026-06-15T09:00:00Z'))).toBe(WeekDay.MON);
      // 2026-06-13 is a Saturday.
      expect(weekdayOfUTC(new Date('2026-06-13T09:00:00Z'))).toBe(WeekDay.SAT);
    });

    it('normaliseOpenDays sorts and de-duplicates into Monday-first order', () => {
      expect(normaliseOpenDays([WeekDay.WED, WeekDay.MON, WeekDay.MON])).toEqual([
        WeekDay.MON,
        WeekDay.WED,
      ]);
    });

    it('intersectDays returns the common days in canonical order', () => {
      expect(
        intersectDays(
          [WeekDay.MON, WeekDay.TUE, WeekDay.WED],
          [WeekDay.TUE, WeekDay.WED, WeekDay.SAT],
        ),
      ).toEqual([WeekDay.TUE, WeekDay.WED]);
    });

    it('daysNotIn finds days outside the allowed set', () => {
      expect(daysNotIn([WeekDay.MON, WeekDay.WED], [WeekDay.MON, WeekDay.TUE])).toEqual([
        WeekDay.WED,
      ]);
    });

    it('effectiveOpenDays intersects the whole chain, null when unrestricted', () => {
      expect(effectiveOpenDays([{ openDays: null }, { openDays: null }])).toBeNull();
      expect(
        effectiveOpenDays([
          { openDays: [WeekDay.MON, WeekDay.TUE, WeekDay.WED] },
          { openDays: null },
          { openDays: [WeekDay.TUE, WeekDay.WED] },
        ]),
      ).toEqual([WeekDay.TUE, WeekDay.WED]);
    });
  });
});
