// spec: docs/specs/sync/01-firestore-sync.md
// spec: docs/specs/budget/future-month-budget-planning.md

export type CategoryBudget = {
  id?: number | string; // '<YYYY-MM>_<categoryId>' (monthly), UUID (string), or legacy auto-increment (number)
  month?: string; // 'YYYY-MM' for month-scoped limits; undefined for legacy unscoped limits
  categoryId: string; // FK to category (string IDs in this app)
  categoryName: string; // denormalized for display convenience
  amount: number; // limit amount in PLN, ≥ 0, max 2 decimal places
  updatedAt: string; // ISO 8601 timestamp
  isDeleted?: boolean;
  deletedAt?: string;
};
