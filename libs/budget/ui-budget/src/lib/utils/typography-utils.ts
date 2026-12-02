// spec: docs/specs/budget/future-month-budget-planning.md

/**
 * Capitalize the first character of a string, preserving the rest as-is.
 */
export function capitalizeFirst(value: string): string {
  if (!value) {
    return '';
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
}
