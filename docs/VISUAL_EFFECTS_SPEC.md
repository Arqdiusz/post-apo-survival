# VISUAL_EFFECTS_SPEC — światło i efekty pogody

> Dokument roboczy dla `post-apo-survival`. Opracowany na podstawie `docs/RESEARCH_BRIEF.md`, `docs/LIVING_LIGHT_SPEC.md` i `docs/WEATHER_SPEC.md`.

## 1. Wnioski z dokumentacji

Najważniejsze ustalenia:

- Obecny milestone to wnętrza domu. Pogoda i pełne efekty wizualne są późniejsze.
- `RESEARCH_BRIEF.md` zabrania dodawania zewnętrznych bibliotek do gry.
- Poniższe repozytoria są wzorcami do podejrzenia i ewentualnego przepisania, nie zależnościami do `index.html`.
- Docelowy rendering: Canvas 2D, pixel art 1:1, 960×540, bez WebGL.
- Wszystkie efekty muszą być deterministyczne i korzystać z `mulberry32`, nie z `Math.random()`.

## 2. Przegląd narzędzi

| Efekt | Narzędzie / repo | Licencja | Canvas 2D czy WebGL | Koszt na Androidzie | Ostatnia aktywność | Werdykt |
|---|---|---|---|---|---|---|
| Światło i cienie 2D | [Illuminated.js](https://github.com/gre/illuminated.js) | LGPL-3.0 | Canvas 2D | Wysoki przy wielu światłach i przeszkodach | Ostatni commit 2014, repo zarchiwizowane | **Tylko podejrzeć.** Kopiowanie kodu do publicznego repo jest ryzykowne licencyjnie |
| Tanie cienie równoległe | [canvas-long-shadow](https://github.com/jwueller/canvas-long-shadow) | MIT | Canvas 2D | Niski, jednorazowe rysowanie | Ostatni commit 2017, archiwum od 2021 | Dobre jako inspiracja do cienia drzew i płotów, ale nie do animacji co klatkę |
| Deszcz | [Rainyday.js](https://github.com/mubaidr/rainyday.js) | GPL-2.0 | Canvas 2D | Średni lub wysoki przez efekty refrakcji | Stary projekt, brak aktywnego rozwoju | **Nie używać w grze.** GPL-2.0 jest zaraźliwa dla całego projektu |
| Cząsteczki: deszcz, grad, śnieg, iskry | [Proton](https://github.com/drawcall/Proton) | MIT | Canvas 2D i WebGL | Niski przy 100–250 cząsteczkach, średni przy 500+ | Aktywny, marzec 2026 | Najlepszy kandydat do podejrzenia API i emiterów; samą logikę można napisać od zera |
| Prosty silnik cząsteczek | [8ojangles/particle-engine](https://github.com/8ojangles/particle-engine) | MIT | Canvas 2D | Niski | Ostatnia zmiana 2023 | Mały kod, dobry do nauki emiterów ognia i dymu |
| Szum dla wiatru, mgły i chmur | [simplex-noise.js](https://github.com/jwagner/simplex-noise.js) | MIT | Czysty JavaScript, bez WebGL | Bardzo niski | Ostatnia zmiana lipiec 2024 | Bezpieczny do użycia lub przepisania; świetny do falowania trawy i mgły |
| Ogień i dym | [Proton](https://github.com/drawcall/Proton) lub własny emiter | MIT | Canvas 2D | Niski przy 40–80 cząsteczkach | 2026 | Ogień rób jako 3–4 klatki sprite’a plus kilka iskier, nie symulację płomienia |
| Błyskawica | Brak sensownej biblioteki 2D | — | Canvas 2D | Bardzo niski | — | Napisz sam: 3–5 odcinków łamanej, jeden biały `fillRect` na cały ekran i wygaszanie alpha |
| Upał i drganie powietrza | Brak dedykowanego narzędzia Canvas 2D | — | Canvas 2D | Bardzo niski | — | Napisz sam: pojedyncze pionowe fale 1 px nad polem, 12–24 piksele, zgodnie z `LIVING_LIGHT_SPEC.md` |
| Mgła | `simplex-noise.js` plus własne gradienty | MIT | Canvas 2D | Niski | 2024 | 3–5 poziomych pasm `globalAlpha` 0,05–0,12; bez `shadowBlur` |

## 3. Czego nie kopiować

### Illuminated.js

**Illuminated.js** robi dokładnie to, czego potrzebuje gra: światła punktowe i cienie od przeszkód. Problemem jest LGPL-3.0. Przy grze w publicznym repo i module ES bez bundlera trudno jednoznacznie rozdzielić „użycie biblioteki” od „utworu pochodnego”. Najbezpieczniej zostawić je jako lekturę i napisać własną nakładkę cieni chunków, tak jak zakłada `LIVING_LIGHT_SPEC.md`.

### Rainyday.js

**Rainyday.js** ma efekt kropli na szybie, ale licencja GPL-2.0 wymagałaby udostępnienia całej gry na tych samych zasadach. Do publicznego repo i przyszłej wersji komercyjnej to zły wybór.

## 4. Implementacja własna

### Deszcz

- 120–180 krótkich kresek 1×3 px.
- Prędkość zależna od `wind.speed`.
- Zapętlanie w obrębie kamery.
- Koszt około 1–2 ms na średnim telefonie.
- Krople rysuj jako `fillRect`, bez `shadowBlur`.

### Grad

- 30–60 białych kropek 2×2 px.
- Krótkie odbicie od ziemi.
- Nie licz fizyki dla każdej kuli; użyj jednego `sin` i licznika życia.

### Śnieg

- 80–140 pikseli z sinusoidalnym dryfem.
- Bez kolizji.
- Przy wichurze zwiększ poziomy wektor, nie liczbę cząsteczek.

### Wiatr

- Przesuwaj górne piksele trawy o 1 px co 0,3–0,5 s.
- Zależność od `x` i czasu.
- Drzewa tylko pochylaj górną częścią sprite’a.
- Nie licz fizyki gałęzi.

### Mgła

- Trzy warstwy poziomych pasm.
- `globalAlpha` w zakresie 0,05–0,12.
- Powolne przesuwanie tekstury szumu.
- Bez pełnoekranowego `multiply` przy każdym obiekcie.

### Upał

- 12–24 pionowe fale 1 px nad polem.
- Co 2–4 s.
- Nie rób pełnoekranowego shadera.
- Efekt ma być ledwo widoczny.

### Błyskawica

- Losuj z deterministycznego PRNG 3–5 punktów łamanej.
- Rysuj białą linię 1–2 px.
- Dodaj pełnoekranowy błysk alpha 0,25–0,45 na 80–140 ms.
- Nie dodawaj dźwięku bez osobnej decyzji.

### Ogień

- Trzy klatki sprite’a 16×24 px.
- Plus 6–10 iskier.
- Ogień nie może być stałym źródłem światła poza obozem, zgodnie z canonem.
- Bez symulacji płynów i bez WebGL.

## 5. Hugging Face

Modele generatywne nie nadają się do renderowania efektów w czasie rzeczywistym na telefonie. Mogą posłużyć wyłącznie do wygenerowania tekstur, np. atlasu dymu, ognia albo kałuż:

| Model | Licencja | Zastosowanie | Uwagi |
|---|---|---|---|
| [FLUX.1-schnell](https://huggingface.co/black-forest-labs/FLUX.1-schnell) | Apache-2.0 | Szybkie generowanie sprite’ów | Do użytku komercyjnego i prywatnego |
| [Qwen-Image](https://huggingface.co/Qwen/Qwen-Image) | Apache-2.0 | Tekstury i atlasy | Dobra jakość, ciężki model |
| Qwen-Image-2.1 | Qwen Research License | — | **Unikać**: tylko cele niekomercyjne |

Wygenerowane obrazy traktuj jako asset, nie jako model w grze. Nie dodawaj do repo wag ani bibliotek typu `diffusers`.

## 6. Rekomendacja dla projektu

Nie wpinaj żadnej z tych bibliotek. Zrób jeden mały moduł `js/effects.js` z czterema emiterami:

- `rain`
- `snow`
- `hail`
- `fire`

Oraz jednym `windField()` opartym na `sin`. Cienie zostaw w osobnym buforze chunka, zgodnie z `LIVING_LIGHT_SPEC.md`.

To da efekt spójny z pixel artem, bez WebGL i bez ryzyka licencyjnego.

## 7. Kolejność wdrożenia

1. `windField()` i falowanie trawy.
2. Deszcz i kałuże.
3. Śnieg i grad.
4. Mgła.
5. Ogień i iskry.
6. Błyskawica.
7. Drganie powietrza przy upale.

Najmniejszy pierwszy krok: dodać `windField(t, x)` zwracający przesunięcie 0–1 px i podłączyć go wyłącznie do widocznych kęp trawy.

## 8. Testy

1. Na telefonie Android gra utrzymuje płynność przez 30 minut.
2. Liczba cząsteczek nie przekracza 250 jednocześnie.
3. Deszcz i śnieg nie powodują migotania przy przewijaniu kamery.
4. Mgła nie zasłania konturu rodziny.
5. Błyskawica nie pojawia się częściej niż raz na 4–8 s.
6. Ogień gaśnie poza obozem.
7. Wszystkie efekty są identyczne dla tego samego seeda.
