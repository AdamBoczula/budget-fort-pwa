# Spec: Future Month Budget Planning & Sticky Budget Summary

## Metadata

- **Author:** ai-assistant
- **Date:** 2026-12-01
- **Status:** confirmed
- **Domain:** budget

## Cel biznesowy

Użytkownik może zaplanować budżet oraz limity kategorii na następny miesiąc kalendarzowy (+1 miesiąc do przodu, np. na styczeń w grudniu lub na grudzień pod koniec listopada) bez nadpisywania budżetu bieżącego miesiąca. Podczas przewijania długiej listy kategorii w dół użytkownik stale widzi łączną zabudżetowaną kwotę w dolnym pasku razem z przyciskiem zapisu.

## Zakres (Scope)

### W scope

- Planowanie budżetu w trybie miesiąca maksymalnie do **+1 miesiąca** względem bieżącego miesiąca kalendarzowego (z uwzględnieniem przejścia grudzień → styczeń kolejnego roku).
- Przechowywanie budżetu ogólnego (`budget`) i limitów kategorii (`categoryBudget`) w ujęciu miesięcznym (`month?: 'YYYY-MM'`) przy zachowaniu pełnej kompatybilności wstecznej dla historycznych rekordów bez pola `month`.
- Tryb edycji (`isEditablePeriod`) aktywny dla bieżącego miesiąca oraz +1 miesiąca w przód; przeszłe miesiące oraz tryb roku pozostają tylko do odczytu.
- Na przyszłym miesiącu:
  - kopiowanie limitów z poprzedniego miesiąca pobiera limity z bieżącego miesiąca,
  - karty kategorii pokazują wydatki i limity z miesiąca poprzedniego względem wybranego okresu,
  - ukrycie mylącego porównania procentowego („Wydajesz 100% mniej…") dla przyszłych miesięcy,
  - dynamiczny nagłówek karty podsumowania (`Plan na <miesiąc rok>`).
- Wyświetlanie na żywo łącznej zabudżetowanej kwoty (`Zaplanowano`) w dolnym pasku `sticky` obok przycisku `Zapisz`.
- Wsparcie opcjonalnego pola `month` w walidatorze kopii zapasowych (`BackupRestoreValidator`) oraz regułach bezpieczeństwa Firestore (`firestore.rules`).

### Out of scope

- Planowanie budżetu dalej niż +1 miesiąc w przód.
- Edycja budżetów dla miesięcy historycznych lub w trybie roku.
- Automatyczne przenoszenie niewykorzystanych środków między miesiącami (rollover).

## Acceptance Criteria (AC)

### AC-1: Nawigacja maksymalnie o +1 miesiąc

- **Given:** Użytkownik jest na ekranie `/budget` w trybie `Miesiąc`, wybrany jest bieżący miesiąc.
- **When:** Użytkownik obserwuje selektor okresu i klika przycisk `Następny okres` (`▶`).
- **Then:** Przycisk `▶` jest aktywny na bieżącym miesiącu, przełącza widok na kolejny miesiąc (+1, w tym przejście grudzień → styczeń następnego roku), a na miesiącu +1 przycisk `▶` staje się zablokowany (`disabled`).

### AC-2: Tryb edycji na przyszłym miesiącu (+1)

- **Given:** Użytkownik przełączył ekran `/budget` na następny miesiąc (+1).
- **When:** Strona zakończy ładowanie danych.
- **Then:** Widoczne są pola limitów kategorii, przycisk `Kopiuj limity z poprzedniego miesiąca`, przycisk `Zapisz` oraz dolny pasek `sticky` z sumą. Przeszłe miesiące oraz tryb `Rok` pozostają tylko do odczytu.

### AC-3: Niezależny zapis budżetu per miesiąc (`YYYY-MM`)

- **Given:** Bieżący miesiąc ma zapisane limity kategorii. Użytkownik przełącza się na miesiąc +1, wpisuje inne limity i klika `Zapisz`.
- **When:** Użytkownik wraca do bieżącego miesiąca, a następnie ponownie przełącza się na miesiąc +1 (lub odświeża stronę).
- **Then:** Bieżący miesiąc zachowuje swoje pierwotne limity, a miesiąc +1 przechowuje nowo zapisane limity pod kluczem `YYYY-MM`.

### AC-4: Kopiowanie limitów i referencja z poprzedniego miesiąca

- **Given:** Bieżący miesiąc ma zapisane limity i/lub transakcje, a użytkownik znajduje się na miesiącu +1.
- **When:** Użytkownik przegląda ekran i klika `Kopiuj limity z poprzedniego miesiąca`.
- **Then:** Limity z bieżącego miesiąca kopiują się do formularza miesiąca +1, karty kategorii pokazują wydatki i limity z bieżącego miesiąca jako odniesienie, a mylące porównanie procentowe wydatków w karcie poprzedniego miesiąca jest ukryte.

### AC-5: Automatyczne użycie zaplanowanego budżetu w bieżącym miesiącu i fallback legacy

- **Given:** Istnieje zapisany budżet dla bieżącego miesiąca `YYYY-MM` lub wyłącznie stare rekordy bez pola `month`.
- **When:** `BudgetState` oraz `HomeScreenHeroComponent` ładują budżet bieżącego miesiąca.
- **Then:** Pobierany jest budżet dla klucza bieżącego miesiąca, z automatycznym fallbackiem do starych rekordów bez `month`, jeśli dla bieżącego ani wcześniejszego miesiąca nie zapisano jeszcze rekordów miesięcznych.

### AC-6: Pasek sticky z łączną kwotą zabudżetowaną podczas przewijania

- **Given:** Użytkownik edytuje bieżący lub następny miesiąc na ekranie `/budget` i przewija listę kategorii w dół.
- **When:** Użytkownik scrolluje do dolnych kategorii i zmienia wartość limitu.
- **Then:** Dolny pasek `sticky` pozostaje widoczny w oknie przeglądarki, wyświetlając etykietę `Zaplanowano` oraz na żywo przeliczoną i sformatowaną sumę wszystkich limitów kategorii obok przycisku `Zapisz`.

### AC-7: Backup / Restore oraz Firestore Security Rules

- **Given:** Plik kopii zapasowej lub dokument synchronizowany do Firestore zawiera opcjonalne pole `month` (`YYYY-MM`) w `budget` / `categoryBudget`.
- **When:** Dane są walidowane przez `BackupRestoreValidator` lub zapisywane do Cloud Firestore.
- **Then:** Opcjonalne pole `month` jest akceptowane i walidowane (format `YYYY-MM` w regułach Firestore).

## Implemented in

| Plik                                                                                                                       | Data       | AC pokryte       |
| -------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------- |
| `docs/specs/budget/future-month-budget-planning.md`                                                                        | 2026-12-01 | AC-1..AC-7       |
| `libs/shared/local-db/src/lib/local-db.ts`                                                                                 | 2026-12-01 | AC-3             |
| `libs/shared/local-db/src/lib/backup-restore.types.ts`                                                                     | 2026-12-01 | AC-7             |
| `libs/shared/local-db/src/lib/backup-restore.validator.ts`                                                                 | 2026-12-01 | AC-7             |
| `firestore.rules`                                                                                                          | 2026-12-01 | AC-7             |
| `libs/budget/data-access-budget/src/lib/utils/budget-month-utils.ts`                                                       | 2026-12-01 | AC-1..AC-5       |
| `libs/budget/data-access-budget/src/lib/model/budget.type.ts`                                                              | 2026-12-01 | AC-3, AC-5       |
| `libs/budget/data-access-budget/src/lib/model/category-budget.type.ts`                                                     | 2026-12-01 | AC-3, AC-5       |
| `libs/budget/data-access-budget/src/lib/services/budget.service.ts`                                                        | 2026-12-01 | AC-3, AC-5       |
| `libs/budget/data-access-budget/src/lib/services/category-budget.service.ts`                                               | 2026-12-01 | AC-3, AC-5       |
| `libs/budget/ui-budget/src/lib/utils/typography-utils.ts`                                                                  | 2026-12-02 | AC-2             |
| `libs/budget/ui-budget/src/lib/components/budget-period-selector/budget-period-selector.component.ts`                      | 2026-12-02 | AC-1             |
| `libs/budget/ui-budget/src/lib/components/budget-period-summary-card/budget-period-summary-card.component.ts`              | 2026-12-02 | AC-2, AC-4       |
| `libs/budget/ui-budget/src/lib/components/budget-sticky-save-bar/budget-sticky-save-bar.component.ts`                      | 2026-12-02 | AC-6             |
| `libs/budget/feature-budget/src/lib/services/budget-state.ts`                                                              | 2026-12-01 | AC-5             |
| `libs/budget/feature-budget/src/lib/services/budget-aggregation.service.ts`                                                | 2026-12-01 | AC-4             |
| `libs/budget/feature-budget/src/lib/services/settings-budget-state.service.ts`                                             | 2026-12-02 | AC-1..AC-6       |
| `libs/budget/feature-budget/src/lib/components/budget-overview-section/budget-overview-section.component.ts`               | 2026-12-02 | AC-2, AC-4       |
| `libs/budget/feature-budget/src/lib/components/budget-category-limits-section/budget-category-limits-section.component.ts` | 2026-12-02 | AC-2..AC-4       |
| `libs/budget/feature-budget/src/lib/components/settings-budget-screen/settings-budget-screen.component.ts`                 | 2026-12-02 | AC-1..AC-4, AC-6 |
| `libs/budget/feature-budget/src/lib/components/settings-budget-screen/settings-budget-screen.component.scss`               | 2026-12-02 | AC-6             |
| `libs/transaction/src/lib/feature-transaction/src/lib/home-screen/home-screen-hero/home-screen-hero.ts`                    | 2026-12-01 | AC-5             |
| `apps/budget-fort-e2e/src/budget-history.spec.ts`                                                                          | 2026-12-02 | AC-1..AC-3, AC-6 |
