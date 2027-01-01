# MEALS_SPEC.md — Nocleg, śniadanie, kolacja i premie z posiłków

**Projekt:** Post-Apo Road Trip  
**Typ dokumentu:** specyfikacja projektowo-techniczna  
**Plik docelowy:** `docs/MEALS_SPEC.md`  
**Kontekst:** HTML5 Canvas 2D + natywne ES6, 960×540, pixel art 1:1, kamera ~80°  
**Zasady:** bez nowych zasobów i nowych rodzajów jedzenia; rodzina nigdy nie utyka; trudno, ale do przeżycia

> Dokument nie rozstrzyga otwartych decyzji fabularnych. Proponuje konkretne liczby i wskazuje miejsca, które wymagają zgody Arka.

## 1. Cel zmiany

Nocleg ma przestać być ukrytym posiłkiem. Sen zużywa tylko Opał, a jedzenie i woda są odtwarzane wyłącznie przez świadome posiłki. Śniadanie i kolacja są dobrowolne, tanie i dają jedną czytelną premię. Regularne jedzenie ma nagradzać rytm dnia, a nie karać za pominięty posiłek.

### Poza zakresem

- Nowe zasoby, nowe rodzaje jedzenia i nowe sloty.
- Paski, liczniki i procenty w interfejsie.
- Przymusowe postoje, choroby i pełny system pogody — to późniejsze milestone'y.
- Zmiana palety, sterowania, rozdzielczości i proporcji postaci.

## 2. Nocleg

### 2.1. Koszt Opału

| Warunek | Opał | Prąd z agregatu | Czas |
|---|---:|---|---:|
| Noc zwykła, bez śniegu i silnego zimna | 2 | 1 Paliwo = 8 h, zastępuje Opał | 6 h |
| Noc zimna: deszcz, wiatr, wychłodzenie | 3 | jak wyżej | 6 h |
| Noc śnieżna | 4 | jak wyżej | 6 h |

Zasady:

- Nocleg nie zużywa Jedzenia ani Wody.
- Zużycie Opału następuje raz, przy rozpoczęciu snu.
- Agregat z prądem na cały nocleg zastępuje Opał w całości. Jeśli prądu starczy tylko na część nocy, resztę pokrywa Opał; brak Opału oznacza zimną noc.
- Śnieg nadal zwiększa głód na dworze o 20% i ucieczkę ciepła o 40%, ale nie dodaje już kosztu Jedzenia do samego noclegu.

### 2.2. Za mało Opału albo zero

Rodzina nigdy nie blokuje snu z powodu braku Opału.

| Sytuacja | Zachowanie |
|---|---|
| Jest mniej Opału niż potrzeba | Zużywa cały zapas, sen trwa 6 h, ale jest **zimną nocą** |
| Nie ma Opału i nie ma prądu | Sen trwa 6 h jako **zimna noc**; brak blokady |
| Jest prąd na część nocy | Prąd pokrywa pierwszą część, resztę próbuje pokryć Opał; przy braku — zimna noc |

Zimna noc:

- Odzysk zmęczenia: 50% normalnego.
- Ciepło po przebudzeniu: maksymalnie 35, nigdy poniżej 15.
- Zdrowie nie spada poniżej 20 od samej zimnej nocy.
- Brak natychmiastowej choroby; przy kolejnej zimnej nocy rośnie ryzyko przeziębienia wg istniejącego modelu.
- Zapis nadal działa, bo rodzina śpi pod dachem.

To rozwiązuje problem „rodzina utknęła bez Opału”: najgorszy scenariusz to gorszy sen, a nie brak możliwości dalszej gry.

### 2.3. Funkcja kosztu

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

export function getNightWoodCost({ isSnow = false, isCold = false, hasPower = false } = {}) {
  if (hasPower) return 0;
  if (isSnow) return NIGHT_REST.wood.snow;
  if (isCold) return NIGHT_REST.wood.cold;
  return NIGHT_REST.wood.normal;
}
```

## 3. Okna śniadania i kolacji

| Posiłek | Okno podstawowe | Wyjątek dla nieregularnego snu |
|---|---|---|
| Śniadanie | 06:00–10:00 | Jeśli pobudka wypada 10:00–18:00, okno otwiera się na 1 h od pobudki |
| Kolacja | 18:00–22:00 | Jeśli sen zaczyna się przed 18:00, okno otwiera się na 1 h przed snem |

Zasady:

- Każdy posiłek najwyżej raz na dobę.
- Wyjątek nie pozwala zjeść dwóch śniadań ani dwóch kolacji.
- Sen w dzień nie blokuje śniadania; po prostu przesuwa jego okno o 1 h od pobudki.
- Kolacja przed snem w dzień działa tak samo: 1 h przed snem, ale tylko raz.
- Poza oknem akcja jest nieaktywna; nie ma kary ani utraty premii.

```js
export const MEAL_WINDOWS = Object.freeze({
  breakfast: Object.freeze({ start: 6, end: 10, wakeGraceHours: 1 }),
  dinner: Object.freeze({ start: 18, end: 22, preSleepGraceHours: 1 })
});
```

## 4. Koszt i działanie posiłków

Śniadanie i kolacja to wspólny posiłek całej rodziny, nie gotowanie. Nie wymagają dachu, ognia ani prądu. Jeśli rodzina jest pod dachem i ma ogień lub prąd, dostaje dodatkowe ciepło.

| Posiłek | Koszt | Czas | Jedzenie na osobę | Ciepło | Wymagania |
|---|---:|---:|---:|---:|---|
| Śniadanie | 1 Jedzenie | 0,5 h | +10 | +2 tylko z ogniem/prądem | brak |
| Kolacja | 1 Jedzenie | 0,5 h | +15 | +4 tylko z ogniem/prądem | brak |

Zasady:

- Koszt jest pobierany raz za całą rodzinę.
- Posiłek dostaje każdy obecny członek rodziny, także chory.
- Brak Jedzenia = akcja nieaktywna, bez komunikatu błędu i bez kary.
- Posiłek nie zastępuje gotowania; gotowane dania nadal dają większą sytość i własne premie.
- Śniadanie i kolacja nie zużywają Wody ani Opału.
- Czas 0,5 h liczy się jako postój, nie jako marsz.

## 5. Premie z posiłków

Jedna premia na osobę naraz. Nowa premia zastępuje poprzednią. Brak stackowania.

| Źródło | ID premii | Nazwa | Czas | Efekt |
|---|---|---|---:|---|
| Śniadanie | `breakfast` | Rozbudzony | 8 h | tempo marszu +5%, zmęczenie +10% wolniej |
| Kolacja | `dinner` | Ciepły wieczór | 8 h | sen odzyskuje zmęczenie +15%, ciepło w nocy spada o 10% wolniej |
| Rosół | `warm_meal` | Ciepły posiłek | 8 h | odzysk zmęczenia +25%, zdrowienie choroby +10% |
| Zacierka | `stew` | Solidny posiłek | 8 h | zmęczenie +15% wolniej, zdrowie +0,1/h |
| Kasza | `groats` | Syty odpoczynek | 8 h | sen odzyskuje zmęczenie +15% |
| Wywar | `herbal` | Rozgrzewka | 8 h | ciepło spada o 20% wolniej, zdrowienie choroby +10% |

Wartości są celowo małe. Premia ma być wyczuwalna po kilku godzinach, ale nie może być obowiązkowa. Gracz, który jej nie weźmie, nadal przeżyje.

```js
export const MEAL_BUFFS = Object.freeze({
  breakfast: Object.freeze({ id: 'breakfast', label: 'Rozbudzony', hours: 8, moveSpeed: 1.05, fatigueRate: 0.90 }),
  dinner: Object.freeze({ id: 'dinner', label: 'Ciepły wieczór', hours: 8, sleepFatigue: 1.15, warmthLoss: 0.90 }),
  warm_meal: Object.freeze({ id: 'warm_meal', label: 'Ciepły posiłek', hours: 8, fatigueRecovery: 1.25, illnessRecovery: 1.10 }),
  stew: Object.freeze({ id: 'stew', label: 'Solidny posiłek', hours: 8, fatigueRate: 0.85, healthRegen: 0.10 }),
  groats: Object.freeze({ id: 'groats', label: 'Syty odpoczynek', hours: 8, restEfficiency: 1.15 }),
  herbal: Object.freeze({ id: 'herbal', label: 'Rozgrzewka', hours: 8, warmthLoss: 0.80, illnessRecovery: 1.10 })
});
```

## 6. Przedłużanie premii śniadaniowej

Zasada:

1. Śniadanie daje premię `breakfast` na 8 h.
2. Jeśli w czasie jej trwania rodzina zje wspólny posiłek — kolację lub dowolne gotowane danie — premia zmienia się na premię tego dania i dostaje **+8 h**.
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

Przykład: śniadanie o 7:00 daje premię do 15:00. Rosół o 12:00 zmienia ją na `warm_meal` do 20:00. Kolejny rosół o 18:00 nie przedłuża — ustawia nową premię na 8 h.

## 7. Regularność dnia

Nie karzemy za pominięty posiłek. Nagradzamy dzień, w którym były śniadanie i kolacja.

| Warunek | Nagroda |
|---|---|
| Śniadanie i kolacja tego samego dnia | Noc: +10% odzysku zmęczenia, rano +2 morale każdej osoby |

Zasady:

- Brak śniadania lub kolacji nie daje kary.
- Nagroda liczy się raz na dobę.
- Nie pokazujemy licznika. Gracz widzi tylko krótkie „spokojny dzień” przy nocy, jeśli chcemy jeden komunikat.
- To najprostsza forma rytmu dnia: dwa warunki, jedna mała nagroda, zero obowiązku.

## 8. Jak robią to inne gry

| Gra | Co robi | Co działa | Co męczy |
|---|---|---|---|
| The Long Dark | Zapas kalorii i premia Well Fed po 72 h bez głodu; +5 kg udźwigu | Czytelny cel i nagroda za stabilność | Kara za każdą chwilę poniżej zera bywa stresująca [web:12] |
| This War of Mine | Głód w poziomach dni; jeden gotowany posiłek zdejmuje poziom; Well Fed za jedzenie bez głodu | Poziomy są łaskawe i czytelne | Optymalizacja „głodź do bardzo głodnego” bywa exploitem [web:31][web:37] |
| Don't Starve | Pasek głodu, psucie jedzenia i kary za zepsute | Wyraźna presja i planowanie | Zarządzanie jedzeniem potrafi zdominować grę [web:16] |
| Valheim | Trzy sloty jedzenia jako buffy, brak śmierci z głodu | Jedzenie to przygotowanie, nie obowiązek | Ciągłe uzupełnianie trzech buffów bywa nużące [web:1][web:4] |
| Green Hell | Woda i trzy makroskładniki | Realizm i różnorodność | Śledzenie czterech wskaźników męczy [web:10][web:13] |
| Pacific Drive | Jedzenie leczy, nie ma paska głodu | Skupia grę na aucie i przetrwaniu | Brak głodu może osłabić survivalowy rytm [web:23] |

Wniosek dla naszej gry: jedna premia, jedno jedzenie, zero pasków. Regularność nagradzamy, ale nie wymuszamy. Nie kopiujemy psucia jedzenia ani czterech makroskładników.

## 9. Bilans dobowy

Założenia:

- Zapotrzebowanie bazowe: 3,4 Jedzenia i 5,3 Wody z gotowaniem; 4,7 i 4 bez gotowania.
- Świat średni: 6 Jedzenia i 5,6 Wody na dobę.
- Świat najgorszy: 3,8 Jedzenia; dla Wody przyjmuję konserwatywnie 4,8, bo najgorszego pomiaru nie ma w briefie.
- Przed zmianą nocleg zużywa 1 Jedzenie i 1 Wodę.
- Po zmianie nocleg zużywa tylko Opał. Śniadanie i kolacja to opcja: 2 Jedzenia za oba, bez Wody.

| Scenariusz | Jedzenie | Woda | Bilans Jedzenia | Bilans Wody |
|---|---:|---:|---:|---:|
| Średni, przed zmianą | 4,4 | 6,3 | +1,6 | −0,7 |
| Najgorszy, przed zmianą | 4,8 | 5,8 | −1,0 | −1,0 |
| Średni, po zmianie, bez posiłków | 3,4 | 5,3 | +2,6 | +0,3 |
| Najgorszy, po zmianie, bez posiłków | 3,4 | 5,3 | +0,4 | −0,5 |
| Średni, po zmianie, śniadanie i kolacja | 5,4 | 5,3 | +0,6 | +0,3 |
| Najgorszy, po zmianie, śniadanie i kolacja | 5,4 | 5,3 | −1,6 | −0,5 |

Odczyt:

- Sam nocleg bez Jedzenia i Wody daje oddech, ale nie rozwiązuje problemu głodu.
- Śniadanie i kolacja kosztują 2 Jedzenia, ale dają 75 punktów sytości, czyli równowartość 2,5 porcji. Realny koszt jest więc mniejszy niż w tabeli.
- W średnim świecie oba posiłki są wykonalne, ale zjadają zapas.
- W najgorszym świecie oba posiłki każdego dnia są zbyt drogie. To zamierzone: gracz wybiera, nie farmi.
- Woda po usunięciu opłaty nocnej przestaje być wiecznym deficytem, ale nadal jest napięta.

## 10. Interfejs

### Postój — jeden nowy wiersz

```text
Posiłek: [Śniadanie 1 Jedzenie] [Kolacja 1 Jedzenie]
```

- Wiersz pojawia się tylko w oknie posiłku.
- Nieaktywne opcje są wyszarzone, bez liczb i pasków.
- Po zjedzeniu wiersz pokazuje na chwilę „Najedzeni” i znika.

### Przy osobie — jedno krótkie słowo

| Premia | Słowo |
|---|---|
| Śniadanie | Rozbudzony |
| Kolacja | Ciepły wieczór |
| Rosół | Ciepły posiłek |
| Zacierka | Solidny posiłek |
| Kasza | Syty odpoczynek |
| Wywar | Rozgrzewka |

Maksymalnie jedno słowo na osobę. Bez timera, bez procentów, bez ikony paska.

## 11. Struktury danych JS

```js
export const MEALS = Object.freeze({
  breakfast: Object.freeze({
    id: 'breakfast',
    label: 'Śniadanie',
    cost: Object.freeze({ food: 1 }),
    hours: 0.5,
    effects: Object.freeze({ food: 10, warmthWithFire: 2 }),
    buff: MEAL_BUFFS.breakfast
  }),
  dinner: Object.freeze({
    id: 'dinner',
    label: 'Kolacja',
    cost: Object.freeze({ food: 1 }),
    hours: 0.5,
    effects: Object.freeze({ food: 15, warmthWithFire: 4 }),
    buff: MEAL_BUFFS.dinner
  })
});

export const MEAL_STATE = Object.freeze({
  day: 1,
  breakfastEaten: false,
  dinnerEaten: false,
  rhythmAwarded: false
});
```

### Sprawdzenie okna

```js
export function canEatMeal(mealId, hour, mealState, context = {}) {
  if (!MEALS[mealId]) return false;
  if (mealState[`${mealId}Eaten`]) return false;

  const win = MEAL_WINDOWS[mealId];
  if (!win) return false;

  if (hour >= win.start && hour < win.end) return true;

  if (mealId === 'breakfast' && context.justWoke) {
    return context.hoursSinceWake <= win.wakeGraceHours;
  }
  if (mealId === 'dinner' && context.beforeSleep) {
    return context.hoursToSleep <= win.preSleepGraceHours;
  }
  return false;
}
```

### Wspólny posiłek

```js
export function eatSharedMeal({ mealId, survivalState, inventory, hasFire = false, isInterior = false }) {
  const meal = MEALS[mealId];
  if (!meal) return { ok: false, reason: 'unknown' };
  if (!spendResource(inventory, 'food', meal.cost.food)) {
    return { ok: false, reason: 'no_food' };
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
  return { ok: true, mealId, hours: meal.hours };
}
```

### Nocleg

```js
export function startNightRest({ survivalState, inventory, isSnow, isCold, hasPower }) {
  const cost = getNightWoodCost({ isSnow, isCold, hasPower });
  const available = Math.max(0, Number(inventory.wood) || 0);
  const spent = Math.min(available, cost);
  inventory.wood = available - spent;

  const coldNight = spent < cost;
  survivalState.sleep = {
    hours: NIGHT_REST.hours,
    coldNight,
    fatigueRecovery: coldNight ? NIGHT_REST.coldNight.fatigueRecovery : 1,
    maxWarmth: coldNight ? NIGHT_REST.coldNight.maxWarmth : 100
  };
  return { ok: true, coldNight, spent, cost };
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
| `index.html` — Postój | Jeden wiersz „Posiłek” i wywołanie `eatSharedMeal` |
| `index.html` — nocleg | Wywołanie `startNightRest` zamiast starego `NIGHT_WOOD` |
| `index.html` — tagi przy osobie | Jedno słowo premii z `member.buff.label` |

## 13. Testy

1. Noc zwykła zabiera 2 Opału, zimna 3, śnieżna 4; Jedzenie i Woda zostają bez zmian.
2. Agregat z prądem na 6 h zabiera 0 Opału.
3. Brak Opału nie blokuje snu; rodzina wstaje z `coldNight`, zmęczenie spada o połowę wolniej.
4. Zdrowie po zimnej nocy nie spada poniżej 20.
5. Śniadanie działa tylko 06:00–10:00; po pobudce w dzień ma 1 h okna.
6. Kolacja działa tylko 18:00–22:00; przed snem w dzień ma 1 h okna.
7. Drugie śniadanie tego samego dnia jest zablokowane.
8. Śniadanie + rosół w czasie premii daje maksymalnie 16 h i zmienia ID na `warm_meal`.
9. Kolejny posiłek nie przedłuża premii dania; zastępuje ją nową na 8 h.
10. Jedna premia na osobę; brak stackowania.
11. Śniadanie i kolacja tego samego dnia dają +10% odzysku zmęczenia w nocy i +2 morale rano.
12. Brak śniadania nie daje kary.
13. Zapis i wczytanie zachowują `mealState`, `sleep` i `buff`.
14. Determinizm: ten sam seed i te same akcje dają ten sam wynik.

## 14. Najmniejszy pierwszy krok

1. Zmienić `NIGHT_WOOD` i nocleg tak, aby zużywał tylko Opał: 2 / 3 / 4.
2. Dodać `coldNight` i odzysk zmęczenia 50% przy braku Opału.
3. Usunąć z noclegu zużycie Jedzenia i Wody.
4. Dodać testy 1–4.

To jeden mały commit, który rozwiązuje największy problem bez dotykania UI posiłków. Śniadanie, kolacja i premie wchodzą w drugim commicie.

## 15. Otwarte decyzje dla Arka

1. **Koszt Opału:** proponuję 2 / 3 / 4. Alternatywa łagodniejsza: 2 / 2 / 3. Którą wersję przyjmujemy?
2. **Woda w kolacji:** proponuję 0 Wody, żeby nie dobijać i tak napiętego bilansu. Zostawiamy 0 czy dodajemy 1 Wodę?
3. **Dach dla posiłków:** proponuję brak wymogu. Czy śniadanie i kolacja mają działać też w drodze, czy tylko na postoju?
4. **Zimna noc:** proponuję 50% odzysku zmęczenia i ciepło maks. 35. Czy to wystarczająco łagodne?
5. **Rytm dnia:** proponuję +10% odzysku zmęczenia i +2 morale. Czy nagroda ma być widoczna, czy ukryta?
6. **Premia zacierki:** proponuję +0,1 zdrowia/h i wolniejsze zmęczenie. Czy zdrowie w premii nie jest zbyt mocne?

## 16. Źródła

- The Long Dark — Well Fed i zapas kalorii: [Steam Community](https://steamcommunity.com/app/305620/discussions/0/3396301606654139664/)
- This War of Mine — poziomy głodu: [Wiki](https://this-war-of-mine.fandom.com/wiki/Hunger)
- This War of Mine — Cooked Meal i Well Fed: [Wiki](https://this-war-of-mine.fandom.com/wiki/Cooked_Meal)
- Don't Starve — głód i psucie: [Wiki](https://dontstarve.wiki.fextralife.com/Hunger)
- Valheim — trzy sloty jedzenia: [Wiki](https://valheim.fandom.com/wiki/Food)
- Green Hell — głód i makroskładniki: [Gry-Online](https://www.gry-online.pl/poradniki/green-hell/glod-i-pragnienie/z819257)
- Pacific Drive — jedzenie jako leczenie: [TheGamer](https://www.thegamer.com/pacific-drive-beginner-tips/)
