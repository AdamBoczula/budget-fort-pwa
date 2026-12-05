import { Component, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { Subcategory } from '@data-access-transaction';
import { TransactionSubcategoryFieldComponent } from './transaction-subcategory-field';

@Component({
  selector: 'transaction-subcategory-field-host',
  imports: [TransactionSubcategoryFieldComponent],
  template: `
    <transaction-subcategory-field
      [field]="tree.subcategory"
      [quickSubcategories]="quickSubcategories()"
      [filteredSubcategories]="filteredSubcategories()"
      [selectedSubcategory]="model().subcategory"
      (chipSelect)="onChipSelect($event)"
    />
  `,
})
class SubcategoryFieldHostComponent {
  readonly model = signal({ subcategory: '' });
  readonly tree = form(this.model);
  readonly quickSubcategories = signal<Subcategory[]>([]);
  readonly filteredSubcategories = signal<Subcategory[]>([]);
  readonly onChipSelect = vi.fn();
}

describe('TransactionSubcategoryFieldComponent', () => {
  const subcategories: Subcategory[] = [
    { id: 's1', categoryId: 'food', name: 'Biedronka' },
    { id: 's2', categoryId: 'food', name: 'Lidl' },
  ];

  it('should hide chips container when quickSubcategories is empty', async () => {
    await render(SubcategoryFieldHostComponent);

    expect(screen.queryByRole('group', { name: /Szybki wybór podkategorii/i })).toBeNull();
    expect(screen.getByLabelText('Podkategoria (opcjonalna)')).toBeInTheDocument();
  });

  it('should highlight active chip and emit chipSelect on click', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(SubcategoryFieldHostComponent);
    const host = fixture.componentInstance;
    host.model.set({ subcategory: 'Biedronka' });
    host.quickSubcategories.set(subcategories);
    host.filteredSubcategories.set(subcategories);
    fixture.detectChanges();

    const biedronkaBtn = screen.getByRole('button', { name: 'Biedronka' });
    const lidlBtn = screen.getByRole('button', { name: 'Lidl' });
    expect(biedronkaBtn).toHaveClass('subcategory-chip--active');
    expect(lidlBtn).not.toHaveClass('subcategory-chip--active');

    await user.click(lidlBtn);
    expect(host.onChipSelect).toHaveBeenCalledWith('Lidl');
  });

  it('should sync input with Signal Forms FieldTree and select autocomplete option', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(SubcategoryFieldHostComponent);
    const host = fixture.componentInstance;
    host.quickSubcategories.set(subcategories);
    host.filteredSubcategories.set(subcategories);
    fixture.detectChanges();

    const input = screen.getByLabelText('Podkategoria (opcjonalna)');
    await user.click(input);
    const option = await screen.findByRole('option', { name: 'Lidl' });
    await user.click(option);

    expect(host.model().subcategory).toBe('Lidl');
  });
});
