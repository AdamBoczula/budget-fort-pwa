import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SyncState } from '@data-access-sync';
import { Category } from '../model/category.type';
import { CategoryService } from './category.service';
import { CategoryStore } from './category-store';

describe('CategoryService', () => {
  let service: CategoryService;
  let syncVersionSignal: ReturnType<typeof signal<number>>;

  const mockCategories: Category[] = [
    {
      id: 'food',
      name: 'Jedzenie',
      colorHex: '#16A34A',
      icon: 'restaurant',
      sortOrder: 10,
      isHidden: false,
      createdAt: '2026-08-01T00:00:00.000Z',
      updatedAt: '2026-08-01T00:00:00.000Z',
    },
    {
      id: 'income',
      name: 'Zarobek',
      colorHex: '#10B981',
      icon: 'savings',
      sortOrder: 5,
      isHidden: false,
      transactionType: 'income',
      createdAt: '2026-08-01T00:00:00.000Z',
      updatedAt: '2026-08-01T00:00:00.000Z',
    },
    {
      id: 'hidden',
      name: 'Hidden Category',
      colorHex: '#000',
      icon: 'block',
      sortOrder: 999,
      isHidden: true,
      createdAt: '2026-08-01T00:00:00.000Z',
      updatedAt: '2026-08-01T00:00:00.000Z',
    },
  ];

  let categoryStoreMock: {
    getCategoriesAsync: ReturnType<typeof vi.fn>;
    seedCategoriesIfEmpty: ReturnType<typeof vi.fn>;
    createCategoryAsync: ReturnType<typeof vi.fn>;
    updateCategoryAsync: ReturnType<typeof vi.fn>;
    deleteCategoryAsync: ReturnType<typeof vi.fn>;
    reorderCategoriesAsync: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    syncVersionSignal = signal(0);
    categoryStoreMock = {
      getCategoriesAsync: vi.fn().mockResolvedValue([...mockCategories]),
      seedCategoriesIfEmpty: vi.fn().mockResolvedValue(false),
      createCategoryAsync: vi.fn(async (cat: Category) => cat),
      updateCategoryAsync: vi.fn(async (cat: Category) => cat),
      deleteCategoryAsync: vi.fn().mockResolvedValue(undefined),
      reorderCategoriesAsync: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      providers: [
        CategoryService,
        { provide: CategoryStore, useValue: categoryStoreMock },
        { provide: SyncState, useValue: { syncVersion: syncVersionSignal.asReadonly() } },
      ],
    });
    service = TestBed.inject(CategoryService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should load categories via categoriesResource and compute derived views', async () => {
    await vi.waitFor(() => {
      expect(service.categoriesResource.status()).toBe('resolved');
    });

    expect(service.categories().length).toBe(3);
    expect(service.visibleCategories().map((c) => c.id)).toEqual(['food']);
    expect(service.expenseCategories().map((c) => c.id)).toEqual(['food']);
    expect(service.incomeCategories().map((c) => c.id)).toEqual(['income']);
    expect(service.categoryMap()['food']?.name).toBe('Jedzenie');
    expect(service.loading()).toBe(false);
  });

  it('should return all categories and visible categories via async helpers', async () => {
    const all = await service.getCategoriesAsync();
    expect(all.length).toBe(3);

    const visible = await service.getVisibleCategoriesAsync();
    expect(visible.length).toBe(1);
    expect(visible[0].id).toBe('food');
  });

  it('should reload categoriesResource when SyncState.syncVersion increments', async () => {
    await vi.waitFor(() => {
      expect(service.categoriesResource.status()).toBe('resolved');
    });
    expect(categoryStoreMock.getCategoriesAsync).toHaveBeenCalledTimes(1);

    const syncedCat: Category = {
      ...mockCategories[0],
      id: 'synced',
      name: 'Zsynchronizowana',
    };
    categoryStoreMock.getCategoriesAsync.mockResolvedValueOnce([...mockCategories, syncedCat]);

    syncVersionSignal.update((v) => v + 1);
    TestBed.tick();

    await vi.waitFor(() => {
      expect(categoryStoreMock.getCategoriesAsync).toHaveBeenCalledTimes(2);
      expect(service.categoriesResource.status()).toBe('resolved');
    });
    expect(service.categories().some((c) => c.id === 'synced')).toBe(true);
  });

  it('should create a category and update resource in memory sorted by sortOrder', async () => {
    await vi.waitFor(() => {
      expect(service.categoriesResource.status()).toBe('resolved');
    });

    const newCat: Category = {
      id: 'new-cat',
      name: 'Nowa',
      colorHex: '#000',
      icon: 'star',
      sortOrder: 1,
      isHidden: false,
      createdAt: '2026-08-01T00:00:00.000Z',
      updatedAt: '2026-08-01T00:00:00.000Z',
    };
    const saved = await service.createCategoryAsync(newCat);

    expect(saved).toEqual(newCat);
    expect(categoryStoreMock.createCategoryAsync).toHaveBeenCalledWith(newCat);
    expect(service.categories()[0].id).toBe('new-cat');
  });

  it('should update a category and reflect changes immediately', async () => {
    await vi.waitFor(() => {
      expect(service.categoriesResource.status()).toBe('resolved');
    });

    const updated: Category = { ...mockCategories[0], name: 'Zmieniona' };
    const saved = await service.updateCategoryAsync(updated);

    expect(saved.name).toBe('Zmieniona');
    expect(service.categoryMap()['food']?.name).toBe('Zmieniona');
  });

  it('should delete a category and remove it from signal state', async () => {
    await vi.waitFor(() => {
      expect(service.categoriesResource.status()).toBe('resolved');
    });

    await service.deleteCategoryAsync('food');
    expect(categoryStoreMock.deleteCategoryAsync).toHaveBeenCalledWith('food');
    expect(service.categoryMap()['food']).toBeUndefined();
  });

  it('should reorder categories and update signal state', async () => {
    await vi.waitFor(() => {
      expect(service.categoriesResource.status()).toBe('resolved');
    });

    const reordered = [
      { ...mockCategories[2], sortOrder: 1 },
      { ...mockCategories[0], sortOrder: 2 },
      { ...mockCategories[1], sortOrder: 3 },
    ];
    await service.reorderCategoriesAsync(reordered);

    expect(categoryStoreMock.reorderCategoriesAsync).toHaveBeenCalledWith(reordered);
    expect(service.categories().map((c) => c.id)).toEqual(['hidden', 'food', 'income']);
  });

  it('should populate categories signal when seedCategoriesIfEmpty seeds an initially empty resource', async () => {
    categoryStoreMock.getCategoriesAsync.mockResolvedValueOnce([]);
    service.reload();
    TestBed.tick();

    await vi.waitFor(() => {
      expect(service.categoriesResource.status()).toBe('resolved');
    });
    expect(service.categories()).toEqual([]);

    categoryStoreMock.seedCategoriesIfEmpty.mockResolvedValueOnce(true);
    const seeded = await service.seedCategoriesIfEmpty(mockCategories);

    expect(seeded).toBe(true);
    expect(service.categories().map((c) => c.id)).toEqual(['income', 'food', 'hidden']);
  });

  it('should validate, create, and return DomainResult on createCategory', async () => {
    await vi.waitFor(() => {
      expect(service.categoriesResource.status()).toBe('resolved');
    });

    const dup = await service.createCategory({ name: 'jedzenie' });
    expect(dup).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'DUPLICATE_CATEGORY', field: 'name' }),
    });
    expect(categoryStoreMock.createCategoryAsync).not.toHaveBeenCalled();

    const invalidColor = await service.createCategory({ name: 'Sport', colorHex: 'blue' });
    expect(invalidColor).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'colorHex' }),
    });

    const created = await service.createCategory({
      name: 'Sport',
      transactionType: 'expense',
      colorHex: '#2563EB',
      icon: 'fitness_center',
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.data.name).toBe('Sport');
      expect(service.categoryMap()[created.data.id]?.name).toBe('Sport');
    }

    categoryStoreMock.createCategoryAsync.mockRejectedValueOnce(new Error('Disk full'));
    const err = await service.createCategory({ name: 'Książki' });
    expect(err).toEqual({
      ok: false,
      error: { code: 'PERSISTENCE_ERROR', message: 'Disk full' },
    });
  });

  it('should update and delete categories with typed DomainResult', async () => {
    await vi.waitFor(() => {
      expect(service.categoriesResource.status()).toBe('resolved');
    });

    const updated = await service.updateCategory({ id: 'food', name: 'Żywność' });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.data.name).toBe('Żywność');
      expect(service.categoryMap()['food']?.name).toBe('Żywność');
    }

    const emptyId = await service.deleteCategory(' ');
    expect(emptyId.ok).toBe(false);

    const deleted = await service.deleteCategory('food');
    expect(deleted).toEqual({ ok: true, data: { id: 'food' } });
    expect(service.categoryMap()['food']).toBeUndefined();
  });
});
