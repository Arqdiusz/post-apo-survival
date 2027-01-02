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

## 2. Sześć Żelaznych Reguł Świata V2

### Reguła 1 — Wielka Pustka (~80–85% mapy) i efekt „dzikiej krainy” (jak australijski Outback)
- Większość podróży to ogromna, pusta przestrzeń: cisza, szosa, wiatr, lasy, rzeka, opuszczone pola i dzika przyroda.
- **Pojedyncze POI są rzadkie** (średnio **1 dopieszczony punkt na makro-strefę `2×2` lub `3×3` chunków**).
- **Wioski / małe osady są bardzo rzadkie** (jak miejscowości na australijskim Outbacku — np. **1 mała wioska raz na makro-strefę `6×6`–`8×8` chunków** na dużym skrzyżowaniu szosy). Składają się z 3–6 budynków (np. sklepik/stacja, warsztat, 2–3 domy z wejściem `[E]`, parking z porzuconymi autami, latarnie, ogrodzenia) i stanowią prawdziwe punkty orientacyjne podróży.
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
| **Mała wioska (3–6 budynków)** | Duże skrzyżowanie szosy z drogą boczną, utwardzony placyk/parking | Nigdy w gęstym lesie ani bez skrzyżowania |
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
- **Drogi boczne / szutrowe:** częstsze, logiczne odnogi prowadzące przez lasy, nad wodę lub w stronę dalekich farm i wiosek.
- **Zjazdy i dukty:** krótkie dojazdy łączące drogę z każdym prefabem POI (dlatego gracz od razu widzi: *„o, zjazd w bok — tam coś może być”*).

### Reguła 5 — Dwa stany obiektów (Przed / Po) + Znaczniki zmysłowe także za dnia
- **Stan PRZED i PO przeszukaniu:**
  - Skrzynki, sterty śmieci, powalone drzewa, wraki i kontenery muszą mieć **czytelny stan wizualny po przeszukaniu** (np. otwarta/pusta skrzynia, znikające luźne szczapy/gałęzie lub przygaszony kontur bez refleksów), żeby gracz bez wahania widział, co już sprawdził.
  - Drobne punkty (np. luźna skrzynka na poboczu, gałęzie/powalony konar) po zebraniu mogą zostawiać jedynie płaski ślad/pień bez kolizji albo znikać z mapy.
- **Znaczniki zmysłowe podczas normalnego marszu (dzień + mgła/noc):**
  - W nocy i gęstej mgle działają mocno (od `v0.5.23` gwiazdki bez podpisów, podpis ma tylko woda: *szum*).
  - **W normalny dzień** pojawiają się również w **subtelniejszej, lżejszej formie** (mniejsza przezroczystość, krótki puls na krawędzi kadru) jako naturalna wskazówka kierunku bez minimapy: np. *szum wody* (rzeka/staw w pobliżu), *skrzypi blacha* (farma/szopa za lasem), *szelest* (zwierzyna/las). Gracz sam decyduje, czy zejść z drogi.

### Reguła 6 — „Odmiana Świata” po przeczekaniu anomalii w schronieniu (`worldCondition`)
Zamiast sztucznego kontynentu z góry podzielonego na sztywne krainy („śnieg na północy, pustynia na wschodzie”), świat ma **swobodną geografię i nieprzewidywalny klimat po Sprawdzeniu**:
- Rzadko i nieprzewidywalnie — **wyłącznie wtedy, gdy rodzina przeczeka silną anomalię pogodową w schronieniu (nocleg / długi postój w domu)** — stan krajobrazu na zewnątrz może ulec nagłej **Odmianie Świata (`worldCondition`)**:
  - `normal` — bazowa preria / zgaszona zieleń i brązy,
  - `snow` — **Śnieg / Mroźna biel** (po zamieci / mroźnym froncie: zasypane pola i dachy, białe korony drzew, zimno szybciej zbija ciepło),
  - `flooded` — **Podtopienia / Mokradła** (po MEGA ulewie: podniesiony poziom wód, rozlane rzeki i obniżenia terenu, błoto spowalniające marsz),
  - `scorched` — **Spalona ziemia / Popiół** (po burzy / fali gorąca: czarno-szary popiół, sczerniałe kikuty drzew, latający popiół, większe pragnienie).
- **Kluczowa zaleta:** geografia (dom, z którego wychodzisz, droga, rzeka, sąsiedni las) zostaje **ta sama** — gracz naprawdę widzi znajome miejsce, które przez noc zmieniło się nie do poznania! Odmiana nie zachodzi co chwilę (rzadkie, zapadające w pamięć przeżycie) i po kolejnych dniach/frontach może ustąpić lub przejść w inny stan.

---

## 3. Architektura techniczna (jak to poukładać w kodzie)

Zamiast ładować wszystko do jednego gigantycznego pliku `js/world.js`, rozdzielamy odpowiedzialności na czyste, małe moduły:

1. **`js/worldGeo.js` (nowy, czysty moduł matematyki geografii — zero Canvas):**
   - `getBiomeAt(seed, wx, wy)` → wagi `{ field, forest, meadow, wetland }` (płynne, deterministyczne, zero szwów).
   - `getWaterAt(seed, wx, wy, waterLevelOffset)` → `{ isWater, depth, isBank, isFord, isBridge, riverCenterX/Y }` (parametr `waterLevelOffset` podnosi poziom wody w stanie `flooded`!).
   - `getRoadNetworkAt(seed, wx, wy)` → szosa główna + rozbudowana sieć dróg bocznych, skrzyżowań i zjazdów.
   - Dzięki temu **każdy moduł** (`world.js`, `poiPrefabs.js`, `wildlife.js`, `tests/smoke.mjs`) pyta jedno źródło prawdy o to, co jest w punkcie `(wx, wy)`.
2. **`js/poiPrefabs.js` (nowy, kompozycyjny generator niepowtarzalnych POI — zero generatora terenu):**
   - **Nie sztywne klocki, lecz system kompozycyjny (gramatyka slotów):** każdy archetyp POI (Farma, Wioska, Zatoczka, Szopa, Zdarzenie drogowe) składa się z **modułowych slotów**, które deterministycznie dobierają wariant budynku (kolor dachu, rozmiar, orientacja/odbicie względem drogi), opcjonalne przybudówki (stodoła / silos / wiata / garaż), unikalny wzór wyrw w ogrodzeniu oraz 0–3 rekwizyty kontekstowe. Dzięki temu **dwie farmy ani dwie wioski nie wyglądają tak samo**.
   - **Dwupoziomowy makro-alokator:**
     - poziom `2×2` / `3×3` chunków: rzadkie pojedyncze POI (`roadside_truck`, `car_trailer`, `roadside_yard`, `lone_shed`, `full_farm`, `fallen_log` w lesie),
     - poziom `6×6` / `8×8` chunków: bardzo rzadka **mała wioska (`outback_village`)** przy dużym skrzyżowaniu (3–6 budynków, w tym 2–3 z wejściem `[E]`, parking z wrakami, latarnie).
   - Każdy obiekt przeszukiwalny ma flagę/renderer dla stanu `searched = false` vs `searched = true` (oraz `hideWhenSearched` dla drobnych punktów).
3. **`js/world.js` (rendering terenu, lasów, wody, płotów, warstwa `worldCondition` i cache chunków):**
   - Rysuje pixel art `Bayer 4×4` korzystając z `js/worldGeo.js` i aktywnej palety `worldCondition` (`normal` / `snow` / `flooded` / `scorched`). Przy zmianie `worldCondition` podczas pobytu w schronieniu `ChunkManager.invalidateAll()` przerysowuje widoczne chunki przed wyjściem rodziny na zewnątrz.
   - Zachowuje pełną kompatybilność chunku startowego `(0,0)` (ranczo).
4. **`js/weather.js` + `js/game.js` + `js/save.js`:**
   - Delikatny tryb dzienny dla `renderDarknessSensoryCues` (`mode: 'day' | 'low_vis'`, w tym *szum wody* przy rzece/stawie).
   - Zapisywanie aktualnego `worldCondition` w `js/save.js`.

---

## 4. Plan wdrożenia — 7 małych, bezpiecznych etapów (żeby nie oszaleć!)

Każdy etap dotyka **1–2 plików**, kończy się testem `node tests/smoke.mjs` + podglądem w przeglądarce i osobnym commitem na `main`:

| Etap | Nazwa | Główne pliki | Co dokładnie robimy | Jak sprawdzamy („Done”) |
|---|---|---|---|---|
| **W2.0** *(przyspieszacz testów)* | **Klikanie obiektów + Panel Testowy (Dev)** | `js/game.js`, `js/hud.js` | **UKOŃCZONY (`v0.5.2`).** Klikanie podświetlonych obiektów + Panel Testowy w Menu `☰` | Zrobione |
| **W2.1** | **Makro-geografia: prawdziwe Lasy + Woda (rzeki i stawy)** | `js/worldGeo.js`, `js/world.js` | **UKOŃCZONY (`v0.5.3`).** Prawdziwe lasy ze ściółką, rzeki, stawy, mosty, brody, kolizja wody, 4-kierunkowe skoki Dev i działająca pogoda Dev | Zrobione |
| **W2.2** | **Więcej dróg + zniszczone ogrodzenia pól** | `js/world.js`, `js/game.js` | **UKOŃCZONY (`v0.5.4`).** Częstsze drogi boczne z rozwidleniami (przechodnie brody przez rzekę) + zniszczone ogrodzenia pól z celowymi wyrwami i powalonymi słupkami | Zrobione |
| **W2.3** | **Wielka Pustka + kompozycyjne POI i rzadkie Wioski** | `js/poiPrefabs.js`, `js/world.js`, `js/worldGeo.js` | **UKOŃCZONY (`v0.5.5`–`v0.5.6`).** Usunięto losowy spam z pól; dodano kompozycyjne Duże Farmy (wejście `[E]` + modułowa stodoła/silos/opał/podjazd), bardzo rzadkie Wioski Outbackowe (3–5 budynków), przydrożne trucki/przyczepy/zatoczki z kontenerem, szopy na skraju lasu i realistyczne powalone drzewa + naprawiono stawy na szosie, zalane drogi gruntowe oraz krzaki/słupy w wodzie | Zrobione |
| **W2.4** | **Dwa stany wizualne obiektów (Przed / Po przeszukaniu)** | `js/searchedLook.js`, `js/interiors.js`, `js/game.js` | **UKOŃCZONY (`v0.5.8`).** Otwarte i puste wraki, kontenery, skrzynie, szopy, silos i meble; zebrane drewno znika razem z kolizją; stan pamiętany po `F5` | Zrobione |
| **W2.4b** *(życzenie Arka, 2026-12-31)* | **Generator pomieszczeń i budynków w silniku gry** | `js/interiorPlan.js`, `js/interiors.js`, `js/buildings.js`, `js/poiPrefabs.js` | **UKOŃCZONY (`v0.5.9`).** Od 2 do 8 pokoi, z korytarzem lub bez; 4 rodzaje dachów, chatki, długie domy, przybudówki; wnętrze wynika z bryły domu; stare zapisy zachowują dawne układy | Zrobione |
| **W2.4c** *(życzenie Arka, 2026-12-31)* | **Odmiany mebli, piętra, poddasza i piwnice** | `js/furniture.js`, `js/interiorPlan.js`, `js/interiors.js`, `js/buildings.js` | **UKOŃCZONY (`v0.5.10`).** 3 kształty i 5 wykończeń mebli, krótsze i przetarte chodniki, kondygnacje widoczne z zewnątrz, część wejść zablokowana | Zrobione |
| **W2.4d** *(życzenie Arka, 2026-12-31)* | **Trudne wejścia: łom i ciasne przejścia dla dziecka** | `js/interactions.js`, `js/inventory.js` | **UKOŃCZONY (`v0.5.13`).** Łom od początku gry, szczeliny dla Dziecka z przestrogą Matki, zapis tylko przy odpoczynku pod dachem, „Zły sen” zostawia znany świat i losuje resztę, bilans jedzenia i wody | Zrobione |
| **W2.5** | **Głębszy mrok bez latarki + gwiazdki zmysłowe i „szum” rzeki** | `js/weather.js`, `js/game.js` | **UKOŃCZONY (`v0.5.23`–`v0.5.24`).** Bardzo ciemna noc i MEGA ulewa (ciasny, ciemny pierścień wokół rodziny — realna widoczność daje dopiero latarka/pochodnia); rezygnacja z napisu „trzask” we mgle na rzecz dyskretnych **gwiazdek/iskiereczek** (także w nocy i za dnia); napis **„szum”** zarezerwowany dla rzeki/wody | Bez latarki w nocy/ulewie ledwo widać pod nogi; gwiazdki subtelnie sygnalizują kierunek POI, a „szum” prowadzi do rzeki |
| **W2.6** | **Odmiana Świata po schronieniu (`snow` / `flooded` / `scorched`)** | `js/world.js`, `js/worldGeo.js`, `js/weather.js`, `js/save.js` | **CZĘŚCIOWO:** podtopienia (`v0.5.27`) i śnieg (`v0.5.29`) są w grze, zostaje spalona ziemia (krok 9 w §4.3). Rzadka, niespodziewana zmiana `worldCondition` po przeczekaniu silnego frontu w domu (śnieg, podtopienia z wyższym poziomem wody, spalona ziemia z popiołem) + zapis stanu w `save.js` + przełącznik w Panelu Testowym | Wychodzisz rano ze znanego domu — ten sam teren, ale pod śniegiem / pod wodą / w popiele; działa po `F5` |

### 4.1. Pomysły i poprawki dopisane do wdrożenia po `W2.3` (w kolejce UX / Nawigacja / Klimat)
- **(Zrobione w `v0.5.27`, poza wyrwami w asfalcie)** **Zalewanie dróg i domów przez jeziora / anomalie (poprawka efektu „rozcinania jeziora” z `v0.5.6`):**
  - **NIE wycinać prostego korytarza z jeziora wzdłuż szosy** (usuwa to sztuczny „efekt Mojżesza”, gdzie droga z polami rozcina jezioro na dwie proste połówki — obecnie `smoothstep(55, 145, distMainRoad)` w `js/worldGeo.js`).
  - Zamiast tego **jezioro / wylew naturalnie zalewa główną szosę i pobliskie domy** (na płyciźnie droga jest widoczna pod wodą i przechodnia; w głębszej wodzie urywa się i wyłania dopiero na drugim brzegu — jak w przypadku dróg gruntowych, plus rzadkie wyrwy/zapadliska w asfalcie).
  - **Podtopione domy** (stojące na skraju zalania / w płytkiej wodzie) **można przeszukać**, ale **nie nadają się na schronisko / nocleg** (odmowa noclegu z komunikatem o wodzie w środku).
  - `blendPoiGround` w `js/world.js` nie może malować żwirowych padów po pikselach wody (`waterSigned > 0`).
- **Szopy jako kryjówki: zrobione w `v0.5.16`**: zbliżenie na budynek i menu, bez wnętrza (decyzja Arka). Losowe zdarzenia podczas postoju w drodze działają od `v0.5.26`.
- **Rysowana na bieżąco odręczna Mapa / Szkic podróży** (zakładka w `Plecak [Tab]`, bez minimapy z ikonami na HUD): odkrywa w trakcie marszu przebytą szosę, rzeki, ranczo `(0,0)` i napotkane farmy/wioski, żeby gracz nigdy nie czuł się bezradnie zagubiony szukając odwiedzonej farmy.
- **Opisy aktywnych statusów i ogólny stan / morale rodziny** w zakładce `Rodzina` w `Plecak [Tab]` (każdy status typu `Zmoknięci` / `Ciężki plecak` ma krótki opis wpływu na grupę + ogólne, jakościowe morale/kondycja rodziny).

### 4.2. Co z raportów już działa, a co zostało

Spis wszystkich raportów: [`docs/README.md`](README.md). Raport jest propozycją, nie zleceniem; to, co zostało, wdrażamy dopiero z kolejki w §4.3.

### 4.3. Plan od `v0.5.35`

Stan na `v0.5.131`. Co już weszło, wersja po wersji: `GAME_RULES.md` §4. Każdy krok to osobna mała wersja, jeden wątek. Kolejność jest propozycją, Arek może ją zmienić. „Decyzja” odsyła do listy niżej.

| Krok | Co robimy | Po co | Decyzja |
|---|---|---|---|
| ~~**1. Pomoc w testach**~~ | Losowane scenariusze z numerem (`v0.5.36`) | Arek testuje od Nowego Roku | zgoda |
| **1a. Wygląd interfejsu** | Został „Przy rodzinie” z panelem bocznym (`v0.5.43`), pozostałe usunięte | Arek: wygląd jest unikatowy | gotowe |
| ~~**1b. Scena upływu czasu**~~ | Postój, posiłek, gotowanie i sen (`v0.5.48`) | Arek: czas ma płynąć na oczach gracza | gotowe |
| **1c. Ruch światła** | Okna i księżyc (`v0.5.49`), cienie za słońcem, barwy dnia i chmury (`v0.5.53`). Rosa, mgiełka, ptaki wieczorem i świetliki (`v0.5.54`) | Arek: „musimy czuć, że natura jest obok nas, czas płynie” | gotowe |
| ~~**1d. Pytania Dziecka**~~ | `v0.5.50` | Życzenie Arka | gotowe |
| ~~**1e. Łuk i polowanie**~~ | `v0.5.51`, razem z łomem i nożem w Sprzęcie. Jeden przedmiot fabularny, „Poluj” po dotknięciu zwierzęcia, rosnąca wprawa; najmniejszy zakres | Pomysł Arka | gotowe |
| ~~**1f. Uwagi Arka z gry**~~ | Szafki ścienne (`v0.5.52`), przycisk czynności przy joysticku (`v0.5.55`), usterki agregatów (`v0.5.56`), tylko poziom i czarny teren (`v0.5.57`), rzeczy w sensownych miejscach (`v0.5.58`), jeden „Postój” w szopie (`v0.5.65`), schody tylko po kliknięciu (`v0.5.68`), latarka i pochodnia pod „rodzina” (`v0.5.70`) | Uwagi z gry na telefonie | gotowe |
| ~~**1g. Początek gry**~~ | Łuk po drodze i lekcja polowania (`v0.5.59`), Dziecko w aucie i zawalonej szopie (`v0.5.60`), zrujnowane szopy, odgruzowanie i wygięty łom (`v0.5.61`) | Życzenia Arka | gotowe |
| ~~**1h. Statusy i zmienny los**~~ | Bez liczb skutków, wahania zmęczenia i potrzeb (`v0.5.63`) | Arek: gracz nie jest niewolnikiem liczb | gotowe |
| **1i. Domy i wnętrza** | Układy domów (`v0.5.62`), sklepik (`v0.5.64`), meble, dachy i skarpy od nowa (`v0.5.66`), meble frontem do pokoju (`v0.5.70`). Zostały: wyposażenie piwnic i strychów w nowym stylu, ślady domowników (`HOUSE_LAYOUT_SPEC.md` §8). Rozmiary dużych pokoi na razie zostają (Arek) | Arek: jakość jak w dużym studiu | w toku |
| ~~**1j. Pogoda w nocy**~~ | Wyczuwanie ciepłej nocy i załamania we śnie (`v0.5.67`) | Pomysł Arka | gotowe |
| **1k. Fabuła, dialogi i teksty** | Powód przy każdym wejściu Dziecka, teksty zgodne z rzeczą na mapie (`v0.5.69`) oraz z miejscem i pogodą (`v0.5.71`), podpowiedzi sterowania osobno od kwestii (`v0.5.73`, `v0.5.74`), teksty pierwszego wieczoru (`v0.5.83`), przegląd tekstów postoju (`v0.5.110`), samotnej wyprawy (`v0.5.112`), wilka (`v0.5.114`), wyjścia po Opał (`v0.5.122`), posiłków (`v0.5.124`), opowieści przy prądzie (`v0.5.126`) i opisów Opału (`v0.5.130`). Dalej: uwagi Arka z gry | Arek: dorosły wybiłby szybę albo rozwalił kanapę | w toku |
| ~~**1l. Czołówka ARQDIUSZ**~~ | Animowane logo twórcy na białym tle w czasie wczytywania (`v0.5.84`). Zostało: dźwięk, jeśli Arek zechce (przeglądarka blokuje go do pierwszego dotknięcia) | Życzenie Arka, wygląd zaakceptowany | gotowe |
| **2. Las, część 3** | Osłona od wiatru i deszczu, szybsza ścieżka, wolniejszy młodnik i podmokły, wiatrołomy z Opałem. Ścięte drzewo znika („Porąb” tylko z siekierą w ręku jest od `v0.5.80`) | Las ma już ryzyko, brakuje mu nagrody | — |
| **3. Poprawki z testów** | Paczka uwag Arka, w tym bilans Leków i Opału po śniegu i urazach | Sprawdzić, czy da się przeżyć | — |
| **4. Wyrwy w drogach (`T3`)** | Po podtopieniach i burzach wyrwa w szosie lub drodze, zawsze z obejściem do ok. 40 s, najwyżej 12 w okolicy | Pomysł Arka: naturalne blokady | D2 |
| **5. Szkic mapy podróży** | Odręczna mapa w panelu: przebyta droga, rzeki, lasy, odwiedzone miejsca. Bez ikon na ekranie gry | Przy obejściach i lasach łatwo się zgubić | — |
| **6. Ślady po pogodzie** | Skrytka po opadnięciu wody, tropy zwierząt na śniegu | Zła pogoda zostawia też coś dobrego | D3 |
| **7. Dźwięk** | Wiatr z kodu, głośność i wyciszenie są w grze (`v0.5.72`). Kroki na dworze (`v0.5.75`) i w domu (`v0.5.78`), drzwi i deszcz (`v0.5.76`), szuflady (`v0.5.79`) też. Muzyka co jakiś czas od `v0.5.77`; w repo leżą tylko przerobione wersje utworów (decyzja Arka). Dalej blacha na wietrze (z kodu). Licencje sprawdzone 2027-01-01. **ElevenLabs:** Arek ma darmowe konto, a ono nie daje licencji komercyjnej i wymaga podpisu; tego, co powstało przed wykupieniem planu, nie wolno użyć komercyjnie także później. Efektów nie wolno też udostępniać jako osobnych plików, a repo jest publiczne. **Pixabay:** za darmo, także w grze zarobkowej, bez podpisu, ale nie jako osobne pliki; przy każdym utworze sprawdzić znacznik „Content ID” (zgłoszenia na YouTube) i „AI generated”. **Stable Audio 3.0 Small SFX:** efekty z opisu, które Arek robi na oficjalnej stronie pokazowej; należą do nas, a przy sprzedaży gry trzeba się za darmo zarejestrować na stability.ai/community-license (do 1 mln USD przychodu). Pliki i autorzy: `CREDITS.md` | Muzyka tylko co jakiś czas (Arek), cisza i wiatr są podstawą | w toku |
| **8. Wąwozy i przepaście (`T4`)** | Rzadkie, z mostkiem albo obejściem; widok z góry dopisuje mapę | Domyka rzeźbę terenu | — |
| **9. Spalona ziemia** | Trzecia odmiana świata po suchej burzy | Domyka `W2.6` | — |
| **10. Wilk** | **W grze od `v0.5.113`, wspólny plan rodziny na turę.** Pierwsze spotkanie turowe z jednym zwierzęciem (`ANIMAL_ENCOUNTER_SPEC.md`, `WOLF_FIGHT_SPEC.md`). **Arek 2027-01-02:** odstraszanie najpierw, walka to ostateczność, w turze bierze udział cała rodzina, wilk może być samotny. Broń palna później | Nowy rodzaj napięcia | zrobione, czeka na ocenę Arka |
| **10a. Ciężka kontuzja** | **W grze od `v0.5.111`: skręcona noga rodzica, wyprawa jako scena z wyborem, nikt na niej nie ginie.** Pomysł Arka z 2027-01-01: po groźnym zdarzeniu rodzina zostaje 2–3 dni w domu, na poszukiwania wychodzi sam Ojciec, a gdy to on jest ranny, Matka. Postój, opieka i rany są już w raportach (`docs/README.md`), a raport o całości to `SERIOUS_INJURY_SPEC.md`. **Arek 2027-01-01: złamane żebro to za dużo, na początek skręcona noga, słabszy uraz.** W grze jest już lekka „skręcona kostka” z lasu (12–24 h, da się iść), więc propozycja musi powiedzieć, czym ta się różni: trzeba zostać w domu. Do decyzji: scena wyprawy czy chodzenie po mapie, czy ktoś może zginąć, czy dotyczy Dziecka | Pierwsza duża stawka w grze | zrobione, czeka na ocenę Arka |
| **10b. Małe misje** | Pomysł Arka z 2027-01-01: co jakiś czas zdarzenie z celem, np. zimowe ubrania się przecierają, rodzina szuka materiału przy zwykłym przeszukiwaniu i naprawia je w domu. Bez nowego zasobu. Raport `docs/QUESTS_SPEC.md`. Od `v0.5.96` w grze jest 12 misji (`js/missions.js`, `MISSION_LIST`): ubrania, sprzęt i dom, wszystkie z raportu. Zostały warianty tekstów od pogody i miejsca | Ocena częstości i kar przez Arka | częściowo |
| **10c. Wspólny czas** | W grze od `v0.5.101`, czeka na ocenę. Pomysł Arka z 2027-01-02: Piosenka 30 min, Gra w karty 1 h, Czytanie książki 1,5 h (po znalezieniu książki, bez nowej pozycji w zasobach), Opowieść przy ogniu 2 h i 1 Opał | Wypełnia czas przed snem na postoju i daje nastrojowi odczuwalny skutek | — |
| **10d. Gitara** | W grze od `v0.5.125`, czeka na ocenę. Prośba Arka z 2027-01-02: Ojciec był muzykiem, gitara jako przedmiot, sam instrument bez śpiewu. Gra utwór przysłany przez Arka | Daje Postojowi własną chwilę i dźwięk | Ocena brzmienia w grze |
| **10e. Demo i zajawka** | Od `v0.5.125`, czekają na ocenę. Arek wgrał demo na itch.io; od `v0.5.127` ma widoczny przycisk pełnego ekranu, a od `v0.5.128` wypełnia całe okno na komputerze. Arek wybrał pierwszą dobę (15–20 min) i zajawkę 10–15 s z muzyką | Można pokazać grę innym | Przejście demo na prawdziwym telefonie, podmiana paczki na itch.io (`DEMO_I_ZAJAWKA.md`) |
| **11. Pojazdy** | Pierwszy sprawny pojazd (`VEHICLES_SPEC.md`), po przeliczeniu Paliwa | Drugi cel dla Paliwa | D5 |

Nowe zapytania do Perplexity będą potrzebne przed krokiem 5 (mapa), przed bilansem w kroku 3 . Pozostałe kroki mają raporty.

**Czeka na ocenę Arka w grze**

- Płynność czołówki na telefonie (`v0.5.84`).
- Teksty przy wejściach Dziecka: zgniecione auto, bagażnik, szopy, szczeliny (`v0.5.69`).
- Nowe wnętrza, domy i skarpy na telefonie (`v0.5.66`), układy domów (`v0.5.62`).
- Czy ciepłe noce nie trafiają się za rzadko albo za często (`v0.5.67`).
- Zmęczenie i zmienny los (`v0.5.61`, `v0.5.63`): czy nie jest za ciężko albo za lekko.
- Czy czarny teren po powrocie z innej aplikacji zniknął (`v0.5.57`), płynność lekcji polowania, widoczność rosy i świetlików.
- Czy rozmowa z Dzieckiem ma dawać +1 morale (`CHILD_QUESTIONS_SPEC.md`).

**Decyzje dla Arka**

| Nr | Pytanie | Rekomendacja |
|---|---|---|
| D1–D3 | Losowane scenariusze, trwałe wyrwy z obejściem, sen na suchym piętrze zalanego domu | **Zgoda Arka 2026-12-31** (sen w `v0.5.35`, scenariusze w `v0.5.36`) |
| D4 | Przed wilkiem: czy przegrana to „Zły sen”, czy wilk może zginąć, czy Dziecko może zostać ranne, czy lis jest tylko znajomym? | „Zły sen”; wilk nie ginie, tylko odchodzi; Dziecko może zostać ranne, ale nie ginie; lis tylko znajomym |
| D5 | Czy pierwszy pojazd to stary diesel pod plandeką, bez śladów niedawnych ludzi? | Tak |
| D6 | Czy podróż ma cel, czy to sandbox? | Bez pośpiechu, ale przed `v0.6.0` |
| D7 | Czy w grze pojawią się kiedyś ludzie? | Na razie nie |

**Życzenia Arka do utrzymania:** domy i wnętrza mają się różnić układem; meble podobne, ale nie identyczne; piętra, poddasza i piwnice, nie zawsze dostępne, czasem tylko dla Dziecka albo po użyciu łomu; chodnik w korytarzu zostaje; domy są dawno splądrowane, więc łupu jest mało, za to nieotwarta piwnica może być nietknięta; dom służy głównie jako schronienie; bez czarnych otworów na traktorze i silosie; po kliknięciu rodzina sama znajduje drogę; zapis tylko przy odpoczynku pod dachem; po „Złym śnie” znany świat zostaje, a odkryty we śnie znika; łom od początku; ma być trudniej, ale da się przeżyć.

**Panel zarządzania (życzenie Arka, 2026-12-31, wdrożone w `v0.5.19`):** panel zamiast „Plecaka”, wejście obok zasobów lub przy menu, może sama ikona. W Postoju kolejno: odpoczynek, gotowanie Matki, Ojciec z siekierą i latarką. Wszystko bardzo małe. Opis zasobu dopiero po kliknięciu, bez „i”. Ogólny status rodziny, np. morale.

### Kierunek od 2027-01-02: pogoda jako główna trudność

Arek: core gry jest świetny, czas dopieszczać konkrety. Dziś pogoda prawie tylko chłodzi i spowalnia (upał wyłącznie zmniejsza marznięcie). Raporty są od 2027-01-02: `WEATHER_DIFFICULTY_SPEC.md` i `VISUAL_EFFECTS_SPEC.md`. Zasady poniżej czekają na zgodę Arka.

| Co | Życzenie | Stan |
|---|---|---|
| Skutki pogody | Upał: pragnienie, cień, udar; silny wiatr, grad | upał w grze od `v0.5.105`, czeka na ocenę; wiatr i grad czekają na zgodę |
| Trzy poziomy trudności | Większe zużycie i częstsze zmęczenie; gra ma być trudniejsza przez zużycie, nie przez mniej znalezisk | w grze od `v0.5.105`, czeka na ocenę |
| Zimne domy | Gdy na dworze zimno, w domu i schronieniu trzeba palić; kominki, czasem zepsute | raport jest, czeka na zgodę |
| Pochodnie na ścianach | Oświetlenie domu bez agregatu, koszt Opał i Części (Arek, 2027-01-02) | w grze od `v0.5.107` |
| Nastrój, Dziecko i odpoczynek | Nastrój wpływa na marsz, zmęczenie i choroby; tempo bywa za szybkie dla Dziecka; postój trwa różnie i różnie pomaga, bez sztywnych 30 min (Arek, 2027-01-02) | w grze od `v0.5.108` |
| Zagrożenia w domach | Coś musi grozić w chatach | raport jest, czeka na zgodę |
| Dużo questów | „Dużo, dużo” | raport jest, czeka na zgodę |
| Efekty | Dopieszczone światło i pogoda; darmowe narzędzia z GitHuba i Hugging Face | raport jest: piszemy sami, bez bibliotek |
| Drobne poprawki | Dłuższe scenki, zbliżenie przy przeczuciu, wiatr z przerwami, ptaki, opowieść bez ognia | w grze od `v0.5.104`, czeka na ocenę |

Proponowana kolejność małych wersji: 1) poziomy trudności i upał z cieniem, 2) drganie powietrza, falowanie traw, grad, 3) przemoczenie i suszenie, 4) zimne domy, kominki i piece, 5) zagrożenia w domach, 6) misje z raportu po około dziesięć.

Zastrzeżenia do raportu: odejmowanie zdrowia liczbą wprost i zapas Wody na chustę trzeba sprawdzić z naszym bilansem; grad jest nowym rodzajem pogody, choć raport pisze, że nowych nie ma; posypywanie popiołem, wiadro i sznur byłyby nowymi zasobami, więc w misjach zostają tylko jako opis.

### 4.3b. Oprawa wizualna (Arek, 2027-01-02)

Arek: gracze, w których celuje gra, lubią prostą grafikę, doskonałą fabułę i nietypową zabawę światłem, teksturami i efektami. Główny wzór to Replaced. Raport: [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md), z porównaniem i kolejnością na końcu: mokry świat (w grze od `v0.5.115`), światło w domu (w grze od `v0.5.116`), burza nad polem (w grze od `v0.5.117`). Skutki gradu dla rodziny to osobna decyzja. Każdy krok po zgodzie Arka.

Wycinki gazet w domach są w grze od `v0.5.118`. Zwiastun to od 2027-01-02 krótka zajawka 15 s, nagrana z gry: [DEMO_I_ZAJAWKA.md](DEMO_I_ZAJAWKA.md).

**Zręczne unikanie w burzy (pomysł Arka, 2027-01-02).** Gdy grad, burza albo wichura złapie rodzinę na dworze, gracz widzi miejsce, w które zaraz uderzy duży grad, piorun albo urwana blacha czy sztacheta, i z niego ucieka (wzór: ARC Raiders). Po gradzie zostają ślady na ziemi. Raport: [STORM_DODGE_SPEC.md](STORM_DODGE_SPEC.md), z poprawkami liczb na końcu. Kolejność: duży grad ze śladami, blacha w wichurze, piorun. Wdrożenie po zgodzie Arka. Duży grad jest w grze od `v0.5.119`. Pomysły Arka czekające na propozycję i zgodę: grad niszczący schronienie, zejście do piwnicy, zdewastowany dom po gradzie, piecyk koza w piwnicy.

**Ciężki Opał i wyjście po niego (decyzja Arka, 2027-01-02).** Opał ma naprawdę ciążyć, bo zwykle da się go znaleźć w okolicy. Gdy pod dachem go zabraknie, po Opał idzie sam Ojciec albo Matka: krótka scena z czasem, wyborem i czasem zdarzeniem, na bazie samotnej wyprawy z `v0.5.111`, bez sterowania tą osobą (Arek wybrał mniejszą wersję). W grze od `v0.5.121`.

### 4.4. Raport przed większym krokiem

Najpierw przeszukujemy `docs/README.md` i `WORLD_GENERATION.md`. Dopiero gdy czegoś brakuje, przygotowujemy Arkowi gotowe zapytanie do Perplexity (wzór i zasady: `docs/RESEARCH_BRIEF.md`). Odpowiedź zapisujemy jako `docs/<TEMAT>_SPEC.md`, dopisujemy ją do `docs/README.md` i dopiero potem planujemy wdrożenie. Naprawy błędów i drobne zmiany nie wymagają raportu.

Kształt zapytania (Arek przypomniał 2027-01-02): pierwsza linia „[Post-Apo] temat: PLIK_SPEC.md”; lista plików z repozytorium do przeczytania (zawsze `docs/RESEARCH_BRIEF.md` i `docs/GAME_RULES.md`); „Nie powtarzaj tego, co tam jest”; około 6 pytań; najwyżej 3 strony; na końcu najmniejszy krok, 5 testów i najwyżej 3 decyzje.

### 4.5. `W2.4d`: czym raport różni się od kodu

Stan sprzed wdrożenia. W `v0.5.13` przyjęto rozwiązania z prawej kolumny, z wyjątkiem losowania blokad dla całego domu: nadal losowane są osobno. Wbrew raportowi szczelina może zabić Dziecko, bo tak zdecydował Arek.

| Raport | Kod w `v0.5.12` | Co zrobić przy wdrożeniu |
|---|---|---|
| Żadne przejście nie jest zablokowane na zawsze | Komunikat o zawalonych schodach mówi, że nie da się wejść; zablokowana kondygnacja nie ma wygenerowanego wnętrza | Zmienić komunikat i generować kondygnację także za blokadą; gdy się nie zmieści, usunąć przejście |
| Dom z jednym przejściem ma je zawsze otwarte, blokad jest 55–65% w domach z kilkoma | Każde przejście losowane osobno: 20% piętro, 30% poddasze, 30% piwnica | Losować blokady dla całego domu |
| Dom może mieć piętro i poddasze naraz | Poddasze powstaje tylko w domach bez piętra | Zostawić, bryła domu z zewnątrz tego nie pokazuje |
| Łomu może użyć też Matka, wolniej | Przykład `canUseBlocker` w raporcie zwraca tylko Ojca | Wybór osoby jak w obecnych zdarzeniach |
| Bez Części można próbować, ale z ryzykiem | Ten sam przykład odmawia bez Części | Przyjąć zasadę z tabeli |
| Porażka nie zabiera zdrowia | Tabela wspomina skręcenie nogi | Pominąć skręcenie, zostaje czas i zmęczenie |
| Przykład czyta `link.level` | Przejścia mają pole `to` | Użyć `to` |
| 2–5 jednostek łupu na każdej kondygnacji | Domy są splądrowane, zostaje około 30% schowków | Pełny łup tylko za wejściami, których nikt wcześniej nie otworzył |

### 4.6. Panel i zasady gry: czym raporty różnią się od kodu

Porównanie z kodem `v0.5.17`. Prawą kolumnę wdrożono w `v0.5.18`–`v0.5.21`, poza stosem zostawionych rzeczy i trudniejszą pogodą daleko od rancza.

| Raport | Kod i pomiary | Co zrobić przy wdrożeniu |
|---|---|---|
| Co najmniej 1 Jedzenie i 1 Woda na każde 2×2 ekrany | Na 2 kolejnych ekranach szosy wody nie ma w 263 z 360 odcinków. Dopełnienie każdego dałoby około +7 Wody i +7 Jedzenia na dobę, czyli ponad dwa razy więcej niż dziś | Gwarancja tylko dla jedzenia, na dłuższym odcinku, dobrana symulacją; wodę daje rzeka i staw |
| Łup spada z odległością do 78% | Średnio zostałoby 4,4 Jedzenia i 4,8 Wody przy potrzebie 3,3 i 5 | Nie zmniejszać łupu, trudność podnosić pogodą |
| Po 3 pustych pojemnikach następny daje Wodę | Gwarancja działa tylko na zewnątrz i daje losowy zasób | Zdecydować przy gwarancji minimum |
| Bez Wody nie da się odpocząć | Prawda także pod dachem, ale od `v0.5.18` wodę daje rzeka i staw | Bez zmian (decyzja Arka) |
| Status liczony z najsłabszej potrzeby, poziom „Zmęczenie” | Najniższa może być woda albo ciepło, więc słowo wprowadzałoby w błąd | Obok ogólnego słowa podać przyczynę, np. „Napięcie: Dziecko marznie” |
| `forcedRest` i ciężka choroba | Pola `forcedRest` nie ma; choroba ma etap `acute` | Użyć `acute` |
| Panel otwiera też przeciągnięcie od górnej krawędzi | Na Androidzie ten gest rozwija powiadomienia | Pominąć, wystarczy dotknięcie paska |
| `Tab` zamyka panel i zarazem przechodzi między przyciskami | Dziś `Tab` przełącza panel | `Tab` otwiera i zamyka, po panelu chodzą strzałki |
| Przestroga Matki przed szczeliną trwa 2 sekundy | Jest drugie potwierdzenie | Zostawić potwierdzenie |
| Zostawione rzeczy leżą na stosie | Zostawiony zasób znika | Osobna, późniejsza zmiana |
| Nie wiadomo, co zabiera „Zły sen” | Wraca cały stan z ostatniego odpoczynku, także zapasy; znany świat zostaje | Bez zmian |

Odnośniki `[web:…]` w `GAME_RULES_SPEC.md` nie mają adresów, więc źródeł nie dało się sprawdzić.

---

## 5. Kontrakt dla zewnętrznych programistów i agentów AI

Jeśli nad którymkolwiek etapem `W2.x` będzie pracował inny agent (np. Claude) lub programista:
1. **Nie przepisuj wszystkiego naraz** — realizuj dokładnie **jeden etap z tabeli powyżej** na jedną paczkę zmian.
2. **Nie łam rancza `(0,0)`** — strefa startowa `0..960 × 0..540` musi pozostać spójna z nowymi biomami (gładkie przejście na wszystkich 4 granicach).
3. **Zero `Math.random()`** — wyłącznie deterministyczne funkcje haszujące / `mulberry32` oparte o `WORLD_CONFIG.seed` i współrzędne świata.
4. **Każdy nowy prefab POI musi przejść automatyczny test reguł przyczynowych** (dodany w `tests/smoke.mjs` na etapie `W2.3`).
5. **Po każdym etapie:** `node tests/smoke.mjs` + podgląd w przeglądarce Desktop (`1280×720`) i Mobile (`390×844`) + aktualizacja dokumentów według `AGENTS.md` („Dokumentacja zawsze na bieżąco”).
