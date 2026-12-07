// spec: docs/specs/pwa/02-pwa-back-navigation.md
// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { BreakpointObserver, type BreakpointState } from '@angular/cdk/layout';
import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '@data-access-auth';
import { SyncEngineService, SyncState } from '@data-access-sync';
import { BehaviorSubject } from 'rxjs';
import { AiChatStateService } from '../ai-chat/ai-chat-state.service';
import type { LocalAiEngineAvailability } from '../ai-tools/gemini-nano.types';
import { DashboardState } from '../service/dashboard-state/dashboard-state';
import { TransactionShellComponent } from './transaction-shell';

describe('TransactionShellComponent', () => {
  let featureAvailableSig: WritableSignal<boolean>;
  let isDownloadingSig: WritableSignal<boolean>;
  let breakpointSubject: BehaviorSubject<BreakpointState>;
  let aiChatStateMock: {
    isFeatureAvailable: WritableSignal<boolean>;
    availability: WritableSignal<LocalAiEngineAvailability>;
    isDownloading: WritableSignal<boolean>;
    downloadProgress: WritableSignal<number | null>;
    isBusy: WritableSignal<boolean>;
    messages: WritableSignal<[]>;
    pendingConfirmation: WritableSignal<null>;
    errorMessage: WritableSignal<null>;
    starterPrompts: [];
    initializeGate: ReturnType<typeof vi.fn>;
    downloadModel: ReturnType<typeof vi.fn>;
    sendMessage: ReturnType<typeof vi.fn>;
    confirmPending: ReturnType<typeof vi.fn>;
    cancelPending: ReturnType<typeof vi.fn>;
    abortCurrent: ReturnType<typeof vi.fn>;
    resetConversation: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    featureAvailableSig = signal(false);
    isDownloadingSig = signal(false);
    breakpointSubject = new BehaviorSubject<BreakpointState>({
      matches: false,
      breakpoints: { '(min-width: 960px)': false },
    });

    aiChatStateMock = {
      isFeatureAvailable: featureAvailableSig,
      availability: signal('available'),
      isDownloading: isDownloadingSig,
      downloadProgress: signal(null),
      isBusy: signal(false),
      messages: signal([]),
      pendingConfirmation: signal(null),
      errorMessage: signal(null),
      starterPrompts: [],
      initializeGate: vi.fn(async () => undefined),
      downloadModel: vi.fn(async () => undefined),
      sendMessage: vi.fn(async () => undefined),
      confirmPending: vi.fn(),
      cancelPending: vi.fn(),
      abortCurrent: vi.fn(),
      resetConversation: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [TransactionShellComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        {
          provide: DashboardState,
          useValue: { periodLabel: signal('Listopad 2026') },
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal(null),
            isGuest: signal(false),
            logout: vi.fn(async () => undefined),
          },
        },
        {
          provide: SyncState,
          useValue: {
            status: signal('idle'),
            isSyncing: signal(false),
            isOffline: signal(false),
            isError: signal(false),
            isGuest: signal(false),
            pendingCount: signal(0),
          },
        },
        {
          provide: SyncEngineService,
          useValue: { syncNow: vi.fn(async () => undefined) },
        },
        {
          provide: AiChatStateService,
          useValue: aiChatStateMock,
        },
        {
          provide: BreakpointObserver,
          useValue: { observe: () => breakpointSubject.asObservable() },
        },
      ],
    }).compileComponents();
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-3
  it('AC-3: should dispatch overlay events on open/close and close sidebar on bf:back-intercept', () => {
    const openedEvents: Array<{ id: string }> = [];
    const closedEvents: Array<{ id: string; reason?: string }> = [];

    const onOpened = (event: Event): void => {
      openedEvents.push((event as CustomEvent<{ id: string }>).detail);
    };
    const onClosed = (event: Event): void => {
      closedEvents.push((event as CustomEvent<{ id: string; reason?: string }>).detail);
    };

    document.addEventListener('bf:overlay-opened', onOpened);
    document.addEventListener('bf:overlay-closed', onClosed);

    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(TransactionShellComponent);
    fixture.detectChanges();

    const menuBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Otworz nawigacje"]',
    ) as HTMLButtonElement;
    menuBtn.click();
    fixture.detectChanges();

    expect(openedEvents).toEqual([{ id: 'sidenav' }]);

    const backEvent = new CustomEvent('bf:back-intercept', { cancelable: true });
    document.dispatchEvent(backEvent);
    fixture.detectChanges();

    expect(backEvent.defaultPrevented).toBe(true);
    expect(closedEvents).toEqual([{ id: 'sidenav', reason: 'back' }]);

    // Open again and close via drawer close button
    menuBtn.click();
    fixture.detectChanges();
    const closeBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Zamknij nawigacje"]',
    ) as HTMLButtonElement;
    closeBtn.click();
    fixture.detectChanges();

    expect(closedEvents).toEqual([
      { id: 'sidenav', reason: 'back' },
      { id: 'sidenav', reason: 'ui' },
    ]);

    // Open again and close via navigation link click inside drawer
    menuBtn.click();
    fixture.detectChanges();
    const navLink = fixture.nativeElement.querySelector(
      'transaction-navigation-drawer a[href="/budget"]',
    ) as HTMLAnchorElement;
    navLink.click();
    fixture.detectChanges();

    expect(closedEvents[2]).toEqual({ id: 'sidenav', reason: 'navigation' });

    document.removeEventListener('bf:overlay-opened', onOpened);
    document.removeEventListener('bf:overlay-closed', onClosed);
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-1
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-2
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-3
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-4
  it('AC-1..AC-4: should gate AI chat button, render mobile bottom sheet vs desktop side panel, and handle back intercept', () => {
    const openedEvents: Array<{ id: string }> = [];
    const closedEvents: Array<{ id: string; reason?: string }> = [];
    const onOpened = (event: Event): void => {
      openedEvents.push((event as CustomEvent<{ id: string }>).detail);
    };
    const onClosed = (event: Event): void => {
      closedEvents.push((event as CustomEvent<{ id: string; reason?: string }>).detail);
    };

    document.addEventListener('bf:overlay-opened', onOpened);
    document.addEventListener('bf:overlay-closed', onClosed);

    const fixture = TestBed.createComponent(TransactionShellComponent);
    fixture.detectChanges();

    expect(aiChatStateMock.initializeGate).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('[data-testid="ai-chat-trigger"]')).toBeNull();

    // Unlock feature gate
    featureAvailableSig.set(true);
    fixture.detectChanges();

    const triggerBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-trigger"]',
    ) as HTMLButtonElement | null;
    expect(triggerBtn).not.toBeNull();

    // Mobile (< 960px) renders modal 70dvh bottom sheet with expand toggle
    triggerBtn?.click();
    fixture.detectChanges();
    expect(openedEvents).toEqual([{ id: 'ai-chat-sidenav' }]);

    const bottomSheet = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-bottom-sheet"]',
    ) as HTMLElement | null;
    expect(bottomSheet).not.toBeNull();
    expect(bottomSheet?.classList.contains('bf-bottom-sheet--expanded')).toBe(false);

    const expandBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-expand-btn"]',
    ) as HTMLButtonElement;
    expandBtn.click();
    fixture.detectChanges();
    expect(bottomSheet?.classList.contains('bf-bottom-sheet--expanded')).toBe(true);

    // Desktop (>= 960px) switches seamlessly to side mat-sidenav without closing chat
    breakpointSubject.next({ matches: true, breakpoints: { '(min-width: 960px)': true } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="ai-chat-bottom-sheet"]')).toBeNull();
    const aiSidenav = fixture.nativeElement.querySelector(
      '.transaction-shell__ai-sidenav',
    ) as HTMLElement;
    expect(aiSidenav.classList.contains('mat-drawer-side')).toBe(true);

    // Resizing back to mobile keeps chat open as bottom sheet
    breakpointSubject.next({ matches: false, breakpoints: { '(min-width: 960px)': false } });
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[data-testid="ai-chat-bottom-sheet"]'),
    ).not.toBeNull();

    // Back intercept closes ai-chat-sidenav and resets expansion state
    const backEvent = new CustomEvent('bf:back-intercept', {
      cancelable: true,
      detail: { overlayId: 'ai-chat-sidenav' },
    });
    document.dispatchEvent(backEvent);
    fixture.detectChanges();

    expect(backEvent.defaultPrevented).toBe(true);
    expect(closedEvents).toEqual([{ id: 'ai-chat-sidenav', reason: 'back' }]);
    expect(fixture.nativeElement.querySelector('[data-testid="ai-chat-bottom-sheet"]')).toBeNull();

    // Re-open on mobile -> expansion was reset, backdrop click closes cleanly
    triggerBtn?.click();
    fixture.detectChanges();
    const reopenedSheet = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-bottom-sheet"]',
    ) as HTMLElement;
    expect(reopenedSheet.classList.contains('bf-bottom-sheet--expanded')).toBe(false);

    const backdrop = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-backdrop"]',
    ) as HTMLElement;
    backdrop.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="ai-chat-bottom-sheet"]')).toBeNull();

    document.removeEventListener('bf:overlay-opened', onOpened);
    document.removeEventListener('bf:overlay-closed', onClosed);
  });
});
