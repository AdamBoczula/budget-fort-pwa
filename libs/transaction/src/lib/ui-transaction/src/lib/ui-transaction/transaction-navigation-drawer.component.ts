// spec: docs/qa/2026-10-21-ui-ux-audit.md
// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { CommonModule } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  LOCALE_ID,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { NavigationEnd, Router } from '@angular/router';
import { AuthService } from '@data-access-auth';
import { filter } from 'rxjs';
import { getUserAvatarInitials } from './avatar-utils';

export type TransactionThemeId = 'azure-blue' | 'rose-red' | 'magenta-violet' | 'cyan-orange';

export type TransactionThemeOption = {
  id: TransactionThemeId;
  label: string;
};

type MenuItem = {
  label: string;
  icon: string;
  route: string;
};

const SECONDARY_ROUTES = new Set(['/dashboard', '/budget', '/settings']);

function normalizePathname(url: string): string {
  return (url.split('#')[0] ?? '').split('?')[0] ?? '';
}

@Component({
  selector: 'transaction-navigation-drawer',
  imports: [CommonModule, MatListModule, MatButtonModule, MatIconModule],
  template: `
    <div class="header">
      <h2 i18n="@@navigation.title">Nawigacja</h2>
      <button
        type="button"
        matIconButton
        i18n-aria-label="@@navigation.closeAria"
        aria-label="Zamknij nawigacje"
        (click)="requestClose()"
      >
        <mat-icon>close</mat-icon>
      </button>
    </div>

    <mat-nav-list class="nav-list">
      @for (item of menuItems; track item.route) {
        <a
          mat-list-item
          [attr.href]="item.route"
          [class.active-link]="isActive(item.route)"
          [class.active]="isActive(item.route)"
          (click)="onNavItemClick($event, item.route)"
        >
          <mat-icon matListItemIcon>{{ item.icon }}</mat-icon>
          <span>{{ item.label }}</span>
        </a>
      }
    </mat-nav-list>

    <div class="drawer-footer">
      @if (currentUser()) {
        <div class="drawer-footer__user">
          <div class="drawer-footer__avatar">
            <span>{{ userInitials() }}</span>
          </div>
          <div class="drawer-footer__details">
            <span class="drawer-footer__name">{{
              currentUser()?.displayName || currentUser()?.email
            }}</span>
            @if (currentUser()?.displayName && currentUser()?.email) {
              <span class="drawer-footer__email">{{ currentUser()?.email }}</span>
            }
          </div>
        </div>
      }
      <button type="button" mat-button class="logout-btn" (click)="onLogout()">
        <mat-icon>logout</mat-icon>
        <span i18n="@@navigation.logout">Wyloguj</span>
      </button>
    </div>
  `,
  styleUrl: './transaction-navigation-drawer.component.scss',
})
export class TransactionNavigationDrawerComponent {
  private readonly localeId = inject(LOCALE_ID);
  private readonly authService = inject(AuthService, { optional: true });
  private readonly router = inject(Router, { optional: true });
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly currentUrl = signal<string>(this.router?.url ?? '');

  protected readonly currentUser = computed(() => this.authService?.currentUser() ?? null);

  protected readonly userInitials = computed(() => {
    const user = this.currentUser();
    return getUserAvatarInitials(user?.email || user?.displayName);
  });

  protected readonly menuItems: ReadonlyArray<MenuItem> = this.createMenuItems();

  public readonly drawerClose = output<void>();
  public readonly drawerNavigate = output<void>();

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

  protected requestClose(): void {
    this.drawerClose.emit();
  }

  protected onNavItemClick(event: MouseEvent, route: string): void {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }

    event.preventDefault();
    // Notify shell before bf:navigate-tab so the sidenav overlay is marked as closed for navigation
    this.drawerNavigate.emit();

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

  protected async onLogout(): Promise<void> {
    this.drawerNavigate.emit();
    if (this.authService) {
      await this.authService.logout();
    }
    await this.router?.navigate(['/auth/login'], { replaceUrl: true });
  }

  private createMenuItems(): ReadonlyArray<MenuItem> {
    const isEn = this.localeId.startsWith('en');

    return [
      {
        label: isEn ? 'Home' : 'Strona główna',
        icon: 'home',
        route: '/home',
      },
      {
        label: isEn ? 'Dashboard' : 'Dashboard',
        icon: 'dashboard',
        route: '/dashboard',
      },
      {
        label: isEn ? 'Budget' : 'Budżet',
        icon: 'account_balance_wallet',
        route: '/budget',
      },
      {
        label: isEn ? 'Settings' : 'Ustawienia',
        icon: 'settings',
        route: '/settings',
      },
    ];
  }
}
