# Roadmap — Budget Fort

Ten dokument łączy aktualny plan prac technicznych i produktowych aplikacji **Budget Fort** z archiwum wcześniejszych decyzji strategicznych i zrealizowanych faz.

Data aktualizacji: 2026-12-08

---

## Dalsze priorytety produktowe

| Faza           | Zadanie                                                  | Status         | Opis                                                                                                                                                                                                                          |
| :------------- | :------------------------------------------------------- | :------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P4**         | **Regulamin & Polityka prywatności**                     | ⏳ Zaplanowano | Ekrany informacyjne rozróżniające tryb lokalny (offline) i chmurowy (RODO / Firebase).                                                                                                                                        |
| **P5**         | **Privacy-first Analytics**                              | ⏳ Zaplanowano | Anonimowe zdarzenia behawioralne bez kwot i danych finansowych (Consent Mode v2).                                                                                                                                             |
| **P6**         | **Głosowe wpisywanie AI (Gemini Nano Multimodal Audio)** | ⏳ Zaplanowano | Opcja C dla czatu AI: lokalne przetwarzanie nagrań głosowych offline przez multimodalne Prompt API (Gemini Nano), sterowane konfigurowalnym feature flagiem (po wdrożeniu podstawowego czatu z natywną klawiaturą / opcją A). |
| **Przyszłość** | **Landing Page**                                         | ⏸️ Odłożono    | Promocja i pozyskiwanie użytkowników po ustabilizowaniu produktu dla użytkowników z zewnątrz.                                                                                                                                 |

---

## Archive

Ta sekcja zachowuje kontekst historyczny: zrealizowane fazy oraz wcześniejsze ustalenia strategiczne z `2026-11-14`, aby nie zaśmiecać bieżącej roadmapy.

### Zrealizowane fazy

| Faza              | Zadanie                                                                  | Status                       | Opis                                                                                                                                                                                                                                                                                                                                                                              |
| :---------------- | :----------------------------------------------------------------------- | :--------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P1**            | **Transakcje rekurencyjne**                                              | ✅ Zrealizowano (2026-11-14) | Definicja reguł, deterministyczne generowanie instancji (`rec_${ruleId}_${YYYY-MM}`) w IndexedDB przy starcie aplikacji (offline-first).                                                                                                                                                                                                                                          |
| **P2**            | **Multi-user (`householdId`)**                                           | ✅ Zrealizowano (2026-11-14) | Podział danych na gospodarstwa domowe, synchronizacja Firebase `/households/{householdId}`, LWW. Zobacz [Spec](specs/sync/02-multi-user-household.md) i [ADR-005](adr/005-multi-user-household-data-model.md).                                                                                                                                                                    |
| **P2.1**          | **Zaproszenia do Household przez Link**                                  | ✅ Zrealizowano (2026-11-16) | Generowanie linku z kodem (`/join?code=...`), auto-logowanie / auto-join po autoryzacji zaproszonej osoby bez ręcznego wpisywania kodu. Zobacz [Spec](specs/sync/03-household-invite-link.md) i [ADR-007](adr/007-household-invite-deep-link.md).                                                                                                                                 |
| **P3**            | **Zarządzanie aktualizacjami & Banner**                                  | ✅ Zrealizowano (2026-11-15) | PWA Service Worker (`@angular/service-worker`), powiadomienie `SwUpdate` z opcją przeładowania, banner informacyjny o planowanych pracach. Zobacz [Spec](specs/pwa/01-app-update-and-maintenance-banner.md) i [ADR-006](adr/006-pwa-update-and-maintenance-banner.md).                                                                                                            |
| **WebMCP / Nano** | **Refaktoryzacja (`resource()`, `Signal Forms`) + WebMCP & Gemini Nano** | ✅ Zrealizowano (2026-12-08) | Centralizacja stanu (`resource()`), granice `scope:*`, migracja formularzy na `Signal Forms`, warstwa narzędzi AI, adaptery WebMCP i lokalnego Gemini Nano, panel boczny czatu AI oraz scenariusz live demo. Zobacz [ADR-009](adr/009-domain-resource-state-and-scope-boundaries.md), [Spec](specs/ai/local-ai-chat-sidebar.md) i [Live Demo](presentations/webmcp-live-demo.md). |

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
