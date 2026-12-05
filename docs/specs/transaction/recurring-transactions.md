# Spec: Recurring Transactions (Transakcje cykliczne)

## Metadata

- **Author:** SDLC Orchestrator & BA / Architect
- **Date:** 2026-12-05
- **Status:** confirmed
- **Domain:** transaction | settings

---

## Cel biznesowy

Automatyzacja wprowadzania powtarzalnych, comiesięcznych transakcji — zarówno wydatków stałych (np. czynsz, subskrypcje, media), jak i stałych przychodów (np. wynagrodzenie, stypendium, zwroty) — w modelu offline-first, eliminując konieczność ręcznego wpisywania tych samych transakcji co miesiąc i zapobiegając duplikatom w scenariuszach współdzielenia budżetu (multi-user / offline split-brain).

---

## Zakres (Scope)

### W scope

1. **Model reguły cyklicznej (`RecurringTransactionRule`)** w bazie IndexedDB (Dexie), z zachowaniem dodatniej wartości bazowej `amount > 0` oraz powiązaniem z kategorią (`categoryId`), której `transactionType` (`'expense' | 'income'`, domyślnie `'expense'`) określa kierunek przepływu.
2. **Deterministyczny mechanizm deduplikacji** zapobiegający powstawaniu podwójnych transakcji w trybie offline i multi-user (identyfikator deterministyczny: `rec_${ruleId}_${yearMonth}`).
3. **Generowanie transakcji na startupie aplikacji (Opcja A) w `RecurringTransactionGeneratorService`:**
   - Transakcja za dany miesiąc generuje się, gdy data systemowa $\ge$ `dayOfMonth` reguły.
   - Mechanizm "catch-up" (jeśli aplikacja nie była otwierana przez kilka miesięcy, system wygeneruje brakujące instancje do aktualnego dnia).
   - Wygenerowana transakcja (`Transaction.amount`) posiada poprawny znak wynikający z `Category.transactionType ?? 'expense'`: `-Math.abs(rule.amount)` dla wydatków oraz `+Math.abs(rule.amount)` dla przychodów.
4. **Tworzenie reguły w formularzu transakcji (`TransactionFormComponent`):**
   - Dynamiczna etykieta przełącznika cykliczności zależna od wybranej kategorii:
     - `Ustaw jako wydatek cykliczny` dla kategorii wydatkowych (`transactionType === 'expense'` lub brak typu).
     - `Ustaw jako przychód cykliczny` dla kategorii przychodowych (`transactionType === 'income'`).
   - Wybór dnia miesiąca (domyślnie bieżący dzień miesiąca, z możliwością edycji w zakresie 1–31).
   - Natychmiastowe utworzenie bieżącej transakcji powiązanej z regułą (ze znakiem właściwym dla typu kategorii) oraz oznaczenie bieżącego miesiąca jako obsłużonego (`lastGeneratedMonth = currentMonth`).
5. **Sekcja i dedykowany ekran zarządzania regułami w Ustawieniach (`/settings/recurring` / `SettingsRecurringSectionComponent`):**
   - Sekcja zatytułowana **„Transakcje cykliczne”**.
   - Lista aktywnych i wstrzymanych transakcji cyklicznych (zarówno wydatków, jak i przychodów) z oznaczeniem znaku i koloru kwoty per reguła (kwota ujemna / styl neutralny dla wydatków, kwota dodatnia / styl zielony dla przychodów).
   - Osobne podsumowania miesięczne dla aktywnych reguł: `Wydatki cykliczne:` oraz `Przychody cykliczne:`.
   - Możliwość dodania, edycji kwoty, kategorii, dnia miesiąca i opisu w `RecurringEditDialogComponent` (tytuły `Dodaj transakcję cykliczną` / `Edytuj transakcję cykliczną`, kategorie pogrupowane w `<mat-optgroup>` na `Wydatek` i `Przychód` z wykluczeniem kategorii ukrytych, chyba że ukryta kategoria jest przypisana do edytowanej reguły).
   - Przełącznik aktywacji/wstrzymania (`isActive`) oraz usunięcie reguły (soft delete dla celów synchronizacji).
6. **Ikonka powtarzalności (`repeat`) w `LastTransactionItemComponent`:**
   - Wyświetlana na liście ostatnich transakcji przy pozycjach wygenerowanych z reguły (`recurringRuleId`).
   - Dynamiczny tooltip zależny od typu transakcji: `Wydatek cykliczny` dla wydatków oraz `Przychód cykliczny` dla przychodów.

### Out of scope

1. Inne interwały niż miesięczne (np. tygodniowe, kwartalne, roczne) – odłożone do przyszłych wydań.
2. Automatyczne generowanie w tle przez Service Worker (odrzucone na rzecz deterministycznego startupu).
3. Automatyczne dynamiczne kwoty (np. zmienny rachunek za prąd lub premia) – reguła przechowuje kwotę stałą, a użytkownik może skorygować konkretną wygenerowaną transakcję.

---

## Use Cases (UC)

### UC-1: Utworzenie transakcji (wydatku lub przychodu) z regułą cykliczną w formularzu transakcji

- **Aktor:** Użytkownik
- **Precondition:** Użytkownik otwiera formularz dodawania transakcji (`TransactionFormComponent`).
- **Main flow:**
  1. Użytkownik wprowadza kwotę (np. 55.00 PLN dla wydatku albo 7500.00 PLN dla przychodu), wybiera kategorię wydatkową (np. „Subskrypcje”) lub przychodową (np. „Wynagrodzenie”) i opcjonalnie wpisuje komentarz (np. „Netflix” / „Pensja”).
  2. System wyświetla przełącznik z etykietą dopasowaną do typu wybranej kategorii: `Ustaw jako wydatek cykliczny` (dla `'expense'` lub braku typu) albo `Ustaw jako przychód cykliczny` (dla `'income'`).
  3. Użytkownik zaznacza przełącznik cykliczności.
  4. Pojawia się pole wyboru dnia miesiąca z domyślnie ustawioną wartością bieżącego dnia miesiąca (zakres 1–31), którą użytkownik może edytować.
  5. Użytkownik klika „Zapisz”.
  6. System tworzy regułę `RecurringTransactionRule` z dodatnim `amount > 0` oraz `lastGeneratedMonth = 'YYYY-MM'` (aktualny miesiąc).
  7. System tworzy instancję `Transaction` z bieżącą datą, przypisanym `recurringRuleId = rule.id` oraz kwotą ze znakiem odpowiadającym typowi kategorii (ujemną dla wydatku, dodatnią dla przychodu).
  8. Kwota natychmiast aktualizuje bieżący bilans/budżet i pojawia się na liście transakcji z ikoną `repeat` oraz odpowiednim tooltipem (`Wydatek cykliczny` lub `Przychód cykliczny`).
- **Postcondition:** Transakcja i reguła są zapisane lokalnie (oraz zakolejkowane do synchronizacji), a reguła będzie generować kolejne transakcje o właściwym znaku począwszy od następnego miesiąca.

### UC-2: Deterministyczne generowanie transakcji na startupie (Single & Multi-user offline)

- **Aktor:** System / Użytkownik uruchamiający aplikację
- **Precondition:** Istnieje aktywna reguła wydatkowa lub przychodowa z `dayOfMonth = 1`, `lastGeneratedMonth = '2026-10'`. Dziś jest `2026-11-01`.
- **Main flow:**
  1. Aplikacja inicjalizuje bazę IndexedDB i uruchamia serwis `RecurringTransactionGeneratorService.generatePendingTransactions()`.
  2. System znajduje aktywną regułę i wykrywa brakującą instancję za miesiąc `2026-11`.
  3. Ponieważ bieżący dzień ($1$) $\ge$ `dayOfMonth` ($1$), system generuje ID: `rec_${rule.id}_2026-11`.
  4. System odczytuje kategorię przypisaną do reguły i wyznacza znak kwoty na podstawie `Category.transactionType ?? 'expense'`:
     - `-Math.abs(rule.amount)` dla kategorii wydatkowych,
     - `+Math.abs(rule.amount)` dla kategorii przychodowych.
  5. System sprawdza, czy transakcja o takim ID już istnieje w tabeli `transaction`. Jeśli nie:
     - Tworzy rekord `Transaction` o id `rec_${rule.id}_2026-11`, dacie `2026-11-01`, z wyliczoną kwotą ze znakiem oraz `categoryId` i metadanymi z reguły.
     - Dodaje transakcję do bazy oraz kolejki `syncQueue`.
  6. System aktualizuje regułę: `lastGeneratedMonth = '2026-11'`.
- **Wariant multi-user offline (Deduplikacja):**
  - Jeśli drugi domownik otworzy aplikację na innym urządzeniu w trybie offline tego samego dnia, wygeneruje transakcję o IDENTYCZNYM kluczu `rec_${rule.id}_2026-11` i tym samym znaku kwoty.
  - Po przywróceniu łączności synchronizacja Firebase Firestore wykonuje idempotentny upsert na dokumencie `rec_${rule.id}_2026-11` — nie powstaje żaden duplikat.
- **Postcondition:** Transakcja (wydatek lub przychód) istnieje w historii i budżecie dokładnie jeden raz z poprawnym znakiem kwoty.

### UC-3: Przeglądanie, dodawanie i edycja reguł w Ustawieniach

- **Aktor:** Użytkownik
- **Precondition:** Użytkownik przechodzi do sekcji „Transakcje cykliczne” w Ustawieniach (`/settings/recurring`).
- **Main flow:**
  1. System prezentuje sekcję zatytułowaną **„Transakcje cykliczne”**, osobne sumy miesięczne dla aktywnych reguł (`Wydatki cykliczne:` oraz `Przychody cykliczne:`) oraz listę wszystkich reguł (aktywnych i wstrzymanych) z kwotami sformatowanymi ze znakiem i kolorem zależnym od typu kategorii (ujemne/neutralne dla wydatków, dodatnie/zielone dla przychodów).
  2. Użytkownik klika przycisk dodawania nowej reguły lub ikonę edycji przy istniejącej regule (np. „Czynsz” lub „Wynagrodzenie”).
  3. System otwiera `RecurringEditDialogComponent` z tytułem `Dodaj transakcję cykliczną` lub `Edytuj transakcję cykliczną` oraz listą kategorii pogrupowaną w `<mat-optgroup>` na `Wydatek` i `Przychód` (z pominięciem ukrytych kategorii, chyba że ukryta kategoria jest aktualnie przypisana do edytowanej reguły).
  4. Użytkownik zmienia kwotę, kategorię, dzień miesiąca lub opis (np. zmienia kwotę czynszu z 2500 PLN na 2600 PLN lub zmienia kategorię na przychodową) i zatwierdza zmianę.
  5. System zapisuje/aktualizuje regułę w IndexedDB (oraz `syncQueue`), zachowując `RecurringTransactionRule.amount > 0`.
- **Postcondition:** Przyszłe transakcje będą generowane zgodnie ze zaktualizowaną regułą i typem jej kategorii; dotychczas wygenerowane wpisy w historii zachowują pierwotne wartości.

### UC-4: Wstrzymanie lub usunięcie reguły

- **Aktor:** Użytkownik
- **Precondition:** Użytkownik znajduje się na liście reguł w sekcji „Transakcje cykliczne” (`/settings/recurring`).
- **Main flow:**
  1. Użytkownik wyłącza przełącznik `isActive` przy danej regule wydatkowej lub przychodowej (lub klika „Usuń”).
  2. System oznacza regułę jako nieaktywną (`isActive = false`) lub usuniętą (`isDeleted = true`) i aktualizuje odpowiednie miesięczne podsumowanie (`Wydatki cykliczne:` lub `Przychody cykliczne:`).
  3. System NIE usuwa transakcji wygenerowanych w przeszłości.
- **Postcondition:** Reguła nie generuje nowych wpisów w kolejnych miesiącach ani nie wlicza się do sumy aktywnych transakcji cyklicznych.

---

## Edge Cases

- **Edge Case 1: Miesiące o różnej liczbie dni (np. luty, kwiecień a dzień 31.)**
  - _Sytuacja:_ Reguła ma `dayOfMonth = 31`, a nadszedł luty (28 dni).
  - _Oczekiwane zachowanie:_ System generuje transakcję na ostatni dzień danego miesiąca, czyli `2027-02-28` (`Math.min(dayOfMonth, daysInMonth)`).
- **Edge Case 2: Długa nieobecność użytkownika (Catch-up)**
  - _Sytuacja:_ Użytkownik nie otwierał aplikacji przez 3 miesiące (np. od sierpnia do listopada).
  - _Oczekiwane zachowanie:_ Na starcie system generuje po 1 transakcji za każdy z pominiętych miesięcy (sierpień, wrzesień, październik, listopad) pod warunkiem osiągnięcia dnia transakcji w danym miesiącu. Każda transakcja otrzymuje deterministyczne ID z odpowiednim miesiącem oraz kwotę ze znakiem wynikającym z typu kategorii reguły.
- **Edge Case 3: Użytkownik ręcznie usunął wygenerowaną transakcję z historii**
  - _Sytuacja:_ Użytkownik skasował wygenerowaną transakcję (wydatek lub przychód) za bieżący miesiąc.
  - _Oczekiwane zachowanie:_ Ponieważ w regule `lastGeneratedMonth` jest już ustawiony na bieżący miesiąc (a w bazie rekord transakcji ma `isDeleted: true`), aplikacja NIE wygeneruje ponownie tej samej transakcji przy kolejnym uruchomieniu.
- **Edge Case 4: Opcja A – dzień transakcji jeszcze nie nadszedł**
  - _Sytuacja:_ Reguła ma `dayOfMonth = 15`. Dzisiaj jest `2026-11-05`.
  - _Oczekiwane zachowanie:_ Za listopad transakcja nie zostanie wygenerowana aż do momentu uruchomienia aplikacji w dniu 15 listopada lub później.
- **Edge Case 5: Kategoria bez jawnie ustawionego `transactionType` (dane legacy)**
  - _Sytuacja:_ Kategoria przypisana do reguły ma `transactionType === undefined` (lub kategoria nie została znaleziona).
  - _Oczekiwane zachowanie:_ System przyjmuje domyślnie `'expense'` (`Category.transactionType ?? 'expense'`), generuje transakcję z ujemną kwotą `-Math.abs(rule.amount)`, a w UI prezentuje ją jako wydatek cykliczny (`Ustaw jako wydatek cykliczny`, tooltip `Wydatek cykliczny`).
- **Edge Case 6: Edycja reguły z przypisaną ukrytą kategorią (`isHidden = true`)**
  - _Sytuacja:_ Użytkownik edytuje istniejącą regułę, której kategoria została wcześniej ukryta w ustawieniach kategorii.
  - _Oczekiwane zachowanie:_ W `RecurringEditDialogComponent` ta konkretna ukryta kategoria pozostaje widoczna w odpowiedniej grupie (`Wydatek` lub `Przychód`) i zaznaczona, aby nie utracić powiązania podczas edycji innych pól; pozostałe ukryte kategorie są wykluczone z listy wyboru.
- **Edge Case 7: Zmiana kategorii w formularzu lub wyłącznie wstrzymane reguły**
  - _Sytuacja:_ W `TransactionFormComponent` użytkownik przełącza kategorię z wydatkowej na przychodową (lub odwrotnie), albo w Ustawieniach istnieją wyłącznie reguły z `isActive = false`.
  - _Oczekiwane zachowanie:_ Etykieta przełącznika cykliczności w formularzu aktualizuje się natychmiast do typu nowej kategorii. W Ustawieniach podsumowania `Wydatki cykliczne:` i `Przychody cykliczne:` sumują wyłącznie aktywne i nieusunięte reguły (`isActive && !isDeleted`).

---

## Acceptance Criteria (AC)

### AC-1: Zapis reguły wydatku lub przychodu cyklicznego z poziomu formularza transakcji (`TransactionFormComponent`)

- **Given:** Użytkownik wypełnia formularz transakcji kwotą `100` PLN (kategoria „Media”, `transactionType = 'expense'`) lub kwotą `5000` PLN (kategoria „Wynagrodzenie”, `transactionType = 'income'`).
- **When:** Użytkownik wybiera kategorię, zaznacza przełącznik cykliczności, ustawia dzień `1` i klika zapisz.
- **Then:**
  - Dla kategorii wydatkowej (lub bez `transactionType`) etykieta przełącznika brzmi `Ustaw jako wydatek cykliczny`, w bazie zapisywana jest transakcja z ujemną kwotą `-100` oraz reguła `RecurringTransactionRule` z `amount = 100` (`> 0`), `dayOfMonth = 1`, `lastGeneratedMonth = currentMonth`.
  - Dla kategorii przychodowej etykieta przełącznika brzmi `Ustaw jako przychód cykliczny`, w bazie zapisywana jest transakcja z dodatnią kwotą `+5000` oraz reguła `RecurringTransactionRule` z `amount = 5000` (`> 0`), `dayOfMonth = 1`, `lastGeneratedMonth = currentMonth`.

### AC-2: Deterministyczny ID, poprawny znak kwoty i ochrona przed dublami (`RecurringTransactionGeneratorService`)

- **Given:** W bazie istnieją aktywne reguły z `dayOfMonth = 1` i `lastGeneratedMonth = '2026-10'`, a bieżąca data to `2026-11-01`:
  - reguła `rule-exp` (`amount = 200`) powiązana z kategorią o `transactionType = 'expense'` (lub `undefined`),
  - reguła `rule-inc` (`amount = 4000`) powiązana z kategorią o `transactionType = 'income'`.
- **When:** Serwis startupowy `RecurringTransactionGeneratorService.generatePendingTransactions()` zostaje wywołany wielokrotnie (lub na dwóch urządzeniach jednocześnie).
- **Then:**
  - Powstaje dokładnie 1 transakcja o ID `rec_rule-exp_2026-11` z kwotą `-200` (`-Math.abs(rule.amount)`) oraz dokładnie 1 transakcja o ID `rec_rule-inc_2026-11` z kwotą `+4000` (`+Math.abs(rule.amount)`).
  - Wartość `RecurringTransactionRule.amount` w bazie pozostaje dodatnia (`> 0`) dla obu reguł.
  - Kolejne wywołania nie tworzą żadnych duplikatów.

### AC-3: Opcja A – wstrzymanie generowania przed terminem

- **Given:** Aktywna reguła (wydatkowa lub przychodowa) ma `dayOfMonth = 20`, a dzisiejsza data to `2026-11-10`.
- **When:** Uruchamiana jest aplikacja.
- **Then:** Żadna transakcja za `2026-11` nie zostaje wygenerowana.

### AC-4: Zarządzanie regułami w sekcji „Transakcje cykliczne” (`/settings/recurring` / `SettingsRecurringSectionComponent`)

- **Given:** W bazie istnieją reguły wydatkowe (np. aktywny wydatek `200`, wstrzymany wydatek `50`) oraz przychodowe (np. aktywny przychód `5000`, wstrzymany przychód `300`).
- **When:** Użytkownik wchodzi do sekcji ustawień `/settings/recurring`.
- **Then:**
  - Sekcja wyświetla nagłówek **„Transakcje cykliczne”**.
  - Wyświetlane są osobne sumy miesięczne wyłącznie dla aktywnych reguł: `Wydatki cykliczne:` (suma wydatków aktywnych, np. `-200,00 zł`) oraz `Przychody cykliczne:` (suma przychodów aktywnych, np. `5 000,00 zł`).
  - Każda pozycja na liście prezentuje kwotę ze znakiem i kolorem odpowiadającym typowi kategorii (ujemną/neutralną dla wydatków, dodatnią/zieloną dla przychodów).
  - Użytkownik może dodać regułę, zmienić status `isActive`, edytować lub usunąć regułę.

### AC-5: Oznaczenie wizualne i dynamiczny tooltip na liście transakcji (`LastTransactionItemComponent`)

- **Given:** Transakcja posiada wypełnione pole `recurringRuleId`.
- **When:** Użytkownik przegląda listę ostatnich transakcji na Dashboardzie.
- **Then:**
  - Przy transakcji wyświetlana jest ikonka powtarzalności (`repeat`).
  - Tooltip na ikonie `repeat` ma treść `Wydatek cykliczny` dla transakcji wydatkowej oraz `Przychód cykliczny` dla transakcji przychodowej.

### AC-6: Dialog dodawania i edycji reguły cyklicznej (`RecurringEditDialogComponent`)

- **Given:** Użytkownik otwiera dialog dodawania nowej reguły lub edycji istniejącej reguły w sekcji „Transakcje cykliczne”, a w bazie istnieją widoczne oraz ukryte (`isHidden = true`) kategorie typów `expense` i `income`.
- **When:** Użytkownik otwiera dialog i rozwija pole wyboru kategorii.
- **Then:**
  - Tytuł dialogu to `Dodaj transakcję cykliczną` w trybie tworzenia lub `Edytuj transakcję cykliczną` w trybie edycji.
  - Kategorie są pogrupowane w `<mat-optgroup>` na sekcje `Wydatek` i `Przychód`.
  - Ukryte kategorie (`isHidden === true`) są wykluczone z listy, z wyjątkiem sytuacji edycji reguły, której aktualnie przypisana kategoria jest ukryta — wtedy pozostaje ona dostępna na liście i wybrana.

---

## Offline Behavior

- **Tryb offline:** Tworzenie, edycja, wstrzymywanie, soft delete reguł (`recurringRule`) oraz generowanie transakcji cyklicznych (`transaction`) w `RecurringTransactionGeneratorService` działają w 100% lokalnie w IndexedDB (Dexie) bez dostępu do sieci, z zakolejkowaniem zmian w `syncQueue`.
- **Powrót online:** Mechanizm synchronizacji wykonuje idempotentny upsert deterministycznych dokumentów `rec_${ruleId}_${yearMonth}` oraz reguł w Firestore, nie tworząc duplikatów nawet przy równoległym wygenerowaniu tej samej instancji na wielu urządzeniach domowników.

---

## Architektura i Schemat Techniczny

### 1. Migracja Dexie (`BUDGET_FORT_DB_VERSION = 6`)

Dodanie store'a `recurringRule`:

```typescript
export const RECURRING_RULE_DB_TOKEN = 'recurringRule';

export const BUDGET_FORT_DB_STORES = {
  // ... dotychczasowe store'y
  [TRANSACTION_DB_TOKEN]:
    'id,date,categoryId,accountId,subcategory,recurringRuleId,updatedAt,isDeleted',
  [RECURRING_RULE_DB_TOKEN]:
    'id,categoryId,dayOfMonth,isActive,lastGeneratedMonth,updatedAt,isDeleted',
} as const;
```

### 2. Format Identyfikatora Instancji

```typescript
export function getRecurringTransactionId(ruleId: string, yearMonth: string): string {
  return `rec_${ruleId}_${yearMonth}`;
}
```

---

## Implemented in

| File                                                                                                                                             | Date       | AC Covered       |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ---------------- |
| `libs/shared/local-db/src/lib/local-db.ts`                                                                                                       | 2026-11-14 | AC-2             |
| `libs/transaction/src/lib/data-access-transaction/src/lib/data-access-transaction/model/recurring-rule.type.ts`                                  | 2026-11-14 | AC-1, AC-2       |
| `libs/transaction/src/lib/data-access-transaction/src/lib/data-access-transaction/model/transaction.type.ts`                                     | 2026-11-14 | AC-1, AC-5       |
| `libs/transaction/src/lib/data-access-transaction/src/lib/data-access-transaction/recurring-rule/recurring-rule-store.ts`                        | 2026-11-14 | AC-1, AC-4       |
| `libs/transaction/src/lib/data-access-transaction/src/lib/data-access-transaction/recurring-rule/recurring-rule.service.ts`                      | 2026-11-14 | AC-4             |
| `libs/transaction/src/lib/data-access-transaction/src/lib/data-access-transaction/recurring-rule/recurring-transaction-generator.service.ts`     | 2026-12-05 | AC-2, AC-3       |
| `libs/transaction/src/lib/feature-transaction/src/lib/initializers/category-initializer.ts`                                                      | 2026-11-14 | AC-2             |
| `libs/transaction/src/lib/feature-transaction/src/lib/service/transaction-state/transaction-state.ts`                                            | 2026-11-14 | AC-1             |
| `libs/transaction/src/lib/feature-transaction/src/lib/transaction-form/transaction-form-state.service.ts`                                        | 2026-12-05 | AC-1             |
| `libs/transaction/src/lib/feature-transaction/src/lib/transaction-form/transaction-form.ts`                                                      | 2026-12-05 | AC-1             |
| `libs/transaction/src/lib/feature-transaction/src/lib/last-transaction/last-transaction-item/last-transaction-item.ts`                           | 2026-12-05 | AC-5             |
| `libs/transaction/src/lib/feature-transaction/src/lib/settings-screen/settings-recurring-section/settings-recurring-section.ts`                  | 2026-12-05 | AC-4             |
| `libs/transaction/src/lib/feature-transaction/src/lib/settings-screen/settings-recurring-section/recurring-edit-dialog/recurring-edit-dialog.ts` | 2026-12-05 | AC-4, AC-6       |
| `apps/budget-fort-e2e/src/recurring-transactions.spec.ts`                                                                                        | 2026-12-05 | AC-1, AC-4, AC-6 |
