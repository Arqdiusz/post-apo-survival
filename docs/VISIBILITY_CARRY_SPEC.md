# VISIBILITY_CARRY_SPEC — udźwig, wagi zasobów i światło

**Projekt:** Post-Apo Road Trip  
**Technologia:** HTML5 Canvas 2D, czyste ES6, 960×540, pixel art 1:1  
**Zakres:** miękki udźwig sześciu pul, latarka Ojca, pochodnia, widoczność noc/mgła/MEGA ulewa, dźwiękowe wskazówki w mroku

## 1. Zasady nadrzędne

- Udźwig nigdy nie blokuje podnoszenia. Przeciążenie spowalnia rodzinę i przyspiesza zmęczenie.
- Wagi dotyczą wyłącznie pul: Jedzenie, Woda, Opał, Leki, Paliwo, Części. Nie tworzymy pojedynczych przedmiotów.
- Latarka jest wbudowanym narzędziem Ojca, jak siekiera: bez slotu, z jednym stanem `charge`.
- Pochodnia zużywa 1 Opał, działa krótko, daje odrobinę ciepła i gaśnie w silnej ulewie.
- Mgła nie „wyłącza” latarki. Rozprasza światło: bliżej powstaje jasna plama, ale dalszy stożek niemal znika.
- Dźwięk nie jest ujawniany przez światło. Latarka pozwala zobaczyć źródło, nie namierzyć je przez ścianę.

## 2. Wagi zasobów

| Pula | Jednostka | Waga 1 jednostki | Uzasadnienie |
|---|---|---:|---|
| Jedzenie | porcja | 0,40 kg | średnia konserwa, słoik lub paczka sucharów |
| Woda | porcja | 0,75 kg | około 0,75 l wody z opakowaniem |
| Opał | wiązka | 1,20 kg | niewielkie naręcze szczap i chrustu |
| Leki | dawka | 0,10 kg | tabletki, bandaże, maść |
| Paliwo | jednostka | 1,50 kg | około 2 l benzyny |
| Części | sztuka | 0,50 kg | śruby, pasek, przewód, baterie |

Startowy ekwipunek `4 Jedzenie / 4 Woda / 2 Opał / 1 Leki / 2 Paliwo / 2 Części` waży około **11,1 kg**. To zostawia rodzinie zapas nośności na łup z jednego domu, ale nie pozwala wozić wszystkiego bez konsekwencji.

## 3. Udźwig rodziny

Bazowa nośność przy pełnym zdrowiu i zerowym zmęczeniu:

| Postać | Baza | Rola |
|---|---:|---|
| Ojciec | 32 kg | główny ciężar, paliwo i części |
| Matka | 18 kg | prowiant, woda, leki |
| Dziecko | 7 kg | lekki plecak, pomocnik |
| Razem | **57 kg** | pełna sprawność rodziny |

Nośność członka zależy od jego stanu:

```js
function memberCapacity(member, baseKg) {
  const health = clamp(member.health / 100, 0, 1);
  const fatigue = clamp(member.fatigue / 100, 0, 1);
  const condition = clamp(
    0.55 + health * 0.30 + (1 - fatigue) * 0.15,
    0.45,
    1
  );
  return baseKg * condition;
}
```

Chory i wyczerpany Ojciec może zejść z 32 kg do około 14–18 kg. Dziecko nigdy nie staje się „mułem”, ale przy chorobie jego 7 kg spada do 3–4 kg. To czytelny powód, żeby zostawić część łupu.

## 4. Trzy progi obciążenia

`loadRatio = totalWeightKg / familyCapacityKg`

| Próg | Zakres | Tempo marszu | Zmęczenie | Komunikat |
|---|---|---:|---:|---|
| Komfort | 0,00–0,70 | 1,00× | 1,00× | brak |
| Ciężki plecak | 0,71–1,00 | 0,82× | 1,35× | „Plecy dają o sobie znać.” |
| Przeciążeni | powyżej 1,00 | 0,58× | 1,90× | „Za dużo. Trzeba coś zostawić.” |

Próg `1,00` nie jest blokadą. Można zabrać 80 kg przy nośności 57 kg, ale rodzina zwalnia do 58% i znacznie szybciej się męczy. Nie dodajemy kolejnego progu „upadek” — trzy stany wystarczą.

### Zostawianie zasobów

- `[G]` zostawia 1 jednostkę aktualnie wybranej puli.
- Na ziemi powstaje jedna `droppedPile` na lokację, maksymalnie 24 jednostki łącznie.
- Worek można podnieść ponownie; nie znika po wyjściu z domu, jeśli lokacja jest zapisana.
- HUD pokazuje krótko: `Zostawiono 1 Woda (3,0 kg)`.
- Nie ma osobnego menu wyrzucania ani przeciągania przedmiotów.

## 5. Latarka Ojca

Latarka nie zajmuje slotu. Ma jeden stan `charge` 0–100 i nie wymaga drugiego paska „stanu”. Części reprezentują baterie, przewody i drobne naprawy.

| Parametr | Wartość |
|---|---:|
| Start | 65% |
| Zużycie | 12,5% na godzinę gry |
| Pełne naładowanie | 8 h gry |
| Migotanie | poniżej 15% |
| Doładowanie | 1 Część = +30%, zajmuje 8 s postoju |
| Zasięg w czystą noc | 190 px |
| Kąt stożka | 48° |
| Bliska poświata | 38 px |

Latarka świeci w kierunku ruchu rodziny. Po zatrzymaniu zachowuje ostatni kierunek. `[F]` włącza i wyłącza ją także we wnętrzach. Na telefonie pojawia się jeden kontekstowy przycisk latarki, nie nowy panel.

Przy 0% latarka gaśnie, ale nie znika i nie psuje się trwale. Gracz może doładować ją Częściami albo iść w ciemności.

## 6. Pochodnia awaryjna

Pochodnia jest jednorazowym stanem świata, nie przedmiotem w plecaku:

```js
torch = {
  active: false,
  burnHoursLeft: 0,
  wetTimer: 0
};
```

| Parametr | Wartość |
|---|---:|
| Koszt rozpalenia | 1 Opał |
| Czas palenia | 1,5 h gry |
| Zasięg | 100 px, pełne 360° |
| Ciepło | +0,35 Ciepła/h dla każdego członka w promieniu 70 px |
| Deszcz | gaśnie po 8 s, gdy `rain > 0,65` na zewnątrz |
| Ponowne rozpalenie | kolejny 1 Opał, dopiero pod dachem lub po ustaniu ulewy |

Pochodnia jest krótsza i brudzi światłem na ciepło, ale działa wszędzie tam, gdzie latarka może być zbyt „techniczna” fabularnie. W MEGA ulewie jest wyraźnie zawodna — to jej główna wada.

## 7. Widoczność: noc, mgła i ulewa

Wartości dotyczą promieni w pikselach logicznych 960×540.

| Warunek | Ambient | Zasięg latarki | Kąt | Bliska poświata | Kontrast |
|---|---:|---:|---:|---:|---:|
| Czysta noc | 70 px | 190 px | 48° | 38 px | 1,00 |
| Noc + mleczna mgła | 105 px | 82 px | 74° | 56 px | 0,55 |
| Noc + MEGA ulewa | 55 px | 140 px | 55° | 32 px | 0,80 |

W mgle ambient jest większy, bo mgła sama rozjaśnia tło, ale światło latarki nie sięga daleko. Gracz widzi jaśniejszą plamę tuż przed sobą i prawie nic poza nią. To celowo **mniej użyteczne** niż czysta noc, mimo że „jaśniej” wokół postaci.

### Efekt rozproszenia

```js
function flashlightRange(weather) {
  const fog = clamp(weather.fogDensity ?? 0, 0, 1);
  const rain = clamp(weather.rain ?? 0, 0, 1);

  const fogRange = lerp(190, 82, fog);
  const fogAngle = lerp(48, 74, fog);
  const fogNear = lerp(38, 56, fog);

  return {
    range: fogRange * lerp(1, 0.74, rain),
    angle: fogAngle + rain * 6,
    near: fogNear + rain * 4,
    contrast: lerp(1, 0.55, fog) * lerp(1, 0.85, rain),
    backscatter: fog * 0.22 + rain * 0.08
  };
}
```

`backscatter` rysujemy jako bardzo słabą, mleczną warstwę na stożku. Nie zwiększa widoczności — tylko pokazuje, że powietrze jest gęste.

### Pochodnia a pogoda

| Warunek | Zasięg pochodni | Uwagi |
|---|---:|---|
| Czysta noc | 100 px | pełne 360°, ciepły tint |
| Mgła | 55 px | silna poświata, słaby zasięg |
| MEGA ulewa | 70 px, potem gaśnie | 8 s ekspozycji |

## 8. Światło a dźwięki w mroku

Dźwięki są osobnym kanałem informacji i **nie zmieniają się przez latarkę**. Latarka może ujawnić źródło, jeśli znajdzie się w stożku, ale nie podświetla „markera przez ścianę”.

| Sygnał | Źródło | Czysta noc | Mgła | MEGA ulewa |
|---|---|---|---:|---:|
| Skrzypnięcie drzwi | drewno, zawiasy | 260 px | 190 px | 120 px |
| Stukot blachy | dach, silos, wrak | 300 px | 220 px | 150 px |
| Szelest | trawa, liście, wnętrze | 180 px | 150 px | 90 px |

Zasady prezentacji:

- Dźwięk ma panner audio i lekkie ściszenie wysokich tonów w ulewie.
- W ciemności nie rysujemy ikony ani strzałki. Źródło dostaje krótką, dwuklatkową zmianę tekstury, gdy znajdzie się w świetle.
- Mokra blacha w mgle może dać refleks (`glint`) na 1,3× zasięgu stożka, ale tylko jako błysk materiału, nie kontur obiektu.
- Po 0,4 s oświetlenia źródła w promieniu 48 px pojawia się jedna krótka linia, np. „Zawiasy drzwi drgnęły od wiatru.”
- Pochodnia nie ujawnia dźwięków przez ściany. Jej ciepło może natomiast uspokoić członka rodziny po silnym sygnale.

## 9. Struktury danych JS

```js
export const RESOURCE_WEIGHT_KG = Object.freeze({
  food: 0.40,
  water: 0.75,
  wood: 1.20,
  meds: 0.10,
  fuel: 1.50,
  parts: 0.50
});

export const MEMBER_CARRY_KG = Object.freeze({
  father: 32,
  mother: 18,
  child: 7
});

export const LOAD_TIERS = Object.freeze({
  comfort:    { max: 0.70, speed: 1.00, fatigue: 1.00 },
  heavy:      { max: 1.00, speed: 0.82, fatigue: 1.35 },
  overloaded: { max: Infinity, speed: 0.58, fatigue: 1.90 }
});

export const LIGHT_CONFIG = Object.freeze({
  flashlight: {
    maxCharge: 100,
    drainPerHour: 12.5,
    chargePerPart: 30,
    rechargeSeconds: 8,
    flickerBelow: 15
  },
  torch: {
    woodCost: 1,
    burnHours: 1.5,
    range: 100,
    warmthPerHour: 0.35,
    rainOutAfter: 8
  }
});
```

```js
export function getCarryState(inventory, family) {
  const totalKg = Object.entries(RESOURCE_WEIGHT_KG)
    .reduce((sum, [key, kg]) => sum + (inventory[key] ?? 0) * kg, 0);

  const capacityKg = Object.entries(MEMBER_CARRY_KG)
    .reduce((sum, [id, base]) => sum + memberCapacity(family[id], base), 0);

  const ratio = totalKg / Math.max(capacityKg, 1);
  const tier = ratio <= LOAD_TIERS.comfort.max ? 'comfort'
             : ratio <= LOAD_TIERS.heavy.max   ? 'heavy'
             : 'overloaded';

  return {
    totalKg: round1(totalKg),
    capacityKg: round1(capacityKg),
    ratio,
    tier,
    speedMultiplier: LOAD_TIERS[tier].speed,
    fatigueMultiplier: LOAD_TIERS[tier].fatigue
  };
}
```

```js
export function dropResource(inventory, key, amount, location) {
  const unit = Math.min(amount, inventory[key] ?? 0);
  if (unit <= 0) return false;

  inventory[key] -= unit;
  location.droppedPile ??= { food: 0, water: 0, wood: 0, meds: 0, fuel: 0, parts: 0 };
  location.droppedPile[key] += unit;
  return true;
}
```

## 10. Kolejność wdrożenia

### Najmniejszy pierwszy krok

Dodać wyłącznie model nośności w `js/inventory.js` lub nowym `js/carry.js`:

1. Stałe wag, bazowej nośności i trzech progów.
2. Czyste funkcje `memberCapacity()` i `getCarryState()`.
3. Podłączenie `speedMultiplier` do ruchu oraz `fatigueMultiplier` do `tickNeeds()`.
4. Wartości domyślne przy starcie muszą dawać próg `comfort`, czyli zachować obecne tempo gry.

To jeden mały commit bez zmian w renderingu. Dopiero po sprawdzeniu, że rodzina z 11 kg idzie normalnie, a z 60 kg wyraźnie zwalnia, przechodzimy dalej.

### Dalsze kroki

1. Dodać `[G]` i jedną `droppedPile` na lokację.
2. Dodać stan latarki, `[F]`, zużycie charge i doładowanie z Części.
3. Dodać maskę ciemności i stożek latarki w osobnym buforze 480×270 skalowanym do 960×540.
4. Dodać pochodnię, ciepło i gaszenie w ulewie.
5. Dostroić mgłę: zasięg, kąt, `backscatter` i kontrast.
6. Dodać `soundPulse` z pannerem audio i reakcją na deszcz.

## 11. Otwarte decyzje

Brak nowych decyzji fabularnych. Do zatwierdzenia przez użytkownika pozostają wyłącznie strojenia liczbowe: docelowa nośność Ojca, tempo zużycia latarki i długość palenia pochodni. Nie zmieniają one kanonu świata ani otwartych decyzji z `PROJECT_BRIEF.md`.
