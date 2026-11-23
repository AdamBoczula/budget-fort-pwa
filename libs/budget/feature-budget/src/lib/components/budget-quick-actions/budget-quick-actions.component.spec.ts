// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BudgetQuickActionsComponent } from './budget-quick-actions.component';

describe('BudgetQuickActionsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetQuickActionsComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-4
  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-5
  it('AC-4 & AC-5: should dispatch bf:navigate-tab on quick action click and fallback cleanly', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const dispatched: string[] = [];
    const listener = (event: Event): void => {
      dispatched.push((event as CustomEvent<{ route: string }>).detail.route);
    };
    document.addEventListener('bf:navigate-tab', listener);

    const fixture = TestBed.createComponent(BudgetQuickActionsComponent);
    fixture.detectChanges();

    const homeLink = fixture.nativeElement.querySelector('a[href="/home"]') as HTMLAnchorElement;
    const dashboardLink = fixture.nativeElement.querySelector(
      'a[href="/dashboard"]',
    ) as HTMLAnchorElement;

    homeLink.click();
    dashboardLink.click();

    document.removeEventListener('bf:navigate-tab', listener);

    expect(dispatched).toEqual(['/home', '/dashboard']);
    expect(navigateSpy).toHaveBeenNthCalledWith(1, ['/home'], { replaceUrl: true });
    expect(navigateSpy).toHaveBeenNthCalledWith(2, ['/dashboard'], { replaceUrl: true });
  });
});
