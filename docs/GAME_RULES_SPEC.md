# GAME_RULES_SPEC.md — Zbiór zasad i balans przetrwania

> Raport Perplexity z 2026-12-31, zapisany bez zmian w treści. To propozycja, **obowiązujące zasady są w `docs/GAME_RULES.md`**. Różnice wobec kodu i decyzji Arka są w `docs/WORLD_V2_ROADMAP.md` §4.6.

**Status:** raport projektowy, wersja 1.0  
**Zakres:** zasady rodziny, odpoczynku, zapisu, łupu, „Złego snu”, balansu i zdarzeń postojowych.  
**Kanon:** bez zombie, mutantów, frakcji i stałej bazy. Antagonistą jest pogoda, a celem przetrwanie rodziny.

---

## 1. Zasady obowiązujące

| Zasada | Po co jest | Co czuje gracz | Z czym może się kłócić |
|---|---|---|---|
| Rodzina porusza się razem | Rodzina jest sercem gry, a nie eskortą do zgubienia | Ciepło, odpowiedzialność, wolniejsze tempo | Chęć swobodnej eksploracji i „sprintu” po łup |
| Zapis tylko przy odpoczynku pod dachem | Sen jest jedynym bezpiecznym punktem odniesienia | Ulgę po wejściu w deszczu; ciężar decyzji o odejściu | Zamknięcie karty na telefonie, awaria przeglądarki |
| Śmierć uruchamia „Zły sen” | Porażka ma znaczenie, ale nie kasuje całego świata | Żal za utraconym postępem i niepokój | Chęć cofnięcia złej decyzji; niejasność, co zostaje |
| Domy są splądrowane | Świat był już przed nami; nie ma farmienia | Nostalgię i rozczarowanie pustymi szufladami | Potrzeba nagrody za każdy budynek |
| Pełny łup za drzwiami na łom | Łom jest kluczem do „nietkniętego” świata | Ciekawość i satysfakcję z otwarcia | Łom od początku gry może być zbyt szybkim kluczem |
| Ciasne szczeliny tylko dla Dziecka | Dziecko ma realną wartość mechaniczną | Niepokój i czułość; Matka ostrzega | Ryzyko śmierci Dziecka i poczucie niesprawiedliwości |
| Postój w drodze: 1 h i 1 Woda | Krótki oddech bez darmowego zapisu | Napięcie „czy warto się zatrzymać?” | Brak wody może zablokować jedyny sposób na regenerację |
| Odpoczynek pod dachem: 2 h i 1 Woda | Bezpieczny punkt kontrolny | Ulgę i chęć pozostania | Zbyt częste zapisy mogą osłabić stawkę |
| Nocleg: 6 h, 1 Jedzenie, 1 Woda, 1 Opał | Noc jest kosztowna i wymaga przygotowania | Chłód, głód i konieczność planowania | Brak opału może uniemożliwić zapis mimo bezpiecznego dachu |
| Potrzeby: 3,3 Jedzenia i 5 Wody z gotowaniem; 4,7 i 4 bez | Gotowanie oszczędza jedzenie, ale zużywa wodę | Wybór między sytością a zapasem wody | Woda staje się wąskim gardłem, gdy gotowanie jest „optymalne” |
| Świat daje średnio 5,7 Jedzenia i 6,1 Wody na dobę | Przetrwanie jest możliwe, ale nie komfortowe | Napięcie zapasu i radość z dobrego dnia | Najgorszy świat daje 3,1 i 3,4 — poniżej potrzeb |
| Brak respawnu łupu | Świat ma pamięć i konsekwencje | Szacunek do miejsc i decyzji | Gracz może zostać bez zasobów w martwej strefie |

---

## 2. Luki i sprzeczności

1. **Zapis tylko pod dachem kontra telefon.** Przeglądarka mobilna może porzucić kartę bez `beforeunload`; gracz traci postęp, którego nie mógł ochronić.
2. **„Zły sen” a pamięć świata.** Nie jest dopisane, czy gracz zachowuje łup zdobyty po ostatnim odpoczynku, czy tylko wiedzę o mapie.
3. **Średnia wydajność a najgorszy świat.** Deklarowane 3,1 Jedzenia i 3,4 Wody na dobę nie wystarcza na 3,3 i 5,0 przy gotowaniu. Bez mechanizmu podłogi część seedów może być nie do przeżycia.
4. **Woda jest jednocześnie paliwem odpoczynku i potrzebą.** Postój w drodze kosztuje 1 Wodę, więc w kryzysie gracz nie może odpocząć, choć właśnie tego potrzebuje.
5. **Łom od początku gry.** „Pełny łup za drzwiami” przestaje być obietnicą, jeśli każde drzwi otwierają się od pierwszej minuty bez kosztu.
6. **Dziecko w szczelinie może zginąć.** To mocna decyzja autora, ale bez czytelnego ostrzeżenia i szansy wycofania staje się karą za niewiedzę.
7. **Brak jasnego progu „trudniej z odległością”.** Świat rośnie w nieskończoność, więc bez miękkiego limitu trudność może zamienić się w ścianę.
8. **Brak definicji „znanego świata” po śnie.** Czy znane są budynki, przeszukane meble, czy tylko mapa?

---

## 3. Balans

### 3.1. Punkt wyjścia

| Poziom | Jedzenie / dobę | Woda / dobę | Uwaga |
|---|---:|---:|---|
| Z gotowaniem | 3,3 | 5,0 | Oszczędza jedzenie, zużywa wodę i opał |
| Bez gotowania | 4,7 | 4,0 | Więcej jedzenia, mniej wody |
| Średnia świata | 5,7 | 6,1 | Nadwyżka ok. +2,4 Jedzenia i +1,1 Wody |
| Najgorszy świat | 3,1 | 3,4 | Deficyt ok. -0,2 Jedzenia i -1,6 Wody |

Wniosek: przeciętny dzień daje **mniej niż jeden pełny dzień zapasu wody**. Gotowanie poprawia zapas jedzenia, ale pogarsza zapas wody. To dobre napięcie, jeśli woda ma gwarantowane minimum.

### 3.2. Zapas, który daje napięcie bez frustracji

- **Cel mediany:** 1,5–2 dni zapasu Jedzenia i Wody.
- **Próg ekspedycji:** 2 dni zapasu przed wyjściem dalej niż 3 chunki od rancza.
- **Dolny percentile:** nie schodzić poniżej 0,5 dnia w 90% dni; poniżej tej granicy gracz powinien dostać czytelny sygnał, nie cichą śmierć.
- **Górny komfort:** powyżej 3 dni zapasu napięcie znika; wtedy zwiększać koszty podróży i pogody, nie zabierać łupu.

Praktyczna reguła: **gracz ma czuć, że ma zapas na jeden zły dzień, ale nie na trzy.**

### 3.3. Ochrona przed pechowym światem bez respawnu

- **Gwarantowane minimum w makro-regionie 2×2 chunki:** co najmniej 1 Jedzenie i 1 Woda w jednorazowej skrytce, studni lub zapasach. To element wygenerowany z seedem, nie odradzający się łup.
- **Anti-dry-streak:** po 3 kolejnych pustych pojemnikach następny przeszukiwalny obiekt w regionie daje co najmniej 1 Wodę. To już istnieje jako `dryStreak >= 3` i warto zachować.
- **Bez ukrytego rubber-bandingu:** nie zmniejszać potrzeb dynamicznie i nie dodawać łupu za plecami. Gracz ma widzieć, że świat był trudny, a nie że litościwie go oszukał.
- **Efekt „Złego snu” nie odradza łupu.** Znany świat zostaje, ale zasoby zabrane wcześniej nie wracają.

### 3.4. Trudność rosnąca z odległością

| Pas | Odległość od rancza | Pogoda | Łup | Odczucie |
|---|---|---|---|---|
| Znane | 0–1 chunk | Łagodne okna, rzadkie fronty | 100% | Nauka i oddech |
| Droga | 1–3 chunki | Więcej zapowiedzi frontów | 95% | Standardowa podróż |
| Głębia | 3–6 chunków | Dłuższe fronty, zimniejsze noce | 85% | Planowanie zapasu |
| Dal | 6+ chunków | Częstsze anomalie, ale bez eskalacji w nieskończoność | 78% | Wyprawa, nie grind |

Po 6 chunkach **miękki sufit**: trudność przestaje rosnąć liniowo, a zamiast tego rotują modyfikatory (mgła, wiatr, brak wody, zamknięte piwnice). Dzięki temu świat pozostaje groźny, ale nie staje się matematycznie nieprzejezdny.

---

## 4. Zapis tylko pod dachem a telefon

**Czy to uczciwe?** Samo „zapis tylko przy odpoczynku” jest uczciwe jako reguła świata. Nieuczciwe jest karanie gracza za to, że telefon zamknął kartę — to nie jest decyzja fabularna, tylko awaria platformy.

**Porównanie:** *The Long Dark* zapisuje przy snie, wejściu do budynku i niektórych czynnościach; śmierć kończy zapis, a gracze skarżą się, że nie można bezpiecznie wyjść w dowolnym momencie [web:1][web:8]. W przeglądarce `beforeunload` nie jest niezawodny na telefonie; lepsze są `visibilitychange` i `pagehide` [web:2][web:5].

**Rozwiązanie zgodne z zasadą autora:**

1. **Zapis kontrolny (`restSave`)** powstaje wyłącznie po odpoczynku pod dachem. To jedyny punkt, do którego wraca „Zły sen”.
2. **Snapshot zawieszenia (`suspendSnapshot`)** jest zapisywany na `pagehide` i `visibilitychange`. Odtwarza dokładny stan po powrocie do karty, ale **nie jest punktem kontrolnym**.
3. **Śmierć ustawia `deathFlag`** synchronicznie przed animacją snu. Przy starcie gra najpierw sprawdza flagę: jeśli jest ustawiona, ignoruje snapshot i wraca do `restSave`.
4. **Snapshot jest jednorazowy i nadpisywany.** Nie można z niego zrobić wielu kopii ani cofać śmierci po fakcie.
5. **Komunikat:** „Sen przerwany — wracasz do przerwanego marszu” zamiast „Zapisano”, żeby nie mylić go z odpoczynkiem.

To zachowuje zasadę „zapis tylko pod dachem”, a jednocześnie nie karze za zamknięcie karty. Gracz, który celowo zabije proces przed śmiercią, nadal może oszukiwać — ale to świadomy exploit, nie przypadkowa utrata godzin.

---

## 5. Losowe zdarzenia podczas postoju w drodze

Zasady: maks. 1 zdarzenie na postój, szansa ok. 35%, zawsze można odmówić, brak walki, brak śmierci natychmiastowej. Ton: cichy, melancholijny, obojętny.

| Zdarzenie | Wybór | Koszt | Skutek |
|---|---|---|---|
| Zimny oddech | Ruszajcie / dokończcie postój | 0 / 30 min | Uniknięcie deszczu / ryzyko przemoknięcia |
| Pies na poboczu | Podziel się / odejdź | 1 Jedzenie / 0 | Morale +8 / morale -4 |
| Skrzypiąca tabliczka | Przykręć / zostaw | 1 Część, 15 min / 0 | Morale +3, spokój / brak |
| List w kieszeni | Przeczytaj / schowaj | 20 min / 0 | Morale +6, wpis w Kronice / brak |
| Mrówki w zapasach | Oczyść / strząśnij | 15 min / 0 | Bez straty / -1 Jedzenie |
| Ciepły kamień | Ogrzejcie dłonie / ruszajcie | 10 min / 0 | Ciepło +, zmęczenie - / brak |
| Dym na horyzoncie | Sprawdź / zostań | 30 min, 1 Woda / 0 | Możliwy łup lub pustka / odpoczynek |
| Pęknięty pas | Napraw / ryzykuj | 1 Część, 20 min / 0 | Bez straty / -1 losowy zasób |
| Cisza przed burzą | Zwijajcie / czekajcie | 10 min, zmęczenie +8 / 0 | Uniknięcie ulewy / ryzyko przemoczenia |
| Stara piosenka | Matka nuci / milczcie | 0 / 0 | Morale +5 / brak |
| Zajączek | Popatrzcie / idźcie dalej | 10 min / 0 | Morale +3 / brak |
| Zapach rosy | Zbierzcie krople / odpocznijcie | 20 min / 0 | +1 Woda, jeśli nie ulewa / brak |

---

## 6. Jak uczyć zasad bez samouczka

- **Jedna zasada na raz.** Najpierw ruch i `[E]`, potem przeszukanie, dopiero po pierwszym deszczu — odpoczynek.
- **Świat pokazuje, nie opisuje.** Drzwi z łomem mają ikonę i krótki komunikat; szczelina pokazuje Matkę przytrzymującą Dziecko i jedno zdanie ostrzeżenia.
- **Konsekwencja zamiast ściany tekstu.** Pierwszy „Zły sen” jest krótką sceną, nie ekranem zasad.
- **Krótkie komunikaty kontekstowe.** Maks. jedna linia, max. 3–4 sekundy, bez procentów.
- **Kronika odkryć.** Każda nowa mechanika dopisuje jeden wpis do panelu `[Tab]`; gracz może wrócić, ale nie jest zmuszony.
- **Pomoc opcjonalna.** W menu 5 kart: Rodzina, Postój, Zapis, Łup, Pogoda. Bez wyrzutu sumienia i bez blokowania gry.
- **Trzy kontakty:** najpierw zobacz, potem spróbuj w bezpiecznym miejscu, na końcu ponieś koszt. Nie ucz śmierci na pierwszej minucie.

---

## 7. Stałe liczbowe w jednym obiekcie JS

```js
// js/gameRules.js
export const GAME_RULES = Object.freeze({
  version: 1,

  family: {
    members: 3,
    moveTogether: true,
  },

  needs: {
    perDay: {
      cooked: { food: 3.3, water: 5.0 },
      raw:    { food: 4.7, water: 4.0 },
    },
    warningDays: 1.0,
    criticalDays: 0.35,
  },

  rest: {
    road:  { hours: 1, water: 1, save: false, blockedByDownpour: true },
    roof:  { hours: 2, water: 1, save: true },
    night: { hours: 6, food: 1, water: 1, fuel: 1, save: true },
  },

  save: {
    checkpoint: 'roof_rest',
    suspendSnapshot: true,
    suspendEvents: ['pagehide', 'visibilitychange'],
    deathFlagKey: 'post_apo_death_flag',
  },

  loot: {
    dailyYield: { food: 5.7, water: 6.1 },
    worstYield: { food: 3.1, water: 3.4 },
    guaranteedPerMacroRegion: { food: 1, water: 1 },
    emptyStreakPity: 3,
    noRespawn: true,
  },

  balance: {
    targetReserveDays: { food: 1.5, water: 1.5 },
    expeditionReserveDays: 2.0,
    maxConsecutiveDeficitDays: 1,
  },

  distance: {
    softCapChunks: 6,
    bands: [
      { id: 'known', min: 0, max: 1, loot: 1.00, weather: 0.00 },
      { id: 'road',  min: 1, max: 3, loot: 0.95, weather: 0.15 },
      { id: 'deep',  min: 3, max: 6, loot: 0.85, weather: 0.35 },
      { id: 'far',   min: 6, max: Infinity, loot: 0.78, weather: 0.50 },
    ],
  },

  childGap: {
    lethal: true,
    warning: true,
    minWarningSeconds: 2.0,
    motherLine: true,
  },

  events: {
    roadRestChance: 0.35,
    maxPerRest: 1,
    noCombat: true,
  },
});
```

---

## 8. Najmniejszy pierwszy krok wdrożenia

**Krok 1:** dodać `js/gameRules.js` z obiektem `GAME_RULES` i podłączyć go tylko do odczytu w `js/familyNeeds.js` oraz `js/interactions.js`. Nie zmieniać zachowania — zastąpić magic numbers dla potrzeb i odpoczynku.  
**Krok 2:** dodać testy stałych i zapisu zawieszenia.  
**Krok 3:** dopiero potem podłączyć `suspendSnapshot` i zdarzenia postojowe.

To jeden mały commit, bez ryzyka dla renderowania i świata.

### Testy (5–8)

1. Potrzeby dzienne: gotowane 3,3/5,0; surowe 4,7/4,0.
2. Postój w drodze: 1 h, 1 Woda, bez zapisu; zablokowany w ulewie.
3. Odpoczynek pod dachem: 2 h, 1 Woda, zapis.
4. Nocleg: 6 h, 1 Jedzenie, 1 Woda, 1 Opał, zapis.
5. `deathFlag` unieważnia `suspendSnapshot` i ładuje `restSave`.
6. Brak `deathFlag` odtwarza dokładną pozycję i zasoby ze snapshotu.
7. Anti-dry-streak: po 3 pustych pojemnikach kolejny daje minimum 1 Wodę.
8. Pas odległości jest monotoniczny i nie schodzi poniżej 0,78 łupu; po 6 chunkach trudność nie rośnie liniowo.

---

## 9. Źródła i wnioski

| Źródło | Co przejąć | Czego unikać |
|---|---|---|
| *The Long Dark* — zapis przy snie i permadeath [web:1][web:8] | Sen jako rytuał zapisu i śmierć jako realna stawka | Braku możliwości bezpiecznego wyjścia z gry |
| Przeglądarki mobilne — `pagehide` i `visibilitychange` [web:2][web:5] | Snapshot zawieszenia zamiast `beforeunload` | Polegania wyłącznie na `beforeunload` |
| *This War of Mine* — scarcity i moralne wybory [web:16][web:23] | Niedobór, który zmusza do decyzji, a nie do grindu | Karania za każdy odruch litości |
| Krytyka systemów głodu i pragnienia [web:20] | Czytelne ostrzeżenia i tempo, które nie przerywa gry co chwilę | Zbyt szybkiego spadku potrzeb i śmierci z głodu jako codzienności |
| Repozytorium *post-apo-survival* — kanon i wdrożone zasady [cite:1] | Rodzinę, pogodę, brak respawnu, „Zły sen”, łom i szczeliny | Dodawania frakcji, zombie i stałej bazy |

---

## 10. Otwarte decyzje

1. **Czy „Zły sen” zabiera łup zdobyty po ostatnim odpoczynku?**  
   **Zalecenie:** tak, ale zostaje wiedza o mapie i znanych miejscach. Gracz traci postęp, nie świat.

2. **Czy wdrożyć snapshot zawieszenia na telefonie?**  
   **Zalecenie:** tak, jako jednorazowy stan „snu przerwanego”, nie jako punkt kontrolny.

3. **Czy trudność ma rosnąć bez końca z odległością?**  
   **Zalecenie:** nie. Miękki sufit po 6 chunkach i rotacja modyfikatorów zamiast nieskończonego skalowania.

4. **Czy szczelina Dziecka może zabić?**  
   **Zalecenie:** tak, zgodnie z decyzją autora, ale z 2-sekundowym ostrzeżeniem, linią Matki i brakiem śmierci „z zaskoczenia” poza ekranem.
