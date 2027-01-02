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
- **Proste, ogólne zasoby (ZERO 100 rodzajów przedmiotów):** Zbieramy czytelne pule zasobów (`Jedzenie`, `Woda`, `Opał`, `Leki`, `Paliwo`, `Części`) — klimat budują krótkie, losowe opisy przy znajdowaniu i szybkim jedzeniu (np. „baton”, „puszka fasoli”), a nie rozdrobniony ekwipunek. Na postoju Matka potrafi ugotować z ogólnego `Jedzenia` + `Wody` + `Opału` pełnoprawny posiłek (np. rosół: koszt 2 Jedzenia → sytość 4 porcji + ocieplenie / mniejsze zmęczenie / morale).
- **Opał i wbudowane narzędzia (zero zbędnych slotów):** `Opał` zbiera się ze stert desek/skrzyń przy budynkach oraz powalonych konarów na mapie; w ostateczności **Ojciec** może porąbać drzewo swoją wbudowaną **siekierą** (skill/narzędzie o prostym stanie: *ostra / stępiona / zniszczona*, bez zajmowania slotu). Rąbanie męczy Ojca i zużywa siekierę — a **`Części`** służą m.in. do naprawy siekiery, pojazdu i wyposażenia.
- **3 klasy obiektów eksploracji:** (1) Pełne wnętrza `[E] Wejdź` (~30–40% zabudowy: domy, stacje), (2) Szybkie przeszukiwanie / mikro-event `[E] Przeszukaj` (wiaty, szopy, silosy, wraki aut, traktory — jednorazowy loot lub decyzja z rolą Ojca/Matki/Dziecka, np. ciasne przejście dla Syna), (3) Tło bez interakcji.
- **Rodzina jako jeden zespół:** Ojciec (siła/siekiera/naprawy/zimno), Matka (badaczka pogody/medycyna/zbieractwo/gotowanie), Dziecko (pomocnik i obciążenie jednocześnie — NIGDY irytująca *escort mission*).
- **Minimalistyczne UI (zero ścian i pasków HP):** Na ekranie gry wyłącznie dyskretny pasek ogólnych zasobów, kontekstowe `[E]` i 1-linijkowe komunikaty; rozbudowane akcje (gotowanie Matki, naprawa siekiery/auta, stan rodziny) chowamy w lekkim wysuwanym panelu postoju/plecaka (`[Tab]` / dyskretna ikona), a stan przekazujemy diegetycznie (animacja, zachowanie, dźwięk, barometr) — bez 18 pasków HP i bez procentów w prognozach.
- **Decyzje Arka z 2026-12-31:** domy są dawno splądrowane i służą głównie jako schronienie; szopy i stodoły nie mają wnętrz, tylko zbliżenie i menu; bez porzuconych obozowisk i ognisk, bo sugerują ludzi; w nocy światło idzie tylko ze źródeł; `Paliwo` jest deficytowe; zapis tylko przy odpoczynku pod dachem; ma być trudno, ale do przeżycia.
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
- `docs/RESOURCE_ECONOMY_SPEC.md` — pule zasobów, gotowanie Matki, wyniki przeszukiwania i mikro-eventy.
- `docs/UI_CONTROLS_SPEC.md` — HUD, plecak, sterowanie PC i telefon.
- `docs/VISIBILITY_CARRY_SPEC.md` — wagi i udźwig, latarka, pochodnia, widoczność.
- `docs/WORLD_GEN_SPEC.md` — drogi, pola, lasy, rozmieszczanie POI.
- `docs/ENCOUNTERS_TURN_SPEC.md` — turowe spotkania i „Zły sen”.
- `docs/VERTICAL_ACCESS_SPEC.md` — piętra, poddasza, piwnice, łom, ciasne przejścia dla Dziecka.
- `docs/MANAGEMENT_PANEL_SPEC.md` — panel „Rodzina”, zakładki, zasoby, ogólny status.
- `docs/GAME_RULES.md` — **obowiązujące zasady i decyzje Arka, przeczytaj zawsze**.
- `docs/GAME_RULES_SPEC.md` — zbiór zasad, balans, stan przy zamknięciu karty, zdarzenia na postoju.
- `docs/WORLD_CONDITION_SPEC.md` — podtopienia, śnieg i spalona ziemia po przeczekanej pogodzie.
- `docs/AUDIO_SPEC.md` — oszczędny dźwięk w przeglądarce.
- `docs/ANIMAL_ENCOUNTER_SPEC.md` — pierwsze spotkanie z wilkiem, ostrzeżenia, wątek lisa.
- `docs/WOLF_FIGHT_SPEC.md` — walka z wilkiem, rany, częstotliwość.
- `docs/VEHICLES_SPEC.md` — pojazd na jeden etap drogi.
- `docs/FORESTS_SPEC.md` — rozkład, typy i wygląd lasów.
- `docs/FOREST_HAZARDS_SPEC.md` — zagrożenia w lesie i urazy.
- `docs/TERRAIN_BARRIERS_SPEC.md` — wzniesienia, skarpy, przepaście i wyrwy.
- `docs/README.md` — spis wszystkich raportów, co z tych raportów już działa, a co zostało.

## 7. Zamówione raporty (stan na `v0.5.28`)

Wszystkie zamówione raporty są już w repo. Kolejne tematy wyznacza kolejka w `docs/WORLD_V2_ROADMAP.md` §4.3.
