# Raport projektowo-techniczny — ekonomia zasobów, gotowanie i mikro-eventy

**Projekt:** Post-Apo Road Trip  
**Typ dokumentu:** specyfikacja projektowo-techniczna  
**Plik docelowy:** `docs/RESOURCE_ECONOMY_SPEC.md`  
**Kontekst:** HTML5 Canvas 2D + natywne ES6, 960×540, pixel art 1:1, kamera ~80°  
**Zasady:** brak grindu, brak respawnu zasobów, proste pule zamiast dziesiątek przedmiotów, rodzina jako jeden zespół

> Raport jest zgodny z `docs/RESEARCH_BRIEF.md`. Nie rozstrzyga otwartych decyzji fabularnych i nie zakłada stałej bazy, frakcji ani walki.

## 1. Pule zasobów i flavor text

Przyjmujemy pięć ogólnych pul, bez pojedynczych przedmiotów typu „bat”, „puszka fasoli” czy „klucz 13”. Konkretne nazwy pojawiają się wyłącznie w opisach.

| Pula | Jednostka | Zużycie | Przykład zastosowania |
|---|---|---|---|
| Jedzenie | porcja | szybkie jedzenie: 1 porcja dla jednej osoby | baton, krakersy, sucha konserwa |
| Woda | porcja | picie: 1 porcja dla jednej osoby | butelka, kanister, deszczówka |
| Leki | dawka | opatrunek, lek, wsparcie choroby | tabletki, bandaże, zioła |
| Paliwo | jednostka | jazda, objazd, agregat | benzyna, ropa, resztka w kanistrze |
| Części | sztuka | naprawa auta, pompy, traktora | pasek, śruba, przewód |

### Kalibracja potrzeb

Wartości są spięte z modelem rodziny z `FAMILY_MODEL_SPEC.md`, gdzie potrzeby mają skalę 0–100.

- 1 Jedzenie = około 30 punktów potrzeby `food` dla jednej osoby.
- 1 Woda = około 60 punktów potrzeby `water` dla jednej osoby.
- Dziennie rodzina zużywa około 4–5 porcji Jedzenia i 3–4 porcje Wody.
- Start: Jedzenie 10, Woda 8, Leki 2, Paliwo 6, Części 3.
- Maksimum pul: Jedzenie 99, Woda 99, Leki 12, Paliwo 24, Części 12.

Szybkie jedzenie w drodze nie otwiera ekwipunku ani nie zatrzymuje gry. Zużywa 1 porcję i pokazuje jedną krótką linię na 2–3 sekundy.

### Flavor text

Opisy są deterministyczne dla danego `seed` i nie powtarzają się natychmiast. Nie tworzą nowych przedmiotów — tylko komentują zużycie lub znalezienie puli.

| Sytuacja | Przykładowe linie |
|---|---|
| Znaleziono Jedzenie | „Puszka fasoli bez etykiety. Ktoś odłożył ją na później.” |
| Znaleziono Wodę | „Butelka po wodzie mineralnej. Metka odpadła dawno temu.” |
| Znaleziono Leki | „Pudełko po aspirynie. Zostały trzy tabletki.” |
| Znaleziono Części | „Garść śrub i kawałek paska klinowego.” |
| Szybkie jedzenie | „-1 Jedzenie: suchy baton i krakersy.” |
| Szybkie picie | „-1 Woda: letnia woda z metalowym posmakiem.” |
| Szybkie leczenie | „-1 Leki: gorzka tabletka popita resztką wody.” |

Zasada: maksymalnie jedno zdanie, bez modala, bez listy przedmiotów i bez liczb poza samym kosztem.

## 2. Gotowanie Matki na postoju

Gotowanie jest dostępne tylko podczas postoju, gdy Matka jest zdrowa lub osłabiona — nie w trakcie jazdy i nie podczas krytycznego stanu. Gracz wybiera przepis z krótkiej listy, potwierdza, a czas gry przesuwa się o 20–60 minut. Zero minigier, zero układania składników.

| Przepis | Koszt | Czas | Efekt na każdą obecną osobę | Dodatkowo |
|---|---:|---:|---|---|
| Ciepły rosół | 2 Jedzenie + 1 Woda | 45 min | +40 sytości, +12 ciepła, -4 zmęczenia, +3 morale | buff „Ciepły posiłek” na 8 h: regeneracja zmęczenia +25%, wsparcie choroby +10% |
| Zacierka z suszonym mięsem | 3 Jedzenie + 1 Woda | 60 min | +55 sytości, +8 ciepła, -6 zmęczenia, +2 morale | najsolidniejszy posiłek; nie daje buffa |
| Kasza z warzywami | 2 Jedzenie + 1 Woda | 40 min | +35 sytości, +5 ciepła, +2 morale | buff „Syty odpoczynek” na 8 h: sen regeneruje zmęczenie o 15% szybciej |
| Rozgrzewający wywar z ziołami | 1 Jedzenie + 1 Woda | 20 min | +15 sytości, +18 ciepła, +2 morale | skraca rekonwalescencję o 2 h, nie leczy choroby |

Rosół jest celowo „sytością jak 4 porcje”: 3 osoby dostają po 40 punktów, czyli łącznie 120 punktów, równowartość czterech porcji po 30 punktów. Kosztuje 2 porcje Jedzenia, więc gotowanie daje realną oszczędność, ale wymaga postoju i wody.

### Zasady bez mikrozarządzania

- Jeden gotowany posiłek na dobę postoju; kolejny tego samego dnia nie daje buffa.
- Gotowanie nie zużywa paliwa ani części — piec/ognisko jest częścią sceny postoju.
- Chory członek rodziny je automatycznie, jeśli jest w rodzinie; nie trzeba klikać każdej osoby osobno.
- Buffy nie stackują się. Nowy posiłek zastępuje poprzedni.
- Nie ma „nieudanego dania”. Przy braku składników przepis jest po prostu nieaktywny.

## 3. Balans obiektów `[E] Przeszukaj`

Każdy obiekt ma jeden stan: `unsearched`, `looted` albo `resolved`. Po interakcji nie wraca i nie respawnuje zasobów. Przeszukanie trwa 5–10 sekund i nie wymaga chodzenia po siatce.

### Rozkład wyników

| Obiekt | Pusto / detal | Szybkie znalezisko | Mikro-event | Budżet eventu |
|---|---:|---:|---:|---:|
| Wiata, szopa | 30% | 50% | 20% | 1–2 jednostki |
| Silos | 20% | 45% | 35% | 2–4 jednostki |
| Wrak auta | 25% | 45% | 30% | 2–3 jednostki |
| Traktor, maszyna | 30% | 50% | 20% | 1–3 jednostki |

Średni uzysk to około 1,2–1,7 jednostki na obiekt. Typowy postój 2-dniowy z 8–12 obiektami daje 11–17 jednostek, czyli zapas na 2–3 dni podróży. To wystarcza, żeby przeżyć, ale nie pozwala farmić.

### Trzy wyniki

**Pusto / detal klimatyczny** — brak zasobu, jedna linia opisu i ewentualnie +1 morale albo informacja o pogodzie. Przykład: „W środku tylko sznurek, szmaty i zapach starego drewna”.

**Szybkie znalezisko** — 1–2 jednostki jednej puli, bez decyzji. Przykład: „W kącie stoi zakurzona butelka wody. Jedna, cała.”

**Mikro-event z wyborem roli** — 2–3 zdania sytuacji i 2–3 opcje. Rolę wybiera gracz, ale rodzina pozostaje razem; nie ma rozdzielania na stałe.

### Opcje ról

| Rola | Nagroda | Koszt / ryzyko | Kiedy widoczna |
|---|---|---|---|
| Dziecko — ciasne wejście | 100% budżetu + 1 bonusowa jednostka | Jeśli `warmth < 40` lub `fatigue > 60`: +8 zmęczenia i -10 ciepła. Nigdy nie rani i nie wywołuje choroby natychmiast. | Zawsze, jeśli obiekt ma wąskie przejście |
| Ojciec — siła | 75% budżetu, gwarantowane | +6 zmęczenia; przy `fatigue > 65` dodatkowo +6 zmęczenia i ryzyko skręcenia | Przy ciężkich drzwiach, silosie, traktorze |
| Matka — ocena | 50% budżetu, bez ryzyka | +20 minut czasu gry | Zawsze; ujawnia dokładne ryzyko i pozwala bezpiecznie zakończyć |

Dziecko dostaje wyraźnie najlepszą nagrodę, ale koszt jest czytelny przed wyborem. Gra pokazuje sygnał: „Dziecko kręci głową, ale i tak zerka w wąską szparę” albo „Ojciec oddycha ciężko, zanim chwyta drzwi”. Kara jest proporcjonalna i nigdy nie zabiera unikalnego przedmiotu.

### Ochrona przed grindem

- Każdy obiekt można przeszukać tylko raz.
- Po trzech kolejnych pustych wynikach następny obiekt gwarantuje szybkie znalezisko.
- Mikro-event nie może wypaść dwa razy pod rząd w tej samej lokacji.
- Porażka w evencie kosztuje czas, ciepło lub zmęczenie — nie zdrowie i nie życie.
- Brak respawnu oznacza, że opuszczony obiekt zostaje pusty na zawsze.

## 4. Struktury danych JS/JSON

### `js/inventory.js`

```js
export const RESOURCE_KEYS = ['food', 'water', 'meds', 'fuel', 'parts'];

export const RESOURCE_META = {
  food:  { label: 'Jedzenie', max: 99, need: 'food',  points: 30 },
  water: { label: 'Woda',     max: 99, need: 'water', points: 60 },
  meds:  { label: 'Leki',     max: 12, need: null,    points: 0  },
  fuel:  { label: 'Paliwo',   max: 24, need: null,    points: 0  },
  parts: { label: 'Części',   max: 12, need: null,    points: 0  }
};

export function createInventory(initial = {}) {
  return Object.fromEntries(
    RESOURCE_KEYS.map(key => [key, initial[key] ?? 0])
  );
}

export function addResource(inv, key, amount = 1) {
  const meta = RESOURCE_META[key];
  inv[key] = Math.min(meta.max, inv[key] + amount);
  return inv[key];
}

export function spendResource(inv, key, amount = 1) {
  if ((inv[key] ?? 0) < amount) return false;
  inv[key] -= amount;
  return true;
}

export function quickConsume(inv, member, key, rng) {
  if (!spendResource(inv, key, 1)) return null;

  const meta = RESOURCE_META[key];
  if (meta.need === 'food')  member.food  = Math.min(100, member.food  + meta.points);
  if (meta.need === 'water') member.water = Math.min(100, member.water + meta.points);

  return {
    key,
    amount: 1,
    flavor: pickFlavor(key, 'quick', rng)
  };
}
```

### Flavor text

```js
export const FLAVOR = {
  food: {
    find: [
      'Puszka fasoli bez etykiety. Ktoś odłożył ją na później.',
      'Paczka krakersów, wilgotna tylko z jednej strony.'
    ],
    quick: [
      'suchy baton i krakersy',
      'zimna konserwa zjedzona naprędce'
    ]
  },
  water: {
    find: [
      'Butelka po wodzie mineralnej. Metka odpadła dawno temu.',
      'Kanister z resztką czystej wody.'
    ],
    quick: [
      'letnia woda z metalowym posmakiem',
      'łyk wody z obudzonego kanistra'
    ]
  },
  meds: {
    find: ['Pudełko po aspirynie. Zostały trzy tabletki.'],
    quick: ['gorzka tabletka popita resztką wody']
  },
  fuel: {
    find: ['Kanister z resztką benzyny, która pachnie starą farbą.'],
    quick: []
  },
  parts: {
    find: ['Garść śrub i kawałek paska klinowego.'],
    quick: []
  }
};

export function pickFlavor(key, mode, rng) {
  const list = FLAVOR[key]?.[mode] ?? [];
  if (!list.length) return '';
  return list[Math.floor(rng.next() * list.length)];
}
```

### Przepisy

```js
export const RECIPES = [
  {
    id: 'broth',
    name: 'Ciepły rosół',
    cost: { food: 2, water: 1 },
    timeMin: 45,
    effects: {
      food: 40,
      warmth: 12,
      fatigue: -4,
      morale: 3,
      buff: {
        id: 'warm_meal',
        hours: 8,
        fatigueRecovery: 1.25,
        illnessRecovery: 1.10
      }
    }
  },
  {
    id: 'stew',
    name: 'Zacierka z suszonym mięsem',
    cost: { food: 3, water: 1 },
    timeMin: 60,
    effects: {
      food: 55,
      warmth: 8,
      fatigue: -6,
      morale: 2
    }
  },
  {
    id: 'groats',
    name: 'Kasza z warzywami',
    cost: { food: 2, water: 1 },
    timeMin: 40,
    effects: {
      food: 35,
      warmth: 5,
      morale: 2,
      buff: {
        id: 'rested_meal',
        hours: 8,
        restEfficiency: 1.15
      }
    }
  },
  {
    id: 'herbal',
    name: 'Rozgrzewający wywar z ziołami',
    cost: { food: 1, water: 1 },
    timeMin: 20,
    effects: {
      food: 15,
      warmth: 18,
      morale: 2,
      illnessRecoveryHours: 2
    }
  }
];
```

### `js/events.js` — przeszukiwanie

```js
export const SEARCH_TABLE = {
  shed:    { empty: 0.30, quick: 0.50, event: 0.20, budget: [1, 2] },
  silo:    { empty: 0.20, quick: 0.45, event: 0.35, budget: [2, 4] },
  wreck:   { empty: 0.25, quick: 0.45, event: 0.30, budget: [2, 3] },
  tractor: { empty: 0.30, quick: 0.50, event: 0.20, budget: [1, 3] }
};

export function resolveSearch({ type, rng, dryStreak = 0 }) {
  const table = SEARCH_TABLE[type];
  if (!table) return { outcome: 'empty', flavor: '' };

  if (dryStreak >= 3) {
    return { outcome: 'quick', resource: 'food', amount: 1, nextDryStreak: 0 };
  }

  const roll = rng.next();

  if (roll < table.empty) {
    return { outcome: 'empty', flavor: 'Tylko sznurek, szmaty i zapach starego drewna.', nextDryStreak: dryStreak + 1 };
  }

  if (roll < table.empty + table.quick) {
    return { outcome: 'quick', resource: 'water', amount: 1, nextDryStreak: 0 };
  }

  const [min, max] = table.budget;
  return {
    outcome: 'event',
    budget: min + Math.floor(rng.next() * (max - min + 1)),
    nextDryStreak: 0
  };
}
```

### Mikro-event z rolami

```js
export const SEARCH_EVENTS = [
  {
    id: 'silo_child_gap',
    objectTypes: ['silo'],
    text: 'W silosie jest wąska szpara za starym podestem. Dziecko zmieści się tam bez problemu, ale w środku jest ciasno i zimno.',
    options: [
      {
        id: 'child',
        label: 'Dziecko wchodzi do środka',
        role: 'child',
        reward: 1.0,
        bonus: 1,
        risk: { coldBelow: 40, fatigueAbove: 60, fatigue: 8, warmth: -10 }
      },
      {
        id: 'father',
        label: 'Ojciec wyważa podest',
        role: 'father',
        reward: 0.75,
        risk: { fatigueAbove: 65, fatigue: 12 }
      },
      {
        id: 'mother',
        label: 'Matka ocenia sytuację i odpuszcza',
        role: 'mother',
        reward: 0.5,
        risk: null
      }
    ]
  }
];
```

### Wynik akcji

```js
export function applySearchOption(option, budget, family, rng) {
  const base = Math.max(1, Math.round(budget * option.reward));
  const amount = base + (option.bonus ?? 0);

  if (option.role === 'child') {
    const risky =
      family.child.warmth < option.risk.coldBelow ||
      family.child.fatigue > option.risk.fatigueAbove;

    if (risky) {
      family.child.fatigue = Math.min(100, family.child.fatigue + option.risk.fatigue);
      family.child.warmth = Math.max(0, family.child.warmth + option.risk.warmth);
    }
  }

  if (option.role === 'father' && family.father.fatigue > option.risk.fatigueAbove) {
    family.father.fatigue = Math.min(100, family.father.fatigue + option.risk.fatigue);
  }

  return { amount, resource: 'food', role: option.role };
}
```

## Najmniejszy pierwszy krok wdrożenia

Najbliższy milestone to nadal wnętrza i przeszukiwanie mebli, więc nie zaczynamy od gotowania ani od pełnego Event Directora.

1. Dodać `js/inventory.js` z pulami, `createInventory`, `addResource`, `spendResource` i `pickFlavor`.
2. W `js/interiors.js` oznaczyć jedną szafkę kuchenną jako `searchState: 'unsearched'`.
3. Po `[E]` na tej szafce wywołać `resolveSearch({ type: 'shed', rng })` i dodać wynik do ekwipunku.
4. Pokazać jedną linię toastu: „Znaleziono 1 Jedzenie: suchy baton i krakersy.”
5. Oznaczyć szafkę jako `looted`; drugie `[E]` pokazuje tylko „Już przeszukane”.

To jeden mały commit, który sprawdza cały pion: interakcja → deterministyczny wynik → pula zasobów → flavor text → brak respawnu. Gotowanie i mikro-eventy roli wchodzą dopiero po podłączeniu wszystkich mebli w T5.
