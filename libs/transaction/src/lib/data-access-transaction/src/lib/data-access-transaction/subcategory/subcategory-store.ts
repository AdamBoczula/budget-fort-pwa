import { inject, Service } from '@angular/core';
import { LocalDbService, SUBCATEGORY_DB_TOKEN, type Table } from 'local-db';
import { Subcategory } from '../model/subcategory.type';

@Service()
export class SubcategoryStore {
  private readonly localDbService = inject(LocalDbService);

  private get subcategoriesTable(): Table<Subcategory, string> {
    return this.localDbService.getTable<Subcategory, string>(SUBCATEGORY_DB_TOKEN);
  }

  public async getSubcategoriesAsync(categoryId: string): Promise<Subcategory[]> {
    return this.subcategoriesTable.where('categoryId').equals(categoryId).sortBy('name');
  }

  public async addSubcategoryAsync(subcategory: Subcategory): Promise<Subcategory> {
    await this.subcategoriesTable.add(subcategory);
    return subcategory;
  }

  public async upsertSubcategoryAsync(subcategory: Subcategory): Promise<Subcategory> {
    const existing = await this.subcategoriesTable
      .where({ categoryId: subcategory.categoryId, name: subcategory.name })
      .first();

    if (!existing) {
      await this.subcategoriesTable.add(subcategory);
    }

    return subcategory;
  }

  public async seedSubcategoriesIfEmpty(
    subcategories: ReadonlyArray<{ categoryId: string; name: string }>,
  ): Promise<void> {
    const count = await this.subcategoriesTable.count();

    if (count > 0 || subcategories.length === 0) {
      return;
    }

    const now = new Date().toISOString();
    const records = subcategories.map((sub) => ({
      id: crypto.randomUUID(),
      categoryId: sub.categoryId,
      name: sub.name,
      createdAt: now,
      updatedAt: now,
    }));

    await this.subcategoriesTable.bulkPut(records);
  }

  /* ---- CRUD ---- */

  /** Update a subcategory (e.g. rename). Uses put() for full replacement. */
  public async updateSubcategoryAsync(subcategory: Subcategory): Promise<void> {
    await this.subcategoriesTable.put(subcategory);
  }

  /** Delete a subcategory by its primary key. */
  public async deleteSubcategoryAsync(id: string): Promise<void> {
    await this.subcategoriesTable.delete(id);
  }
}
