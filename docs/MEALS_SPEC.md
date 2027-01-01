# MEALS_SPEC.md — Nocleg, wspólne posiłki i premie rodzinne

**Projekt:** Post-Apo Road Trip  
**Typ dokumentu:** specyfikacja projektowo-techniczna  
**Plik docelowy:** `docs/MEALS_SPEC.md`  
**Kontekst:** HTML5 Canvas 2D + natywne ES6, 960×540, pixel art 1:1, kamera ~80°  
**Zasady:** bez nowych zasobów i nowych rodzajów jedzenia; rodzina nigdy nie utyka; trudno, ale do przeżycia

> Dokument nie rozstrzyga otwartych decyzji fabularnych. Proponuje konkretne liczby i wskazuje miejsca, które wymagają zgody Arka.

## 1. Cel zmiany

Nocleg ma przestać być ukrytym posiłkiem. Sen zużywa tylko Opał, a jedzenie i woda są odtwarzane wyłącznie przez świadome posiłki. Śniadanie, kolacja i lunch są dobrowolne, tanie i dają jedną czytelną premię dla całej rodziny. Regularne jedzenie ma nagradzać rytm dnia, a nie karać za pominięty posiłek.

### Poza zakresem

- Nowe zasoby, nowe rodzaje jedzenia i nowe sloty.
- Paski, liczniki i procenty w interfejsie.
- Przymusowe postoje, choroby i pełny system pogody — to późniejsze milestone'y.
- Zmiana palety, sterowania, rozdzielczości i proporcji postaci.

## 2. Nocleg

### 2.1. Wybór rodziny: ciepła albo zimna noc

Przy noclegu rodzina wybiera tryb. Nie ma domyślnego „zabierzemy, ile jest”. Gracz widzi koszt i wie, co się stanie.

| Tryb | Koszt | Efekt |
|---|---:|---|
| Ciepła noc | 2 Opału zwykle, 3 zimą, 4 na śniegu | Pełny odzysk zmęczenia, normalne ciepło |
| Zimna noc | 0 Opału | 50% odzysku zmęczenia, ciepło maks. 35, zdrowie nie spada poniżej 20 |
| Ciepła noc z agregatu | 1 Paliwo = 8 h prądu | Pełny odzysk, Opał nie jest potrzebny, jeśli prąd pokryje całe 6 h |

Zasady:

- Jeśli agregat został uruchomiony i ma paliwo na 6 h, gracz od razu widzi: „Ciepła noc — prąd wystarczy”.
- Jeśli prądu starczy tylko na część nocy, gra pokazuje: „Ciepła noc — prąd na 3 h, potrzebny Opał”.
- Jeśli rodzina wybierze ciepłą noc, a zabraknie Opału, noc staje się zimna. Nie ma blokady snu.
- Jeśli rodzina wybierze zimną noc, oszczędza cały Opał i ponosi znane konsekwencje.
- Zapis działa w obu trybach, bo rodzina śpi pod dachem.

### 2.2. Koszt Opału

| Warunek | Opał | Prąd z agregatu | Czas |
|---|---:|---|---:|
| Noc zwykła, bez śniegu i silnego zimna | 2 | 1 Paliwo = 8 h, zastępuje Opał | 6 h |
| Noc zimna: deszcz, wiatr, wychłodzenie | 3 | jak wyżej | 6 h |
| Noc śnieżna | 4 | jak wyżej | 6 h |

- Nocleg nie zużywa Jedzenia ani Wody.
- Zużycie Opału następuje raz, przy rozpoczęciu snu.
- Śnieg nadal zwiększa głód na dworze o 20% i ucieczkę ciepła o 40%, ale nie dodaje kosztu Jedzenia do samego noclegu.

### 2.3. Funkcje

```js
export const NIGHT_REST = Object.freeze({
  hours: 6,
  wood: Object.freeze({ normal: 2, cold: 3, snow: 4 }),
  coldNight: Object.freeze({
    fatigueRecovery: 0.5,
    maxWarmth: 35,
    minWarmth: 15,
    minHealth: 20
  })
});

export function getNightWoodCost({ isSnow = false, isCold = false } = {}) {
  if (isSnow) return NIGHT_REST.wood.snow;
  if (isCold) return NIGHT_REST.wood.cold;
  return NIGHT_REST.wood.normal;
}

export function getNightOptions({ inventory, isSnow, isCold, powerHours = 0 }) {
  const woodCost = getNightWoodCost({ isSnow, isCold });
  const hasPower = powerHours >= NIGHT_REST.hours;
  const partialPower = powerHours > 0 && powerHours < NIGHT_REST.hours;
  const woodLeft = Math.max(0, Number(inventory.wood) || 0);

  return {
    warm: {
      available: hasPower || woodLeft >= woodCost,
      cost: hasPower ? { fuelHours: NIGHT_REST.hours } : { wood: woodCost },
      label: hasPower ? 'Ciepła noc — prąd wystarczy' : `Ciepła noc — ${woodCost} Opału`
    },
    cold: {
      available: true,
      cost: { wood: 0 },
      label: 'Zimna noc — oszczędzasz Opał'
    },
    warning: partialPower && woodLeft < woodCost
      ? 'Prąd starczy na część nocy. Bez Opału reszta będzie zimna.'
      : null
  };
}
```

## 3. Okna posiłków

| Posiłek | Okno podstawowe | Wyjątek dla nieregularnego snu |
|---|---|---|
| Śniadanie | 06:00–10:00 | Jeśli pobudka wypada 10:00–18:00, okno otwiera się na 1 h od pobudki |
| Lunch / Popas | 11:00–15:00 | Jeśli rodzina nie spała w nocy, okno działa normalnie; to posiłek w drodze |
| Kolacja | 18:00–22:00 | Jeśli sen zaczyna się przed 18:00, okno otwiera się na 1 h przed snem |

Zasady:

- Każdy posiłek najwyżej raz na dobę.
- Wyjątek nie pozwala zjeść dwóch śniadań ani dwóch kolacji.
- Sen w dzień nie blokuje śniadania; przesuwa jego okno o 1 h od pobudki.
- Lunch nie wymaga dachu. To posiłek na postoju, gdy nie ma gdzie gotować.
- Poza oknem akcja jest nieaktywna; nie ma kary ani utraty premii.

```js
export const MEAL_WINDOWS = Object.freeze({
  breakfast: Object.freeze({ start: 6, end: 10, wakeGraceHours: 1 }),
  lunch: Object.freeze({ start: 11, end: 15 }),
  dinner: Object.freeze({ start: 18, end: 22, preSleepGraceHours: 1 })
});
```

## 4. Wspólne posiłki

Wszystkie trzy posiłki są dla całej rodziny. Koszt jest pobierany raz, a efekt dostaje każdy obecny członek rodziny — także chory. Nie wymagają dachu. Wymagają tylko postoju.

| Posiłek | Koszt | Czas | Jedzenie na osobę | Ciepło | Rola |
|---|---:|---:|---:|---:|---|
| Śniadanie | 1 Jedzenie + 1 Woda | 45 min | +10 | +2 tylko z ogniem/prądem | Start dnia, premia marszowa |
| Lunch „Popas” | 2 Jedzenie + 1 Woda | 1,5 h | +25 | +4 tylko z ogniem/prądem | Zamiennik gotowania, gdy brak dachu |
| Kolacja | 1 Jedzenie + 1 Woda | 45 min | +15 | +4 tylko z ogniem/prądem | Wieczór, premia senna |

Zasady:

- Koszt jest pobierany raz za całą rodzinę.
- Posiłek dostaje każdy obecny członek rodziny, także chory.
- Brak Jedzenia lub Wody = akcja nieaktywna, bez komunikatu błędu i bez kary.
- Posiłek nie zastępuje gotowania; gotowane dania nadal dają większą sytość i własne premie.
- Lunch „Popas” jest po to, żeby rodzina nie była bez posiłku, gdy nie ma dachu. Nie jest dodatkowym trzecim obiadem obok gotowania.
- Czas liczy się jako postój, nie jako marsz.

### 4.1. Nazwa lunchu

Proponowana nazwa: **Popas**.

Dlaczego działa:

- Krótka, polska i kojarzy się z odpoczynkiem w drodze.
- Nie brzmi jak restauracja ani jak współczesny „lunch”.
- Pasuje do melancholijnego tonu: rodzinna puszka, chleb, woda i chwila ciszy.
- W UI mieści się w jednym wierszu: `Popas — 2 Jedzenie + 1 Woda`.

Alternatywy, jeśli „Popas” się nie spodoba: **Przystanek**, **Suchy posiłek**, **Wspólny prowiant**. Rekomendacja pozostaje przy „Popasie”.

## 5. Premie rodzinne

Jedna premia na osobę naraz. Nowa premia zastępuje poprzednią. Brak stackowania.

| Źródło | ID premii | Nazwa | Czas | Efekt |
|---|---|---|---:|---|
| Śniadanie | `breakfast` | Rozbudzony | 8 h | tempo marszu +5%, zmęczenie +10% wolniej |
| Popas | `lunch` | Syty popas | 8 h | zmęczenie +10% wolniej, ciepło spada o 5% wolniej |
| Kolacja | `dinner` | Ciepły wieczór | 8 h | sen odzyskuje zmęczenie +15%, ciepło w nocy spada o 10% wolniej |
| Rosół | `warm_meal` | Ciepły posiłek | 8 h | odzysk zmęczenia +25%, zdrowienie choroby +10% |
| Zacierka | `stew` | Solidny posiłek | 8 h | zmęczenie +15% wolniej, zdrowie +0,1/h |
| Kasza | `groats` | Syty odpoczynek | 8 h | sen odzyskuje zmęczenie +15% |
| Wywar | `herbal` | Rozgrzewka | 8 h | ciepło spada o 20% wolniej, zdrowienie choroby +10% |

Premia jest rodzinna: dostają ją wszyscy obecni, ale każdy ma własny czas jej trwania. Dzięki temu chory członek rodziny nie wypada z bonusu, a UI nie musi pokazywać trzech osobnych pasków.

```js
export const MEAL_BUFFS = Object.freeze({
  breakfast: Object.freeze({ id: 'breakfast', label: 'Rozbudzony', hours: 8, moveSpeed: 1.05, fatigueRate: 0.90 }),
  lunch: Object.freeze({ id: 'lunch', label: 'Syty popas', hours: 8, fatigueRate: 0.90, warmthLoss: 0.95 }),
  dinner: Object.freeze({ id: 'dinner', label: 'Ciepły wieczór', hours: 8, sleepFatigue: 1.15, warmthLoss: 0.90 }),
  warm_meal: Object.freeze({ id: 'warm_meal', label: 'Ciepły posiłek', hours: 8, fatigueRecovery: 1.25, illnessRecovery: 1.10 }),
  stew: Object.freeze({ id: 'stew', label: 'Solidny posiłek', hours: 8, fatigueRate: 0.85, healthRegen: 0.10 }),
  groats: Object.freeze({ id: 'groats', label: 'Syty odpoczynek', hours: 8, restEfficiency: 1.15 }),
  herbal: Object.freeze({ id: 'herbal', label: 'Rozgrzewka', hours: 8, warmthLoss: 0.80, illnessRecovery: 1.10 })
});
```

## 6. Przedłużanie premii śniadaniowej

1. Śniadanie daje premię `breakfast` na 8 h.
2. Jeśli w czasie jej trwania rodzina zje wspólny posiłek — Popas, kolację lub dowolne gotowane danie — premia zmienia się na premię tego posiłku i dostaje **+8 h**.
3. Łączny czas premii po przedłużeniu wynosi najwyżej 16 h.
4. Przedłużenie działa tylko raz. Premia dania nie może być przedłużana kolejnymi posiłkami; nowy posiłek ją zastępuje i ustawia na 8 h.
5. Nie ma mnożenia ani kumulacji.

```js
export function applyMealBuff(member, nextBuff, { viaSharedMeal = false } = {}) {
  if (!member || !nextBuff) return;

  const current = member.buff;
  const canExtend =
    viaSharedMeal &&
    current &&
    current.id === 'breakfast' &&
    !current.extended;

  if (canExtend) {
    member.buff = {
      ...nextBuff,
      hours: Math.min(16, current.hours + 8),
      extended: true
    };
    return;
  }

  member.buff = { ...nextBuff, hours: nextBuff.hours ?? 8, extended: false };
}
```

Przykład: śniadanie o 7:00 daje premię do 15:00. Popas o 12:00 zmienia ją na `lunch` do 20:00. Kolejny posiłek o 18:00 nie przedłuża — ustawia nową premię na 8 h.

## 7. Regularność dnia

Nie karzemy za pominięty posiłek. Nagradzamy dzień, w którym były śniadanie i kolacja.

| Warunek | Nagroda |
|---|---|
| Śniadanie i kolacja tego samego dnia | Noc: +10% odzysku zmęczenia, rano +2 morale każdej osoby |

Zasady:

- Brak śniadania lub kolacji nie daje kary.
- Nagroda liczy się raz na dobę.
- Lunch nie jest wymagany do nagrody; to opcja na trudny dzień.
- Nie pokazujemy licznika. Gracz widzi tylko krótkie „spokojny dzień” przy nocy.

## 8. Jak robią to inne gry

| Gra | Co robi | Co działa | Co męczy |
|---|---|---|---|
| The Long Dark | Zapas kalorii i premia Well Fed po 72 h bez głodu; +5 kg udźwigu | Czytelny cel i nagroda za stabilność | Kara za każdą chwilę poniżej zera bywa stresująca |
| This War of Mine | Głód w poziomach dni; jeden gotowany posiłek zdejmuje poziom; Well Fed za jedzenie bez głodu | Poziomy są łaskawe i czytelne | Optymalizacja „głodź do bardzo głodnego” bywa exploitem |
| Don't Starve | Pasek głodu, psucie jedzenia i kary za zepsute | Wyraźna presja i planowanie | Zarządzanie jedzeniem potrafi zdominować grę |
| Valheim | Trzy sloty jedzenia jako buffy, brak śmierci z głodu | Jedzenie to przygotowanie, nie obowiązek | Ciągłe uzupełnianie trzech buffów bywa nużące |
| Green Hell | Woda i trzy makroskładniki | Realizm i różnorodność | Śledzenie czterech wskaźników męczy |
| Pacific Drive | Jedzenie leczy, nie ma paska głodu | Skupia grę na aucie i przetrwaniu | Brak głodu może osłabić survivalowy rytm |

Wniosek: jedna premia, jedno jedzenie, zero pasków. Regularność nagradzamy, ale nie wymuszamy.

## 9. Bilans dobowy

Założenia:

- Zapotrzebowanie bazowe: 3,4 Jedzenia i 5,3 Wody z gotowaniem; 4,7 i 4 bez gotowania.
- Świat średni: 6 Jedzenia i 5,6 Wody na dobę.
- Świat najgorszy: 3,8 Jedzenia; dla Wody przyjmuję konserwatywnie 4,8, bo najgorszego pomiaru nie ma w briefie.
- Przed zmianą nocleg zużywa 1 Jedzenie i 1 Wodę.
- Po zmianie nocleg zużywa tylko Opał.
- Śniadanie i kolacja to opcja: 2 Jedzenia i 2 Wody za oba.
- Popas zastępuje gotowanie, więc nie dodaję go do dnia z gotowanym obiadem.

| Scenariusz | Jedzenie | Woda | Bilans Jedzenia | Bilans Wody |
|---|---:|---:|---:|---:|
| Średni, przed zmianą | 4,4 | 6,3 | +1,6 | −0,7 |
| Najgorszy, przed zmianą | 4,8 | 5,8 | −1,0 | −1,0 |
| Średni, po zmianie, bez posiłków | 3,4 | 5,3 | +2,6 | +0,3 |
| Najgorszy, po zmianie, bez posiłków | 3,4 | 5,3 | +0,4 | −0,5 |
| Średni, po zmianie, śniadanie i kolacja | 5,4 | 7,3 | +0,6 | −1,7 |
| Najgorszy, po zmianie, śniadanie i kolacja | 5,4 | 7,3 | −1,6 | −2,5 |
| Średni, dzień z Popasem zamiast gotowania | 5,4 | 6,3 | +0,6 | −0,7 |
| Najgorszy, dzień z Popasem zamiast gotowania | 5,4 | 6,3 | −1,6 | −1,5 |

Odczyt:

- Sam nocleg bez Jedzenia i Wody daje oddech, ale nie rozwiązuje problemu głodu.
- Śniadanie i kolacja kosztują 2 Jedzenia i 2 Wody, ale dają 75 punktów sytości, czyli równowartość 2,5 porcji.
- W średnim świecie oba posiłki każdego dnia są już zbyt drogie dla Wody. To zamierzone: pełny rytm posiłków jest luksusem na dobry dzień.
- Popas jest tańszy od pełnego gotowania, ale wciąż zużywa 2 Jedzenia i 1 Wodę. Nie jest darmowym obiadem.
- W najgorszym świecie nawet jeden dodatkowy posiłek mocno nadwyręża zapas. Gracz wybiera, nie farmi.
- Woda pozostaje najważniejszym wąskim gardłem.

## 10. Interfejs

### 10.1. Panel rodziny — czytelna premia rodzinna

W panelu „Rodzina” pojawia się jedna wspólna sekcja, a nie trzy osobne wpisy:

```text
Wspólny posiłek
Cała rodzina: Rozbudzony — 6 h 40 min
```

Zasady:

- Nagłówek „Cała rodzina” jest zawsze widoczny, gdy premia pochodzi z posiłku.
- Nie pokazujemy trzech pasków ani trzech timerów.
- Nie pokazujemy procentów.
- Jeśli premia się różni, bo ktoś był nieobecny, panel pokazuje: `Cała rodzina: Rozbudzony` oraz `Dziecko: brak premii`.
- Po wygaśnięciu premii wiersz znika.
- Jedno krótkie słowo przy osobie jest zarezerwowane dla urazów i choroby, nie dla wspólnego posiłku.

To rozwiązuje problem czytelności: gracz od razu widzi, że bonus nie dotyczy tylko Ojca czy Matki, ale całej rodziny.

### 10.2. Postój — jeden nowy wiersz

```text
Posiłek: [Śniadanie 1 Jedzenie + 1 Woda] [Popas 2 Jedzenie + 1 Woda] [Kolacja 1 Jedzenie + 1 Woda]
```

- Wiersz pojawia się tylko w oknie danego posiłku.
- Nieaktywne opcje są wyszarzone, bez liczb i pasków.
- Po zjedzeniu wiersz pokazuje na chwilę „Najedzeni” i znika.

### 10.3. Nocleg — wybór trybu

```text
Nocleg: [Ciepła noc — 2 Opału] [Zimna noc — 0 Opału]
```

- Jeśli agregat działa: `Ciepła noc — prąd wystarczy`.
- Jeśli prądu brakuje: `Ciepła noc — prąd na 3 h, potrzebny Opał`.
- Jeśli Opału brakuje: opcja ciepła jest wyszarzona, ale nadal można wybrać zimną noc.
- Nie ma blokady snu.

## 11. Struktury danych JS

```js
export const MEALS = Object.freeze({
  breakfast: Object.freeze({
    id: 'breakfast',
    label: 'Śniadanie',
    cost: Object.freeze({ food: 1, water: 1 }),
    hours: 0.75,
    effects: Object.freeze({ food: 10, warmthWithFire: 2 }),
    buff: MEAL_BUFFS.breakfast
  }),
  lunch: Object.freeze({
    id: 'lunch',
    label: 'Popas',
    cost: Object.freeze({ food: 2, water: 1 }),
    hours: 1.5,
    effects: Object.freeze({ food: 25, warmthWithFire: 4 }),
    buff: MEAL_BUFFS.lunch
  }),
  dinner: Object.freeze({
    id: 'dinner',
    label: 'Kolacja',
    cost: Object.freeze({ food: 1, water: 1 }),
    hours: 0.75,
    effects: Object.freeze({ food: 15, warmthWithFire: 4 }),
    buff: MEAL_BUFFS.dinner
  })
});

export const MEAL_STATE = Object.freeze({
  day: 1,
  breakfastEaten: false,
  lunchEaten: false,
  dinnerEaten: false,
  rhythmAwarded: false
});
```

### Wspólny posiłek

```js
export function eatSharedMeal({ mealId, survivalState, inventory, hasFire = false, isInterior = false }) {
  const meal = MEALS[mealId];
  if (!meal) return { ok: false, reason: 'unknown' };
  if (!spendResource(inventory, 'food', meal.cost.food)) {
    return { ok: false, reason: 'no_food' };
  }
  if (!spendResource(inventory, 'water', meal.cost.water)) {
    addResource(inventory, 'food', meal.cost.food);
    return { ok: false, reason: 'no_water' };
  }

  for (const role of FAMILY_ROLES) {
    const member = survivalState.members[role];
    member.food = Math.min(100, member.food + meal.effects.food);
    if (isInterior && hasFire) {
      member.warmth = Math.min(100, member.warmth + meal.effects.warmthWithFire);
    }
    applyMealBuff(member, meal.buff, { viaSharedMeal: true });
  }

  survivalState.mealState[`${mealId}Eaten`] = true;
  survivalState.clockHours += meal.hours;
  return { ok: true, mealId, hours: meal.hours, familyWide: true };
}
```

## 12. Zmiany w istniejących funkcjach

| Plik / funkcja | Zmiana |
|---|---|
| `js/familyNeeds.js` — `tickSurvivalNeeds` | Nocleg nie odejmuje `food` ani `water`; sen nadal połowi tempo spadku potrzeb |
| `js/familyNeeds.js` — `getFamilyMoveSpeedMultiplier` | Dolicz `member.buff.moveSpeed` dla premii śniadania |
| `js/familyNeeds.js` — `tickSurvivalNeeds` | Obsłuż `buff.fatigueRate`, `buff.sleepFatigue`, `buff.warmthLoss`, `buff.healthRegen` |
| `js/familyNeeds.js` — `createSurvivalState` | Dodaj `mealState` i `sleep` |
| `js/inventory.js` — `COOK_RECIPES` | Bez zmian kosztów; dodaj `buff` dla zacierki i wywaru zgodnie z tabelą |
| `index.html` — panel rodziny | Dodaj jedną wspólną sekcję „Cała rodzina: [premia]” |
| `index.html` — Postój | Jeden wiersz „Posiłek” z trzema opcjami |
| `index.html` — nocleg | Wybór „Ciepła noc” / „Zimna noc” i podgląd kosztu |
| `index.html` — tagi przy osobie | Nie powtarzaj premii posiłkowej; zostaw urazy i chorobę |

## 13. Testy

1. Noc zwykła zabiera 2 Opału, zimna 3, śnieżna 4; Jedzenie i Woda zostają bez zmian.
2. Agregat z prądem na 6 h zabiera 0 Opału.
3. Brak Opału nie blokuje snu; rodzina wstaje z `coldNight`, zmęczenie spada o połowę wolniej.
4. Zdrowie po zimnej nocy nie spada poniżej 20.
5. Gracz może wybrać zimną noc mimo dostępnego Opału.
6. Gracz może wybrać ciepłą noc; przy braku Opału staje się zimna, bez blokady.
7. Śniadanie działa tylko 06:00–10:00; po pobudce w dzień ma 1 h okna.
8. Popas działa tylko 11:00–15:00, trwa 1,5 h i nie wymaga dachu.
9. Kolacja działa tylko 18:00–22:00; przed snem w dzień ma 1 h okna.
10. Drugi posiłek tego samego typu jest zablokowany.
11. Każdy posiłek zabiera Jedzenie i Wodę; brak Wody blokuje akcję i nie zabiera Jedzenia.
12. Śniadanie + Popas w czasie premii daje maksymalnie 16 h i zmienia ID na `lunch`.
13. Kolejny posiłek nie przedłuża premii dania; zastępuje ją nową na 8 h.
14. Jedna premia na osobę; brak stackowania.
15. Panel rodziny pokazuje jedną linię „Cała rodzina” i nie powtarza premii przy każdej osobie.
16. Zapis i wczytanie zachowują `mealState`, `sleep` i `buff`.

## 14. Najmniejszy pierwszy krok

1. Zmienić nocleg: wybór ciepła/zimna, koszt 2 / 3 / 4, brak Jedzenia i Wody.
2. Dodać `coldNight` i odzysk zmęczenia 50% przy zimnej nocy.
3. Dodać testy 1–6.
4. W drugim commicie dodać śniadanie, Popas i kolację oraz wspólną linię w panelu rodziny.

## 15. Otwarte decyzje dla Arka

1. **Koszt Opału:** proponuję 2 / 3 / 4. Alternatywa łagodniejsza: 2 / 2 / 3.
2. **Woda w posiłkach:** przyjmuję 1 Wodę na śniadanie, 1 na Popas i 1 na kolację. Czy Popas ma kosztować tyle samo Wody co mniejsze posiłki?
3. **Nazwa lunchu:** proponuję „Popas”. Alternatywy: „Przystanek”, „Suchy posiłek”, „Wspólny prowiant”.
4. **Ciepło z ognia:** śniadanie, Popas i kolacja dają ciepło tylko pod dachem z ogniem lub prądem. Czy bez dachu mają dawać chociaż +1 ciepła?
5. **Rytm dnia:** proponuję +10% odzysku zmęczenia i +2 morale. Czy nagroda ma być widoczna, czy ukryta?
6. **Premia Popasu:** proponuję „Syty popas” — zmęczenie +10% wolniej i ciepło −5% wolniej. Czy to wystarczająco odróżnia go od śniadania i kolacji?

## 16. Źródła

- The Long Dark — Well Fed i zapas kalorii: [Steam Community](https://steamcommunity.com/app/305620/discussions/0/3396301606654139664/)
- This War of Mine — poziomy głodu: [Wiki](https://this-war-of-mine.fandom.com/wiki/Hunger)
- This War of Mine — Cooked Meal i Well Fed: [Wiki](https://this-war-of-mine.fandom.com/wiki/Cooked_Meal)
- Don't Starve — głód i psucie: [Wiki](https://dontstarve.wiki.fextralife.com/Hunger)
- Valheim — trzy sloty jedzenia: [Wiki](https://valheim.fandom.com/wiki/Food)
- Green Hell — głód i makroskładniki: [Gry-Online](https://www.gry-online.pl/poradniki/green-hell/glod-i-pragnienie/z819257)
- Pacific Drive — jedzenie jako leczenie: [TheGamer](https://www.thegamer.com/pacific-drive-beginner-tips/)
