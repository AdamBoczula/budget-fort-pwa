# Spec: Lokalny Czat AI w Panelu Bocznym (Gemini Nano + WebMCP)

## Metadata

- **Author:** Business Analyst & Architect
- **Date:** 2026-12-06
- **Status:** implemented
- **Domain:** ai | transaction | pwa

---

## Cel biznesowy

Umożliwienie użytkownikom szybkiej, w 100% lokalnej (offline-first, prywatnej) interakcji konwersacyjnej z budżetem domowym poprzez panel boczny czatu AI zasilany lokalnym modelem (obecnie Gemini Nano) oraz współdzielonymi narzędziami WebMCP — dostępny wyłącznie wtedy, gdy przeglądarka spełnia wszystkie warunki wstępne, z jawnym potwierdzaniem operacji modyfikujących dane.

---

## Zakres (Scope)

### W scope

1. **Bramka funkcji (Feature Gate):**
   - Przycisk otwierania czatu w górnym pasku narzędzi (`TransactionHeaderToolbarComponent`) pojawia się wyłącznie wtedy, gdy jednocześnie:
     - narzędzia WebMCP zostały pomyślnie zarejestrowane (`WebMcpAdapterService.isRegistered()`), **oraz**
     - lokalny silnik AI zgłasza gotowość lub możliwość pobrania (`availability ∈ { 'available', 'downloadable', 'downloading' }`, sprawdzane przy inicjalizacji `TransactionShellComponent`).
   - Warstwa silnika czatu opiera się na czystym kontrakcie dostawcy lokalnego AI (`LocalAiChatEngine`), dzięki czemu w przyszłości będzie można podpiąć alternatywny lokalny silnik bez zmian w warstwie UI.
2. **Punkt wejścia w górnym toolbarze:**
   - Ikona AI (np. `auto_awesome` lub `smart_toy`) w `TransactionHeaderToolbarComponent` (obok `sync-status` i avatara), dostępna 1 kliknięciem ze wszystkich głównych ekranów (`/home`, `/dashboard`, `/budget`, `/settings`).
   - Subtelny wskaźnik stanu podczas pobierania modelu (`isDownloading()`).
3. **Układ hybrydowy (Sidebar na Desktop / Bottom Sheet na Mobile):**
   - **Desktop (`>= 960px`):** drugi `<mat-sidenav position="end">` w trybie `mode="side"` o szerokości `400px`, pozwalający obserwować na żywo reaktywne aktualizacje widoków `resource()` obok otwartego czatu.
   - **Mobile / węższe ekrany (`< 960px`):** modalny **Bottom Sheet** wysuwany od dołu ekranu o domyślnej wysokości `70dvh`, wyposażony w uchwyt i przycisk rozwijania/zwijania (`70dvh` ↔ `85dvh`), zamykanie przez kliknięcie tła (backdrop), klawisz `Escape` oraz przycisk Wstecz.
   - Pełna integracja z `PwaBackNavigationService` (uogólnienie obsługi zamykania customowych overlayów w `bf:back-intercept`, aby obsługiwać niezależne identyfikatory: `'sidenav'` oraz `'ai-chat-sidenav'`).
4. **Cykl życia modelu (`downloadable` / `downloading`):**
   - Jeśli status lokalnego silnika to `'downloadable'`, w panelu czatu zamiast pola wprowadzania wyświetlany jest widok aktywacji z przyciskiem wymagającym gestu użytkownika (np. _„Pobierz model AI”_) oraz paskiem postępu pobierania (`downloadProgress()`).
5. **Szybki czat i wpisywanie tekstu (Opcja A):**
   - Standardowe pole `<textarea>` (automatycznie wspiera natywne dyktowanie klawiatury systemowej na urządzeniach wspierających).
   - Wysyłanie skrótem `Enter` (`Shift+Enter` wstawia nową linię).
   - Szybkie chipy startowe na pustym stanie (np. _„Podsumuj ten miesiąc”_, _„Jakie mam kategorie?”_, _„Dodaj wydatek”_).
   - Podgląd wywołanych narzędzi w dymkach asystenta (badges/chips z nazwą narzędzia i statusem).
   - Przycisk **Przerwij** (`AbortController`) podczas generowania oraz przycisk **Nowa rozmowa** (`destroySession()` + wyczyszczenie wiadomości).
6. **Potwierdzanie operacji modyfikujących dane (User-in-the-Loop):**
   - Każde wywołanie narzędzia, które nie jest oznaczone jako `annotations.readOnlyHint === true` (obecnie `add_transaction` oraz `create_category`, a w przyszłości ewentualne narzędzia edycji/usuwania), wstrzymuje wykonanie przed wywołaniem `BudgetFortToolsService.executeTool(...)`.
   - W strumieniu czatu renderowana jest czytelna karta potwierdzenia zawierająca podsumowanie danych (np. typ transakcji, sformatowana kwota z walutą, nazwa kategorii rozwiązana przez `CategoryService`, data, komentarz/podkategoria) oraz przyciski **Potwierdź** i **Anuluj**.
7. **Ulona pamięć sesyjna (Ephemeral Session Memory):**
   - Historia rozmowy przechowywana jest wyłącznie w pamięci RAM bieżącej sesji (w `AiChatStateService`).
   - Zamknięcie i ponowne otwarcie panelu bocznego zachowuje bieżącą rozmowę; odświeżenie strony, wylogowanie lub kliknięcie „Nowa rozmowa” całkowicie ją czyści. Brak zapisu w IndexedDB, `localStorage` ani `sessionStorage`.
8. **Usprawnienia promptu systemowego w `GeminiNanoAdapterService`:**
   - Przekazanie bieżącej daty w kanonicznej strefie czasowej `Europe/Warsaw` oraz instrukcji zwięzłej odpowiedzi w języku użytkownika (PL/EN).
9. **i18n i dostępność (a11y):**
   - Wszystkie teksty UI po polsku jako język źródłowy + tłumaczenia w `apps/budget-fort/src/locale/messages.en.xlf`.
   - Pełna obsługa klawiatury, `aria-live="polite"` dla strumienia wiadomości, kontrast WCAG 2.1 AA, cele dotykowe min. `44x44px`.

### Out of scope

1. Nowe narzędzia mutujące (`update_transaction`, `delete_transaction`) — pierwsza wersja korzysta wyłącznie z obecnych 4 narzędzi (`list_categories`, `create_category`, `add_transaction`, `get_budget_summary`), przy czym mechanizm potwierdzania jest ogólny (oparty na `readOnlyHint`) i automatycznie obejmie przyszłe mutacje.
2. Persystencja historii rozmów w IndexedDB, `localStorage`, `sessionStorage` lub Firestore.
3. Multimodalne nagrywanie głosu bezpośrednio dla Gemini Nano (Opcja C) — zaplanowane osobno jako **P6** w `docs/roadmap.md` za konfigurowalnym feature flagiem.
4. Web Speech API (`SpeechRecognition`) przesyłające audio do serwerów zewnętrznych — wykluczone w v1 z uwagi na tryb offline-first i prywatność.
5. Integracja z chmurowymi modelami LLM (OpenAI / zewnętrzne Gemini API przez HTTP).

---

## Use Cases (UC)

### UC-1: Warunkowe wyświetlanie przycisku czatu (Feature Gate)

- **Aktor:** Użytkownik
- **Precondition:** Użytkownik otwiera aplikację w części chronionej (`TransactionShellComponent`).
- **Main flow:**
  1. System inicjuje rejestrację narzędzi w `WebMcpAdapterService` oraz sprawdza dostępność lokalnego silnika AI (`GeminiNanoAdapterService.checkAvailability()`).
  2. Jeśli oba warunki są spełnione (`webMcpAdapter.isRegistered() === true` oraz `availability ∈ { 'available', 'downloadable', 'downloading' }`), system wyświetla ikonę czatu AI w `TransactionHeaderToolbarComponent`.
  3. Jeśli którykolwiek z warunków nie jest spełniony, przycisk czatu pozostaje całkowicie ukryty.
- **Postcondition:** Przycisk czatu widoczny jest wyłącznie w środowiskach zdolnych do obsłużenia lokalnego agenta AI i narzędzi WebMCP.

### UC-2: Otwieranie i zamykanie panelu bocznego czatu

- **Aktor:** Użytkownik
- **Precondition:** Bramka funkcji jest odblokowana; przycisk czatu jest widoczny w toolbarze.
- **Main flow:**
  1. Użytkownik klika ikonę czatu AI w górnym pasku.
  2. System otwiera czat: na ekranach `>= 960px` jako prawy panel `<mat-sidenav position="end" mode="side">`, a poniżej `960px` jako modalny Bottom Sheet (`70dvh`, rozwijalny do `85dvh`); jeśli lewe menu nawigacyjne było otwarte na mobile, zostaje zamknięte.
  3. Użytkownik zamyka panel przyciskiem zamknięcia w nagłówku czatu, ponownym kliknięciem ikony w toolbarze, kliknięciem tła (backdrop Bottom Sheeta), klawiszem `Escape` lub systemowym przyciskiem Wstecz (w PWA).
- **Postcondition:** Panel otwiera się i zamyka płynnie, a stos historii przeglądarki w `PwaBackNavigationService` pozostaje spójny.

### UC-3: Pobranie i inicjalizacja modelu Gemini Nano ze stanu `downloadable`

- **Aktor:** Użytkownik
- **Precondition:** Bramka funkcji jest odblokowana, a status modelu to `'downloadable'`.
- **Main flow:**
  1. Użytkownik otwiera panel boczny czatu.
  2. System wyświetla komunikat o wymaganym jednorazowym pobraniu lokalnego modelu oraz przycisk _„Pobierz model AI”_.
  3. Użytkownik klika przycisk (wymagany gest użytkownika), a system wywołuje `ensureSession()`.
  4. Podczas pobierania system pokazuje pasek postępu (`downloadProgress()` w %) oraz stan ładowania w ikonie toolbara.
  5. Po zakończeniu pobierania panel automatycznie przechodzi do aktywnego widoku czatu z chipami startowymi.
- **Postcondition:** Model jest pobrany i gotowy do lokalnej inferencji bez przeładowywania strony.

### UC-4: Zadanie pytania tylko do odczytu i zarządzanie sesją

- **Aktor:** Użytkownik
- **Precondition:** Panel czatu jest otwarty, a model lokalny jest gotowy (`'available'`).
- **Main flow:**
  1. Użytkownik klika jeden z chipów startowych (np. _„Podsumuj ten miesiąc”_) lub wpisuje pytanie w `<textarea>` i wysyła klawiszem `Enter`.
  2. System dodaje wiadomość użytkownika do historii sesyjnej i uruchamia `runPrompt(...)`.
  3. Gdy model wywołuje narzędzie tylko do odczytu (`list_categories` lub `get_budget_summary`), system wykonuje je automatycznie bez pytania o zgodę i dopina badge wywołanego narzędzia.
  4. Asystent wyświetla zwięzłą odpowiedź w języku użytkownika.
  5. Opcjonalnie podczas generowania użytkownik może kliknąć **Przerwij**, a po zakończeniu rozmowy kliknąć **Nowa rozmowa**, aby zresetować sesję modelu i wyczyścić historię w pamięci.
- **Postcondition:** Użytkownik otrzymuje odpowiedź opartą na aktualnych lokalnych danych budżetu bez modyfikacji stanu bazy.

### UC-5: Operacja modyfikująca dane z jawnym potwierdzeniem użytkownika

- **Aktor:** Użytkownik
- **Precondition:** Panel czatu jest otwarty, a użytkownik prosi np. _„Dodaj wydatek 45 zł na kawę”_ lub _„Utwórz kategorię Subskrypcje”_.
- **Main flow:**
  1. Model odczytuje w razie potrzeby kategorie (`list_categories` — wykonywane automatycznie), a następnie żąda wykonania narzędzia mutującego (`add_transaction` lub `create_category`, gdzie `readOnlyHint !== true`).
  2. System wstrzymuje wykonanie narzędzia przed zapisem do IndexedDB i wyświetla w czacie kartę potwierdzenia ze szczegółami operacji oraz przyciskami **Potwierdź** i **Anuluj**.
  3. **Ścieżka A (Potwierdź):** Użytkownik klika **Potwierdź** → system wykonuje narzędzie przez `BudgetFortToolsService`, zapisuje rekord w IndexedDB (co reaktywnie odświeża widoczne obok widoki `resource()`), oznacza kartę jako zatwierdzoną i przekazuje wynik narzędzia modelowi w celu wygenerowania odpowiedzi końcowej.
  4. **Ścieżka B (Anuluj):** Użytkownik klika **Anuluj** → system nie wykonuje narzędzia, oznacza kartę jako anulowaną i informuje model o rezygnacji użytkownika, aby model zakończył turę bez ponownego wywołania tej samej mutacji.
- **Postcondition:** Żadna mutacja w IndexedDB nie zachodzi bez wyraźnego kliknięcia **Potwierdź** przez użytkownika.

### UC-6: Pełna praca w trybie offline

- **Aktor:** Użytkownik
- **Precondition:** Model Gemini Nano jest już pobrany na urządzeniu (`'available'`), aplikacja działa w trybie offline.
- **Main flow:**
  1. Użytkownik otwiera czat AI w sidebarze bez dostępu do sieci.
  2. Użytkownik odpytuje budżet i dodaje transakcję (po kliknięciu **Potwierdź**).
  3. Wszystkie operacje (inferencja LLM, wykonanie narzędzi, zapis w IndexedDB, odświeżenie UI) wykonują się lokalnie.
- **Postcondition:** Czat AI i modyfikacje budżetu działają w 100% offline.

---

## Edge Cases

- **Edge Case 1: Dostępny tylko WebMCP bez Gemini Nano (lub odwrotnie: Gemini Nano bez WebMCP)**
  - **Oczekiwane zachowanie:** Bramka zwraca `false`, przycisk czatu w toolbarze nie jest renderowany, a panel boczny pozostaje niedostępny.
- **Edge Case 2: Status `'downloadable'` przy braku połączenia internetowego**
  - **Oczekiwane zachowanie:** Próba pobrania kończy się czytelnym komunikatem błędu w panelu czatu (z wyjaśnieniem wymogu sieci do pierwszego pobrania modelu) oraz przyciskiem ponowienia, bez zawieszenia przycisku lub nieskończonego spinnera.
- **Edge Case 3: Jednoczesne otwarcie lewego drawera nawigacyjnego i prawego czatu AI**
  - **Oczekiwane zachowanie:** Otwarcie jednego panelu na ekranach `< 960px` zamyka drugi (wzajemne wykluczanie nakładek na mobile), a `PwaBackNavigationService` poprawnie śledzi identyfikatory overlayów bez wycieku wpisów w `history`.
- **Edge Case 4: Naciśnięcie systemowego przycisku Wstecz przy otwartym panelu czatu oraz otwartym `MatDialog`**
  - **Oczekiwane zachowanie:** Zgodnie z hierarchią `PwaBackNavigationService`, Wstecz najpierw zamyka otwarty `MatDialog` (Priorytet 1), a dopiero kolejne Wstecz zamyka panel czatu AI (Priorytet 2) bez zmiany aktualnej trasy.
- **Edge Case 5: Anulowanie operacji mutującej przez użytkownika**
  - **Oczekiwane zachowanie:** `BudgetFortToolsService.executeTool(...)` nie jest wywoływane, stan IndexedDB pozostaje nienaruszony, karta potwierdzenia przechodzi w stan `cancelled`, a model otrzymuje jawny sygnał o anulowaniu i kończy odpowiedź bez ponawiania próby zapisu.
- **Edge Case 6: Kliknięcie „Przerwij” lub „Nowa rozmowa” w trakcie generowania albo oczekiwania na potwierdzenie**
  - **Oczekiwane zachowanie:** `AbortController.abort()` natychmiast przerywa aktywne żądanie modelu, rozwiązuje/czyści oczekujące potwierdzenie (`pendingConfirmation`) i przywraca panel do stabilnego stanu spoczynku.
- **Edge Case 7: Przepełnienie okna kontekstowego modelu (np. `QuotaExceededError` lub błąd sesji `LanguageModel`)**
  - **Oczekiwane zachowanie:** Panel wyświetla przyjazny komunikat błędu z przyciskiem **Nowa rozmowa**, który wywołuje `destroySession()` i otwiera czystą sesję.
- **Edge Case 8: Zamknięcie panelu czatu vs odświeżenie strony**
  - **Oczekiwane zachowanie:** Zamknięcie i ponowne otwarcie sidebaru zachowuje bieżącą konwersację w pamięci sesji; pełne odświeżenie strony lub zamknięcie karty czyści historię (brak persystencji w storage).

---

## Acceptance Criteria (AC)

### AC-1: Ukrycie czatu przy niespełnieniu bramki funkcji

- **Given:** `WebMcpAdapterService.isRegistered()` wynosi `false` LUB `GeminiNanoAdapterService.availability()` wynosi `'unsupported'` albo `'unavailable'`.
- **When:** Użytkownik otwiera dowolny widok w `TransactionShellComponent`.
- **Then:** Przycisk otwierania czatu AI nie jest renderowany w `TransactionHeaderToolbarComponent`, a prawy sidebar czatu nie może zostać otwarty.

### AC-2: Odblokowanie przycisku czatu po spełnieniu bramki funkcji

- **Given:** `WebMcpAdapterService.isRegistered()` wynosi `true` ORAZ `GeminiNanoAdapterService.availability()` wynosi `'available'`, `'downloadable'` lub `'downloading'`.
- **When:** `TransactionShellComponent` zakończy inicjalizację bramki.
- **Then:** W `TransactionHeaderToolbarComponent` widoczny jest przycisk otwierania czatu AI z odpowiednią etykietą `aria-label` (oraz wskaźnikiem aktywnego pobierania, jeśli `isDownloading() === true`).

### AC-3: Responsywny układ hybrydowy (`side` na desktopie vs `bottom-sheet` `70dvh` na mobile)

- **Given:** Przycisk czatu AI jest widoczny w toolbarze.
- **When:** Użytkownik klika przycisk czatu na ekranie desktopowym (`>= 960px`) oraz na ekranie mobilnym (`< 960px`).
- **Then:** Na desktopie otwiera się prawy `<mat-sidenav position="end" mode="side">` (`400px` obok głównej treści), a na mobile modalny Bottom Sheet wysuwany od dołu ekranu o domyślnej wysokości `70dvh` (z możliwością rozwinięcia do `85dvh` oraz zamknięcia przez tło / `Escape` / Wstecz).

### AC-4: Integracja z przyciskiem Wstecz PWA

- **Given:** Prawy sidebar czatu AI jest otwarty w `TransactionShellComponent`.
- **When:** Użytkownik wywoła `popstate` (przycisk Wstecz) lub zamknie sidebar z poziomu UI.
- **Then:** Przy Wstecz panel czatu zamyka się bez zmiany aktualnej ścieżki URL i bez zamykania aplikacji; przy zamknięciu z UI przypisany wpis `__bfOverlay` jest poprawnie usuwany ze stosu historii bez duplikacji cofnięć.

### AC-5: Obsługa stanu `downloadable` i postępu pobierania

- **Given:** Lokalny silnik zgłasza status `'downloadable'`.
- **When:** Użytkownik otwiera sidebar czatu i klika przycisk pobrania modelu.
- **Then:** Wywoływane jest `ensureSession()`, panel pokazuje pasek postępu aktualizowany przez `downloadProgress()`, a po osiągnięciu stanu `'available'` wyświetla aktywny interfejs czatu z chipami startowymi.

### AC-6: Automatyczne wykonywanie narzędzi tylko do odczytu

- **Given:** Panel czatu jest gotowy do rozmowy (`'available'`), a użytkownik wysyła prompt wymagający odczytu danych (np. _„Podsumuj ten miesiąc”_).
- **When:** Model zwraca wywołanie narzędzia z `annotations.readOnlyHint === true` (`list_categories` lub `get_budget_summary`).
- **Then:** Narzędzie wykonuje się automatycznie bez karty potwierdzenia, dymek odpowiedzi pokazuje badge wywołanego narzędzia oraz końcową odpowiedź asystenta.

### AC-7: Wstrzymanie mutacji i karta potwierdzenia

- **Given:** Użytkownik wysyła prompt prowadzący do wywołania narzędzia modyfikującego dane (`!annotations.readOnlyHint`, np. `add_transaction` lub `create_category`).
- **When:** Model żąda wykonania tego narzędzia.
- **Then:** Wywołanie `BudgetFortToolsService.executeTool(...)` zostaje wstrzymane przed zapisem do IndexedDB, a w czacie pojawia się karta potwierdzenia prezentująca czytelne parametry operacji (typ, sformatowaną kwotę/walutę, nazwę kategorii, datę, komentarz/podkategorię) wraz z przyciskami **Potwierdź** i **Anuluj**.

### AC-8: Zatwierdzenie lub anulowanie karty potwierdzenia

- **Given:** W czacie wyświetlana jest aktywna karta potwierdzenia operacji mutującej.
- **When:** Użytkownik klika **Potwierdź** (wariant A) albo **Anuluj** (wariant B).
- **Then:**
  - W wariancie A: narzędzie wykonuje się raz, dane zostają zapisane w IndexedDB (reaktywnie odświeżając widoki aplikacji), karta zmienia stan na zatwierdzoną, a asystent prezentuje odpowiedź końcową.
  - W wariancie B: `executeTool` nie jest wywoływane, stan IndexedDB nie ulega zmianie, karta zmienia stan na anulowaną, a model otrzymuje informację o anulowaniu i zamyka odpowiedź bez ponownego wywołania tej akcji.

### AC-9: Przerwanie generowania, reset rozmowy i ulotna pamięć sesji

- **Given:** Użytkownik prowadzi rozmowę w panelu czatu.
- **When:** Użytkownik zamyka i ponownie otwiera panel, klika **Przerwij** w trakcie odpowiedzi lub klika **Nowa rozmowa** (albo przeładowuje stronę).
- **Then:** Ponowne otwarcie panelu zachowuje bieżące wiadomości; **Przerwij** anuluje bieżące żądanie przez `AbortSignal`; **Nowa rozmowa** wywołuje `destroySession()` i czyści wiadomości; żadna wiadomość nie jest zapisywana w IndexedDB, `localStorage` ani `sessionStorage`.

### AC-10: Praca offline i tłumaczenia i18n

- **Given:** Model lokalny jest dostępny na urządzeniu (`'available'`), a połączenie sieciowe jest wyłączone.
- **When:** Użytkownik otwiera czat AI, wysyła zapytanie i potwierdza dodanie transakcji.
- **Then:** Cały przepływ kończy się sukcesem bez jakichkolwiek zapytań sieciowych, a wszystkie nowe etykiety UI mają źródłowe teksty polskie oraz tłumaczenia w `apps/budget-fort/src/locale/messages.en.xlf`.

---

## Model danych

```typescript
export type LocalAiEngineAvailability =
  'unsupported' | 'available' | 'downloadable' | 'downloading' | 'unavailable';

export type AiChatRole = 'user' | 'assistant' | 'system';

export type AiChatToolCallBadge = {
  toolName: string;
  ok: boolean;
  readOnly: boolean;
};

export type AiChatConfirmationField = {
  label: string;
  value: string;
};

export type PendingToolConfirmation = {
  id: string;
  toolName: string;
  title: string;
  fields: ReadonlyArray<AiChatConfirmationField>;
  rawArgs: Record<string, unknown>;
  status: 'pending' | 'confirmed' | 'cancelled';
};

export type AiChatMessage = {
  id: string;
  role: AiChatRole;
  content: string;
  createdAt: number;
  toolCalls?: ReadonlyArray<AiChatToolCallBadge>;
  confirmation?: PendingToolConfirmation;
  isError?: boolean;
};

export type AiChatPanelMode = 'side' | 'bottom-sheet';

export type ToolConfirmationDecision =
  { approved: true } | { approved: false; reason: 'user_cancelled' | 'aborted' };

export type LocalAiChatRunOptions = {
  maxToolTurns?: number;
  signal?: AbortSignal;
  confirmToolCall?: (
    toolName: string,
    args: Record<string, unknown>,
  ) => Promise<ToolConfirmationDecision>;
};

export type LocalAiChatEngine = {
  readonly availability: () => LocalAiEngineAvailability;
  readonly isDownloading: () => boolean;
  readonly downloadProgress: () => number | null;
  readonly isBusy: () => boolean;
  checkAvailability: () => Promise<LocalAiEngineAvailability>;
  ensureSession: (signal?: AbortSignal) => Promise<unknown>;
  runPrompt: (prompt: string, options?: LocalAiChatRunOptions) => Promise<GeminiNanoRunResult>;
  destroySession: () => void;
};
```

- **Walidacja:**
  - Puste lub białoznakowe wiadomości użytkownika nie są wysyłane (przycisk wysyłania nieaktywny).
  - Tylko jedna aktywna karta potwierdzenia (`status === 'pending'`) może oczekiwać na decyzję w danym momencie.
  - Każde wywołanie narzędzia bez `annotations.readOnlyHint === true` obowiązkowo przechodzi przez `confirmToolCall`.

---

## UI / UX

### Stany komponentu

| Stan                      | Kiedy występuje                                                          | Zachowanie                                                                                                       |
| :------------------------ | :----------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| **Hidden (gate off)**     | Brak WebMCP lub brak lokalnego silnika AI                                | Ikona w toolbarze niewidoczna; panel niedostępny                                                                 |
| **Downloadable**          | Model wymaga pobrania (`availability === 'downloadable'`)                | W panelu informacja + przycisk _„Pobierz model AI”_ (gest użytkownika)                                           |
| **Downloading**           | Trwa pobieranie wag modelu (`isDownloading() === true`)                  | Pasek postępu (`mat-progress-bar`) z wartością %; badge postępu przy ikonie w toolbarze                          |
| **Empty (gotowy)**        | Model dostępny, brak wiadomości w sesji                                  | Powitanie + 3–4 szybkie chipy startowe + aktywne `<textarea>`                                                    |
| **Generating**            | Trwa zapytanie do lokalnego modelu (`isBusy() === true`)                 | Wskaźnik generowania przy wiadomości roboczej + widoczny przycisk **Przerwij**                                   |
| **Awaiting Confirmation** | Model wywołał narzędzie mutujące (`add_transaction` / `create_category`) | Zablokowane wysyłanie nowych wiadomości; widoczna karta z podsumowaniem i przyciskami **Potwierdź** / **Anuluj** |
| **Active conversation**   | Po udzieleniu odpowiedzi lub obsłużeniu potwierdzenia                    | Lista wiadomości z badge'ami narzędzi + przycisk **Nowa rozmowa** w nagłówku panelu                              |
| **Error**                 | Błąd modelu / quota / brak sieci przy pobieraniu                         | Komunikat błędu w strumieniu lub banerze z przyciskiem **Ponów** / **Nowa rozmowa**                              |

### Interakcje i dostępność (a11y)

- Po otwarciu panelu fokus przenoszony jest na główne pole interakcji (przycisk pobierania w stanie `downloadable` lub `<textarea>` w stanie gotowym).
- `Enter` wysyła wiadomość (gdy pole nie jest puste i model nie jest zajęty), `Shift+Enter` wstawia nową linię.
- Strumień wiadomości używa `role="log"` oraz `aria-live="polite"`.
- Style w dedykowanym pliku `.scss` z użyciem konwencji BEM oraz tokenów motywu Angular Material (`--mat-sys-*`), bez inline styles.

---

## Offline behavior

- **Tryb offline (model `'available'`):**
  - Czat działa w 100% lokalnie: `GeminiNanoAdapterService` wykonuje inferencję na urządzeniu, `BudgetFortToolsService` czyta i zapisuje dane w lokalnej bazie IndexedDB (Dexie), a widoki aplikacji odświeżają się reaktywnie przez `resource()`.
- **Tryb offline (model `'downloadable'`):**
  - Pierwsze pobranie wag modelu przez Chrome wymaga połączenia sieciowego; w razie braku sieci system komunikuje ten fakt czytelnie bez blokowania reszty aplikacji.
- **Powrót online:**
  - Transakcje lub kategorie zatwierdzone przez czat w trybie offline są standardowo objęte istniejącym mechanizmem synchronizacji gospodarstwa domowego (`SyncState`), jeśli użytkownik jest zalogowany.

---

## Architektura

### Dotknięte moduły

| Moduł                  | Plik                                                                                                               | Zmiana                                                                                                                                                                                                                                |
| :--------------------- | :----------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@feature-transaction` | `libs/transaction/src/lib/feature-transaction/src/lib/ai-tools/gemini-nano-adapter.service.ts`                     | Dodanie hooka `confirmToolCall`, wstrzyknięcie bieżącej daty (`Europe/Warsaw`) i instrukcji języka odpowiedzi do system promptu, zgodność z `LocalAiChatEngine`                                                                       |
| `@feature-transaction` | `libs/transaction/src/lib/feature-transaction/src/lib/ai-chat/ai-chat-state.service.ts`                            | Nowy serwis stanu sesyjnego (ulotne wiadomości, sygnał bramki funkcji, obsługa potwierdzeń mutacji, przerwanie i reset sesji)                                                                                                         |
| `@feature-transaction` | `libs/transaction/src/lib/feature-transaction/src/lib/ai-chat/ai-chat-sidebar.component.ts` + `.scss`              | Nowy komponent panelu czatu AI (stany `downloadable`, chipy startowe, strumień wiadomości, karta potwierdzenia, pole tekstowe)                                                                                                        |
| `@feature-transaction` | `libs/transaction/src/lib/feature-transaction/src/lib/transaction-shell/transaction-shell.ts` + `.scss`            | Eager check `checkAvailability()`, prawy `<mat-sidenav position="end" mode="side">` (`>= 960px`) + modalny Bottom Sheet `70dvh`/`85dvh` (`< 960px`), integracja z `bf:overlay-opened`/`closed`/`back-intercept` dla `ai-chat-sidenav` |
| `@feature-transaction` | `libs/transaction/src/lib/feature-transaction/src/lib/header/header.ts`                                            | Przekazanie sygnałów widoczności/pobierania czatu AI i zdarzenia toggle do `TransactionHeaderToolbarComponent`                                                                                                                        |
| `@ui-transaction`      | `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/transaction-header-toolbar.component.ts` + `.scss` | Warunkowy przycisk ikony czatu AI w pasku narzędzi                                                                                                                                                                                    |
| `budget-fort`          | `apps/budget-fort/src/app/services/pwa-back-navigation.service.ts`                                                 | Uogólnienie czyszczenia ID zamykanego overlaya przy `bf:back-intercept` (zamiast zahardkodowanego `'sidenav'`)                                                                                                                        |
| `budget-fort`          | `apps/budget-fort/src/locale/messages.en.xlf`                                                                      | Tłumaczenia EN dla wszystkich nowych napisów czatu AI                                                                                                                                                                                 |
| `budget-fort-e2e`      | `apps/budget-fort-e2e/src/ai-chat-sidebar.spec.ts`                                                                 | Testy E2E Playwright z mockiem `document.modelContext` i `LanguageModel`                                                                                                                                                              |

### Flow danych

```
[Użytkownik] --prompt--> [AiChatSidebarComponent] --send--> [AiChatStateService]
                                                                    |
                                                                    v
                                                       [GeminiNanoAdapterService]
                                                          /                  \
                                     (readOnlyHint: true)/                    \(mutacja: !readOnlyHint)
                                                        v                      v
                                        [BudgetFortToolsService]      [Karta potwierdzenia w UI]
                                                |                              | (Potwierdź / Anuluj)
                                                |                              v
                                                | <---- jeśli Potwierdź -------+
                                                v
                                      [IndexedDB (Dexie)]
                                                |
                                                v
                             [Reaktywne resource() w widokach głównych]
```

### Task Board

| #   | Task                                                                                                                   | Status  | Assignee     | Notes                                         |
| :-- | :--------------------------------------------------------------------------------------------------------------------- | :------ | :----------- | :-------------------------------------------- |
| 1   | Rozszerzyć `GeminiNanoAdapterService` o `confirmToolCall`, datę `Europe/Warsaw` i język odpowiedzi + testy jednostkowe | ✅ Done | Dev          | `gemini-nano-adapter.service.ts`              |
| 2   | Uogólnić obsługę ID overlaya w `PwaBackNavigationService` + test regresyjny                                            | ✅ Done | Dev          | `pwa-back-navigation.service.ts`              |
| 3   | Utworzyć `AiChatStateService` (bramka funkcji, pamięć sesyjna, kolejka potwierdzeń, abort) + testy jednostkowe         | ✅ Done | Dev          | `ai-chat-state.service.ts`                    |
| 4   | Dodać warunkowy przycisk czatu w `TransactionHeaderToolbarComponent` i przekazać go przez `TransactionTopBarComponent` | ✅ Done | Dev          | `transaction-header-toolbar.component.ts`     |
| 5   | Utworzyć `AiChatSidebarComponent` + `.scss` (stany, chipy, karta potwierdzenia, a11y) + testy komponentowe             | ✅ Done | Dev          | `ai-chat-sidebar.component.ts`                |
| 6   | Spiąć hybrydowy układ (`side` >= 960px / Bottom Sheet `70dvh` < 960px) w `TransactionShellComponent` + testy shella    | ✅ Done | Dev          | `transaction-shell.ts`                        |
| 7   | Uzupełnić tłumaczenia w `apps/budget-fort/src/locale/messages.en.xlf` i dodać testy E2E Playwright                     | ✅ Done | Dev / Tester | `ai-chat-sidebar.spec.ts`                     |
| 8   | Przejść pełną bramkę jakości (format, lint, lint:css, testy, build, e2e)                                               | ✅ Done | QA           | `npm exec nx affected -t lint test build e2e` |

---

## Implemented in

| Plik                                                                                                                       | Data       | AC pokryte                                           |
| :------------------------------------------------------------------------------------------------------------------------- | :--------- | :--------------------------------------------------- |
| `libs/transaction/src/lib/feature-transaction/src/lib/ai-tools/gemini-nano.types.ts`                                       | 2026-12-06 | AC-6, AC-7, AC-8, AC-9                               |
| `libs/transaction/src/lib/feature-transaction/src/lib/ai-tools/gemini-nano-adapter.service.ts`                             | 2026-12-06 | AC-6, AC-7, AC-8, AC-9                               |
| `libs/transaction/src/lib/feature-transaction/src/lib/ai-tools/gemini-nano-adapter.service.spec.ts`                        | 2026-12-06 | AC-6, AC-7, AC-8, AC-9                               |
| `apps/budget-fort/src/app/services/pwa-back-navigation.service.ts`                                                         | 2026-12-06 | AC-4                                                 |
| `apps/budget-fort/src/app/services/pwa-back-navigation.service.spec.ts`                                                    | 2026-12-06 | AC-4                                                 |
| `libs/transaction/src/lib/feature-transaction/src/lib/ai-chat/ai-chat.types.ts`                                            | 2026-12-06 | AC-1, AC-2, AC-3, AC-7                               |
| `libs/transaction/src/lib/feature-transaction/src/lib/ai-chat/ai-chat-state.service.ts`                                    | 2026-12-06 | AC-1, AC-2, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10      |
| `libs/transaction/src/lib/feature-transaction/src/lib/ai-chat/ai-chat-state.service.spec.ts`                               | 2026-12-06 | AC-1, AC-2, AC-5, AC-6, AC-7, AC-8, AC-9             |
| `libs/transaction/src/lib/feature-transaction/src/lib/ai-chat/ai-chat-sidebar.component.ts`                                | 2026-12-06 | AC-5, AC-6, AC-7, AC-8, AC-9, AC-10                  |
| `libs/transaction/src/lib/feature-transaction/src/lib/ai-chat/ai-chat-sidebar.component.scss`                              | 2026-12-06 | AC-3, AC-5, AC-7                                     |
| `libs/transaction/src/lib/feature-transaction/src/lib/ai-chat/ai-chat-sidebar.component.spec.ts`                           | 2026-12-06 | AC-5, AC-6, AC-7, AC-8, AC-9                         |
| `libs/shared/ui-shared/src/lib/bottom-sheet/bottom-sheet.component.ts`                                                     | 2026-12-07 | AC-3                                                 |
| `libs/shared/ui-shared/src/lib/bottom-sheet/bottom-sheet.component.scss`                                                   | 2026-12-07 | AC-3                                                 |
| `libs/shared/ui-shared/src/lib/bottom-sheet/bottom-sheet.component.spec.ts`                                                | 2026-12-07 | AC-3                                                 |
| `libs/transaction/src/lib/ui-transaction/src/lib/ai-chat/ai-chat-ui.types.ts`                                              | 2026-12-07 | AC-3, AC-6, AC-7                                     |
| `libs/transaction/src/lib/ui-transaction/src/lib/ai-chat/ai-chat-header.component.ts` + `.scss` + `.spec.ts`               | 2026-12-07 | AC-3, AC-9, AC-10                                    |
| `libs/transaction/src/lib/ui-transaction/src/lib/ai-chat/ai-chat-downloading-state.component.ts` + `.scss` + `.spec.ts`    | 2026-12-07 | AC-5, AC-10                                          |
| `libs/transaction/src/lib/ui-transaction/src/lib/ai-chat/ai-chat-downloadable-state.component.ts` + `.scss` + `.spec.ts`   | 2026-12-07 | AC-5, AC-10                                          |
| `libs/transaction/src/lib/ui-transaction/src/lib/ai-chat/ai-chat-predefined-topics.component.ts` + `.scss` + `.spec.ts`    | 2026-12-07 | AC-6, AC-10                                          |
| `libs/transaction/src/lib/ui-transaction/src/lib/ai-chat/ai-chat-pending-confirmation.component.ts` + `.scss` + `.spec.ts` | 2026-12-07 | AC-7, AC-8, AC-10                                    |
| `libs/transaction/src/lib/ui-transaction/src/lib/ai-chat/ai-chat-messages-content.component.ts` + `.scss` + `.spec.ts`     | 2026-12-07 | AC-6, AC-7, AC-8                                     |
| `libs/transaction/src/lib/ui-transaction/src/lib/ai-chat/ai-chat-footer.component.ts` + `.scss` + `.spec.ts`               | 2026-12-07 | AC-3, AC-6, AC-10                                    |
| `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/transaction-header-toolbar.component.ts`                   | 2026-12-06 | AC-1, AC-2, AC-10                                    |
| `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/transaction-header-toolbar.component.scss`                 | 2026-12-06 | AC-2                                                 |
| `libs/transaction/src/lib/ui-transaction/src/lib/ui-transaction/transaction-header-toolbar.component.spec.ts`              | 2026-12-07 | AC-1, AC-2                                           |
| `libs/transaction/src/lib/feature-transaction/src/lib/header/header.ts`                                                    | 2026-12-06 | AC-1, AC-2                                           |
| `libs/transaction/src/lib/feature-transaction/src/lib/transaction-shell/transaction-shell.ts`                              | 2026-12-06 | AC-1, AC-2, AC-3, AC-4                               |
| `libs/transaction/src/lib/feature-transaction/src/lib/transaction-shell/transaction-shell.scss`                            | 2026-12-06 | AC-3                                                 |
| `libs/transaction/src/lib/feature-transaction/src/lib/transaction-shell/transaction-shell.spec.ts`                         | 2026-12-06 | AC-1, AC-2, AC-3, AC-4                               |
| `libs/transaction/src/lib/feature-transaction/src/index.ts`                                                                | 2026-12-06 | AC-1..AC-10                                          |
| `apps/budget-fort/src/locale/messages.en.xlf`                                                                              | 2026-12-06 | AC-10                                                |
| `apps/budget-fort-e2e/src/ai-chat-sidebar.spec.ts`                                                                         | 2026-12-06 | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9 |

---

## Zależności

- `docs/adr/009-domain-resource-state-and-scope-boundaries.md`
- `docs/specs/pwa/02-pwa-back-navigation.md`
- `docs/roadmap.md` (pozycja **P6** — przyszłe multimodalne wejście głosowe)

---

## Otwarte pytania

Brak — wszystkie kluczowe decyzje produktowe i architektoniczne zostały ustalone przed utworzeniem specyfikacji.
