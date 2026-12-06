import { TransactionType } from '../model/category.type';

/**
 * Pure half-up rounding utility for monetary values.
 * Never returns `-0`.
 */
export function roundHalfUp(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) {
    return 0;
  }

  const multiplier = Math.pow(10, decimals);
  const sign = value >= 0 ? 1 : -1;
  const abs = Math.abs(value);
  const rounded = (Math.round((abs + Number.EPSILON) * multiplier) / multiplier) * sign;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Normalizes a transaction amount and applies sign according to transaction type:
 * - `'expense'` -> negative amount rounded half-up to 2 decimals
 * - `'income'` -> positive amount rounded half-up to 2 decimals
 * Returns `null` when the raw amount is non-finite, zero, or rounds to zero.
 */
export function normalizeTransactionAmount(
  rawAmount: number,
  type: TransactionType,
): number | null {
  if (!Number.isFinite(rawAmount) || rawAmount === 0) {
    return null;
  }

  const rounded = roundHalfUp(Math.abs(rawAmount), 2);
  if (rounded <= 0) {
    return null;
  }

  return type === 'expense' ? -rounded : rounded;
}

/**
 * Normalizes a non-negative budget limit rounded half-up to 2 decimals.
 * Returns `null` when the raw amount is non-finite or negative.
 */
export function normalizeNonNegativeBudgetAmount(rawAmount: number): number | null {
  if (!Number.isFinite(rawAmount) || rawAmount < 0) {
    return null;
  }

  return roundHalfUp(rawAmount, 2);
}
