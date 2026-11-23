// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '@data-access-auth';
import { SyncEngineService, SyncState } from '@data-access-sync';
import { DashboardState } from '../service/dashboard-state/dashboard-state';
import { TransactionShellComponent } from './transaction-shell';

describe('TransactionShellComponent', () => {
  beforeEach(async () => {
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
});
