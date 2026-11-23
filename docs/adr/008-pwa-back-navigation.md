# ADR-008: PWA Back Navigation & Overlay History Management

- **Status:** accepted
- **Date:** 2026-11-22
- **Deciders:** Architect, Business Analyst, Product Owner
- **Supersedes:** —
- **Superseded by:** —

## Kontekst

Aplikacja **Budget Fort** działa jako zainstalowana Progressive Web App (`display: "standalone"` w `manifest.webmanifest`) na urządzeniach mobilnych oraz w przeglądarkach desktopowych. W dotychczasowej architekturze:

1. Otwarte okna dialogowe `MatDialog` (w tym pełnoekranowy formularz dodawania/edycji transakcji oraz zagnieżdżone dialogi potwierdzeń) i boczne menu `mat-sidenav` nie tworzyły własnych wpisów w stosie historii przeglądarki (`window.history`), przez co naciśnięcie przycisku lub gestu **Wstecz** zamiast zamknąć nakładkę opuszczało widok lub zamykało całą aplikację PWA.
2. Przełączanie zakładek dolnej nawigacji (`/home`, `/dashboard`, `/budget`, `/settings`) odkładało liniowy stos historii, a brak obsługi cofania z zakładek drugorzędnych (po odświeżeniu lub przejściu między zakładkami) zamykał PWA zamiast wracać na ekran główny `/home`.
3. Na ekranie głównym `/home` w trybie standalone pojedyncze przypadkowe Wstecz natychmiast zamykało aplikację bez ostrzeżenia.
4. Nawigacje związane z autoryzacją (logowanie, tryb Gościa, dołączanie do gospodarstwa `/join`, wylogowanie) nie używały `replaceUrl: true`, zostawiając ekrany `/auth/login` lub chronione trasy w historii cofania.

## Decyzja

1. **Centralny serwis `PwaBackNavigationService` w `apps/budget-fort`:**
   - Zlokalizowany w `apps/budget-fort/src/app/services/pwa-back-navigation.service.ts` i inicjalizowany w `App.ngOnInit()`.
   - Wykrywanie środowiska oparte o wstrzykiwalny token DI `PWA_NAVIGATION_PLATFORM` (`isStandalonePwa()`, `isIos()`), co umożliwia w pełni deterministyczne testowanie w Vitest i Playwright.
   - Obsługa zdarzeń Wstecz (`popstate`) w ścisłej hierarchii priorytetów:
     1. Zamknięcie najwyższego otwartego `MatDialog`,
     2. Zamknięcie otwartego `mat-sidenav`,
     3. Cofnięcie z podtrasy (np. `/settings/recurring` → `/settings`) lub z zakładki drugorzędnej (`/dashboard`, `/budget`, `/settings`) bezpośrednio na `/home` (wzorzec Material Bottom Navigation — Opcja A),
     4. Na `/home` w trybie zainstalowanej PWA (`standalone`, poza iOS): pojedyncze Wstecz wyświetla `MatSnackBar` (_„Naciśnij ponownie, aby wyjść”_) na `2000 ms`, a drugie Wstecz w tym oknie pozwala przeglądarce zamknąć aplikację.

2. **Bezpieczeństwo dialogów zagnieżdżonych (`MAT_DIALOG_DEFAULT_OPTIONS`):**
   - W `apps/budget-fort/src/app/app.config.ts` ustawiamy `MAT_DIALOG_DEFAULT_OPTIONS` z `{ closeOnNavigation: false }`.
   - Zapobiega to automatycznemu zamykaniu wszystkich otwartych dialogów przez Angular CDK/Material podczas czyszczenia wpisu historii pojedynczego dialogu potomnego (`history.back()`).
   - Zamykanie wszystkich dialogów przy faktycznej nawigacji do innej trasy realizuje bezpośrednio `PwaBackNavigationService` wyłącznie przy zmianie `pathname` w `NavigationEnd`.

3. **Rozdzielenie modułów Nx przez protokół `CustomEvent` na `document`:**
   - Aby zachować granice modułów (`type:app` vs `type:feature` / `type:ui`) oraz lazy-loading modułów tras, komunikacja między `PwaBackNavigationService` (`apps/budget-fort`) a komponentami w `libs/transaction` i `libs/budget` odbywa się poprzez zdarzenia `CustomEvent` na `document`:
     - `bf:overlay-opened` / `bf:overlay-closed` / `bf:back-intercept` dla `mat-sidenav` w `TransactionShellComponent`,
     - `bf:navigate-tab` dla spójnej nawigacji Opcji A w `TransactionBottomNavComponent`, `TransactionNavigationDrawerComponent` i `BudgetQuickActionsComponent` (z lokalnym fallbackiem w izolowanych testach jednostkowych).
   - Z elementów nawigacyjnych usunięto `RouterLink` / `RouterModule` przy zachowaniu semantycznych linków `<a [attr.href]="...">`, aby uniknąć wyścigu podwójnej nawigacji z obsługą `bf:navigate-tab`.

4. **Zgodność z Chromium _History Manipulation Intervention_:**
   - Stan bazowy oznaczony jest znacznikiem `{ __bfGuard: 'root' }` poprzez `history.replaceState`.
   - Wpis strażnika `{ __bfGuard: 'active' }` jest dopisywany przez `history.pushState` **wyłącznie** synchronicznie w odpowiedzi na rzeczywistą interakcję użytkownika (`pointerdown` / `keydown`), nigdy w `ngOnInit`, `popstate` ani `setTimeout`.
   - Po route-changing `popstate`, gdy Angular Router (`HistoryStateManager`) nadpisze `history.state`, `PwaBackNavigationService` przywraca znacznik `__bfGuard: 'active'` na `NavigationEnd` poprzez `replaceState`.

5. **Higiena historii autoryzacji:**
   - Wszystkie przekierowania po zalogowaniu, wyborze trybu Gościa (`AuthScreenStateService`), dołączeniu do gospodarstwa (`JoinHouseholdComponent`) oraz po wylogowaniu (`TransactionHeaderToolbarComponent`, `TransactionNavigationDrawerComponent`) przekazują `{ replaceUrl: true }`.

## Rozważane alternatywy

### Alternatywa 1: Statyczny import komponentów/serwisów shell z `libs/transaction` do `apps/budget-fort`

- **Plusy:** Bezpośrednie wywołania metod między serwisem aplikacji a `TransactionShellComponent`.
- **Minusy:** Złamanie lazy-loadingu `featureTransactionRoutes` lub naruszenie reguł `@nx/enforce-module-boundaries` w stronę przeciwną.
- **Dlaczego odrzucono:** Protokół `CustomEvent` na `document` zapewnia pełną separację i niezależne testowanie obu warstw.

### Alternatywa 2: Pozostawienie `closeOnNavigation: true` na `MatDialog`

- **Plusy:** Brak potrzeby dodatkowej konfiguracji w `app.config.ts`.
- **Minusy:** Przy zagnieżdżonych dialogach (np. edycja kategorii → potwierdzenie usunięcia) programowe zamknięcie górnego dialogu wywołuje `history.back()`, co w CDK uruchamia `popstate` i zamyka także dialog podrzędny.
- **Dlaczego odrzucono:** Rozwiązanie niestabilne w kluczowych przepływach aplikacji.

### Alternatywa 3: Podwójne Wstecz również w zwykłej przeglądarce desktopowej i na iOS

- **Plusy:** Jednolite zachowanie niezależnie od platformy.
- **Minusy:** Na desktopie przejmowanie przycisku Wstecz jest sprzeczne z oczekiwaniami użytkownika, a na iOS PWA gest cofania nie zamyka aplikacji — toast wprowadzałby w błąd.
- **Dlaczego odrzucono:** Mechanizm podwójnego wyjścia ograniczono do `display-mode: standalone` na platformach innych niż iOS.

## Konsekwencje

### Pozytywne

- Przycisk/gest Wstecz w PWA zachowuje się jak w natywnej aplikacji mobilnej (nakładki → ekran nadrzędny / `/home` → podwójne Wstecz, aby wyjść).
- Brak martwych wpisów w historii po zamknięciu modali lub menu bocznego przyciskiem UI.
- Brak cofania po zalogowaniu na ekran logowania oraz po wylogowaniu do aplikacji.
- Pełna testowalność w Vitest i Playwright dzięki tokenowi `PWA_NAVIGATION_PLATFORM`.

### Negatywne

- Brak możliwości przechwycenia Wstecz w sesji Chromium przed pierwszą interakcją użytkownika (świadome ograniczenie polityki przeglądarek Chromium _History Manipulation Intervention_).
- Komponenty nawigacyjne muszą emitować `bf:navigate-tab` zamiast bezpośredniego używania dyrektywy `routerLink`, aby utrzymać jednolity stos historii Opcji A.
