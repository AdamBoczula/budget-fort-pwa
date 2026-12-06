import {
  CANONICAL_TIMEZONE,
  getCurrentMonthKeyInWarsaw,
  getTodayInWarsaw,
  getWarsawDateParts,
  isInWarsawMonth,
  isValidMonthKey,
  normalizeTransactionDate,
} from './warsaw-date';

describe('warsaw-date', () => {
  it('should use Europe/Warsaw as canonical timezone', () => {
    expect(CANONICAL_TIMEZONE).toBe('Europe/Warsaw');
  });

  it('should handle CET winter midnight boundary (UTC 23:30 is next day in Warsaw)', () => {
    const cetBoundary = new Date('2026-12-05T23:30:00.000Z');
    expect(getWarsawDateParts(cetBoundary)).toEqual({ year: 2026, month: 12, day: 6 });
    expect(getTodayInWarsaw(cetBoundary)).toBe('2026-12-06');
  });

  it('should handle New Year CET midnight boundary for month key in Warsaw', () => {
    const newYearBoundary = new Date('2026-12-31T23:30:00.000Z');
    expect(getCurrentMonthKeyInWarsaw(newYearBoundary)).toBe('2027-01');
    expect(getTodayInWarsaw(newYearBoundary)).toBe('2027-01-01');
  });

  it('should handle CEST summer midnight boundary (UTC 22:30 is next day in Warsaw)', () => {
    const cestBoundary = new Date('2026-07-05T22:30:00.000Z');
    expect(getWarsawDateParts(cestBoundary)).toEqual({ year: 2026, month: 7, day: 6 });
    expect(getTodayInWarsaw(cestBoundary)).toBe('2026-07-06');
  });

  it('should validate YYYY-MM month keys strictly', () => {
    expect(isValidMonthKey('2026-01')).toBe(true);
    expect(isValidMonthKey('2026-12')).toBe(true);
    expect(isValidMonthKey('2026-00')).toBe(false);
    expect(isValidMonthKey('2026-13')).toBe(false);
    expect(isValidMonthKey('2026-1')).toBe(false);
    expect(isValidMonthKey('invalid')).toBe(false);
  });

  it('should check Warsaw month membership for date-only and UTC ISO timestamps', () => {
    expect(isInWarsawMonth('2026-12-06', '2026-12')).toBe(true);
    expect(isInWarsawMonth('2026-02-31', '2026-02')).toBe(false);
    expect(isInWarsawMonth('2026-12-31T23:30:00.000Z', '2027-01')).toBe(true);
    expect(isInWarsawMonth('2026-12-31T23:30:00.000Z', '2026-12')).toBe(false);
    expect(isInWarsawMonth('not-a-date', '2026-12')).toBe(false);
  });

  it('should normalize omitted or blank dates to today in Europe/Warsaw at 12:00 UTC', () => {
    const now = new Date('2026-12-05T23:30:00.000Z');
    expect(normalizeTransactionDate(undefined, now)).toBe('2026-12-06T12:00:00.000Z');
    expect(normalizeTransactionDate('   ', now)).toBe('2026-12-06T12:00:00.000Z');
  });

  it('should normalize valid YYYY-MM-DD and reject invalid calendar dates', () => {
    expect(normalizeTransactionDate('2026-12-06')).toBe('2026-12-06T12:00:00.000Z');
    expect(normalizeTransactionDate('2026-02-31')).toBeNull();
    expect(normalizeTransactionDate('2026-02-29')).toBeNull();
    expect(normalizeTransactionDate('2024-02-29')).toBe('2024-02-29T12:00:00.000Z');
  });

  it('should normalize Date objects and full ISO strings and reject invalid values', () => {
    const valid = new Date('2026-12-06T10:15:00.000Z');
    expect(normalizeTransactionDate(valid)).toBe('2026-12-06T10:15:00.000Z');
    expect(normalizeTransactionDate(new Date('invalid'))).toBeNull();
    expect(normalizeTransactionDate('2026-12-06T10:15:00.000Z')).toBe('2026-12-06T10:15:00.000Z');
    expect(normalizeTransactionDate('invalid-date')).toBeNull();
  });
});
