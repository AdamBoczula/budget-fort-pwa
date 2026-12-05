import { computed, inject, resource, Service } from '@angular/core';
import { injectSyncVersion } from '@data-access-sync';
import { Category } from '../model/category.type';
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

  private applyOrReload(updater: (current: Category[]) => Category[]): void {
    const status = this.categoriesResource.status();
    if (status === 'resolved' || status === 'local') {
      this.categoriesResource.update((current) => updater(current ?? []));
      return;
    }
    this.categoriesResource.reload();
  }
}
