# TASKS — Post-Apo Road Trip

Ten plik jest dziennikiem zadań: o co chodziło, co zrobiono i co zostało. Obowiązujące zasady są w `docs/GAME_RULES.md`, plan w `docs/WORLD_V2_ROADMAP.md` §4.3. Przed rozpoczęciem pracy każdy wątek musi przeczytać `PROJECT_BRIEF.md`, `WORLD_GENERATION.md`, `STYLE_GUIDE.md`, `AGENTS.md` i `CODING_STANDARDS.md`.

## Zasady delegowania

- Jeden czat realizuje jedno zadanie z tego pliku.
- Nie łącz dwóch zadań w jednej zmianie, chyba że są wyraźnie oznaczone jako para.
- Nie modyfikuj plików spoza zakresu zadania.
- Najpierw sprawdź zależności i upewnij się, że poprzednie zadanie jest ukończone.
- Zmieniaj najmniejszy potrzebny fragment kodu.
- Po zakończeniu wpisz wynik do raportu i wskaż następne zadanie.
- Nie rozstrzygaj otwartych decyzji fabularnych samodzielnie.

## Aktualny milestone

Plan i to, co czeka na ocenę Arka: `docs/WORLD_V2_ROADMAP.md` §4.3. Ten plik jest dziennikiem zadań, od najstarszego do najnowszego.

## Zadania

### T0.5 — Naprawa kolizji i przeszkód na ranczu

**Status:** ukończone  
**Zależności:** brak  
**Pliki:** `index.html`

Zakres:
- Zastąpić osiowy rejestr kolizji obróconymi prostokątami (OBB), kołami i odcinkami.
- Zarejestrować wszystkie 5 budynków, silos, zbiornik na wodę, 5 wraków, ciągnik, maszynę rolniczą, segmenty płotu (z wolnym wjazdem od drogi gruntowej) oraz pnie drzew.
- Uwzględnić promień postaci (`PLAYER_R = 2`) i dodać zabezpieczenie przed utknięciem w `update(dt)`.

### T0.6 — Kolizja pni i Y-sorting drzew

**Status:** ukończone (v0.0.6)  
**Zależności:** T0.5  
**Pliki:** `index.html`, `js/trees.js`

Zakres:
- Kolizja drzewa tylko na pniu (koło r=2,5 w punkcie `(x, y)`); obszar pod koroną jest przejezdny.
- Korony nie są już malowane na terenie: cień zostaje na warstwie terenu, korona jest rysowana w pętli obiektów razem z postaciami, posortowana po Y.
- Nowy moduł `js/trees.js` (dane, cień, korona, culling).

### T0.7 — Kategoryzacja zieleni (Drzewa vs Krzaki) i geometria ~80°

**Status:** ukończone (v0.0.7)  
**Zależności:** T0.6  
**Pliki:** `js/trees.js`, `index.html`

Zakres:
- Podział zieleni w pętli generowania: krzaki (`r < 6`, rysowane raz na terenie z płaskim cieniem, zero kolizji) vs drzewa (`r >= 6`, pień w `(x, y)` z kolizją `r = 2 px`, uniesiona korona `y - trunkH`, `trunkH = 5..7 px`).
- Dwuczęściowy cień drzewa (smuga pnia + elipsa korony) oraz brązowy pień łączący ziemię z koroną.
- Y-sorting drzew (pień + korona) po podstawie `t.y` oraz czyste `COLLIDERS` tylko dla dużych drzew.

### T0.8 — Mikro-warianty rodziny (Wariant A ~8 px) i wydzielenie `js/family.js`

**Status:** ukończone (v0.0.8)  
**Zależności:** T0.7  
**Pliki:** `js/family.js`, `index.html`

Zakres:
- Wydzielenie stanu, ruchu orszaku i rysowania rodziny do osobnego modułu ES6 `js/family.js`.
- 3 autorskie mikro-warianty sylwetek (Ojciec ~8–9 px, Matka ~7–8 px, Dziecko ~5–6 px):
  - **Wariant 1 (A1):** czysty pikselowy minimalizm (wyraziste plamy barwne, zwarty obrys, duży czytelny plecak).
  - **Wariant 2 (A2):** realistyczny rzut ~80° (nacisk na czubek głowy i ramiona, subtelne stopy, dynamiczny bobbing).
  - **Wariant 3 (A3):** wzbogacony detal survivalowy (stelaż plecaka Ojca, chlebak Matki, jasna musztardowa kurtka Dziecka).
- Fizyka i orszak: `PLAYER_R = 1.5`, dystanse podążania `6 px` (Matka) i `5 px` (Dziecko), małe cienie pod stopami (4–5 px).
- Przełączanie na żywo: klawisze `1`, `2`, `3` na klawiaturze lub dyskretny przycisk `[A1] A1/A2/A3` w lewym dolnym rogu obok etykiety `v0.0.8 [Wariant X]`.

### T0.9 — Korekta perspektywy budynków (~80°), szczelne kolizje i strefa wejścia `[E]`

**Status:** ukończone (v0.1.0)  
**Zależności:** T0.8  
**Pliki:** `js/buildings.js`, `index.html`

Zakres:
- Zredukowana wysokość ściany południowej do `wallH = 5 px` (rzut ~80°, dominująca połać dachu i kalenica; proporcjonalnie skrócone silos i wieża ciśnień).
- Usunięte wycięcia wnęk drzwiowych (`DOOR_RECESS_DEPTH`): każdy budynek ma jeden szczelny kolider fundamentu OBB.
- Strefa wejścia (`entryZone` 14×8 px) na ganku przed Domem Głównym z dyskretnym, klikalnym promptem `[E] Wejdź do domu` i przejściem `fade to black` po naciśnięciu `E` lub tapnięciu.
- Wersja gry podbita do `v0.1.0`.

### T0.10 — Naprawa fizyki kolizji, sortowania głębi i ogrodzenia Rancza

**Status:** ukończone (v0.1.1)  
**Zależności:** T0.9  
**Pliki:** `js/engine.js`, `js/ranchProps.js`, `js/trees.js`, `js/family.js`, `js/buildings.js`, `index.html`

Zakres:
- Nowy moduł `js/engine.js`: iteracyjne wypychanie kolizji (`resolveCollision` dla OBB, kół i odcinków z płynnym ślizgiem po ukośnych ścianach) oraz sortowanie głębi DAG (`renderWorldEntities`) z dokładnym testem w układzie lokalnym obróconych budynków (koniec „połykania” postaci po prawej stronie skośnych ścian).
- Rozdzielenie drzew (`js/trees.js`): pień sortowany po `t.y`, korona rysowana w górnej warstwie nad postaciami z prześwitywaniem (`alpha = 0.68`), gdy rodzina przechodzi pod liśćmi.
- Pełne kolizje dla podążających członków rodziny (`js/family.js`: Matka i Dziecko również ślizgają się po przeszkodach zamiast ścinać ściany) + bufor stóp `SOUTH_FOOT_BUFFER = 2 px` w `js/buildings.js`.
- Nowy moduł `js/ranchProps.js`: przeniesienie wraków aut, traktora, maszyny rolniczej i skrzyń z płaskiego terenu do warstwy Y-sortowanej oraz przebudowa ogrodzenia Rancza z bezpiecznym marginesem od asfaltu (min. 29 px od osi drogi) i dwiema otwartymi bramami na drodze gruntowej (zachodnią i wschodnią).
- Wersja gry podbita do `v0.1.1`.

### T0.11 — Mądrzejsze podążanie rodziny (breadcrumb trail) i organiczne korony drzew

**Status:** ukończone (v0.1.2)  
**Zależności:** T0.10  
**Pliki:** `js/family.js`, `js/trees.js`

Zakres:
- `js/family.js`: ślad lidera (`lead.trail`) zapisywany co ~3 px ruchu, podążanie Matki i Dziecka po śladzie lidera wokół przeszkód, domykanie szyku po zatrzymaniu lidera oraz stabilne omijanie narożników z pamięcią strony (`avoidSign`) i awaryjnym recovery.
- `js/trees.js`: usunięcie gładkich „jajowatych” elips — 3 deterministyczne typy koron w pixel arcie 1:1 (liściaste z kępami, podsuszone post-apo z prześwitami gałęzi, iglaste), rasteryzowane bez nakładania pikseli (czyste `alpha = 0.68`), naturalniejsze cienie i krzaki.

### T1 — Wyzwalacz przy drzwiach i przejście

**Status:** ukończone (v0.1.2)  
**Zależności:** brak  
**Pliki:** `js/interiors.js`, `index.html`

Zakres:
- Znaleźć pozycję drzwi głównego domu na mapie rancza.
- Dodać strefę wyzwalacza przy drzwiach.
- Po wejściu w strefę uruchomić krótkie przyciemnienie ekranu.
- Po przyciemnieniu przełączyć tryb na `interior`.
- Dodać możliwość powrotu na zewnątrz bez utraty pozycji rodziny.

Definicja ukończenia:
- Gracz może wejść i wyjść z domu.
- Nie ma teleportacji ani skoku kamery.
- Sterowanie pozostaje takie samo.
- Przejście działa również na telefonie.

### T2 — Stan lokacji

**Status:** ukończone (v0.1.2)  
**Zależności:** T1  
**Pliki:** `js/interiors.js`, `index.html`, `INTERIORS_SPEC.md`

Zakres:
- Dodać `locationId` dla świata zewnętrznego i wnętrza domu.
- Dodać `seed` lokacji (`mulberry32` + `hashLocationSeed`).
- Zapamiętać pozycję powrotu przed wejściem (`returnPos`).
- Przywrócić pozycję po wyjściu.
- Zachować stan odwiedzonych lokacji w pamięci sesji (`visited[locationId]`).

Definicja ukończenia:
- Wejście do tego samego domu daje ten sam seed.
- Powrót na zewnątrz przywraca właściwą pozycję.
- Odświeżenie strony nie psuje podstawowego działania gry.

### T3 — Wnętrze domu z pięciu pokoi

**Status:** ukończone (v0.1.3 — Wariant C)  
**Zależności:** T2  
**Pliki:** `js/interiors.js`, `index.html`, `STYLE_GUIDE.md`

Zakres:
- Płynne przejście w Wariancie C bez czarnego ekranu: zoom zewnętrzny (`1.0 → 2.6×`) na Dom Główny, zdjęcie dachu (*roof cutaway*), przyciemnione podwórko widoczne w tle (`0.70` parter / `0.82` piętro / `0.92` strych / `1.0` piwnica) i wnętrze pod kątem `CROSS_ANGLE` (`1.72×`).
- Intuicyjne sterowanie pod skosem (obrót wektora wejścia o `-house.angle`), architektura gotowa na wielokondygnacyjność (`floors: { 0 }`, wizualny właz do piwnicy w kuchni).
- Pięć pokoi + centralny Hall (`320×184 px` lokalnie): salon, kuchnia, łazienka, sypialnia rodziców, pokój dziecka — różne faktury podłóg, widoczne ściany północne (~80°) z oknami i smugami światła, 25 mebli z lat 90. z Y-sortingiem i szczelnymi kolizjami OBB (zweryfikowane testem BFS).

Definicja ukończenia:
- Wszystkie pięć pokoi jest dostępnych.
- Rodzina nie przechodzi przez ściany.
- Wnętrze mieści się w `960×540` z widocznym przyciemnionym podwórkiem.
- Wygląd pasuje do `STYLE_GUIDE.md`.

### T3.5 — Wariant C2 wnętrza (`-3.5°` + głębia 3D ~60°)

**Status:** ukończone (v0.1.4)  
**Zależności:** T3  
**Pliki:** `js/interiors.js`, `index.html`, `STYLE_GUIDE.md`

Zakres:
- Kąt wnętrza `-3.5°` (`INTERIOR_TARGET_ANGLE`): płynne odkręcanie domu z `CROSS_ANGLE` (`-15.1°`) do `-3.5°` przy wejściu, podczas gdy przyciemnione podwórko w tle zachowuje `-15.1°`; sterowanie mapowane pod `-3.5°`.
- Mocniejsza głębia 3D (~60°, 3/4 top-down): podwyższone ściany północne (`18–20 px`) z tapetą/lamperią/płytkami, oknami z parapetami i smugami światła, detalami lat 90. (wiszące szafki, obrazek, lustro, plakat, okrągły barometr w hallu), futryną 3D do łazienki oraz pełniejszymi bryłami 25 mebli (18 przeszukiwalnych) zweryfikowanymi testem BFS.

### T4 — Proceduralny układ wnętrz

**Status:** ukończone (v0.1.5)  
**Zależności:** T3  
**Pliki:** `js/interiors.js`, `index.html`

Zakres:
- 6 deterministycznych wariantów (`variantId = seed % 6` przez `mulberry32`: `mirror`, `swapWings`, `furnitureSet`).
- Walidator przechodniości `validateInteriorReachability` z bezpiecznym fallbackiem do wariantu `0` (wszystkie 6 wariantów zweryfikowane BFS na siatce 2 px: 0 przecieków, 0 kolizji między meblami, 100% osiągalności mebli).

Definicja ukończenia:
- Ten sam dom zawsze wygląda tak samo.
- Różne domy mogą mieć inny układ.
- Każdy układ da się przejść.

### T5 — Przeszukiwanie mebli i ekwipunek

**Status:** ukończone (v0.1.5)  
**Zależności:** T3  
**Pliki:** `js/inventory.js`, `js/interiors.js`, `index.html`

Zakres:
- Nowy moduł `js/inventory.js`: proste, ogólne pule zasobów (`food` / `water` / `meds`, zero rozdrabniania na 100 przedmiotów) + deterministyczny `rollFurnitureLoot` z krótkimi polskimi opisami lat 90.
- Interakcja `[E]` / tap na `#entry-prompt` z najbliższym nieprzeszukany meblem (priorytet progu wyjścia), subtelne podświetlenie aktywnego mebla (`#d4c39a`), zmiana wyglądu po przeszukaniu i trwały zapis w `visited[locationId].searched` (zero respawnu).
- Krótki 1-linijkowy komunikat `#search-toast` (`3.2 s`) oraz dyskretny pasek zasobów `#inventory-hud` w prawym dolnym rogu.

Definicja ukończenia:
- Gracz może przeszukać mebel i coś znaleźć.
- Ten sam mebel nie daje zasobów w nieskończoność.
- Ekwipunek jest widoczny w prosty sposób.
- Interakcja działa z klawiatury i dotyku.

### T3.6 — Styl B wnętrz (Aktywny Pokój), ładniejsze meble i realizm lootu

**Status:** ukończone (v0.2.0)  
**Zależności:** T4, T5  
**Pliki:** `js/interiors.js`, `js/inventory.js`, `index.html`, `STYLE_GUIDE.md`

Zakres:
- Styl B: wysoka północna ściana 3D (`22 px`) ponad podłogą (zero zasłaniania), niskie cokoły działowe (`4 px`), odcięty fundament 3D (`6 px`) oraz płynny półmrok nieaktywnych pokoi (`getActiveRoomId` + `roomLight`).
- Ludzkie proporcje postaci (`CHAR_INTERIOR_SCALE = 1.32`), mniejszy dom na desktopie (`1.35×`, więcej natury) i adaptacyjne przybliżenie na telefonie (`1.58×` przy `< 720 px`).
- Bogatszy pixel art 1:1 mebli lat 90. (3-tonowe drewno, witryna z książkami/talerzykami, CRT, wzorzyste dywany z frędzlami, cerata w kratkę, 2 poduszki i fałdy kołdry, garnek na kuchence, lampka z abażurem).
- 5 ogólnych pul zasobów (`food`, `water`, `meds`, `fuel`, `parts`) oraz realistyczne tabele lootu dla każdego z 5 pokoi (zero jedzenia w sypialni i łazience).

### W1 — Bezszwowy generator świata (drogi, pola, lasy-klastry)

**Status:** ukończone (v0.2.0)  
**Zależności:** T0.10  
**Pliki:** `js/world.js`, `index.html`

Zakres:
- Ciągła funkcja głównej szosy klasy C2 (`getGlobalMainRoadX(worldY)`), idealnie spasowana na granicach `y = 0` i `y = 540` z chunkiem `(0,0)`, z rowem, słupami energetycznymi z przewodami i deterministycznymi drogami bocznymi.
- Parcelacja pól dopasowana kątem do szosy (`plowed`, `stubble`, `fallow`, `meadow`) z miedzami i krzakami oraz globalne klastry leśne (`1920×1080`) z drzewami `js/trees.js` i koliderami pni/słupów podpiętymi w `index.html` (`getVisibleTrees`, `getCollidersNear`).

### W1.5 — Unifikacja terenu `(0,0)` i całego świata (Bayer 4×4 pixel art, zero szwów)

**Status:** ukończone (v0.2.1)  
**Zależności:** W1  
**Pliki:** `js/world.js`, `index.html`, `docs/RESEARCH_BRIEF.md`

Zakres:
- Usunięto osobne `buildTerrain()` i `drawPowerLines()` z `index.html`: cały świat włącznie z ranczem `(0,0)` używa jednego wspólnego generatora w `js/world.js` (ranczo nakłada wyłącznie miękką elipsę podwórza, podjazd, płot i cienie obiektów przez `ranchOverlay`).
- Globalna, ciągła (klasy C2) droga gruntowa rancza (`getRanchDirtRoadY(worldX)`) płynnie wychodząca poza `x = 0` i `x = 960`.
- Filmowa, chropowata faktura Bayer 4×4 + 3-oktawowy fBm + organicznie postrzępione miedze w całym świecie — zweryfikowane na wszystkich 4 granicach chunku `(0,0)` (0 niezgodnych pikseli, średnia różnica RGB na styku W=0.09, E=0.03, N=0.23).

### G1 — Obiekty `[E] Przeszukaj` na zewnątrz i mikro-eventy ról

**Status:** ukończone (v0.2.0)  
**Zależności:** T5, T3.6  
**Pliki:** `js/inventory.js`, `index.html`

Zakres:
- Jednorazowe przeszukiwanie 9 obiektów na podwórzu rancza (Wiata, Silos, 5 wraków, Traktor, Maszyna rolnicza) pod `[E]` / tap z deterministycznym budżetem (`empty` / `quick` / `event` z ochroną antygrindową `dryStreak >= 3`).
- Kompaktowa karta mikro-eventu `#micro-event-card` z wyborem roli (Dziecko / Ojciec / Matka, klik/tap lub klawisze `1`/`2`/`3`).

### D1 — Dymki dialogowe *Robin Hood* (Wariant A) i unoszący się tekst lootu

**Status:** ukończone (v0.2.2)  
**Zależności:** T5, G1  
**Pliki:** `js/dialogue.js`, `js/floatingText.js`, `index.html`

Zakres:
- `js/dialogue.js`: ciemny, filmowy górny pasek dialogowy (`#161410`, ramka `#c4b284`, tekst `#e8dec4`) ze zwężającym się ogonkiem/szpilką wskazującym bezpośrednio mówiącą postać (`father`/`mother`/`child`) zarówno na mapie, jak i we wnętrzu.
- `js/floatingText.js`: krótkie unoszące się etykiety (`+1 Woda`, `+1 Leki`, `+2 Jedzenie`, `Pusto`) bezpośrednio nad przeszukiwanym meblem lub obiektem na zewnątrz.

### P1 — Żywa pogoda i niepewne prognozy Matki

**Status:** ukończone (v0.2.2)  
**Zależności:** W1.5, D1  
**Pliki:** `js/weather.js`, `index.html`

Zakres:
- Deterministyczny rozregulowany klimat bez pór roku (`WINDOW → FRONT_APPROACH → FRONT_ACTIVE → FRONT_DECAY`, 9 typów pogody), przesuwające się cienie chmur, deszcz/śnieg/wichura/mgła, subtelny tint światła, wiatr sterujący kurzem oraz naturalne prognozy Matki bez procentów podpięte pod `js/dialogue.js`.

### W2 — Żywa natura (ptaki i płochliwe jelenie)

**Status:** ukończone (v0.2.2)  
**Zależności:** W1.5, P1  
**Pliki:** `js/wildlife.js`, `index.html`

Zakres:
- Deterministyczne stada pikselowych ptaków (z cieniami na ziemi) reagujące na `FRONT_APPROACH` (formowanie klucza i odlot) oraz płochliwe jelenie na skraju lasu (`graze → alert → flee`).

### S1 — Autozapis stanu gry (`localStorage`) i reset zapisu

**Status:** ukończone (v0.2.3)  
**Zależności:** T2, T5, G1, P1  
**Pliki:** `js/save.js`, `index.html`

Zakres:
- Nowy moduł `js/save.js`: wersjonowany zapis `post_apo_road_trip_save_v1` (pozycja rodziny na zewnątrz i we wnętrzu, 5 pul zasobów, `visited[locationId]` z przeszukanymi meblami, `exteriorSearchState`, czas/stan pogody i flagi jednorazowych dialogów) z bezpieczną walidacją `try/catch`.
- Autozapis co `5 s`, po każdym wejściu/wyjściu z domu, przeszukaniu i mikro-evencie oraz na `beforeunload` / `visibilitychange`.
- Dyskretny przycisk `Nowa gra` (`#reset-save-btn` z dwuklikowym potwierdzeniem `Na pewno?`) w lewym dolnym rogu obok wersji gry.

### U1 — Sterowanie wieloplatformowe (`js/input.js`), układ mobile `65%/35%` i dymki `[×]`

**Status:** ukończone (v0.3.0)  
**Zależności:** D1, S1  
**Pliki:** `js/input.js`, `js/dialogue.js`, `index.html`

Zakres:
- Nowy moduł `js/input.js` wg `docs/UI_CONTROLS_SPEC.md`: wymienne WASD + *click-to-move* ze znacznikiem celu `#b89a62` (na zewnątrz i we wnętrzu), natychmiastowe anulowanie celu przez WASD/joystick, rezerwacja PPM, przełącznik `Dotyk / Pad` na telefonie zapisywany w `localStorage`.
- Responsywny układ ekranu (`100dvh`, `safe-area`): Desktop `contain`, Mobile Portrait `65%` kadr `cover` + `35%` dedykowana strefa sterowania (joystick po lewej, duży przycisk akcji po prawej), Mobile Landscape `cover` z półprzezroczystą nakładką.
- `js/dialogue.js`: dymki wiszą do ręcznego zamknięcia (`[×]` na pasku, klik/tap w dymek lub `Spacja`/`Esc`), wskaźnik kolejki `+N` oraz automatyczny zapis każdej kwestii do `chronicle` (gotowe pod zakładkę Kronika w panelu `[Tab]`).

### F1 — Pathfinding A* (click-to-move) i MEGA Ulewa z kręgiem widoczności

**Status:** ukończone (v0.4.0)  
**Zależności:** U1, P1  
**Pliki:** `js/engine.js`, `js/weather.js`, `index.html`

Zakres:
- `js/engine.js`: `snapTargetToWalkable` (kliknięcie w przeszkodę ustawia cel tuż przed nią) + lokalny 8-kierunkowy A* (`findPath`) z wygładzaniem linii wzroku i zabezpieczeniem anty-stuck (`0.45 s`) — koniec z bieganiem w miejscu w traktor i budynki.
- `js/weather.js`: lekki deszczyk (`drizzle`) zapowiadający możliwą ulewę oraz MEGA ulewa/burza (`isDownpour`) z gęstymi strugami, rozpryskami i ciemną zasłoną z delikatnym kręgiem widoczności wokół rodziny (`focusPos`).

### W1.6 — Ukośne pola, podłoże POI, poprawa luk na ranczu i sterty opału

**Status:** ukończone (v0.4.0)  
**Zależności:** W1.5  
**Pliki:** `js/world.js`, `js/ranchProps.js`

Zakres:
- Ukośne pola, miedze i bruzdy w `js/world.js` wyrównane do skosu drogi gruntowej i rancza (`v = wy + u * 0.27`), zgaszona ziemisto-oliwkowa paleta miedz oraz reużywalne helpery podłoża POI (`blendPoiGround`, `drawPoiGroundPad`).
- Usunięte mylące wąskie luki `< 8 px` przy wiacie i na podwórzu w `js/ranchProps.js` + 3 sterty drewna (`woodpile`, `searchableWood: true`).

### G2 — Opał, Siekiera Ojca, Potrzeby, Gotowanie Matki, Panel `[Tab]` z Kroniką i Prolog

**Status:** ukończone (v0.4.0)  
**Zależności:** U1, G1, S1  
**Pliki:** `js/inventory.js`, `js/familyNeeds.js`, `js/ui.js`, `js/save.js`, `index.html`

Zakres:
- 6. ogólna pula `Opał` (`wood`), zbieranie opału ze stert drewna oraz rąbanie drzew wbudowaną siekierą Ojca (`sharp → dull → broken`, naprawa za `1 Części`).
- Nowy `js/familyNeeds.js`: ukryte potrzeby `0–100`, 4-etapowa choroba, jakościowy stan bez 18 pasków HP, 4 przepisy gotowania Matki w domu (w tym *Ciepły rosół*) i odpoczynek 2 h.
- Nowy `js/ui.js`: responsywny panel `Plecak [Tab]` (desktop bok 360 px / mobile dolna szuflada) z 4 zakładkami (**Rodzina**, **Postój**, **Zasoby**, **Kronika**), prolog wprowadzający mechaniki w dymkach `[×]` oraz pełny autozapis w `js/save.js` wstecznie kompatybilny z `v0.3.0`.

### U2 — Fala 4A: Pauza/Menu, ikony SVG zasobów, LIFO dymki, gęsta mgła, udźwig i poprawki mobile

**Status:** ukończone (v0.4.1)  
**Zależności:** F1, G2  
**Pliki:** `js/dialogue.js`, `js/weather.js`, `js/familyNeeds.js`, `js/ui.js`, `index.html`, `PROJECT_BRIEF.md`

Zakres:
- Dymki bez ucinania na telefonie (`getVisibleBufferRect` → `visibleRect`) + stos LIFO (najnowsze na wierzchu) z licznikiem `4/4 → 3/4 → 2/4 → 1/4`.
- Kwadratowy przycisk `Akcja` (`rounded-sm`) oraz odwrócona etykieta przełącznika sterowania (`Dotyk` w trybie `Pad`, `Pad` w trybie `Dotyk`).
- Aktywna pauza i minimalistyczne Menu (`Menu` / `P` / `Esc`: `Wznów`, `Zapisz teraz`, `Nowa gra`) w pełni zatrzymujące zegar, pogodę, zwierzęta i potrzeby.
- Pikselowe ikony SVG + liczby na HUD i w pasku nad zakładkami `Plecaka`, zegar gry (`Dzień · Godzina`) oraz statusy grupowe (`Zmoknięci`, `Spowolnieni`, `Przeciążeni`, `Słaba widoczność`) realnie wpływające na prędkość marszu.
- Gęsta mgła zasłaniająca świat (radialny prześwit wokół rodziny), miękki udźwig, siekiera widoczna w statusie dopiero gdy stępiona/zniszczona, wybór komu dać jedzenie/wodę/leki przy >1 potrzebującej osobie, osobny pod-ekran `Gotowanie Matki →` oraz realny koszt odpoczynku (2 h / nocleg 6 h + zapis).

### U3 — Czysta góra ekranu (`☰`), waga + wyrzucanie zasobów, mleczna mgła, noc i znaczniki zmysłowe

**Status:** ukończone (v0.4.2)  
**Zależności:** U2  
**Pliki:** `js/ui.js`, `js/weather.js`, `index.html`

Zakres:
- Ultra-minimalistyczny układ ekranu: w prawym górnym rogu wyłącznie mała ikonka `☰` (`32×32 px`), pod którą przeniesiono `Pełny ekran` i przełącznik `Dotyk / Pad`; `Plecak` wyłącznie w jednym miejscu (desktop: prawy dolny róg obok zasobów; mobile: dolna strefa sterowania); zegar i statusy przeniesione na dół po lewej — cała góra ekranu wolna wyłącznie dla dymków dialogowych.
- Zakładka `Zasoby` w `js/ui.js`: ikony SVG 12×12, licznik wagi (`Obciążenie: X / Y kg`), wagi jednostkowe i przycisk `Wyrzuć -1` (`onDropResource`).
- `js/weather.js`: dwustopniowa mgła (lekka zapowiedź → mleko `0.95` z ciasnym prześwitem `0..28 px`), gęstsze odcięcie widoczności w MEGA ulewie i nocy (`21:00–05:00`) oraz znaczniki zmysłowe na krawędzi mroku (`renderDarknessSensoryCues`: *skrzypi*, *stuka*, *blacha*, *błysk*, *szelest*).

### W3 — Zegar na górze, 2× dłuższy dzień, płynna rampa mgły i otwarty świat pełen POI

**Status:** ukończone (v0.4.4 → v0.5.0)  
**Zależności:** W1.6, U3  
**Pliki:** `js/weather.js`, `js/world.js`, `index.html`

Zakres:
- Etap 1 (`v0.4.4`): zegar `#clock-hud` z powrotem na górze po lewej (z bezpiecznym odstępem pod dymek na mobile), 2× wolniejszy czas gry (`GAME_TIME_SCALE = 0.75`) oraz płynna rampa `fogDensity` (`0.08 → 0.45` zapowiedź przez 1.6 h → `1.0` mleko + ostrzeżenie Matki).
- Etap 2 (`v0.5.0`): generator proceduralnych lokacji POI poza chunkiem `(0,0)` w `js/world.js` — przydrożne domy-schronienia z podłożem `blendPoiGround` i pełnym wejściem `[E]` do 6 wariantów wnętrz (z zapisem po F5!), wraki aut, kontenery blaszane, sterty skrzyń i sterty opału (`getVisibleBuildings`, `getVisibleProps`) oraz znaczniki zmysłowe w mgle/nocy prowadzące do najbliższych POI.

### L1 — Latarka Ojca (`[F]`), pochodnia z opału i 3 progi udźwigu (`57 kg`)

**Status:** ukończone (v0.5.1)  
**Zależności:** W3, U3  
**Pliki:** `js/familyNeeds.js`, `js/weather.js`, `js/ui.js`, `js/save.js`, `index.html`, `PROJECT_BRIEF.md`

Zakres:
- Dokładne wagi 6 pul i 3 progi miękkiego udźwigu wg `docs/VISIBILITY_CARRY_SPEC.md` (`57 kg` bazowo: `Komfort` `1.00×`, `Ciężki plecak` `0.82×` / zmęczenie `1.35×`, `Przeciążeni` `0.58×` / zmęczenie `1.90×`).
- Wbudowana latarka Ojca (`[F]` oraz sekcja `Światło (Ojciec)` w zakładce `Postój`): start `65%`, zużycie `12.5%/h`, doładowanie `1 Część = +30%`, migotanie `<15%`, stożek `48°` / `190 px` w czystą noc oraz realistyczne rozproszenie (`backscatter`) i skrócenie stożka do `82 px` w mlecznej mgle.
- Pochodnia awaryjna (`1 Opał` = `1.5 h` palenia, ciepły krąg `360°`, `+0.35` ciepła/h, gaśnie po `8 s` w MEGA ulewie na zewnątrz) z pełnym zapisem stanu światła w `js/save.js`.

### F0 — Porządkowanie fundamentów (Etapy 1–4): `ARCHITECTURE.md`, `tests/smoke.mjs` i rozbicie monolitu `index.html`

**Status:** ukończone (`v0.5.1`, czysty refaktor)  
**Zależności:** L1  
**Pliki:** `ARCHITECTURE.md`, `AGENTS.md`, `tests/smoke.mjs`, `js/hud.js`, `js/interactions.js`, `js/game.js`, `index.html`, `PROJECT_BRIEF.md`

Zakres:
- Etap 1: centralny przewodnik projektu `ARCHITECTURE.md` (mapa modułów, kontrakty danych, niezmienniki, zasady oszczędnego „Biura AI”) + odświeżony `AGENTS.md`.
- Etap 2: automatyczny, deterministyczny test dymny `tests/smoke.mjs` (`node tests/smoke.mjs`, 9 testów w <2 s, w tym walidacja importów ES6 i brak `Math.random()`).
- Etap 3–4: rozbicie 1969-liniowego `index.html` na `js/hud.js`, `js/interactions.js` i `js/game.js` (`index.html` ma teraz 75 linii samego szkieletu HTML/CSS) + naprawa startu modułu ES6 (`DOMContentLoaded`) i brakujących referencji DOM, zweryfikowane w żywej przeglądarce dla Desktop (`1280×720`) i Mobile Portrait (`390×844`) z 0 błędów konsoli.

### W2.0 — Klikanie podświetlonych obiektów i dyskretny Panel Testowy (Dev)

**Status:** ukończone (`v0.5.2`)  
**Zależności:** F0  
**Pliki:** `js/interactions.js`, `js/game.js`, `js/hud.js`, `js/weather.js`, `index.html`, `PROJECT_BRIEF.md`

Zakres:
- `js/interactions.js` + `js/game.js`: kliknięcie/tap bezpośrednio w podświetlony obiekt (`hitTestActiveTrigger`: drzwi domu, wrak, kontener, sterta opału, drzewo, mebel i wyjście we wnętrzu) od razu uruchamia interakcję bez sięgania po `[E]`; subtelne pikselowe narożniki podświetlenia (`renderActiveTriggerHighlight`) wokół aktywnego obiektu na zewnątrz.
- `index.html` + `js/hud.js` + `js/weather.js` + `js/game.js`: zwijana sekcja `Tryb testowy (Dev)` wewnątrz Menu pauzy `☰` (pora dnia: Świt/Dzień/Noc, pogoda: Czysto/Mżawka/MEGA Ulewa/Rampa mgły/Mleczna mgła, zasoby `+5`/`+20 Opał` oraz szybki skok szosą Północ/Południe/Ranczo). Zweryfikowane w przeglądarce na Desktop (`1280×720`) i Mobile Portrait (`390×844`) z 0 błędów JS.

### W2.1 — Makro-geografia: prawdziwe Lasy, Woda (rzeki, stawy, mosty, brody) + poprawki Panelu Dev

**Status:** ukończone (`v0.5.3`)  
**Zależności:** W2.0  
**Pliki:** `js/worldGeo.js`, `js/world.js`, `js/game.js`, `js/weather.js`, `index.html`, `tests/smoke.mjs`, `ARCHITECTURE.md`, `PROJECT_BRIEF.md`

Zakres:
- Nowy moduł `js/worldGeo.js`: deterministyczne makro-biomy (rozległe prawdziwe lasy ze ściółką, polany, pola/łąki) oraz woda (meandrujące rzeki, stawy w obniżeniach terenu, wilgotne brzegi, mosty na szosie, płytkie brody na drogach bocznych) z płynną ochroną rancza startowego `(0,0)` bez szwów.
- `js/world.js` + `js/game.js`: renderowanie `Bayer 4×4` dla lasów, rzek, stawów, mostów z barierkami i brodów, wykluczenie drzew/POI/zwierząt z wody oraz płynna kolizja brzegowa głębokiej wody w `resolveWorldPos`.
- Panel Dev: dodane skoki w 4 kierunkach (**Północ / Południe / Zachód / Wschód**) oraz naprawiona synchronizacja `_cycle` w `setWeatherPresetForDev` / `setTimeOfDayForDev`, dzięki czemu wybrana pogoda utrzymuje się po `advanceWeather()`.
- Rozszerzony `tests/smoke.mjs` (`11 OK, 0 FAIL`) + weryfikacja wizualna w przeglądarce (rzeka, most, gęste lasy, utrzymująca się MEGA Ulewa, 0 błędów JS).

### W2.2 — Rozbudowana sieć dróg bocznych z rozwidleniami + zniszczone ogrodzenia pól z wyrwami

**Status:** ukończone (`v0.5.4`)  
**Zależności:** W2.1  
**Pliki:** `js/world.js`, `js/game.js`, `tests/smoke.mjs`, `docs/WORLD_V2_ROADMAP.md`, `TASKS.md`

Zakres:
- `js/world.js`: niemal 2× gęstsza sieć dróg bocznych (`sideRoadSpacing: 560`, długość `560–1080 px`) z drugorzędnymi rozwidleniami (duktami polnymi/leśnymi) oraz `ChunkManager.getSideRoadDistance` dla pełnej przechodniości kamienistych brodów na rzekach.
- `js/world.js`: deterministyczne zniszczone ogrodzenia drewniane wzdłuż ~45% krawędzi pól uprawnych (poza lasami, wodą, drogami i ranczem `(0,0)`) z celowymi, przechodnimi wyrwami (~38% przęseł + powalone słupki na ziemi) i koliderami `makeSegment` tylko na stojących odcinkach.
- `docs/WORLD_V2_ROADMAP.md`: dopisano nowe pomysły użytkownika (odręczna mapa/szkic podróży, głębszy mrok bez latarki, gwiazdki zmysłowe zamiast „trzasku” + „szum” dla rzeki, opisy statusów i morale w zakładce Rodzina).
- Rozszerzony `tests/smoke.mjs` (`12 OK, 0 FAIL`) + podgląd w przeglądarce Desktop (0 błędów JS).

### W2.3a — Wielka Pustka + przyczynowe POI (`js/poiPrefabs.js`) i usunięcie starego spamu z pól

**Status:** ukończone (`v0.5.5`)  
**Zależności:** W2.2  
**Pliki:** `js/poiPrefabs.js`, `js/world.js`, `js/game.js`, `tests/smoke.mjs`, `ARCHITECTURE.md`, `TASKS.md`

Zakres:
- Usunięto stary losowy generator rekwizytów z pól (`generateChunkPoiProps`) w `js/world.js`.
- Nowy moduł `js/poiPrefabs.js` (`generateChunkCausalPois`):
  - **Wielka Pustka** (`>= 70–85%` pustych chunków bez ludzkich POI),
  - **Przydrożne zdarzenia na szosie** (1 na ~3 chunki): porzucona ciężarówka z naczepą (`roadside_truck`), auto z przyczepą (`car_trailer`), utwardzona żwirowa zatoczka z kontenerem (`roadside_yard`),
  - **Samotne szopy** (`lone_shed`) na skraju lasu/dróg bocznych ze stertą szczap pod ścianą,
  - **Powalone drzewa** (`fallen_log`) dające opał **wyłącznie w lesie / na skraju lasu**.
- Nowy audyt ciągu przyczynowego w `tests/smoke.mjs` na 80 chunkach (`13 OK, 0 FAIL`: 0 kontenerów/aut w polu, 0 kłód poza lasem, 0 obiektów w wodzie) + weryfikacja wizualna w przeglądarce (0 błędów JS).

### W2.3b — Kompozycyjne Duże Farmy, rzadkie Wioski Outbackowe i poprawki logiki wody (`v0.5.6`)

**Status:** ukończone (`v0.5.6`)  
**Pliki:** `js/poiPrefabs.js`, `js/worldGeo.js`, `js/world.js`, `js/game.js`, `tests/smoke.mjs`, `docs/WORLD_V2_ROADMAP.md`

Zakres:
- **Poprawki wizualno-logiczne ze zgłoszenia po testach `v0.5.5`:**
  - Stawy/jeziorka nie generują się już na głównej szosie asfaltowej (szosa przecina wodę wyłącznie na krótkich mostach rzecznych).
  - Zalane drogi gruntowe są widoczne i przechodnie tylko na płytkim brodzie (`depth <= 0.28`), w głębszej wodzie urywają się i pojawiają ponownie na drugim brzegu.
  - Usunięto krzaki (`drawMiedzaDetails`) oraz słupy energetyczne (`poles`) ze środka rzek i stawów (przewody rozciągają się nad rzeką między brzegami).
  - Przeskalowano powalone drzewa (`fallen_log`) do realistycznych proporcji żywych drzew (`10–14 px`).
- **Kompozycyjne Duże Farmy (`full_farm`)**: unikalny dom z wejściem `[E]` + losowe moduły podwórza (stodoła/warsztat w 3 slotach, silos, szczapy przy ścianie, skrzynie lub auto na podjeździe) ze żwirowym zjazdem z szosy.
- **Bardzo rzadkie Wioski Outbackowe (`outback_village`)**: 3–5 budynków po obu stronach szosy (w tym 2–3 domy z wejściem `[E]` + warsztaty/szopy, żwirowe place i kontener/skrzynie). Usunięto stary tymczasowy fallback `generateChunkPoiHouse` z `js/world.js`.
- Rozszerzony `tests/smoke.mjs` (`14 OK, 0 FAIL`) + weryfikacja live w przeglądarce (`v0.5.6`, 0 błędów JS).

### S2 — Domknięcie pętli przetrwania i naprawy (`v0.5.7`)

**Status:** ukończone (`v0.5.7`)  
**Pliki:** `js/badDream.js`, `js/familyNeeds.js`, `js/save.js`, `js/game.js`, `js/hud.js`, `js/world.js`, `js/worldGeo.js`, `js/trees.js`, `css/`, `index.html`, `tests/smoke.mjs`

Zakres:
- **„Zły sen”:** zdrowie `0` cofa świat do ostatniego noclegu (`-4` morale śniącego, `-2` pozostałych, bezpieczne minimum potrzeb). Przed załamaniem (`< 25` zdrowia) rodzina ostrzega.
- **Nowa mapa w każdej nowej grze:** seed zmienia lasy, wodę, POI oraz przebieg szosy i rzek; mapa jest losowana tak, by schronienie było w zasięgu 5 chunków szosy w obie strony. Stare zapisy zachowują swoją mapę.
- **Płynne wczytywanie terenu:** chunki powstają w tle przed wejściem w kadr.
- **Lokalny CSS** zamiast skryptu z `cdn.tailwindcss.com`; poprawione tła menu i komunikatów (niepoprawne klasy `/88` i `/92`).
- Zostaje: zastosowanie dla Paliwa (razem z pojazdami).

### W2.4 — Wygląd obiektów po przeszukaniu, scenariusze w przeglądarce (`v0.5.8`)

**Status:** ukończone (`v0.5.8`)  
**Pliki:** `js/searchedLook.js`, `js/interiors.js`, `js/game.js`, `js/engine.js`, `js/world.js`, `js/ranchProps.js`, `tests/smoke.mjs`, `tests/playthrough.mjs`

Zakres:
- Przeszukane wraki, ciężarówki, przyczepy, kontenery, skrzynie, szopy, maszyny i silos są przygaszone, otwarte i puste. Meble mają wysunięte szuflady, otwarte drzwi, zdjęte poduchy.
- Zebrane stosy drewna i kłody zostawiają płaski ślad i nie blokują przejścia. Stan wraca po `F5`.
- `tests/playthrough.mjs`: WSAD, klik, dotyk, joystick, dom, nocleg, zapis, „Zły sen”, nowa gra.
- Zasady testowania i doboru modelu w `AGENTS.md`.
- Zostaje: ścięte drzewo nadal stoi na mapie (blokowane jest tylko ponowne ścięcie).

### W2.4b — Generator pomieszczeń i budynków (`v0.5.9`)

**Status:** ukończone (`v0.5.9`)  
**Pliki:** `js/interiorPlan.js`, `js/interiors.js`, `js/buildings.js`, `js/poiPrefabs.js`, `js/inventory.js`, `js/game.js`, `js/interactions.js`, `tests/`

Zakres:
- Każdy dom dostaje własny układ: 2–8 pokoi, korytarz albo pokoje przechodnie, spiżarnia i gabinet w części domów. Sypialnie i łazienka w miarę możliwości nie są przechodnie.
- Bryła domu na mapie: chatka, zwykły lub długi dom, 4 rodzaje dachów, przybudówka, różne wejście, ganek, okna, komin. Szerokość, głębokość, drzwi i przybudówka przechodzą na wnętrze.
- Dom na ranczu z zewnątrz bez zmian, w środku układ zależy od mapy.
- Na telefonie cały dom mieści się w kadrze (wcześniej boki były ucięte).
- Domy odwiedzone w starych zapisach zachowują dawny układ i przeszukane meble.
- Średni łup z domu jest trochę niższy niż dawniej, bo część domów jest mała. Do oceny w grze.
- Zostaje: stodoły i warsztaty mają nadal proste, stałe bryły bez wnętrz.

### W2.4c — Odmiany mebli, piętra, poddasza i piwnice (`v0.5.10`)

**Status:** ukończone (`v0.5.10`)

Zakres:
- Meble: 3 kształty lub zestawy detali, 5 wykończeń drewna i emalii, różne szerokości. Rysunek przeniesiony do `js/furniture.js`.
- Chodnik w korytarzu: krótszy, przetarty, 3 wzory, w części korytarzy.
- Piętro (sypialnie na górze), poddasze i piwnica w części domów; z zewnątrz widać drugi rząd okien, lukarnę albo właz. Dom na ranczu ma poddasze i piwnicę.
- Część wejść jest zablokowana i na razie nie da się ich otworzyć (W2.4d).
- Zostaje: poza osią schodów układ piętra nie powtarza ścian parteru; piwnica nie reaguje jeszcze na latarkę.

### Naprawa chodzenia po kliknięciu (`v0.5.11`)

**Status:** ukończone (`v0.5.11`)

- Szukanie drogi sprawdza też odcinki między kratkami, więc trasa nie prowadzi przez cienki płot, tylko przez bramę.
- Wąskie przejścia mają drugą próbę na gęstszej siatce; gdy celu nie da się osiągnąć, rodzina podchodzi najbliżej, jak się da.
- Po zablokowaniu rodzina szuka nowej drogi zamiast napierać.
- Testy: smoke `2b` i scenariusz `paths` w `tests/playthrough.mjs`.

### Splądrowane domy, właz i stukanie w przejścia (`v0.5.12`)

**Status:** ukończone (`v0.5.12`)

- Traktor, maszyny i silos nie dostają już czarnych otworów po przeszukaniu; ciemne wnęki mebli są brązowe.
- Domy zastajemy splądrowane: około 70% schowków stoi otwartych i pustych, przeszukać można tylko resztę.
- Do piwnicy prowadzi właz z klapą i murowanymi stopniami, na piętro schody, na poddasze drabina.
- Jedno stuknięcie w schody, właz albo szafkę: rodzina podchodzi i od razu wchodzi lub przeszukuje.
- Przejścia trafiają w miarę możliwości do różnych pokoi.

### W2.4d — Trudne wejścia, ryzyko Dziecka i zapis przy odpoczynku (`v0.5.13`)

**Status:** ukończone  
**Pliki:** `js/verticalAccess.js`, `js/interactions.js`, `js/interiors.js`, `js/world.js`, `js/poiPrefabs.js`, `js/save.js`, `js/hud.js`, `js/game.js`

- Zablokowane schody, klapy i włazy otwiera się łomem: koszt to czas i zmęczenie, porażkę można powtórzyć, otwarcie jest trwałe. Za blokadą nikt wcześniej nie był, więc łup jest pełny.
- Szczelina na poddaszu lub w piwnicy: wejdzie tylko Dziecko. Zadrapania leczą Leki. Śmierć możliwa jest wyłącznie po przestrodze Matki i drugim potwierdzeniu, kończy się „Złym snem”.
- Zapis tylko przy odpoczynku pod dachem. „Zły sen” zostawia miejsca znane przed odpoczynkiem, reszta świata dostaje nowe domy, wraki i łup.
- Bilans (symulacja marszu szosą, 12 światów, przeszukane wszystko po drodze, na 16 godzin aktywności): Jedzenie 16,3 → 7,2, Woda 11,9 → 7,0. Potrzeba na dobę: 3,3 Jedzenia i 5 Wody z gotowaniem albo 4,7 i 4 bez. W najgorszym świecie było 3,8 Jedzenia i 4,3 Wody.

### W2.4e — Czytelne przejścia między kondygnacjami (`v0.5.14`)

**Status:** ukończone  
**Pliki:** `js/furniture.js`, `js/interiorPlan.js`, `js/interiors.js`

- Drabina na strych wychodzi ponad ścianę do odchylonej klapy (wcześniej ciemny otwór na ścianie wyglądał jak okno).
- Zejście do piwnicy ma prawie dwa razy większą szerokość i dwuskrzydłową klapę rozłożoną na boki, więc nic nie zasłania go od góry.
- Schody na piętro jaśnieją ku górze i mają widoczne podstopnice, schody w dół ciemnieją w głąb.

### S3 — Postój w drodze i szopy jako schronienie (`v0.5.15`)

**Status:** ukończone  
**Pliki:** `js/familyNeeds.js`, `js/hud.js`, `js/ui.js`, `js/poiPrefabs.js`, `js/buildings.js`, `js/interiorPlan.js`, `js/interiors.js`

- Postój w drodze (Plecak → Postój): 1 godzina i 1 Woda, mniejsze zmęczenie, chłód działa jak w marszu. Bez zapisu, niedostępny w ulewie.
- Samotne szopy, warsztaty i stodoły (także na ranczu) są schronieniem. Wnętrza z `v0.5.15` zastąpiło menu, patrz S3b.
- Bilans po zmianie (ta sama symulacja co w W2.4d): Jedzenie 5,7, Woda 6,1 na dobę, w najgorszym świecie 3,1 i 3,4.
- Później: losowe zdarzenia podczas postoju.

### S3b — Szopy z menu, pogoda widoczna z domu (`v0.5.16`)

**Status:** ukończone  
**Pliki:** `js/interactions.js`, `js/game.js`, `js/hud.js`, `js/interiors.js`, `js/weather.js`, `index.html`

- Szopa (`shelterOnly`) nie ma wnętrza: zbliżenie na budynek i menu. Menu nie zatrzymuje czasu, więc można przeczekać pogodę; plecak i menu gry działają.
- `renderWeatherOutside` rysuje opady, mgłę, noc i błyskawice na przyciemnionym otoczeniu domu, przed wnętrzem. W piwnicy nic nie widać.

### UI1 — Joystick, przycisk akcji i numer wersji na telefonie (`v0.5.17`)

**Status:** ukończone  
**Pliki:** `js/input.js`, `js/game.js`, `js/hud.js`, `index.html`

- Joystick ustawia się pod palcem w całym obszarze `#joystick-wrap` (pion: lewa część panelu, poziom: lewy dolny róg ekranu) i po puszczeniu wraca. W spoczynku stoi wyżej.
- Przycisk akcji ma stałe 112×60 px.
- Numer wersji rysuje się w rogu widocznej części kadru, także na telefonie.

### S4 — Woda z rzek i stawów (`v0.5.18`)

**Status:** ukończone  
**Pliki:** `js/familyNeeds.js`, `js/interactions.js`, `js/game.js`, `js/hud.js`

- Przy brzegu działa akcja „Nabierz wody” z dwiema opcjami. Przegotowanie: 20 minut, 1 Opał, +3 Woda, nie w ulewie. Od razu: 5 minut, cała rodzina gasi pragnienie, +3 Woda, każdy może zachorować (Ojciec 10%, Matka 12%, Dziecko 15%).
- Przy szosie woda jest mniej więcej na co drugim ekranie, najdłuższa przerwa to około 3 ekrany. Dlatego gwarantowane minimum będzie dotyczyć tylko jedzenia.

### UI2 — Panel „Rodzina” zamiast Plecaka (`v0.5.19`)

**Status:** ukończone  
**Pliki:** `js/ui.js`, `js/hud.js`, `js/familyNeeds.js`, `index.html`

- Panel otwiera dotknięcie paska zapasów z domkiem albo [Tab]. Obok akcji nie ma już drugiego przycisku. Kolor ścian domku podpowiada stan rodziny.
- Dwie zakładki. Rodzina: ogólny stan z przyczyną (`getFamilyStatus`), trzy osoby, postój, gotowanie Matki, siekiera, latarka, pochodnia. Zasoby: sześć kafelków, opis po dotknięciu, zwinięta Kronika.
- Jeden wiersz na rzecz i najwyżej jeden przycisk. Szczegóły po dotknięciu wiersza. „Pij”, „Jedz” albo „Leki” pojawia się przy osobie, której to pomoże.
- W panelu strzałki w górę i w dół chodzą po przyciskach, w lewo i w prawo zmieniają zakładkę.

### S5 — Powrót do przerwanego marszu (`v0.5.20`)

**Status:** ukończone  
**Pliki:** `js/save.js`, `js/game.js`

- Gdy karta znika z ekranu (`pagehide`, `visibilitychange`), gra zapamiętuje przerwany marsz (`saveSuspended`) i wraca do niego po ponownym otwarciu.
- To nie jest zapis: „Zły sen” dalej cofa do odpoczynku, odpoczynek i „Nowa gra” kasują przerwany marsz, a zamknięcie karty podczas snu nie cofa śmierci.

### S6 — Gwarantowane minimum jedzenia (`v0.5.21`)

**Status:** ukończone  
**Pliki:** `js/interiors.js`

- Po dwóch kolejnych domach bez jedzenia (dostępnego bez łomu) w trzecim zawsze jest 1 pominięta porcja na parterze. Dom pamięta to na stałe, łup się nie odnawia.
- Bilans (12 światów, marsz szosą, wszystko przeszukane): Jedzenie średnio 5,4 → 6,0 na dobę, najgorszy świat 2,8 → 3,8 przy potrzebie 3,3 z gotowaniem. Bez gotowania potrzeba 4,7, więc w najgorszym świecie trzeba gotować.

### S7 — Gotowanie zabiera czas i daje odpoczynek (`v0.5.22`)

**Status:** ukończone  
**Pliki:** `js/inventory.js`, `js/familyNeeds.js`, `js/hud.js`, `js/ui.js`

- Czas: rosół 2,5 h, zacierka 1,5 h, kasza 1 h, wywar 0,5 h. W tym czasie idzie pogoda, a rodzina odpoczywa przy ogniu jak podczas odpoczynku pod dachem. Na końcu je i gra się zapisuje.
- Bonusy z `RESOURCE_ECONOMY_SPEC.md` działały już wcześniej: rosół 8 h lepszego snu (+25%) i zdrowienia (+10%), kasza 8 h lepszego snu (+15%), wywar skraca rekonwalescencję o 2 h, zacierka syci najmocniej. Teraz widać je po dotknięciu dania. Bonus przysługuje raz na nocleg.
- Potrzeba na dobę z rosołem: 3,4 Jedzenia i 5,3 Wody.

### W2.5 — Głębszy mrok, ciemne domy i żółte agregaty (`v0.5.23`)

**Status:** ukończone, do oceny w grze przez Arka  
**Pliki:** `js/generator.js` (nowy), `js/weather.js`, `js/game.js`, `js/interiors.js`, `js/interactions.js`, `js/hud.js`, `js/ui.js`, `js/inventory.js`, `js/poiPrefabs.js`, `js/save.js`

- Noc i MEGA ulewa: ciaśniejszy i ciemniejszy krąg wokół rodziny. We wnętrzu mrok zasłania sam dom, pogodę wokół dalej widać. Piwnica jest ciemna zawsze, poddasze prawie, piętra nocą. Latarka i pochodnia działają też pod dachem. Na telefonie w ciemności pojawia się przycisk „Latarka”.
- Poprawka Arka (`v0.5.24`): w nocy nic nie świeci samo z siebie. Bez światła widać tylko zarys rodziny, latarka daje stożek i lekką poświatę, a jasny krąg daje pochodnia, którą rozpala Matka. W dzienną ulewę i mgłę krąg widoczności zostaje.
- Zamiast podpisów „skrzypi”, „blacha” itd. są gwiazdki, za dnia na nieprzeszukanych rzeczach. Podpis „szum” ma tylko woda.
- Paliwo: 3,9 → 1,2 na dobę przy przeszukaniu wszystkiego (12 światów), start 2 → 1. Jedzenie i Woda bez zmian (6,0 i 5,6).
- Agregat stoi przy około 40% domów z wnętrzem i na ranczu, mniej więcej połowa jest zepsuta (1 Część, 30 min). 1 Paliwo daje 8 h prądu, najwyżej 24 h na zapas. Prąd: światło w całym domu i piwnicy, ładowanie latarki 25% na godzinę, gotowanie i nocleg bez Opału, dom świeci z daleka.
- Pomysł na później (nie wdrożony): hałas i światło agregatu mogą przyciągać obcych (`v0.6.0`).

### Światło tylko ze źródeł (`v0.5.24`)

- Poprawka Arka do ciemnych nocy: bez światła w nocy, w ciemnym domu i w piwnicy widać tylko zarys rodziny. Latarka daje stożek i lekką poświatę, a jasny krąg dopiero pochodnia, którą rozpala Matka. Dzienna ulewa i mgła bez zmian.

### S8 — Błysk w oddali (`v0.5.25`)

**Status:** ukończone, do oceny w grze przez Arka  
**Pliki:** `js/lure.js` (nowy), `js/world.js`, `js/game.js`

- W nocy, mgle i ulewie drzwi nieprzeszukanych szop i stodół oraz blacha kontenerów błyskają co 7 s, widoczne do 620 px. Poza kadrem błysk widać na krawędzi obrazu. Po przeszukaniu przestają.
- Decyzja Arka: bez porzuconych obozowisk i ognisk, bo sugerują ludzi. Łup bez zmian.
- Podpis „szelest” wrócił, ale tylko przy sarnie, która się rusza.

### S9 — Zdarzenia na postoju w drodze (`v0.5.26`)

**Status:** ukończone, do oceny w grze przez Arka  
**Pliki:** `js/roadEvents.js` (nowy), `js/interactions.js`, `js/hud.js`, `js/game.js`, `js/save.js`

- Po postoju w drodze w 45% przypadków pojawia się karta z wyborem, a potem karta ze skutkiem. Zdarzenie wraca dopiero, gdy były już wszystkie możliwe.
- Pięć zdarzeń zaakceptowanych przez Arka: szelest przy plecaku (lis, jeż albo wiatr), jagody, pęknięty pasek, zapach deszczu (tylko gdy deszcz naprawdę idzie), „Dokąd idziemy?”. Bez ludzi, walki i śmierci.
- Pomysł na później: ten sam lis wraca i powoli się oswaja.

### W2.6a — Podtopienia, pierwsza odmiana świata (`v0.5.27`)

**Status:** ukończone, do oceny w grze przez Arka  
**Pliki:** `js/worldCondition.js` (nowy), `js/worldGeo.js`, `js/world.js`, `js/game.js`, `js/hud.js`, `js/interactions.js`, `js/interiors.js`, `js/save.js`

- Po ulewie albo burzy zakończonej wylewem, przeczekanej pod dachem, rzeki wychodzą z brzegów, a jeziora zalewają też szosę. Geografia i numer świata się nie zmieniają, woda jest osobną warstwą na gotowym terenie. Najwyższy poziom zalewa dodatkowo około 22% świata.
- Trwa 36–60 h, w ostatnich 9 h woda opada co 3 h. Poziom zmienia się tylko przy odpoczynku, gotowaniu i postoju, więc nic nie zacina marszu. Pierwsza doba gry i 24 h po opadnięciu są zawsze suche. Ranczo nigdy nie jest zalane.
- Do kostek 85% tempa, do kolan 55%, w wodzie o 15% szybciej ucieka ciepło. Rozlana woda nigdy nie blokuje przejścia, więc nie da się utknąć. Można z niej nabrać wody.
- Zalany dom i szopę można przeszukać, ale nie da się w nich spać ani gotować. Piwnica czeka, aż woda opadnie.
- Panel Testowy: „Odmiana świata”. Sprawdza to scenariusz `flood`.
- Zostaje: skrytka po opadnięciu wody, głębokie rozlewiska do obejścia, ślady osadu, potem śnieg i spalona ziemia.

### S10 — Drogi szybsze niż na przełaj (`v0.5.28`)

**Status:** ukończone, do oceny w grze przez Arka  
**Pliki:** `js/world.js` (`TERRAIN_SPEED`, `getTerrainSpeed`), `js/game.js`

- Tempo względem podwórka: szosa 115%, droga gruntowa i boczna 108%, pole i łąka 88%, las 76%. Szosą idzie się o około 30% szybciej niż przez pole i o około 50% szybciej niż przez las.
- W rozlanej wodzie liczy się tylko głębokość, nie droga pod spodem.
- Po kliknięciu rodzina nadal idzie najkrótszą trasą, nie najszybszą.

### W2.6b — Śnieg, druga odmiana świata (`v0.5.29`)

**Status:** ukończone, do oceny w grze przez Arka  
**Pliki:** `js/worldCondition.js`, `js/world.js`, `js/worldGeo.js`, `js/game.js`, `js/familyNeeds.js`, `js/ui.js`, `js/trees.js`, `js/buildings.js`

- Po śnieżycy (siła od 0,45) przeczekanej pod dachem leży 48–72 h, w ostatnich 9 h topnieje płatami. Śnieżyca tej siły trafia się średnio raz na 8 dni gry. Jedna odmiana naraz.
- Rzeki i jeziora zamarzają i stają się przejściem. Lód puszcza tylko podczas postoju albo odpoczynku, a rodzina schodzi wtedy na brzeg i nikt się nie topi.
- Tempo: droga 90%, pole i las 80%, zaspa 65% zwykłego. Ciepło na dworze ucieka o 40% szybciej, pod dachem bez zmian.
- Woda: „Topienie śniegu” w panelu Rodzina (15 min, 1 Opał, +2 Woda, w domu z prądem bez Opału) albo przerębel (10 min dłużej, Ojciec się męczy).
- Koszty za zgodą Arka (`v0.5.31`): nocleg za 2 Opału (z jednym da się spać i zapisać, ale rodzina budzi się z Ciepłem 45; z prądem bez Opału), głód na dworze o 20% szybszy.
- Ślady rodziny na śniegu przez 10 s. Panel Testowy: „Odmiana świata”, „Śnieg”. Scenariusz `snow`.
- Zostaje: tropy zwierząt prowadzące do skrytki, skrytka po opadnięciu wody, spalona ziemia.

### T1 — Łagodne wzniesienia (`v0.5.30`)

**Status:** ukończone, do oceny w grze przez Arka  
**Pliki:** `js/worldGeo.js`, `js/world.js`, `js/game.js`, `index.html`

- Najwyżej jedno wzniesienie na 2×2 chunki, szerokie na 420–840 px. Położenie wynika z `seed`, więc niczego nie zapisujemy. Omijają ranczo, wodę i tereny zalewowe.
- Stok zwalnia do 80% tempa pola albo lasu, płaski szczyt nie zwalnia. Drogi prowadzą przez wzniesienie bez kary. Nic nie blokuje przejścia.
- Wygląd: jaśniejszy szczyt, stok jasny od północnego wschodu i ciemny po stronie cieni budynków, przerywany kontur („da się przejść”). Na śniegu chłodniejsza paleta.
- Panel Testowy: „Skok na wzniesienie”. Scenariusz `hills`.
- Zostaje: skarpy (T2), wyrwy w drogach (T3), wąwozy i przepaście (T4).

### Koszty śniegu (`v0.5.31`)

- Za zgodą Arka: na śniegu nocleg pali 2 Opału (od `v0.5.40` 4), z jedną sztuką rodzina budzi się zmarznięta, a z prądem Opał nie jest potrzebny.
- Głód na dworze rośnie na śniegu o 20% szybciej, pod dachem bez zmian.

### T2 — Skarpy (`v0.5.32`)

**Status:** ukończone, do oceny w grze przez Arka  
**Pliki:** `js/worldGeo.js`, `js/world.js`, `js/game.js`, `index.html`

- Około połowa wzniesień ma urwany bok po stronie cienia (jeden na mniej więcej 24 chunki, do 560 px). Reszta stoku zostaje łagodnym obejściem, więc skarpa nigdy nie zamyka terenu.
- Szosa i drogi boczne przechodzą szerokim wykopem, przy domach i wrakach skarpa się urywa. Płoty i drzewa jej nie dotykają.
- Krawędź tylko zatrzymuje, nikt nie spada. Ciągła jasna krawędź i ciemna ściana znaczą „nie przejdziesz”, przerywany kontur „przejdziesz wolniej”.
- Stuknięcie za skarpę: gdy zwykłe szukanie drogi nie wystarcza, gra przeszukuje rzadszą siatkę na 600 px wokół trasy. Matka mówi „Skarpa. Obejdziemy ją.”. Działa też dla rzek z mostem lub brodem w zasięgu.
- Smoke sprawdza obejście każdej z 18 skarp w dwóch światach; najdłuższe ma 533 px. Panel Testowy: „Skarpa”. Scenariusz `scarps`.
- Zostaje: wyrwy w drogach (T3), wąwozy i przepaście, widok z góry, osłona od wiatru (T4).

### L1b — Prawdziwe lasy (`v0.5.33`)

**Status:** ukończone, do oceny w grze przez Arka  
**Pliki:** `js/worldGeo.js`, `js/world.js`, `js/trees.js`, `js/engine.js`, `js/game.js`

- Było: las na 60% mapy jako jeden ciągły, rzadki sad (korony kryły najwyżej ok. 20% ziemi). Jest: około 25% mapy w osobnych kompleksach do 17 ekranów, do tego zagajniki, pasy śródpolne i samotne drzewa. Przy szosie las jest na ok. 14% długości.
- Pięć typów: sosnowy, liściasty, młodnik, suchy, podmokły. Brzeg z krzewami, podszyt, zwarty i ciemny rdzeń (korony kryją ok. 80% ziemi), polany.
- Zwierzęce ścieżki przecinają każdy duży kompleks; na ścieżce nie ma pni ani koron. Tempo w lesie bez zmian (76%).
- Korony całego chunka to jeden gotowy obrazek zamiast setek drzew rysowanych co klatkę. Nad rodziną prześwit w elipsie.
- Odstępstwa od raportu `FORESTS_SPEC.md`: światło z północnego wschodu (jak w całej grze), krycie koron nad rodziną ok. 35% zamiast 55–65%, bo przy większym rodzina ginęła. Scenariusz `forest`.
- Zostaje: osłona od wiatru i deszczu, inne tempo na ścieżce, w młodniku i w podmokłym, wiatrołomy.

### L2 — Zagrożenia w lesie (`v0.5.34`)

**Status:** ukończone, do oceny w grze przez Arka  
**Pliki:** `js/forestHazards.js` (nowy), `js/injuries.js` (nowy), `js/familyNeeds.js`, `js/game.js`, `js/interactions.js`, `js/save.js`, `js/ui.js`, `index.html`

- Sześć zagrożeń z ostrzeżeniem Matki i czasem na reakcję. Zasady i liczby: `docs/GAME_RULES.md` §2.
- Uraz to znacznik przy osobie w panelu „Rodzina”, bez nowego paska. Leczy go odpoczynek, konar także Leki.
- Różnice wobec raportu: „minuta marszu” to minuta gry; zakażenie losuje się przy zranieniu, żeby sen nie omijał ryzyka; bez „drzewa z nacięciem” (ślad ludzi) i bez baterii (latarka po prostu się rozładowuje); start zostaje z 1 Leki; ranny Ojciec nadal może rąbać i naprawiać.
- Panel Testowy: „Uraz (kolejny)”. Scenariusz `hazards`.
- Zostaje: nagrody lasu z §6 raportu (osłona od wiatru, opał z wiatrołomów, jagody).

### Poprawki ze zrzutu Arka (`v0.5.35`)

**Status:** ukończone  
**Pliki:** `js/interactions.js`, `js/interiors.js`, `js/game.js`, `js/hud.js`

- Schody, drabina i zejście do piwnicy działają też samym marszem (`walkIntoLink`). Po zmianie kondygnacji trzeba puścić kierunek, żeby nie wrócić od razu.
- Przycisk akcji reaguje na dotknięcie drugim palcem, gdy pierwszy trzyma joystick, i mówi „Przeszukaj” zamiast „Opał”, „Szczelina”, „Agregat”.
- Napisy o znaleziskach rysują się nad ciemnością, także na zewnątrz. Scenariusz `stairs`.
- W zalanym domu można spać na suchym piętrze lub poddaszu.

### Losowane scenariusze testowe (`v0.5.36`)

**Status:** ukończone  
**Pliki:** `js/testScenario.js` (nowy), `js/game.js`, `js/hud.js`, `index.html`

- Panel Testowy: „Losuj” i „Powtórz”. Numer wyznacza mapę, miejsce (szosa, las, brzeg, dom, skarpa), porę, pogodę, odmianę świata, zapasy, stan rodziny i czasem uraz. Widać go obok numeru wersji.
- Scenariusz zaczyna grę od nowa, więc pierwsze losowanie wymaga drugiego stuknięcia. Numer odtwarza start tylko w tej samej wersji gry. Scenariusz Playwright: `scenario`.

### Minimalistyczny interfejs w trzech wyglądach (`v0.5.37`)

**Status:** do wyboru przez Arka  
**Pliki:** `js/looks.js` i `css/looks.css` (nowe), `js/ui.js`, `js/hud.js`, `js/game.js`, `js/dialogue.js`, `index.html`

- Menu: „Wygląd 1 z 3”. Szept (słowa wprost na krajobrazie), Przy rodzinie (dotknięcie postaci pokazuje podpisy i czynności wokół nich), Mały plecak (mała karta z czterema zakładkami). Wybór pamięta przeglądarka, a style działają przez `body[data-ui]`.
- Kwestie rodziny są tekstem przeglądarki zamiast rysunku na canvasie, więc są ostre na telefonie. Dotknięcie zamyka kwestię.
- Dolny panel w pionie przechodzi w ciemność bez krawędzi. Zasady gry się nie zmieniły.
- Po wyborze usunąć pozostałe wyglądy i stare kolory z `PANEL_CSS`. Scenariusz Playwright: `phone`.

### Pion na cały ekran i ekran startowy (`v0.5.38`)

**Status:** ukończone  
**Pliki:** `js/startScreen.js` (nowy), `js/game.js`, `js/input.js`, `js/world.js`, `js/interactions.js`, `js/interiors.js`, `js/hud.js`, `css/looks.css`, `index.html`

- W pionie bufor ma rozmiar ekranu (np. 424×920), więc świat wypełnia całość bez przybliżania. Joystick i przycisk leżą na krajobrazie.
- Ekran startowy: „idziemy dalej” z datą, „nowa droga” z potwierdzeniem, w pionie zachęta „Najlepiej gra się w poziomie”, której dotknięcie włącza pełny ekran w poziomie. Niczego nie blokuje. Scenariusz testowy go pomija.
- Pełny ekran z menu zachowuje kierunek, w którym gracz trzyma telefon. Nazwa domu nie ma już ramki.
- Scenariusz Playwright: `phone`.

### Zbliżenie z ekranu startowego (`v0.5.39`)

**Status:** ukończone  
**Pliki:** `js/startScreen.js`, `js/game.js`, `css/looks.css`

- Pod ekranem startowym bufor jest o 25% szerszy (`START_VIEW_SCALE`) i nie ma kręgu widoczności. Po wyborze kamera zbliża się przez 1,6 s, a rodzina zapisana pod dachem dostaje potem zwykłe wejście do domu.
- „Nowa droga” pokazuje to samo zbliżenie. Gra i klawisze stoją do końca ruchu; system z ograniczonym ruchem przechodzi od razu do gry.
- Scenariusz Playwright: `phone`.

### Nocleg za Opał i wspólne posiłki (`v0.5.40`)

**Status:** ukończone  
**Pliki:** `js/meals.js` (nowy), `js/familyNeeds.js`, `js/ui.js`, `js/hud.js`, `js/interactions.js`, `js/inventory.js`, `js/save.js`, `docs/MEALS_SPEC.md`

- Nocleg i krótki odpoczynek zabierały zapasy, które nikogo nie karmiły ani nie poiły. Teraz nocleg bierze tylko Opał, a Woda z odpoczynku gasi pragnienie.
- Zimna noc jest zawsze możliwa, więc brak Opału nie blokuje snu i zapisu.
- Posiłek pojawia się w Postoju tylko w swojej porze. Premia ma jeden wiersz „Cała rodzina”, bez liczników przy osobach.
- Scenariusze Playwright: `home`, `snow`, `stop`, `power`.

### Ciepły obiad (`v0.5.41`)

**Status:** ukończone  
**Pliki:** `js/meals.js`, `js/familyNeeds.js`, `js/ui.js`

- „Popas” nazywa się teraz „Obiad”. Kosztuje też 1 Opał, grzeje i działa w drodze. Z prądem nie potrzebuje Opału.

### Przyciski pomocy dopiero ze statusem (`v0.5.42`)

**Status:** ukończone  
**Pliki:** `js/familyNeeds.js`, `js/ui.js`

- „Pij” i „Jedz” pokazują się poniżej 50, razem ze statusem (wcześniej poniżej 75), „Leki” przy widocznej chorobie, urazie albo osłabieniu. Dotknięcie osoby nadal pokazuje wszystkie trzy.

### Jeden wygląd i panel boczny rodziny (`v0.5.43`)

**Status:** ukończone  
**Pliki:** `js/ui.js`, `js/dialogueView.js` (dawniej `looks.js`), `css/ui.css` (dawniej `looks.css`), `js/familyNeeds.js`, `js/hud.js`, `js/game.js`, `js/interactions.js`, `index.html`

- Zostaje wygląd „Przy rodzinie”, dwa pozostałe i stary podręczny ekwipunek usunięte.
- Panel boczny pokazuje od razu ogólny stan rodziny (średnia słowami i główna przyczyna). Moduły otwierają się w nim, × albo Escape wraca do stanu, a ze stanu zamyka panel. W pionie panel jest pod rodziną.
- Gdy panel zasłoniłby rodzinę, kadr przesuwa się w lewo (`--panel-shift`). Scenariusz `phone` sprawdza, czy napisy i przyciski na siebie nie nachodzą.
- Bez przycisków przy osobach, opcje rozwijają się po dotknięciu. „Światło” w menu nazywa się „Sprzęt”.
- Naprawione: dotknięcie przycisku akcji potrafiło od razu wybrać pierwszą opcję karty, która otworzyła się pod palcem. Sprawdza to scenariusz `power`.

### Podwójne dotknięcia (`v0.5.44`)

**Status:** ukończone  
**Pliki:** `js/game.js`, `js/interactions.js`

- Panel rodziny otwiera się po dwóch szybkich dotknięciach rodziny (albo `[Tab]`), obiekt przeszukuje się dwoma dotknięciami kwadratu albo przyciskiem. Kwadrat ma pierwszeństwo przed rodziną.
- Jedno dotknięcie obiektu tylko do niego prowadzi. Schody, drabiny i wyjście z domu nadal działają od jednego.
- Czynności uruchamia `click`, a nie uniesienie palca, żeby to samo dotknięcie nie wybrało opcji karty. Scenariusze `floors` i `phone`.

### Przycisk „rodzina” (`v0.5.45`)

**Status:** ukończone  
**Pliki:** `index.html`, `css/ui.css`, `js/hud.js`

- Drugie wejście do panelu rodziny na telefonie: małe słowo pod ikoną menu. Scenariusz `phone`.

### Posiłek, który syci, i dziennik gry (`v0.5.46`)

**Status:** ukończone  
**Pliki:** `js/meals.js`, `js/familyNeeds.js`, `js/gameLog.js` (nowy), `js/hud.js`, `js/ui.js`, `js/game.js`, `js/dialogue.js`, `index.html`

- Śniadanie dawało stałe +10 jedzenia i +20 wody, więc głodna osoba zostawała głodna. Teraz posiłek dokłada porcje z zapasów, aż nikt nie jest głodny ani spragniony. Koszt widać przed zjedzeniem.
- Menu, „Kopiuj dziennik”: ostatnie 8 h gry, stan przed każdą czynnością i po niej, zmiany statusów, błędy, wersja i numer świata. Zostaje w przeglądarce, znika przy nowej grze. Scenariusz `home`.

### Posiłki zawsze na liście postoju (`v0.5.47`)

**Status:** ukończone  
**Pliki:** `js/meals.js`, `js/ui.js`

- Niedostępny posiłek pokazuje „już jedliście” albo godziny. Scenariusz `home`.

### Scena upływu czasu (`v0.5.48`)

**Status:** ukończone  
**Pliki:** `js/restScene.js` (nowy), `js/game.js`, `js/hud.js`, `js/familyNeeds.js`, `js/weather.js`, `index.html`, `css/ui.css`

- Po udanym postoju, posiłku, gotowaniu albo śnie gra staje na 6–8 s: kamera zbliża się do rodziny, pora dnia zmienia się na oczach gracza, pod spodem pasek czasu i trzy zdania. Ognisko tylko wtedy, gdy czynność daje ciepło. Szopa nie ma wnętrza, więc widać ją z zewnątrz.
- Rodzina siada na poboczu, nie na szosie, a w domu przy stole, kuchni i łóżku z tego piętra; gdy ich brak, na podłodze.
- Dotknięcie albo klawisz pomija resztę. Przy systemowym ograniczeniu ruchu sceny nie ma; tak działają też pozostałe scenariusze testów. Scenariusz `scene`.

### Wędrujące światło z okien (`v0.5.49`)

**Status:** ukończone  
**Pliki:** `js/skyLight.js` (nowy), `js/interiors.js`, `js/game.js`, `js/weather.js`

- Plama światła z szybami kładzie się rano w lewo, w południe krótko i prosto, wieczorem w prawo. Kolor idzie od ciepłego do jasnego. Deszcz i mgła ją gaszą, a nocą przy czystym niebie zostaje blada plama księżyca.

### Pytania Dziecka (`v0.5.50`)

**Status:** ukończone  
**Pliki:** `js/childTalk.js` (nowy), `js/restScene.js`, `js/dialogueView.js`, `js/game.js`, `js/save.js`, `css/ui.css`

- Krótkie rozmowy nad postaciami, kreska prowadzi do mówiącej osoby, kwestie same znikają i nie łapią dotyku. Najpierw pytania o to, co widać (śnieg, las, rzeka, sarna, głód), potem zwykłe. W scenie rozmowa zastępuje środkowe zdanie i scenę wydłuża.
- Dziesięć odsłon tajemnicy w stałej kolejności, zapisywanych z grą. Przyjęty wariant A raportu: „sprawdzam” to słowo Matki, nikt nie wie, czy Ziemia jest świadoma.
- Różnice od raportu: bez premii do morale (zmiana zasad, czeka na Arka), bez kota, auta, mapy i teczki, teksty bez rodzaju gramatycznego Dziecka. Testy: smoke i scenariusz `scene`.

### Łuk, łom i nóż (`v0.5.51`)

**Status:** ukończone  
**Pliki:** `js/hunting.js` (nowy), `js/verticalAccess.js`, `js/interactions.js`, `js/inventory.js`, `js/wildlife.js`, `js/game.js`, `js/ui.js`, `js/save.js`

- Łuk leży w pierwszym przeszukanym meblu. Dotknięcie sarny zaznacza ją i pokazuje „poluj · blisko / średnio / daleko” (działa też E). Strzała leci, po trafieniu krótkie ściemnienie skrywa oprawianie, po chybieniu uciekają wszystkie sarny w pobliżu.
- Los zależy od numeru świata i numeru próby, więc wczytanie gry go nie zmienia. Sarna co jakiś czas macha ogonem.
- Łom i nóż to opis w Sprzęcie, bez zużycia. Część szop jest zaryglowana: łom otwiera je zawsze, bo to też schronienie przed burzą.
- Różnice od raportu: sarny są zawsze w okolicy (raport: 75% dni), wspólny limit liczony co 24 h, teksty bez rodzaju gramatycznego Dziecka. Testy: smoke i scenariusz `hunt`.

### Szafki ścienne i latarka pod ręką (`v0.5.52`)

**Status:** ukończone  
**Pliki:** `js/interiors.js`, `js/inventory.js`, `js/hud.js`, `js/game.js`, `index.html`, `css/ui.css`

- Szafki nad blatem w kuchni: część do przeszukania, reszta otwarta i pusta. Po przeszukaniu skrzydło zostaje otwarte.
- „Zapal latarkę” pojawia się po lewej stronie rodziny, gdy jest ciemno, także na komputerze. Zapalona ma w tym miejscu przygaszone „zgaś latarkę”.

### Cienie za słońcem i barwy dnia (`v0.5.53`)

**Status:** ukończone  
**Pliki:** `js/sunShadow.js` (nowy), `js/trees.js`, `js/buildings.js`, `js/world.js`, `js/ranchProps.js`, `js/poiPrefabs.js`, `js/family.js`, `js/game.js`, `js/hud.js`

- Teren ma wrysowany tylko mały cień przy samej ziemi. Długie cienie drzew, domów, płotów, słupów i wraków leżą na jednej warstwie wielkości kadru z zapasem 96 px. Rysuje się od nowa co ok. 10 s (ruch poniżej piksela), po wyjściu poza zapas i gdy dojdzie teren. Cień rodziny idzie razem z nimi.
- Kierunek zgodny z oknami: zachód, krótko południe, wschód. Raport proponował południe na północ, ale światło w grze wpada przez północne okna i z tej strony oświetlone są obrazki.
- Siła cieni: pogoda i pojedyncze chmury, które co jakiś czas zasłaniają słońce. Świt jest chłodny, wieczór ciepły, zmierzch fioletowy; pod chmurami barwy gasną.
- W ciemności obok „zapal latarkę” jest „pochodnia, 1 opał”. Znika w ulewie i gdy coś już świeci.

### Drobne znaki natury (`v0.5.54`)

- O pogodnym, spokojnym świcie na trawie błyszczy rosa, a nad polami leży cienka mgiełka. Znikają, gdy słońce wejdzie wyżej.
- Przed zmierzchem klucze ptaków lecą na zachód, nocą niebo jest puste. Cienie ptaków idą za słońcem.
- Po zmroku, przy ciepłej i cichej pogodzie, nad trawą mrugają pojedyncze świetliki. Nie dają światła.
- Nic z tego nie zmienia zasad gry ani zapisu (`js/natureSigns.js`).

### Przycisk czynności przy joysticku (`v0.5.55`)

- Życzenie Arka z gry na telefonie: przy joysticku po prawej stronie ekranu jest okrągły przycisk z tą samą czynnością, co słowo przy rodzinie. Pojawia się tylko wtedy, gdy jest co zrobić. Reszta zostaje bez zmian.
- Joystick nie dotyka świata, więc nie dało się nim wybrać sarny. Teraz bliska, spokojna sarna zaznacza się sama, a przycisk mówi „Poluj”.

### Usterki agregatów (`v0.5.56`)

- Życzenie Arka: przy agregacie przycisk mówi „Sprawdź”, a agregaty są zwykle zepsute, raz mniej, raz bardziej.
- Naprawa kosztuje 1, 2 albo 3 Części i 30, 60 albo 90 minut. Około 15% jest sprawnych. Stan wynika z numeru świata (`GENERATOR_FAULTS` w `js/generator.js`).

### Tylko poziom i powrót z innych aplikacji (`v0.5.57`)

- Zgłoszenie Arka ze zrzutem: po powrocie do przeglądarki teren bywał czarny. Telefon kasuje w tle zapamiętane obrazki. Po powrocie gra rysuje je od nowa i przez 10 s sprawdza, czy teren nie zniknął (`js/canvasLoss.js`).
- Decyzja Arka: gra działa tylko w poziomie. W pionie stoi i prosi o obrót telefonu (`#rotate-screen`). Osobny układ pionowy usunięty.

### Łuk i znaleziska w sensownych miejscach (`v0.5.58`)

- Zgłoszenie Arka: łuk wypadał w pierwszym przeszukanym meblu, choćby w szafce w łazience. Teraz wisi w piwnicy przy warsztacie, a kto ominie piwnicę na ranczu, znajdzie go w szopie albo stodole po drodze.
- Przegląd znalezisk: leki nie leżą już w sofie, zabawkach, łóżku dziecka ani na poddaszu (częściej są w łazience i sypialni), a w silosie nie ma wody. Piwnica, poddasze i spiżarnia mają własne opisy.
- Zasada na przyszłość: przedmiot leży tam, gdzie ktoś naprawdę by go trzymał.

### Łuk w drodze i pierwsza lekcja polowania (`v0.5.59`)

- Życzenie Arka: łuk znaleziony w aucie albo szopie, a zaraz potem mała lekcja polowania w okolicy.
- `js/huntLesson.js`: Dziecko zauważa sarnę, zbliżenie na nią, podejście do kropkowanej linii, strzał śledzony kamerą i krótka rozmowa. Spłoszona sarna staje dalej i lekcja trwa. Dotknięcie albo E przewija.
- Bez otwartego miejsca, w nocy, ulewie i gęstej mgle lekcja czeka. Panel testowy ma przycisk „Lekcja polowania”.
- Pierwszy strzał w lekcji zawsze trafia; później obowiązują zwykłe szanse.

### Dziecko w aucie i zawalonej szopie (`v0.5.60`)

- Życzenie Arka: na początku gry dwa wejścia Dziecka, pierwsze bez ryzyka przy aucie, drugie w szopie, gdzie Matka ostrzega. Są miejsca, których Ojciec nie otworzy.
- `js/childCrawl.js`: stan `survivalState.crawls`, scena (podejście, rozmowa przez ścianę, kurz, powrót), 12% zawalonych szop. Karta ostrzeżenia i skutki wspólne ze szczeliną w domu (`openChildCard`, `sendChild`).
- `js/film.js`: wspólne pasy, kamera i podpowiedź dla tej sceny i lekcji polowania.

### Zrujnowane szopy i zmęczenie przy pracy (`v0.5.61`)

- Decyzja Arka: wygląd A (zapadnięty dach) i C (połowa leży) według próby w wet-pixels, plan z raportu w całości. Drzewo na dachu odpadło.
- `js/shedRuin.js` rysuje obie odmiany kolorami szopy, raz na szopę. Pierwszą szopę z ostrzeżeniem Matki gra wybiera poza ekranem (`pickLessonShed`), więc nic nie zmienia się na oczach gracza.
- Odgruzowanie, przejście pod gruzem, wygięty łom (`survivalState.crowbar`), większe zmęczenie przy łomie, 20 minut rąbania. Komunikaty pokazują zmęczenie.
- Czeka: raport Perplexity o domach i wnętrzach (`docs/HOUSE_LAYOUT_SPEC.md`), zgłoszenie Arka o za dużych łazienkach.

### Domy i wnętrza jak prawdziwe (`v0.5.62`)
- [x] `js/interiorPlan.js`: zamiast losowego cięcia cztery układy domu, role pokoi znane od początku.
- [x] Łazienka (średnio 7% domu) tylko z korytarza, spiżarnia przy kuchni albo korytarzu, salon największy.
- [x] Piętro: korytarz przy schodach, sypialnie po bokach.
- [x] Test w `tests/smoke.mjs`: drzwi łazienki i sypialni, proporcje, przechodniość.
- [ ] Ślady domowników (`docs/HOUSE_LAYOUT_SPEC.md` §8).

### Statusy zamiast liczb i zmienny los (`v0.5.63`)
- [x] Z kart i komunikatów zniknęły liczby zmęczenia i ciepła; czas i zapasy zostały.
- [x] `js/bodyLuck.js`: zmęczenie po pracy i tempo potrzeb w widełkach, przesuwane troską o rodzinę.
- [x] Krótkie zdanie, gdy praca poszła lżej albo ciężej niż zwykle.

### Sklepik jak sklep (`v0.5.64`)
- [x] „Stary sklepik” w wioskach ma `use: 'shop'`: sala, zaplecze, cztery ustawienia półek, bez pięter.
- [x] Regały, lada, lodówka, skrzynki, wózek i śmieci na podłodze (`js/shopFurniture.js`).
- [x] Ocena Arka: meble w domach też przerysować według próby w wet-pixels.

### Jeden „Postój” w szopie (`v0.5.65`)
- [x] Menu szopy: zamiast czterech pozycji jeden „Postój”, który otwiera widok postoju; × wraca do menu szopy.

### Wnętrza i domy według wet-pixels (`v0.5.66`)
- [x] Wybór Arka z próby: wnętrza, dom i skarpa. Agregat, auta, drogi, trawa i las zostają w naszym stylu.
- [x] Meble mieszkalne w `js/homeFurniture.js`; przeszukane stoją otwarte i puste, a przy nich leżą gazety, książki albo ubrania.
- [x] Dachy: zakłady blachy, zacieki rdzy, krokwie w dziurach, komin. Skarpa: warstwy ziemi, kępy i grudy.
- [ ] Ocena Arka w grze; wyposażenie piwnic i strychów ma jeszcze stary rysunek.

### Pogoda w nocy (`v0.5.67`)
- [x] Pomysł Arka: wieczorem czuć, czy noc będzie ciepła; wtedy da się spać bez Opału (`js/nightWeather.js`).
- [x] Pogoda czasem załamuje się w trakcie snu: rodzina się budzi i wybiera ogień albo zimno.
- [ ] Ocena Arka: czy ciepłe noce nie trafiają się za rzadko albo za często.

### Czemu tylko Dziecko (`v0.5.69`)
- [x] Uwagi Arka: ojciec wybiłby uchyloną szybę, a dorosły rozwaliłby kanapę i dostał się do bagażnika. Auto ma teraz dach wgnieciony na fotele, a tył jest zgnieciony razem z kanapą.
- [x] Ten sam przegląd w zawalonej szopie, przejściu pod gruzem, szczelinach w domach, silosie, traktorze i kącie szopy. Komunikat mówi też, czemu Ojciec i Matka wyciągają mniej.
- [x] Sterta skrzyń i ciężarówka pokazywały teksty o aucie (kanapa, bagażnik, pierwszy plecak), a kontener o szopie. Mają własne (`getSearchPlace`, `js/inventory.js`), szanse i nagrody bez zmian. Łuk leży tylko w aucie, ciężarówce albo szopie.
- [x] Przestroga Matki nie nadaje już Dziecku płci.
- [x] Pozostałe luki w tekstach: druga paczka, niżej.

### Zdania pasują do miejsca i pogody (`v0.5.71`)
- [x] Sceny odpoczynku i gotowania rozróżniają dom, szopę i ogień od prądu (`getSentences` w `js/restScene.js`).
- [x] Pogoda: pod dachem Matka nie mówi, że zmokną, a w drodze rodzina szuka dachu, nie „domu”.
- [x] Zdarzenia na postoju: jagody nie trafiają się na śniegu, Matka rozpoznaje krzak (świdośliwa), pasek nie naprawia się sznurkiem, którego nikt wcześniej nie miał.
- [x] Drobne: zima w agregacie i konserwach, butelka po wodzie, las po chybionym strzale na polu, „ścieżka znika” poza ścieżką.

### Podpowiedzi sterowania pod kwestią (`v0.5.73`)
- [x] Wybór Arka: rodzina mówi zwykłe zdania, a sterowanie stoi raz, drobno pod spodem, zależnie od urządzenia (`js/controlHints.js`). Start gry, pierwszy dom, pierwsza ciemność, zepsuta siekiera.

### Podpowiedzi osobno od kwestii (`v0.5.74`)
- [x] Uwaga Arka: podpowiedzi pod kwestią wyglądają dziwnie. Teraz to jedno krótkie zdanie na dole ekranu, przygaszone, na 6 sekund. Nie powtarza przycisków, które już widać.
- [ ] Ocena Arka na telefonie.

### Dokumentacja zawsze na bieżąco (bez nowej wersji gry)
- [x] Polecenie Arka: nie spieszymy się, praca powolna i dokładna (`AGENTS.md`, „Jakość przed tempem”).
- [x] Polecenie Arka: każda zmiana ma być zapisana w repo, żeby wszyscy wszystko wiedzieli. Reguła jest w `AGENTS.md`, pilnuje jej test w `tests/smoke.mjs`.
- [x] Przegląd `v0.5.7`–`v0.5.67` i uzupełnione braki w zasadach, roadmapie, `TASKS.md` i `ARCHITECTURE.md`.

### Plan: ciężka kontuzja i dźwięk (bez nowej wersji gry)
- [x] Zapisane pomysły Arka: ciężka kontuzja z 2–3 dniami w domu i dźwięki z ElevenLabs (roadmapa, kroki 7 i 10a).
- [x] Po uwadze Arka: spis wszystkich raportów w `docs/README.md` i zasada, że najpierw szukamy w nich, a dopiero potem pytamy Perplexity.
- [x] Raport o kontuzji i wyprawie jednej osoby: `docs/SERIOUS_INJURY_SPEC.md`.

### Schody tylko po kliknięciu (`v0.5.68`)
- [x] Decyzja Arka: bez samoczynnego schodzenia i wchodzenia. Usunięte `walkIntoLink` z `v0.5.35`; zostaje dotknięcie schodów i przycisk (także `E`).
- [x] Dotknięcie podłogi obok schodów tylko prowadzi rodzinę (mniejszy zapas pod palcem).

### Meble frontem do pokoju, latarka pod „rodzina” (`v0.5.70`)
- [x] Zgłoszenie Arka: komoda pod dolną ścianą otwierała się do ściany. Każdy mebel ma teraz `facing`; pod dolną ścianą rysowany jest od tyłu, fotele i półki pod bocznymi patrzą w pokój, krzesła na stół.
- [x] Dotknięty mebel: rodzina podchodzi od strony frontu.
- [x] Gazety i ubrania leżą tylko przy meblach splądrowanych przed przyjściem rodziny, przeszukiwanie niczego nie dokłada.
- [x] Latarka i pochodnia stoją po prawej pod przyciskiem „rodzina”; zapomniane światło przypomina o sobie słowem przy rodzinie. Pochodnię można zgasić i rozpalić ponownie.

### Pierwszy dźwięk: wiatr i głośność (`v0.5.72`)
- [x] `js/audio.js`: wiatr z szumu robionego w kodzie, bez plików. Siłę bierze z pogody, tłumienie z miejsca (pole, las, szopa, poddasze, parter, piwnica).
- [x] W menu wyciszenie i suwak głośności. Dźwięk rusza po pierwszym dotknięciu i milknie, gdy gra jest w tle.
- [x] Sprawdzone licencje ElevenLabs i Pixabay (roadmapa, krok 7).
- [x] Arek wybrał sześć utworów (`v0.5.77`).

### Kroki na dworze (`v0.5.75`)
- [x] Nagranie Arka (Stable Audio 3.0) pocięte na 9 pojedynczych kroków, 1 plik około 15 KB.
- [x] Krok słychać w chwili postawienia stopy; żwir, asfalt, trawa i śnieg różnią się filtrem, głośnością i tempem.
- [x] Kroki na deskach (`v0.5.78`), skrzypienie drzwi (`v0.5.76`).
- [x] Szuflady przy przeszukiwaniu (`v0.5.79`).
- [ ] Blacha na wietrze ma powstać w kodzie.
- [ ] Brzmienie do oceny przez Arka.

### Drzwi i deszcz (`v0.5.76`)
- [x] Trzy nagrania drzwi od Arka, złagodzone wysokie tony; skrzypią przy wejściu i wyjściu z budynku.
- [x] Deszcz bez plików: szum i osobne krople, inaczej na dworze, w lesie, w szopie, na strychu, parterze i w piwnicy.
- [ ] Brzmienie do oceny przez Arka.

### Muzyka co jakiś czas (`v0.5.77`)
- [x] Sześć utworów z Pixabay skróconych do najlepszego miejsca na zakończenie, wyrównanych do jednej głośności i przytłumionych; razem około 5 MB, pobierane pojedynczo.
- [x] Pod muzyką wiatr i deszcz cichną, ale nie znikają. Panel testowy: „Muzyka (następna)”.
- [ ] Głośność i częstość do oceny przez Arka.

### Kroki w domu (`v0.5.78`)
- [x] Dziewięć stąpnięć na deskach z nagrania wybranego przez Arka; jaśniejsze, żeby było je słychać z głośnika telefonu.
- [x] Podłoga pokoju wybiera brzmienie: deski, linoleum, kafelki, beton w piwnicy.

### Szuflady (`v0.5.79`)
- [x] Trzy nagrania od Arka; słychać je tylko przy meblach, którym przeszukanie wysuwa szufladę (`DRAWER_KINDS`).
- [ ] Brzmienie kroków w domu i szuflad do oceny przez Arka.

### Siekiera na żądanie (`v0.5.80`)
- [x] Zgłoszenie Arka: „porąb” przy każdym drzewie przeszkadzało. Teraz przy drzewach po prawej stoi żółta „siekiera”, a „porąb” pojawia się dopiero, gdy Ojciec ją trzyma.

### Posiłki w jednym miejscu (`v0.5.81`)
- [x] Zgłoszenie Arka: jedzenie było w „Postoju” i w „Gotuj”. Teraz jest widok „Posiłki”, a „Postój” to odpoczynek i sen.
- [x] W terenie obiad z ogniska, pod dachem jedno z czterech dań. Danie w porze posiłku liczy się jako ten posiłek, poi i syci głodną rodzinę.
- [x] Na życzenie Arka premia po posiłku pod dachem trwa 10 h, w terenie dalej 8 h.
- [x] Naprawione: po późnej pobudce przycisk przy obiedzie podawał śniadanie.

### Pierwszy wieczór i pogoda w panelu (`v0.5.82`)
- [x] Pory posiłków zazębiają się: śniadanie 6–12, obiad 11–17, kolacja 16–2.
- [x] Zgłoszenie Arka: obiad w terenie dawał do marszu więcej niż rosół, kasza i wywar. Teraz każde danie spod dachu wzmacnia marsz co najmniej dwa razy mocniej.
- [x] W terenie do wyboru szybki lunch na zimno (bez premii) albo obiad z ogniska.
- [x] „Pogoda” i „Noc” zwykłymi słowami w panelu rodziny, bo samo „Widać oddech. Trzeba by rozpalić.” było niejasne.
- [x] Scena pierwszego wieczoru (`js/nightLesson.js`), do powtórzenia w trybie testowym: „Lekcja: wieczór”.
- [ ] Do decyzji Arka: co nocą pcha rodzinę do schronienia. Dziś noc na dworze nie jest zimniejsza niż dzień.

### Teksty pierwszego wieczoru (`v0.5.83`)
- [x] Podpowiedź nie mówi „przed nocą” po zmroku, opał nie jest wymagany w ciepłą noc.

### Czołówka twórcy ARQDIUSZ (`v0.5.84`)
- [x] Prośba Arka: animacja z jego logo na czas wczytywania. Pad spada, odpryski składają się w litery, pad zastępuje U.
- [x] Uwagi Arka: wszystko na białym tle, w pionie i w poziomie; bez pęknięć na podłodze; białe tło zwyczajnie się pojawia i znika.
- [x] Rysunek liczy osobny wątek, więc ruch nie zacina się podczas układania świata. `startGame` rusza po pierwszej klatce czołówki (`introStarted`).
- [ ] Sprawdzić płynność na prawdziwym telefonie.

### Lunch obok obiadu, krótsza premia w terenie (`v0.5.85`)
- [x] Uwaga Arka: obiad w terenie ma zostać, lunch jest dodatkiem. Każdy ma własną przerwę 12 h.
- [x] Premia z posiłku w terenie: 6 h zamiast 8 h.
- [x] Policzone na rodzinie (10 h marszu, noc): premie są mało odczuwalne. Obiad z ogniska oszczędza 1–2 punkty zmęczenia, danie z garnka 4–7 (zacierka do 11), a po ciepłej nocy i tak wszyscy wstają wypoczęci. Główna korzyść z posiłku to sytość, woda, ciepło i odpoczynek przy jedzeniu.
- [ ] Decyzja Arka: wyraźniejsze premie i jedno zadanie dla każdego posiłku.

### Noc pcha do schronienia (`v0.5.86`)
- [x] Wybór Arka: „Zimno i senność”. Wcześniej noc na dworze nie była zimniejsza niż dzień.
- [x] Chłód x2, zmęczenie x1,25, senne Dziecko (tempo x0,85, słowo „senne” w panelu, jedno zdanie na noc). Pochodnia zabiera większość nocnego chłodu. Kto spał w dzień, nie jest senny.
- [x] Dodatek nocy ma górną granicę, żeby śnieg albo burza nie zabiły nikogo w kilka chwil.
- [ ] Ocena Arka na telefonie: czy noc wystarczająco pcha pod dach.
- [ ] Zwierzęta nocą: razem z wilkiem, v0.6.0.

### „Ciepły posiłek” rozwijany (`v0.5.87`)
- [x] Wybór Arka: wersja B bez słowa „Matki”, rozwijana. „Ugotuj” przy nagłówku rozwija listę, potem „ugotuj” stoi przy każdym daniu.
- [x] Muzyka troszkę częściej (Arek): pierwszy utwór po 2–3,5 min, następne co 7–12 min.
- [x] Obiad zostaje na swoim miejscu, z porą 11–17, jako tańsza opcja: 1 Jedzenie zamiast 2, sytość +18 zamiast +25.
- [ ] Ocena Arka na telefonie.

### Leczenie tylko z garnka (`v0.5.88`)
- [x] Arek: kolacja nie leczy, leczą dania Matki, a wywar przed snem dokłada swoje i nie kasuje premii.
- [x] Sama ciepła noc daje +6 zdrowia zamiast +12, po daniu z garnka +12, z wywarem jeszcze +6.
- [x] Wywar ma własne miejsce (`member.brew`), nie zajmuje pory posiłku i nie wzmacnia już marszu.
- [x] Raport `docs/SERIOUS_INJURY_SPEC.md` zapisany. Arek: na początek skręcona noga, nie żebro. Nic z niego nie jest jeszcze w grze.
- [x] Decyzja Arka: wzmocnić pozostałe premie z posiłków (`v0.5.89`).

### Czytelny stan rodziny (`v0.5.89`)
- [x] Uwaga Arka: „spowolnieni” nie miało wyjaśnienia. Tempo i jego przyczyny liczy teraz jedna lista, `getMarchFactors`, więc każde spowolnienie ma swoje zdanie.
- [x] „Pogoda” na samej górze, z rozwinięciem; „Marsz” pod nią; premia z posiłku i wywar na dole, na bursztynowo, z wyjaśnieniem. Bez liczb.
- [x] Premie w marszu: śniadanie tempo +10%, obiad 20%, dania 35% i 30%, zacierka 50%.

### Muzyka idzie za rodziną (`v0.5.90`)
- [x] Uwaga Arka: w domu ma coś grać, przy wyruszeniu na eksplorację ma polecieć utwór, przy akcji może cichnąć.
- [x] Osobne odliczanie dla domu i drogi (`createMusicClock`), utwory przypisane do miejsca, ściszenie w czasie akcji.
- [ ] Ocena Arka: czy nie za często i czy utwory pasują do miejsc.

### Polowanie ze zmęczeniem (`v0.5.91`)
- [x] Uwaga Arka: „raz dziennie” było niezrozumiałe. Limit doby zniknął; próba męczy Ojca, a przy dużym zmęczeniu mówi, że musi najpierw odpocząć.
- [x] Upolowana sarna leży na ziemi i błyska. „Zbierz” działa przy niej na klik, klawisz i przycisk joysticka; wtedy mija czas i przybywa Jedzenia.
- [x] Lekcja kończy się podpowiedzią „podejdź do sarny i ją zbierz”.
- [ ] Ocena Arka: czy jedzenia z polowania nie jest za dużo.
- [x] Małe misje: raport `docs/QUESTS_SPEC.md` zapisany, pierwszy krok („Ubrania”) w `v0.5.94`.

### Teksty z krzyżykiem (`v0.5.92`)
- [x] Uwaga Arka: gasnące teksty można przegapić. Informacje, podpowiedzi i kwestie rodziny czekają na krzyżyk albo na następny tekst.
- [x] Kreska rozmowy liczona od czubka głowy (także w zbliżeniu), a przy górnej krawędzi kwestia staje pod postacią.

### Początek gry (`v0.5.93`)
- [x] Decyzja Arka: ta sama farma, inne szczegóły. Układ liczy `js/ranchYard.js` z seeda świata; między rzeczami zawsze szerokie przejście.
- [x] „Znam już drogę” na ekranie startowym (`js/lessonMemory.js`).
- [x] Arek: przed dużymi krokami pytać, czy wdrażać, bo kończą się limity.

### Misja „Ubrania” (`v0.5.94`)
- [x] Decyzja Arka: „Tak, od razu z karą”. Przetarty rękaw, dwa kawałki materiału, „Napraw” pod dachem, łata na rękawie, a po dwóch dniach bez naprawy Dziecko szybciej marznie.
- [x] Tylko część szaf w domach da się przeszukać, więc materiał jest też w kufrach i łóżkach.
- [ ] Ocena Arka: czy misja jest czytelna i czy kara nie jest za mocna. Kolejne misje po pytaniu.

### Kreator małych misji (`v0.5.95`)
- [x] Uwagi Arka: bez terminu, kara od razu odczuwalna, misja nie tylko raz na grę, zdarza się, gdy Dziecko pracuje; nie zawsze kurtka.
- [x] Trzy rzeczy z własnym skutkiem: rękaw (zimno), nogawka (zmęczenie), but (wolniejszy marsz). Dziurę i łatę widać na Dziecku.
- [x] Nigdy dwa razy z rzędu to samo i doba spokoju po naprawie.
- [ ] Ocena Arka: częstość i siła skutków. Kolejne rodzaje misji małymi krokami, po pytaniu.

### Reszta misji z raportu (`v0.5.96`)
- [x] Arek: „według raportu ma być więcej, na razie tylko Dziecko”. Dodane wszystkie pozostałe misje z `docs/QUESTS_SPEC.md`.
- [x] Koszt z raportu (Części, Opał) i naprawa prowizoryczna, gdy go brak.
- [x] Misje domowe tylko w swoim budynku, wyjście kończy je bez kary.
- [ ] Ocena Arka: częstość, siła kar, teksty. Warianty tekstów od pogody i miejsca.

### Menu schronienia (`v0.5.97`)
- [x] Uwagi Arka: w szopie zamiast „Postój” i „Posiłki” jedno „Schronienie” z panelem jak „rodzina”; „ugotuj” bez dużego przycisku.
- [x] Pomysł Arka: (i) przy zakładkach i krótki poradnik. Zrobione w `v0.5.98`.

### Poradnik pod „i” (`v0.5.98`)
- [x] „i” przy Rodzinie, Postoju, Posiłkach, Sprzęcie i Kronice; opis głodnej rodziny przeniesiony tu z każdego dania.
- [ ] Ocena Arka: czy opisy są jasne i nie za długie.

### Marginesy na telefonie (`v0.5.99`)
- [x] Uwaga Arka: więcej oddechu z prawej w panelu, numer wersji nie chowa się w rogu.
- [ ] Lista zasobów z ciężarem i „wyrzuć” oraz podnoszenie zostawionych rzeczy: propozycja wysłana, czeka na wybór Arka.

### Lista zasobów i wyrzucanie na ziemię (`v0.5.100`)

- [x] Zasoby jako lista: ikona, nazwa, sztuki i ciężar; po rozwinięciu ciężar sztuki, opis i „wyrzuć 1”.
- [x] Wyrzucone rzeczy leżą przy rodzinie (dwór albo piętro domu), „podnieś” zbiera całą paczkę; po 48 h gry znikają (`js/drops.js`).
- [ ] Arek ocenia na telefonie.
- [x] „Wspólny czas” w Postoju: `v0.5.101`.

### Wspólny czas (`v0.5.101`)

- [x] Postój pod dachem: piosenka, karty, książka, opowieść przy ogniu (`js/together.js`), raz do snu, scena i zdania.
- [x] Nastrój od razu, spokojniejsza najbliższa noc; książka do znalezienia w domu.
- [ ] Arek ocenia siłę i teksty na telefonie.
- [x] Ciemność: `v0.5.102`.

### Prawdziwa ciemność (`v0.5.102`)

- [x] Bez latarki, pochodni i prądu nie ma kręgu światła wokół rodziny, w nocy i w ulewie, na dworze i w domu; nocą ciemno też za ścianami.
- [x] Błyskawica na moment odsłania teren. Pochodnia w ulewie bez zmian: nie da się jej rozpalić na dworze i gaśnie po kilku sekundach.
- [ ] Arek ocenia na telefonie, szczególnie dzienną ulewę.

### Poprawki po testach (`v0.5.103`)

- [x] Dzienna ulewa dużo jaśniejsza; noc bez zmian.
- [x] Misje: przy znalezisku i w panelu czerwona informacja i postęp (0/2, 1/2, potem „napraw”).
- [x] Pod dachem „Przeczekaj” (czas co 30 min, bez premii, z zapisem) zamiast odpoczynku za wodę; „Wspólny czas” osobno.
- [x] Postój w drodze bez wody (i bez darmowego picia).
- [x] Komunikaty przeszukiwania znikają same; napisy o znalezisku większe, na ciemnej tabliczce.
- [ ] Arek ocenia na telefonie.

### Pogoda jako kierunek: drobne poprawki (`v0.5.104`)

- [x] Dłuższe scenki i kwestie w rozmowach.
- [x] Zbliżenie kamery, gdy Matka wyczuwa front (`js/weatherOmen.js`).
- [x] Wiatr z przerwami, ptasie głosy i samotny przelot (`js/birdSound.js`).
- [x] Opowieść bez ognia i Opału, gdy ciepło.
- [x] Raporty Perplexity w repo: `docs/WEATHER_DIFFICULTY_SPEC.md`, `docs/VISUAL_EFFECTS_SPEC.md`.
- [x] Decyzja Arka: najpierw trudność i upał.

### Trudność i upał (`v0.5.105`)

- [x] Trzy poziomy trudności: ekran startowy i menu (`js/difficulty.js`).
- [x] Upał: pragnienie, cień, ostrzeżenia, osłabienie, udar (`js/heat.js`).
- [ ] Ocena Arka na telefonie: czy „właściwa” jest dość trudna, czy udar przychodzi w dobrym tempie.
- [ ] Następny krok z roadmapy: drganie powietrza, falowanie traw i grad (za zgodą Arka).

### Światło w domu (`v0.5.106`, `v0.5.107`)

- [x] Latarka i pochodnia świecą tylko do ścian i przez drzwi (`js/roomLight.js`).
- [x] Małe pochodnie na ścianach w domu bez agregatu, za Opał i Części (`v0.5.107`, `js/wallTorches.js`).

### Nastrój, Dziecko i postój (`v0.5.108`)

- [x] Postój w drodze z licznikiem; zmęczenie schodzi dopiero po odpowiednim czasie (`js/roadStop.js`).
- [x] Dziecko męczy się marszem bez przerwy, a nastrój wpływa na marsz, zmęczenie i choroby (`js/spirits.js`).
- [ ] Ocena Arka na telefonie: czy nastrój psuje się za szybko i czy Dziecko nie prosi o postój za często.

### Nowe zdarzenia na postoju (`v0.5.109`)

- [x] Siedem zdarzeń z `docs/GAME_RULES_SPEC.md` §5 i pomysł z kamykiem w bucie (`js/roadEvents.js`). „Dym na horyzoncie” pominięty: sugeruje żywych ludzi.
- [x] Teksty przejrzane przez wątek fabuły (niżej).

### Przegląd tekstów postoju (`v0.5.110`)

- [x] Karty zgodne z pogodą: w deszczu nie ma rosy, mrówek ani ciepłego kamienia, zając nie siedzi „w trawie” na śniegu.
- [x] Rodzice zwracają się do siebie wprost i nie mówią o własnym dziecku „Dziecko” (`js/spirits.js`, `js/heat.js`).

### Ciężko skręcona noga i dni w domu (`v0.5.111`)
- [x] Zgniły stopień w domach z piętrem, poddaszem albo piwnicą: ostrzeżenie, podparcie, ryzyko, rezygnacja.
- [x] Uraz goi się tylko pod dachem (2–3 dni), okład raz dziennie, Leki, ostrzeżenie przy wyjściu.
- [x] Samotna wyprawa drugiego rodzica z wyborem po drodze i sceną w domu.
- [ ] Ocena Arka: jak często, jak długo i ile przynosi wyprawa.

### Teksty skręconej nogi i wyprawy (`v0.5.112`)
- [x] Zdania pasują do schodów i drabiny, szopy bez okien, śniegu i suchej pogody.
- [x] Scena w domu nie pokazuje już wyjścia po tym, co spotkało idącą osobę na drodze.

### Wilk na skraju lasu (`v0.5.113`)
- [x] Zapowiedź: ślady, wrony, sylwetka; obejście kończy sprawę bez walki.
- [x] Tury ze wspólnym planem: przepłoszyć, stanąć murem, cofać się, strzelić, nóż, jedzenie.
- [x] Rany po wilku i dni w domu, trzy rodzaje wilka, pamięć o postrzelonym.
- [ ] Ocena Arka: trudność, czytelność na telefonie, dźwięk pomruku.
- [ ] Później: wilk przy domu, trop na samotnej wyprawie, broń palna z 1–2 nabojami.

### Teksty wilka (`v0.5.114`)
- [x] Po ugryzieniu rodzina mówi o opatrzeniu rany, nie o znudzonym wilku. Wpis w Kronice pasuje też do stania murem.
- [x] Usunięty nieaktualny zapis „Łuk nie działa na wilka” z `docs/GAME_RULES.md`.

### Mokry świat (`v0.5.115`)
- [x] Wilgotność ziemi rośnie w deszczu i powoli spada.
- [x] Kałuże na szosie, w koleinach i w polu, ciemny, błyszczący asfalt, kręgi po kroplach, odbicia postaci.
- [x] Odbicia latarki, pochodni, domów i błyskawic; krople jasne w świetle.
- [ ] Ocena Arka na telefonie: wygląd i płynność w ulewie nocą.

### Światło w domu (`v0.5.116`)
- [x] Cienie mebli i ludzi od latarki, pochodni i ognia, słabsze przy pochodniach na ścianach.
- [x] Kurz w smugach z okien i w świetle niesionym przez rodzinę.
- [x] Dom odsłaniany od drzwi, latarka po wejściu świeci w głąb.
- [ ] Ocena Arka: siła cieni, ilość kurzu, płynność na telefonie.

### Burza nad polem (`v0.5.117`)
- [x] Fale wiatru w trawie i zbożu, silniejsze przed brzegiem chmury.
- [x] Cień frontu nasuwa się od strony wiatru i zjeżdża po froncie.
- [x] Grad w części burz: wygląd, warstwa na ziemi, dźwięk na ziemi i dachu.
- [x] Wolny ruch kamery, gdy Matka wyczuwa front. W menu testowym „Nadciąga front” i „Grad”.
- [ ] Ocena Arka: siła fal, ciemność cienia, dźwięk gradu, płynność na telefonie.
- [x] Decyzja Arka: grad ma być częsty i groźny (`v0.5.119`).

### Wycinki gazet w domach (`v0.5.118`)
- [x] Osiem wycinków w stałej kolejności, rysunki i rozmowa rodziny po każdym.
- [x] Gazeta na podłodze, „przeczytaj”, zbliżenie, odłożenie dotknięciem.
- [x] Zapis: który wycinek leży w którym domu. W menu testowym „Gazeta”.
- [ ] Ocena Arka: teksty, częstość, czytelność na telefonie.
- [x] Raport `STORM_DODGE_SPEC.md` (zręczne unikanie w burzy) i decyzja Arka.

### Duży grad (`v0.5.119`)
- [x] Cienie na ziemi, spadające bryły, bieg i „skulcie się”.
- [x] Częstszy grad z ostrzeżeniem, skutki trafień, zakaz postoju w gradzie.
- [x] Ślady na polach przez dwa dni. Scenariusz testowy `hailstrike`, w menu testowym „Grad”.
- [ ] Ocena Arka: trudność, częstość, czytelność cieni i dźwięk na telefonie.
- [ ] Decyzja Arka: niszczenie schronień, piwnica i koza.

### Jasność wnętrz zgodna z pogodą (`v0.5.120`)
- [x] Przegląd domu, strychu, piwnicy i szopy we wszystkich pogodach i porach dnia, scenariusz `roomweather`.
- [x] Półmrok za dnia, mgła tylko na dworze, smugi z okien, szyby w oświetlonym domu, szopa nocą i w burzy.
- [ ] Ocena Arka: czy w burzy nie jest za ciemno na telefonie.

### Ciężki Opał, wyjście po opał i opis urazów (`v0.5.121`)
- [x] Opał waży więcej, a „Marsz” mówi, gdy to on najbardziej ciąży.
- [x] Wyjście Ojca albo Matki po Opał: kto, jak daleko, zdarzenia, scena czekania. Scenariusz `woodtrip`.
- [x] Opis każdego urazu w panelu rodziny.
- [ ] Ocena Arka: ciężar, ilość przynoszonego Opału, częstość zdarzeń, teksty.

### Teksty wyjścia po Opał (`v0.5.122`)
- [x] Zdarzenia pasują też do śniegu i do wyjścia po grubsze drewno, scena czekania do szopy i domu z prądem.

### Nowy układ premii z posiłków (`v0.5.123`)
- [x] Ciepły posiłek: jedna premia główna (marsz, odpoczynek, leczenie), danie pełne albo skromne (Arek).
- [x] Mniejsze posiłki przedłużają ją i dokładają swoją małą premię; starsze zapisy przenoszone.
- [x] Obfite śniadanie i „Zahartowani”.
- [ ] Ocena Arka: siła premii, długość i koszt obfitego śniadania.

### Teksty posiłków i scena wywaru (`v0.5.124`)
- [x] Scena gotowania zna wywar z ziół, a test sprawdza każde danie i posiłek.
- [x] Wygładzone opisy śniadania, kolacji i premii pod gołym niebem.

### Gitara, demo i zajawka (`v0.5.125`)

**Prośba Arka (2027-01-02):** wersja demo już teraz i krótka zajawka 10–15 s z muzyką; gitara jako przedmiot, bo Ojciec był muzykiem; w zajawce postój w domu i dźwięk gitary, bez śpiewu, z krótkim tekstem w dymku („Zagrasz jeszcze?”). Muzykę na gitarę przysłał Arek.

**Zrobione:** gitara w salonie na ranczu (`js/guitar.js`), „Gitara” we Wspólnym czasie ze sceną i muzyką (`js/together.js`, `js/restScene.js`, `js/song.js`, `tools/guitar-song.sh`); demo na pierwszą dobę (`js/demo.js`, `tools/build-demo.mjs`); nagrywanie i montaż zajawki (`tools/record-trailer.mjs`, `tools/cut-trailer.sh`). Scenariusze `guitar` i `demo`.

**Zostało:** ocena Arka (brzmienie, tempo zajawki), przejście całego demo na prawdziwym telefonie, publikacja na itch.io z konta Arka. Pierwszy pomysł, gitara w szafie, odpadł: większość szaf jest splądrowana i nie da się ich przeszukać.

### Scenki przy szukaniu i zapowiedzi pogody (`v0.5.129`)
- [x] Animacja dla siedmiu miejsc i każdej z trzech osób, komentarz Matki czeka na × (Arek).
- [x] Przy komentarzu i przy przeczuciu Matki gra stoi; przełącznik „Scenki” w menu.
- [ ] Ocena Arka na telefonie: tempo i częstość. Przejścia Dziecka w domach nie mają jeszcze scenki.

### Do rozważenia: szybszy start po odświeżeniu
- [ ] Przy odświeżeniu czołówka już się nie gra, a widoczny teren liczy się cały przed pierwszą klatką (`getChunkRecord` → `fillTerrainPixels`, ok. 2,6 s na komputerze testowym, na telefonie niezmierzone). Pomysł: liczyć go w porcjach z widocznym paskiem albo w osobnym wątku.

### Opowieść przy prądzie (`v0.5.126`)
- [x] W domu z prądem „Opowieść” bez ognia: nazwa, komunikat i scena. Teksty gitary i demo przejrzane, bez zmian.

### Pełny ekran w demo (`v0.5.127`)

**Uwaga Arka (2027-01-02):** demo na itch.io otwiera się w oknie przeglądarki i nie widać przycisku pełnego ekranu. Był tylko w menu pauzy.

**Zrobione:** przycisk na ekranie startowym (`#screen-btn`, `js/hud.js`), w demo także ikona obok menu. Scenariusz `demo` sprawdza go w ramce z innego adresu, tak jak osadza grę itch.io.

### Całe okno bez czarnych pasów (`v0.5.128`)

**Prośba Arka (2027-01-02):** gra ma wypełniać całe okno przeglądarki, bez czarnych pasów po bokach.

**Zrobione:** kadr na komputerze dopasowuje się do proporcji okna (`computeViewportLayout` w `js/input.js`): szersze okno widzi szerszy świat, węższe wyższy. Obraz nie jest rozciągany. Scenariusz `window` sprawdza szerokie, wąskie i bardzo szerokie okno, wnętrze oraz trafianie myszą.

### Ciężar Opału w opisach, przegląd komentarzy Matki (`v0.5.130`)
- [x] Uwaga Arka: opis Opału nie oddawał ciężaru. Lista zasobów liczy „ciężkie szczapy” (wybór Arka), a znaleziska i powroty mówią o ciężarze.
- [ ] Ocena Arka.

### Start po zmroku, agregat i gitara (`v0.5.131`)
- [x] Nowa gra o 20:15, lekcja agregatu (`js/powerLesson.js`), jaśniejsze karty, przypomnienie w Postoju (Arek).
- [x] Pierwsza noc spokojna i do świtu; `startHour` w zapisie, starsze zapisy bez zmian.
- [x] Scena znalezienia gitary z rozmową Ojca z Matką, Dziecko pyta później (Arek).
- [ ] Ocena Arka na telefonie: ciemność na starcie, tempo lekcji, rozmowa przy gitarze.

### Samouczek (`v0.5.132`)
- [x] Jedna pulsująca podpowiedź naraz, czeka na × albo na zrobienie tego, o czym mówi; gra stoi (wybór Arka).
- [x] Panel rodziny krok po kroku: otwarcie, postój, sen z zapisem; „Pomoc” w menu.
- [ ] Ocena Arka i próba na kilku osobach, które nie znają gry.

### Samouczek na środku ekranu (`v0.5.133`)

- [x] Podpowiedzi na czarnym pasie na środku ekranu, reszta przyciemniona (wersja B Arka).
- [x] Żółte zdania lekcji nie znikają same, zamyka je × (Arek).
- [ ] Ocena Arka na telefonie.

## Kolejność pracy

Kolejka jest w `docs/WORLD_V2_ROADMAP.md` §4.3.

## Szablon raportu dla czatu

Po zakończeniu zadania nowy wątek powinien zostawić krótki raport:

```text
Zadanie: T?
Status: ukończone / częściowe / zablokowane
Zmienione pliki:
- ...
Co działa:
- ...
Co pozostaje:
- ...
Znane problemy:
- ...
Następne zadanie:
- ...
```

Raport ma być krótki. Szczegóły techniczne zostają w commitach i kodzie.
