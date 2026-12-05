import { inject, Service } from '@angular/core';
import { SyncQueueService } from '@data-access-sync';
import { CATEGORY_DB_TOKEN, LocalDbService, type Table } from 'local-db';
import { Category } from '../model/category.type';

@Service()
export class CategoryStore {
  private readonly localDbService = inject(LocalDbService);
  private readonly syncQueue = inject(SyncQueueService, { optional: true });

  private get categoriesTable(): Table<Category, string> {
    return this.localDbService.getTable<Category, string>(CATEGORY_DB_TOKEN);
  }

  public async getCategoriesAsync(): Promise<Category[]> {
    return this.categoriesTable.orderBy('sortOrder').toArray();
  }

  public async seedCategoriesIfEmpty(categories: ReadonlyArray<Category>): Promise<boolean> {
    const count = await this.categoriesTable.count();

    if (count > 0 || categories.length === 0) {
      return false;
    }

    await this.categoriesTable.bulkPut([...categories]);
    return true;
  }

  /* ---- CRUD ---- */

  /** Upsert a single category (create or full update). */
  public async updateCategoryAsync(category: Category): Promise<Category> {
    category.updatedAt = category.updatedAt || new Date().toISOString();
    await this.categoriesTable.put(category);
    await this.syncQueue?.enqueue(
      'category',
      category.id,
      'upsert',
      category as unknown as Record<string, unknown>,
    );
    return category;
  }

  /** Delete a category by its primary key. */
  public async deleteCategoryAsync(id: string): Promise<void> {
    await this.categoriesTable.delete(id);
    await this.syncQueue?.enqueue('category', id, 'delete', null);
  }

  /** Add a new category. */
  public async createCategoryAsync(category: Category): Promise<Category> {
    category.updatedAt = category.updatedAt || new Date().toISOString();
    await this.categoriesTable.put(category);
    await this.syncQueue?.enqueue(
      'category',
      category.id,
      'upsert',
      category as unknown as Record<string, unknown>,
    );
    return category;
  }

  /**
   * Reorder categories by bulk-updating their sortOrder values.
   * Expects the full array of categories (all visible + hidden) in the new order.
   */
  public async reorderCategoriesAsync(categories: Category[]): Promise<void> {
    await this.categoriesTable.bulkPut(categories);
  }
}
