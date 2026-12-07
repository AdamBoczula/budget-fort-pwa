// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Event, NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import {
  PWA_BACK_EXIT_WINDOW_MS,
  PWA_NAVIGATION_PLATFORM,
  PWA_OVERLAY_EVENTS,
  PwaBackNavigationService,
  PwaNavigationPlatform,
} from './pwa-back-navigation.service';

@Injectable()
class FakePlatform implements PwaNavigationPlatform {
  standalone = false;
  ios = false;

  isStandalonePwa(): boolean {
    return this.standalone;
  }

  isIos(): boolean {
    return this.ios;
  }
}

type FakeHistoryEntry = {
  state: unknown;
  pathname: string;
};

describe('PwaBackNavigationService', () => {
  let service: PwaBackNavigationService;
  let platform: FakePlatform;
  let routerEvents$: Subject<Event>;
  let currentRouterUrl: string;
  let mockRouter: {
    url: string;
    events: Subject<Event>;
    navigate: ReturnType<typeof vi.fn>;
  };
  let afterOpened$: Subject<MatDialogRef<unknown>>;
  let openDialogs: MatDialogRef<unknown>[];
  let closeAllSpy: ReturnType<typeof vi.fn>;
  let dialogAfterClosedMap: Map<string, Subject<unknown>>;
  let mockSnackBar: { open: ReturnType<typeof vi.fn> };

  let historyEntries: FakeHistoryEntry[];
  let historyIndex: number;
  let origPushState: typeof window.history.pushState;
  let origReplaceState: typeof window.history.replaceState;
  let pushStateSpy: ReturnType<typeof vi.spyOn>;
  let replaceStateSpy: ReturnType<typeof vi.spyOn>;
  let backSpy: ReturnType<typeof vi.spyOn>;
  let goSpy: ReturnType<typeof vi.spyOn>;

  const syncJsdomUrl = (pathname: string): void => {
    origReplaceState.call(window.history, null, '', pathname);
  };

  const navigateTo = (url: string): void => {
    const pathname = url.split('?')[0].split('#')[0] || '/';
    historyEntries = historyEntries.slice(0, historyIndex + 1);
    historyEntries.push({ state: null, pathname });
    historyIndex = historyEntries.length - 1;
    syncJsdomUrl(pathname);
    currentRouterUrl = url;
    mockRouter.url = url;
    routerEvents$.next(new NavigationEnd(1, url, url));
  };

  const triggerUserInteraction = (): void => {
    document.dispatchEvent(new Event('pointerdown'));
  };

  const popBack = (steps = 1): void => {
    const targetIndex = Math.max(0, historyIndex - steps);
    historyIndex = targetIndex;
    const entry = historyEntries[historyIndex];
    syncJsdomUrl(entry.pathname);
    window.dispatchEvent(new PopStateEvent('popstate', { state: entry.state }));
  };

  const openFakeDialog = (id: string): MatDialogRef<unknown> => {
    const closed$ = new Subject<unknown>();
    dialogAfterClosedMap.set(id, closed$);

    const dialogRef = {
      id,
      close: vi.fn((result?: unknown) => {
        const idx = openDialogs.findIndex((d) => d.id === id);
        if (idx !== -1) {
          openDialogs.splice(idx, 1);
        }
        closed$.next(result);
        closed$.complete();
      }),
      afterClosed: () => closed$.asObservable(),
    } as unknown as MatDialogRef<unknown>;

    openDialogs.push(dialogRef);
    afterOpened$.next(dialogRef);
    return dialogRef;
  };

  beforeEach(() => {
    vi.useFakeTimers();

    origPushState = window.history.pushState;
    origReplaceState = window.history.replaceState;
    historyEntries = [{ state: null, pathname: '/' }];
    historyIndex = 0;
    syncJsdomUrl('/');

    vi.spyOn(window.history, 'state', 'get').mockImplementation(
      () => historyEntries[historyIndex]?.state ?? null,
    );

    pushStateSpy = vi
      .spyOn(window.history, 'pushState')
      .mockImplementation((data: unknown, _unused: string, url?: string | URL | null) => {
        const pathname =
          typeof url === 'string'
            ? new URL(url, window.location.origin).pathname
            : historyEntries[historyIndex].pathname;
        historyEntries = historyEntries.slice(0, historyIndex + 1);
        historyEntries.push({ state: data, pathname });
        historyIndex = historyEntries.length - 1;
        syncJsdomUrl(pathname);
      });

    replaceStateSpy = vi
      .spyOn(window.history, 'replaceState')
      .mockImplementation((data: unknown, _unused: string, url?: string | URL | null) => {
        const pathname =
          typeof url === 'string'
            ? new URL(url, window.location.origin).pathname
            : historyEntries[historyIndex].pathname;
        historyEntries[historyIndex] = { state: data, pathname };
        syncJsdomUrl(pathname);
      });

    backSpy = vi.spyOn(window.history, 'back').mockImplementation(() => {
      popBack(1);
    });

    goSpy = vi.spyOn(window.history, 'go').mockImplementation((delta?: number) => {
      if (typeof delta === 'number' && delta < 0) {
        popBack(-delta);
      }
    });

    routerEvents$ = new Subject<Event>();
    currentRouterUrl = '/';
    mockRouter = {
      url: currentRouterUrl,
      events: routerEvents$,
      navigate: vi.fn(async (commands: unknown[], extras?: { replaceUrl?: boolean }) => {
        const target = String(commands[0] ?? '/');
        if (extras?.replaceUrl) {
          historyEntries[historyIndex] = { state: null, pathname: target };
          syncJsdomUrl(target);
        } else {
          historyEntries = historyEntries.slice(0, historyIndex + 1);
          historyEntries.push({ state: null, pathname: target });
          historyIndex = historyEntries.length - 1;
          syncJsdomUrl(target);
        }
        currentRouterUrl = target;
        mockRouter.url = target;
        routerEvents$.next(new NavigationEnd(2, target, target));
        return true;
      }),
    };

    afterOpened$ = new Subject<MatDialogRef<unknown>>();
    openDialogs = [];
    dialogAfterClosedMap = new Map();
    closeAllSpy = vi.fn(() => {
      const copy = [...openDialogs];
      openDialogs.length = 0;
      for (const dlg of copy) {
        const closed$ = dialogAfterClosedMap.get(dlg.id);
        closed$?.next(undefined);
        closed$?.complete();
      }
    });

    mockSnackBar = {
      open: vi.fn(),
    };

    platform = new FakePlatform();

    TestBed.configureTestingModule({
      providers: [
        PwaBackNavigationService,
        { provide: Router, useValue: mockRouter },
        {
          provide: MatDialog,
          useValue: {
            afterOpened: afterOpened$.asObservable(),
            openDialogs,
            closeAll: closeAllSpy,
          },
        },
        { provide: MatSnackBar, useValue: mockSnackBar },
        { provide: PWA_NAVIGATION_PLATFORM, useValue: platform },
      ],
    });

    service = TestBed.inject(PwaBackNavigationService);
    service.init();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.useRealTimers();
    origReplaceState.call(window.history, null, '', '/');
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-1
  it('AC-1: should close only the topmost MatDialog on popstate, keeping underlying nested dialogs open', () => {
    navigateTo('/home');
    const parentDialog = openFakeDialog('dialog-parent');
    const childDialog = openFakeDialog('dialog-child');

    expect(pushStateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ __bfOverlay: 'dialog-parent' }),
      '',
      expect.any(String),
    );
    expect(pushStateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ __bfOverlay: 'dialog-child' }),
      '',
      expect.any(String),
    );

    popBack(1);

    expect(childDialog.close).toHaveBeenCalledTimes(1);
    expect(parentDialog.close).not.toHaveBeenCalled();
    expect(openDialogs).toHaveLength(1);
    expect(backSpy).not.toHaveBeenCalled();

    popBack(1);

    expect(parentDialog.close).toHaveBeenCalledTimes(1);
    expect(openDialogs).toHaveLength(0);
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-1
  it('AC-1: should close open dialogs when route pathname changes on NavigationEnd', () => {
    navigateTo('/home');
    openFakeDialog('dialog-1');

    navigateTo('/settings');

    expect(closeAllSpy).toHaveBeenCalledTimes(1);
    expect(backSpy).not.toHaveBeenCalled();
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-2
  it('AC-2: should pop synthetic overlay entry on programmatic MatDialog close and keep next back working', () => {
    navigateTo('/home');
    navigateTo('/settings');
    const dialog = openFakeDialog('dialog-form');

    dialog.close();

    expect(backSpy).toHaveBeenCalledTimes(1);
    expect(
      (historyEntries[historyIndex].state as { __bfOverlay?: string })?.__bfOverlay,
    ).toBeUndefined();

    // Subsequent back should navigate back to /home instead of being swallowed
    popBack(1);
    expect(historyEntries[historyIndex].pathname).toBe('/home');
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-3
  it('AC-3: should intercept popstate to close custom sidenav overlay and avoid route back', () => {
    navigateTo('/home');
    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.opened, { detail: { id: 'sidenav' } }),
    );

    let intercepted = false;
    const listener = (event: Event): void => {
      intercepted = true;
      event.preventDefault();
      document.dispatchEvent(
        new CustomEvent(PWA_OVERLAY_EVENTS.closed, {
          detail: { id: 'sidenav', reason: 'back' },
        }),
      );
    };
    document.addEventListener(PWA_OVERLAY_EVENTS.backIntercept, listener);

    popBack(1);
    document.removeEventListener(PWA_OVERLAY_EVENTS.backIntercept, listener);

    expect(intercepted).toBe(true);
    expect(mockSnackBar.open).not.toHaveBeenCalled();
    expect(backSpy).not.toHaveBeenCalled();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-4
  it('AC-4: should close ai-chat-sidenav overlay with overlayId detail on popstate and clean up on UI close', () => {
    navigateTo('/home');
    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.opened, { detail: { id: 'ai-chat-sidenav' } }),
    );

    let receivedOverlayId: string | null = null;
    const listener = (event: Event): void => {
      receivedOverlayId =
        (event as CustomEvent<{ overlayId?: string | null }>).detail?.overlayId ?? null;
      event.preventDefault();
      document.dispatchEvent(
        new CustomEvent(PWA_OVERLAY_EVENTS.closed, {
          detail: { id: 'ai-chat-sidenav', reason: 'back' },
        }),
      );
    };
    document.addEventListener(PWA_OVERLAY_EVENTS.backIntercept, listener);

    popBack(1);
    document.removeEventListener(PWA_OVERLAY_EVENTS.backIntercept, listener);

    expect(receivedOverlayId).toBe('ai-chat-sidenav');
    expect(backSpy).not.toHaveBeenCalled();

    // Open again and close via UI — should pop synthetic overlay history entry
    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.opened, { detail: { id: 'ai-chat-sidenav' } }),
    );
    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.closed, {
        detail: { id: 'ai-chat-sidenav', reason: 'ui' },
      }),
    );
    expect(backSpy).toHaveBeenCalledTimes(1);
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-3
  it('AC-3: should clean up overlay entry on UI close and replace cleanly on drawer navigation', () => {
    navigateTo('/home');

    // Open and close by UI
    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.opened, { detail: { id: 'sidenav' } }),
    );
    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.closed, { detail: { id: 'sidenav', reason: 'ui' } }),
    );
    expect(backSpy).toHaveBeenCalledTimes(1);

    // Open and close by navigation to /budget
    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.opened, { detail: { id: 'sidenav' } }),
    );
    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.closed, {
        detail: { id: 'sidenav', reason: 'navigation' },
      }),
    );
    expect(backSpy).toHaveBeenCalledTimes(1);

    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.navigateTab, {
        cancelable: true,
        detail: { route: '/budget' },
      }),
    );

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/budget'], { replaceUrl: true });
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-4
  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-5
  it('AC-4 & AC-5: should use replaceUrl between secondary tabs and history.go(-1) back to /home', () => {
    navigateTo('/home');

    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.navigateTab, {
        cancelable: true,
        detail: { route: '/dashboard' },
      }),
    );
    expect(mockRouter.navigate).toHaveBeenLastCalledWith(['/dashboard'], undefined);

    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.navigateTab, {
        cancelable: true,
        detail: { route: '/budget' },
      }),
    );
    expect(mockRouter.navigate).toHaveBeenLastCalledWith(['/budget'], { replaceUrl: true });

    document.dispatchEvent(
      new CustomEvent(PWA_OVERLAY_EVENTS.navigateTab, {
        cancelable: true,
        detail: { route: '/home' },
      }),
    );
    expect(goSpy).toHaveBeenCalledWith(-1);
    expect(historyEntries[historyIndex].pathname).toBe('/home');
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-6
  it('AC-6: should redirect direct entry on /settings back to /home after user interaction', () => {
    navigateTo('/settings');
    triggerUserInteraction();

    popBack(1);
    vi.advanceTimersByTime(0);

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/home'], { replaceUrl: true });
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-6
  it('AC-6: should redirect direct entry on /settings/recurring to /settings on back', () => {
    navigateTo('/settings/recurring');
    triggerUserInteraction();

    popBack(1);
    vi.advanceTimersByTime(0);

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/settings'], { replaceUrl: true });
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-7
  it('AC-7: should require double-back within 2s to exit /home in standalone non-iOS PWA', () => {
    platform.standalone = true;
    platform.ios = false;

    navigateTo('/home');
    triggerUserInteraction();

    expect(pushStateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ __bfGuard: 'active' }),
      '',
      expect.any(String),
    );

    // First back shows snackbar and stays at root guard
    popBack(1);
    expect(mockSnackBar.open).toHaveBeenCalledWith(
      expect.stringContaining('Naciśnij ponownie, aby wyjść'),
      undefined,
      expect.objectContaining({ duration: PWA_BACK_EXIT_WINDOW_MS }),
    );
    expect(historyIndex).toBe(1);

    // After 2s window expires + new user interaction, guard is re-armed
    vi.advanceTimersByTime(PWA_BACK_EXIT_WINDOW_MS + 50);
    triggerUserInteraction();
    expect(historyIndex).toBe(2);

    popBack(1);
    expect(mockSnackBar.open).toHaveBeenCalledTimes(2);
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-8
  it('AC-8: should not arm exit prompt on /home in non-standalone browser or on iOS', () => {
    platform.standalone = false;
    platform.ios = false;
    navigateTo('/home');
    triggerUserInteraction();
    popBack(1);
    expect(mockSnackBar.open).not.toHaveBeenCalled();

    platform.standalone = true;
    platform.ios = true;
    triggerUserInteraction();
    popBack(1);
    expect(mockSnackBar.open).not.toHaveBeenCalled();
  });
});
