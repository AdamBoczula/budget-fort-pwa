// spec: docs/specs/pwa/02-pwa-back-navigation.md
// spec: docs/specs/ai/local-ai-chat-sidebar.md
// uc: UC-1, UC-2, UC-3, UC-4, UC-5

import { DestroyRef, DOCUMENT, inject, Injectable, InjectionToken } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NavigationEnd, Router } from '@angular/router';
import { filter, take } from 'rxjs';

export const PWA_BACK_EXIT_WINDOW_MS = 2000;

export const PWA_OVERLAY_EVENTS = {
  opened: 'bf:overlay-opened',
  closed: 'bf:overlay-closed',
  backIntercept: 'bf:back-intercept',
  navigateTab: 'bf:navigate-tab',
} as const;

export type PwaOverlayCloseReason = 'ui' | 'navigation' | 'back';

export type PwaOverlayEventDetail = {
  id: string;
  reason?: PwaOverlayCloseReason;
};

export type PwaNavigateTabDetail = {
  route: string;
};

export type PwaNavigationPlatform = {
  isStandalonePwa(): boolean;
  isIos(): boolean;
};

function detectStandalonePwa(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true
  );
}

function detectIos(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const ua = window.navigator.userAgent ?? '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && (window.navigator.maxTouchPoints ?? 0) > 1)
  );
}

export const PWA_NAVIGATION_PLATFORM = new InjectionToken<PwaNavigationPlatform>(
  'PWA_NAVIGATION_PLATFORM',
  {
    providedIn: 'root',
    factory: () => ({
      isStandalonePwa: detectStandalonePwa,
      isIos: detectIos,
    }),
  },
);

const ROOT_ROUTE = '/home';
const SECONDARY_TAB_ROUTES = new Set<string>(['/dashboard', '/budget', '/settings']);
const ROUTE_PARENT_MAP: Readonly<Record<string, string>> = {
  '/settings/recurring': '/settings',
};

type BfGuardState = 'root' | 'active';

type BfHistoryState = Record<string, unknown> & {
  __bfGuard?: BfGuardState;
  __bfOverlay?: string;
};

export function extractPathname(url: string): string {
  const withoutHash = url.split('#')[0] ?? '';
  const withoutQuery = withoutHash.split('?')[0] ?? '';
  if (!withoutQuery || withoutQuery === '/') {
    return '/';
  }

  const trimmed = withoutQuery.replace(/\/+$/, '');
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function isAuthOrPublicRoute(pathname: string): boolean {
  return pathname === '/join' || pathname.startsWith('/auth');
}

export function getParentRoute(pathname: string): string | null {
  if (pathname in ROUTE_PARENT_MAP) {
    return ROUTE_PARENT_MAP[pathname];
  }

  if (SECONDARY_TAB_ROUTES.has(pathname)) {
    return ROOT_ROUTE;
  }

  return null;
}

@Injectable({ providedIn: 'root' })
export class PwaBackNavigationService {
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly doc = inject(DOCUMENT);
  private readonly platform = inject(PWA_NAVIGATION_PLATFORM);
  private readonly destroyRef = inject(DestroyRef);

  private initialized = false;
  private currentPathname: string | null = null;
  private hasHomeBelow = false;
  private subRouteDepthFromTab = 0;
  private directEntryGuardArmed = false;
  private lastPoppedGuard: BfGuardState | null = null;
  private pendingSyntheticBackCount = 0;
  private pendingNavAfterPop: { route: string; replaceUrl: boolean } | null = null;
  private readonly overlayIds: string[] = [];
  private readonly closedByBackDialogIds = new Set<string>();
  private readonly closedByRouteChangeDialogIds = new Set<string>();
  private closedCustomOverlayForNavId: string | null = null;
  private isExitArmed = false;
  private exitTimer: ReturnType<typeof setTimeout> | null = null;

  init(): void {
    if (this.initialized || typeof window === 'undefined') {
      return;
    }

    this.initialized = true;

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        this.onNavigationEnd(event.urlAfterRedirects);
      });

    if (this.router.url && this.router.url !== '/' && this.currentPathname === null) {
      this.onNavigationEnd(this.router.url);
    }

    this.dialog.afterOpened.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((dialogRef) => {
      this.closedCustomOverlayForNavId = null;
      window.history.pushState(
        { ...this.buildNavOnlyState(), __bfOverlay: dialogRef.id },
        '',
        window.location.href,
      );
      this.overlayIds.push(dialogRef.id);

      dialogRef
        .afterClosed()
        .pipe(take(1))
        .subscribe(() => {
          this.removeOverlayId(dialogRef.id);
          if (
            this.closedByBackDialogIds.delete(dialogRef.id) ||
            this.closedByRouteChangeDialogIds.delete(dialogRef.id)
          ) {
            return;
          }

          if (this.getCurrentHistoryState()?.__bfOverlay === dialogRef.id) {
            this.pendingSyntheticBackCount++;
            window.history.back();
          }
        });
    });

    const onPopState = (event: PopStateEvent): void => {
      this.handlePopState(event);
    };
    const onUserInteraction = (): void => {
      this.handleUserInteraction();
    };
    const onOverlayOpened = (event: Event): void => {
      this.handleCustomOverlayOpened(event as CustomEvent<PwaOverlayEventDetail>);
    };
    const onOverlayClosed = (event: Event): void => {
      this.handleCustomOverlayClosed(event as CustomEvent<PwaOverlayEventDetail>);
    };
    const onNavigateTab = (event: Event): void => {
      this.handleNavigateTabEvent(event as CustomEvent<PwaNavigateTabDetail>);
    };

    window.addEventListener('popstate', onPopState);
    this.doc.addEventListener('pointerdown', onUserInteraction, { capture: true, passive: true });
    this.doc.addEventListener('keydown', onUserInteraction, { capture: true, passive: true });
    this.doc.addEventListener(PWA_OVERLAY_EVENTS.opened, onOverlayOpened);
    this.doc.addEventListener(PWA_OVERLAY_EVENTS.closed, onOverlayClosed);
    this.doc.addEventListener(PWA_OVERLAY_EVENTS.navigateTab, onNavigateTab);

    this.destroyRef.onDestroy(() => {
      this.clearExitArm();
      window.removeEventListener('popstate', onPopState);
      this.doc.removeEventListener('pointerdown', onUserInteraction, { capture: true });
      this.doc.removeEventListener('keydown', onUserInteraction, { capture: true });
      this.doc.removeEventListener(PWA_OVERLAY_EVENTS.opened, onOverlayOpened);
      this.doc.removeEventListener(PWA_OVERLAY_EVENTS.closed, onOverlayClosed);
      this.doc.removeEventListener(PWA_OVERLAY_EVENTS.navigateTab, onNavigateTab);
    });
  }

  private onNavigationEnd(urlAfterRedirects: string): void {
    const nextPathname = extractPathname(urlAfterRedirects);
    const prevPathname = this.currentPathname;
    this.currentPathname = nextPathname;

    if (
      prevPathname !== null &&
      prevPathname !== nextPathname &&
      this.dialog.openDialogs.length > 0
    ) {
      for (const openDialog of this.dialog.openDialogs) {
        this.closedByRouteChangeDialogIds.add(openDialog.id);
      }
      this.dialog.closeAll();
    }

    this.closedCustomOverlayForNavId = null;

    if (isAuthOrPublicRoute(nextPathname)) {
      this.hasHomeBelow = false;
      this.subRouteDepthFromTab = 0;
      this.directEntryGuardArmed = false;
      this.overlayIds.length = 0;
      this.clearExitArm();
      this.lastPoppedGuard = null;
      return;
    }

    if (nextPathname === ROOT_ROUTE) {
      this.hasHomeBelow = false;
      this.subRouteDepthFromTab = 0;
      this.directEntryGuardArmed = false;
      if (this.lastPoppedGuard === 'active') {
        this.replaceCurrentGuard('active');
      } else if (!this.getCurrentHistoryState()?.__bfGuard) {
        this.replaceCurrentGuard('root');
      }
      this.lastPoppedGuard = null;
      return;
    }

    if (SECONDARY_TAB_ROUTES.has(nextPathname)) {
      if (prevPathname === ROOT_ROUTE) {
        this.hasHomeBelow = true;
        this.subRouteDepthFromTab = 0;
        this.directEntryGuardArmed = false;
      } else if (prevPathname !== null && prevPathname in ROUTE_PARENT_MAP) {
        this.subRouteDepthFromTab = 0;
        if (this.directEntryGuardArmed) {
          this.replaceCurrentGuard('active');
        } else if (!this.hasHomeBelow && !this.getCurrentHistoryState()?.__bfGuard) {
          this.replaceCurrentGuard('root');
        }
      } else if (prevPathname !== null && SECONDARY_TAB_ROUTES.has(prevPathname)) {
        if (this.directEntryGuardArmed) {
          this.replaceCurrentGuard('active');
        }
      } else {
        this.hasHomeBelow = false;
        this.subRouteDepthFromTab = 0;
        this.directEntryGuardArmed = false;
        this.replaceCurrentGuard('root');
      }
      this.lastPoppedGuard = null;
      return;
    }

    if (nextPathname in ROUTE_PARENT_MAP) {
      if (prevPathname === ROUTE_PARENT_MAP[nextPathname]) {
        this.subRouteDepthFromTab = 1;
      } else if (prevPathname === null) {
        this.hasHomeBelow = false;
        this.subRouteDepthFromTab = 0;
        this.directEntryGuardArmed = false;
        this.replaceCurrentGuard('root');
      }
      this.lastPoppedGuard = null;
    }
  }

  private handlePopState(event: PopStateEvent): void {
    if (this.pendingSyntheticBackCount > 0) {
      this.pendingSyntheticBackCount--;
      if (this.pendingSyntheticBackCount === 0 && this.pendingNavAfterPop !== null) {
        const nav = this.pendingNavAfterPop;
        this.pendingNavAfterPop = null;
        this.schedulePostPopNavigation(nav.route, nav.replaceUrl);
      }
      return;
    }

    // Priority 1: Close topmost MatDialog
    if (this.dialog.openDialogs.length > 0) {
      const topDialog = this.dialog.openDialogs[this.dialog.openDialogs.length - 1];
      this.closedByBackDialogIds.add(topDialog.id);
      this.removeOverlayId(topDialog.id);
      topDialog.close();
      return;
    }

    // Priority 2: Close custom overlays such as mat-sidenav or ai-chat-sidenav
    const overlayCountBefore = this.overlayIds.length;
    const topOverlayId = this.overlayIds[this.overlayIds.length - 1] ?? null;
    const interceptEvent = new CustomEvent(PWA_OVERLAY_EVENTS.backIntercept, {
      cancelable: true,
      detail: { overlayId: topOverlayId },
    });
    this.doc.dispatchEvent(interceptEvent);
    if (interceptEvent.defaultPrevented) {
      if (this.overlayIds.length === overlayCountBefore && topOverlayId !== null) {
        this.overlayIds.pop();
      }
      return;
    }

    const poppedState = (event.state ?? null) as BfHistoryState | null;
    this.lastPoppedGuard = poppedState?.__bfGuard ?? null;
    const browserPathname = extractPathname(window.location.pathname);

    // Priority 3: Redirect direct-entry non-root routes to parent or /home
    if (this.currentPathname && !isAuthOrPublicRoute(this.currentPathname)) {
      if (poppedState?.__bfGuard === 'root' && browserPathname !== ROOT_ROUTE) {
        const parent = getParentRoute(this.currentPathname);
        if (parent) {
          this.directEntryGuardArmed = false;
          this.schedulePostPopNavigation(parent, true);
          return;
        }
      }

      if (
        SECONDARY_TAB_ROUTES.has(this.currentPathname) &&
        SECONDARY_TAB_ROUTES.has(browserPathname)
      ) {
        this.schedulePostPopNavigation(ROOT_ROUTE, true);
        return;
      }
    }

    // Priority 4: Double-back to exit on /home in standalone non-iOS PWA
    if (
      browserPathname === ROOT_ROUTE &&
      this.currentPathname === ROOT_ROUTE &&
      poppedState?.__bfGuard === 'root' &&
      this.isDoubleBackExitEnabled()
    ) {
      this.armExitPrompt();
    }
  }

  private handleUserInteraction(): void {
    if (this.isExitArmed) {
      this.clearExitArm();
    }

    if (!this.currentPathname || isAuthOrPublicRoute(this.currentPathname)) {
      return;
    }

    if (this.overlayIds.length > 0 || this.dialog.openDialogs.length > 0) {
      return;
    }

    if (this.getCurrentHistoryState()?.__bfGuard !== 'root') {
      return;
    }

    const shouldArmRootExit = this.currentPathname === ROOT_ROUTE && this.isDoubleBackExitEnabled();
    const shouldArmDirectNonRoot =
      this.currentPathname !== ROOT_ROUTE && !this.hasHomeBelow && this.subRouteDepthFromTab === 0;

    if (!shouldArmRootExit && !shouldArmDirectNonRoot) {
      return;
    }

    window.history.pushState(
      { ...this.buildNavOnlyState(), __bfGuard: 'active' },
      '',
      window.location.href,
    );
    if (this.currentPathname !== ROOT_ROUTE) {
      this.directEntryGuardArmed = true;
    }
  }

  private handleCustomOverlayOpened(event: CustomEvent<PwaOverlayEventDetail>): void {
    const id = event.detail?.id;
    if (!id || this.overlayIds[this.overlayIds.length - 1] === id) {
      return;
    }

    this.closedCustomOverlayForNavId = null;
    window.history.pushState(
      { ...this.buildNavOnlyState(), __bfOverlay: id },
      '',
      window.location.href,
    );
    this.overlayIds.push(id);
  }

  private handleCustomOverlayClosed(event: CustomEvent<PwaOverlayEventDetail>): void {
    const id = event.detail?.id;
    const reason = event.detail?.reason;
    if (!id) {
      return;
    }

    this.removeOverlayId(id);

    if (reason === 'navigation') {
      this.closedCustomOverlayForNavId = id;
      return;
    }

    if (reason === 'back') {
      return;
    }

    if (this.getCurrentHistoryState()?.__bfOverlay === id) {
      this.pendingSyntheticBackCount++;
      window.history.back();
    }
  }

  private handleNavigateTabEvent(event: CustomEvent<PwaNavigateTabDetail>): void {
    const rawRoute = event.detail?.route;
    if (!rawRoute) {
      return;
    }

    event.preventDefault();
    this.navigateToTab(extractPathname(rawRoute));
  }

  private navigateToTab(targetRoute: string): void {
    const hadSidenav =
      this.closedCustomOverlayForNavId === 'sidenav' &&
      this.getCurrentHistoryState()?.__bfOverlay === 'sidenav';
    this.closedCustomOverlayForNavId = null;

    const current = this.currentPathname ?? extractPathname(this.router.url);

    // Case 1: Already on the target tab
    if (targetRoute === current) {
      if (hadSidenav) {
        this.pendingSyntheticBackCount++;
        window.history.back();
      }
      return;
    }

    // Case 2: Navigating back to /home
    if (targetRoute === ROOT_ROUTE) {
      if (this.hasHomeBelow) {
        const steps = 1 + this.subRouteDepthFromTab + (hadSidenav ? 1 : 0);
        window.history.go(-steps);
        return;
      }

      if (this.directEntryGuardArmed) {
        const steps = 1 + this.subRouteDepthFromTab + (hadSidenav ? 1 : 0);
        this.directEntryGuardArmed = false;
        this.pendingSyntheticBackCount++;
        this.pendingNavAfterPop = { route: ROOT_ROUTE, replaceUrl: true };
        window.history.go(-steps);
        return;
      }

      const steps = this.subRouteDepthFromTab + (hadSidenav ? 1 : 0);
      if (steps > 0) {
        this.pendingSyntheticBackCount++;
        this.pendingNavAfterPop = { route: ROOT_ROUTE, replaceUrl: true };
        window.history.go(-steps);
        return;
      }

      void this.router.navigate([ROOT_ROUTE], { replaceUrl: true });
      return;
    }

    // Case 3: Navigating to a secondary tab (/dashboard, /budget, /settings)
    if (SECONDARY_TAB_ROUTES.has(targetRoute)) {
      if (current === ROOT_ROUTE) {
        void this.router.navigate([targetRoute], hadSidenav ? { replaceUrl: true } : undefined);
        return;
      }

      const steps = this.subRouteDepthFromTab + (hadSidenav ? 1 : 0);
      if (steps > 0) {
        this.pendingSyntheticBackCount++;
        this.pendingNavAfterPop = { route: targetRoute, replaceUrl: true };
        window.history.go(-steps);
        return;
      }

      void this.router.navigate([targetRoute], { replaceUrl: true });
    }
  }

  private schedulePostPopNavigation(route: string, replaceUrl: boolean): void {
    // Defer past Angular Location's setTimeout(popstate) sync so it cannot cancel this navigation.
    setTimeout(() => {
      void this.router.navigate([route], { replaceUrl });
    }, 0);
  }

  private isDoubleBackExitEnabled(): boolean {
    return this.platform.isStandalonePwa() && !this.platform.isIos();
  }

  private armExitPrompt(): void {
    this.clearExitArm();
    this.isExitArmed = true;
    this.exitTimer = setTimeout(() => {
      this.isExitArmed = false;
      this.exitTimer = null;
    }, PWA_BACK_EXIT_WINDOW_MS);

    const message = $localize`:@@pwa.back.pressAgainToExit:Naciśnij ponownie, aby wyjść`;
    this.snackBar.open(message, undefined, {
      duration: PWA_BACK_EXIT_WINDOW_MS,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
    });
  }

  private clearExitArm(): void {
    this.isExitArmed = false;
    if (this.exitTimer !== null) {
      clearTimeout(this.exitTimer);
      this.exitTimer = null;
    }
  }

  private getCurrentHistoryState(): BfHistoryState | null {
    const state = window.history.state;
    if (state && typeof state === 'object') {
      return state as BfHistoryState;
    }
    return null;
  }

  private buildNavOnlyState(): Record<string, unknown> {
    const current = this.getCurrentHistoryState();
    if (!current) {
      return {};
    }

    const { __bfGuard: _guard, __bfOverlay: _overlay, ...rest } = current;
    return rest;
  }

  private replaceCurrentGuard(guard: BfGuardState): void {
    window.history.replaceState(
      { ...this.buildNavOnlyState(), __bfGuard: guard },
      '',
      window.location.href,
    );
  }

  private removeOverlayId(id: string): void {
    const index = this.overlayIds.lastIndexOf(id);
    if (index !== -1) {
      this.overlayIds.splice(index, 1);
    }
  }
}
