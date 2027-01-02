# WEATHER_DIFFICULTY_SPEC.md — pogoda jako główna trudność

## 1. Wniosek z gier referencyjnych

Dobre survivale nie karzą za samą pogodę. Karzą za **zignorowanie sygnałów**, a gracz zawsze ma chwilę na reakcję.

- **The Long Dark:** wychłodzenie najpierw daje „Hypothermia Risk”, dopiero po dłuższym czasie przechodzi w hipotermię, która podwaja utratę zdrowia i przyspiesza zmęczenie. Odmrożenia dotyczą odsłoniętej skóry i są trwałe, ale pojawiają się po ostrzeżeniu.
- **Don't Starve:** dwa progi ostrzegawcze — najpierw pomarańczowa mgła i dźwięk, potem czerwony pierścień i obrażenia. Przemoczenie obniża odczuwalną temperaturę nawet o 30°C, więc mokry człowiek marznie także w „normalnej” pogodzie.
- **Frostpunk:** zimne domy zwiększają zachorowalność, a ogrzewanie jest kosztem paliwa i decyzją, nie tłem.
- **This War of Mine:** piec na drewno i temperatura schronienia wprost przekładają się na choroby; pełny piec to codzienny koszt.

Dla naszej gry oznacza to trzy zasady:

- **Najpierw sygnał, potem ból.** Każdy skutek ma 1–6 h zapowiedzi pogodowej i dodatkowe ostrzeżenie „ciałem” na 10–45 min przed szkodą.
- **Strata jest stopniowa.** Najpierw woda, zmęczenie, przemarznięcie, mokre ubranie. Dopiero potem choroba lub uraz.
- **Schronienie nie jest immunitetem.** Dach zatrzymuje deszcz i wiatr, ale zimny dom bez ognia nadal wychładza. Ogień jest potrzebny częściej niż dziś.

Nie dokładamy nowych typów pogody ani nowych zasobów. Wykorzystujemy istniejące `heat`, `windstorm`, `storm`, `rain`, `fog`, `snow`, `flood` oraz istniejące potrzeby i zasoby.

---

## 2. Skutki pogody — sygnały, reakcja, moment bólu

### Upał

**Sygnały:** Matka mówi o „ciężkim powietrzu”, ptaki milkną, kurz wiruje wysoko, w słońcu drży obraz, w domu robi się duszno.

**Na dworze:**
- Zużycie wody ×1,8.
- Zmęczenie ×1,2.
- W cieniu (drzewo, północna ściana, wiata) zużycie wody spada do ×1,3, a zmęczenie do ×1,0.
- Polowanie i dłuższy marsz w pełnym słońcu są możliwe, ale Ojciec szybciej się męczy.

**Kiedy boli:**
- Woda poniżej 45: „Dziecko ociera pot z czoła” — pierwsze ostrzeżenie.
- Woda poniżej 30 i 2 h w słońcu: stan „osłabienie” — tempo ×0,8, szybsze zmęczenie. Nie ma jeszcze utraty zdrowia.
- Woda poniżej 20 i 3 h w słońcu bez cienia: „udar”. Wcześniej 30 min ostrzeżeń: zawroty głowy, Ojciec siada, Matka każe stanąć. Udar zabiera zdrowie najwyżej do 35, nigdy do zera. Leczenie: cień, 1 Woda, 2 h odpoczynku.

**Co może zrobić gracz:**
- Pić wodę wcześniej, nie dopiero przy „spragniony”.
- Iść rano, wieczorem albo nocą.
- Szukać cienia przy budynkach i drzewach; w środku dnia zrobić postój.
- Zmoczyć chustę lub koszulę 1 Wodą — chłodzi rodzinę przez 1 h, ale potem trzeba ją wysuszyć.

**W domu:** bez ognia jest duszno. Otwarcie okna obniża temperaturę, ale w czasie burzy lub gradu zwiększa ryzyko zbicia szyby. Zamknięte okno w upale daje „duszno” — słabszy sen i wolniejsze odzyskiwanie sił.

---

### Silny wiatr

**Sygnały:** cząsteczki lecą coraz szybciej, gałęzie kołyszą się w jednym kierunku, ptaki lecą nisko, okiennice zaczynają stukać, Matka mówi, że „wiatr się odwrócił”.

**Na dworze:**
- Tempo ×0,8.
- Chłód ×1,25.
- Szansa trafienia w polowaniu −15%.
- Ognisko na zewnątrz nie rozpala się powyżej intensywności 0,6; pochodnia gaśnie.
- Na grani i otwartym polu wiatr jest o stopień silniejszy; przy lesie o stopień słabszy.

**Kiedy boli:**
- Najpierw „wiatr wyrywa drzwi” — trzeba je zamknąć lub podeprzeć.
- Przy intensywności powyżej 0,8 słychać skrzypienie dachu. To ostrzeżenie przed gałęzią lub luźną blachą; nie ma nagłego zniszczenia.
- Jeśli rodzina śpi w przeciągu, rano wstaje z „przemarznięciem” — więcej Opału na rozgrzanie, gorszy sen.

**Co może zrobić gracz:**
- Zejść ze wzniesienia, wejść do lasu po zawietrznej.
- Zamknąć okiennice, podeprzeć drzwi, zabezpieczyć luźne deski.
- Nie rozpalać ognia na otwartym polu; przenieść się pod dach lub do zagłębienia.

---

### Grad

**Sygnały:** najpierw deszcz, potem stukanie lodowych kulek o dach, ciemnozielone niebo, Matka woła rodzinę pod solidny dach. Ostrzeżenie: 15–30 min.

**Na dworze:**
- Tempo ×0,65.
- Po 60 s ekspozycji pierwsze siniaki: zmęczenie +6, zdrowie −5, ale nie poniżej 35.
- Grad nigdy nie zabija i nie trwa dłużej niż 40 min.
- Pod lekkim dachem (szopa, wiata) grad przebija papa i hałasuje; to schronienie „częściowe” — chroni przed większością, ale nie przed wszystkim.

**Kiedy boli:**
- Pierwsze 60 s bez obrażeń to okno na dojście do drzwi.
- Po 10 min na otwartym polu rodzina jest „obita gradem”: tempo ×0,75 przez 2 h, więcej zmęczenia.
- W domu grad tłucze w okna. Jeśli okiennice są otwarte, szyba może pęknąć — wtedy pokój robi się wilgotny i zimny, ale nikt nie ginie.

**Co może zrobić gracz:**
- Wejść pod solidny dach, do piwnicy lub pod ścianę zawietrzną.
- Zamknąć okiennice i zabezpieczyć szybę deską.
- Przeczekać; grad jest krótki i zawsze ma wyraźny koniec.

---

### Deszcz

**Sygnały:** zapach ziemi, ciemna kurtyna na horyzoncie, ptaki chowają się, Matka mówi „idzie od zachodu”. Ostrzeżenie: 1–6 h.

**Na dworze:**
- Przemoczenie rośnie: mżawka +10/h, deszcz +25/h, ulewa +40/h.
- Od 50 przemoczenia chłód ×1,2; od 80 — ×1,4 i większe ryzyko choroby.
- Pochodnia gaśnie po 8 s ulewy; ognisko na zewnątrz nie działa.
- Tempo: deszcz ×0,86, ulewa ×0,72.

**W schronieniu:**
- Dach zatrzymuje przemoczenie, ale nie osusza ubrań.
- Ogień osusza 30 punktów przemoczenia na godzinę.
- Rynna w czasie deszczu daje 1 Wodę za 2 h, jeśli ktoś podstawi naczynie. To istniejąca Woda, nie nowy zasób.

**Kiedy boli:**
- „Mokre ubranie” pojawia się słownie po przekroczeniu 50; wtedy noc bez ognia jest zimniejsza.
- Przy 80 i temperaturze poniżej 10°C rośnie ryzyko choroby, ale najpierw jest katar i kaszel, nie gorączka.
- Zalany dom można przeszukać; spać trzeba na suchym piętrze.

**Co może zrobić gracz:**
- Wejść pod dach, przeczekać, rozpalić ogień i wysuszyć rzeczy.
- Zmienić ubranie, jeśli ma suche; inaczej skrócić marsz.
- Zbierać deszczówkę z rynny, ale tylko podczas deszczu.

---

### Mgła

**Sygnały:** dźwięki są stłumione, światło robi się mleczne, ptaki milczą, Matka mówi, że „nie widzi drogi”. Ostrzeżenie: 1–2 h.

**Na dworze:**
- Tempo ×0,9.
- Chłód ×1,15.
- Polowanie −12%.
- Widoczność spada z kilkunastu kroków do 3–4 przy gęstej mgle.
- Rośnie ryzyko zgubienia drogi, ale zawsze jest wyjście: droga, latarka albo przeczekanie.

**Kiedy boli:**
- Najpierw „nie widzę końca drogi” — to sygnał, nie kara.
- Przy gęstej mgle rodzina idzie wolniej i częściej się zatrzymuje; jeśli zejdzie ze ścieżki, traci 30 min na powrót.
- W domu mgła wchodzi przez szczeliny: okna są zaparowane, a piwnica robi się wilgotna.

**Co może zrobić gracz:**
- Trzymać się drogi, użyć latarki, iść wolniej.
- Przeczekać w schronieniu; mgła zawsze się podnosi.
- Zamknąć okna i przewietrzyć piwnicę po ustąpieniu mgły.

---

### Śnieg

**Sygnały:** spadek temperatury, pierwsze płatki, cisza, Matka mówi o „białym froncie”. Ostrzeżenie: 2–6 h.

**Na dworze:**
- Chłód ×2,2.
- Jedzenie +20%.
- Tempo ×0,8; w zaspie ×0,65.
- Zasypane ślady utrudniają powrót, ale nie blokują drogi.
- Biała noc: widoczność 3 kratki, tempo ×0,55; trzeba się zatrzymać.

**Kiedy boli:**
- Najpierw „drętwieją palce” — przy cieple poniżej 30.
- Odmrożenie dotyczy odsłoniętych dłoni lub twarzy po 1 h mrozu. Nie jest trwałe: 24 h w cieple i 1 Leki cofa skutek.
- Przy cieple poniżej 20 i braku ognia zdrowie spada wolno, ale rodzina najpierw mówi, że „nie czuje palców”.

**Co może zrobić gracz:**
- Rozpalić ogień, ubrać wszystkie warstwy, wejść pod dach.
- Skrócić etapy, wracać przed zmrokiem.
- W białą noc zamknąć okiennice i przeczekać.

---

## 3. Trzy poziomy trudności

Traktuję to jako **ustawienie gry**, nie trzy typy pogody. Pogoda pozostaje ta sama, zmienia się tylko tempo zużycia.

| Parametr | Łagodna | Właściwa | Ostra |
|---|---:|---:|---:|
| Zużycie wody | ×0,95 | ×1,05 | ×1,15 |
| Zużycie jedzenia | ×1,10 | ×1,30 | ×1,50 |
| Zużycie Opału | ×0,90 | ×1,00 | ×1,10 |
| Zmęczenie | ×0,92 | ×1,00 | ×1,10 |

Przy obecnych potrzebach rodzina zjada około 3,7 Jedzenia i wypija 3,2 Wody na dobę. Po zmianie:

- Łagodna: około 4,1 Jedzenia i 3,0 Wody.
- Właściwa: około 4,8 Jedzenia i 3,4 Wody.
- Ostra: około 5,6 Jedzenia i 3,7 Wody.

Świat daje średnio około 6 Jedzenia i 5,6 Wody na dobę, ale tylko przy pełnym przeszukaniu. Na Ostrym jedzenie jest więc realnie ciasne, a woda i drewno pozostają pod ręką. To spełnia założenie: **głód jest problemem, pragnienie i opał są decyzją, nie codzienną paniką.**

Dodatkowo na Ostrym:

- Zimna noc bez ognia obniża ciepło o 10 punktów szybciej.
- Przemoczenie rośnie o 10% szybciej.
- Po chorobie rekonwalescencja trwa o 20% dłużej.

Nie zmieniamy szans lootu ani liczby zasobów w świecie. Trudność rośnie przez zużycie i tempo, nie przez zmniejszanie świata.

---

## 4. Zimne domy i schronienia

### Temperatura wnętrza

Każde schronienie ma ukryty cel cieplny. Bez ognia dom dąży do temperatury zależnej od pogody:

| Warunki na zewnątrz | Cel bez ognia | Cel z ogniem |
|---|---:|---:|
| Ciepło, bezchmurnie | 62 | 78 |
| Deszcz, mgła | 50 | 78 |
| Wiatr, burza | 42 | 76 |
| Śnieg, wichura | 38 | 74 |
| Biała noc | 32 | 70 |

Ogień w kominku lub piecu podnosi cel do 74–88. Zepsuty piec, nieszczelne okno albo przeciąg obniżają go o 8–12. Dziecko odczuwa chłód o 20% mocniej.

**Kiedy trzeba palić:** gdy cel bez ognia spada poniżej 55. Rodzina nie zamarza w jednej chwili — najpierw wszyscy zakładają wszystko, co mają, potem śpią w jednym pokoju, a dopiero na końcu pojawia się choroba.

### Kominki i piece

| Urządzenie | Sprawne | Uszkodzone | Zepsute |
|---|---:|---:|---:|
| Kominek | 45% | 30% — dymi, 50% ciepła, +1 Opał | 25% — komin zapchany, nie pali |
| Piec kaflowy | 55% | 25% — słaby ciąg, 30 min czyszczenia | 20% — 1 Część, 45 min naprawy |
| Zwykły piecyk | 50% | 30% — rdzewiejący, +1 Opał | 20% — 1 Część, 30 min |

Zepsuty komin nie blokuje wejścia do domu. Można:

- przeczekać w zimnym pokoju,
- naprawić prowizorycznie za 1 Część,
- palić w piecyku z rurą wyprowadzoną przez okno — działa, ale traci 20% ciepła.

### Ognisko w domu — czy ma sens?

Tak, ale tylko awaryjnie.

- Ogrzewa **jeden pokój**, nie cały dom: cel 68 zamiast 78.
- Zużywa 1 Opał na 1,5 h, więc jest mniej wydajne niż kominek.
- Po 2 h bez przewietrzenia pojawia się „dym w izbie”: morale spada, kaszel, słabszy sen.
- Po 3 h rośnie ryzyko zaprószenia ognia. Ostrzeżenie: „żar pada na deskę”. Gracz ma 10 s, żeby zgasić lub odsunąć dywan. Jeśli zignoruje — mały pożar, 1 Woda gasi, rodzina traci 1 h i trochę morale. Nikt nie ginie, dom nie znika.
- W piwnicy ognisko jest zabronione — brak przewiewu, dym zbiera się przy suficie.

Najlepszy wybór: kominek lub piec. Ognisko na środku pokoju to rozwiązanie na jedną zimną noc, nie na stałe.

---

## 5. Zagrożenia w domach i chatach

Zasada: **najpierw widzisz, potem możesz zareagować, na końcu co najwyżej bolisz.** Żadne zagrożenie nie blokuje przejścia ani nie odbiera kontroli.

| Zagrożenie | Ostrzeżenie | Bezpieczna reakcja | Jeśli zignorujesz |
|---|---|---|---|
| Zawalony komin | dym wraca do izby, piec gaśnie | otwórz okno, zgaś ogień, wyczyść komin | kaszel 2 h, gorszy sen, więcej Opału |
| Luźna deska w podłodze | skrzypi pod nogą, widać szparę | obejdź, przybij 1 Częścią | skręcenie kostki 12–24 h |
| Pęknięta szyba | błysk szkła, przeciąg | zabezpiecz deską, wejdź drzwiami | skaleczenie, 1 Woda do przemycia |
| Stare przewody przy agregacie | bzyczenie, miganie światła | nie włączaj agregatu, napraw 1 Częścią | porażenie: zdrowie −10, zmęczenie +10 |
| Cieknący dach | ciemna plama, kapanie | podstaw naczynie, przesuń łóżko | mokra pościel, zimna noc |
| Sopel nad wejściem | sople, krople, trzask | strąć z bezpiecznej odległości | siniak, zdrowie −8 |
| Śliskie schody po deszczu | mokre stopnie, mech | omiń, posyp popiołem | skręcenie kostki |
| Osy na strychu | bzyczenie, gniazdo w kącie | wejdź wieczorem, zadym je | użądlenie, obrzęk, 1 Leki |

Każde zagrożenie ma alternatywę: inne wejście, inne piętro, inny pokój. Rodzina nigdy nie utknie.

---

## 6. Czterdzieści małych questów pogodowych i domowych

Zasady wspólne:

- Jedna misja naraz, bez terminu.
- Każda ma wariant pogodowy (upał/deszcz/śnieg) i wariant miejsca (dom/chatka/szopa).
- Każda ma wariant roli: Ojciec robi szybciej, Matka dokładniej, Dziecko pomaga bez ryzyka.
- Nagrodą jest ulga i zmiana w świecie, nie nowy zasób.
- Nie powtarzamy dziesięciu misji z `QUESTS_SPEC.md` (ubrania, buty, koc, okno, latarka, plecak, dach, komin, rękawice, zasłona).

| # | Misja | Wyzwalacz | Co robisz | Ulga |
|---:|---|---|---|---|
| 1 | Cień nad progiem | Upał, dom bez drzewa od południa | Rozwieś koc lub deski nad wejściem, 20 min | Dziecko mniej się poci, woda wolniej ucieka |
| 2 | Okno od południa | Słońce grzeje pokój od rana | Zasłoń okno lub zabij deską, 10 min | Pokój przestaje być piecem |
| 3 | Studnia bez wiadra | Upał, studnia bez czerpaka | Znajdź wiadro i sznur, 15 min | Woda pod ręką, bez marszu do rzeki |
| 4 | Strych stoi w słońcu | Upał, rodzina śpi na górze | Otwórz klapę na noc, zamknij w dzień | Chłodniejszy sen |
| 5 | Kurz w gardle | Suchy upał, otwarte okna | Powiesić mokrą szmatę w oknie | Mniej kaszlu, lepszy sen |
| 6 | Muchy przy zapasach | Ciepło i otwarte jedzenie | Przykryj zapasy czystą szmatą | Jedzenie nie przepada, morale + |
| 7 | Blacha parzy | Metalowy dach nagrzany | Połóż deski lub starą wykładzinę | Piętro przestaje parzyć stopy |
| 8 | Trzaskające okiennice | Wiatr, luźne zawiasy | Zwiąż sznurkiem lub drutem, 10 min | Spokojny sen |
| 9 | Gałąź nad dachem | Wiatr, gałąź ociera o blachę | Odetnij lub podeprzyj, 30 min | Brak hałasu i ryzyka dziury |
| 10 | Przewrócona sterta | Wiatr przewrócił drewno | Ułóż od nowa, przykryj | Suche drewno na wieczór |
| 11 | Drzwi wyrywa wiatr | Wichura, luźny zatrzask | Napraw zasuwę 1 Częścią | Ciepły dom, brak przeciągu |
| 12 | Gwizd w kominie | Wiatr, źle ustawiona klapa | Ustaw ciąg, 5 min | Mniej dymu, spokojniejszy ogień |
| 13 | Dach szopy łopocze | Wiatr, luźna papa | Przyciśnij deskami | Szopa znów chroni |
| 14 | Grad tłucze w szybę | Grad, otwarte okiennice | Zamknij okiennice lub zabij deską | Szyba cała, pokój suchy |
| 15 | Rynna pełna gradu | Grad, zapchana rynna | Oczyść rynnę, 20 min | Woda nie leje się po ścianie |
| 16 | Dziury w dachu szopy | Grad lub deszcz | Łata z deski i papy, 30 min | Suche schronienie |
| 17 | Lód w sieni | Grad naniesiony butami | Zamiataj i wycieraj, 10 min | Nikt się nie ślizga |
| 18 | Kałuża w sieni | Deszcz, nieszczelne drzwi | Podstaw miskę, połóż szmatę | Podłoga nie gnije |
| 19 | Zapchana rynna | Deszcz, woda leje po ścianie | Oczyść rynnę, 20 min | Sucha ściana, brak pleśni |
| 20 | Mokre drewno | Deszcz, opał na zewnątrz | Przenieś pod dach, susz przy ogniu | Ogień rozpala się od razu |
| 21 | Rozmokła mapa | Deszcz, mapa w kieszeni | Osusz przy ogniu, obrysuj trasę | Łatwiejsza nawigacja |
| 22 | Pleśń w szafie | Długi deszcz, wilgotna szafa | Przewietrz i wytrzyj, 30 min | Brak kaszlu, ubrania suche |
| 23 | Zacieki na piętrze | Deszcz, cieknący sufit | Podstaw naczynie, przesuń łóżko | Suchy sen |
| 24 | Mgła w piwnicy | Mgła, otwarty właz | Przewietrz po ustąpieniu mgły | Brak duszności, suche zapasy |
| 25 | Zaparowane okna | Mgła, para w kuchni | Przetrzyj i uchyl okno | Widać pogodę i podwórko |
| 26 | Zgubiona ścieżka | Mgła, brak drogi | Ułóż kamienie na rozwidleniu | Powrót bez błądzenia |
| 27 | Zaspany próg | Śnieg, drzwi nie otwierają się | Odgarnij śnieg, 30 min | Wyjście bez wysiłku |
| 28 | Ślizg na schodach | Śnieg lub deszcz | Posyp popiołem lub piaskiem | Brak skręcenia kostki |
| 29 | Sopel nad wejściem | Mróz, sople nad drzwiami | Strąć z bezpiecznej odległości | Nikt nie dostaje soplem |
| 30 | Śnieg na dachu | Śnieg, dach się ugina | Zgarnij śnieg, 1 h | Dach nie przecieka |
| 31 | Zamarznięta rynna | Mróz, lód w rynnie | Polej ciepłą wodą, 20 min | Woda nie wraca pod dach |
| 32 | Zamarznięta pompa | Mróz, pompa nie działa | Owiń szmatą i polej ciepłą wodą | Woda w domu |
| 33 | Biała noc | Śnieżyca, nic nie widać | Zamknij okiennice, policz rodzinę | Spokojna noc, mniej lęku |
| 34 | Zepsuty piec | Dym wraca, piec słabo grzeje | Wyczyść komin, 30 min | Ciepły pokój |
| 35 | Pęknięta szyba | Wiatr lub grad | Zabij deską, 1 Opał na uszczelnienie | Ciepło nie ucieka |
| 36 | Myszy w spiżarni | Zimno, gryzonie szukają jedzenia | Zastaw pułapkę, zabezpiecz zapasy | Jedzenie zostaje |
| 37 | Osy na strychu | Ciepło, gniazdo pod dachem | Zadym wieczorem, 20 min | Bezpieczne wejście na strych |
| 38 | Zawilgocona piwnica | Deszcz lub mgła | Przewietrz, przenieś zapasy wyżej | Suche jedzenie, mniej pleśni |
| 39 | Luźna deska w podłodze | Stary dom, skrzypienie | Przybij 1 Częścią | Nikt nie wpada nogą |
| 40 | Firanka przy ogniu | Ognisko w domu, wiatr od okna | Odsuń lub podwiń firankę | Brak ryzyka pożaru |

---

## 7. Kolejność wdrażania — od najtańszych

| Krok | Co wchodzi | Koszt | Efekt |
|---:|---|---:|---|
| 1 | Mnożniki trudności w jednej stałej | 0,5 dnia | Od razu reguluje głód, wodę, opał i zmęczenie |
| 2 | Dodatkowe linie ostrzeżeń przed skutkami | 1 dzień | Wykorzystuje istniejące `FRONT_APPROACH` |
| 3 | Upał: woda, cień, osłabienie, udar | 1 dzień | Największa brakująca gałąź pogody |
| 4 | Przemoczenie i suszenie przy ogniu | 1–2 dni | Deszcz przestaje być tylko animacją |
| 5 | Cel cieplny wnętrz i ogień pod dachem | 2 dni | Zimne domy stają się decyzją |
| 6 | Kominki, piece i ich usterki | 1–2 dni | Opał zyskuje znaczenie |
| 7 | Ognisko w domu i ryzyko dymu/pożaru | 1 dzień | Awaryjna opcja z ceną |
| 8 | Zagrożenia domowe z ostrzeżeniami | 2–3 dni | Uczciwe ryzyko bez blokad |
| 9 | Questy 1–10 | 2 dni | Pierwsza partia pogodowa |
| 10 | Questy 11–40 | 4–5 dni | Pełna pula, po 10 na partię |
| 11 | Balans i testy | 2 dni | Sprawdzenie Ostrego i zimy |

Najtańszy pierwszy krok to **mnożniki trudności i linie ostrzeżeń** — nie wymagają nowych systemów, a od razu zmieniają odczucie gry. Dopiero potem warto dotknąć wnętrz i ognia, bo tam zmienia się najwięcej istniejącego kodu.

---

## 8. Otwarte decyzje

- Czy „Ostra” ma być dostępna od pierwszej gry, czy odblokowywana po pierwszym przejściu?
- Czy udar i odmrożenie mogą trwale osłabić rodzinę, czy zawsze cofają się po 24 h?
- Czy ognisko w domu ma być dostępne wszędzie, czy tylko w pokojach z twardą podłogą i oknem?
- Czy questy mają być widoczne w panelu jako jedna linia, czy dopiero po zauważeniu problemu?
