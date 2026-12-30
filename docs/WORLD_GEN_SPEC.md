# WORLD_GEN_SPEC — proceduralny generator świata 2D

## 1. Cel i zakres

Zastąpić obecny szum poza chunkiem `(0,0)` ciągłym, deterministycznym światem wiejskim: siecią dróg, parcelacją pól, zagajnikami, strumieniami i trzema klasami POI. Generator dostarcza zarówno obraz chunka dla Canvas 2D, jak i dane logiczne dla `js/engine.js`: drzewa, budynki, obiekty, wyzwalacze i kolidery.

Chunk `(0,0)` pozostaje ręcznie zbudowanym ranczem, ale proceduralna droga główna musi przechodzić przez niego w ustalonym punkcie i płynnie wychodzić poza jego granice.

## 2. Determinizm i współrzędne

Świat działa w globalnych pikselach. Chunk ma `960×540`, a jego pochodzenie to `(cx * 960, cy * 540)`. Wszystkie funkcje terenu, dróg i rozmieszczenia obiektów przyjmują współrzędne globalne, nie lokalne.

Zasady:

- Jeden PRNG `mulberry32` dla danego obiektu lub komórki, nigdy jeden strumień losowania na chunk.
- Losowanie szczegółów terenu odbywa się po globalnym kluczu `(tileX, tileY)`, dzięki czemu sąsiednie chunki nie zaczynają sekwencji od nowa.
- Generatory dróg, pól i lasów są funkcjami globalnymi. Chunk jedynie wycina z nich widoczny fragment.
- Każdy generator przycina obiekty z marginesem `64–128 px` poza granicami chunka, aby korony drzew, dachy i znaki nie urywały się na krawędzi.
- `Math.random()` jest zabroniony w całym module świata.

```js
export function hash2D(seed, x, y, salt = 0) {
  let h = (seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ salt) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function rand2D(seed, x, y, salt = 0) {
  let t = hash2D(seed, x, y, salt) + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
```

## 3. Ciągła sieć dróg

### Droga główna

Droga główna biegnie poziomo przez cały świat i jest opisywana globalną funkcją ciągłą. Dzięki temu oba chunki przy granicy `x = 960` otrzymują dokładnie tę samą pozycję i nachylenie jezdni.

```js
export const ROAD = Object.freeze({
  width: 64,
  shoulder: 10,
  ditchOffset: 46,
  ditchWidth: 14,
  sampleStep: 16,
  poleSpacing: 192,
  poleOffset: 34,
  sideRoadSpacing: 2880,
  sideRoadWidth: 28,
  sideRoadLength: 760,
});

// y(0) = 270 — punkt odniesienia dla bramy rancza w chunk (0,0)
export function mainRoadY(x) {
  return 270
    + 58 * Math.sin(x / 1300)
    + 26 * Math.sin(x / 430);
}
```

Zakres nachylenia jest ograniczony, więc droga nie tworzy pionowych uskoków. Przy rysowaniu próbkujemy ją co `16 px`, również poza granicami chunka, i rysujemy pas o stałej szerokości `64 px`. Pobocze, rów i słupy korzystają z tej samej próbki.

Jeżeli ręczny rancz ma bramę w innym miejscu niż `(0, 270)`, należy dodać krótki łącznik Hermite’a od bramy do najbliższego punktu drogi głównej. Nie zmieniamy przez to globalnej funkcji drogi.

### Drogi gruntowe i boczne

Drogi boczne są generowane z globalnej listy węzłów, a nie lokalnie wewnątrz chunka. Węzeł powstaje co około `2880 px` wzdłuż drogi głównej, naprzemiennie po jej północnej i południowej stronie.

```js
function sideRoadAnchors(minX, maxX) {
  const out = [];
  const first = Math.floor(minX / ROAD.sideRoadSpacing) - 1;
  const last = Math.ceil(maxX / ROAD.sideRoadSpacing) + 1;

  for (let k = first; k <= last; k++) {
    if (k < 2) continue;
    const jitter = rand2D(WORLD_CONFIG.seed, k, 0, 71) * 700;
    const x = k * ROAD.sideRoadSpacing + jitter;
    const y = mainRoadY(x);
    const dir = k % 2 === 0 ? -1 : 1;
    out.push({ x, y, dir });
  }
  return out;
}
```

Każda droga boczna to krzywa Béziera lub Hermite’a od punktu na głównej drodze do punktu oddalonego o `760 px` prostopadle od lokalnego kierunku drogi. Pierwszy odcinek `60–90 px` ma wspólny styczny kierunek z drogą główną, co daje płynne rozwidlenie bez szwu.

### Rowy i słupy

Rowy biegną równolegle po obu stronach drogi głównej, w odległości `46 px` od osi. Są przerywane przy zjazdach, mostkach i drogach bocznych. Rów rysujemy jako ciemniejszy pas `14 px` z jaśniejszą krawędzią od strony jezdni.

Słupy energetyczne są rozmieszczane po globalnym indeksie:

```js
const poleIndex = Math.floor(alongRoad / ROAD.poleSpacing);
```

Pozycja słupa wynika z punktu na drodze i przesunięcia `34 px` w bok. Ten sam indeks daje ten sam słup w obu sąsiednich chunkach. Słup ma kolider kołowy o promieniu `4–5 px`, a przewody są rysowane jako delikatne, zwisające linie między kolejnymi słupami, bez kolizji.

## 4. Parcelacja pól dopasowana do drogi

Pola nie są prostokątami w globalnym układzie XY. Są pasami w układzie „wzdłuż drogi”, gdzie:

```js
u = x;
v = y - mainRoadY(x);
```

Dzięki temu granice pól łagodnie podążają za skrętem szosy, a sąsiednie chunki widzą dokładnie te same granice.

```js
export const FIELD = Object.freeze({
  widthU: 384,
  depthV: 240,
  margin: 10,
  boundaryWidth: 8,
  bushStep: 26,
});
```

Komórka pola ma indeks `(floor(u / 384), floor(v / 240))`. Typ pola wybiera deterministyczny hash komórki, z możliwością klastrowania przez wolnozmienny szum.

| Typ pola | Wygląd | Uwagi |
|---|---|---|
| `plowed` | regularne bruzdy co 6–8 px | najczęściej blisko drogi |
| `stubble` | krótka, jasna ściernisko | sporadyczne snopki |
| `fallow` | ugór, chwasty, kępy | więcej krzaków na miedzy |
| `meadow` | wyblakła trawa | rzadsze miedze |

Miedze mają `8 px` szerokości i są rysowane jako ciemniejszy pas ziemi. Na miedzach pojawiają się krzaki w odstępach około `26 px`, ale tylko wtedy, gdy deterministyczny hash danego miejsca przekracza próg. Duże krzaki dostają kolider kołowy, drobne kępy są wyłącznie dekoracją.

Bruzdy w polach `plowed` są rysowane równolegle do lokalnego kierunku drogi. Nie używamy losowego kąta per chunk, ponieważ powodowałby widoczne szwy i chaos w układzie pól.

## 5. Lasy, zagajniki i strumienie

Lasy są klastrami, nie losowymi punktami. Globalna siatka `2×2 chunki` wyznacza komórki leśne. Każda komórka może zawierać `0–3` klastry, których środek i promień wynikają z hasha komórki.

```js
export const FOREST = Object.freeze({
  cellW: 1920,
  cellH: 1080,
  clusterChance: 0.58,
  minRadius: 120,
  maxRadius: 360,
  treeSpacing: 22,
  treeDensity: 1 / 900,
  maxTreesPerChunk: 72,
});
```

Drzewa w klastrze są rozmieszczane na siatce z jitterem, a nie przez czysty losowy rozrzut. Odstęp `22 px` zapobiega nakładaniu się pni. Przed dodaniem drzewa generator sprawdza wykluczenia:

- odległość od osi drogi większa niż `ROAD.width / 2 + 18`,
- brak wnętrza pola uprawnego z wyjątkiem obrzeży,
- brak kolizji z budynkiem, silosem lub strumieniem,
- pozycja wewnątrz klastra i poniżej limitu drzew na chunk.

Strumienie są opcjonalną warstwą globalną. Jeden strumień pojawia się co `3–5` komórek leśnych, ma szerokość `18–32 px` i delikatny meander. Przy przecięciu z drogą główną lub boczną generator wymusza mostek: rów i woda są przerwane, a jezdnia pozostaje ciągła.

## 6. POI i trzy klasy obiektów

POI są rozmieszczane przy drogach, w odległości `28–70 px` od krawędzi jezdni. Ich orientacja jest zgodna z lokalnym kierunkiem drogi, a front budynku jest skierowany w stronę jezdni.

### Podział klas

Stosujemy bloki po `20` miejsc POI. W każdym bloku deterministyczny shuffle przydziela dokładnie:

| Klasa | Udział | Przykłady | Interakcja |
|---|---:|---|---|
| A — pełne wnętrze | 35% (7/20) | domy, duże stodoły, stacje benzynowe | `[E] Wejdź` |
| B — szybkie przeszukanie | 45% (9/20) | wiaty, szopy, silosy, wraki, traktory | `[E] Przeszukaj` |
| C — tło | 20% (4/20) | płoty, skrzynki, znaki, mury, studnie | brak |

To spełnia wymóg `30–40%` pełnych wnętrz i gwarantuje, że klasa A nie zniknie na długim odcinku mapy.

### Rozmieszczanie

Miejsca POI powstają w globalnej siatce wzdłuż dróg. Dla każdego miejsca:

1. Wybierz stronę drogi i przesunięcie wzdłużne z hasha.
2. Odsuń budynek o `setback` od jezdni.
3. Obróć go o kąt lokalnej drogi.
4. Odrzuć miejsce, jeśli koliduje z lasem, strumieniem, innym POI lub wychodzi poza dozwolony pas.
5. Przypisz klasę z bloku 20 miejsc.
6. Wygeneruj stabilny `poiId`, np. `poi:${blockIndex}:${slot}`.

Pełne wnętrza otrzymują `interiorPreset`, `interiorSeed` i `locationId`. Stan zwiedzania i przeszukania nie może być przechowywany w cache’owanym chunku, ponieważ eksmisja chunka wyzerowałaby postęp. Trzymamy go w osobnym `worldState` po `poiId`.

## 7. Struktura danych chunka

`ChunkManager` powinien przechowywać nie tylko canvas, ale też dane logiczne:

```js
{
  version: 1,
  cx: 4,
  cy: -2,
  seed: 123456789,
  bounds: { x0: 3840, y0: -1080, x1: 4800, y1: -540 },
  terrain: {
    baseType: "field",
    fieldCells: [],
    streamSegments: []
  },
  roads: [
    {
      id: "main",
      type: "asphalt",
      points: [{ x: 3840, y: 281 }, { x: 3856, y: 282 }],
      width: 64
    }
  ],
  fields: [
    {
      id: "field:10:-2",
      type: "plowed",
      polygon: [{ x: 3840, y: 260 }, { x: 4224, y: 262 }],
      boundary: []
    }
  ],
  forests: [],
  trees: [
    {
      id: "tree:3840:-1080:7",
      species: "oak",
      x: 3912,
      y: -902,
      trunkR: 5,
      crownR: 34,
      variant: 2,
      collider: { t: "c", x: 3912, y: -902, r: 5, x0: 3907, y0: -907, x1: 3917, y1: -897 }
    }
  ],
  buildings: [
    {
      id: "poi:12:3",
      kind: "farmhouse",
      poiClass: "interior",
      x: 4030,
      y: 214,
      angle: 0.08,
      w: 120,
      d: 88,
      floors: 1,
      entry: { x: 4030, y: 258, angle: 0.08 },
      interior: { preset: "farmhouse_90s", seed: 778812, locationId: "loc:12:3" },
      collider: { t: "o", cx: 4030, cy: 214, hw: 60, hh: 44, ca: 0.997, sa: 0.08, x0: 3968, y0: 168, x1: 4092, y1: 260 }
    }
  ],
  props: [
    {
      id: "prop:12:4",
      kind: "silo",
      poiClass: "search",
      x: 4110,
      y: 205,
      angle: 0.08,
      w: 38,
      d: 38,
      lootTable: "farm_small",
      searched: false,
      collider: { t: "c", x: 4110, y: 205, r: 19, x0: 4091, y0: 186, x1: 4129, y1: 224 }
    }
  ],
  colliders: [],
  triggers: []
}
```

Kolidery muszą mieć format zgodny z `js/engine.js`: `t: "c"`, `t: "o"` lub `t: "s"`. Budynki używają OBB, pnie i silosy kół, płoty i miedze odcinków. Lista `colliders` może być sumą referencji do koliderów drzew, budynków i dużych przeszkód, ale nie powinna duplikować obiektów bez potrzeby.

Cache zmienia kształt na:

```js
this.cache.set(key, {
  data: buildChunkData(cx, cy),
  canvas: renderChunkCanvas(data),
  lastUsed: performance.now()
});
```

## 8. Wydajność

- Canvas chunka generujemy raz i wielokrotnie rysujemy przez `drawImage`.
- Bazowy teren malujemy blokami `4×4 px`, nie piksel po pikselu.
- Trawniki i dithering korzystają z globalnego wzoru, więc nie potrzeba kosztownego szumu na każdą klatkę.
- Limit drzew na chunk: `72`, POI: `6–10`, drobnych propsów: `24`.
- Kolizje sprawdzają tylko kolidery bieżącego i sąsiednich chunków, najlepiej przez prosty spatial hash.
- Cache `10` chunków wystarcza dla widoku `960×540` i bufora sąsiednich obszarów.

## 9. Kolejność wdrożenia

### Najmniejszy pierwszy krok

Dodać w `js/world.js`:

1. `hash2D()` i `rand2D()`.
2. `mainRoadY(x)` oraz stałe `ROAD`.
3. `buildChunkData(cx, cy)` zwracające na razie tylko `bounds`, `roads` i pustą listę `colliders`.
4. Renderowanie głównej drogi na bazowym tle zamiast obecnego szumu.
5. Zachowanie ręcznego rancza w `(0,0)` bez zmian.

Ten krok jest mały, testowalny i od razu eliminuje największy szew: brak ciągłej drogi między chunkami. Po nim warto przejść kolejno do:

1. Poboczy, rowów i słupów.
2. Pól z miedzami.
3. Klastrów lasu.
4. POI klas A/B/C.
5. Koliderów i debugowego podglądu granic chunków.

## 10. Otwarte decyzje

- Dokładna pozycja bramy rancza w chunk `(0,0)` — czy łącznik ma wychodzić z `(0, 270)`, czy z innego punktu?
- Czy przewody energetyczne mają być widoczne i zwisać między słupami, czy część słupów ma być przewrócona?
- Czy strumienie mają spowalniać rodzinę, czy pełnić wyłącznie rolę krajobrazową i źródła wody?
- Czy przy drogach bocznych mogą powstawać samotne zabudowania, czy wszystkie POI mają stać wyłącznie przy głównej szosie?
