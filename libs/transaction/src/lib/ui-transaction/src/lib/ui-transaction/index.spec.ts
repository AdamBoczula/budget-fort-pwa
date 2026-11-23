// spec: docs/specs/budget/poprawa-ux-ui-mvp.md
// spec: docs/specs/pwa/02-pwa-back-navigation.md
import { LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '@data-access-auth';
import { SyncState, SyncEngineService } from '@data-access-sync';
import { TransactionBottomNavComponent } from './transaction-bottom-nav.component';
import { TransactionHeaderToolbarComponent } from './transaction-header-toolbar.component';
import { TransactionNavigationDrawerComponent } from './transaction-navigation-drawer.component';

describe('@ui-transaction exports', () => {
  it('should export TransactionHeaderToolbarComponent', () => {
    expect(TransactionHeaderToolbarComponent).toBeDefined();
  });

  it('should export TransactionNavigationDrawerComponent', () => {
    expect(TransactionNavigationDrawerComponent).toBeDefined();
  });

  it('should export TransactionBottomNavComponent', () => {
    expect(TransactionBottomNavComponent).toBeDefined();
  });

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-4
  it('should render flat navigation items without expansion panels', async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionNavigationDrawerComponent],
      providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'pl' }],
    }).compileComponents();

    const fixture = TestBed.createComponent(TransactionNavigationDrawerComponent);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('mat-expansion-panel').length).toBe(0);

    const links = Array.from(element.querySelectorAll('a[mat-list-item]')).map((a) =>
      a.textContent?.trim(),
    );
    expect(links).toHaveLength(4);
    expect(links.join(' ')).toContain('Strona główna');
    expect(links.join(' ')).toContain('Dashboard');
    expect(links.join(' ')).toContain('Budżet');
    expect(links.join(' ')).toContain('Ustawienia');
  });

  it('should render 4 mobile bottom navigation links', async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionBottomNavComponent],
      providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'pl' }],
    }).compileComponents();

    const fixture = TestBed.createComponent(TransactionBottomNavComponent);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    const links = Array.from(element.querySelectorAll('a.bottom-nav__item'));
    expect(links).toHaveLength(4);
    const text = links.map((a) => a.textContent?.trim()).join(' ');
    expect(text).toContain('Start');
    expect(text).toContain('Analiza');
    expect(text).toContain('Budżet');
    expect(text).toContain('Ustawienia');
  });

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

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-4
  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-5
  it('AC-4 & AC-5: should dispatch bf:navigate-tab on bottom nav click and fallback to replaceUrl between secondary tabs', async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionBottomNavComponent],
      providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'pl' }],
    }).compileComponents();

    const router = TestBed.inject(Router);
    vi.spyOn(router, 'url', 'get').mockReturnValue('/dashboard');
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const dispatched: string[] = [];
    const listener = (event: Event): void => {
      dispatched.push((event as CustomEvent<{ route: string }>).detail.route);
    };
    document.addEventListener('bf:navigate-tab', listener);

    const fixture = TestBed.createComponent(TransactionBottomNavComponent);
    fixture.detectChanges();

    const budgetLink = fixture.nativeElement.querySelector(
      'a[href="/budget"]',
    ) as HTMLAnchorElement;
    budgetLink.click();

    document.removeEventListener('bf:navigate-tab', listener);

    expect(dispatched).toEqual(['/budget']);
    expect(navigateSpy).toHaveBeenCalledWith(['/budget'], { replaceUrl: true });
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-3
  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-9
  it('AC-3 & AC-9: should emit drawerNavigate on nav click and logout with replaceUrl: true', async () => {
    const mockAuth = {
      currentUser: signal(null),
      isGuest: signal(true),
      logout: vi.fn(async () => undefined),
    };

    await TestBed.configureTestingModule({
      imports: [TransactionNavigationDrawerComponent],
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'pl' },
        { provide: AuthService, useValue: mockAuth },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(TransactionNavigationDrawerComponent);
    fixture.detectChanges();

    let navigateEmitted = 0;
    fixture.componentInstance.drawerNavigate.subscribe(() => {
      navigateEmitted++;
    });

    const settingsLink = fixture.nativeElement.querySelector(
      'a[href="/settings"]',
    ) as HTMLAnchorElement;
    settingsLink.click();
    expect(navigateEmitted).toBe(1);

    const logoutBtn = fixture.nativeElement.querySelector('button.logout-btn') as HTMLButtonElement;
    logoutBtn.click();
    await Promise.resolve();
    await Promise.resolve();

    expect(navigateEmitted).toBe(2);
    expect(mockAuth.logout).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/auth/login'], { replaceUrl: true });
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
});
