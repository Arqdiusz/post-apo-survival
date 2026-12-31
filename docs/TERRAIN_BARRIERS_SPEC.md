# TERRAIN_BARRIERS_SPEC — rzeźba terenu i wyrwy

Raport dotyczy warstwy świata i nawigacji, nie wnętrz. Zakłada obecny rendering `960×540`, deterministyczne chunki, prędkość rodziny `28 px/s` i zasadę, że każdą blokadę da się obejść.

## 1. Rodzaje rzeźby i kolejność wdrożenia

Najpierw łagodne wzniesienia, potem skarpa. Dopiero po sprawdzeniu gwarancji przejścia dodawać wąwozy i przepaście. Wszystkie blokady są **skończonymi formami**, nigdy zamkniętymi pierścieniami wokół rodziny.

| Typ | Działanie | Wygląd | Kiedy dodać |
|---|---|---|---|
| Łagodne wzniesienie | Spowalnia do 80%; brak kolizji | Jaśniejszy płaskowyż, delikatny kontur | Etap T1 |
| Stroma skarpa | Blokuje od strony urwiska; szczyt dostępny łagodniejszym zboczem lub rampą | Jasna górna krawędź, ciemna ściana, cień | Etap T2 |
| Wąwóz | Nieprzechodny; długi, wąski i kręty | Dwie ciemne krawędzie, dno w półcieniu | Etap T3 |
| Przepaść | Nieprzechodna, bez dna | Prawie czarna plama, poszarpana jasna krawędź | Etap T4 |

Częstotliwość liczona na makrokomórkę `4×4` chunki, czyli obszar `3840×2160 px`:

| Forma | Częstotliwość | Długość | Uwagi |
|---|---:|---:|---|
| Łagodne wzniesienie | 1 na `2×2` chunki, 50% komórek | 300–900 px | Może nachodzić na pola i las |
| Skarpa | 1 na `4×4`, 45% komórek | 320–600 px | Maksymalnie jedna duża blokada na komórkę |
| Wąwóz | 1 na `6×6`, 25% komórek | 260–480 px | Zawsze z obejściem przy obu końcach |
| Przepaść | 1 na `8×8`, 12% komórek | 180–360 px | Najrzadsza, najbardziej zapadająca w pamięć |

W jednej makrokomórce obowiązuje priorytet: przepaść → wąwóz → skarpa. Nie kumulujemy dwóch dużych blokad w tym samym miejscu, bo świat ma pozostać pusty, a nie stać się labiryntem.

## 2. Czytelność wysokości na telefonie

Najważniejsza zasada: **wysokość niesie kolor płaskowyżu, nie wysoka ściana**. Przy rzucie około 80° i pixel arcie ściana ma tylko kilka pikseli wysokości, a na ekranie `390×844` obraz jest dodatkowo zmniejszany. Dlatego kontur musi mieć 3–4 px, a różnica wypełnień musi być widoczna z odległości kilku ekranów.

| Warstwa | Tani sposób rysowania | Koszt |
|---|---|---|
| Płaskowyż | Wypełnienie terenu rozjaśnione o 8–10% | Gotowy kolor w palecie chunku |
| Zbocze | Pas 12–24 px z ditheringiem `Bayer 4×4` | Rysowane raz do bufora chunku |
| Górna krawędź | 4 px jasnego rims, tylko od strony światła | Jeden prosty polygon |
| Cień urwiska | 5–6 px ciemnego pasa przesuniętego na południowy wschód | Jeden polygon na chunk |
| Ściana | 1 px pionowe kreski co 4 px, wyłącznie w pasie 8 px | Cache razem z chunkiem |
| Kontur wzniesienia | Przerywana linia 1 px co 12–16 px | Tylko na łagodnych zboczach |

Zasady czytelności:

- Skarpa i przepaść mają **ciągłą, jasną krawędź** od góry i ciemny spód.
- Łagodne zbocze ma krawędź **przerywaną**, żeby wyglądało na przechodnie.
- Nie rysujemy ciemnej obwódki dookoła całego wzgórza. To sugeruje przeszkodę i myli gracza.
- Cień zawsze pada w tę samą stronę co cienie budynków i drzew.
- Kolor nigdy nie jest jedynym nośnikiem informacji: ciągła linia = blokada, przerywana = spowolnienie.

## 3. Generowanie bez szwów i układ dróg

Każda forma ma globalny identyfikator `bar:<macroX>:<macroY>:<slot>`. Chunk pobiera formy z własnej makrokomórki i z marginesem jednej komórki w każdą stronę. Dzięki temu skarpa przechodząca przez granicę `x = 960` jest liczona z tych samych punktów po obu stronach.

```js
const BARRIER = Object.freeze({
  macroW: 3840,
  macroH: 2160,
  maxLength: 600,
  endFade: 80,
  minEndClearance: 40,
  scarpWidth: 28,
  ravineWidth: 42,
  chasmWidth: 68,
  roadClearance: 96,
  poiClearance: 120
});
```

Forma to skończona polilinia złożona z 3–7 punktów. Oba końce schodzą łagodnie do terenu w promieniu `80 px`, więc nie kończą się ścianą. To konstrukcyjnie gwarantuje, że można je obejść.

Relacje z siecią drogową:

| Element | Zasada |
|---|---|
| Szosa główna | Przechodzi przez **przełęcz** albo **wykop** o szerokości `96 px`; nigdy przez serpentynę |
| Droga boczna | Może wspinać się serpentyną, maksymalnie dwa zakręty i `200 px` dodatkowej trasy |
| Rzeka | Most pozostaje na szosie, bród na drodze gruntowej; skarpa nie może zasłonić przyczółka |
| Dom / POI | Odrzucany, jeśli leży bliżej niż `120 px` od blokady albo nie ma dojazdu z drogi |
| Wąwóz | Może przeciąć pole, ale nie przecina szosy; wyjątkiem jest mostek lub przepust |

Droga ma się opłacać także wtedy, gdy trzeba do niej nadkładać. Przy `115%` na asfalcie i `76%` w lesie nawet `25%` dłuższa trasa szosą jest szybsza niż skrót przez las. Dlatego przełęcze i wykopy są lepsze od długich serpentyn na głównej drodze.

## 4. Wyrwy po anomaliach

Wyrwy uruchamiamy wyłącznie po przeczekaniu anomalii w schronieniu, razem ze zmianą `worldCondition`. Nie dodajemy osobnego losowania co klatkę ani w trakcie marszu.

| Wyzwalacz | Typ wyrwy | Rozmiar | Gdzie powstaje |
|---|---|---|---|
| `flooded` w fazie `receding` | Wyrwa drogowa i osuwisko | 56–84 px w poprzek drogi, 32–72 px wzdłuż | Rowy, przepusty, niskie pobocza |
| `storm` o sile ≥ 0,85 po 12 h suszy | Wyrwa ziemna | 40–96 px średnicy | Pola, skraje lasu, skarpy |
| `snow` po odwilży | Rozmyta koleina | 24–48 px | Drogi gruntowe, nie szosa |

Zasady:

- Maksymalnie **2 nowe wyrwy na jedną zmianę świata** i maksymalnie **12 aktywnych w promieniu 10 chunków**.
- Wyrwa nigdy nie powstaje bliżej niż `160 px` od wejścia do schronienia, mostu ani jedynego dojazdu do POI.
- Wyrwa w drodze obejmuje całą szerokość jezdni plus `12 px` pobocza. Nie da się jej ominąć po krawężniku.
- Wyrwy są trwałe do końca zapisu. Nie naprawiają się same, bo nie ma ekip drogowych ani stałej bazy.
- Po zalaniu dno wyrwy może mieć wodę poziomu 1, ale krawędzie pozostają nieprzechodne.

Zapis zajmuje jeden mały rekord na wyrwę:

```js
worldScars: [
  {
    id: "scar:flood:1842",
    kind: "road_washout",
    x: 12480,
    y: 3516,
    r: 42,
    seed: 918273,
    createdAt: 182400
  }
]
```

Geometrię wyliczamy z `seed` przy wczytaniu, więc nie zapisujemy maski ani listy pikseli. Wizualnie: jasny, poszarpany rant asfaltu, ciemne dno, dwa odcienie żwiru i kilka bloków ziemi. Na telefonie wyrwa ma kontrastować plamą, nie pojedynczym pikselem.

## 5. Gwarancja przejścia

Stosujemy trzy zabezpieczenia jednocześnie:

1. **Konstrukcja:** żadna blokada nie jest zamkniętą pętlą, ma długość ≤ `600 px` i oba końce na suchym, przechodnim terenie.
2. **BFS walidacyjny:** po wygenerowaniu makrokomórki uruchamiany jest BFS po siatce `24 px` z pominięciem budynków, wody poziomu 3 i blokad. Sprawdza połączenie obu stron formy oraz dojście do najbliższej drogi.
3. **Korekta:** jeśli obejście przekracza limit, generator skraca formę albo wstawia przerwę `48–64 px` w najniższym punkcie.

Limit obejścia: **600 px dodatkowej trasy**. Przeliczenie przy obecnych prędkościach:

| Teren | Prędkość | Czas obejścia 600 px |
|---|---:|---:|
| Pole | 24,6 px/s | około 24 s |
| Las | 21,3 px/s | około 28 s |
| Woda po kolana | 15,4 px/s | około 39 s |

Czyli najgorszy dopuszczalny przypadek to około **40 sekund marszu**. Przy zalaniu walidację uruchamiamy ponownie po zmianie `waterLevelOffset`; jeśli przejście znika, generator obniża wodę w najkrótszym obejściu do poziomu 2, zamiast tworzyć prosty korytarz wzdłuż drogi.

## 6. Kliknięcie celu poza ekranem

Obecny A* na siatce `6 px` szuka tylko `150 px` poza odcinkiem do celu. Przy długiej skarpie to za mało. Rodzina powinna działać w trzech krokach:

1. Spróbuj bezpośredniego A* w lokalnym oknie.
2. Jeśli ścieżka nie istnieje, znajdź najbliższy koniec blokady w promieniu `900 px` i ustaw punkt pośredni `28 px` za nim.
3. Jeśli blokada jest dłuższa niż ekran, uruchom rzadki A* po siatce `24 px` na obszarze do `1400 px`, maksymalnie z czterema punktami pośrednimi.

Gracz widzi:

- rodzinę odwracającą się i idącą wzdłuż stopy skarpy,
- kamerę podążającą za nią bez cięcia,
- jedną krótką linijkę: „Skarpa. Obejdziemy ją.”,
- delikatne ślady stóp lub kurz zamiast żółtej linii trasy,
- małą strzałkę przy krawędzi ekranu tylko wtedy, gdy cel jest poza kadrem dłużej niż sekundę.

Nowe dotknięcie anuluje poprzednią trasę. Rodzina nie przelicza ścieżki co klatkę i nie próbuje przejść przez krawędź.

## 7. Dwie korzyści z rzeźby

Na początek wybieram **widok z góry** i **osłonę od wiatru**. Linę i łom zostawiamy na później, bo wymagają nowych animacji, wyboru postaci i systemu zużycia.

- **Widok z góry:** wejście na oznaczony szczyt odsłania jedno pobliskie POI, zakręt drogi albo dach schronienia w promieniu `900 px`. Informacja trafia do szkicu podróży, nie do minimapy z ikonami.
- **Osłona od wiatru:** po zawietrznej stronie skarpy zużycie ciepła spada o `25%`, a rodzina nie dostaje kary tempa od silnego wiatru. To nagradza świadome wybieranie trasy bez dodawania nowego paska.

Nie robimy „skrótu dla Dziecka” przez szczelinę w skarpie, dopóki nie ma pełnego systemu rozdzielania rodziny. To zbyt łatwo zamienia się w escort mission i komplikuje gwarancję przejścia.

## 8. Ryzyko upadku

W pierwszej wersji **nie ma obrażeń od upadku**. Krawędź jest twardą kolizją, a rodzina zatrzymuje się `10–12 px` przed nią. To najlepsze rozwiązanie na telefon: jedno nieprecyzyjne dotknięcie nie może kosztować zdrowia ani kończyć „Złego snu”.

Ostrzeżenie przed krawędzią:

- Matka mówi: „Nie podchodźcie tak blisko.”
- Postacie wykonują krótki ruch odchylenia do tyłu.
- Przy punkcie widokowym jest bezpieczny pas `12 px` i wyraźna, jasna krawędź.
- Nie ma quick-time eventu ani mini-gry z równowagą.

Jeśli w przyszłości pojawi się ryzyko upadku, tylko na specjalnie oznaczonych, wąskich półkach i zawsze po widocznym ostrzeżeniu oraz z możliwością cofnięcia.

## Wnioski z innych gier

| Gra / źródło | Rozwiązanie | Co przejąć | Czego unikać |
|---|---|---|---|
| Death Stranding | Rzeźba tworzy wybory trasy, a elevacja i formy skalne są punktami orientacyjnymi [web:13] | Czytelne landmarki i decyzję „droga albo skrót” | Mikrozarządzanie równowagą i karanie za każdy krok |
| Don't Starve — zapadliska | Zapadliska spowalniają o 70% i długo się regenerują [web:7] | Wyraźny, trwały ślad w świecie | Niewidoczne dziury i czekanie kilkunastu dni na naprawę |
| Pixel-artowy devlog o skarpach | Przy 16 px wysokość niesie głównie jaśniejsza powierzchnia płaskowyżu, nie sama ściana [web:6] | Różnicę wypełnień i szeroki rant zamiast wysokiego muru | Poleganie wyłącznie na pionowej ścianie |
| Poradnik Unity o terenie | Gracz musi od razu widzieć, gdzie wejdzie, a gdzie nie; unikać zboczy pozornie przechodnich [web:3] | Spójny język kształtów: ciągła krawędź = blokada | Miejsca, w których postać wygląda, jakby mogła wejść, ale się zatrzymuje |

## Najmniejszy pierwszy krok

Etap `T1 — łagodne wzniesienia`:

1. Dodaj `getReliefAt(seed, x, y)` w `js/worldGeo.js`, zwracające `flat` albo `hill`.
2. Generuj jeden płat wzgórza na `2×2` chunki z seeda i globalnego hasha.
3. Na wzgórzu ustaw tempo `80%`, bez kolizji.
4. Dorysuj rozjaśniony płaskowyż i przerywany kontur w buforze chunku.
5. Dodaj przełącznik w Panelu Testowym: `relief: off / on`.
6. Nie dodawaj jeszcze skarp, wąwozów ani wyrw.

To daje widoczną zmianę krajobrazu i sprawdza determinizm oraz wydajność, zanim pojawi się pierwsza prawdziwa blokada.

## Testy

1. Ten sam seed daje identyczne wzgórza i skarpy po `F5`; w module nie ma `Math.random()`.
2. Skarpa przechodząca przez granicę chunku ma identyczne piksele i kolider po obu stronach.
3. Każda blokada ma długość ≤ `600 px`, a oba końce leżą na przechodnim terenie.
4. BFS znajduje obejście dla obu stron każdej skarpy, wąwozu i przepaści.
5. Przy `flooded` i `waterLevelOffset = 3` żadne POI ani schronienie nie zostaje odcięte.
6. Najdłuższe obejście nie przekracza `600 px` dodatkowej trasy, czyli około `40 s` w wodzie po kolana.
7. Wyrwa w drodze blokuje jezdnię, ale ma obejście; po wczytaniu zapisu pozostaje w tym samym miejscu.
8. Zrzut `390×844` pokazuje ciągłą krawędź skarpy i przerywaną krawędź wzgórza bez patrzenia na legendę.

## Otwarte decyzje

1. **Czy wyrwy mają być trwałe do końca zapisu?**  
   Zalecenie: tak, ale maksymalnie 12 aktywnych i zawsze z obejściem do `40 s`. Trwałość buduje pamięć miejsca, limit chroni drogę przed zniknięciem.

2. **Czy każdy szczyt ma być dostępny?**  
   Zalecenie: nie. Dostępny jest co czwarty, oznaczony łagodnym zboczem; reszta to tło i naturalna blokada.

3. **Czy wprowadzać obrażenia od upadku?**  
   Zalecenie: nie w pierwszej wersji. Krawędź ma zatrzymywać, a nie karać za dotknięcie ekranu.

4. **Czy dodać linę albo łom jako korzyść terenową?**  
   Zalecenie: nie teraz. Najpierw widok z góry i osłona od wiatru; lina i łom dopiero po rozstrzygnięciu systemu rozdzielania rodziny.
