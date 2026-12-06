import {
  normalizeNonNegativeBudgetAmount,
  normalizeTransactionAmount,
  roundHalfUp,
} from './money-normalization';

describe('money-normalization', () => {
  describe('roundHalfUp', () => {
    it('should round positive and negative numbers half-up to 2 decimals', () => {
      expect(roundHalfUp(10.345, 2)).toBe(10.35);
      expect(roundHalfUp(10.344, 2)).toBe(10.34);
      expect(roundHalfUp(1.005, 2)).toBe(1.01);
      expect(roundHalfUp(-10.345, 2)).toBe(-10.35);
    });

    it('should return 0 instead of -0 for values rounding to zero', () => {
      const zero = roundHalfUp(-0.001, 2);
      expect(Object.is(zero, -0)).toBe(false);
      expect(zero).toBe(0);
    });
  });

  describe('normalizeTransactionAmount', () => {
    it('should normalize expenses as negative amounts rounded half-up to 2 decimals', () => {
      expect(normalizeTransactionAmount(42.345, 'expense')).toBe(-42.35);
      expect(normalizeTransactionAmount(-42.344, 'expense')).toBe(-42.34);
    });

    it('should normalize income as positive amounts rounded half-up to 2 decimals', () => {
      expect(normalizeTransactionAmount(-1500.555, 'income')).toBe(1500.56);
      expect(normalizeTransactionAmount(1500, 'income')).toBe(1500);
    });

    it('should reject zero, non-finite, and sub-cent values rounding to zero', () => {
      expect(normalizeTransactionAmount(0, 'expense')).toBeNull();
      expect(normalizeTransactionAmount(NaN, 'expense')).toBeNull();
      expect(normalizeTransactionAmount(Infinity, 'income')).toBeNull();
      expect(normalizeTransactionAmount(0.001, 'expense')).toBeNull();
    });
  });

  describe('normalizeNonNegativeBudgetAmount', () => {
    it('should accept zero and positive finite numbers rounded half-up', () => {
      expect(normalizeNonNegativeBudgetAmount(0)).toBe(0);
      expect(normalizeNonNegativeBudgetAmount(1234.555)).toBe(1234.56);
    });

    it('should reject negative and non-finite values', () => {
      expect(normalizeNonNegativeBudgetAmount(-1)).toBeNull();
      expect(normalizeNonNegativeBudgetAmount(NaN)).toBeNull();
      expect(normalizeNonNegativeBudgetAmount(Infinity)).toBeNull();
    });
  });
});
