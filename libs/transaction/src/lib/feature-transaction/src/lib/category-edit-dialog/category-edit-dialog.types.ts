// spec: docs/qa/2026-10-21-ui-ux-audit.md

import { Category, TransactionType } from '@data-access-transaction';

export type CategoryEditDialogData = {
  category?: Category;
  allowDelete?: boolean;
};

export type CategoryEditDialogResult =
  { action: 'save'; category: Category } | { action: 'delete'; categoryId: string };

export type CategoryEditFormModel = {
  name: string;
  colorHex: string;
  icon: string;
  sortOrder: number | null;
  transactionType: TransactionType;
  isHidden: boolean;
};

export const DEFAULT_CATEGORY_COLORS: ReadonlyArray<string> = [
  '#16A34A',
  '#2563EB',
  '#DC2626',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#F97316',
  '#84CC16',
  '#14B8A6',
  '#6366F1',
  '#D946EF',
  '#0EA5E9',
  '#E11D48',
  '#65A30D',
];

export const DEFAULT_CATEGORY_ICONS: ReadonlyArray<string> = [
  'restaurant',
  'shopping_cart',
  'directions_car',
  'home',
  'health_and_safety',
  'school',
  'flight',
  'fitness_center',
  'pets',
  'checkroom',
  'phone_android',
  'water_drop',
  'bolt',
  'local_gas_station',
  'credit_card',
  'savings',
  'payments',
  'money_off',
  'account_balance',
  'trending_up',
  'receipt_long',
  'celebration',
  'child_care',
  'coffee',
  'train',
];
