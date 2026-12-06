// spec: docs/specs/budget/przeglad-historii-budzetu.md
// spec: docs/specs/budget/poprawa-ux-ui-mvp.md
// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { Component, DestroyRef, DOCUMENT, inject, signal } from '@angular/core';
import { MatSidenavModule } from '@angular/material/sidenav';
import { RouterModule } from '@angular/router';
import {
  TransactionBottomNavComponent,
  TransactionNavigationDrawerComponent,
} from '@ui-transaction';
import { TransactionTopBarComponent } from '../header/header';
import { WebMcpAdapterService } from '../ai-tools/web-mcp-adapter.service';
import { DashboardState } from '../service/dashboard-state/dashboard-state';

const SIDENAV_OVERLAY_ID = 'sidenav';

@Component({
  selector: 'transaction-shell',
  imports: [
    RouterModule,
    MatSidenavModule,
    TransactionTopBarComponent,
    TransactionNavigationDrawerComponent,
    TransactionBottomNavComponent,
  ],
  template: `
    <mat-sidenav-container class="container">
      <mat-sidenav
        mode="over"
        [opened]="isSidebarOpen()"
        (openedChange)="onSidebarStateChange($event)"
      >
        <transaction-navigation-drawer
          (drawerClose)="closeSidebar('ui')"
          (drawerNavigate)="closeSidebar('navigation')"
        />
      </mat-sidenav>

      <mat-sidenav-content>
        <header>
          <transaction-header
            [monthName]="dashboardState.periodLabel()"
            (menuClick)="toggleSidebar()"
          />
        </header>

        <main class="transaction-shell__content">
          <router-outlet />
        </main>

        <transaction-bottom-nav />
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styleUrl: './transaction-shell.scss',
})
export class TransactionShellComponent {
  protected readonly dashboardState = inject(DashboardState);
  private readonly webMcpAdapter = inject(WebMcpAdapterService, { optional: true });
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isSidebarOpen = signal(false);
  private sidenavOverlayRegistered = false;

  constructor() {
    void this.webMcpAdapter?.registerAll();

    const onBackIntercept = (event: Event): void => {
      if (this.isSidebarOpen()) {
        event.preventDefault();
        this.closeSidebar('back');
      }
    };

    this.doc.addEventListener('bf:back-intercept', onBackIntercept);
    this.destroyRef.onDestroy(() => {
      this.doc.removeEventListener('bf:back-intercept', onBackIntercept);
      void this.webMcpAdapter?.unregisterAll();
    });
  }

  protected toggleSidebar(): void {
    if (this.isSidebarOpen()) {
      this.closeSidebar('ui');
    } else {
      this.openSidebar();
    }
  }

  protected openSidebar(): void {
    if (!this.sidenavOverlayRegistered) {
      this.sidenavOverlayRegistered = true;
      this.doc.dispatchEvent(
        new CustomEvent('bf:overlay-opened', { detail: { id: SIDENAV_OVERLAY_ID } }),
      );
    }
    this.isSidebarOpen.set(true);
  }

  protected closeSidebar(reason: 'ui' | 'navigation' | 'back' = 'ui'): void {
    if (this.sidenavOverlayRegistered) {
      this.sidenavOverlayRegistered = false;
      this.doc.dispatchEvent(
        new CustomEvent('bf:overlay-closed', {
          detail: { id: SIDENAV_OVERLAY_ID, reason },
        }),
      );
    }
    this.isSidebarOpen.set(false);
  }

  protected onSidebarStateChange(isOpen: boolean): void {
    if (isOpen) {
      this.openSidebar();
    } else {
      this.closeSidebar('ui');
    }
  }
}
