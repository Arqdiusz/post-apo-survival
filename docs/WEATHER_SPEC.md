# Raport techniczny — system pogody
## Post-Apo Road Trip

Dokument projektowy dla przeglądarkowej gry survivalowej 2D: HTML5 Canvas, 960×540, pixel art top-down ~80°, ES6 bez bundlerów. Ton spokojny, melancholijny, bez horroru i zombie.

> Status: specyfikacja na późniejszy etap. Zgodnie z `PROJECT_BRIEF.md` najpierw rozwijany jest milestone wejścia do domu i systemu wnętrz.

---

## 1. Łańcuch frontów i okien pogodowych

Pogoda jest **deterministycznym łańcuchem stanów** z wagami przejść. Silnik zna prawdę, gracz widzi tylko jej interpretację.

### Warstwy pogody

- **Okno** — `clear`, `heat`, `fog`, `silence`. Czas trwania: 6–12 h.
- **Front** — `rain`, `storm`, `snow`, `windstorm`. Czas trwania: 12–24 h.
- **Skutek frontu** — `flood`, możliwy wyłącznie po `rain` lub `storm`.

### Sekwencja świata

```text
WINDOW(6–12 h)
  → FRONT_APPROACH(1–6 h, sygnały)
  → FRONT_ACTIVE(12–24 h)
  → FRONT_DECAY(2–4 h)
  → WINDOW(6–12 h)
```

`FRONT_APPROACH` nie jest osobnym typem pogody. To końcowe godziny okna, w których narastają sygnały diegetyczne.

### Deterministyczne losowanie

Pogoda jest globalna dla świata i zależy tylko od seeda świata oraz indeksu frontu.

```js
weatherSeed = hash32(worldSeed ^ 0x9E3779B9)
```

Dla każdego kolejnego frontu tworzony jest osobny strumień losowania:

```js
const rng = mulberry32(hash32(weatherSeed + frontIndex));
```

Zapewnia to:

- ten sam `worldSeed` i `frontIndex` zawsze dają tę samą pogodę;
- zapis gry przechowuje tylko `frontIndex`, czas rozpoczęcia i seed;
- pogodę można wygenerować w przód bez mutowania globalnego RNG.

Czas trwania jest losowany w minutach:

```js
const windowHours = 6 + rng() * 6;      // 6–12 h
const frontHours  = 12 + rng() * 12;    // 12–24 h
```

### Wagi przejść i zasady sprawiedliwości

| Poprzednie okno | rain | storm | snow | windstorm |
|---|---:|---:|---:|---:|
| clear | 30 | 15 | 15 | 25 |
| heat | 20 | 35 | 10 | 25 |
| fog | 35 | 15 | 20 | 20 |
| silence | 20 | 30 | 20 | 25 |

Dodatkowe ograniczenia (kanon załamania klimatycznego):

- **Brak klasycznych pór roku:** klimat po „Sprawdzeniu” jest całkowicie rozregulowany — każdy z 9 typów pogody (w tym nagły `snow` po `heat` albo gwałtowna `storm` po `silence`) może pojawić się w dowolnym momencie podróży jako anomalia klimatyczna.
- **Sprawiedliwość przez sygnały, nie przez kalendarz:** świat jest nieprzewidywalny klimatycznie, ale zawsze daje graczowi 1–6 h narastających sygnałów diegetycznych (`FRONT_APPROACH`) i okno na reakcję.
- `flood` może nastąpić tylko po `rain` lub `storm`;
- po `storm` lub `flood` nie może od razu przyjść kolejny ekstremalny front — musi być okno pogodowe (6–12 h);
- `silence` ma niski udział wagowy, np. 3–5%, i bywa niepokojącą zapowiedzią gwałtownej anomalii albo chwilą wytchnienia po ekstremalnym froncie;
- trzy kolejne „ciężkie” fronty wymuszają lżejszy wariant, żeby nie zamęczyć gracza.

Po wyborze typu frontu silnik losuje intensywność, kierunek wiatru i czas trwania z tego samego `rng`.

---

## 2. Niepewna prognoza Matki

Poziomy 0–3 nie zmieniają prawdy o pogodzie. Zmieniają wyłącznie jakość interpretacji dostępnej graczowi. Interfejs nigdy nie pokazuje procentów.

| Poziom | Maksymalny błąd czasu | Trafność typu | Przykładowy komunikat |
|---|---:|---|---|
| 0 | brak prognozy | brak | „Coś wisiało w powietrzu od rana. Nie umiem tego nazwać.” |
| 1 | ±6 h | ogólna: sucho / mokro / wietrznie | „Może się rozpadać. Może dopiero w nocy.” |
| 2 | ±3 h | front lub okno, bez dokładnego typu | „Front przyjdzie po południu, raczej przed zmrokiem.” |
| 3 | ±1,5 h | dokładny typ, ale nie minuta | „Za dwie, może trzy godziny. Wiatr już się odwraca.” |

Błąd jest losowany rozkładem trójkątnym, dzięki czemu Matka częściej myli się nieznacznie, a rzadko bardzo:

```js
const u = rng();
const v = rng();
const signedError = (u + v - 1) * maxErrorHours[level];
const predictedAt = trueFrontAt + signedError * 3600000;
```

Poziom 0 nie otrzymuje liczby — dostaje `null` i zdania oparte wyłącznie na teraźniejszości. Poziom 3 nadal nie daje pewności, ponieważ błąd nie jest zerowany na siłę.

### Zasady komunikatów

- Krótkie, konkretne, osadzone w porze dnia.
- Bez procentów, pasków postępu i ikon pogody.
- Poziom 0 opiera się na ciele i obserwacji, nie na wiedzy.
- Matka nigdy nie mówi „na pewno”.

Przykłady:

- Rano: „Przed południem raczej się nie rozpada.”
- Popołudnie: „Coś idzie od zachodu. Będzie przed zmrokiem.”
- Wieczór: „Te chmury nie wyglądają na nocną burzę. Ale nie ręczę.”
- Poziom 0: „Ojciec mówi, że go łupie. To wszystko, co mam.”

---

## 3. Sygnały diegetyczne na Canvasie

Sygnały narastają w czasie 6–1 h przed frontem. Nie należy pokazywać ich wszystkich naraz — mają budować uważność, nie checklistę.

### 6–4 godziny przed frontem

- **Cienie chmur** — kilka rozmytych plam przesuwających się po ziemi. Jedna prerenderowana tekstura 128×128 rysowana przez `drawImage` z `globalAlpha` 0,04–0,10.
- **Barometr** — fizyczny przedmiot w domu, nie HUD. Igła opada, ale gracz musi do niego podejść.
- **Ptaki** — gromadzą się na drutach lub dachu, jeszcze nie odlatują.
- **Radio** — trzaski i urwany komunikat pogodowy, bez tekstu na ekranie.

### 4–2 godziny przed frontem

- **Kierunek cząsteczek** — kurz, liście i źdźbła lecą zgodnie z nowym wiatrem. Pula 40–80 cząsteczek rysowanych jako 1–2 px kreski.
- **Trawa i gałęzie** — kołysanie przez `sin(time + x)`, bez fizyki.
- **Paleta światła** — pełnoekranowy tint przez `globalCompositeOperation = 'multiply'`: chłodny szaroniebieski przy deszczu, żółtobrązowy przy wichurze.
- **Komentarz Matki** — „Powietrze zrobiło się ciężkie.”

### 2–1 godzina przed frontem

- **Odlot ptaków** — 5–12 prostych trójkątów lub pikselowych sylwetek przelatujących w jednym kierunku.
- **Przyspieszone cienie chmur** — większa prędkość i większa alpha tych samych tekstur.
- **Stara kontuzja Ojca** — animacja lub komunikat: „Ojciec rozciera kolano. Nie mówi nic.”
- **Cisza przed frontem** — wyciszenie ambientu na 10–20 sekund.

### 0 godzin

Front wchodzi bez cutscenki: wiatr zmienia kierunek, spada temperatura, pojawia się deszcz lub śnieg. Gracz ma poczuć, że to konsekwencja tego, co widział.

---

## 4. Struktury danych w JS

```js
const WEATHER = {
  WINDOW: ['clear', 'heat', 'fog', 'silence'],
  FRONT: ['rain', 'storm', 'snow', 'windstorm'],
  AFTERMATH: ['flood'],
};

const weatherState = {
  seed: 0,
  frontIndex: 0,
  phase: 'WINDOW',          // WINDOW | FRONT_APPROACH | FRONT_ACTIVE | FRONT_DECAY
  type: 'clear',            // jeden z 9 typów
  startedAt: 0,             // czas gry w ms
  endsAt: 0,
  intensity: 0.3,           // 0–1
  wind: {
    dir: 1.57,              // radiany
    speed: 0.2,             // px/sek w skali świata
  },
  temperatureC: 14,
  rain: 0,                  // 0–1
  snow: 0,
  floodLevel: 0,            // 0–3
  silence: 0,               // 0–1
  nextFront: {
    type: 'rain',
    etaAt: 0,
    intensity: 0.4,
  },
  forecast: null,           // forecastSignal
};

const forecastSignal = {
  level: 2,                 // 0–3
  targetType: 'rain',
  predictedAt: 0,           // przewidywany czas nadejścia frontu
  marginHours: 3,
  confidence: 0.6,          // tylko wewnętrznie, nigdy w UI
  evidence: [
    'barometer_fall',
    'birds_gather',
    'wind_shift',
  ],
  motherLine: 'Front przyjdzie po południu, raczej przed zmrokiem.',
  issuedAt: 0,
};
```

### Funkcje pomocnicze

```js
function hash32(n) {
  n = (n ^ 61) ^ (n >>> 16);
  n = n + (n << 3);
  n = n ^ (n >>> 4);
  n = n * 0x27d4eb2d;
  n = n ^ (n >>> 15);
  return n >>> 0;
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

---

## 5. Kolejność wdrożenia

1. Podłączyć pogodę dopiero po systemie wnętrz.
2. Dodać `weatherState` z jednym frontem i jednym oknem, bez prognozy Matki.
3. Dodać `forecastSignal` i poziomy 0–3.
4. Dodać sygnały diegetyczne: cienie chmur, cząsteczki, ptaki, tint palety.
5. Rozszerzyć system do pełnych 9 typów pogody i zasad sprawiedliwości.

Najmniejszy sensowny pierwszy krok to test rytmu „front — okno — front” bez pełnej warstwy interpretacji.
