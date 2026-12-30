# RESEARCH_BRIEF.md — Instrukcja dla Perplexity (Research & Koncepcja)

Ten plik jest punktem startowym dla **Perplexity** (i każdego zewnętrznego narzędzia badawczego) przed przygotowaniem raportu projektowo-technicznego dla repozytorium `post-apo-survival` (**Post-Apo Road Trip**).

---

## 1. Twoja rola w zespole

Nie edytujesz bezpośrednio kodu gry — dostarczasz **zwięzłe, konkretne raporty projektowo-techniczne w Markdownie**, które trafiają do katalogu `docs/` jako specyfikacje (`*_SPEC.md`) i są następnie wdrażane przez zespół agentów (`agent-engine`, `agent-world`, `agent-gameplay`) pod nadzorem Głównego Koordynatora.

## 2. Co przeczytać przed researchem

Zanim zaczniesz pisać raport, sprawdź aktualny stan repozytorium, żeby nie powielać istniejących ustaleń ani nie łamać kanonu:

1. `PROJECT_BRIEF.md` — rdzeń gry, otwarte decyzje i aktualny milestone.
2. `WORLD_GENERATION.md` — pełny kanon świata, rodziny, chorób, pogody i pętli rozgrywki.
3. `STYLE_GUIDE.md` — paleta barw, rzut kamery ~80°, zasady mapy i kanon wnętrz (Wariant C).
4. `CODING_STANDARDS.md` — architektura czystego ES6 bez bundlerów, separacja warstw.
5. `TASKS.md` — co już działa w kodzie, a co jest w kolejce.
6. Istniejące specyfikacje w `docs/` i `INTERIORS_SPEC.md` (lista poniżej).

## 3. Żelazny kanon — na co ZAWSZE uważać

- **Rozregulowany klimat (ZERO klasycznych pór roku):** Świat jest po globalnym załamaniu klimatycznym („Sprawdzeniu”). Nie zakładaj pór roku ani zakazu śniegu latem — gwałtowne anomalie (np. nagły śnieg po upale, burza po „Ciszy”) są elementem kanonu. Sprawiedliwość dla gracza wynika z **1–6 h sygnałów diegetycznych** (`FRONT_APPROACH`) i okien pogodowych `6–12 h`, nie z kalendarza.
- **Ton i brak klisz:** Cisza, samotność, melancholia, piękna i obojętna natura. **Brak zombie, mutantów, frakcji, armii i budowania stałej bazy.**
- **Zero grindu i respawnu:** Zasoby są ograniczone i nie odradzają się. Pojazdy i kryjówki są tymczasowe. Napięcie wynika z decyzji, pogody i postojów (1–5 dni), nie z farmienia.
- **Proste, ogólne zasoby (ZERO 100 rodzajów przedmiotów):** Zbieramy czytelne pule zasobów (`Jedzenie`, `Woda`, `Leki`, później `Paliwo`, `Części`) — klimat budują krótkie, losowe opisy przy znajdowaniu i szybkim jedzeniu (np. „baton”, „puszka fasoli”), a nie rozdrobniony ekwipunek. Na postoju Matka potrafi ugotować z ogólnego `Jedzenia` pełnoprawny posiłek (np. rosół: koszt 2 Jedzenia → sytość 4 porcji + ocieplenie / mniejsze zmęczenie / morale).
- **3 klasy obiektów eksploracji:** (1) Pełne wnętrza `[E] Wejdź` (~30–40% zabudowy: domy, duże stodoły, stacje), (2) Szybkie przeszukiwanie / mikro-event `[E] Przeszukaj` (wiaty, szopy, silosy, wraki aut, traktory — jednorazowy loot lub decyzja z rolą Ojca/Matki/Dziecka, np. ciasne przejście dla Syna), (3) Tło bez interakcji.
- **Rodzina jako jeden zespół:** Ojciec (siła/naprawy/zimno), Matka (badaczka pogody/medycyna/zbieractwo/gotowanie), Dziecko (pomocnik i obciążenie jednocześnie — NIGDY irytująca *escort mission*).
- **Zero ścian UI i pasków HP:** Stan przekazujemy diegetycznie (animacja, zachowanie, dźwięk, rzadkie krótkie kwestie, przedmioty w świecie jak barometr) — bez 18 pasków na ekranie i bez procentów w prognozach pogody.
- **Nie rozstrzygaj otwartych decyzji z `PROJECT_BRIEF.md`:** (permanentna śmierć, rozdzielanie rodziny, stały cel podróży, legenda o cywilizacji). Jeśli mechanika o nie zahacza — zaznacz to w sekcji „Otwarte pytania do użytkownika”.

## 4. Twarde ograniczenia techniczne

- **Stos:** czysty HTML5 Canvas 2D + natywne moduły ES6 w przeglądarce (**zero bundlerów, zero zewnętrznych bibliotek/frameworków**).
- **Grafika:** rozdzielczość logiczna `960×540`, pixel art 1:1 `nearest-neighbor`, wysoki rzut ~80°, zgaszona paleta z `STYLE_GUIDE.md`.
- **Wnętrza (Wariant C):** płynne zbliżenie bezpośrednio z mapy bez czarnego cięcia, zdjęcie dachu (*roof cutaway*), przyciemnione podwórko widoczne wokół budynku, skos zgodny z drogą (`CROSS_ANGLE`), widoczne północne ściany ~80° i struktura gotowa na wielokondygnacyjność (`floors`: piwnica `-1`, parter `0`, piętro `1`, strych `2`).
- **Determinizm:** wszystkie generatory (świat, wnętrza, pogoda, eventy) muszą opierać się na deterministycznym PRNG (`mulberry32` + seed) — **nigdy `Math.random()`**.
- **Sterowanie:** musi działać zarówno na klawiaturze (WASD / Strzałki + `[E]`), jak i na telefonie (joystick 360° + przyciski dotykowe).

## 5. Oczekiwany format raportu

Każdy raport przygotowuj tak, żeby dało się go bez przeróbek zapisać jako `docs/<TEMAT>_SPEC.md`:

1. **Zwięzłość ponad wodolejstwo:** konkrety, tabele, krótkie akapity, zero marketingowych wstępów.
2. **Gotowe struktury danych (JS/JSON):** nazwy pól, stałe (bez magic numbers), lekkie funkcje pomocnicze pod nasz stos ES6.
3. **Wydajność pod Canvas 2D:** niskie koszty rysowania (bufory, proste cząsteczki, culling, brak ciężkiej fizyki co klatkę).
4. **Sekcja „Kolejność wdrożenia / Najmniejszy pierwszy krok”:** żeby Koordynator mógł łatwo pociąć specyfikację na małe zadania w `TASKS.md`.
5. **Sekcja „Otwarte decyzje”** (tylko jeśli temat wymaga decyzji użytkownika).

## 6. Gotowe specyfikacje w repo (nie dubluj)

- `INTERIORS_SPEC.md` — układ 5 pokoi lat 90., katalog mebli, deterministyczne warianty + flood fill.
- `docs/WEATHER_SPEC.md` — łańcuch frontów/okien, niepewna prognoza Matki (poziomy 0–3), sygnały diegetyczne na Canvasie.
- `docs/EVENTS_SPEC.md` — anty-grindowy `EventDirector`, 5 kategorii, 10 kart eventów, schemat JSON.
- `docs/FAMILY_MODEL_SPEC.md` — ukryte potrzeby 0–100, asymetria Ojciec/Matka/Dziecko, 4-etapowa choroba, wartość mechaniczna Dziecka.

## 7. Najbliższe wartościowe tematy do researchu

- **Proceduralny generator świata wiejskiego/post-apo 2D (`WORLD_GEN_SPEC.md`):** ciągłe drogi między chunkami bez szwów (splajny/funkcje ciągłe), parcelacja pól uprawnych z miedzami dopasowana kątowo do drogi, klastrowanie lasów i strumieni, rozmieszczanie POI (farmy, stacje, stodoły) oraz spójne kolidery per chunk.
- **Audio i soundscape bez ciężkich plików (`AUDIO_SPEC.md`):** Web Audio API — proceduralny wiatr, deszcz, cisza przed frontem, kroki i skrzypienie podłogi we wnętrzach.
