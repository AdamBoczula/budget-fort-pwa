// spec: docs/specs/budget/future-month-budget-planning.md

/**
 * Format a 0-indexed calendar month and year into `'YYYY-MM'`.
 */
export function formatMonthKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

/**
 * Get the current calendar month key (`'YYYY-MM'`) in local timezone.
 */
export function getCurrentMonthKey(now: Date = new Date()): string {
  return formatMonthKey(now.getFullYear(), now.getMonth());
}

/**
 * Get the previous calendar month key (`'YYYY-MM'`) relative to a 0-indexed month.
 */
export function getPreviousMonthKey(year: number, month: number): string {
  if (month === 0) {
    return formatMonthKey(year - 1, 11);
  }
  return formatMonthKey(year, month - 1);
}

/**
 * Return the maximum allowed planning month (strictly current month + 1).
 */
export function getMaxPlanningMonth(now: Date = new Date()): { year: number; month: number } {
  const year = now.getFullYear();
  const month = now.getMonth();
  if (month === 11) {
    return { year: year + 1, month: 0 };
  }
  return { year, month: month + 1 };
}

/**
 * Return true when `(year, month)` is at or before the `+1` month planning limit.
 */
export function isWithinPlanningWindow(
  year: number,
  month: number,
  now: Date = new Date(),
): boolean {
  const max = getMaxPlanningMonth(now);
  return year < max.year || (year === max.year && month <= max.month);
}

/**
 * Return true when `(year, month)` is strictly after the current calendar month.
 */
export function isFutureMonth(year: number, month: number, now: Date = new Date()): boolean {
  const curYear = now.getFullYear();
  const curMonth = now.getMonth();
  return year > curYear || (year === curYear && month > curMonth);
}

/**
 * Return true when `(year, month)` matches the current calendar month.
 */
export function isCurrentMonth(year: number, month: number, now: Date = new Date()): boolean {
  return year === now.getFullYear() && month === now.getMonth();
}

/**
 * Build deterministic ID for a month-scoped CategoryBudget record.
 */
export function makeCategoryBudgetId(month: string, categoryId: string): string {
  return `${month}_${categoryId}`;
}
