// spec: docs/specs/sync/01-firestore-sync.md
// spec: docs/specs/budget/future-month-budget-planning.md

export type Budget = {
  id: number | string; // 'YYYY-MM' (monthly), 'default' (string), or 1 (number) for legacy compatibility
  month?: string; // 'YYYY-MM' for month-scoped budgets; undefined for legacy singleton
  amount: number; // amount in PLN, ≥ 0, max 2 decimal places
  updatedAt: string; // ISO 8601 timestamp
  isDeleted?: boolean;
  deletedAt?: string;
};
