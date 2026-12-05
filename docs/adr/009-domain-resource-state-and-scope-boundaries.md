# ADR-009: Centralizacja stanu domenowego na natywnym `resource()`, izolacja ViewModeli i granice domen `scope:*`

- **Status:** accepted
- **Date:** 2026-12-04
- **Deciders:** Adam, Architect
- **Supersedes:** —
- **Superseded by:** —

## Kontekst

Audyt architektury stanu przeprowadzony `2026-12-02` przed przygotowaniem live demo **WebMCP** i lokalnego **Gemini Nano** wykazał następujące problemy:

1. **Rozproszony i zduplikowany stan `resource()`:**
   - `resource()` było wywoływane 18 razy w 11 plikach, w tym **8x zduplikowane ładowanie kategorii** (`categoriesResource`) i **3x zduplikowane ładowanie transakcji** (`transactionsResource`).
   - Mutacje wymagały lokalnych, ręcznych sygnałów `dataVersion = signal(0)` w warstwie `feature-*`, a część widoków po zmianie kategorii nie odświeżała pozostałych otwartych ekranów ani nie reagowała na `SyncState.syncVersion()`.
2. **Równoległe wrappery `Observable` / `defer(() => ...)`:**
   - Warstwa `data-access-transaction` utrzymywała równolegle metody zwracające `Observable` (`defer(() => ...)`) oraz metody `*Async()` zwracające `Promise` dla jednorazowych zapytań do Dexie.
3. **Wymagania WebMCP i Gemini Nano:**
   - Wywołania narzędzi AI (`add_transaction`, `create_category` itp.) trafiają bezpośrednio do warstwy `data-access-*`, poza cyklem życia konkretnych komponentów UI. UI musi odświeżać się automatycznie po każdej takiej mutacji.
4. **Podejście enterprise do izolacji modeli i domen:**
   - Centralny stan nie może prowadzić do „boskiego store-śmietnika”, w którym pole potrzebne tylko na jednym ekranie jest dopisywane jako opcjonalne do globalnego modelu i rozlewa się po całej aplikacji.
   - Reguły Nx w `eslint.config.mjs` wymuszały dotąd jedynie warstwy (`type:*`), bez jawnych granic domenowych (`scope:*`).

## Decyzja

1. **Natywny Angular 22 (`@Service()` + `resource()` + `signal()` + `computed()`) zamiast `@ngrx/signals`:**
   - Rezygnujemy z dodawania `@ngrx/signals` (`NgRx SignalStore`). Przy obecnej skali aplikacji (4–5 kolekcji w IndexedDB) natywne prymitywy Angulara 22 zapewniają pełną reaktywność, mniejszy bundle, brak dodatkowych zależności i pełną spójność z pryncypiami stosu technologicznego.
2. **Wzorzec Domain Facade (Entity) + ViewModel (Opcja A):**
   - **Jedno źródło prawdy per encja w `data-access-*`:** `CategoryService`, `TransactionService` oraz `RecurringRuleService` utrzymują pojedynczy `resource()` na agregat/tabelę Dexie, parametryzowany sygnałem `SyncState.syncVersion()` (wstrzykiwanym opcjonalnie).
   - **Czysty model encji w `data-access-*`:** serwisy domenowe przechowują wyłącznie czyste rekordy bazy 1:1 z Dexie — bez pól prezentacyjnych i bez pól specyficznych dla pojedynczego ekranu.
   - **Aktualizacja pamięci po mutacji bez `dataVersion`:** po udanym zapisie do Dexie serwis zwraca typowany wynik (`Promise<Entity>` / `Promise<void>`) i aktualizuje swój `resource()`:
     - przez `.update(...)` gdy status zasobu to `'resolved'` lub `'local'` (natychmiastowa aktualizacja w pamięci bez przechodzenia w `'reloading'`),
     - przez `.reload()` w pozostałych stanach (np. `'idle'`, `'loading'`, `'error'`), aby nie nadpisać niezaładowanych danych.
   - **Izolacja ViewModeli w `feature-*`:** serwisy stanu i komponenty w `feature-*` konsumują read-only sygnały z `data-access-*` i wyliczają lokalne ViewModele przez `computed()` (np. `CategorySpending` w `DashboardState`, grupy dni w `TransactionState`).
   - **Zasada rozszerzania modeli o nowe pola:**
     - pole wyliczane lub stan UI → lokalny ViewModel w `feature-*` przez `computed()` (encja w `data-access-*` bez zmian),
     - pole persystowane należące do innej domeny → osobna encja i serwis w swojej domenie (**Companion Entity**, np. `CategoryBudget` w `data-access-budget`) łączone po `id` w `computed()`.
   - **Lokalne `resource()` tylko dla danych sparametryzowanych widokiem:** w `feature-*` pozostają wyłącznie `resource()` zależne od lokalnych parametrów ekranu (`selectedCategoryId` dla podkategorii, `selectedMonthKey` dla budżetów miesięcznych i limitu na ekranie głównym).
3. **Ujednolicenie API w `data-access-transaction` na czyste `Promise`:**
   - Usuwamy zbędne wrappery `Observable` / `defer(() => ...)` z `CategoryStore`, `TransactionStore`, `RecurringRuleStore`, `SubcategoryStore` oraz ich serwisów fasadowych.
   - `SubcategoryService` udostępnia lekki sygnał rewizji (`revision`), aby lokalne `resource()` podkategorii odświeżały się po mutacji z dowolnego miejsca.
4. **Granice domen `scope:*` w Nx:**
   - Dodajemy tagi `scope:app`, `scope:transaction`, `scope:budget`, `scope:auth`, `scope:sync`, `scope:shared` w `project.json` wszystkich aktywnych projektów oraz odpowiednie `depConstraints` w `eslint.config.mjs`.
   - Obecna jawna zależność `scope:transaction -> scope:budget` (`home-screen-hero` i `previous-month-budget-seed`) jest dopuszczona w `depConstraints` na ten moment i oznaczona jako kandydat do przyszłego rozsprzęgnięcia przez port/fasadę na poziomie aplikacji.
5. **Kryteria rewizji decyzji (kiedy rozważyć `@ngrx/signals`):**
   - Wzrost liczby domen do ≥ 8–10 z powtarzalnym zestawem przekrojowych zachowań (`withEntities`, `withUndoRedo`, `withPagination`) lub potrzeba centralnych narzędzi developerskich / middleware historii stanu.

## Rozważane alternatywy

### Alternatywa 1: Adopcja `@ngrx/signals` (`NgRx SignalStore`)

- **Opis:** Rozdzielenie obecnych `*-store.ts` na repozytoria Dexie i wprowadzenie `signalStore(...)` dla każdej kolekcji.
- **Plusy:**
  - Standaryzowane API `withState` / `withComputed` / `withMethods`.
  - Dobre wsparcie kompozycji feature'ów przy bardzo dużych aplikacjach.
- **Minusy:**
  - Dodatkowa zależność zewnętrzna i ryzyko tarć wersji przy Angular `22.0.6` i TypeScript `6.0.3`.
  - Większy boilerplate dla 4–5 prostych kolekcji w lokalnym IndexedDB.
- **Dlaczego odrzucono:** Problem w kodzie wynikał z rozproszenia `resource()`, a nie z braku zewnętrznej biblioteki stanu.

### Alternatywa 2: Lokalne `resource()` wyłącznie w `feature-*` + sygnał `version` w repozytoriach

- **Opis:** Repozytoria `data-access-*` wystawiają tylko sygnał `version = signal(0)`, a każdy ekran w `feature-*` utrzymuje własny `resource()`.
- **Plusy:**
  - Maksymalna izolacja — ekrany nie współdzielą nawet referencji do obiektów w pamięci.
- **Minusy:**
  - Powtarzalny boilerplate `resource({ params: ..., loader: ... })` w kilkunastu miejscach.
  - Każda mutacja powoduje ponowny odczyt z IndexedDB i przejście przez stan `'reloading'` we wszystkich aktywnych widokach zamiast natychmiastowego `.update()`.
- **Dlaczego odrzucono:** Domain Facade + lokalne ViewModele w `computed()` dają równoważną izolację modeli UI bez powielania `resource()`.

## Konsekwencje

### Pozytywne

- Usunięcie 8 zduplikowanych `categoriesResource` i 2 zduplikowanych `transactionsResource`.
- Eliminacja ręcznych sygnałów `dataVersion = signal(0)` w `TransactionState` i `BudgetState`.
- Automatyczne odświeżanie wszystkich otwartych widoków po mutacjach z UI, z **WebMCP / Gemini Nano** oraz po Cloud Sync (`SyncState.syncVersion()`).
- Twarde egzekwowanie granic warstw (`type:*`) i domen (`scope:*`) w lincerze Nx.

### Negatywne

- Wymagana dyscyplina podczas rozwoju: w `data-access-*` nie wolno dodawać pól specyficznych dla pojedynczego widoku — muszą trafiać do lokalnego ViewModelu lub osobnej encji domenowej.
- Przejściowo `scope:transaction` zachowuje jawnie dopuszczoną zależność do `scope:budget` w dwóch istniejących plikach.

## Diagramy

```mermaid
flowchart TD
    subgraph FEATURE["Warstwa UI i widokow (libs/*/feature-*)"]
        HOME["Home / LastTransaction / QuickAdd"]
        DASH["DashboardState (computed -> CategorySpending VM)"]
        BUD["SettingsBudgetStateService (computed -> BudgetRow VM)"]
        SUB_RES["Lokalny resource: subcategories (param: selectedCategoryId)"]
        BUD_RES["Lokalny resource: categoryBudgets (param: selectedMonthKey)"]
    end

    subgraph DATA["Warstwa domenowa - Single Source of Truth (libs/*/data-access-*)"]
        CAT["CategoryService (1x categoriesResource)"]
        TX["TransactionService (1x transactionsResource)"]
        REC["RecurringRuleService (1x rulesResource)"]
        SUB["SubcategoryService (revision signal)"]
        BUD_SVC["BudgetService / CategoryBudgetService"]
        DEXIE["Bezstanowe repozytoria Dexie (*-store.ts, Promise)"]
    end

    subgraph AI["Warstwa narzedzi AI (Etap 3 - WebMCP i Gemini Nano)"]
        TOOLS["Handlery narzedzi AI"]
    end

    HOME --> CAT
    HOME --> TX
    DASH --> CAT
    DASH --> TX
    BUD --> CAT
    BUD --> TX
    BUD --> BUD_RES
    SUB_RES --> SUB
    BUD_RES --> BUD_SVC
    TOOLS --> CAT
    TOOLS --> TX

    CAT --> DEXIE
    TX --> DEXIE
    REC --> DEXIE
    SUB --> DEXIE
    BUD_SVC --> DEXIE
```

```mermaid
sequenceDiagram
    participant UI as "Komponent UI (feature-*)"
    participant AI as "Agent (WebMCP / Gemini Nano)"
    participant SVC as "TransactionService (data-access)"
    participant STORE as "TransactionStore (Dexie)"
    participant SYNC as "SyncState (Cloud Sync)"

    UI->>SVC: addTransactionAsync(tx)
    SVC->>STORE: addTransactionAsync(tx)
    STORE-->>SVC: savedTx
    SVC->>SVC: transactionsResource.update(...)
    SVC-->>UI: computed() w widokach przelicza sie automatycznie

    AI->>SVC: addTransactionAsync(tx)
    SVC->>STORE: addTransactionAsync(tx)
    STORE-->>SVC: savedTx
    SVC->>SVC: transactionsResource.update(...)
    SVC-->>UI: aktywne ekrany odswiezaja sie na zywo

    SYNC->>SYNC: notifyDataSynced() -> syncVersion++
    SYNC-->>SVC: zmiana params() w transactionsResource
    SVC->>STORE: getTransactionsAsync()
    STORE-->>SVC: swieza lista z IndexedDB
```

## Powiązane

- `docs/roadmap.md`
- `.agents/context/05-technology-stack-decisions.md`
- `eslint.config.mjs`
- `AGENTS.md`
