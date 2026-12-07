// spec: docs/specs/budget/przeglad-historii-budzetu.md
// spec: docs/specs/budget/poprawa-ux-ui-mvp.md
// spec: docs/specs/pwa/02-pwa-back-navigation.md
// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, DestroyRef, DOCUMENT, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatSidenavModule } from '@angular/material/sidenav';
import { RouterModule } from '@angular/router';
import { BottomSheetComponent } from '@ui-shared';
import {
  TransactionBottomNavComponent,
  TransactionNavigationDrawerComponent,
} from '@ui-transaction';
import { map } from 'rxjs';
import { AiChatSidebarComponent } from '../ai-chat/ai-chat-sidebar.component';
import { AiChatStateService } from '../ai-chat/ai-chat-state.service';
import { WebMcpAdapterService } from '../ai-tools/web-mcp-adapter.service';
import { TransactionTopBarComponent } from '../header/header';
import { DashboardState } from '../service/dashboard-state/dashboard-state';

const SIDENAV_OVERLAY_ID = 'sidenav';
const AI_CHAT_OVERLAY_ID = 'ai-chat-sidenav';

@Component({
  selector: 'transaction-shell',
  imports: [
    RouterModule,
    MatSidenavModule,
    TransactionTopBarComponent,
    TransactionNavigationDrawerComponent,
    TransactionBottomNavComponent,
    AiChatSidebarComponent,
    BottomSheetComponent,
  ],
  template: `
    <mat-sidenav-container class="container">
      <mat-sidenav
        position="start"
        mode="over"
        [opened]="isSidebarOpen()"
        (openedChange)="onSidebarStateChange($event)"
      >
        <transaction-navigation-drawer
          (drawerClose)="closeSidebar('ui')"
          (drawerNavigate)="closeSidebar('navigation')"
        />
      </mat-sidenav>

      <mat-sidenav
        position="end"
        class="transaction-shell__ai-sidenav"
        mode="side"
        [opened]="isDesktop() && isAiChatOpen()"
        (openedChange)="onAiChatStateChange($event)"
      >
        @if (isDesktop() && aiChatState.isFeatureAvailable()) {
          <transaction-ai-chat-sidebar
            [isOpen]="isAiChatOpen()"
            (closeRequested)="closeAiChat('ui')"
          />
        }
      </mat-sidenav>

      <mat-sidenav-content>
        <header>
          <transaction-header
            [monthName]="dashboardState.periodLabel()"
            [showAiChat]="aiChatState.isFeatureAvailable()"
            [isAiChatOpen]="isAiChatOpen()"
            [isAiChatDownloading]="aiChatState.isDownloading()"
            (menuClick)="toggleSidebar()"
            (aiChatClick)="toggleAiChat()"
          />
        </header>

        <main class="transaction-shell__content">
          <router-outlet />
        </main>

        <transaction-bottom-nav />
      </mat-sidenav-content>
    </mat-sidenav-container>

    <bf-bottom-sheet
      [opened]="!isDesktop() && isAiChatOpen() && aiChatState.isFeatureAvailable()"
      [expanded]="isAiSheetExpanded()"
      [ariaLabel]="aiChatAriaLabel"
      sheetTestId="ai-chat-bottom-sheet"
      backdropTestId="ai-chat-backdrop"
      (closeRequested)="closeAiChat('ui')"
    >
      <transaction-ai-chat-sidebar
        [isOpen]="isAiChatOpen()"
        [isBottomSheet]="true"
        [isExpanded]="isAiSheetExpanded()"
        (expandToggled)="toggleAiSheetExpand()"
        (closeRequested)="closeAiChat('ui')"
      />
    </bf-bottom-sheet>
  `,
  styleUrl: './transaction-shell.scss',
})
export class TransactionShellComponent {
  protected readonly dashboardState = inject(DashboardState);
  protected readonly aiChatState = inject(AiChatStateService);
  private readonly webMcpAdapter = inject(WebMcpAdapterService, { optional: true });
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isSidebarOpen = signal(false);
  protected readonly isAiChatOpen = signal(false);
  protected readonly isAiSheetExpanded = signal(false);
  protected readonly aiChatAriaLabel = $localize`:@@aiChat.title:Asystent AI`;
  protected readonly isDesktop = toSignal(
    this.breakpointObserver.observe('(min-width: 960px)').pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  private sidenavOverlayRegistered = false;
  private aiChatOverlayRegistered = false;

  constructor() {
    void this.aiChatState.initializeGate();

    const onBackIntercept = (event: Event): void => {
      const targetOverlayId = (event as CustomEvent<{ overlayId?: string | null }>).detail
        ?.overlayId;

      if (targetOverlayId === AI_CHAT_OVERLAY_ID) {
        if (this.isAiChatOpen()) {
          event.preventDefault();
          this.closeAiChat('back');
        }
        return;
      }

      if (targetOverlayId === SIDENAV_OVERLAY_ID) {
        if (this.isSidebarOpen()) {
          event.preventDefault();
          this.closeSidebar('back');
        }
        return;
      }

      if (this.isAiChatOpen()) {
        event.preventDefault();
        this.closeAiChat('back');
      } else if (this.isSidebarOpen()) {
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
    if (this.isAiChatOpen() && !this.isDesktop()) {
      this.closeAiChat('ui');
    }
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

  protected toggleAiChat(): void {
    if (this.isAiChatOpen()) {
      this.closeAiChat('ui');
    } else {
      this.openAiChat();
    }
  }

  protected openAiChat(): void {
    if (!this.aiChatState.isFeatureAvailable()) {
      return;
    }
    if (this.isSidebarOpen()) {
      this.closeSidebar('ui');
    }
    if (!this.aiChatOverlayRegistered) {
      this.aiChatOverlayRegistered = true;
      this.doc.dispatchEvent(
        new CustomEvent('bf:overlay-opened', { detail: { id: AI_CHAT_OVERLAY_ID } }),
      );
    }
    this.isAiChatOpen.set(true);
  }

  protected closeAiChat(reason: 'ui' | 'back' = 'ui'): void {
    if (this.aiChatOverlayRegistered) {
      this.aiChatOverlayRegistered = false;
      this.doc.dispatchEvent(
        new CustomEvent('bf:overlay-closed', {
          detail: { id: AI_CHAT_OVERLAY_ID, reason },
        }),
      );
    }
    this.isAiSheetExpanded.set(false);
    this.isAiChatOpen.set(false);
  }

  protected onAiChatStateChange(isOpen: boolean): void {
    if (!this.isDesktop()) {
      return;
    }
    if (isOpen) {
      this.openAiChat();
    } else {
      this.closeAiChat('ui');
    }
  }

  protected toggleAiSheetExpand(): void {
    this.isAiSheetExpanded.update((expanded) => !expanded);
  }
}
