// spec: docs/qa/2026-10-21-ui-ux-audit.md
// spec: docs/specs/budget/poprawa-ux-ui-mvp.md

import { Category, Transaction, TransactionType } from '@data-access-transaction';

export const TRANSACTION_FORM_DIALOG_CONFIG = {
  width: '100vw',
  height: '100dvh',
  maxWidth: '100vw',
  maxHeight: '100dvh',
  panelClass: 'transaction-fullscreen-dialog',
} as const;

export type TransactionFormData = {
  category: Category;
  /** When present, the form is in edit mode and pre-fills the fields. */
  transaction?: Transaction;
};

export type TransactionFormResult = {
  categoryId: string;
  amount: number;
  type: TransactionType;
  date: string;
  comment: string;
  accountId: string;
  subcategory?: string;
  transaction?: Transaction;
  isRecurring?: boolean;
  recurringDayOfMonth?: number;
};

export type TransactionFormModel = {
  amount: number | null;
  isRecurring: boolean;
  recurringDayOfMonth: number | null;
  subcategory: string;
  comment: string;
  selectedDate: Date | null;
};
