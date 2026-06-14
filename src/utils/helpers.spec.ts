import {
  assertTimeOrder,
  BusinessRuleException,
  daysNotIn,
  effectiveOpenDays,
  intersectDays,
  normaliseOpenDays,
  normaliseTime,
  timeToSeconds,
  zonedParts,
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

  describe('zonedParts', () => {
    it('resolves wall-clock parts in the given timezone', () => {
      // 06:00Z is 13:00 in UTC+7; same calendar day.
      const p = zonedParts(new Date('2026-06-14T06:00:00Z'), 'Asia/Ho_Chi_Minh');
      expect(p.secondsOfDay).toBe(13 * 3600);
      expect(p.weekday).toBe(WeekDay.SUN); // 2026-06-14 is a Sunday
      expect({ y: p.year, m: p.month, d: p.day }).toEqual({ y: 2026, m: 6, d: 14 });
    });

    it('rolls over to the next local day across the UTC midnight boundary', () => {
      // 22:00Z Sunday is 05:00 Monday in UTC+7.
      const p = zonedParts(new Date('2026-06-14T22:00:00Z'), 'Asia/Ho_Chi_Minh');
      expect(p.weekday).toBe(WeekDay.MON);
      expect(p.day).toBe(15);
      expect(p.secondsOfDay).toBe(5 * 3600);
    });

    it('uses UTC when asked', () => {
      const p = zonedParts(new Date('2026-06-15T09:00:00Z'), 'UTC');
      expect(p.weekday).toBe(WeekDay.MON);
      expect(p.secondsOfDay).toBe(9 * 3600);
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
