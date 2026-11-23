// spec: docs/specs/budget/poprawa-ux-ui-mvp.md
// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { Component, DestroyRef, DOCUMENT, inject, LOCALE_ID, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

type BottomNavItem = {
  label: string;
  icon: string;
  route: string;
};

const SECONDARY_ROUTES = new Set(['/dashboard', '/budget', '/settings']);

function normalizePathname(url: string): string {
  return (url.split('#')[0] ?? '').split('?')[0] ?? '';
}

@Component({
  selector: 'transaction-bottom-nav',
  imports: [MatIconModule],
  template: `
    <nav
      class="bottom-nav"
      aria-label="Dolna nawigacja mobilna"
      data-testid="transaction-bottom-nav"
    >
      @for (item of items; track item.route) {
        <a
          class="bottom-nav__item"
          [class.bottom-nav__item--active]="isActive(item.route)"
          [attr.href]="item.route"
          [attr.aria-current]="isActive(item.route) ? 'page' : null"
          (click)="onItemClick($event, item.route)"
        >
          <span class="bottom-nav__pill">
            <mat-icon class="bottom-nav__icon">{{ item.icon }}</mat-icon>
          </span>
          <span class="bottom-nav__label">{{ item.label }}</span>
        </a>
      }
    </nav>
  `,
  styleUrl: './transaction-bottom-nav.component.scss',
})
export class TransactionBottomNavComponent {
  private readonly localeId = inject(LOCALE_ID);
  private readonly router = inject(Router, { optional: true });
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly currentUrl = signal<string>(this.router?.url ?? '');
  protected readonly items: ReadonlyArray<BottomNavItem> = this.createItems();

  constructor() {
    this.router?.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects);
      });
  }

  protected isActive(route: string): boolean {
    const path = normalizePathname(this.currentUrl());
    return path === route || path.startsWith(`${route}/`);
  }

  protected onItemClick(event: MouseEvent, route: string): void {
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
      const currentPath = normalizePathname(this.router.url);
      if (currentPath === route) {
        return;
      }
      const replaceUrl = SECONDARY_ROUTES.has(currentPath) && SECONDARY_ROUTES.has(route);
      void this.router.navigate([route], { replaceUrl });
    }
  }

  private createItems(): ReadonlyArray<BottomNavItem> {
    const isEn = this.localeId.startsWith('en');

    return [
      {
        label: isEn ? 'Home' : 'Start',
        icon: 'home',
        route: '/home',
      },
      {
        label: isEn ? 'Analytics' : 'Analiza',
        icon: 'donut_large',
        route: '/dashboard',
      },
      {
        label: isEn ? 'Budget' : 'Budżet',
        icon: 'account_balance_wallet',
        route: '/budget',
      },
      {
        label: isEn ? 'Settings' : 'Ustawienia',
        icon: 'tune',
        route: '/settings',
      },
    ];
  }
}
