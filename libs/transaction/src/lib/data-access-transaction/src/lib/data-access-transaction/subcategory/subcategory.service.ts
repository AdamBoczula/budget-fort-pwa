import { inject, Service, signal } from '@angular/core';
import { Subcategory } from '../model/subcategory.type';
import { SubcategoryStore } from './subcategory-store';

@Service()
export class SubcategoryService {
  private readonly subcategoryStore = inject(SubcategoryStore);
  private readonly _revision = signal(0);

  /** Incremented after mutations so view-local subcategory resources can reload reactively. */
  public readonly revision = this._revision.asReadonly();

  public async getSubcategoriesAsync(categoryId: string): Promise<Subcategory[]> {
    const subcategories = await this.subcategoryStore.getSubcategoriesAsync(categoryId);
    return this.normalize(subcategories);
  }

  public async upsertSubcategoryAsync(categoryId: string, name: string): Promise<void> {
    if (!name.trim()) {
      return;
    }
    await this.subcategoryStore.upsertSubcategoryAsync({
      id: crypto.randomUUID(),
      categoryId,
      name: name.trim(),
    });
    this._revision.update((v) => v + 1);
  }

  /* ---- CRUD ---- */

  /** Update a subcategory (e.g. rename). */
  public async updateSubcategoryAsync(subcategory: Subcategory): Promise<void> {
    await this.subcategoryStore.updateSubcategoryAsync(subcategory);
    this._revision.update((v) => v + 1);
  }

  /** Delete a subcategory by its primary key. */
  public async deleteSubcategoryAsync(id: string): Promise<void> {
    await this.subcategoryStore.deleteSubcategoryAsync(id);
    this._revision.update((v) => v + 1);
  }

  private normalize(subcategories: Subcategory[]): Subcategory[] {
    const seen = new Set<string>();
    return subcategories.filter((sub) => {
      const key = `${sub.categoryId}|${sub.name.toLowerCase()}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }
}
