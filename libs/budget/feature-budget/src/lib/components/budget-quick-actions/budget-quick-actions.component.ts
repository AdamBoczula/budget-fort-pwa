// spec: docs/specs/budget/planowanie-budzetu.md
// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { Component, DOCUMENT, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';

@Component({
  selector: 'budget-quick-actions',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <div class="quick-actions">
      <a
        mat-stroked-button
        href="/home"
        class="quick-actions__btn"
        (click)="onNavigate($event, '/home')"
      >
        <mat-icon>add_circle</mat-icon>
        Dodaj transakcję
      </a>
      <a
        mat-stroked-button
        href="/dashboard"
        class="quick-actions__btn"
        (click)="onNavigate($event, '/dashboard')"
      >
        <mat-icon>dashboard</mat-icon>
        Dashboard
      </a>
    </div>
  `,
  styleUrl: './budget-quick-actions.component.scss',
})
export class BudgetQuickActionsComponent {
  private readonly router = inject(Router, { optional: true });
  private readonly doc = inject(DOCUMENT);

  protected onNavigate(event: MouseEvent, route: string): void {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }

    event.preventDefault();

    const navEvent = new CustomEvent('bf:navigate-tab', {
      cancelable: true,
      detail: { route },
    });
    this.doc.dispatchEvent(navEvent);

    if (!navEvent.defaultPrevented && this.router) {
      void this.router.navigate([route], { replaceUrl: true });
    }
  }
}
