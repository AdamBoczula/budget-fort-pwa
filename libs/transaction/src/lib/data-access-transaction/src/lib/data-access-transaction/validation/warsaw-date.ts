export const CANONICAL_TIMEZONE = 'Europe/Warsaw';

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export type WarsawDateParts = {
  year: number;
  month: number;
  day: number;
};

/**
 * Extracts calendar year, 1-indexed month, and day in the canonical `Europe/Warsaw` timezone.
 */
export function getWarsawDateParts(date: Date = new Date()): WarsawDateParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: CANONICAL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);

  return { year, month, day };
}

/**
 * Returns today's date (`YYYY-MM-DD`) in the canonical `Europe/Warsaw` timezone.
 */
export function getTodayInWarsaw(now: Date = new Date()): string {
  const { year, month, day } = getWarsawDateParts(now);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Returns the current month key (`YYYY-MM`) in the canonical `Europe/Warsaw` timezone.
 */
export function getCurrentMonthKeyInWarsaw(now: Date = new Date()): string {
  const { year, month } = getWarsawDateParts(now);
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Checks whether `monthKey` matches `YYYY-MM` with a valid calendar month (01..12).
 */
export function isValidMonthKey(monthKey: string): boolean {
  return MONTH_KEY_REGEX.test(monthKey);
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
  );
}

/**
 * Checks whether a persisted transaction date belongs to the given `YYYY-MM` month in `Europe/Warsaw`.
 */
export function isInWarsawMonth(dateString: string, monthKey: string): boolean {
  if (!isValidMonthKey(monthKey)) {
    return false;
  }

  const trimmed = dateString.trim();
  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return false;
    }
    return trimmed.slice(0, 7) === monthKey;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }

  const { year, month } = getWarsawDateParts(parsed);
  return `${year}-${String(month).padStart(2, '0')}` === monthKey;
}

/**
 * Normalizes an optional transaction date (`YYYY-MM-DD`, ISO string, or `Date`) to an ISO timestamp.
 * When omitted or blank, defaults to today's date in `Europe/Warsaw` (`YYYY-MM-DDT12:00:00.000Z`).
 */
export function normalizeTransactionDate(
  dateInput?: string | Date,
  now: Date = new Date(),
): string | null {
  if (dateInput === undefined) {
    return `${getTodayInWarsaw(now)}T12:00:00.000Z`;
  }

  if (dateInput instanceof Date) {
    return Number.isNaN(dateInput.getTime()) ? null : dateInput.toISOString();
  }

  const trimmed = dateInput.trim();
  if (!trimmed) {
    return `${getTodayInWarsaw(now)}T12:00:00.000Z`;
  }

  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return null;
    }
    return `${trimmed}T12:00:00.000Z`;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}
