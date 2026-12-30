# TASKS — Post-Apo Road Trip

Ten plik jest jednym źródłem prawdy o aktualnym milestonie i zadaniach delegowanych do osobnych czatów. Przed rozpoczęciem pracy każdy wątek musi przeczytać `PROJECT_BRIEF.md`, `WORLD_GENERATION.md`, `STYLE_GUIDE.md`, `AGENTS.md` i `CODING_STANDARDS.md`.

## Zasady delegowania

- Jeden czat realizuje jedno zadanie z tego pliku.
- Nie łącz dwóch zadań w jednej zmianie, chyba że są wyraźnie oznaczone jako para.
- Nie modyfikuj plików spoza zakresu zadania.
- Najpierw sprawdź zależności i upewnij się, że poprzednie zadanie jest ukończone.
- Zmieniaj najmniejszy potrzebny fragment kodu.
- Po zakończeniu wpisz wynik do raportu i wskaż następne zadanie.
- Nie rozstrzygaj otwartych decyzji fabularnych samodzielnie.

## Aktualny milestone

**Dom i wnętrza** — wejście do głównego domu, stan lokacji, pięć pokoi, proceduralny układ i przeszukiwanie mebli.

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

### T0.9 — Nowa architektura budynków i przerysowanie Rancza pod skalę A1

**Status:** ukończone (v0.0.9)  
**Zależności:** T0.8  
**Pliki:** `js/buildings.js`, `index.html`

Zakres:
- Nowy moduł ES6 `js/buildings.js`: struktury danych budynków, `createRanchBuildings()`, `drawBuildingShadow()`, `drawBuilding(ctx, b, camX, camY)`, `getBuildingColliders()`, `getBuildingDoorPoint()`, `getBuildingSortY()`, `isBuildingVisible()`.
- Nowy zestaw zabudowań Rancza w rzucie ~80° (wysokość ścian 10–11 px na kondygnację): Dom Główny (ganek, dwuspadowy dach z kominem, drzwi 6 px, skośny właz do piwnicy), dwupoziomowa Stodoła/Warsztat z poddaszem i wrotami, Wiata narzędziowa z blachy falistej, Silos oraz Wieża ciśnień z pompą wody.
- Kolizje wyłącznie na rzeczywistym fundamencie (bez okapu dachu i bez cienia) z przerwami na drzwi wejściowe (gotowe pod wyzwalacz T1) oraz Y-sorting budynków względem rodziny i drzew.
- Utrwalony wariant rodziny A1 jako domyślny (usunięty tymczasowy przełącznik testowy), wersja gry `v0.0.9`.

### T1 — Wyzwalacz przy drzwiach i przejście

**Status:** gotowe do rozpoczęcia  
**Zależności:** brak  
**Pliki:** `index.html`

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

**Status:** oczekuje na T1  
**Zależności:** T1  
**Pliki:** `index.html`, opcjonalnie `js/world.js`

Zakres:
- Dodać `locationId` dla świata zewnętrznego i wnętrza domu.
- Dodać `seed` lokacji.
- Zapamiętać pozycję powrotu przed wejściem.
- Przywrócić pozycję po wyjściu.
- Zachować stan odwiedzonych lokacji w pamięci sesji.

Definicja ukończenia:
- Wejście do tego samego domu daje ten sam seed.
- Powrót na zewnątrz przywraca właściwą pozycję.
- Odświeżenie strony nie psuje podstawowego działania gry.

### T3 — Wnętrze domu z pięciu pokoi

**Status:** oczekuje na T2  
**Zależności:** T2  
**Pliki:** `index.html`, opcjonalnie nowy `js/interiors.js`

Zakres:
- Zbudować wnętrze w klimacie lat 90.
- Pięć pokoi: salon, kuchnia, łazienka, sypialnia rodziców, pokój dziecka.
- Zachować kamerę ~80° i pixel art 1:1.
- Dodać ściany, drzwi, meble i cienie.
- Zapewnić czytelne przejścia między pokojami.

Definicja ukończenia:
- Wszystkie pięć pokoi jest dostępnych.
- Rodzina nie przechodzi przez ściany.
- Wnętrze mieści się w `960×540` lub płynnie się przewija.
- Wygląd pasuje do `STYLE_GUIDE.md`.

### T4 — Proceduralny układ wnętrz

**Status:** oczekuje na T3  
**Zależności:** T3  
**Pliki:** `js/interiors.js`, `index.html`

Zakres:
- Deterministycznie rozmieścić pokoje i meble na podstawie `locationId` i `seed`.
- Zachować stały układ po ponownym wejściu.
- Ograniczyć liczbę wariantów do kilku czytelnych schematów.
- Nie generować przejść zablokowanych przez meble.

Definicja ukończenia:
- Ten sam dom zawsze wygląda tak samo.
- Różne domy mogą mieć inny układ.
- Każdy układ da się przejść.

### T5 — Przeszukiwanie mebli i ekwipunek

**Status:** oczekuje na T3  
**Zależności:** T3  
**Pliki:** `index.html`, opcjonalnie `js/inventory.js`

Zakres:
- Dodać interakcję z wybranymi meblami.
- Dodać prosty ekwipunek: konserwy, woda, bandaże.
- Zasoby są ograniczone i nie respawnują się.
- Po przeszukaniu mebel zmienia stan.
- Pokazać krótki komunikat zamiast pełnego panelu.

Definicja ukończenia:
- Gracz może przeszukać mebel i coś znaleźć.
- Ten sam mebel nie daje zasobów w nieskończoność.
- Ekwipunek jest widoczny w prosty sposób.
- Interakcja działa z klawiatury i dotyku.

## Kolejność pracy

1. T1 — wejście i wyjście z domu.
2. T2 — stan lokacji i pozycja powrotu.
3. T3 — statyczne wnętrze z pięciu pokoi.
4. T4 — proceduralny układ wnętrz.
5. T5 — przeszukiwanie i ekwipunek.

T3 i T5 mogą być rozwijane równolegle tylko po ustaleniu wspólnego formatu danych mebli. Do tego czasu nie uruchamiaj ich w dwóch czatach jednocześnie.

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
