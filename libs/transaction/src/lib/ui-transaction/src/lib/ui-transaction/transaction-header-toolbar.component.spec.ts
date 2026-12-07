// spec: docs/specs/budget/poprawa-ux-ui-mvp.md
// spec: docs/specs/pwa/02-pwa-back-navigation.md
// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '@data-access-auth';
import { SyncEngineService, SyncState } from '@data-access-sync';
import { TransactionHeaderToolbarComponent } from './transaction-header-toolbar.component';

describe('TransactionHeaderToolbarComponent', () => {
  it('should render user avatar with initials in header toolbar', async () => {
    const mockAuth = {
      currentUser: signal({
        uid: 'user-1',
        email: 'boczuleq@gmail.com',
        displayName: 'boczuleq',
      }),
      isGuest: signal(false),
      logout: vi.fn(),
    };
    const mockSyncState = {
      status: signal('idle'),
      isSyncing: signal(false),
      isOffline: signal(false),
      isError: signal(false),
      isGuest: signal(false),
      pendingCount: signal(0),
    };
    const mockSyncEngine = {
      syncNow: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [TransactionHeaderToolbarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuth },
        { provide: SyncState, useValue: mockSyncState },
        { provide: SyncEngineService, useValue: mockSyncEngine },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TransactionHeaderToolbarComponent);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    const avatar = element.querySelector('.transaction-header-toolbar__user-avatar');
    expect(avatar).toBeTruthy();
    expect(avatar?.textContent?.trim()).toBe('B');
    expect(avatar?.getAttribute('mattooltip') || avatar?.getAttribute('aria-label')).toContain(
      'boczuleq@gmail.com',
    );
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-9
  it('AC-9: should logout from header toolbar with replaceUrl: true', async () => {
    const mockAuth = {
      currentUser: signal(null),
      isGuest: signal(true),
      logout: vi.fn(async () => undefined),
    };
    const mockSyncState = {
      status: signal('idle'),
      isSyncing: signal(false),
      isOffline: signal(false),
      isError: signal(false),
      isGuest: signal(true),
      pendingCount: signal(0),
    };

    await TestBed.configureTestingModule({
      imports: [TransactionHeaderToolbarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuth },
        { provide: SyncState, useValue: mockSyncState },
        { provide: SyncEngineService, useValue: { syncNow: vi.fn() } },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(TransactionHeaderToolbarComponent);
    fixture.detectChanges();

    const logoutBtn = fixture.nativeElement.querySelector(
      '.transaction-header-toolbar__logout-btn',
    ) as HTMLButtonElement;
    logoutBtn.click();
    await Promise.resolve();
    await Promise.resolve();

    expect(mockAuth.logout).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/auth/login'], { replaceUrl: true });
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-1
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-2
  it('AC-1 & AC-2: should conditionally render AI chat trigger button and emit aiChatClick', async () => {
    const mockAuth = {
      currentUser: signal(null),
      isGuest: signal(true),
      logout: vi.fn(),
    };
    const mockSyncState = {
      status: signal('idle'),
      isSyncing: signal(false),
      isOffline: signal(false),
      isError: signal(false),
      isGuest: signal(true),
      pendingCount: signal(0),
    };

    await TestBed.configureTestingModule({
      imports: [TransactionHeaderToolbarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuth },
        { provide: SyncState, useValue: mockSyncState },
        { provide: SyncEngineService, useValue: { syncNow: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TransactionHeaderToolbarComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="ai-chat-trigger"]')).toBeNull();

    let clicked = 0;
    fixture.componentInstance.aiChatClick.subscribe(() => {
      clicked += 1;
    });
    fixture.componentRef.setInput('showAiChat', true);
    fixture.componentRef.setInput('isAiChatOpen', true);
    fixture.componentRef.setInput('isAiChatDownloading', true);
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-trigger"]',
    ) as HTMLButtonElement | null;
    expect(btn).not.toBeNull();
    expect(btn?.getAttribute('aria-pressed')).toBe('true');
    expect(btn?.classList.contains('transaction-header-toolbar__ai-btn--active')).toBe(true);
    expect(
      fixture.nativeElement.querySelector('.transaction-header-toolbar__ai-badge'),
    ).not.toBeNull();

    btn?.click();
    expect(clicked).toBe(1);
  });
});
