# Roadmap — Budget Fort

Ten dokument łączy aktualny plan prac technicznych i produktowych aplikacji **Budget Fort** z archiwum wcześniejszych decyzji strategicznych i zrealizowanych faz.

Data aktualizacji: 2026-12-06

---

## Aktualny plan: Refaktoryzacja pod WebMCP & Gemini Nano

> [!WARNING]
> **Sekcja tymczasowa (plan roboczy).**
> Po wykonaniu wszystkich zadań z poniższej checklisty tę sekcję należy usunąć z `docs/roadmap.md`.

Cel: Dostosowanie architektury i kodu aplikacji **Budget Fort** przed przygotowaniem prezentacji oraz live demo **WebMCP** i lokalnego **Gemini Nano** w Google Chrome.

### Stan wyjściowy (audyt z 2026-12-02)

- **Stack aktywnej aplikacji:** Angular `22.0.6`, Angular Material, PWA (`@angular/service-worker`), Dexie (IndexedDB), monorepo Nx (aplikacja nie korzysta z Ionic).
- **`@ngrx/signals`:** brak w `package.json`. Obecne pliki `*-store.ts` w `data-access-transaction` (`TransactionStore`, `CategoryStore`, `SubcategoryStore`, `RecurringRuleStore`) pełnią rolę bezstanowych repozytoriów Dexie, a stan reaktywny jest rozproszony w serwisach w warstwach `feature-*` (`TransactionState`, `DashboardState`, `BudgetState`, `SettingsBudgetStateService`) z lokalnymi sygnałami `dataVersion`.
- **`resource()` / `rxResource()`:**
  - `resource()` jest używane **18 razy w 11 plikach** (w tym **8x** zduplikowane ładowanie kategorii i **3x** zduplikowane ładowanie transakcji).
  - `rxResource()` nie jest używane w żadnym miejscu (**0 wystąpień**).
  - W `data-access-transaction` utrzymywane są równolegle metody zwracające `Observable` (`defer(() => ...)`) oraz metody `*Async()` zwracające `Promise`.
- **`Signal Forms`:**
  - Brak użycia (**0 wystąpień**), mimo że w Angular `22.0.6` zainstalowane są już moduły `@angular/forms/signals` i `@angular/forms/signals/compat`.
  - **7 komponentów** korzysta z `FormsModule` (`[(ngModel)]`): `transaction-form.ts`, `category-edit-dialog.ts`, `subcategory-edit-dialog.ts`, `recurring-edit-dialog.ts`, `settings-recurring-section.ts`, `settings-household-section.ts`, `settings-restore-confirm-dialog.component.ts`.
  - **5 miejsc** korzysta z `ReactiveFormsModule` (`FormControl` / `FormRecord` / `FormBuilder`): `category-edit-dialog.component.ts` (`feature-budget`), `settings-budget-state.service.ts` + `budget-category-card.component.ts`, `login.component.ts`, `create-account.component.ts`.
  - W projekcie istnieją dwa osobne komponenty edycji kategorii (`category-edit-dialog` w `feature-transaction` oraz `category-edit-dialog.component` w `feature-budget`).

### Checklista zadań

#### Etap 1: Centralizacja stanu na natywnym `resource()` w `data-access-*`, ViewModele, granice `scope:*` i ADR-009

- [x] Utworzyć `docs/adr/009-domain-resource-state-and-scope-boundaries.md` dokumentujący architekturę **Domain Facade (Entity) + ViewModel**, rezygnację z `@ngrx/signals` i zasady izolacji modeli oraz zaktualizować `AGENTS.md` i `.agents/context/05-technology-stack-decisions.md`.
- [x] Wprowadzić tagi domenowe `scope:*` w `project.json` aktywnych projektów oraz reguły `depConstraints` w `eslint.config.mjs`.
- [x] Usunąć zbędne wrappery `Observable` / `defer(() => ...)` z repozytoriów Dexie (`*-store.ts`) i serwisów w `data-access-transaction` (czyste `Promise`).
- [x] Scentralizować współdzielone `resource()` per encja w `CategoryService`, `TransactionService` i `RecurringRuleService` (reakcja na `SyncState.syncVersion()`, mutacje z `.update()` / `.reload()` bez `dataVersion`, sygnał rewizji w `SubcategoryService`).
- [x] Przepiąć serwisy stanu i komponenty w `feature-transaction` i `feature-budget`: usunąć **8 zduplikowanych `categoriesResource`**, duplikaty `transactionsResource`, lokalny `rulesResource` oraz ręczne sygnały `dataVersion = signal(0)`, pozostawiając `resource()` wyłącznie dla danych zależnych od parametrów lokalnego widoku (`subcategories`, `categoryBudgets`, `limit`).
- [x] Zaktualizować testy jednostkowe i komponentowe dla warstw `data-access-*` oraz `feature-*`.

#### Etap 2: Migracja formularzy na `Signal Forms` (`@angular/forms/signals`)

- [x] Zweryfikować współpracę `@angular/forms/signals` z kontrolkami Angular Material `22.0.6` (`MatDatepicker`, `MatAutocomplete`, `MatSlideToggle`, `MatFormField`) — potwierdzone wsparcie natywne (`FORM_FIELD` w `MatInput`/`MatSelect`/`MatDatepicker`) oraz interop `NG_VALUE_ACCESSOR`/`NG_VALIDATORS` dla `MatDatepicker`, `MatAutocomplete` i `MatSlideToggle`.
- **Priorytet 1 (ścieżka pod demo):**
  - [x] Zmigrować `transaction-form.ts` z `FormsModule` (`[(ngModel)]`) na `Signal Forms`.
  - [x] Zrefaktorować `transaction-form.ts` (zbyt wiele odpowiedzialności i za dużo kodu w jednym pliku): wydzielić dedykowany serwis przejmujący logikę formularza/stanu oraz rozważyć podział widoku na mniejsze podsekcje w osobnych komponentach.
  - [x] Ujednolicić zduplikowane dialogi edycji kategorii (`feature-transaction` i `feature-budget`) i zmigrować formularz na `Signal Forms`.
- [x] **Priorytet 2 (pozostałe formularze w aplikacji):**
  - Zmigrować `subcategory-edit-dialog.ts`, `recurring-edit-dialog.ts`, `settings-recurring-section.ts`, `settings-household-section.ts`, `settings-restore-confirm-dialog.component.ts`.
  - Zmigrować `settings-budget-state.service.ts` + `budget-category-card.component.ts` oraz formularze autoryzacji (`login.component.ts`, `create-account.component.ts`).
- [x] Zaktualizować i uzupełnić testy jednostkowe oraz komponentowe formularzy.

#### Etap 3: Dostosowanie metod pod `WebMCP` i integracja z lokalnym `Gemini Nano`

- [x] Zrefaktorować metody mutacji w serwisach domenowych na jawny, typowany rezultat (np. utworzony/zaktualizowany obiekt z `id` albo ustrukturyzowany obiekt błędu).
- [x] Wydzielić centralną walidację domenową niezależną od UI:
  - weryfikacja istnienia `categoryId`,
  - normalizacja kwoty i znaku dla `expense` / `income` zgodnie z regułami pieniężnymi projektu,
  - domyślna data w kanonicznej strefie czasowej `Europe/Warsaw`.
- [x] Zbudować wspólną warstwę definicji narzędzi (JSON Schema + handlery na serwisach `data-access-*`) dla:
  - `list_categories`,
  - `create_category`,
  - `add_transaction`,
  - opcjonalnie `get_budget_summary`.
- [x] Dodać cienki adapter **WebMCP** rejestrujący narzędzia przez `navigator.modelContext.registerTool(...)` z bezpiecznym feature detection (progressive enhancement).
- [x] Dodać opcjonalny adapter lokalnego **Gemini Nano** (`LanguageModel` / Prompt API) z feature detection oraz obsługą postępu pobierania (`downloadprogress`), wywołujący dokładnie te same handlery narzędzi co WebMCP.

#### Etap 4: Prezentacja i live demo (po zakończeniu Etapów 1–3)

- [ ] Przygotować środowisko prezentacyjne w oficjalnym **Google Chrome** _(uwaga: Gemini Nano nie działa w czystym open-source Chromium)_:
  - min. 22 GB wolnego miejsca na partycji profilu Chrome,
  - flagi w `chrome://flags`: `#enable-webmcp-testing` (`Enabled`), `#optimization-guide-on-device-model` (`Enabled BypassPerfRequirement`), `#prompt-api-for-gemini-nano` (`Enabled`),
  - rozszerzenie **WebMCP – Model Context Tool Inspector**,
  - weryfikacja pobrania i statusu modelu w `chrome://components` oraz `chrome://on-device-internals`.
- [ ] Przygotować scenariusz live demo (w tym wariant 100% offline: IndexedDB + WebMCP + Gemini Nano) oraz materiały do prezentacji.

#### Etap 5: Domknięcie i sprzątanie

- [ ] Uruchomić pełną bramkę jakości (Pre-PR Quality Gate):
  - `npx nx format:check --base=origin/main`
  - `npx nx run-many -t lint`
  - `npm run lint:css`
  - `npm exec nx affected -t test build e2e`
- [ ] **Usunąć tymczasową sekcję refaktoryzacji pod WebMCP & Gemini Nano z `docs/roadmap.md`** po zakończeniu wszystkich powyższych zadań.

---

## Dalsze priorytety produktowe

| Faza           | Zadanie                                                                 | Status          | Opis                                                                                                                                                                                                                          |
| :------------- | :---------------------------------------------------------------------- | :-------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aktualny**   | **Refaktoryzacja (natywny `resource()`, `Signal Forms`) + WebMCP/Nano** | 🚧 W realizacji | Etapy 1–5 opisane w sekcji roboczej powyżej (zob. [ADR-009](adr/009-domain-resource-state-and-scope-boundaries.md)).                                                                                                          |
| **P4**         | **Regulamin & Polityka prywatności**                                    | ⏳ Zaplanowano  | Ekrany informacyjne rozróżniające tryb lokalny (offline) i chmurowy (RODO / Firebase).                                                                                                                                        |
| **P5**         | **Privacy-first Analytics**                                             | ⏳ Zaplanowano  | Anonimowe zdarzenia behawioralne bez kwot i danych finansowych (Consent Mode v2).                                                                                                                                             |
| **P6**         | **Głosowe wpisywanie AI (Gemini Nano Multimodal Audio)**                | ⏳ Zaplanowano  | Opcja C dla czatu AI: lokalne przetwarzanie nagrań głosowych offline przez multimodalne Prompt API (Gemini Nano), sterowane konfigurowalnym feature flagiem (po wdrożeniu podstawowego czatu z natywną klawiaturą / opcją A). |
| **Przyszłość** | **Landing Page**                                                        | ⏸️ Odłożono     | Promocja i pozyskiwanie użytkowników po ustabilizowaniu produktu dla użytkowników z zewnątrz.                                                                                                                                 |

---

## Archive

Ta sekcja zachowuje kontekst historyczny: zrealizowane fazy oraz wcześniejsze ustalenia strategiczne z `2026-11-14`, aby nie zaśmiecać bieżącej roadmapy.

### Zrealizowane fazy (P1–P3)

| Faza     | Zadanie                                 | Status                       | Opis                                                                                                                                                                                                                                                                   |
| :------- | :-------------------------------------- | :--------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P1**   | **Transakcje rekurencyjne**             | ✅ Zrealizowano (2026-11-14) | Definicja reguł, deterministyczne generowanie instancji (`rec_${ruleId}_${YYYY-MM}`) w IndexedDB przy starcie aplikacji (offline-first).                                                                                                                               |
| **P2**   | **Multi-user (`householdId`)**          | ✅ Zrealizowano (2026-11-14) | Podział danych na gospodarstwa domowe, synchronizacja Firebase `/households/{householdId}`, LWW. Zobacz [Spec](specs/sync/02-multi-user-household.md) i [ADR-005](adr/005-multi-user-household-data-model.md).                                                         |
| **P2.1** | **Zaproszenia do Household przez Link** | ✅ Zrealizowano (2026-11-16) | Generowanie linku z kodem (`/join?code=...`), auto-logowanie / auto-join po autoryzacji zaproszonej osoby bez ręcznego wpisywania kodu. Zobacz [Spec](specs/sync/03-household-invite-link.md) i [ADR-007](adr/007-household-invite-deep-link.md).                      |
| **P3**   | **Zarządzanie aktualizacjami & Banner** | ✅ Zrealizowano (2026-11-15) | PWA Service Worker (`@angular/service-worker`), powiadomienie `SwUpdate` z opcją przeładowania, banner informacyjny o planowanych pracach. Zobacz [Spec](specs/pwa/01-app-update-and-maintenance-banner.md) i [ADR-006](adr/006-pwa-update-and-maintenance-banner.md). |

- **Model Gospodarstwa Domowego i Synchronizacja (Multi-user):**
  - Wspólne gospodarstwo domowe (`householdId`) i opcjonalnie `authorId` dla wpisów.
  - Dołączanie przez link z kodem zaproszenia (`/join?code=...` lub `?invite=...`), zapamiętywanie kodu w `sessionStorage` dla niezalogowanych i automatyczne przypisanie po logowaniu/rejestracji.
  - Rozwiązywanie konfliktów przez **Field-level Last-Write-Wins (LWW)** w oparciu o `updatedAt`; dedykowany ekran/modal rozwiązywania konfliktów w UI został **odrzucony na tym etapie** (ponad 95% operacji to dopisywanie wpisów).
- **Transakcje Rekurencyjne (Offline-First):**
  - Model `RecurringTransactionRule` (interwał miesięczny) i deterministyczne generowanie brakujących transakcji w IndexedDB przy starcie aplikacji (`APP_INITIALIZER` / serwis domenowy) zamiast Service Workera (który na iOS Safari bywa usypiany w tle).
- **Aktualizacje aplikacji (PWA) i Maintenance Banner:**
  - `@angular/service-worker` + `ngsw-config.json`, brak automatycznego wylogowywania po deployu (odrzucone ze względu na tryb offline i oczekiwania użytkowników PWA).
  - Powiadomienie Snackbar (`VERSION_READY`) z przyciskiem _„Zaktualizuj”_ oraz cicha aktywacja przy ponownym otwarciu; banner prac konserwacyjnych nasłuchujący `/app_config/maintenance` w Firestore.

### Ustalenia strategiczne i elementy odłożone / odrzucone (2026-11-14)

- **Warunki Użytkowania (Terms of Use) i Polityka Prywatności:**
  - Wyraźne rozróżnienie trybu lokalnego (offline / gość: zero danych poza urządzeniem) oraz trybu synchronizacji w chmurze (klauzula RODO / GDPR dla UID, e-maila i danych budżetu w Firebase) — realizacja jako modale/zakładki przy logowaniu i w ustawieniach.
- **Analityka (Privacy-First):**
  - Ścisła anonimizacja: kategoryczny brak zbierania kwot, sald i nazw własnych; wyłącznie zdarzenia behawioralne (np. `transaction_created`, `budget_viewed`, `filter_changed`) zgodne z Consent Mode v2 / RODO.
- **Monetyzacja i Koszty Utrzymania:**
  - **Bannery reklamowe (AdSense itp.) całkowicie odrzucone** (niski przychód, utrata zaufania w aplikacji finansowej, brak działania offline, gorszy UX/wydajność).
  - Podstawowy budżet lokalny za darmo na zawsze; w przyszłości opcjonalne dobrowolne wsparcie („Kup kawę autorowi”) lub mikrosubskrypcja na koszty chmury dla synchronizacji wieloosobowej.
- **Landing Page:**
  - Odłożony do czasu ustabilizowania funkcji gospodarstwa domowego i otwarcia aplikacji dla szerszego grona użytkowników zewnętrznych.
