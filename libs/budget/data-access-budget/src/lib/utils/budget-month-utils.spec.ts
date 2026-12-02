// spec: docs/specs/budget/future-month-budget-planning.md

import { describe, expect, it } from 'vitest';
import {
  formatMonthKey,
  getCurrentMonthKey,
  getMaxPlanningMonth,
  getPreviousMonthKey,
  isCurrentMonth,
  isFutureMonth,
  isWithinPlanningWindow,
  makeCategoryBudgetId,
} from './budget-month-utils';

describe('budget-month-utils', () => {
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-1
  it('should format 0-indexed month to YYYY-MM', () => {
    expect(formatMonthKey(2026, 0)).toBe('2026-01');
    expect(formatMonthKey(2026, 10)).toBe('2026-11');
    expect(formatMonthKey(2026, 11)).toBe('2026-12');
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-5
  it('should return current month key from reference date', () => {
    expect(getCurrentMonthKey(new Date(2026, 11, 15))).toBe('2026-12');
    expect(getCurrentMonthKey(new Date(2027, 0, 5))).toBe('2027-01');
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-4
  it('should compute previous month key including Jan -> Dec year rollover', () => {
    expect(getPreviousMonthKey(2026, 11)).toBe('2026-11');
    expect(getPreviousMonthKey(2027, 0)).toBe('2026-12');
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-1
  it('should compute max planning month (+1) including Dec -> Jan year rollover', () => {
    expect(getMaxPlanningMonth(new Date(2026, 10, 30))).toEqual({ year: 2026, month: 11 });
    expect(getMaxPlanningMonth(new Date(2026, 11, 1))).toEqual({ year: 2027, month: 0 });
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-1
  it('should enforce strict +1 month planning window', () => {
    const dec2026 = new Date(2026, 11, 1);
    expect(isWithinPlanningWindow(2026, 10, dec2026)).toBe(true); // Nov 2026 (past)
    expect(isWithinPlanningWindow(2026, 11, dec2026)).toBe(true); // Dec 2026 (current)
    expect(isWithinPlanningWindow(2027, 0, dec2026)).toBe(true); // Jan 2027 (+1)
    expect(isWithinPlanningWindow(2027, 1, dec2026)).toBe(false); // Feb 2027 (+2 blocked)
    expect(isWithinPlanningWindow(2028, 0, dec2026)).toBe(false);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-2
  it('should identify future and current months accurately', () => {
    const dec2026 = new Date(2026, 11, 1);
    expect(isCurrentMonth(2026, 11, dec2026)).toBe(true);
    expect(isCurrentMonth(2027, 0, dec2026)).toBe(false);

    expect(isFutureMonth(2026, 10, dec2026)).toBe(false);
    expect(isFutureMonth(2026, 11, dec2026)).toBe(false);
    expect(isFutureMonth(2027, 0, dec2026)).toBe(true);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-3
  it('should build deterministic categoryBudget ID', () => {
    expect(makeCategoryBudgetId('2027-01', 'food')).toBe('2027-01_food');
  });
});
