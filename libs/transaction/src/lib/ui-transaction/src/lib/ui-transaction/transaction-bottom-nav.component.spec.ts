// spec: docs/specs/budget/poprawa-ux-ui-mvp.md
// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TransactionBottomNavComponent } from './transaction-bottom-nav.component';

describe('TransactionBottomNavComponent', () => {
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
});
