// spec: docs/specs/budget/future-month-budget-planning.md

import { describe, expect, it } from 'vitest';
import { capitalizeFirst } from './typography-utils';

describe('typography-utils', () => {
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-2
  it('should capitalize lowercase strings such as Polish month labels', () => {
    expect(capitalizeFirst('styczeń 2027')).toBe('Styczeń 2027');
    expect(capitalizeFirst('grudzień 2026')).toBe('Grudzień 2026');
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-2
  it('should handle empty, single-character, and already capitalized strings', () => {
    expect(capitalizeFirst('')).toBe('');
    expect(capitalizeFirst('a')).toBe('A');
    expect(capitalizeFirst('Budżet')).toBe('Budżet');
  });
});
