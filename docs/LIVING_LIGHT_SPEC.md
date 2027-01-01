# LIVING_LIGHT_SPEC — światło, cień i czas

> **Uwaga kanoniczna:** `GAME_RULES.md` §3 ustala dziś jedno światło z północnego wschodu i cienie na południowy zachód. Ten raport proponuje ruchome światło jako **otwartą zmianę zasad**, która wymaga zgody Arka i aktualizacji `GAME_RULES.md`. Bez tej decyzji nie wolno wdrażać zmiany kierunku cieni.

Cel jest jeden: gracz ma czuć upływ czasu bez zegara, ikon i efektów. Światło ma być spokojne, brudne i wiarygodne, a natura — większa niż rodzina.

## 1. Jak robią to inne gry 2D

| Gra | Konkretna technika | Nauczka dla nas |
|---|---|---|
| Graveyard Keeper | Cienie to obracane sprite’y wokół punktu, a porę dnia budują osobne LUT-y koloru i gradient światła. | Rozdziel geometrię cienia od barwienia świata. Paletę zmieniaj tanim tintem, nie przemalowaniem terenu. |
| Eastward | Pixel art jest składany w 3D i oświetlany shaderami oraz bump mapami. | To daje piękny wynik, ale wymaga 3D/WebGL. W Canvas 2D trzeba uprościć do sylwetek i tintów. |
| Project Zomboid | Silnik wypala światło w tekstury chunków i przebudowuje je przy zmianie oświetlenia; mody ruchomych cieni nakładają osobne maski sylwetek. | Wypalanie światła w chunk działa, dopóki światło się nie zmienia. Ruchomy cień musi być osobną warstwą. |
| Don't Starve | Dzień dzieli się na czytelne fazy Day/Dusk/Night, a ciemność jest globalnym stanem gry. | Gracz rozumie porę dnia przez kilka stanów, nie przez symulację Słońca. Czytelność wygrywa z realizmem. |

Wniosek: najlepsze tanie rozwiązania nie liczą prawdziwego światła. Zmieniają **kierunek i długość sylwetki** oraz **barwę świata**, a resztę zostawiają wyobraźni.

## 2. Wybór techniki cieni

| Technika | Pamięć | Koszt na telefonie | Ocena |
|---|---:|---|---|
| Osobna warstwa cieni na chunk, przerysowywana co 6° | ok. 2,1 MB na chunk RGBA 960×540; 4 bufory to ok. 8,3 MB | Przerysowanie jednego chunka szacunkowo 4–9 ms, ale tylko raz na ok. 32 s; można dzielić na pasy | **Najlepsza** |
| 8 gotowych kierunków z przenikaniem | 8 masek na drzewo po ok. 18 KB; 120 drzew to ok. 2,2 MB, budynki dodatkowo | Bardzo tanie rysowanie, ale długość cienia jest stała, a przenikanie podwaja draw calls | Dobra awaryjnie |
| Rzut sylwetki na bieżąco | Prawie zero pamięci | 60–200 obiektów na klatkę; 1–3 ms na mocnym telefonie, 5–8 ms na słabym | Ryzyko spadków FPS |

**Wybór:** osobna warstwa cieni na chunk, ale **nie w terenie bazowym**. Generator przestaje wypalać cienie drzew w gotowe obrazki terenu. Zamiast tego rysuje je do przezroczystego bufora chunka, który jest nakładką pod postaciami.

Bufor ma margines 34 px, żeby cień drzewa przy krawędzi nie ucinał się na szwie. Odświeżanie następuje po zmianie kąta Słońca o 6°, czyli mniej więcej co 32 sekundy realne. Widoczne są najwyżej dwa chunki, więc aktualizuj jeden bufor na raz, najlepiej pasami po 90 px.

To rozwiązanie zachowuje ciągłą długość cienia, nie rusza pamięci cache terenu i pozwala rysować cały las jednym `drawImage`.

## 3. Osiem pór doby

Kierunki są w układzie ekranu: północ to góra. Długość jest mnożnikiem wysokości obiektu `H`. Kolor cienia podano z alpha, a tint świata jako warstwę `multiply`.

| Pora | Godzina | Kierunek cienia | Długość | Siła | Kolor cienia | Tint świata |
|---|---|---:|---:|---:|---|---|
| Świt | 05:30–06:30 | zachód | 4,1 H | 0,30 | `#20282a` @ 0,18 | `#aeb9bb` |
| Ranek | 06:30–09:30 | północny zachód | 2,5 H | 0,58 | `#1c2422` @ 0,24 | `#d6d0b9` |
| Przedpołudnie | 09:30–11:30 | północ-północny zachód | 1,3 H | 0,78 | `#1a211f` @ 0,29 | `#e2dbc4` |
| Południe | 11:30–13:30 | północ | 0,45 H | 0,90 | `#161c1b` @ 0,33 | `#ece3cd` |
| Popołudnie | 13:30–16:30 | północny wschód | 1,4 H | 0,78 | `#1b211e` @ 0,29 | `#e4dac1` |
| Złota godzina | 16:30–19:00 | wschód-północny wschód | 2,7 H | 0,58 | `#232321` @ 0,26 | `#cdb28a` |
| Zmierzch | 19:00–20:30 | wschód | 4,2 H | 0,25 | `#1d2428` @ 0,16 | `#8b8794` |
| Noc | 20:30–05:30 | brak kierunku | 0 | 0 | `#0d1214` @ 0 | `#1b2127` |

Noc nie dostaje kierunkowego cienia księżyca. Światło nocne nadal pochodzi wyłącznie z latarki, pochodni, ogniska i domu z agregatem, zgodnie z `GAME_RULES.md`.

## 4. Zachmurzenie

Zachmurzenie działa na trzy rzeczy: siłę cienia, ostrość jego krawędzi oraz prędkość plam chmur na ziemi. Nie zmienia położenia Słońca.

| Pogoda | Siła cienia | Ostrość | Kolor światła | Ruch cieni chmur |
|---|---:|---:|---|---|
| Pogodnie | 1,00 | 1,00 | neutralny, lekko ciepły | alpha 0,05–0,09, wolny |
| Upał | 0,85 | 0,95 | ciepły, mleczny | alpha 0,03, bardzo wolny |
| Cisza | 0,80 | 0,80 | szary, bez kontrastu | alpha 0,04, bardzo wolny |
| Mgła | 0,15 | 0,10 | rozproszony szaroniebieski | brak |
| Deszcz | 0,20 | 0,20 | chłodny szaroniebieski | alpha 0,10, szybki i rozmyty |
| Burza | 0,05 | 0,00 | ciemny granatowoszary | alpha 0,16, bardzo szybki |
| Wichura | 0,35 | 0,45 | ochrowy, zakurzony | alpha 0,13, najszybszy |
| Śnieg | 0,25 | 0,25 | zimny błękitnobiały | alpha 0,06, średni |

Ostrość realizuj bez `shadowBlur`. Przy wysokiej ostrości cień ma pełne piksele i jednopikselowy zadyszany brzeg. Przy niskiej — co drugi piksel na krawędzi jest przezroczysty, a całość ma niższą alpha. To tanie i nadal pixel-artowe.

### Słońce wychodzi zza chmury

Nie losuj tego. Użyj deterministycznej fali z czasu i wiatru:

```js
function cloudGap(t, windDir, windSpeed) {
  const a = Math.sin(t * 0.19 + windDir * 1.7);
  const b = Math.sin(t * 0.071 + windSpeed * 0.03);
  return smoothstep(0.58, 0.92, 0.5 + 0.5 * a * b);
}
```

Gdy `gap` rośnie, na 1,5–4 sekundy:
- cień wzmacnia się o 25–40%,
- krawędź staje się ostrzejsza,
- tint świata ociepla się o 10–18%,
- alpha cienia chmury spada o połowę.

Efekt wygaszaj przez `gapSmoothed += (gap - gapSmoothed) * min(1, dt / 1.5)`. Dzięki temu nie ma migotania.

## 5. Księżyc: cień i fazy

**Rekomendacja: księżyc nie rzuca kierunkowego cienia na ziemię i nie ma faz.**

Plama księżyca na podłodze domu już działa i wystarcza. Na dworze księżyc może dawać wyłącznie bardzo słaby, bez kierunkowy chłodny tint `#26303a` o alpha 0,04–0,07 w bezchmurną noc.

Co daje graczowi brak faz: stałą czytelność nocy i brak potrzeby tłumaczenia, dlaczego jedna noc jest jaśniejsza. Co kosztuje: trochę melancholii i wiarygodności. To akceptowalna cena, bo `GAME_RULES.md` i tak wiąże noc ze źródłami światła, a nie z Księżycem.

Fazy odrzucamy też dlatego, że wprowadzają ukryty kalendarz do świata, który ma być rozregulowany i nieprzewidywalny.

## 6. Siedem znaków, że czas płynie

| Znak | Kiedy | Jak wygląda | Koszt |
|---|---|---|---|
| Rosa i mgła przy ziemi | 05:00–07:00, po deszczu | 1–2 px jasnych kropek na trawie i 3–5 poziomych pasm alpha 0,05 | 20–40 `fillRect`, tanio |
| Drżenie powietrza | 11:00–15:00, upał | pojedyncze 1 px pionowe fale nad polem, co 2–4 s | 12–24 piksele, tanio |
| Pyłek i nasiona | wiatr 0,2–0,7 | 1 px kropki dryfujące zgodnie z wiatrem | pula 24–48 cząstek |
| Falująca trawa | zawsze, mocniej przy wietrze | 1 px przesunięcia górnych źdźbeł co 0,4 s | tylko widoczne kępy |
| Ptaki wieczorem | 17:30–19:30, bez deszczu | 3–7 ciemnych „v” po 2 px, przelatujące w jedną stronę | 9 sylwetek, tanio |
| Świetliki | 20:30–23:00, ciepło i bez deszczu | 1 px żółtozielone punkty zapalające się co 2–5 s | 12–20 punktów |
| Kręgi na kałuży | deszcz i po deszczu | 1 px okrąg powiększany do 3 px, znika po 0,6 s | 8–16 naraz |

Żaden z tych znaków nie sugeruje ludzi: nie ma dymu z komina, śladów stóp, nacięć na drzewach ani ciepłych okien poza domem rodziny.

## 7. Czego świadomie nie robimy

- **Słońca, Księżyca i chmur na niebie** — kamera ~80° nie pokazuje nieba, a sztuczny dysk tylko psuje perspektywę.
- **Pełnego dynamicznego oświetlenia każdego drzewa co klatkę** — zbyt drogie na telefonie i niepotrzebne, skoro cień można odświeżać co 32 s.
- **Bloom, god rays i LUT-ów pełnoekranowych** — pożerają budżet i rozmywają pixel art 1:1.
- **Faz Księżyca i kalendarza** — sprzeczne z rozregulowanym klimatem i nieczytelne bez dodatkowego UI.
- **Cieni księżyca na ziemi** — osłabiają zasadę „nocą światło tylko ze źródeł” i zwiększają koszt testów.

## Wdrożenie

### Krok 1 — ruchomy cień (najbardziej widoczny)

Dodaj `getSunShadow(hour, clarity)` i nakładkę cieni chunka. Usuń wypalanie cieni z terenu. Podłącz drzewa, budynki, płoty i rodzinę do jednego kierunku.

```js
const SUNRISE = 5.5;
const SUNSET = 20.5;

function getSunShadow(hour, clarity = 1) {
  const h = ((hour % 24) + 24) % 24;
  if (h < SUNRISE || h > SUNSET) return { dir: 0, len: 0, strength: 0 };

  const t = (h - SUNRISE) / (SUNSET - SUNRISE);
  const alt = Math.sin(Math.PI * t);
  const dir = Math.PI * t + Math.PI;
  const len = Math.min(4.5, 0.35 + 4.15 * Math.pow(1 - alt, 1.6));
  const strength = clarity * (0.28 + 0.72 * alt);

  return { dir, len, strength };
}
```

Pozycja cienia:

```js
const dx = Math.cos(shadow.dir) * shadow.len * H;
const dy = Math.sin(shadow.dir) * shadow.len * H;
```

Alpha cienia:

```js
const alpha = 0.08 + 0.28 * shadow.strength;
```

### Krok 2 — paleta pór dnia

Dodaj tint świata jako `multiply` i płynne przejścia 20–30 minut gry. Nie zmieniaj palety sprite’ów, tylko barwę całej sceny.

### Krok 3 — zachmurzenie i chmury

Podłącz tabelę pogody do `clarity`, ostrości i alpha plam chmur. Dodaj deterministyczne okna słońca.

### Krok 4 — znaki natury

Dodaj rosę, pyłek, ptaki, świetliki i fale trawy. Każdy element ma własny tani licznik, bez fizyki i bez `Math.random()`.

## Testy

1. O 06:00 cień pada na zachód, o 12:00 na północ, o 18:00 na wschód.
2. Długość cienia rośnie monotonicznie od południa do zmierzchu i nie przeskakuje na granicy dnia.
3. W deszczu i burzy cienie są słabe lub niewidoczne, a w słońcu wyraźne.
4. Na szwie dwóch chunków cień drzewa nie ma przerwy ani podwójnej krawędzi.
5. Nocą poza źródłem światła nie ma kierunkowego cienia na ziemi.
6. Telefon Android utrzymuje płynność przez 30 minut; aktualizacja chunka nie powoduje widocznego zacięcia.

## Decyzje dla autora

1. **Czy zmieniamy kanon świtu z północnego wschodu na ruchome Słońce?** Rekomendacja: tak, bo bez tego problem „zawsze na południowy zachód” nie zniknie. Wymaga poprawki `GAME_RULES.md` §3.
2. **Czy cień księżyca ma istnieć?** Rekomendacja: nie. Zostawić tylko plamę w oknie i bardzo słaby chłodny tint.
3. **Czy cienie mają być aktualizowane co 4° czy co 6°?** Rekomendacja: 6°. Ruch jest wyczuwalny, a aktualizacja wypada co ok. 32 s i nie rozprasza.
