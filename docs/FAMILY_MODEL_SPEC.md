# POST-APO ROAD TRIP
## Raport projektowo-techniczny: statystyki, potrzeby i choroby trzyosobowej rodziny

**Wersja:** 1.0  
**Technologia:** HTML5 Canvas + JavaScript  
**Ton:** spokojny, melancholijny, bez grindu

---

## 1. Założenia i filozofia modelu

Potrzeby są stanami ciągłymi 0–100, ale gracz nigdy nie widzi liczb. Silnik przechowuje wartości, a warstwa prezentacji mapuje je na zachowanie, animację, dźwięk i rzadkie komunikaty. Wysokie wartości oznaczają dobrostan; wyjątkiem jest **Zmęczenie**, gdzie 0 = wypoczęty, 100 = wyczerpany.

Sprzężenie zwrotne ma być czytelne: gracz najpierw widzi skutek — wolniejsze tempo, drżenie, kaszel — potem domyśla się przyczyny: zimna, głodu, przemoknięcia. Choroba nie jest losową karą. Ma jawny czynnik ryzyka i etapy, którym można przeciwdziałać.

---

## 2. Model liczbowy potrzeb

Tempo podano w punktach na godzinę gry. Przyjmujemy, że doba trwa 24 minuty realne (1 godzina gry = 60 s), a sen zatrzymuje część zużycia. Wartości są punktem startowym do tuningu, nie wieczną stałą.

| Potrzeba | Ojciec | Matka | Dziecko | Uwagi |
|---|---:|---:|---:|---|
| Woda | −3,4/h | −2,8/h | −2,3/h | Sen: 50% tempa |
| Jedzenie | −2,3/h | −1,8/h | −1,5/h | Sen: 50% tempa |
| Ciepło | −1,0/h | −1,4/h | −2,1/h | Mnożnik pogody i ubrania |
| Zmęczenie | +2,2/h | +2,8/h | +3,5/h | Sen: −11/h (Dziecko −13/h) |
| Morale | −0,3/h | −0,4/h | −0,6/h | Wpływ wydarzeń i troski |
| Zdrowie | 0/h | 0/h | 0/h | Spada tylko przy krytycznych potrzebach |

Mnożniki środowiskowe dla Ciepła: słoneczny dzień 0,8; noc 1,35; deszcz 1,8; wiatr 1,4; śnieg 2,2; wnętrze z ogniem 0,25. Ojciec ma odporność na zimno (+25% do progu), Dziecko wrażliwość (−20%).

### Progi jakościowe

| Stan | Zakres | Znaczenie |
|---|---:|---|
| OK | 50–100 | Brak widocznego osłabienia |
| Osłabiony | 25–49 | Wolniejsze tempo, pierwsze sygnały |
| Krytyczny | 0–24 | Ryzyko utraty zdrowia, wyraźne objawy |

Dla **Zmęczenia** skala jest odwrotna:

| Stan | Zakres |
|---|---:|
| OK | 0–39 |
| Osłabiony | 40–64 |
| Krytyczny | 65–84 |
| Załamanie | 85–100 |

Dla **Zdrowia**: OK 75–100, osłabiony 40–74, krytyczny 1–39, 0 = koniec rozdziału bez drastycznej sceny.

Stosujemy histerezę 3 punktów, żeby stany nie migotały przy granicy.

---

## 3. Kod JS: stałe i aktualizacja potrzeb

```js
const FAMILY = {
  father:{ water:3.4, food:2.3, warmth:1.0, fatigue:2.2, morale:0.3,
           coldResist:1.25, hiddenIllness:1.25, carry:1.0 },
  mother:{ water:2.8, food:1.8, warmth:1.4, fatigue:2.8, morale:0.4,
           coldResist:1.00, detectIllness:1.30, carry:0.72 },
  child: { water:2.3, food:1.5, warmth:2.1, fatigue:3.5, morale:0.6,
           coldResist:0.80, detectIllness:0.55, carry:0.35 }
};

const QUALITY = { OK:50, WEAK:25, CRITICAL:0 };
const FATIGUE = { OK:39, WEAK:64, CRITICAL:84, COLLAPSE:100 };

function quality(v){
  if(v >= QUALITY.OK) return 'ok';
  if(v >= QUALITY.WEAK) return 'weak';
  return 'critical';
}

function tickNeeds(member, dtHours, env, sleeping){
  const c = FAMILY[member.id];
  const sleep = sleeping ? 0.5 : 1;

  member.water  = clamp(member.water  - c.water  * dtHours * sleep, 0, 100);
  member.food   = clamp(member.food   - c.food   * dtHours * sleep, 0, 100);
  member.warmth = clamp(member.warmth - c.warmth * dtHours * env.coldMultiplier / c.coldResist, 0, 100);
  member.fatigue= clamp(member.fatigue+ c.fatigue* dtHours * (sleeping ? -1 : 1), 0, 100);
  member.morale = clamp(member.morale - c.morale * dtHours * env.moraleMultiplier, 0, 100);

  let healthDelta = 0;

  if(member.water < 20)  healthDelta -= 1.5 * dtHours;
  if(member.food < 20)   healthDelta -= 0.8 * dtHours;
  if(member.warmth < 20) healthDelta -= (member.id === 'child' ? 1.8 : 1.0) * dtHours;
  if(member.fatigue > 85) healthDelta -= 0.4 * dtHours;

  if(member.water > 55 && member.food > 55 &&
     member.warmth > 55 && member.morale > 40){
    healthDelta += 0.35 * dtHours;
  }

  member.health = clamp(member.health + healthDelta, 0, 100);
}

function clamp(v, a, b){
  return Math.max(a, Math.min(b, v));
}
```

---

## 4. Ukryta choroba: inkubacja, sygnały, postój

Choroba przechodzi przez cztery etapy. Czas liczymy w godzinach gry. Źródłem zakażenia jest długotrwałe wychłodzenie, przemoknięcie, głód, skrajne zmęczenie lub kontakt z chorym. Nie losujemy choroby bez wcześniejszego ostrzeżenia: gra pokazuje mokre ubrania, dreszcze i spadek Ciepła.

| Etap | Czas | Co widzi gracz | Rola Matki |
|---|---|---|---|
| Inkubacja | 12–36 h | Brak objawów; tylko ryzyko w tle | Brak sygnału |
| Zwiastun | 6–18 h | Ziewanie, wolniejszy krok, jeden kich | Matka wykrywa 2× szybciej |
| Pełne objawy | 24–96 h | Kaszel, gorączka, wymuszony postój | Ocena ciężkości i leczenie |
| Rekonwalescencja | 12–48 h | Zmęczenie, ograniczona nośność | Powolny powrót do formy |

Czas pełnych objawów wynosi 1–5 dni w zależności od ciężkości: lekka 1–2 dni, średnia 2–4 dni, ciężka 4–5 dni. Ojciec ukrywa zwiastuny o 25% dłużej i przy zaniedbaniu otrzymuje +1 stopień ciężkości. Dziecko choruje częściej (+25% ryzyka), ale krócej (−20% czasu), jeśli zostanie otoczone opieką w pierwszym dniu.

Leczenie nie jest minigrą: ciepło, woda, jedzenie, zioła i odpoczynek skracają postój. Brak leczenia wydłuża go, ale nie kończy gry natychmiast. Postój to scena rodzinna: gotowanie, rozmowy, naprawy, planowanie trasy.

---

## 5. Kod JS: maszyna stanów choroby

```js
const ILLNESS = {
  incubation:{ min:12, max:36 },
  prodrome:{ min:6, max:18 },
  acute:{ mild:[24,48], moderate:[48,96], severe:[96,120] },
  recovery:{ min:12, max:48 }
};

function expose(member, risk){
  if(member.illness.stage !== 'healthy') return;

  const resist = member.id === 'father' ? 0.85
               : member.id === 'child'  ? 1.25
               : 1.0;

  if(Math.random() < risk * resist * 0.12){
    member.illness = {
      stage:'incubation',
      t:rand(12,36),
      severity:0
    };
  }
}

function illnessTick(member, dt){
  const il = member.illness;
  if(il.stage === 'healthy') return;

  il.t -= dt;
  if(il.t > 0) return;

  if(il.stage === 'incubation'){
    il.stage = 'prodrome';
    il.t = rand(6,18);
    member.signals.push('tired');
  }
  else if(il.stage === 'prodrome'){
    il.stage = 'acute';
    il.severity = member.id === 'father' && member.hidden ? 2 : 1;
    il.t = [24,48,96][il.severity - 1] + rand(0,24);
    member.forcedRest = true;
  }
  else if(il.stage === 'acute'){
    il.stage = 'recovery';
    il.t = rand(12,48);
    member.forcedRest = false;
  }
  else {
    il.stage = 'healthy';
    il.t = 0;
  }
}

function motherAssess(member){
  const il = member.illness;

  if(il.stage === 'prodrome'){
    const chance = 0.55 + (member.id === 'child' ? 0.10 : 0);
    return Math.random() < chance ? 'something_is_wrong' : 'unknown';
  }

  if(il.stage === 'acute') return 'confirmed';
  return 'healthy';
}
```

---

## 6. Dziecko jako realna wartość, nie escort mission

Dziecko nie jest celem do eskortowania. Porusza się za rodziną, nie blokuje przejść, a po 8 sekundach bez ścieżki wraca do bezpiecznego punktu. Jego wartość wynika z unikalnych interakcji i spostrzegawczości.

- **Wąskie przejścia:** kratki wentylacyjne, szafki pod zlewem, przestrzenie pod łóżkiem. Tylko Dziecko może tam wejść. Nagroda: lekarstwa, konserwy, zapasowe baterie, przedmioty fabularne. Nigdy nie jest to jedyna droga do postępu.
- **Spostrzegawczość:** pasywnie oznacza ukryte kontenery w promieniu 6 kafelków. Wnętrze ma 20% szans na dodatkowy schowek, jeśli Dziecko jest w pokoju i nie jest przestraszone.
- **Małe ręce:** wyjmuje przedmiot bez przesuwania mebla, oszczędzając 10–20 sekund i chroniąc stan mebla.
- **Morale:** gdy Dziecko jest spokojne, tempo spadku morale rodziny jest o 20% mniejsze. Udane odkrycie daje +4 morale całej rodzinie, ale tylko raz na pomieszczenie.
- **Nauka:** po trzech obserwacjach prostej czynności Dziecko wykonuje ją samodzielnie: podaje wodę, trzyma latarkę, zbiera chrust. Skraca to czas akcji o 15%, bez ryzyka i bez mikrozarządzania.

---

## 7. Dyskretna prezentacja bez pasków

| Sygnał | Stan | Prezentacja |
|---|---|---|
| Chód | OK | Równy rytm, lekki podskok Dziecka |
| Chód | Osłabiony | Wolniejsza kadencja, opuszczone ramiona, pauza po 3 krokach |
| Chód | Krytyczny | Utykanie, przytrzymywanie się ściany, drżenie |
| Ciepło | Niskie | Dreszcze, skulona postawa, biały oddech, stukot zębów |
| Głód | Niski | Dłoń na brzuchu, przeciągłe spojrzenie na jedzenie |
| Zmęczenie | Wysokie | Ziewanie, przecieranie oczu, wolniejsze reakcje |
| Choroba | Zwiastun | Pojedynczy kich, kaszel poza kadrem, Matka odwraca głowę |
| Choroba | Pełna | Czerwone policzki, koc na ramionach, kaszel, chwiejny krok |

Ikony w rogu pojawiają się tylko po przekroczeniu progu: mały medalion rodziny z jednym z trzech stanów — spokój, napięcie, alarm. Nie pokazujemy liczb ani pasków. Kolor nigdy nie jest jedynym nośnikiem; towarzyszy mu kształt i animacja.

Dymki są rzadkie: maksymalnie jedna na 25–40 sekund, tylko w kontekście. Matka mówi o pogodzie, Ojciec krótko uspokaja, Dziecko zauważa szczegół. Kwestie nie powtarzają się w krótkim odstępie; system pamięta ostatnie pięć linii.

---

## 8. Balans antygrindowy

- Zużycie potrzeb jest przewidywalne; gracz planuje postój, a nie klika jedzenie.
- Sen, ciepło i spokój dają pasywne odzyskiwanie.
- Choroba ma jawny czynnik ryzyka i okno reakcji.
- Wnętrza mają ograniczoną liczbę cennych schowków, więc przeszukiwanie nie zamienia się w obowiązkowe kliknięcie każdej szuflady.
- Wymuszony postój rozwija relacje i fabułę zamiast karać gracza.

---

## 9. Powiązanie z aktualnym milestone'em

Model należy wpiąć w istniejący system rodziny w `index.html`, bez zmiany rozdzielczości 960×540, pixel artu 1:1 i kamery ~80°. Najmniejszy sensowny krok wdrożenia to:

1. Dodać strukturę `needs` i `illness` do stanu każdego członka rodziny.
2. Wywoływać `tickNeeds()` w pętli aktualizacji, z `dtHours` liczonym z czasu gry.
3. Dodać progi jakościowe i pierwsze animacje osłabienia.
4. Dodać `motherAssess()` jako akcję w wnętrzach.
5. Dopiero potem rozwijać pełne wnętrza i przeszukiwanie mebli.
