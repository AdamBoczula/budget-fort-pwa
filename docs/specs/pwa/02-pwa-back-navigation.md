# Spec: Obsługa przycisku Wstecz w PWA (PWA Back Navigation & Overlay History)

## Metadata

- **Author:** Business Analyst & Architect
- **Date:** 2026-11-22
- **Status:** implemented
- **Domain:** pwa | navigation

---

## Cel biznesowy

Zapewnienie intuicyjnej, zgodnej ze wzorcami natywnych aplikacji mobilnych obsługi systemowego przycisku i gestu „Wstecz” w aplikacji Budget Fort PWA — tak aby Wstecz zamykał otwarte okna dialogowe i menu boczne, wracał z zakładek drugorzędnych na ekran główny (`/home`), nie cofał na ekrany logowania oraz chronił użytkownika przed przypadkowym zamknięciem zainstalowanej PWA poprzez mechanizm podwójnego Wstecz.

---

## Zakres (Scope)

### W scope

1. **Hierarchia priorytetów obsługi Wstecz (`popstate`):**
   - **Priorytet 1:** Zamknięcie najwyższego otwartego okna dialogowego `MatDialog` (z obsługą dialogów zagnieżdżonych, np. potwierdzenie usunięcia nad edycją kategorii).
   - **Priorytet 2:** Zamknięcie otwartego bocznego menu nawigacyjnego (`mat-sidenav` w `TransactionShellComponent`).
   - **Priorytet 3:** Cofnięcie z podtrasy (np. `/settings/recurring` → `/settings`) lub z zakładki drugorzędnej (`/dashboard`, `/budget`, `/settings`) bezpośrednio na ekran główny `/home` (Opcja A — model Material Bottom Navigation).
   - **Priorytet 4:** Na ekranie głównym `/home` (gdy brak otwartych nakładek) w trybie zainstalowanej PWA (`display-mode: standalone`, poza iOS) — mechanizm „podwójne Wstecz, aby wyjść” z komunikatem `MatSnackBar` przez 2 s (_„Naciśnij ponownie, aby wyjść”_ / EN: _„Press back again to exit”_).
2. **Higiena historii zakładek (Opcja A):**
   - Przełączanie między zakładkami drugorzędnymi (`/dashboard` ↔ `/budget` ↔ `/settings`) w dolnej nawigacji (`TransactionBottomNavComponent`), menu bocznym (`TransactionNavigationDrawerComponent`) i szybkich akcjach budżetu (`BudgetQuickActionsComponent`) odbywa się z `replaceUrl: true`, aby stos historii zawierał co najwyżej `[/home, /<zakładka>]`.
   - Powrót do `/home` z zakładki drugorzędnej nie dokłada zduplikowanego wpisu `/home` na stosie (używa `location.back()` gdy `/home` znajduje się pod bieżącą zakładką lub `replaceUrl: true` po wejściu bezpośrednim/odświeżeniu).
   - Bezpośrednie wejście/odświeżenie na `/dashboard`, `/budget`, `/settings` (lub `/settings/recurring`) po pierwszej interakcji również cofa na ekran nadrzędny (`/settings` → `/home`) zamiast zamykać PWA.
3. **Higiena historii autoryzacji (`replaceUrl: true`):**
   - Po zalogowaniu (email, Google, tryb Gościa w `AuthScreenStateService`) i po dołączeniu do gospodarstwa (`JoinHouseholdComponent`) przekierowanie do aplikacji używa `replaceUrl: true` — Wstecz nie wraca na `/auth/login` ani `/join`.
   - Po wylogowaniu (`TransactionHeaderToolbarComponent`, `TransactionNavigationDrawerComponent`) przejście na `/auth/login` używa `replaceUrl: true` — Wstecz nie próbuje wracać na chronione trasy.
4. **i18n:**
   - Dodanie tłumaczenia komunikatu wyjścia w `apps/budget-fort/src/locale/messages.en.xlf` (`@@pwa.back.pressAgainToExit`).

### Out of scope

1. Wymuszanie podwójnego Wstecz w zwykłej przeglądarce desktopowej oraz na iOS (gdzie gest swipe-back nie zamyka aplikacji PWA).
2. Obejście polityki przeglądarek Chromium _History Manipulation Intervention_ dla sesji bez żadnej interakcji użytkownika (jeśli użytkownik otworzy PWA i niczego nie dotykając od razu wciśnie Wstecz, aplikacja zamyka się natywnie).
3. Własne animacje przejść stron (Android Predictive Back obsługiwane natywnie przez przeglądarkę).

---

## Use Cases (UC)

### UC-1: Zamknięcie otwartego okna dialogowego przyciskiem Wstecz

- **Aktor:** Użytkownik
- **Precondition:** Użytkownik otworzył okno dialogowe `MatDialog` (np. pełnoekranowy formularz dodawania/edycji transakcji lub dialog zagnieżdżony, jak potwierdzenie usunięcia nad edycją kategorii).
- **Main flow:**
  1. Użytkownik naciska systemowy przycisk lub wykonuje gest Wstecz.
  2. System wykrywa otwarty `MatDialog` na szczycie stosu nakładek i zamyka wyłącznie najwyższy dialog bez zmiany bieżącej trasy.
  3. Jeśli pod spodem był otwarty dialog nadrzędny, pozostaje on otwarty i aktywny; kolejne Wstecz zamyka dialog nadrzędny.
- **Postcondition:** Dialog zostaje zamknięty, użytkownik pozostaje na tym samym ekranie, a aplikacja nie zostaje opuszczona.

### UC-2: Zamknięcie otwartego menu bocznego (`mat-sidenav`) przyciskiem Wstecz

- **Aktor:** Użytkownik
- **Precondition:** Użytkownik otworzył boczne menu nawigacyjne (`mat-sidenav`) w `TransactionShellComponent`.
- **Main flow:**
  1. Użytkownik naciska przycisk lub wykonuje gest Wstecz.
  2. System wykrywa otwarte menu boczne (brak dialogów nad nim) i zamyka `mat-sidenav` bez zmiany bieżącej trasy.
  3. Alternatywnie: jeśli użytkownik kliknie pozycję menu wewnątrz otwartego drawera, system zamyka drawer i nawiguje do wybranej zakładki bez konfliktu w historii przeglądarki.
- **Postcondition:** Drawer jest zamknięty, bieżący stan historii przeglądarki jest spójny z aktualnym widokiem.

### UC-3: Powrót z zakładki drugorzędnej lub podtrasy zgodnie z Opcją A

- **Aktor:** Użytkownik
- **Precondition:** Brak otwartych dialogów ani menu bocznego; użytkownik znajduje się na zakładce drugorzędnej (`/dashboard`, `/budget`, `/settings`) lub podtrasie (`/settings/recurring`).
- **Main flow:**
  1. Użytkownik przeszedł z `/home` przez kolejne zakładki (np. `/home` → `/dashboard` → `/budget` → `/settings`) albo wszedł na `/settings/recurring`.
  2. Użytkownik naciska Wstecz na `/settings/recurring` → system cofa go do `/settings`.
  3. Użytkownik naciska Wstecz na zakładce drugorzędnej (`/dashboard`, `/budget`, `/settings`) → system cofa go bezpośrednio na ekran główny `/home` (pomijając inne odwiedzone wcześniej zakładki drugorzędne).
- **Postcondition:** Użytkownik znajduje się na `/home` (lub na `/settings` w pierwszym kroku z `/settings/recurring`), a na `/home` stos historii nie zawiera powrotów do zakładki drugorzędnej.

### UC-4: Ochrona przed przypadkowym wyjściem na `/home` w trybie PWA standalone

- **Aktor:** Użytkownik
- **Precondition:** Aplikacja działa w trybie zainstalowanej PWA (`display-mode: standalone`, urządzenie inne niż iOS), użytkownik znajduje się na `/home`, nie ma otwartych nakładek i wykonał wcześniej interakcję w sesji.
- **Main flow:**
  1. Użytkownik naciska Wstecz po raz pierwszy.
  2. System przechwytuje cofnięcie i wyświetla `MatSnackBar` z komunikatem _„Naciśnij ponownie, aby wyjść”_ na 2 sekundy; aplikacja pozostaje otwarta na `/home`.
  3. Jeśli użytkownik naciśnie Wstecz ponownie w ciągu 2 sekund → system pozwala przeglądarce zamknąć PWA.
  4. Jeśli użytkownik nie naciśnie Wstecz w ciągu 2 sekund → okno potwierdzenia wygasa, a po kolejnej interakcji użytkownika strażnik wyjścia ponownie chroni ekran `/home`.
- **Postcondition:** Przypadkowe pojedyncze Wstecz nie zamyka aplikacji PWA; świadome podwójne Wstecz w ciągu 2 s wychodzi z aplikacji.

### UC-5: Higiena historii podczas logowania i wylogowania

- **Aktor:** Użytkownik
- **Precondition:** Użytkownik loguje się (email, Google, tryb Gościa), dołącza do gospodarstwa przez `/join` lub wylogowuje się z aplikacji.
- **Main flow:**
  1. Po pomyślnym uwierzytelnieniu lub dołączeniu do gospodarstwa system przekierowuje do aplikacji z `replaceUrl: true`.
  2. Użytkownik naciska Wstecz na `/home` → system nie wraca na `/auth/login` ani `/join`.
  3. Gdy użytkownik kliknie „Wyloguj”, system przekierowuje na `/auth/login` z `replaceUrl: true`.
  4. Użytkownik naciska Wstecz na `/auth/login` → system nie próbuje wracać na chronione trasy aplikacji.
- **Postcondition:** Stos historii nie zawiera nieaktualnych ekranów autoryzacji ani chronionych ekranów po wylogowaniu.

---

## Edge Cases

- **Edge Case 1: Zagnieżdżone dialogi (`CategoryEditDialogComponent` + `DeleteConfirmDialog`)**
  - **Oczekiwane zachowanie:** Wstecz zamyka wyłącznie najwyższy otwarty dialog, pozostawiając dialog podrzędny otwarty. Programowe zamknięcie dialogu (Anuluj/Zapisz) sprząta wyłącznie własny wpis historii bez przypadkowego zamknięcia dialogu znajdującego się pod spodem (wymaga `MAT_DIALOG_DEFAULT_OPTIONS: { closeOnNavigation: false }` oraz kontrolowanego zamykania dialogów przez serwis wyłącznie przy rzeczywistej zmianie ścieżki URL).
- **Edge Case 2: Programowe zamknięcie dialogu lub drawera (kliknięcie „Zapisz”, „Anuluj”, tła lub klawisz Escape)**
  - **Oczekiwane zachowanie:** System automatycznie sprząta przypisany temu overlayowi wpis historii bez wywoływania niezamierzonej nawigacji wstecz przy kolejnym naciśnięciu Wstecz przez użytkownika.
- **Edge Case 3: Kliknięcie linku nawigacyjnego wewnątrz otwartego `mat-sidenav`**
  - **Oczekiwane zachowanie:** Brak wyścigu (race condition) między sprzątaniem wpisu historii drawera a nawigacją do docelowej zakładki — drawer zamyka się płynnie, a użytkownik trafia na wybrany ekran z poprawnym stanem historii.
- **Edge Case 4: Bezpośrednie wejście lub odświeżenie strony na `/settings`, `/budget`, `/dashboard` lub `/settings/recurring`**
  - **Oczekiwane zachowanie:** Nawet jeśli `/home` nie znajdowało się wcześniej w historii przeglądarki, po pierwszej interakcji użytkownika Wstecz cofa użytkownika do ekranu nadrzędnego (`/settings/recurring` → `/settings`, a z zakładki drugorzędnej → `/home`) zamiast zamykać PWA.
- **Edge Case 5: Ograniczenie Chromium _History Manipulation Intervention_**
  - **Oczekiwane zachowanie:** Wywołania `history.pushState` dla strażnika wyjścia wykonywane są wyłącznie w ramach rzeczywistej interakcji użytkownika (`pointerdown` / `keydown`), nigdy w `ngOnInit` ani wewnątrz `setTimeout` bez gestu użytkownika. Jeśli użytkownik uruchomi PWA i przed jakąkolwiek interakcją wciśnie Wstecz, aplikacja zamyka się natywnie bez blokowania.
- **Edge Case 6: Platformy inne niż Android standalone (przeglądarka desktopowa, iOS Safari PWA)**
  - **Oczekiwane zachowanie:** Komunikat „Naciśnij ponownie, aby wyjść” nie jest wyświetlany; nadal działają zamykanie dialogów i drawera przez Wstecz, nawigacja zakładek wg Opcji A oraz czysty stos autoryzacji.
- **Edge Case 7: Praca w trybie offline**
  - **Oczekiwane zachowanie:** Cała obsługa nawigacji wstecz działa wyłącznie lokalnie (Browser History API + Angular Router), bez żadnych zależności sieciowych.

---

## Acceptance Criteria (AC)

### AC-1: Wstecz zamyka najwyższy otwarty `MatDialog`

- **Given:** Użytkownik znajduje się na dowolnej trasie (np. `/home`) i ma otwarty `MatDialog` (pojedynczy lub dwa dialogi zagnieżdżone).
- **When:** Użytkownik wywołuje zdarzenie Wstecz (`popstate`).
- **Then:** Zamknięty zostaje wyłącznie najwyższy dialog, bieżąca trasa nie ulega zmianie, a w przypadku dialogów zagnieżdżonych dialog podrzędny pozostaje otwarty.

### AC-2: Programowe zamknięcie `MatDialog` nie zostawia martwego wpisu historii

- **Given:** Użytkownik otworzył `MatDialog` i zamknął go przez UI (Zapisz, Anuluj, kliknięcie tła lub Escape).
- **When:** Użytkownik następnie naciska Wstecz (np. na zakładce `/settings` lub w kolejnej akcji nawigacji).
- **Then:** Następuje natychmiastowa właściwa reakcja nawigacji Wstecz (bez konieczności „pustego” wciśnięcia Wstecz do usunięcia śmieciowego wpisu z historii).

### AC-3: Wstecz zamyka otwarte menu boczne (`mat-sidenav`) bez konfliktu przy kliknięciu linku

- **Given:** Użytkownik ma otwarty `mat-sidenav` w `TransactionShellComponent`.
- **When:** Użytkownik naciska Wstecz.
- **Then:** `mat-sidenav` zostaje zamknięty, a bieżąca trasa pozostaje bez zmian.
- **When (wariant nawigacji z drawera):** Użytkownik klika link do zakładki w otwartym `mat-sidenav`.
- **Then:** Drawer zamyka się i następuje nawigacja do wybranej zakładki bez wyścigu (race condition) cofającego nawigację.

### AC-4: Nawigacja Wstecz między zakładkami i podtrasami działa zgodnie z Opcją A

- **Given:** Użytkownik przeszedł ścieżkę `/home` → `/dashboard` → `/budget` → `/settings`.
- **When:** Użytkownik naciska Wstecz raz.
- **Then:** Aplikacja przenosi użytkownika bezpośrednio na `/home` (z pominięciem `/budget` i `/dashboard`).
- **Given (podtrasa):** Użytkownik przeszedł `/home` → `/settings` → `/settings/recurring`.
- **When:** Użytkownik naciska Wstecz pierwszy raz, a następnie drugi raz.
- **Then:** Pierwsze Wstecz wraca na `/settings`, a drugie Wstecz wraca na `/home`.

### AC-5: Powrót kliknięciem do `/home` z zakładki drugorzędnej nie tworzy pętli historii

- **Given:** Użytkownik przeszedł `/home` → `/dashboard`, a następnie kliknął zakładkę „Start” (`/home`) w dolnej nawigacji, drawerze lub szybkich akcjach budżetu.
- **When:** Użytkownik znajduje się na `/home`.
- **Then:** Pod bieżącym wpisem `/home` nie pozostaje śladowy wpis `/dashboard` (kolejne Wstecz na `/home` nie wraca z powrotem do `/dashboard`).

### AC-6: Bezpośrednie wejście lub odświeżenie zakładki drugorzędnej cofa na `/home`

- **Given:** Użytkownik otworzył bezpośrednio lub odświeżył stronę na `/settings` (brak `/home` na stosie historii przed tą trasą) i wykonał interakcję na stronie.
- **When:** Użytkownik naciska Wstecz.
- **Then:** Aplikacja przenosi użytkownika na `/home` zamiast opuszczać aplikację.

### AC-7: Podwójne Wstecz, aby wyjść w trybie PWA standalone (non-iOS)

- **Given:** Aplikacja działa w trybie `standalone` (poza iOS), użytkownik znajduje się na `/home` bez otwartych nakładek i wykonał interakcję.
- **When:** Użytkownik naciska Wstecz po raz pierwszy.
- **Then:** Aplikacja pozostaje na `/home` i wyświetla `MatSnackBar` z tekstem _„Naciśnij ponownie, aby wyjść”_ (EN: _„Press back again to exit”_) na czas 2000 ms.
- **When (drugie Wstecz w oknie 2 s):** Użytkownik naciska Wstecz po raz drugi przed upływem 2000 ms.
- **Then:** Aplikacja nie przechwytuje zdarzenia i pozwala przeglądarce zamknąć PWA.
- **When (po upływie 2 s):** Mija ponad 2000 ms, użytkownik wykonuje kolejną interakcję i naciska Wstecz.
- **Then:** Strażnik wyjścia znów chroni ekran `/home` i wyświetla komunikat ponownie zamiast zamykać aplikację.

### AC-8: Brak toastu wyjścia na desktopie oraz na iOS

- **Given:** Aplikacja działa w zwykłej karcie przeglądarki (nie `standalone`) lub na urządzeniu z iOS.
- **When:** Użytkownik naciska Wstecz na `/home`.
- **Then:** Komunikat `MatSnackBar` „Naciśnij ponownie, aby wyjść” nie jest wyświetlany.

### AC-9: Logowanie, dołączenie przez `/join` i wylogowanie używają `replaceUrl: true`

- **Given:** Użytkownik loguje się (email, Google lub tryb Gościa), kończy dołączanie do gospodarstwa (`/join`) lub wylogowuje się z aplikacji.
- **When:** Użytkownik naciska Wstecz bezpośrednio po przekierowaniu.
- **Then:** Po zalogowaniu lub `/join` Wstecz nie cofa na `/auth/login` ani `/join`; po wylogowaniu Wstecz nie cofa na chronione trasy aplikacji (`/home`).

---

## Architektura i Kontrakty Techniczne (propozycja do zatwierdzenia na Gate 2)

- **Powiązany ADR (do utworzenia po zatwierdzeniu):** `docs/adr/008-pwa-back-navigation.md`

### 1. Poszanowanie granic modułów Nx i lazy-loadingu

- Projekt `apps/budget-fort` (`type:app`) nie może statycznie importować `@feature-transaction` (aby nie złamać lazy-loadingu `featureTransactionRoutes`), a `libs/transaction` (`type:feature`) nie może importować z `apps/budget-fort`.
- Komunikacja pomiędzy `TransactionShellComponent` (`mat-sidenav`) a `PwaBackNavigationService` w `apps/budget-fort` odbywa się bez sprzężenia modułowego poprzez lekkie zdarzenia `CustomEvent` na obiekcie `document`:
  - `bf:overlay-opened` (szczegóły: `{ id: string }`) — emitowane przy otwarciu drawera,
  - `bf:overlay-closed` (szczegóły: `{ id: string }`) — emitowane przy zamknięciu drawera przez UI/backdrop,
  - `bf:back-intercept` (szczegóły: `{ id: string }`) — emitowane przez serwis do zamknięcia drawera przy cofnięciu z `popstate`.
- Okna `MatDialog` obsługiwane są bezpośrednio w `PwaBackNavigationService` poprzez subskrypcję `MatDialog.afterOpened`.

### 2. Kontrakt `PwaBackNavigationService` i konfiguracja platformy

- **Lokalizacja:** `apps/budget-fort/src/app/services/pwa-back-navigation.service.ts`
- **Token platformy (`PWA_NAVIGATION_PLATFORM`):** wstrzykiwalny interfejs dostarczający `isStandalonePwa(): boolean` oraz `isIos(): boolean` dla pełnej testowalności w Vitest i Playwright bez zależności od globalnego `navigator`/`matchMedia`.
- **API serwisu:**
  ```typescript
  @Injectable({ providedIn: 'root' })
  export class PwaBackNavigationService {
    init(): void;
  }
  ```
- **Inicjalizacja:** wywołanie `this.pwaBackNavigationService?.init()` w `App.ngOnInit()` (obok `this.pwaUpdateService?.init()`).
- **Bezpieczeństwo dialogów zagnieżdżonych:**
  - Rejestracja `MAT_DIALOG_DEFAULT_OPTIONS` z `{ closeOnNavigation: false }` w `apps/budget-fort/src/app/app.config.ts`, aby wewnętrzne manipulacje historią (np. czyszczenie wpisu po zamknięciu dialogu potomnego) nie wywoływały automatycznego zamknięcia dialogów podrzędnych przez CDK/Material.
  - `PwaBackNavigationService` zamyka otwarte dialogi wyłącznie w odpowiedzi na rzeczywistą zmianę ścieżki URL (`NavigationEnd` ze zmianą `pathname`).
- **Strażnik korzenia i zgodność z Chromium _History Manipulation Intervention_:**
  - Stan bazowy oznaczony znacznikiem `{ __bfGuard: 'root' }` przez `history.replaceState`.
  - Wpis strażnika `{ __bfGuard: 'active' }` przez `history.pushState` zakładany jest wyłącznie w obsłudze rzeczywistego gestu użytkownika (`pointerdown` / `keydown` na `document`), nigdy w `ngOnInit` ani asynchronicznie w `setTimeout`.
  - Handler `popstate` nie wywołuje `history.pushState` bezpośrednio przy obsłudze podwójnego Wstecz w sposób zapętlający stan.

### 3. Dotknięte moduły i pliki (planowane zmiany po zatwierdzeniu)

| Moduł                 | Plik                                                                                                        | Zmiana                                                                                       |
| --------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `budget-fort`         | `apps/budget-fort/src/app/services/pwa-back-navigation.service.ts`                                          | Nowy serwis obsługi Wstecz, stosu overlay i podwójnego Wstecz na `/home`                     |
| `budget-fort`         | `apps/budget-fort/src/app/services/pwa-back-navigation.service.spec.ts`                                     | Testy jednostkowe Vitest wszystkich priorytetów i edge case'ów                               |
| `budget-fort`         | `apps/budget-fort/src/app/app.config.ts`                                                                    | Provider `MAT_DIALOG_DEFAULT_OPTIONS` (`closeOnNavigation: false`)                           |
| `budget-fort`         | `apps/budget-fort/src/app/app.ts`                                                                           | Wywołanie `pwaBackNavigationService?.init()` w `ngOnInit()`                                  |
| `budget-fort`         | `apps/budget-fort/src/locale/messages.en.xlf`                                                               | Tłumaczenie `@@pwa.back.pressAgainToExit`                                                    |
| `feature-transaction` | `libs/transaction/src/lib/feature-transaction/src/lib/transaction-shell/transaction-shell.ts`               | Integracja `mat-sidenav` ze zdarzeniami `bf:overlay-*` / `bf:back-intercept`                 |
| `ui-transaction`      | `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/transaction-bottom-nav.component.ts`        | Nawigacja zakładek wg Opcji A (`replaceUrl` między zakładkami drugorzędnymi, czyste `/home`) |
| `ui-transaction`      | `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/transaction-navigation-drawer.component.ts` | Nawigacja wg Opcji A, `replaceUrl: true` przy wylogowaniu, bezpieczne zamknięcie drawera     |
| `ui-transaction`      | `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/transaction-header-toolbar.component.ts`    | `replaceUrl: true` przy wylogowaniu                                                          |
| `feature-budget`      | `libs/budget/feature-budget/src/lib/components/budget-quick-actions/budget-quick-actions.component.ts`      | Spójność nawigacji Opcji A przy przejściu do `/home` i `/dashboard`                          |
| `feature-auth`        | `libs/auth/feature-auth/src/lib/services/auth-screen-state.service.ts`                                      | `replaceUrl: true` po logowaniu (email, Google, Gość)                                        |
| `feature-auth`        | `libs/auth/feature-auth/src/lib/join-household/join-household.component.ts`                                 | `replaceUrl: true` przy przejściu do `/`                                                     |
| `budget-fort-e2e`     | `apps/budget-fort-e2e/src/pwa-back-navigation.spec.ts`                                                      | Testy E2E Playwright (dialogi, drawer, Opcja A zakładek, standalone double-back, auth)       |

### Task Board

Śledzenie postępu implementacji: ⬜ **TODO** → 🔄 **In Progress** → ✅ **Done**

| #   | Task                                                                                                                                                       | Status  | Assignee  | Notes     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | --------- | --------- |
| 1   | Utworzyć `docs/adr/008-pwa-back-navigation.md` i zaktualizować `docs/adr/README.md`                                                                        | ✅ Done | Architect | Po Gate 2 |
| 2   | Zaimplementować `PwaBackNavigationService` + `PWA_NAVIGATION_PLATFORM` + testy jednostkowe                                                                 | ✅ Done | Dev       | —         |
| 3   | Skonfigurować `MAT_DIALOG_DEFAULT_OPTIONS` w `app.config.ts` oraz inicjalizację w `app.ts` i i18n                                                          | ✅ Done | Dev       | —         |
| 4   | Zintegrować `mat-sidenav` w `TransactionShellComponent` przez `CustomEvent`                                                                                | ✅ Done | Dev       | —         |
| 5   | Zaktualizować nawigację Opcji A w `TransactionBottomNavComponent`, `TransactionNavigationDrawerComponent`, `BudgetQuickActionsComponent`                   | ✅ Done | Dev       | —         |
| 6   | Dodać `replaceUrl: true` w `AuthScreenStateService`, `JoinHouseholdComponent`, `TransactionHeaderToolbarComponent`, `TransactionNavigationDrawerComponent` | ✅ Done | Dev       | —         |
| 7   | Dodać testy E2E Playwright (`apps/budget-fort-e2e/src/pwa-back-navigation.spec.ts`)                                                                        | ✅ Done | Tester    | —         |
| 8   | Zweryfikować quality gate (`nx format:check`, `lint`, `lint:css`, `nx affected -t test build e2e`)                                                         | ✅ Done | QA        | —         |

---

## Implemented in

| Plik                                                                                                        | Data       | AC pokryte                                           |
| :---------------------------------------------------------------------------------------------------------- | :--------- | :--------------------------------------------------- |
| `docs/adr/008-pwa-back-navigation.md`                                                                       | 2026-11-23 | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9 |
| `apps/budget-fort/src/app/services/pwa-back-navigation.service.ts`                                          | 2026-11-23 | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8       |
| `apps/budget-fort/src/app/services/pwa-back-navigation.service.spec.ts`                                     | 2026-11-23 | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8       |
| `apps/budget-fort/src/app/app.config.ts`                                                                    | 2026-11-23 | AC-1                                                 |
| `apps/budget-fort/src/app/app.config.spec.ts`                                                               | 2026-11-23 | AC-1                                                 |
| `apps/budget-fort/src/app/app.ts`                                                                           | 2026-11-23 | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8       |
| `apps/budget-fort/src/locale/messages.en.xlf`                                                               | 2026-11-23 | AC-7                                                 |
| `libs/transaction/src/lib/feature-transaction/src/lib/transaction-shell/transaction-shell.ts`               | 2026-11-23 | AC-3                                                 |
| `libs/transaction/src/lib/feature-transaction/src/lib/transaction-shell/transaction-shell.spec.ts`          | 2026-11-23 | AC-3                                                 |
| `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/transaction-bottom-nav.component.ts`        | 2026-11-23 | AC-4, AC-5                                           |
| `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/transaction-navigation-drawer.component.ts` | 2026-11-23 | AC-3, AC-4, AC-5, AC-9                               |
| `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/transaction-header-toolbar.component.ts`    | 2026-11-23 | AC-9                                                 |
| `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/index.spec.ts`                              | 2026-11-23 | AC-3, AC-4, AC-5, AC-9                               |
| `libs/budget/feature-budget/src/lib/components/budget-quick-actions/budget-quick-actions.component.ts`      | 2026-11-23 | AC-4, AC-5                                           |
| `libs/budget/feature-budget/src/lib/components/budget-quick-actions/budget-quick-actions.component.spec.ts` | 2026-11-23 | AC-4, AC-5                                           |
| `libs/auth/feature-auth/src/lib/services/auth-screen-state.service.ts`                                      | 2026-11-23 | AC-9                                                 |
| `libs/auth/feature-auth/src/lib/join-household/join-household.component.ts`                                 | 2026-11-23 | AC-9                                                 |
| `libs/auth/feature-auth/src/lib/login/login.component.spec.ts`                                              | 2026-11-23 | AC-9                                                 |
| `libs/auth/feature-auth/src/lib/join-household/join-household.component.spec.ts`                            | 2026-11-23 | AC-9                                                 |
| `apps/budget-fort-e2e/src/pwa-back-navigation.spec.ts`                                                      | 2026-11-23 | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9 |

---

## Zależności

- `docs/specs/pwa/01-app-update-and-maintenance-banner.md` — istniejąca integracja PWA w `App` (`ngOnInit` / `MatSnackBar`)
- `docs/specs/auth/01-firebase-authentication.md` — przepływ logowania, wylogowania i przekierowań auth
- `docs/specs/budget/poprawa-ux-ui-mvp.md` — struktura tras `/home`, `/dashboard`, `/budget`, `/settings` oraz shell z dolną nawigacją i drawerem

---

## Otwarte pytania

- _(Rozstrzygnięte 2026-11-22)_ **Zakres mechanizmu „podwójne Wstecz, aby wyjść”:** użytkownik potwierdził wariant domyślny — aktywne **tylko w trybie zainstalowanej PWA (`display-mode: standalone`, poza iOS)** z oknem czasowym **2 sekundy** i komunikatem `MatSnackBar` (_„Naciśnij ponownie, aby wyjść”_ / EN: _„Press back again to exit”_).
