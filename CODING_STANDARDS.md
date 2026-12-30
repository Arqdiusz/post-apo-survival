# CODING_STANDARDS — Post-Apo Road Trip

Ten dokument definiuje standardy programistyczne, architekturę kodu oraz workflow pracy w repozytorium `post-apo-survival`. Każdy wątek programistyczny ma bezwzględny obowiązek stosować się do poniższych wytycznych.

---

## 1. Żelazne reguły workflow (Git & Wersjonowanie)

1. **Obowiązek finalizacji zadania:**  
   Każdy agent kończący pracę musi:
   - Zacommitować zmiany z czytelnym komunikatem (`git commit -m "..."`).
   - Scalić je do gałęzi `main`.
   - Wypchnąć na zdalne repozytorium (`git push origin main`).
2. **Wersjonowanie gry (Lewy Dolny Róg):**  
   - W kodzie (`index.html` lub dedykowanym module konfiguracyjnym) musi istnieć stała `GAME_VERSION = "v0.X.Y"`.
   - Każde wdrożone zadanie podbija wersję (np. `v0.1.0` przy T1, `v0.1.1` przy T2).
   - Wersja musi być dyskretnie wyświetlana w lewym dolnym rogu ekranu (kolor `#7d756b`, mały pixelowy font, brak cieni i rozpraszaczy), tak aby zawsze było widać, na którym buildzie pracujemy.

---

## 2. Architektura i separacja odpowiedzialności (Separation of Concerns)

Kod nie może być jednym monolitem. Dzielimy go na cztery niezależne warstwy:

1. **Model / State (Stan gry):**  
   Czyste dane i struktury (pozycje postaci, `locationId`, seed, ekwipunek, stan drzwi). Zero kodu Canvasa, zero rysowania.
2. **Systems / Logic (Logika i fizyka):**  
   Funkcje `update(dt)`, testy kolizji, wyzwalacze wejść, ruch, proceduralne generowanie. Przeliczają stan gry bez bezpośredniego odwoływania się do widoku.
3. **Renderer / View (Warstwa graficzna):**  
   Funkcje `render(ctx)` przyjmujące stan i rysujące na buforze `960×540`. Renderer wyłącznie **odczytuje** stan – pod żadnym pozorem nie modyfikuje współrzędnych ani logiki gry.
4. **Input (Sterowanie):**  
   Zbiera dane z klawiatury i touch joysticka, normalizuje wektor ruchu `(dx, dy)` i wystawia go dla logiki.

---

## 3. Struktura plików (`/js/`)

Stosujemy **natywne moduły ES6 (`import` / `export`)** działające bezpośrednio w przeglądarce (bez bundlerów typu Webpack/Vite).

Docelowy podział katalogów:
```text
index.html              <-- Kontener canvasa, HUD, import punktu wejścia
js/
├── main.js             <-- Pętla gry (loop, update, render, resize)
├── config.js           <-- GAME_VERSION, rozdzielczość 960x540, stałe fizyki i palety
├── input.js            <-- Klawiatura i dotykowy joystick
├── world.js            <-- Chunki, deterministyczny generator terenu, kamera
├── collisions.js       <-- OBB, odcinki, koła, rejestr przeszkód
├── family.js           <-- Stan rodziny, animacja chodu, rysowanie postaci
├── interiors.js        <-- Stan lokacji, rzuty pokoi, ściany, meble (etap T1–T4)
└── inventory.js        <-- Przedmioty, ekwipunek, przeszukiwanie (etap T5)
```

**Zasada:** Nowa duża mechanika (np. system wnętrz) nie może być dopisywana na koniec `index.html`. Powstaje w osobnym module w `js/` i jest importowana.

---

## 4. Czystość kodu i dobre praktyki

- **Brak Magic Numbers:** Wszystkie stałe wymiary, czasy przejścia czy kolory lądują w stałych w `config.js` lub u góry modułu.
- **Pojedyncza odpowiedzialność (Single Responsibility):** Funkcje powinny być małe i robić jedną rzecz (np. `checkDoorTrigger(player, doorRect)` zamiast wielkiej funkcji obsługującej całą logikę).
- **Pixel art 1:1 i stała rozdzielczość:** Obliczenia logiki i bufora zawsze w logicznym `960×540` z `imageSmoothingEnabled = false`.
