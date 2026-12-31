# WORLD_V2_ROADMAP.md — Przebudowa Świata („Gra Drogi”)

> **Dokument architektoniczny i plan wdrożenia dla zespołu, zewnętrznych programistów oraz agentów AI (Claude, Antigravity, Perplexity).**
> Czytaj razem z `ARCHITECTURE.md`, `PROJECT_BRIEF.md` i `STYLE_GUIDE.md`.

---

## 1. Diagnoza: dlaczego obecny generator (`v0.5.1`) nie spełnia wizji

W wersji `v0.5.1` świat poza ranczem `(0,0)` ma cztery fundamentalne problemy:
1. **Monotonia terenu:** dominują nieskończone pola uprawne — brak prawdziwych, gęstych lasów oraz brak wody (rzek, strumieni, stawów/jezior).
2. **Brak ciągu przyczynowego (losowy spam obiektów):** kontener albo wrak potrafi pojawić się pośrodku zaoranego pola bez drogi, podjazdu ani kontekstu; sterty drewna stoją w polu zamiast przy lesie lub szopie.
3. **Zbyt gęste POI:** punkty występują prawie co chunk, co zabija klimat **wielkiej pustki** i samotnej podróży.
4. **Brak wizualnego stanu „przed / po”:** po przeszukaniu obiektu na mapie nie zawsze widać od razu, że rodzina już tu była i zabrała zasoby.

**Decyzja projektowa:** Świat pozostaje **generowany proceduralnie i deterministycznie w nieskończoność** (dla pełnej regrywalności — nie robimy jednej statycznej mapy), ale przepisujemy reguły jego budowy na **4-warstwową architekturę geograficzną** z twardym ciągiem przyczynowym.

---

## 2. Pięć Żelaznych Reguł Świata V2

### Reguła 1 — Wielka Pustka (~80–85% mapy)
- Większość podróży to cisza, przestrzeń, droga, wiatr, lasy, rzeka, opuszczone pola i dzika przyroda.
- **POI są rzadkie** (docelowo średnio **1 dopieszczony punkt na makro-strefę `2×2` lub `3×3` chunków**, czyli co kilkadziesiąt sekund marszu, a nie co kilkanaście metrów).
- Ranczo startowe `(0,0)` pozostaje punktem odniesienia i zachowuje swój obecny, sprawdzony układ.

### Reguła 2 — Ciąg przyczynowy (tabela kotwic i zakazów)
Żaden obiekt nie może zostać postawiony „w próżni”. Każdy prefab i rekwizyt wymaga konkretnej **kotwicy terenowej**:

| Obiekt / Prefab | Wymagana kotwica (GDZIE wolno) | Twardy ZAKAZ (GDZIE nie wolno) |
|---|---|---|
| **Wrak osobówki / Truck / Ciężarówka / Auto z przyczepą** | Pobocze szosy, skrzyżowanie, rów przy zakręcie, zjazd lub podjazd farmy | Nigdy na środku pola, w gęstym lesie ani na łące bez dojazdu |
| **Kontener blaszany** | Utwardzony plac/zatoczka przy szosie, zaplecze dużej farmy, mała baza/skład | Nigdy samotnie pośrodku pola lub lasu |
| **Powalone drzewo (opał)** | Wewnątrz lasu, na skraju lasu lub przy dukcie leśnym | Nigdy na środku zaoranego pola |
| **Ułożona sterta szczap (opał)** | Wyłącznie przy ścianie domu, stodoły lub szopy | Nigdy w otwartym terenie bez budynku |
| **Duża farma / gospodarstwo** | Zjazd boczną drogą gruntową z szosy, płot z wyrwami, podłoże `blendPoiGround` | Nigdy bez drogi dojazdowej |
| **Samotna szopa / chatka** | Skraj lasu, brzeg rzeki/stawu lub koniec krótkiej ścieżki gruntowej | Nigdy w pasie szosy |
| **Ogrodzenia pól / pastwisk** | Wzdłuż granic działek rolnych i miedz — z **celowymi wyrwami / powalonymi przęsłami** umożliwiającymi przejście | Nigdy jako nieprzerywalne klatki blokujące marsz |

### Reguła 3 — Trzy prawdziwe makro-biomy + Woda
Zamiast samych pól, globalne ciągłe pola szumu (`fbm` niskiej częstotliwości, skala `1500–3500 px`, zero szwów między chunkami) dzielą świat na:
1. **Strefy rolne (pola i pastwiska):** ukośne działki dopasowane do drogi, miedze, **zniszczone ogrodzenia drewniane/druciane z wyrwami**.
2. **Prawdziwe lasy (kompleksy leśne):** wyraźna ściółka leśna (ciemniejsza ziemia, igliwie, mech), gęste skupiska drzew, leśne polany, wąskie dukty i **powalone pnie** dające opał.
3. **Woda (rzeki, strumienie, stawy / jeziora):**
   - Płynna, meandrująca wstęga rzeki (ciągła funkcja globalna, analogiczna do szosy) + okazjonalne stawy/rozlewiska w obniżeniach terenu.
   - Wizualnie: pas wilgotnej ziemi / trzcin przy brzegu + ciemna, zgaszona tafla wody z subtelnym pikselowym połyskiem (paleta ze `STYLE_GUIDE.md`).
   - Fizycznie: głęboka woda jest **nieprzechodnia** (kolider brzegowy); przejście przez rzekę odbywa się po **drewnianym/betonowym moście** na szosie lub przez **płytki bród** na drodze gruntowej (z lekkim spowolnieniem i chlapnięciem).

### Reguła 4 — Hierarchia dróg („Gra Drogi”)
- **Szosa główna (asfaltowa):** ciągły kręgosłup podróży (spękany asfalt, wyblakłe pasy, pobocza, słupy).
- **Drogi boczne / szutrowe:** częstsze, logiczne odnogi prowadzące przez lasy, nad wodę lub w stronę dalekich farm.
- **Zjazdy i dukty:** krótkie dojazdy łączące drogę z każdym prefabem POI (dlatego gracz od razu widzi: *„o, zjazd w bok — tam coś może być”*).

### Reguła 5 — Dwa stany obiektów (Przed / Po) + Znaczniki zmysłowe także za dnia
- **Stan PRZED i PO przeszukaniu:**
  - Skrzynki, sterty śmieci, powalone drzewa, wraki i kontenery muszą mieć **czytelny stan wizualny po przeszukaniu** (np. otwarta/pusta skrzynia, znikające luźne szczapy/gałęzie lub przygaszony kontur bez refleksów), żeby gracz bez wahania widział, co już sprawdził.
  - Drobne punkty (np. luźna skrzynka na poboczu, gałęzie/powalony konar) po zebraniu mogą zostawiać jedynie płaski ślad/pień bez kolizji albo znikać z mapy.
- **Znaczniki zmysłowe podczas normalnego marszu (dzień + mgła/noc):**
  - W nocy i gęstej mgle działają mocno (jak dziś: *skrzypi*, *blacha*, *błysk*, *szelest*).
  - **W normalny dzień** pojawiają się również w **subtelniejszej, lżejszej formie** (mniejsza przezroczystość, krótki puls na krawędzi kadru) jako naturalna wskazówka kierunku bez minimapy: np. *szum wody* (rzeka/staw w pobliżu), *skrzypi blacha* (farma/szopa za lasem), *szelest* (zwierzyna/las). Gracz sam decyduje, czy zejść z drogi.

---

## 3. Architektura techniczna (jak to poukładać w kodzie)

Zamiast ładować wszystko do jednego gigantycznego pliku `js/world.js`, rozdzielamy odpowiedzialności na czyste, małe moduły:

1. **`js/worldGeo.js` (nowy, czysty moduł matematyki geografii — zero Canvas):**
   - `getBiomeAt(seed, wx, wy)` → wagi `{ field, forest, meadow, wetland }` (płynne, deterministyczne, zero szwów).
   - `getWaterAt(seed, wx, wy)` → `{ isWater, depth, isBank, isFord, isBridge, riverCenterX/Y }`.
   - `getRoadNetworkAt(seed, wx, wy)` → szosa główna + rozbudowana sieć dróg bocznych, skrzyżowań i zjazdów.
   - Dzięki temu **każdy moduł** (`world.js`, `poiPrefabs.js`, `wildlife.js`, `tests/smoke.mjs`) pyta jedno źródło prawdy o to, co jest w punkcie `(wx, wy)`.
2. **`js/poiPrefabs.js` (nowy, katalog dopieszczonych szablonów POI — zero generatora terenu):**
   - Makro-alokator na siatce `2×2` / `3×3` chunków (gwarantuje wielką pustkę i minimalny dystans między POI).
   - Ręcznie skomponowane prefaby z twardym sprawdzaniem kotwicy z `worldGeo.js`:
     - `roadside_truck` (porzucona ciężarówka / truck z naczepą na poboczu szosy + skrzynie przy rampie),
     - `car_trailer` (auto z przyczepą na zjeździe / poboczu),
     - `roadside_yard` (utwardzona zatoczka z kontenerem i wrakiem — jedyne miejsce na kontener przy drodze!),
     - `lone_shed` (samotna szopa na skraju lasu lub nad wodą + sterta drewna pod ścianą),
     - `full_farm` (duże gospodarstwo z domem-schronieniem do wejścia `[E]`, stodołą/szopą, płotem z wyrwami i podjazdem),
     - `fallen_log` (powalone drzewo wyłącznie w lesie / na skraju lasu).
   - Każdy obiekt przeszukiwalny ma flagę/renderer dla stanu `searched = false` vs `searched = true` (oraz `hideWhenSearched` dla drobnych punktów).
3. **`js/world.js` (rendering terenu, lasów, wody, płotów i cache chunków):**
   - Rysuje pixel art `Bayer 4×4` korzystając z `js/worldGeo.js` (pola z płotami i wyrwami, ciemna ściółka prawdziwych lasów, rzeki/stawy/brzegi/mosty) i osadza prefaby z `js/poiPrefabs.js` przez `blendPoiGround`.
   - Zachowuje pełną kompatybilność chunku startowego `(0,0)` (ranczo).
4. **`js/weather.js` + `js/game.js`:**
   - Delikatny tryb dzienny dla `renderDarknessSensoryCues` (np. `mode: 'day' | 'low_vis'`), w tym sygnał *szum wody* przy rzece/stawie.

---

## 4. Plan wdrożenia — 6 małych, bezpiecznych etapów (żeby nie oszaleć!)

Każdy etap dotyka **1–2 plików**, kończy się testem `node tests/smoke.mjs` + podglądem w przeglądarce i osobnym commitem na `main`:

| Etap | Nazwa | Główne pliki | Co dokładnie robimy | Jak sprawdzamy („Done”) |
|---|---|---|---|---|
| **W2.0** *(opcjonalny przyspieszacz)* | **Klikanie obiektów + Panel Testowy (Dev)** | `js/game.js`, `js/hud.js` | Kliknięcie na podświetlony obiekt uruchamia akcję `[E]`; w Menu `☰` dyskretny tryb testowy (czas dnia, pogoda, szybki skok wzdłuż szosy) | Możesz w 5 s przeskoczyć 3000 px wzdłuż szosy i od razu oglądać nowe biomy, rzeki i POI |
| **W2.1** | **Makro-geografia: prawdziwe Lasy + Woda (rzeki i stawy)** | `js/worldGeo.js` *(nowy)*, `js/world.js` | Ciągłe biomy (pola / prawdziwe gęste lasy ze ściółką / łąki), meandrująca rzeka + stawy, kolizja głębokiej wody, most na szosie, bród na drodze gruntowej; zero szwów z `(0,0)` | `tests/smoke.mjs` (ciągłość pikseli na granicach chunków) + spacer po lesie i przejście przez most w przeglądarce |
| **W2.2** | **Więcej dróg + zniszczone ogrodzenia pól** | `js/worldGeo.js`, `js/world.js` | Rozbudowana sieć dróg bocznych/leśnych oraz ogrodzenia wokół pól z losowymi, przechodnimi wyrwami/rozwalonymi przęsłami | Spacer wzdłuż szosy i odbicie w boczną drogę; wyrwy w płotach są wyraźnie widoczne i przechodnie |
| **W2.3** | **Wielka Pustka + nowe Prefaby POI z ciągiem przyczynowym** | `js/poiPrefabs.js` *(nowy)*, `js/world.js` | Usunięcie losowego spamu POI z pól; makro-siatka rzadkich lokacji (`2×2`/`3×3` chunki); prefaby: **Truck/Ciężarówka**, **Auto z przyczepą**, **Zatoczka z kontenerem**, **Samotna szopa**, **Duża farma (wejście `[E]`)**, **Powalone drzewa w lesie** | Na 100 losowych chunkach w `tests/smoke.mjs`: `0` wraków/kontenerów na środku pola, `0` powalonych drzew poza lasem; rzadkie, dopieszczone POI na mapie |
| **W2.4** | **Dwa stany wizualne obiektów (Przed / Po przeszukaniu)** | `js/poiPrefabs.js`, `js/ranchProps.js`, `js/interiors.js`, `js/game.js` | Wyraźny wygląd „po przeszukaniu” dla wraków, kontenerów, skrzyń, powalonych drzew i mebli (otwarte/puste/przygaszone lub znikające drobne sterty) — zapisywany w `save.js` | Po kliknięciu/przeszukaniu obiekt natychmiast zmienia wygląd i pamięta stan po `F5` |
| **W2.5** | **Subtelne znaczniki zmysłowe także za dnia** | `js/weather.js`, `js/game.js` | Delikatne znaczniki kierunkowe na krawędzi ekranu podczas normalnego marszu (*szum wody*, *skrzypi*, *blacha*, *szelest*) — mniej nachalne niż we mgle, prowadzące do rzeki, lasu i rzadkich POI | Podczas marszu szosą gracz dostaje subtelny sygnał o pobliskiej rzece lub ukrytej szopie i może zboczyć z drogi |

---

## 5. Kontrakt dla zewnętrznych programistów i agentów AI

Jeśli nad którymkolwiek etapem `W2.x` będzie pracował inny agent (np. Claude) lub programista:
1. **Nie przepisuj wszystkiego naraz** — realizuj dokładnie **jeden etap z tabeli powyżej** na jedną paczkę zmian.
2. **Nie łam rancza `(0,0)`** — strefa startowa `0..960 × 0..540` musi pozostać spójna z nowymi biomami (gładkie przejście na wszystkich 4 granicach).
3. **Zero `Math.random()`** — wyłącznie deterministyczne funkcje haszujące / `mulberry32` oparte o `WORLD_CONFIG.seed` i współrzędne świata.
4. **Każdy nowy prefab POI musi przejść automatyczny test reguł przyczynowych** (dodany w `tests/smoke.mjs` na etapie `W2.3`).
5. **Po każdym etapie:** `node tests/smoke.mjs` + podgląd w przeglądarce Desktop (`1280×720`) i Mobile (`390×844`) + aktualizacja `GAME_VERSION`, `ARCHITECTURE.md` i `TASKS.md`.
