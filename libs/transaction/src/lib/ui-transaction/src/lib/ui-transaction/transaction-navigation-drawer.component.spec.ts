// spec: docs/specs/budget/poprawa-ux-ui-mvp.md
// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '@data-access-auth';
import { TransactionNavigationDrawerComponent } from './transaction-navigation-drawer.component';

describe('TransactionNavigationDrawerComponent', () => {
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
});
