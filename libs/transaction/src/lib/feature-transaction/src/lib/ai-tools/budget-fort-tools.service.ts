import { inject, Service } from '@angular/core';
import { CurrencyService } from '@currency';
import { AuthService } from '@data-access-auth';
import { BudgetService, CategoryBudgetService } from '@data-access-budget';
import { SyncState } from '@data-access-sync';
import {
  CategoryService,
  getCurrentMonthKeyInWarsaw,
  isInWarsawMonth,
  isValidMonthKey,
  roundHalfUp,
  SubcategoryService,
  TransactionService,
  type Category,
  type Transaction,
  type TransactionType,
} from '@data-access-transaction';
import { domainErr, domainOk, toPersistenceError } from 'local-db';
import type { AiToolDefinition, AiToolResult } from './ai-tool.types';

export type ListedCategoryItem = {
  id: string;
  name: string;
  transactionType: TransactionType;
  colorHex: string;
  icon: string;
  isHidden: boolean;
  sortOrder: number;
};

export type ListCategoriesPayload = {
  categories: ListedCategoryItem[];
  count: number;
};

export type BudgetCategorySummaryItem = {
  categoryId: string;
  categoryName: string;
  spent: number;
  limit: number;
  remaining: number;
  isOverLimit: boolean;
};

export type BudgetSummaryPayload = {
  month: string;
  currency: string;
  totalExpenses: number;
  totalIncome: number;
  netBalance: number;
  overallBudgetLimit: number | null;
  remainingBudget: number | null;
  categories: BudgetCategorySummaryItem[];
};

@Service()
export class BudgetFortToolsService {
  private readonly categoryService = inject(CategoryService);
  private readonly transactionService = inject(TransactionService);
  private readonly subcategoryService = inject(SubcategoryService, { optional: true });
  private readonly budgetService = inject(BudgetService);
  private readonly categoryBudgetService = inject(CategoryBudgetService);
  private readonly currencyService = inject(CurrencyService, { optional: true });
  private readonly auth = inject(AuthService, { optional: true });
  private readonly syncState = inject(SyncState, { optional: true });

  private readonly toolDefinitions: ReadonlyArray<AiToolDefinition> = [
    {
      name: 'list_categories',
      description:
        'Lists available spending and income categories in Budget Fort with their IDs, names, types, icons, and colors.',
      inputSchema: {
        type: 'object',
        properties: {
          transactionType: {
            type: 'string',
            enum: ['expense', 'income'],
            description: 'Optional filter for category type ("expense" or "income").',
          },
          includeHidden: {
            type: 'boolean',
            description: 'Whether to include hidden categories (defaults to false).',
          },
        },
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: true,
      },
      execute: (args, signal) => this.handleListCategories(args, signal),
    },
    {
      name: 'create_category',
      description:
        'Creates a new spending or income category in Budget Fort and returns the persisted category.',
      inputSchema: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Unique category name (1-60 characters).',
          },
          transactionType: {
            type: 'string',
            enum: ['expense', 'income'],
            description: 'Category type: "expense" (default) or "income".',
          },
          colorHex: {
            type: 'string',
            pattern: '^#[0-9A-Fa-f]{6}$',
            description: 'Optional 6-digit hex color code (e.g. #16A34A).',
          },
          icon: {
            type: 'string',
            description: 'Optional Material icon name (e.g. restaurant, shopping_cart, savings).',
          },
        },
        required: ['name'],
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: false,
        consequentialHint: false,
      },
      execute: (args, signal) => this.handleCreateCategory(args, signal),
    },
    {
      name: 'add_transaction',
      description:
        'Adds a new expense or income transaction to Budget Fort. Validates categoryId, normalizes amount/sign, and defaults date in Europe/Warsaw.',
      inputSchema: {
        type: 'object',
        properties: {
          amount: {
            type: 'number',
            description: 'Positive transaction amount (sign is normalized from category type).',
          },
          categoryId: {
            type: 'string',
            description: 'ID of an existing category (discoverable via list_categories).',
          },
          type: {
            type: 'string',
            enum: ['expense', 'income'],
            description: 'Optional transaction type; when provided, must match the category type.',
          },
          date: {
            type: 'string',
            description:
              'Optional date in YYYY-MM-DD or ISO-8601 format (defaults to today in Europe/Warsaw).',
          },
          comment: {
            type: 'string',
            description: 'Optional description or note for the transaction.',
          },
          subcategory: {
            type: 'string',
            description: 'Optional subcategory label to attach and save for the category.',
          },
        },
        required: ['amount', 'categoryId'],
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: false,
        consequentialHint: false,
      },
      execute: (args, signal) => this.handleAddTransaction(args, signal),
    },
    {
      name: 'get_budget_summary',
      description:
        'Returns monthly expenses, income, net balance, overall budget limit, and per-category spending vs limits for a YYYY-MM month.',
      inputSchema: {
        type: 'object',
        properties: {
          month: {
            type: 'string',
            pattern: '^\\d{4}-(0[1-9]|1[0-2])$',
            description:
              'Optional target month in YYYY-MM format (defaults to current month in Europe/Warsaw).',
          },
        },
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: true,
      },
      execute: (args, signal) => this.handleGetBudgetSummary(args, signal),
    },
  ];

  public getToolDefinitions(): ReadonlyArray<AiToolDefinition> {
    return this.toolDefinitions;
  }

  public getTool(name: string): AiToolDefinition | undefined {
    return this.toolDefinitions.find((tool) => tool.name === name);
  }

  public async executeTool(
    name: string,
    args: Record<string, unknown> = {},
    signal?: AbortSignal,
  ): Promise<AiToolResult> {
    if (signal?.aborted) {
      return domainErr('VALIDATION_ERROR', 'Tool execution was aborted.');
    }

    const tool = this.getTool(name);
    if (!tool) {
      return domainErr('NOT_FOUND', `Unknown tool "${name}".`);
    }

    return tool.execute(args, signal);
  }

  private async handleListCategories(
    args: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<AiToolResult<ListCategoriesPayload>> {
    if (signal?.aborted) {
      return domainErr('VALIDATION_ERROR', 'Tool execution was aborted.');
    }

    const rawType = args['transactionType'];
    if (rawType !== undefined && rawType !== 'expense' && rawType !== 'income') {
      return domainErr('VALIDATION_ERROR', 'transactionType must be "expense" or "income".', {
        field: 'transactionType',
      });
    }

    const rawIncludeHidden = args['includeHidden'];
    if (rawIncludeHidden !== undefined && typeof rawIncludeHidden !== 'boolean') {
      return domainErr('VALIDATION_ERROR', 'includeHidden must be a boolean.', {
        field: 'includeHidden',
      });
    }
    const includeHidden = rawIncludeHidden ?? false;

    try {
      const allCategories = await this.categoryService.getCategoriesAsync();
      const filtered = allCategories
        .filter((cat) => !cat.isDeleted)
        .filter((cat) => includeHidden || !cat.isHidden)
        .filter((cat) => (rawType ? (cat.transactionType ?? 'expense') === rawType : true))
        .map((cat): ListedCategoryItem => ({
          id: cat.id,
          name: cat.name,
          transactionType: cat.transactionType ?? 'expense',
          colorHex: cat.colorHex,
          icon: cat.icon,
          isHidden: cat.isHidden,
          sortOrder: cat.sortOrder,
        }));

      return domainOk({ categories: filtered, count: filtered.length });
    } catch (error) {
      return toPersistenceError(error, 'Failed to list categories.');
    }
  }

  private async handleCreateCategory(
    args: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<AiToolResult<Category>> {
    if (signal?.aborted) {
      return domainErr('VALIDATION_ERROR', 'Tool execution was aborted.');
    }

    const rawName = args['name'];
    if (typeof rawName !== 'string') {
      return domainErr('VALIDATION_ERROR', 'Category name must be a string.', { field: 'name' });
    }

    const rawType = args['transactionType'];
    if (rawType !== undefined && typeof rawType !== 'string') {
      return domainErr('VALIDATION_ERROR', 'transactionType must be "expense" or "income".', {
        field: 'transactionType',
      });
    }

    const rawColor = args['colorHex'];
    if (rawColor !== undefined && typeof rawColor !== 'string') {
      return domainErr('VALIDATION_ERROR', 'colorHex must be a string.', { field: 'colorHex' });
    }

    const rawIcon = args['icon'];
    if (rawIcon !== undefined && typeof rawIcon !== 'string') {
      return domainErr('VALIDATION_ERROR', 'icon must be a string.', { field: 'icon' });
    }

    return this.categoryService.createCategory({
      name: rawName,
      transactionType: rawType as TransactionType | undefined,
      colorHex: rawColor,
      icon: rawIcon,
    });
  }

  private async handleAddTransaction(
    args: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<AiToolResult<Transaction>> {
    if (signal?.aborted) {
      return domainErr('VALIDATION_ERROR', 'Tool execution was aborted.');
    }

    const rawAmount = args['amount'];
    if (typeof rawAmount !== 'number') {
      return domainErr('VALIDATION_ERROR', 'Amount must be a number.', { field: 'amount' });
    }

    const rawCategoryId = args['categoryId'];
    if (typeof rawCategoryId !== 'string') {
      return domainErr('VALIDATION_ERROR', 'categoryId must be a string.', { field: 'categoryId' });
    }

    const rawType = args['type'];
    if (rawType !== undefined && typeof rawType !== 'string') {
      return domainErr('VALIDATION_ERROR', 'type must be "expense" or "income".', {
        field: 'type',
      });
    }

    const rawDate = args['date'];
    if (rawDate !== undefined && typeof rawDate !== 'string' && !(rawDate instanceof Date)) {
      return domainErr('VALIDATION_ERROR', 'date must be a string or Date.', { field: 'date' });
    }

    const rawComment = args['comment'];
    if (rawComment !== undefined && typeof rawComment !== 'string') {
      return domainErr('VALIDATION_ERROR', 'comment must be a string.', { field: 'comment' });
    }

    const rawSubcategory = args['subcategory'];
    if (rawSubcategory !== undefined && typeof rawSubcategory !== 'string') {
      return domainErr('VALIDATION_ERROR', 'subcategory must be a string.', {
        field: 'subcategory',
      });
    }

    const user = this.auth?.currentUser();
    const householdId =
      (typeof this.syncState?.currentHousehold === 'function'
        ? this.syncState.currentHousehold()?.id
        : null) ??
      (typeof this.syncState?.householdId === 'function' ? this.syncState.householdId() : null) ??
      user?.uid ??
      'local';

    const result = await this.transactionService.createTransaction({
      amount: rawAmount,
      categoryId: rawCategoryId,
      type: rawType as TransactionType | undefined,
      date: rawDate,
      comment: rawComment,
      subcategory: rawSubcategory,
      householdId,
      ...(user
        ? {
            authorId: user.uid,
            authorName: user.displayName || user.email || 'Domownik',
          }
        : {}),
    });

    if (result.ok && result.data.subcategory) {
      await this.subcategoryService?.upsertSubcategoryAsync(
        result.data.categoryId,
        result.data.subcategory,
      );
    }

    return result;
  }

  private async handleGetBudgetSummary(
    args: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<AiToolResult<BudgetSummaryPayload>> {
    if (signal?.aborted) {
      return domainErr('VALIDATION_ERROR', 'Tool execution was aborted.');
    }

    const rawMonth = args['month'];
    let monthKey: string;
    if (rawMonth === undefined) {
      monthKey = getCurrentMonthKeyInWarsaw();
    } else if (typeof rawMonth === 'string' && isValidMonthKey(rawMonth)) {
      monthKey = rawMonth;
    } else {
      return domainErr('VALIDATION_ERROR', 'Month must be in YYYY-MM format.', { field: 'month' });
    }

    try {
      const [categories, transactions, budget, categoryBudgets] = await Promise.all([
        this.categoryService.getCategoriesAsync(),
        this.transactionService.getTransactionsAsync(),
        this.budgetService.getBudget(monthKey),
        this.categoryBudgetService.getByMonth(monthKey),
      ]);

      const monthTransactions = transactions.filter(
        (tx) => !tx.isDeleted && isInWarsawMonth(tx.date, monthKey),
      );

      let totalExpensesRaw = 0;
      let totalIncomeRaw = 0;
      const spentByCategory = new Map<string, number>();

      for (const tx of monthTransactions) {
        if (tx.amount < 0) {
          const absAmount = Math.abs(tx.amount);
          totalExpensesRaw += absAmount;
          spentByCategory.set(tx.categoryId, (spentByCategory.get(tx.categoryId) ?? 0) + absAmount);
        } else if (tx.amount > 0) {
          totalIncomeRaw += tx.amount;
        }
      }

      const totalExpenses = roundHalfUp(totalExpensesRaw, 2);
      const totalIncome = roundHalfUp(totalIncomeRaw, 2);
      const netBalance = roundHalfUp(totalIncome - totalExpenses, 2);

      const budgetByCategory = new Map<string, { amount: number; name: string }>();
      for (const cb of categoryBudgets) {
        budgetByCategory.set(String(cb.categoryId), {
          amount: cb.amount,
          name: cb.categoryName,
        });
      }

      const activeExpenseCategories = categories.filter(
        (cat) => !cat.isDeleted && (cat.transactionType ?? 'expense') === 'expense',
      );

      const seenCategoryIds = new Set<string>();
      const categorySummaries: BudgetCategorySummaryItem[] = [];

      for (const cat of activeExpenseCategories) {
        seenCategoryIds.add(cat.id);
        const spent = roundHalfUp(spentByCategory.get(cat.id) ?? 0, 2);
        const limit = roundHalfUp(budgetByCategory.get(cat.id)?.amount ?? 0, 2);
        categorySummaries.push({
          categoryId: cat.id,
          categoryName: cat.name,
          spent,
          limit,
          remaining: roundHalfUp(limit - spent, 2),
          isOverLimit: limit > 0 && spent > limit,
        });
      }

      for (const [catId, cb] of budgetByCategory.entries()) {
        if (seenCategoryIds.has(catId)) {
          continue;
        }
        const spent = roundHalfUp(spentByCategory.get(catId) ?? 0, 2);
        const limit = roundHalfUp(cb.amount, 2);
        categorySummaries.push({
          categoryId: catId,
          categoryName: cb.name,
          spent,
          limit,
          remaining: roundHalfUp(limit - spent, 2),
          isOverLimit: limit > 0 && spent > limit,
        });
      }

      const overallBudgetLimit =
        budget?.amount !== undefined ? roundHalfUp(budget.amount, 2) : null;
      const remainingBudget =
        overallBudgetLimit !== null ? roundHalfUp(overallBudgetLimit - totalExpenses, 2) : null;
      const currency = this.currencyService?.currentCurrency() ?? 'PLN';

      return domainOk({
        month: monthKey,
        currency,
        totalExpenses,
        totalIncome,
        netBalance,
        overallBudgetLimit,
        remainingBudget,
        categories: categorySummaries,
      });
    } catch (error) {
      return toPersistenceError(error, 'Failed to compute budget summary.');
    }
  }
}
