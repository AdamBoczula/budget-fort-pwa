import { computed, inject, resource, Service } from '@angular/core';
import { injectSyncVersion } from '@data-access-sync';
import { domainErr, domainOk, toPersistenceError, type DomainResult } from 'local-db';
import { Category } from '../model/category.type';
import {
  validateAndNormalizeCategoryInput,
  validateAndNormalizeCategoryUpdate,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from '../validation/domain-validators';
import { CategoryStore } from './category-store';

@Service()
export class CategoryService {
  private readonly categoryStore = inject(CategoryStore);
  private readonly syncVersion = injectSyncVersion();

  /** Single Source of Truth for categories, reloading automatically on Cloud Sync. */
  public readonly categoriesResource = resource<Category[], number>({
    params: () => this.syncVersion(),
    loader: async () => this.categoryStore.getCategoriesAsync(),
  });

  public readonly categories = computed<Category[]>(() => this.categoriesResource.value() ?? []);

  public readonly visibleCategories = computed<Category[]>(() =>
    this.categories().filter(
      (category) => !category.isHidden && category.transactionType !== 'income',
    ),
  );

  public readonly expenseCategories = computed<Category[]>(() =>
    this.categories().filter(
      (category) => !category.isHidden && (category.transactionType ?? 'expense') === 'expense',
    ),
  );

  public readonly incomeCategories = computed<Category[]>(() =>
    this.categories().filter((category) => category.transactionType === 'income'),
  );

  public readonly categoryMap = computed<Record<string, Category>>(() => {
    const map: Record<string, Category> = {};
    for (const cat of this.categories()) {
      map[cat.id] = cat;
    }
    return map;
  });

  public readonly loading = computed<boolean>(() =>
    ['loading', 'reloading'].includes(this.categoriesResource.status()),
  );

  public readonly error = computed<unknown>(() => this.categoriesResource.error());

  public reload(): void {
    this.categoriesResource.reload();
  }

  public async getCategoriesAsync(): Promise<Category[]> {
    return this.categoryStore.getCategoriesAsync();
  }

  public async getVisibleCategoriesAsync(): Promise<Category[]> {
    const categories = await this.categoryStore.getCategoriesAsync();
    return categories.filter(
      (category) => !category.isHidden && category.transactionType !== 'income',
    );
  }

  public async seedCategoriesIfEmpty(categories: ReadonlyArray<Category>): Promise<boolean> {
    const seeded = await this.categoryStore.seedCategoriesIfEmpty(categories);
    if (seeded) {
      this.categoriesResource.set([...categories].sort((a, b) => a.sortOrder - b.sortOrder));
    }
    return seeded;
  }

  /* ---- CRUD ---- */

  public async createCategoryAsync(category: Category): Promise<Category> {
    const saved = await this.categoryStore.createCategoryAsync(category);
    this.applyOrReload((list) =>
      [...list.filter((c) => c.id !== saved.id), saved].sort((a, b) => a.sortOrder - b.sortOrder),
    );
    return saved;
  }

  public async updateCategoryAsync(category: Category): Promise<Category> {
    const saved = await this.categoryStore.updateCategoryAsync(category);
    this.applyOrReload((list) =>
      list.map((c) => (c.id === saved.id ? saved : c)).sort((a, b) => a.sortOrder - b.sortOrder),
    );
    return saved;
  }

  public async deleteCategoryAsync(id: string): Promise<void> {
    await this.categoryStore.deleteCategoryAsync(id);
    this.applyOrReload((list) => list.filter((c) => c.id !== id));
  }

  public async reorderCategoriesAsync(categories: Category[]): Promise<void> {
    await this.categoryStore.reorderCategoriesAsync(categories);
    this.categoriesResource.set([...categories].sort((a, b) => a.sortOrder - b.sortOrder));
  }

  /**
   * Validates, normalizes, and persists a new category, returning a typed DomainResult.
   */
  public async createCategory(input: CreateCategoryInput): Promise<DomainResult<Category>> {
    try {
      const existing = await this.categoryStore.getCategoriesAsync();
      const validated = validateAndNormalizeCategoryInput(input, existing);
      if (!validated.ok) {
        return validated;
      }

      const saved = await this.categoryStore.createCategoryAsync(validated.data);
      this.applyOrReload((list) =>
        [...list.filter((c) => c.id !== saved.id), saved].sort((a, b) => a.sortOrder - b.sortOrder),
      );
      return domainOk(saved);
    } catch (error) {
      return toPersistenceError(error, 'Failed to create category.');
    }
  }

  /**
   * Validates, normalizes, and updates an existing category, returning a typed DomainResult.
   */
  public async updateCategory(input: UpdateCategoryInput): Promise<DomainResult<Category>> {
    try {
      const existing = await this.categoryStore.getCategoriesAsync();
      const validated = validateAndNormalizeCategoryUpdate(input, existing);
      if (!validated.ok) {
        return validated;
      }

      const saved = await this.categoryStore.updateCategoryAsync(validated.data);
      this.applyOrReload((list) =>
        list.map((c) => (c.id === saved.id ? saved : c)).sort((a, b) => a.sortOrder - b.sortOrder),
      );
      return domainOk(saved);
    } catch (error) {
      return toPersistenceError(error, 'Failed to update category.');
    }
  }

  /**
   * Deletes a category by ID and returns a typed DomainResult.
   */
  public async deleteCategory(id: string): Promise<DomainResult<{ id: string }>> {
    const trimmedId = typeof id === 'string' ? id.trim() : '';
    if (!trimmedId) {
      return domainErr('VALIDATION_ERROR', 'Category ID is required.', { field: 'id' });
    }

    try {
      await this.categoryStore.deleteCategoryAsync(trimmedId);
      this.applyOrReload((list) => list.filter((c) => c.id !== trimmedId));
      return domainOk({ id: trimmedId });
    } catch (error) {
      return toPersistenceError(error, 'Failed to delete category.');
    }
  }

  private applyOrReload(updater: (current: Category[]) => Category[]): void {
    const status = this.categoriesResource.status();
    if (status === 'resolved' || status === 'local') {
      this.categoriesResource.update((current) => updater(current ?? []));
      return;
    }
    this.categoriesResource.reload();
  }
}
