# UI_CONTROLS_SPEC — minimalistyczny HUD i sterowanie wieloplatformowe

Dokument projektowo-techniczny dla `post-apo-survival`. Zakres: wejście (PC, dotyk, pad ekranowy), responsywne skalowanie 960×540, HUD oraz panel postoju/plecaka. Nie zmienia kanonu świata ani otwartych decyzji fabularnych.

## 1. Zasady nadrzędne

- Logiczny bufor gry pozostaje **960×540**, pixel art 1:1, `imageSmoothingEnabled = false`, skalowanie nearest-neighbor.
- Canvas jest warstwą świata. HUD, przyciski i panel są **warstwą DOM** nad canvasem — dzięki temu nie są przycinane przez mobilny kadr i zachowują czytelność oraz dostępność.
- Nie ma 18 pasków HP, procentów chorób ani stałej listy przedmiotów. Stan rodziny jest jakościowy i opisowy.
- Jedna rodzina, jedna grupa, jedno pole akcji. Brak trybów „walki” i „eksploracji”.
- Wszystkie wymiary interfejsu w CSS px; wszystkie wymiary świata w px logicznych 960×540.

## 2. Model sterowania

### 2.1 Wspólny stan wejścia

```js
// js/input.js
export const InputSource = Object.freeze({
  KEYBOARD: 'keyboard',
  MOUSE: 'mouse',
  TOUCH: 'touch',
  UI: 'ui'
});

export const MobileControlMode = Object.freeze({
  TOUCH: 'touch', // tap-to-move, jedna ręka
  PAD: 'pad'      // joystick + przyciski, dwie ręce
});

export function createInputState() {
  return {
    move: { x: 0, y: 0 },          // wektor znormalizowany -1..1
    moveTarget: null,               // { x, y } w px świata albo null
    contextPressed: false,          // [E] / przycisk kontekstowy
    panelPressed: false,            // [Tab] / ikona plecaka
    cancelPressed: false,           // Esc / zamknięcie panelu
    pointerWorld: { x: 0, y: 0 },   // ostatnia pozycja kursora w świecie
    secondaryHeld: false,           // PPM — zarezerwowane, bez akcji
    source: InputSource.KEYBOARD,
    mobileMode: MobileControlMode.TOUCH
  };
}
```

`move` jest wyliczany z klawiatury, joysticka lub aktywnego celu kliknięcia. `moveTarget` jest osobnym polem, aby logika ruchu mogła odróżnić sterowanie bezpośrednie od celu.

### 2.2 PC — sterowanie wymienne, bez przełączania trybów

| Wejście | Akcja |
|---|---|
| `WASD` / strzałki | ruch bezpośredni, natychmiast anuluje `moveTarget` |
| `E` | akcja kontekstowa |
| `Tab` | otwórz/zamknij panel postoju |
| `Esc` | zamknij panel lub anuluj cel |
| Lewy klik na ziemi | ustaw cel `click-to-move` i znacznik |
| Lewy klik w HUD/panel | akcja UI; klik nie przechodzi do świata |
| PPM | zarezerwowane pod przyszłe celowanie; obecnie brak akcji |

Zasady:

- Klawiatura i mysz działają jednocześnie. `source` zmienia się na ostatnio użyte urządzenie, ale nie blokuje pozostałych.
- Naciśnięcie klawisza ruchu w tej samej klatce, w której istnieje `moveTarget`, czyści cel. Nie ma opóźnienia ani „przeciągania” postaci do celu.
- Klik na ziemi ustawia cel tylko wtedy, gdy punkt trafia w walkable tile. Klik w przeszkodę ustawia najbliższy walkable punkt lub jest ignorowany (pierwsza wersja: ignorowany).
- Znacznik celu: pierścień 12 px, cztery znaczniki, kolor `#b89a62`, delikatne pulsowanie 0,9–1,1× i zanik po dojściu. Rysowany w warstwie świata, nie w DOM.

### 2.3 Smartfon — dwa tryby, jeden przełącznik

Przycisk `Dotyk / Pad` jest dyskretny, umieszczony w prawym górnym narożniku strefy gry. Wybór zapisujemy w `localStorage` pod kluczem `ui.mobileControlMode`.

#### Tryb Dotyk

- Brak joysticka.
- Tap na ziemi = `setMoveTarget`; gra jedną ręką.
- Tap na przycisk kontekstowy = `contextPressed`; przycisk ma min. 56×56 px.
- Przeciągnięcie po świecie powyżej 12 px nie ustawia celu (ochrona przed przypadkowym tapem).
- Panel otwiera się jako dolna szuflada; zamknięcie przez `Esc`, Back lub tap w tło.

#### Tryb Pad

- Lewy dolny róg: joystick 360°, baza 112 px, gałka 48 px, martwa strefa 0,18.
- Prawy dolny róg: główny przycisk akcji 64 px oraz mniejszy przycisk panelu 44 px.
- Joystick ma priorytet nad `moveTarget` i natychmiast go anuluje.
- Przyciski są w strefie kontrolnej pod kadrem w pionie; w poziomie są półprzezroczyste i odsunięte od safe-area.

### 2.4 Pointer Events

- Wszystkie wejścia wskaźnikowe: `pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `pointerleave`.
- `pointerId` jest śledzony osobno dla joysticka i dla tapów w świat.
- `setPointerCapture` na elemencie, który rozpoczął gest.
- `touch-action: none` na strefie gry i kontrolkach; `user-select: none`.
- UI ma pierwszeństwo w hit-testach. Jeśli pointer trafi w element z `data-ui-hit`, świat nie dostaje zdarzenia.
- Brak zależności od `click` dla sterowania; `click` może obsługiwać wyłącznie dostępne przyciski DOM.

## 3. Skalowanie i kamera mobilna

### 3.1 Układ ekranu

```js
export const LayoutMode = Object.freeze({
  DESKTOP: 'desktop',
  MOBILE_LANDSCAPE: 'mobile-landscape',
  MOBILE_PORTRAIT: 'mobile-portrait'
});
```

| Układ | Strefa gry | Strefa kontrolna | Skalowanie |
|---|---|---|---|
| Desktop | canvas wyśrodkowany, `contain`, tło `#111` | brak stałej strefy | skala całkowita, jeśli możliwa; inaczej `contain` |
| Telefon poziomo | 100% szerokości i wysokości | nakładka na dole, półprzezroczysta | `cover` + lekki zoom kamery |
| Telefon pionowo | górne 65% dostępnej wysokości | dolne 35%, pełne tło | `cover` z kadrem centralnym |

> Od `v0.5.38` nieaktualne: w pionie świat wypełnia cały ekran, a sterowanie leży na nim (`docs/GAME_RULES.md`).

W pionie nie skalujemy sztywnego 16:9 do 390×844. Canvas wypełnia górne 65% przez `object-fit: cover`; świat jest kadrowany wokół rodziny, a nie ściśnięty do 219 px wysokości.

### 3.2 Wzory

```js
const LOGICAL_W = 960;
const LOGICAL_H = 540;

function computeLayout(viewport, safeArea) {
  const portrait = viewport.height > viewport.width;
  const stageH = portrait
    ? Math.round((viewport.height - safeArea.top - safeArea.bottom) * 0.65)
    : viewport.height;

  const scale = Math.max(viewport.width / LOGICAL_W, stageH / LOGICAL_H);

  return {
    mode: portrait ? LayoutMode.MOBILE_PORTRAIT : LayoutMode.MOBILE_LANDSCAPE,
    stage: { x: 0, y: safeArea.top, w: viewport.width, h: stageH },
    controls: portrait
      ? { x: 0, y: safeArea.top + stageH, w: viewport.width, h: viewport.height - stageH - safeArea.bottom }
      : { x: 0, y: viewport.height * 0.66, w: viewport.width, h: viewport.height * 0.34 },
    canvasScale: scale,
    safeArea
  };
}
```

- `canvasScale` dotyczy wyłącznie CSS. Logiczny bufor nadal ma 960×540.
- Kamera dostaje `viewportWorld` wynikający z przycięcia, a nie z rozciągnięcia. Dzięki temu ruch i kolizje pozostają w jednym układzie współrzędnych.
- W pionie kamera centruje rodzinę w **górnych 45% strefy gry**, aby postacie i dymki nie były zasłaniane przez kciuki.
- W poziomie na ekranach < 700 px stosujemy zoom 1,08–1,15×; na większych 1,0×.
- `100dvh` zamiast `100vh`; `env(safe-area-inset-*)` dla notchy i paska gestów.
- `visualViewport` obsługuje zmianę wysokości przy klawiaturze ekranowej.

### 3.3 Pełny ekran

- Dyskretny przycisk 32×32 px w prawym górnym rogu, ikona ramki, bez etykiety na desktopie.
- `requestFullscreen()` wywoływane wyłącznie z gestu użytkownika.
- Po wejściu w pełny ekran ponownie liczony jest layout i kamera.
- Wyjście z pełnego ekranu nie zmienia trybu Dotyk/Pad.

## 4. Minimalistyczny HUD

### 4.1 Co zostaje na ekranie

| Element | Pozycja | Zachowanie |
|---|---|---|
| 6 pul zasobów | górna krawędź strefy gry | zawsze widoczne, ikona + liczba, bez pasków |
| Pasek dymków | góra, pod zasobami | maks. 2 dymki, 1 linia, zanik po 4 s |
| Akcja kontekstowa `[E]` | dół strefy gry, nad kontrolkami | pojawia się tylko przy interakcji |
| Przełącznik Dotyk/Pad | prawy górny róg, mobile | 44×44 px |
| Pełny ekran | prawy górny róg | 32×32 px, dyskretny |
| Wersja gry | lewy dolny róg | `#7d756b`, bez tła i cienia |

Zasoby: `Jedzenie`, `Woda`, `Opał`, `Leki`, `Paliwo`, `Części`. Prezentacja: mała ikona 14×14 px i liczba całkowita. Brak procentów, brak pasków, brak kolorów alarmowych. Zmiana wartości podświetla chip na 300 ms kolorem `#b89a62`.

### 4.2 Pasek dymków

- Styl: papierowy, ciepły beż `#d8c7a3` z ciemnym obrysem, inspirowany „Robin Hood” (1991), ale bez ozdobników i bez animowanych ogonków.
- Maksymalnie dwa dymki jednocześnie; nowy wypycha najstarszy.
- Treść: jedna linia, maks. 48 znaków, bez logów systemowych.
- Dymki nie blokują kliknięć (`pointer-events: none`).
- Przykłady: „Matka: front bliżej, niż myślała.”, „Ojciec: siekiera stępiona.”, „Dziecko: zimno.”

### 4.3 Akcja kontekstowa

- Desktop: mały prostokąt `[E] Wejdź` / `[E] Przeszukaj` przy dolnej krawędzi kadru.
- Mobile Dotyk: duży przycisk 64×64 px z ikoną i krótkim czasownikiem.
- Mobile Pad: przycisk `E` 56×56 px po prawej.
- Jedna akcja na raz. Priorytet: drzwi > mebel > pojazd > zbiórka.

## 5. Panel postoju/plecaka

### 5.1 Forma

- Otwieranie: `Tab`, ikona plecaka lub gest z górnej krawędzi w dół.
- Desktop: panel 360 px z prawej, wysokość 100%, tło `#1a1a1a` z 92% kryciem, delikatna ramka `#3b352d`.
- Telefon: dolna szuflada 72% wysokości, zaokrąglone 8 px, uchwyt do przeciągania.
- Zamknięcie: `Esc`, `Tab`, tap w tło, przycisk „Zamknij”.
- Animacja: 180 ms `ease-out`; bez rozmycia i bez sprężyn.

### 5.2 Zawartość

Panel ma trzy sekcje, przewijane niezależnie:

1. **Rodzina** — jakościowy stan Ojca, Matki i Dziecka. Przykład: „Ojciec — zmęczony, przemarznięty, siekiera stępiona”. Bez liczb i pasków.
2. **Działania** — gotowanie Matki i naprawa siekierki Ojca.
3. **Zasoby** — te same 6 pul, większe ikony i krótki opis.

Gotowanie:

```js
export const COOK_RECIPE = Object.freeze({
  id: 'rosol',
  label: 'Rosół',
  cost: { food: 2, water: 1, fuel: 1 },
  yields: { portions: 4, warmth: 1, fatigueRelief: 1 }
});
```

Przycisk jest aktywny tylko przy pełnym koszcie. Po ugotowaniu pokazujemy krótki dymek i zmniejszamy zasoby; bez ekranu wyniku.

Siekiera:

```js
export const AXE_STATE = Object.freeze({
  SHARP: 'sharp',
  DULL: 'dull',
  BROKEN: 'broken'
});
```

Naprawa kosztuje 1 `Części` i przenosi stan o jeden poziom w górę. Panel pokazuje wyłącznie opis jakościowy: „ostra”, „stępiona”, „zniszczona”.

### 5.3 Nawigacja i dostępność

- Klawiatura: `Tab`/`Shift+Tab` po elementach, strzałki między sekcjami, `Enter`/`Space` aktywuje, `Esc` zamyka.
- Fokus uwięziony w panelu; po zamknięciu wraca do canvasa.
- Wszystkie przyciski min. 44×44 px; na telefonie 48×48 px.
- `aria-label` dla ikon, `role="dialog"`, `aria-modal="true"`.
- Panel nie zatrzymuje świata, ale wstrzymuje ruch rodziny i zużycie czasu.

## 6. Architektura modułów

### 6.1 `js/input.js`

```js
export class InputController {
  constructor(canvas, ui, options = {}) {}
  update(dt) {}
  consume() {}          // zwraca snapshot i czyści jednorazowe akcje
  setMoveTarget(x, y) {}
  clearMoveTarget() {}
  setMobileMode(mode) {}
  destroy() {}
}
```

Odpowiedzialność: nasłuchy, normalizacja wektora, pointer capture, joystick, tap-to-move, anulowanie celu. Zero rysowania i zero logiki rodziny.

### 6.2 `js/ui.js`

```js
export function createUI(root, callbacks) {
  return {
    state: {
      mobileMode: 'touch',
      panelOpen: false,
      panelTab: 'family',
      resources: { food: 0, water: 0, fuel: 0, medicine: 0, gasoline: 0, parts: 0 },
      contextAction: null,
      bubbles: []
    },
    setResources(next) {},
    setContextAction(action) {},
    pushBubble(text) {},
    openPanel(tab) {},
    closePanel() {},
    syncLayout(layout) {},
    destroy() {}
  };
}
```

Odpowiedzialność: DOM HUD, panel, przyciski, focus, `localStorage`, pełny ekran. `ui.js` nie zna pozycji rodziny ani świata.

### 6.3 Integracja w pętli

```js
const input = new InputController(canvas, ui);
const snapshot = input.consume();

if (snapshot.moveTarget) family.setTarget(snapshot.moveTarget);
if (snapshot.move.x || snapshot.move.y) family.move(snapshot.move, dt);
if (snapshot.contextPressed) game.interact();
```

`index.html` pozostaje cienkim punktem wejścia. Nowe moduły są importowane natywnie, bez bundlera.

## 7. Wydajność

- HUD aktualizowany tylko przy zmianie wartości, nie co klatkę.
- Dymki i panel to DOM; canvas nie przerysowuje UI.
- Znacznik celu rysowany jednym `arc` + cztery krótkie linie.
- Joystick aktualizuje transformację CSS, nie powoduje reflow układu.
- Brak `box-shadow`, `filter: blur` i animacji `width/height` w pętli.
- `will-change: transform` wyłącznie na gałce joysticka i szufladzie panelu.

## 8. Kolejność wdrożenia

### Najmniejszy sensowny pierwszy krok

1. Wydziel obecne sterowanie z `index.html` do `js/input.js` bez zmiany zachowania: klawiatura, joystick, `[E]`, `pointerdown`.
2. Dodaj `createInputState()` i `consume()`; podłącz pętlę do snapshotu.
3. Dodaj warstwę `js/ui.js` z pustym HUD i layoutem responsywnym; przenieś przycisk pełnego ekranu i przełącznik Dotyk/Pad.
4. Dodaj `click-to-move` na PC oraz anulowanie celu przez WASD/strzałki.
5. Dodaj tryb Dotyk (tap-to-move) i Pad (joystick + przyciski) z zapisem wyboru.
6. Dodaj 6 pul zasobów, kontekstowe `[E]` i pasek dymków.
7. Dodaj panel z sekcją Rodzina i prostą naprawą siekierki.
8. Podłącz gotowanie Matki i zużycie zasobów.

Każdy punkt to osobny, mały commit. Punkty 1–4 nie wymagają zmian w generatorze świata.

## 9. Testy akceptacyjne

- PC: `WASD` i strzałki działają naprzemiennie z myszą bez przełączania trybu.
- PC: klik w ziemię ustawia znacznik; pierwszy ruch klawiszem usuwa cel w tej samej klatce.
- PC: klik w panel nie przesuwa rodziny.
- Mobile 390×844: strefa gry zajmuje ok. 65% wysokości, kontrolki 35%, brak mikroskopijnego paska 16:9.
- Mobile poziomo: brak czarnych pasów, lekki zoom, przyciski w safe-area.
- Dotyk: tap w ziemię prowadzi rodzinę; tap w przycisk kontekstowy nie ustawia celu.
- Pad: joystick anuluje cel; martwa strefa nie powoduje drgań.
- Panel: otwiera się z `Tab`, zamyka `Esc`, fokus wraca do gry.
- HUD: brak pasków HP; zasoby zawsze czytelne, dymki nie blokują kliknięć.
- Canvas: `imageSmoothingEnabled = false`, brak rozmycia pixel artu.

## 10. Otwarte decyzje

Brak decyzji fabularnych wymaganych przez ten dokument. PPM pozostaje zarezerwowane i nie otrzymuje akcji do czasu odrębnej specyfikacji celowania lub narzędzi.
