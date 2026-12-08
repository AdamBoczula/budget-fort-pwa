# Scenariusz Live Demo: WebMCP & lokalny Gemini Nano w Budget Fort

Data przygotowania: 2026-12-08  
Środowisko referencyjne: Google Chrome `158.0.8127.107` (Linux / Desktop), Angular `22.0.6`, Dexie (IndexedDB), `@angular/service-worker`

---

## 1. Cel prezentacji i architektura pokazywana na żywo

Celem prezentacji jest pokazanie aplikacji **Budget Fort** jako nowoczesnej, prywatnej aplikacji **offline-first PWA**, która wystawia swoje możliwości biznesowe zarówno zewnętrznym agentom przeglądarki (**WebMCP**), jak i wbudowanemu w przeglądarkę modelowi **Gemini Nano** (Prompt API / `LanguageModel`), **bez wysyłania danych finansowych użytkownika poza urządzenie**.

### Kluczowe filary techniczne widoczne w trakcie demo

- **Angular 22 + natywne `resource()` (`ADR-009`):** scentralizowany stan per encja w warstwie `data-access-*` (`CategoryService`, `TransactionService`). Mutacje w IndexedDB automatycznie i natychmiastowo odświeżają widoki DOM bez przeładowywania strony.
- **`Signal Forms` (`@angular/forms/signals`):** formularze aplikacji zmigrowane na natywne formularze sygnałowe.
- **Wspólna warstwa narzędzi (`BudgetFortToolsService`):** jedno źródło prawdy (JSON Schema, centralna walidacja domenowa, typowane wyniki `DomainResult` z `ok` / `error`, kanoniczna strefa czasowa `Europe/Warsaw`).
- **Adapter WebMCP (`WebMcpAdapterService`):** rejestruje narzędzia w `document.modelContext` (z obsługą `AbortSignal` i fallbackiem do `navigator.modelContext`).
- **Adapter Gemini Nano (`GeminiNanoAdapterService`):** wywołuje dokładnie te same handlery narzędzi co WebMCP, z bramką funkcji (Feature Gate) i obowiązkowym potwierdzaniem mutacji w UI (`User-in-the-Loop`).

### Agenda czasowa (12–15 minut)

| Czas  | Etap                                               | Główny cel dla publiczności                                                               |
| :---- | :------------------------------------------------- | :---------------------------------------------------------------------------------------- |
| 0–2   | Wprowadzenie i architektura                        | Dlaczego offline-first w finansach, jedna warstwa narzędzi dla WebMCP i Gemini Nano.      |
| 2–6   | **Część 1:** WebMCP – Model Context Tool Inspector | Inspekcja JSON Schema, wywołanie narzędzi z zewnątrz, reaktywne odświeżanie `resource()`. |
| 6–11  | **Część 2:** Lokalny czat Gemini Nano (Sidebar AI) | Feature Gate, odczyt bez potwierdzenia, mutacja z kartą **Potwierdź / Anuluj**.           |
| 11–13 | **Część 3:** Wariant 100% offline                  | Zakładka Network = `Offline` (0 żądań sieciowych), lokalne AI + WebMCP + IndexedDB.       |
| 13–15 | Podsumowanie i Q&A                                 | Prywatność, brak kosztów tokenów, postępowe wzbogacanie (progressive enhancement).        |

---

## 2. Wymagania środowiskowe i konfiguracja Google Chrome 158

> [!IMPORTANT]
> **Oficjalny Google Chrome jest wymagany.** Gemini Nano i Prompt API nie działają w czystym open-source Chromium. Środowisko zostało zweryfikowane na **Google Chrome `158.0.8127.107`**.

### Wymagania wstępne

1. **Wolne miejsce na dysku:** minimum `22 GB` wolnego miejsca na partycji z profilem Chrome (zweryfikowano: 31 GB).
2. **Flagi w `chrome://flags` (po zmianie wymagany restart przeglądarki):**
   - `#enable-webmcp-testing` → `Enabled`
   - `#prompt-api` (w starszych/alternatywnych kanałach również `#prompt-api-for-gemini-nano`) → `Enabled`
   - `#prompt-api-tool-use` → `Enabled`
   - `#prompt-api-multimodal-input` → `Enabled`
   - `#optimization-guide-on-device-model` → `Enabled BypassPerfRequirement`
3. **Weryfikacja pobrania wag modelu:**
   - W `chrome://components` sprawdź pozycję **Optimization Guide On Device Model** (zweryfikowana wersja: `2025.8.21.1028`) i upewnij się, że status nie wymaga aktualizacji.
   - W `chrome://on-device-internals` potwierdź załadowany model i brak błędów inicjalizacji.
4. **Rozszerzenie Chrome Web Store:**
   - Zainstaluj **WebMCP – Model Context Tool Inspector** w aktywnym profilu prezentacyjnym Chrome i przypnij ikonę do paska narzędzi przeglądarki.

### Komendy uruchomienia aplikacji

- **Wariant polski (domyślny dev server):**

  ```bash
  npx nx serve budget-fort
  ```

  Aplikacja dostępna pod `http://localhost:4200` (na ekranie logowania wybierz **tryb gościa**).

- **Wariant angielski (zalecany jako szybki Plan B dla Prompt API):**

  ```bash
  npx nx serve budget-fort --configuration=en
  ```

  Aplikacja dostępna pod `http://localhost:4200`.

- **Wariant produkcyjny PWA (opcjonalny dla pełnego testu offline z F5):**

  ```bash
  # Wariant PL (artefakty w dist/budget-fort/browser/pl)
  npx nx build budget-fort --configuration=production
  npx http-server dist/budget-fort/browser/pl -p 4200 -c-1

  # Wariant EN (artefakty w dist/budget-fort/browser/en)
  npx nx build budget-fort --configuration=production-en
  npx http-server dist/budget-fort/browser/en -p 4200 -c-1
  ```

---

## 3. Checklista Pre-Demo

### T-24h (dzień przed prezentacją)

- [ ] Zweryfikować wersję Chrome (`158+`), włączone flagi i status modelu `available` (nie `downloadable`).
- [ ] Przejść pełny scenariusz (Części 1–3) w wariancie PL oraz sprawdzić wariant EN (`--configuration=en`).
- [ ] Nagrać 2-minutowy zapasowy screencast wideo z działającego flow na wypadek awarii projektora lub modelu na żywo.

### T-30min (przed wejściem na salę)

- [ ] Uruchomić serwer aplikacji (`npx nx serve budget-fort`, a jeśli planowany jest Wariant B z części offline — zbudować również wersję produkcyjną).
- [ ] Wyczyścić dane testowe w DevTools → **Application → Storage → Clear site data**, następnie odświeżyć stronę i wejść w **tryb gościa**, aby `categoryInitializerResolver` zasiał domyślne kategorie (`MOCK_PL_CATEGORIES`: m.in. `food`, `eating_out`, `transport`, `home`, `income`, `other`).
- [ ] Wykonać krótką **rozgrzewkę sesji Gemini Nano** (otworzyć czat i wysłać 1 zapytanie testowe, np. _„Jakie mam kategorie?”_, a następnie kliknąć **Nowa rozmowa**), aby wagi modelu były już załadowane do pamięci RAM/VRAM przed wejściem na scenę.

### T-5min (tuż przed startem)

- [ ] Ustawić szerokość okna Chrome na **minimum `960px`** (uwaga przy powiększeniu ekranu / zoomie na projektorze! Poniżej `960px` czat automatycznie przełącza się w mobilny `BottomSheetComponent`, a powyżej `960px` otwiera się jako prawy `<mat-sidenav mode="side">` o szerokości `400px` obok widoków aplikacji).
- [ ] Sprawdzić, czy w górnym pasku narzędzi widoczna jest ikona asystenta AI (`Otwórz asystenta AI`).
- [ ] Włączyć tryb **Nie przeszkadzać** w systemie Linux Mint i przypiąć rozszerzenie **WebMCP – Model Context Tool Inspector** na pasku Chrome.
- [ ] Otworzyć widok główny (`/home` lub ekran dashboardu transakcji), aby publiczność od razu widziała listę wydatków i kafelki podsumowania.

---

## 4. Część 1: WebMCP – Model Context Tool Inspector (reaktywne `resource()`)

**Cel tej części:** Pokazać, że aplikacja webowa nie musi już być tylko „stroną do klikania” — poprzez standard **WebMCP** wystawia czysty, typowany kontrakt narzędzi dla dowolnego agenta w przeglądarce, a zmiany w bazie IndexedDB natychmiast aktualizują interfejs użytkownika.

### Zarejestrowane narzędzia

`WebMcpAdapterService` rejestruje 4 narzędzia z `BudgetFortToolsService`:

| Narzędzie            | `readOnlyHint` | Przeznaczenie                                                                       |
| :------------------- | :------------- | :---------------------------------------------------------------------------------- |
| `list_categories`    | `true`         | Zwraca listę kategorii wydatków i przychodów wraz z ID, kolorem i ikoną.            |
| `create_category`    | `false`        | Tworzy nową kategorię w IndexedDB i zwraca utrwalony rekord.                        |
| `add_transaction`    | `false`        | Dodaje transakcję; waliduje `categoryId`, normalizuje kwotę i datę `Europe/Warsaw`. |
| `get_budget_summary` | `true`         | Zwraca podsumowanie wydatków, przychodów, salda i limitów dla miesiąca `YYYY-MM`.   |

### Scenariusz krok po kroku w Inspectorze

1. **Otwórz rozszerzenie WebMCP – Model Context Tool Inspector** na karcie z uruchomionym Budget Fort.
   - Wskaż publiczności wszystkie 4 zarejestrowane narzędzia, ich opisy, schematy `inputSchema` (JSON Schema) oraz adnotację `readOnlyHint`.

2. **Krok 1.1 — Odczyt kategorii (`list_categories`):**
   - Wybierz `list_categories` i wywołaj z pustym obiektem:

     ```json
     {}
     ```

   - Pokaż w odpowiedzi strukturę `DomainResult` (`"ok": true`, `"data": { "categories": [...], "count": 13 }`) oraz identyfikatory kategorii takie jak `eating_out`, `food`, `transport`, `income`.

3. **Krok 1.2 — Utworzenie nowej kategorii (`create_category`):**
   - Wybierz `create_category` i wklej payload:

     ```json
     {
       "name": "Subskrypcje",
       "transactionType": "expense",
       "colorHex": "#6366F1",
       "icon": "subscriptions"
     }
     ```

   - **Co podkreślić:** Zwróć uwagę na natychmiastowe odświeżenie listy kategorii w aplikacji (w formularzu szybkiego dodawania / selektorach kategorii) bez przeładowania strony — to efekt scentralizowanego `CategoryService` opartego na `resource()`.

4. **Krok 1.3 — Dodanie wydatku (`add_transaction`):**
   - Wybierz `add_transaction` i wklej payload:

     ```json
     {
       "amount": 45,
       "categoryId": "eating_out",
       "comment": "Kawa na mieście (WebMCP)"
     }
     ```

   - **Co podkreślić:**
     - Przekazujemy dodatnią kwotę `45` oraz pomijamy datę — centralna walidacja domenowa sama zamienia kwotę na `-45` (dla typu `expense`) i ustawia dzisiejszą datę w strefie `Europe/Warsaw`.
     - **W tym samym ułamku sekundy** na ekranie Budget Fort obok Inspectora pojawia się nowy wpis na liście transakcji i przeliczają się sumy miesięczne (`TransactionService` `resource()`).

5. **Krok 1.4 — Podsumowanie budżetu (`get_budget_summary`):**
   - Wybierz `get_budget_summary` i wywołaj z:

     ```json
     {}
     ```

   - Pokaż obliczone po stronie domeny pola: `totalExpenses`, `totalIncome`, `netBalance`, `overallBudgetLimit`, `remainingBudget` oraz rozbicie per kategoria.

6. **Krok 1.5 (opcjonalny bonus) — Kontrolowany błąd walidacji:**
   - Wywołaj `add_transaction` z nieistniejącą kategorią:

     ```json
     {
       "amount": 20,
       "categoryId": "nieistniejaca_kategoria"
     }
     ```

   - Pokaż spójny, typowany rezultat błędu (`ok: false`, `error.code: "NOT_FOUND"`), który bezpiecznie trafia do agenta zamiast crashować UI.

### Punkty narracyjne dla prelegenta

- _„Zauważcie, że UI nie wie, kto wywołał mutację — formularz Angularowy czy zewnętrzny agent WebMCP. Ponieważ oba korzystają ze scentralizowanego `resource()` w `data-access-transaction`, DOM aktualizuje się reaktywnie w czasie rzeczywistym.”_

---

## 5. Część 2: Lokalny czat Gemini Nano (Sidebar AI)

**Cel tej części:** Pokazać wbudowanego asystenta AI zasilanego lokalnym **Gemini Nano**, który wywołuje **dokładnie te same narzędzia co WebMCP**, ale przed każdą zmianą danych wymaga świadomego zatwierdzenia przez użytkownika.

### Bramka funkcji i architektura UI

1. **Wskaż ikonę AI w górnym pasku (`TransactionHeaderToolbarComponent`):**
   - Wyjaśnij **Feature Gate**: przycisk jest renderowany tylko wtedy, gdy spełnione są oba warunki jednocześnie:
     1. `WebMcpAdapterService.isRegistered() === true`, oraz
     2. `GeminiNanoAdapterService.availability() ∈ {'available', 'downloadable', 'downloading'}`.
   - Gdy przeglądarka nie wspiera tych API, ikona znika całkowicie (zero śmieci w UI, progressive enhancement).
   - _(Warto wspomnieć)_ Jeśli model ma status `downloadable`, panel pokazuje widok aktywacji z przyciskiem _„Pobierz model AI”_ (wymagany gest użytkownika) i paskiem postępu `downloadprogress`.

2. **Kliknij ikonę AI, aby otworzyć panel boczny:**
   - Na desktopie (`>= 960px`) otwiera się prawy `<mat-sidenav position="end" mode="side">` o szerokości `400px`, więc główna treść aplikacji pozostaje widoczna obok czatu.
   - Na mobile (`< 960px`) ten sam komponent otwiera się jako modalny Bottom Sheet (`70dvh`, rozwijalny do `85dvh`) zintegrowany z `PwaBackNavigationService` (systemowe Wstecz zamyka najpierw dialogi, potem panel czatu).
   - Wskaż badge _„Lokalnie na urządzeniu”_ i zaznacz, że historia rozmowy żyje wyłącznie w pamięci RAM (`AiChatStateService`) — zero zapisu konwersacji w `localStorage` czy IndexedDB.

### Scenariusz 2A — Odczyt bez potwierdzenia (`readOnlyHint: true`)

1. Na pustym stanie czatu kliknij chip startowy **„Podsumuj ten miesiąc”** (wysyła prompt: _„Podsumuj moje wydatki i budżet w tym miesiącu.”_).
2. _(Alternatywnie)_ Kliknij chip **„Jakie mam kategorie?”** (_„Pokaż moje dostępne kategorie wydatków i przychodów.”_).
3. **Co pokazać:**
   - Gemini Nano zwraca ustrukturyzowany JSON (`responseConstraint`), wywołuje narzędzie `get_budget_summary` (lub `list_categories`).
   - Ponieważ narzędzie ma `annotations.readOnlyHint === true`, wykonuje się automatycznie bez przerywania pracy użytkownika.
   - W dymku odpowiedzi pojawia się badge wywołanego narzędzia oraz zwięzła odpowiedź z aktualnymi kwotami z IndexedDB.

### Scenariusz 2B — Mutacja z kartą potwierdzenia (ścieżka Potwierdź)

1. Kliknij chip **„Dodaj wydatek”** lub wpisz w `<textarea>` (i wyślij klawiszem `Enter`):

   ```text
   Dodaj wydatek 45 zł na kawę.
   ```

2. **Co dzieje się pod maską (opowiedz podczas krótkiego oczekiwania na inferencję):**
   - Model dostaje w prompcie systemowym dzisiejszą datę (`Europe/Warsaw`) oraz instrukcję, aby przed `add_transaction` poznać dokładne `categoryId`.
   - Krok 1: Gemini Nano wywołuje automatycznie `list_categories` (`readOnlyHint: true`).
   - Krok 2: Model wybiera pasującą kategorię (np. `eating_out` / _Jedzenie na mieście_) i żąda `add_transaction` (`readOnlyHint: false`).
   - Krok 3: `GeminiNanoAdapterService` wstrzymuje wykonanie przez hook `confirmToolCall` **przed zapisem do IndexedDB**.

3. **W czacie pojawia się karta „Potwierdź dodanie transakcji”:**
   - Pokaż pola karty: **Typ** (`Wydatek`), **Kwota** (`45,00 zł`), **Kategoria** (nazwa rozwiązana przez `CategoryService`), **Data**, **Komentarz**.
   - Zwróć uwagę, że w tym momencie wydatek **jeszcze nie istnieje** na liście transakcji obok panelu.

4. **Kliknij przycisk „Potwierdź”:**
   - Narzędzie `add_transaction` wykonuje się dokładnie raz.
   - Karta przechodzi w stan `Zatwierdzono`.
   - Po lewej stronie ekranu natychmiast pojawia się nowa transakcja i zaktualizowana suma wydatków, a asystent zamyka turę krótkim potwierdzeniem.

### Scenariusz 2C — Anulowanie mutacji (ścieżka Anuluj)

1. Wpisz w czacie:

   ```text
   Utwórz nową kategorię o nazwie Podróże.
   ```

2. Gdy pojawi się karta **„Potwierdź utworzenie kategorii”**, kliknij **„Anuluj”**.
3. **Co pokazać:**
   - Karta zmienia status na `Anulowano`.
   - `BudgetFortToolsService.executeTool(...)` nie zostało wywołane — baza IndexedDB pozostaje nienaruszona.
   - Model otrzymuje informację o anulowaniu przez użytkownika i kończy odpowiedź bez ponawiania próby zapisu.

4. **Pokaż krótko przyciski sterowania sesją:**
   - **Przerwij** (widoczny podczas generowania — natychmiast przerywa żądanie przez `AbortController`).
   - **Nowa rozmowa** (w nagłówku panelu — czyści historię w RAM i wywołuje `destroySession()`).

---

## 6. Część 3: Wariant 100% offline (IndexedDB + WebMCP + Gemini Nano)

**Cel tej części:** Udowodnić, że cały stos AI + narzędzia + dane finansowe działa bez dostępu do sieci, bez chmurowych kluczy API i bez opóźnień sieciowych.

### Przygotowanie przed widownią

1. Otwórz Chrome DevTools (`F12`) → zakładka **Network**.
2. Wyczyść bieżącą listę żądań (`Clear network log`).
3. Przełącz tryb sieciowy w DevTools z `No throttling` na **`Offline`** (możesz też wyłączyć Wi-Fi w systemie, jeśli prezentujesz lokalnie).

### Wariant A — Szybki pokaz w trybie deweloperskim (`nx serve`)

> [!WARNING]
> W trybie `nx serve` Service Worker Angulara (`ngsw-worker.js`) jest wyłączony (`enabled: !isDevMode()` w `apps/budget-fort/src/app/app.config.ts`). **Nie wciskaj F5 / Odśwież podczas trybu Offline na `nx serve`**, bo przeglądarka nie będzie miała buforowanych plików `.js`.

1. Pozostając na już załadowanej aplikacji w stanie **Offline**, wskaż wyczyszczoną zakładkę **Network**.
2. Wywołaj w **WebMCP Tool Inspector** `get_budget_summary` z `{}` → natychmiastowa odpowiedź z IndexedDB.
3. W panelu czatu Gemini Nano wyślij prompt:

   ```text
   Dodaj wydatek 18 zł na bilet komunikacji miejskiej.
   ```

4. Kliknij **Potwierdź** na karcie potwierdzenia.
5. **Wskaż 3 efekty jednocześnie:**
   - Nowy wydatek zapisał się w IndexedDB i odświeżył UI.
   - Lokalny model Gemini Nano wykonał pełną inferencję na urządzeniu.
   - W zakładce **Network** znajduje się **0 wysłanych zapytań** do zewnętrznych serwerów AI.

### Wariant B — Pełny offline z przeładowaniem strony `F5` (build produkcyjny PWA)

Jeśli chcesz pokazać dodatkowo działanie Service Workera PWA po twardym odświeżeniu offline:

1. Zbuduj i zaserwuj wersję produkcyjną przed prezentacją:

   ```bash
   npx nx build budget-fort --configuration=production
   npx http-server dist/budget-fort/browser/pl -p 4200 -c-1
   ```

2. Otwórz `http://localhost:4200` w trybie online i odczekaj ok. 30 s na rejestrację Service Workera (`registrationStrategy: 'registerWhenStable:30000'` w `app.config.ts`). Potwierdź w DevTools → **Application → Service Workers**, że `ngsw-worker.js` ma status `activated and is running`.
3. Przełącz sieć na **Offline** i naciśnij **F5** — aplikacja wstaje w pełni z cache'u PWA.
4. Powtórz kroki 2–4 z Wariantu A (WebMCP + Gemini Nano + zapis do IndexedDB).

### Kluczowy przekaz na zakończenie tej części

- **Zero wycieku danych:** budżet domowy nigdy nie opuszcza przeglądarki użytkownika.
- **Zero kosztów API per token:** obliczenia wykonuje lokalny układ urządzenia.
- **Gotowość na synchronizację:** gdy zalogowany użytkownik wróci online, rekordy zapisane offline przez czat lub WebMCP podlegają standardowej synchronizacji gospodarstwa domowego (`SyncState`).

---

## 7. Plan B — procedury awaryjne na scenie

### Plan B1: Problemy modelu z językiem polskim / ograniczenie języków Chrome 158

W Chrome `158` `GeminiNanoAdapterService` przekazuje do `availability()` i `create()` opcję `expectedInputs` / `expectedOutputs` z `languages: ['en']` (ponieważ Chrome 158 oficjalnie wspiera listę `[de, en, es, fr, ja]`). Choć model często dobrze rozumie polski, na scenie może zwrócić słabszą odpowiedź po polsku lub ostrzeżenie językowe.

**Reakcja (ok. 15 sekund):**

1. Przełącz się na przygotowany terminal z wariantem angielskim:

   ```bash
   npx nx serve budget-fort --configuration=en
   ```

   _(lub otwórz drugą kartę z wcześniej uruchomionym buildem `--configuration=production-en` na osobnym porcie)_.

2. Użyj gotowych chipów startowych w UI (już przetłumaczonych w `messages.en.xlf`) albo wklej poniższe prompty EN:

| Scenariusz                | Gotowy prompt EN do wklejenia                      |
| :------------------------ | :------------------------------------------------- |
| Podsumowanie miesiąca     | `Summarize my expenses and budget for this month.` |
| Lista kategorii           | `Show my available expense and income categories.` |
| Dodanie wydatku (z kartą) | `Add a 45 PLN expense for coffee.`                 |
| Utworzenie kategorii      | `Create an expense category named Subscriptions.`  |
| Wydatek w trybie offline  | `Add an 18 PLN expense for a bus ticket.`          |

### Plan B2: `QuotaExceededError` lub zawieszenie tury modelu

- **Objaw:** komunikat błędu kontekstu w czacie lub długie oczekiwanie bez odpowiedzi.
- **Reakcja:**
  1. Kliknij **Przerwij** (jeśli tura nadal trwa).
  2. Kliknij ikonę **Nowa rozmowa** w nagłówku czatu (wywołuje `destroySession()` i zwalnia okno kontekstowe).
  3. Wyślij krótszy, bezpośredni prompt.

### Plan B3: Rozszerzenie WebMCP Tool Inspector nie wyświetla narzędzi / nie reaguje

- **Reakcja:** Otwórz DevTools Console i wykonaj narzędzia bezpośrednio przez natywne API `document.modelContext`:

  ```javascript
  // 1. Sprawdzenie listy zarejestrowanych narzędzi (Chrome 153+)
  const tools =
    typeof document.modelContext?.getTools === 'function'
      ? await document.modelContext.getTools()
      : [];
  console.table(tools.map((t) => ({ name: t.name, readOnly: t.annotations?.readOnlyHint })));

  // 2. Bezpośrednie wywołanie narzędzia, jeśli dostępne executeTool
  if (typeof document.modelContext?.executeTool === 'function') {
    const res = await document.modelContext.executeTool('add_transaction', {
      amount: 45,
      categoryId: 'eating_out',
      comment: 'Kawa (DevTools WebMCP fallback)',
    });
    console.log('WebMCP result:', res);
  }
  ```

### Plan B4: Gemini Nano niedostępny lub zbyt wolny na laptopie prezentacyjnym

- **Reakcja:**
  1. Skup większość prezentacji na **Części 1 (WebMCP Tool Inspector)** — działa deterministycznie i natychmiastowo bez udziału LLM, pokazując architekturę narzędzi oraz reaktywność `resource()`.
  2. Pokaż deterministyczne testy E2E czatu AI działające w Playwright (`apps/budget-fort-e2e/src/ai-chat-sidebar.spec.ts`), które symulują pełny przepływ (w tym `downloadprogress`, kartę potwierdzenia i anulowanie):

     ```bash
     npx nx e2e budget-fort-e2e -- --grep "AI chat"
     ```

  3. W ostateczności odtwórz 2-minutowe nagranie wideo przygotowane w kroku T-24h.

### Plan B5: Przypadkowe wciśnięcie F5 w trybie Offline podczas `nx serve`

- **Reakcja:** Wyłącz tryb **Offline** w DevTools (przełącz na `No throttling`), naciśnij F5, a następnie ponownie włącz **Offline** przed uruchomieniem promptu lub wywołaniem narzędzia WebMCP (albo przełącz się na kartę z wcześniej zbudowanym wariantem produkcyjnym PWA).
