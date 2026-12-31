# Raport projektowo-techniczny — turowe spotkania

**Projekt:** Post-Apo Road Trip  
**Zakres:** rzadkie, groźne spotkania ze zwierzęciem lub zdesperowanym człowiekiem  
**Technologia:** HTML5 Canvas 2D, czysty ES6, `960×540`, pixel art 1:1  
**Zasada nadrzędna:** walka jest porażką decyzji, nie główną pętlą gry

## 1. Model tury

Spotkanie nie jest walką turową w rozumieniu RPG. To **impas** — kilka sekund napięcia, w którym rodzina próbuje rozwiązać sytuację bez rozlewu krwi. Gracz widzi zagrożenie, odległość i zachowanie zwierzęcia/człowieka, a następnie wybiera jedną z 3–4 dostępnych reakcji.

### Stan spotkania

| Wymiar | Wartości | Znaczenie |
|---|---|---|
| Dystans | `far` / `near` / `close` | Daleko, blisko, zwarcie |
| Zagrożenie | `alert` / `aggressive` / `spooked` | Czujne, agresywne, spłoszone |
| Presja | ukryta `0–5` | Narastanie napięcia; brak paska na ekranie |
| Tura | `1–6` | Po 6. turze impas zawsze się kończy |

Presja rośnie, gdy rodzina zostaje w miejscu, podchodzi za blisko albo wykonuje gwałtowną akcję. Przy `pressure = 5` następuje krytyczny finał — obsługiwany jako **zły sen**, nie ekran Game Over.

### Cztery akcje podstawowe

Każda tura pokazuje maksymalnie cztery akcje. Piąta, „Ostatnia próba”, pojawia się wyłącznie w zwarciu.

| Akcja | Kto działa | Efekt | Koszt / ryzyko |
|---|---|---|---|
| `retreat` — Cofnij się wolno | cała rodzina | zwiększa dystans, obniża presję | przy `aggressive` może prowokować pościg |
| `deter` — Zrób hałas, zastaw się | Ojciec | odstrasza zwierzę, pokazuje siłę człowiekowi | hałas może ściągnąć uwagę; Ojciec traci zmęczenie |
| `assess` — Czytaj zamiary, mów spokojnie | Matka | obniża presję, zmienia stan zagrożenia, otwiera negocjację | nie działa na ranne lub głodne zwierzę w zwarciu |
| `shelter` — Schowaj dziecko, obserwuj | Dziecko | chroni Dziecko, odsłania drogę ucieczki | zajmuje turę; przy `close` i `aggressive` podnosi presję |
| `last_resort` — Uderz lub odepchnij | Ojciec | natychmiast kończy impas | rana, moralne obciążenie, możliwa utrata siekiery |

Akcje nie mają procentowej szansy trafienia. Rzut `2d6` określa wyłącznie **przebieg konsekwencji**:

- `2–6` — eskalacja: presja +2, zagrożenie przechodzi w `aggressive` albo dystans maleje.
- `7–9` — częściowy sukces: presja +1, ale sytuacja pozostaje nierozstrzygnięta.
- `10–12` — sukces: presja −1, zagrożenie przechodzi w `spooked` lub `alert`.
- Modyfikator roli: Ojciec `+1` przy `deter` i `last_resort`, Matka `+2` przy `assess` wobec człowieka, Dziecko `+1` przy `shelter`, ale `−1`, gdy jego morale jest krytyczne.

### Przejścia stanów

```text
alert ──(presja +2 albo 2 tury w close)──> aggressive
alert ──(udany deter/assess)──────────────> spooked
aggressive ──(udany deter)────────────────> spooked
aggressive ──(udany retreat)──────────────> alert
spooked ──(1 tura bez pościgu)────────────> koniec: ESCAPED / DETERRED
```

Impas kończy się jednym z czterech wyników: `ESCAPED`, `DETERRED`, `PASSED`, `CRITICAL`. Wynik `CRITICAL` uruchamia sekwencję złego snu i powrót do ostatniego bezpiecznego odpoczynku.

## 2. Zwierzę kontra człowiek

Najważniejsza różnica: **zwierzę reaguje na bodźce, człowiek na intencje**. Zwierzęcia nie można negocjować ani „pokonać” rozmową. Człowieka nie da się skutecznie odstraszyć samym hałasem, jeśli jest zdesperowany.

| Aspekt | Zwierzę | Człowiek |
|---|---|---|
| Motywacja | głód, strach, terytorium, potomstwo | woda, jedzenie, schronienie, broń, samotność |
| Główna reakcja | odstraszenie, wycofanie, zachowanie dystansu | ocena zamiarów, rozmowa, wymiana, blef |
| Rola Matki | czyta zachowanie i zamiary | negocjuje i szuka wspólnego interesu |
| Rola Ojca | hałas, postawa, siekiera jako zastaw | blokuje drogę, pokazuje siłę, ale nie atakuje pierwszy |
| Rola Dziecka | schowanie się i obserwacja | spostrzeżenie przedmiotu, rany, drugiej osoby w tle |
| Eskalacja | szybka, instynktowna | wolniejsza, ale bardziej nieprzewidywalna |
| Zakończenie | zwierzę odchodzi lub zostaje ranne | człowiek odchodzi, zostaje odprawiony albo okrada rodzinę |

### Szablony spotkań

#### 1. Wilk na skraju lasu — `wolf_edge`

**Typ:** zwierzę, głód, `alert`  
**Otwarcie:** „Wśród pni coś się porusza. Wilk nie podchodzi. Stoi w miejscu i patrzy na Dziecko.”

- `deter`: Ojciec uderza siekierą w pień. Sukces — wilk znika między drzewami. Porażka — zwierzę robi dwa kroki naprzód.
- `assess`: Matka zauważa, że wilk nie jest wściekły, tylko głodny i niepewny. Sukces — presja spada, można przejść łukiem.
- `shelter`: Dziecko chowa się za Ojcem i wskazuje boczną ścieżkę. Sukces — rodzina zyskuje bezpieczną trasę.
- `retreat`: wolne wycofanie bez odwracania się plecami.

**Kanoniczny finał:** wilk nigdy nie atakuje, jeśli rodzina zachowa dystans. Atak następuje wyłącznie po `last_resort` albo przy presji 5.

#### 2. Dzik z warchlakami — `boar_family`

**Typ:** zwierzę, terytorium, `aggressive` od początku  
**Otwarcie:** „Między drzewami stoi locha. Za nią trzy małe. Nie cofnie się pierwsza.”

- `retreat` jest jedyną w pełni bezpieczną akcją do momentu zwiększenia dystansu.
- `deter` może pogorszyć sytuację, jeśli rodzina jest w `close`.
- `assess`: Matka rozpoznaje, że zwierzę broni przejścia, a nie poluje.
- `shelter`: Dziecko musi stać nieruchomo i nie krzyczeć; Matka je przytrzymuje.

**Kanoniczny finał:** dzik odchodzi, gdy rodzina opuści jego strefę. Ranny dzik jest możliwy tylko po `last_resort` i oznacza moralny ciężar, nie trofeum.

#### 3. Bezpański pies — `stray_dog`

**Typ:** zwierzę, strach i głód, `alert`  
**Otwarcie:** „Pies stoi przy porzuconej torbie. Nie szczeka. Ma podkulony ogon i mokry pysk.”

- `assess`: Matka ocenia, czy pies jest chory, ranny czy tylko głodny.
- `deter`: hałas może go spłoszyć, ale też sprowokować, jeśli pies broni jedzenia.
- `shelter`: Dziecko może powoli odłożyć kawałek jedzenia i cofnąć się.
- `retreat`: bezpieczne ominięcie bez kontaktu.

**Kanoniczny finał:** pies może odejść, zostać nakarmiony albo pójść za rodziną na krótki dystans. Nie staje się stałym towarzyszem bez osobnej decyzji projektowej.

#### 4. Desperat przy studni — `desperate_man_well`

**Typ:** człowiek, pragnienie, `alert`  
**Otwarcie:** „Przy studni klęczy mężczyzna z pustą butelką. Podnosi wzrok, gdy słyszy kroki.”

- `assess`: Matka zauważa, że nie ma broni, ale ma popękane dłonie i nie potrafi utrzymać wzroku.
- `deter`: Ojciec zastawia sobą dostęp do wody. Sukces — człowiek się cofa; porażka — wpada w panikę.
- `retreat`: rodzina odchodzi bez dzielenia się wodą. Koszt: morale.
- `trade`: oddanie 1 Wody może zakończyć spotkanie bez przemocy, ale uszczupla zapas.

**Kanoniczny finał:** człowiek odchodzi z wodą albo bez niej. Nie zostaje wrogiem ani członkiem drużyny.

#### 5. Ranny obcy na poboczu — `wounded_traveler`

**Typ:** człowiek, choroba i strach, `alert`  
**Otwarcie:** „Ktoś siedzi pod znakiem drogowym. Ma zabrudzoną nogawkę i patrzy na plecaki, nie na twarze.”

- `assess`: Matka ocenia ranę i ryzyko zakażenia.
- `shelter`: Dziecko zauważa świeże ślady innego człowieka w błocie — ktoś może czekać w pobliżu.
- `retreat`: ominięcie kosztuje czas, ale nie angażuje rodziny.
- `help`: użycie 1 Leku zatrzymuje impas, ale Matka musi się do niego zbliżyć.

**Kanoniczny finał:** pomoc nie jest nagradzana lootem. Nagrodą jest informacja, spokój albo późniejsza krótka scena.

#### 6. Złodziej nocą — `night_scavenger`

**Typ:** człowiek, oportunizm, `aggressive`  
**Otwarcie:** „Coś przesuwa się między drzewami za obozem. Potem słychać cichy brzęk metalowej puszki.”

- `deter`: Ojciec robi hałas i zapala latarkę. Sukces — postać ucieka; porażka — ktoś zabiera część zapasów.
- `assess`: Matka nasłuchuje i ocenia, czy to jedna osoba, czy ktoś odwraca uwagę.
- `shelter`: Dziecko zostaje przy ogniu i nie gasi światła.
- `last_resort`: walka w ciemności — najgorszy możliwy wybór.

**Kanoniczny finał:** złodziej ucieka z jedzeniem albo bez niego. Nie wraca jako „boss” ani przedstawiciel frakcji.

## 3. Prezentacja na `960×540`

Spotkanie rozgrywa się w tym samym świecie, bez cięcia do osobnego ekranu. Kamera zachowuje wysoki rzut ~80°, ale wykonuje krótki zoom i ustawia rodzinę oraz zagrożenie w jednej kompozycji.

### Kadr i kamera

- Zoom z `1.0` do `1.55×` w `1.2 s`, wyłącznie w trakcie impasu.
- Punkt zainteresowania: `55%` kadru na zagrożeniu, `45%` na rodzinie.
- Świat w tle zostaje przyciemniony winietą `18–24%`, bez rozmycia — pixel art pozostaje ostry.
- Po zakończeniu impasu kamera wraca do normalnego dystansu w `0.8 s`.
- Odległość jest pokazywana przez **pozycję i skalę sylwetek**, nie przez licznik metrów.

### Czytelność stanu zagrożenia

| Stan | Zwierzę | Człowiek |
|---|---|---|
| `alert` | uszy uniesione, ciężar na tylnych łapach | dłonie luźno, wzrok na rodzinie |
| `aggressive` | niska głowa, napięte łapy, otwarty pysk | skulona postawa, dłoń przy kieszeni lub narzędziu |
| `spooked` | odwrócona sylwetka, ruch w tył | cofanie się, unikanie wzroku |

Nie dodajemy ikony „HP” ani paska wroga. Jedynym stałym elementem interfejsu jest **dyskretny znacznik dystansu**: trzy małe kreski obok zagrożenia, z których wypełnione są odpowiednio jedna, dwie lub trzy. To wskaźnik odległości, nie zdrowia.

### Dymki i komunikaty

- Wykorzystujemy istniejący górny pasek `js/dialogue.js` z ogonkiem wskazującym mówcę.
- Jedna kwestia na turę, maksymalnie dwie linie, bez „ściany tekstu”.
- Rezultat akcji pojawia się jako krótki komunikat na dole: „Wilk cofa się o dwa kroki.” przez `1.4 s`.
- Kronika zapisuje tylko momenty przełomowe: pierwsze spotkanie, użycie siekiery, zły sen — nie każdą turę.

### Sterowanie PC i telefon

Na desktopie akcje są widoczne jako poziomy pasek czterech przycisków u dołu ekranu:

```text
[1] Cofnij się     [2] Zastaw się     [3] Mów spokojnie     [4] Schowaj dziecko
```

- Klawisze `1–4`, strzałki do podświetlenia, `Enter` lub `E` do zatwierdzenia.
- Przycisk `last_resort` pojawia się tylko w zwarciu jako osobny, przygaszony przycisk `[5]`.
- Na telefonie actions trafiają do dedykowanej strefy sterowania pod canvasem jako siatka `2×2`, z polami dotykowymi minimum `64×44 px`.
- Nie używamy joysticka w trybie impasu. Gracz nie steruje ruchem — wybiera reakcję.
- Tapnięcie w dymek zamyka go, zgodnie z obecnym zachowaniem `dialogue.js`.

### Zły sen

Po wyniku `CRITICAL` nie ma ekranu „Przegrałeś”. Następuje sekwencja:

1. `0.6 s` odbarwienia i spowolnienia dźwięku.
2. Krótki biały błysk i cisza.
3. Rodzina budzi się w ostatnim bezpiecznym odpoczynku.
4. Komunikat: „Ojciec budzi się gwałtownie. To był tylko sen.”
5. Kara: `−4 morale` dla śpiącego rodzica i `−2` dla pozostałych, bez utraty przedmiotów i bez trwałej śmierci.

## 4. Struktura danych i maszyna stanów

Moduł `js/encounters.js` zawiera wyłącznie stan i logikę. Nie zna Canvasu, DOM ani `index.html`. Deterministyczny generator jest przekazywany z zewnątrz.

```js
export const DISTANCE = Object.freeze({
  FAR: 'far',
  NEAR: 'near',
  CLOSE: 'close'
});

export const THREAT = Object.freeze({
  ALERT: 'alert',
  AGGRESSIVE: 'aggressive',
  SPOOKED: 'spooked'
});

export const PHASE = Object.freeze({
  INTRO: 'intro',
  PLAYER_TURN: 'player_turn',
  RESOLVE: 'resolve',
  ENDED: 'ended'
});

export const OUTCOME = Object.freeze({
  ESCAPED: 'escaped',
  DETERRED: 'deterred',
  PASSED: 'passed',
  CRITICAL: 'critical'
});
```

### Szablon spotkania

```js
export const ENCOUNTERS = Object.freeze([
  {
    id: 'wolf_edge',
    kind: 'animal',
    actor: 'wolf',
    weight: 10,
    conditions: {
      phase: ['dusk', 'night'],
      location: ['forest_edge', 'roadside'],
      weather: ['clear', 'fog', 'snow']
    },
    start: {
      distance: DISTANCE.FAR,
      threat: THREAT.ALERT,
      pressure: 0
    },
    opening: 'Wśród pni coś się porusza. Wilk nie podchodzi. Stoi w miejscu i patrzy na Dziecko.',
    actions: ['retreat', 'deter', 'assess', 'shelter'],
    criticalLine: 'Wilk zrywa się do biegu. Ojciec krzyczy, żeby dzieciak się nie ruszał.'
  }
]);
```

### Stan i akcje

```js
export function createEncounterState(template, seed) {
  return {
    id: template.id,
    templateId: template.id,
    seed,
    phase: PHASE.INTRO,
    turn: 0,
    distance: template.start.distance,
    threat: template.start.threat,
    pressure: template.start.pressure,
    outcome: null,
    log: []
  };
}

export function getAvailableActions(state, templates) {
  if (!state || state.phase !== PHASE.PLAYER_TURN) return [];
  const template = templates.find((t) => t.id === state.templateId);
  if (!template) return [];

  return template.actions.filter((actionId) => {
    if (actionId === 'last_resort') {
      return state.distance === DISTANCE.CLOSE;
    }
    return true;
  });
}
```

### Rozstrzygnięcie tury

```js
const ACTION_RULES = Object.freeze({
  retreat: { role: 'family', pressure: -1, distance: 1 },
  deter: { role: 'father', pressure: -1, threat: THREAT.SPOOKED },
  assess: { role: 'mother', pressure: -1, threat: THREAT.ALERT },
  shelter: { role: 'child', pressure: 0, protectChild: true },
  last_resort: { role: 'father', pressure: 2, threat: THREAT.AGGRESSIVE }
});

function roll2d6(rng) {
  return rng.int(1, 6) + rng.int(1, 6);
}

export function resolveAction(state, actionId) {
  if (!state || state.phase !== PHASE.PLAYER_TURN) {
    return { ok: false, reason: 'not_player_turn' };
  }

  const rule = ACTION_RULES[actionId];
  if (!rule) return { ok: false, reason: 'unknown_action' };

  const total = roll2d6(state.rng);
  const result = total <= 6 ? 'fail' : total <= 9 ? 'partial' : 'success';

  state.turn += 1;

  if (result === 'fail') {
    state.pressure = Math.min(5, state.pressure + 2);
    if (actionId === 'retreat') {
      state.distance = DISTANCE.NEAR;
    }
  } else if (result === 'partial') {
    state.pressure = Math.min(5, state.pressure + 1);
  } else {
    state.pressure = Math.max(0, state.pressure + rule.pressure);

    if (rule.distance) {
      state.distance = state.distance === DISTANCE.FAR
        ? DISTANCE.FAR
        : state.distance === DISTANCE.NEAR
          ? DISTANCE.FAR
          : DISTANCE.NEAR;
    }

    if (rule.threat) {
      state.threat = rule.threat;
    }
  }

  if (state.pressure >= 5) {
    state.outcome = OUTCOME.CRITICAL;
    state.phase = PHASE.ENDED;
  } else if (state.threat === THREAT.SPOOKED && state.turn > 0) {
    state.outcome = OUTCOME.DETERRED;
    state.phase = PHASE.ENDED;
  } else if (state.turn >= 6) {
    state.outcome = OUTCOME.PASSED;
    state.phase = PHASE.ENDED;
  } else {
    state.phase = PHASE.PLAYER_TURN;
  }

  state.log.push({ turn: state.turn, actionId, result, total });
  return { ok: true, result, total, state };
}
```

### Najmniejszy pierwszy krok wdrożenia

1. Dodać `js/encounters.js` z powyższymi stałymi, jednym szablonem `wolf_edge` i czterema akcjami.
2. Nie podpinać jeszcze renderowania ani `index.html`. Uruchomić moduł w konsoli przez `createEncounterState` i `resolveAction`.
3. Sprawdzić determinizm: ten sam seed i ta sama sekwencja akcji muszą dawać identyczny wynik.
4. Dodać drugi szablon — `desperate_man_well` — i sprawdzić różnicę w akcji `assess`.
5. Dopiero potem dodać zoom kamery, pasek akcji i wywołanie złego snu z poziomu pętli gry.

To pozwala odseparować matematykę impasu od UI i uniknąć sytuacji, w której nowy system zaczyna żyć własnym życiem w `index.html`.

## Otwarte decyzje

- Czy Dziecko może zostać automatycznie schowane przez rodzica, czy zawsze wymaga to osobnej akcji gracza?
- Czy ten sam człowiek może pojawić się w późniejszym spotkaniu, czy każda postać jest jednorazowa?
- Czy `last_resort` może zakończyć się trwałym okaleczeniem zwierzęcia lub człowieka, czy zawsze kończy się na ucieczce i moralnym koszcie?

Nie rozstrzygam tych punktów w specyfikacji — wymagają decyzji użytkownika przed implementacją pełnego systemu.
