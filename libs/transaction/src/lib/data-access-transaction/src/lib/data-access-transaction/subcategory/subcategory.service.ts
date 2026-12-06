import { inject, Service, signal } from '@angular/core';
import { domainErr, domainOk, toPersistenceError, type DomainResult } from 'local-db';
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

  public async upsertSubcategoryAsync(
    categoryId: string,
    name: string,
  ): Promise<DomainResult<Subcategory>> {
    const trimmedCategoryId = typeof categoryId === 'string' ? categoryId.trim() : '';
    if (!trimmedCategoryId) {
      return domainErr('VALIDATION_ERROR', 'Category ID is required.', { field: 'categoryId' });
    }

    const trimmedName = typeof name === 'string' ? name.trim() : '';
    if (!trimmedName) {
      return domainErr('VALIDATION_ERROR', 'Subcategory name must not be empty.', {
        field: 'name',
      });
    }

    const sub: Subcategory = {
      id: crypto.randomUUID(),
      categoryId: trimmedCategoryId,
      name: trimmedName,
    };

    try {
      const saved = await this.subcategoryStore.upsertSubcategoryAsync(sub);
      this._revision.update((v) => v + 1);
      return domainOk(saved ?? sub);
    } catch (error) {
      return toPersistenceError(error, 'Failed to save subcategory.');
    }
  }

  /* ---- CRUD ---- */

  /** Update a subcategory (e.g. rename). */
  public async updateSubcategoryAsync(
    subcategory: Subcategory,
  ): Promise<DomainResult<Subcategory>> {
    const trimmedId = typeof subcategory.id === 'string' ? subcategory.id.trim() : '';
    if (!trimmedId) {
      return domainErr('VALIDATION_ERROR', 'Subcategory ID is required.', { field: 'id' });
    }

    const trimmedName = typeof subcategory.name === 'string' ? subcategory.name.trim() : '';
    if (!trimmedName) {
      return domainErr('VALIDATION_ERROR', 'Subcategory name must not be empty.', {
        field: 'name',
      });
    }

    const normalized: Subcategory = {
      ...subcategory,
      id: trimmedId,
      name: trimmedName,
    };

    try {
      await this.subcategoryStore.updateSubcategoryAsync(normalized);
      this._revision.update((v) => v + 1);
      return domainOk(normalized);
    } catch (error) {
      return toPersistenceError(error, 'Failed to update subcategory.');
    }
  }

  /** Delete a subcategory by its primary key. */
  public async deleteSubcategoryAsync(id: string): Promise<DomainResult<{ id: string }>> {
    const trimmedId = typeof id === 'string' ? id.trim() : '';
    if (!trimmedId) {
      return domainErr('VALIDATION_ERROR', 'Subcategory ID is required.', { field: 'id' });
    }

    try {
      await this.subcategoryStore.deleteSubcategoryAsync(trimmedId);
      this._revision.update((v) => v + 1);
      return domainOk({ id: trimmedId });
    } catch (error) {
      return toPersistenceError(error, 'Failed to delete subcategory.');
    }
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
