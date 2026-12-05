// spec: docs/specs/transaction/recurring-transactions.md

import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { signal } from '@angular/core';
import { SettingsRecurringSectionComponent } from './settings-recurring-section';
import {
  CategoryService,
  RecurringRuleService,
  RecurringTransactionRule,
} from '@data-access-transaction';
import { CurrencyService } from '@currency';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';

describe('SettingsRecurringSectionComponent', () => {
  let mockRulesSignal: ReturnType<typeof signal<RecurringTransactionRule[]>>;
  let mockTotalAmountSignal: ReturnType<typeof signal<number>>;

  let mockRecurringService: {
    getRulesAsync: ReturnType<typeof vi.fn>;
    rules: unknown;
    totalMonthlyAmount: unknown;
    addRuleAsync: ReturnType<typeof vi.fn>;
    updateRuleAsync: ReturnType<typeof vi.fn>;
    deleteRuleAsync: ReturnType<typeof vi.fn>;
    toggleRuleActiveAsync: ReturnType<typeof vi.fn>;
  };

  const sampleRules: RecurringTransactionRule[] = [
    {
      id: 'rule-rent',
      amount: 2500,
      categoryId: 'housing',
      accountId: 'default',
      comment: 'Czynsz za mieszkanie',
      dayOfMonth: 10,
      startDate: '2026-01-01',
      lastGeneratedMonth: '2026-11',
      isActive: true,
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
    {
      id: 'rule-spotify',
      amount: 30,
      categoryId: 'entertainment',
      accountId: 'default',
      comment: 'Spotify',
      dayOfMonth: 1,
      startDate: '2026-01-01',
      lastGeneratedMonth: '2026-11',
      isActive: false,
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
    {
      id: 'rule-salary',
      amount: 5000,
      categoryId: 'salary',
      accountId: 'default',
      comment: 'Pensja',
      dayOfMonth: 10,
      startDate: '2026-01-01',
      lastGeneratedMonth: '2026-11',
      isActive: true,
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
    {
      id: 'rule-bonus',
      amount: 300,
      categoryId: 'salary',
      accountId: 'default',
      comment: 'Premia wstrzymana',
      dayOfMonth: 25,
      startDate: '2026-01-01',
      lastGeneratedMonth: '2026-11',
      isActive: false,
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
  ];

  beforeEach(() => {
    mockRulesSignal = signal([...sampleRules]);
    mockTotalAmountSignal = signal(2500);

    mockRecurringService = {
      getRulesAsync: vi.fn().mockResolvedValue(sampleRules),
      rules: mockRulesSignal.asReadonly(),
      totalMonthlyAmount: mockTotalAmountSignal.asReadonly(),
      addRuleAsync: vi.fn().mockResolvedValue(sampleRules[0]),
      updateRuleAsync: vi.fn().mockResolvedValue(sampleRules[0]),
      deleteRuleAsync: vi.fn().mockResolvedValue(undefined),
      toggleRuleActiveAsync: vi.fn().mockResolvedValue(undefined),
    };
  });

  const renderComponent = async () => {
    return render(SettingsRecurringSectionComponent, {
      providers: [
        { provide: RecurringRuleService, useValue: mockRecurringService },
        {
          provide: CategoryService,
          useValue: {
            categoryMap: signal({
              housing: {
                id: 'housing',
                name: 'Mieszkanie',
                colorHex: '#3b82f6',
                icon: 'home',
                transactionType: 'expense',
              },
              entertainment: {
                id: 'entertainment',
                name: 'Rozrywka',
                colorHex: '#ec4899',
                icon: 'movie',
                transactionType: 'expense',
              },
              salary: {
                id: 'salary',
                name: 'Wynagrodzenie',
                colorHex: '#16a34a',
                icon: 'payments',
                transactionType: 'income',
              },
            }).asReadonly(),
            getCategoriesAsync: vi.fn().mockResolvedValue([
              {
                id: 'housing',
                name: 'Mieszkanie',
                colorHex: '#3b82f6',
                icon: 'home',
                transactionType: 'expense',
              },
              {
                id: 'entertainment',
                name: 'Rozrywka',
                colorHex: '#ec4899',
                icon: 'movie',
                transactionType: 'expense',
              },
              {
                id: 'salary',
                name: 'Wynagrodzenie',
                colorHex: '#16a34a',
                icon: 'payments',
                transactionType: 'income',
              },
            ]),
          },
        },
        {
          provide: CurrencyService,
          useValue: {
            format: (amount: number) => `${amount.toFixed(2)} zł`,
          },
        },
        { provide: MatDialog, useValue: { open: vi.fn() } },
        { provide: MatSnackBar, useValue: { open: vi.fn() } },
      ],
    });
  };

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should render recurring transactions title, signed/colored amounts, and split monthly totals for active rules', async () => {
    await renderComponent();

    expect(screen.getByTestId('settings-recurring-section')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Transakcje cykliczne' })).toBeInTheDocument();
    expect(screen.getByText('Czynsz za mieszkanie')).toBeInTheDocument();
    expect(screen.getByText('Spotify')).toBeInTheDocument();
    expect(screen.getByText('Pensja')).toBeInTheDocument();
    expect(screen.getByText('Premia wstrzymana')).toBeInTheDocument();

    expect(screen.getByTestId('recurring-total-expenses')).toHaveTextContent('-2500.00 zł');
    expect(screen.getByTestId('recurring-total-income')).toHaveTextContent('5000.00 zł');
    expect(screen.getByTestId('recurring-total-income')).toHaveClass(
      'recurring-section__summary-amount--income',
    );

    const itemAmounts = screen.getAllByTestId('recurring-item-amount');
    expect(itemAmounts[0]).toHaveTextContent('-2500.00 zł');
    expect(itemAmounts[0]).not.toHaveClass('recurring-item__amount--income');
    expect(itemAmounts[1]).toHaveTextContent('-30.00 zł');
    expect(itemAmounts[2]).toHaveTextContent('5000.00 zł');
    expect(itemAmounts[2]).toHaveClass('recurring-item__amount--income');
    expect(itemAmounts[3]).toHaveTextContent('300.00 zł');
    expect(itemAmounts[3]).toHaveClass('recurring-item__amount--income');
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should toggle active status when switch is clicked', async () => {
    const user = userEvent.setup();
    await renderComponent();

    const toggles = screen.getAllByRole('switch');
    expect(toggles.length).toBe(4);

    await user.click(toggles[0]);
    expect(mockRecurringService.toggleRuleActiveAsync).toHaveBeenCalledWith('rule-rent');
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should call deleteRuleAsync when delete button is clicked', async () => {
    const user = userEvent.setup();
    await renderComponent();

    const deleteBtns = screen.getAllByTestId('recurring-item-delete');
    await user.click(deleteBtns[0]);

    expect(mockRecurringService.deleteRuleAsync).toHaveBeenCalledWith('rule-rent');
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should show empty state when there are no rules', async () => {
    mockRulesSignal.set([]);
    mockTotalAmountSignal.set(0);

    await renderComponent();

    expect(screen.getByTestId('recurring-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('recurring-list')).not.toBeInTheDocument();
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should show only income summary row when only income rules exist', async () => {
    mockRulesSignal.set([sampleRules[2]]);

    await renderComponent();

    expect(screen.queryByTestId('recurring-total-expenses')).not.toBeInTheDocument();
    expect(screen.getByTestId('recurring-total-income')).toHaveTextContent('5000.00 zł');
  });
});
