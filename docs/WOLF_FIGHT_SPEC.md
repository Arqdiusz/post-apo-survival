# WOLF_FIGHT_SPEC.md — uzupełnienie po lekturze repozytorium

**Projekt:** Post-Apo Road Trip  
**Typ:** uzupełnienie `docs/ANIMAL_ENCOUNTER_SPEC.md` i `docs/ENCOUNTERS_TURN_SPEC.md`  
**Zasada nadrzędna:** `docs/GAME_RULES.md` wygrywa z tym raportem  
**Zakres:** pogoda, zły stan rodziny, dom, samotna wyprawa, rany, częstotliwość, nauka bez samouczka

> Dokument nie powtarza ostrzeżeń przed wilkiem, kadru kamery, zasad łuku ani wątku lisa. Te tematy są już opisane w repo.

---

## 0. Zgodność z repo i miejsca sporne

**Co przyjmuję bez zmian:** model impasu z `docs/ENCOUNTERS_TURN_SPEC.md` — dystans `far/near/close`, zagrożenie `alert/aggressive/spooked`, ukryta presja `0–5`, rzut `2d6`, cztery reakcje rodzinne i „Zły sen” jako bezpiecznik. Wilk nie jest przeciwnikiem do pokonania, tylko istotą z powodem do konfrontacji.

**Czego nie powtarzam:** sekwencji 12 sekund ostrzeżeń, obejścia, zoomu kamery, czterech przycisków `2×2`, tabeli modyfikatorów z `ANIMAL_ENCOUNTER_SPEC.md` oraz pięciu kroków lisa.

### Nie zgadzam się w tych miejscach

| Temat | Co mówi repo | Moja poprawka | Dlaczego |
|---|---|---|---|
| Łuk a wilk | `GAME_RULES.md`: „Łuk nie działa na wilka” | **Zmiana autora:** łuk może zranić wilka i zmusić go do wycofania. Nie zabija i nie daje łupu. Jeden strzał na spotkanie, tylko z dystansu | Daje Ojcu sensowną opcję dystansową, ale nie zastępuje odstraszania i nie tworzy gospodarki strzał |
| Liczba akcji | `ENCOUNTERS_TURN_SPEC.md`: jedna akcja rodziny na turę | Nie dodaję trzech niezależnych akcji dla trzech postaci. Trzy karty na turę są przypisane rolom: Ojciec, Matka, Dziecko | Trzy decyzje na turę przez 5 tur to 15 decyzji w 60 sekund. To zabija czytelność na telefonie |
| Długość | Repo dopuszcza 6 tur | Przyjmuję 5 tur; 6. tura jest tylko bezpiecznikiem, nie normalnym stanem | 5 tur po ok. 7–8 s mieści się w 60 s razem z intro i wyjściem |
| Przegrana | `CRITICAL` zawsze kończy się „Złym snem” | Najpierw rana, potem „Zły sen”. Sen jest bezpiecznikiem, nie jedyną karą | Gracz musi czuć, że złe decyzje zostawiają ślad. Sen bez rany zbyt łatwo kasuje stawkę |
| Dziecko | `ANIMAL_ENCOUNTER_SPEC.md`: Dziecko nie jest bezpośrednio ranne w pierwszej wersji | Dziecko może odnieść lekką ranę, ale nigdy nie ginie | Chcę napięcia bez „escort mission” i bez śmierci Dziecka |
| Częstotliwość | Repo: raz na 48 h gry i 25 min rzeczywistych | Proponuję raz na 72 h gry i 30 min rzeczywistych, maksymalnie 3 wilki na świat | 48 h przy pieszej rodzinie zamienia wilka w powtarzalny event, a nie rzadkie spotkanie |

---

## 1. Pogoda, pora dnia i śnieg

Wszystkie modyfikatory są wewnętrzne. Gracz widzi tylko zachowanie wilka i jedną linię tekstu.

| Warunek | Odstraszanie | Walka i odwrót | Co widzi gracz |
|---|---|---|---|
| Dzień, czysto | `+1` do `deter` | Wilk częściej rezygnuje | Wilk mruży oczy, stoi bokiem |
| Zmierzch | `0` | Stan domyślny | Wilk podchodzi łukiem, zatrzymuje się |
| Noc | `-1` do `deter` | Światło daje `+1`, ale tylko latarka lub pochodnia | Dwa odbicia oczu, ciemność poza stożkiem |
| Mgła | `-1` do `assess` | Wilk startuje bliżej, ale jest niepewny | Sylwetka pojawia się później, dźwięk dobiega wcześniej |
| Deszcz | `-1` do `deter` | Pochodnia gaśnie; brak `+2` za ogień | Matka przeklina pod nosem, pochodnia syczy |
| Ulewa | `-2` do `deter` | `retreat` nadal działa, ale wolniej | Wilk znika i wraca, rodzina moknie |
| Silny wiatr | `-1` do `deter` | Zapach rodziny idzie w bok; wilk częściej używa wzroku | Pochodnia się kładzie, głos urywa się |
| Śnieg | `0` do `deter` | `retreat` wolniejszy o jedną turę; ślady `+1` do `assess` | Wilk zapada się po brzuch, rodzina zostawia wyraźny trop |
| Gołoledź | `-1` do `retreat` | Ojciec może upaść; brak nowego urazu, tylko presja `+1` | Nogi uciekają, wilk też się ślizga |

**Zasada:** deszcz i wiatr nie mogą odebrać rodzinie jedynego wyjścia. Jeśli pochodnia gaśnie, `retreat` nadal działa, a wilk nie dostaje darmowej szarży. Pogoda zmienia **koszt** wyjścia, nie blokuje wyjścia.

**Śnieg:** wilk jest głodniejszy i bardziej zainteresowany zapachem jedzenia, ale porusza się wolniej. Rodzina zostawia ślady, więc drugie spotkanie w tym samym rejonie jest bardziej prawdopodobne. To nie nowy system — tylko modyfikator do istniejącego `wolf_edge`.

---

## 2. Ranny, chory, głodny, wyczerpany — i bez łuku lub z zniszczoną siekierą

**Łuk może przerwać spotkanie, ale nie jest „przyciskiem wygranej”.** Ojciec może strzelić tylko wtedy, gdy ma łuk, nie jest ranny w rękę, nie jest wyczerpany i wilk jest w dystansie `far` lub `near`. W `close` łuk jest bezużyteczny.

| Wynik strzału | Co się dzieje | Koszt |
|---|---|---|
| Trafienie | Wilk odchodzi, utykając. Impas kończy się wynikiem `WOUNDED`, bez trupa i bez łupu | Presja `-1`, morale `-1`; rodzina widzi, że zwierzę cierpi |
| Chybienie | Wilk zrywa się do szarży. Presja `+2`, dystans maleje o jeden stopień | Ojciec traci jedną turę; nie ma drugiego strzału w tym spotkaniu |

Strzał nie zużywa strzały jako zasobu, bo takiego zasobu nie ma. Jest **jednorazowy na spotkanie**. Ranny wilk nie wraca jako boss: jeśli pojawi się później, używa wariantu „ranny” — utyka, jest bardziej defensywny i łatwiej go obejść.

**Wymaga zmiany w `GAME_RULES.md`:** dotychczasowy zapis „Łuk nie działa na wilka” trzeba zastąpić zapisem „Łuk może zranić wilka i przerwać spotkanie, ale nie zabija i nie daje łupu”.

**Zniszczona siekiera:** Ojciec nie może użyć `last_resort` z siekierą. Dostaje wariant „Odepchnij” — jednorazowy ruch, który nie zadaje rany, ale daje `+1` do następnego `retreat`. Jeśli nie ma nawet siekierki, może użyć kija, plecaka albo pochodni. To nie nowy przedmiot, tylko opis istniejącej akcji.

| Stan | Skutek | Wyjście |
|---|---|---|
| Ojciec ranny | `deter` i `last_resort` `-1`; nie niesie Dziecka | Matka przejmuje hałas, Ojciec tylko osłania |
| Matka chora | `assess` `-1`; nie biega | Ojciec czyta zamiar po sylwetce, Matka mówi krótko |
| Dziecko ranne | `shelter` `-1`; nie może uciekać samo | Matka bierze je na ręce, tempo `retreat` spada, ale akcja się udaje |
| Ojciec głodny | `deter` `-1`; pierwsza tura `retreat` wolniejsza | Po dwóch turach wycofywania rodzina zawsze wychodzi z impasu |
| Ktoś wyczerpany | Nie można biec; `retreat` trwa 2 tury | Wilk nie ściga dalej niż do skraju lasu |
| Wszyscy w złym stanie | Brak rzutu na `deter`; tylko „Cichy odwrót” | 2 tury, koszt `-3 morale`, bez rany, bez nowego zasobu |

**Zawsze jest wyjście:** `retreat` nigdy nie jest zablokowany. Jeśli teren wygląda na zamknięty, w promieniu kadru istnieje obejście — wąska ścieżka, rów, przejście między pniami. Nie ma walki, z której nie da się wyjść. „Ostatnia próba” nie jest jedyną opcją; jest tylko szybsza i kosztowna.

---

## 3. Wilk przy domu i na samotnej wyprawie

### Przy domu

To mikro-event, nie nowy system oblężenia. Wilk nie wchodzi do środka w pierwszej wersji.

| Etap | Co robi wilk | Co może zrobić rodzina |
|---|---|---|
| 1. Obwąchuje | Chodzi wokół domu, sprawdza śmietnik i próg | Zgasić światło, nasłuchiwać, nie otwierać |
| 2. Testuje | Drapie w drzwi, popycha je nosem, warczy | Zapalić światło w oknie, hałasować, postawić pochodnię przy progu |
| 3. Odchodzi | Po dwóch nieudanych próbach odchodzi do lasu | Czekać do rana albo wyjść dopiero, gdy ślady są zimne |

Jeśli rodzina jest na zewnątrz, wilk przy domu jest sygnałem, żeby wejść i zamknąć drzwi. Jeśli drzwi nie ma, pochodnia i hałas wystarczają, żeby wilk nie wszedł. **Nie ma walki w kuchni ani na schodach.** Dom jest schronieniem, nie areną.

### Samotna wyprawa

**Rekomendacja: w pierwszej wersji nie ma pełnego spotkania z wilkiem na wyprawie.** `SERIOUS_INJURY_SPEC.md` już mówi, że wyprawa nie kończy się śmiercią i nie dodaje wilka. Zamiast tego:

- Ojciec lub Matka widzi ślady, odbicie oczu albo słyszy szelest.
- Ma dwie opcje: **wrócić krótszą drogą** albo **obejść z hałasem i zostawić jedzenie**.
- Nie ma rzutu `2d6`, nie ma tur, nie ma rany. Koszt: czas, `-1 Jedzenie` albo `-1 morale`.

Jeśli autor kiedyś zechce pełne spotkanie na wyprawie, wchodzi ono dopiero po wdrożeniu `wolf_edge` i używa tych samych trzech kart, ale bez `shelter` — rodzic jest sam. To jednak poza MVP.

---

## 4. Rany po wilku a istniejące urazy i 2–3 dni w domu

Nie dodaję nowych zasobów ani nowego systemu leczenia. Używam `js/injuries.js` i istniejących statusów.

| Rana | Kto | Skutek | Czas |
|---|---|---|---|
| `wolfBiteLight` — „pogryziona ręka” | każdy, także Dziecko | tempo `0,9`, udźwig osoby `0,75`, `-1` do pracy ręką | 24–36 h, 1 Lek skraca o 8 h |
| `wolfBiteDeep` — „głęboka rana nogi” | Ojciec lub Matka | 48 h w domu, potem tempo `0,7`, udźwig `0`, brak ciężkich prac | 7 dni gry, 1 Lek skraca pobyt o 12 h |
| `wolfScratch` — „zadrapanie” | Dziecko | tempo `0,95`, `-1` morale, brak zagrożenia życia | 12–24 h |

**Zasady łączenia:**
- Jedna osoba ma najwyżej jeden uraz fizyczny. Gorszy zastępuje lżejszy; nie sumujemy procentów.
- Rana po wilku nie daje automatycznej infekcji. Gorączka pojawia się tylko wtedy, gdy osoba już choruje — wtedy istniejący etap choroby przesuwa się o jedną dobę.
- Dziecko może mieć tylko `wolfBiteLight` lub `wolfScratch`. Nigdy `wolfBiteDeep`, nigdy śmierć.
- `Leki` działają jak dotąd: jedno opakowanie, jedno użycie, skrócenie czasu. Bez nowych bandaży i antybiotyków.

**2–3 dni w domu:** korzystam z rytmu `SERIOUS_INJURY_SPEC.md` — poranek, krótka wyprawa zdrowego rodzica, powrót, wieczór, noc. Głęboka rana dodaje jeden dzień do istniejących dwóch. Nie ma nowej sceny ani nowego ekranu. Jeśli w domu nie ma jedzenia, rodzina może wyjść wcześniej: tempo `0,5`, rana goi się o 12 h dłużej, `-3 morale`. Nie ma blokady ani śmierci z głodu.

---

## 5. Częstotliwość i drugie/trzecie spotkanie

**Pierwszy wilk:** skryptowo, zgodnie z `ANIMAL_ENCOUNTER_SPEC.md`, ale jako młody i ciekawski, nie głodny. Ma dać lekcję, nie ranę.

**Później:** maksymalnie **3 spotkania na świat**, nie częściej niż raz na **72 h gry** i **30 min rzeczywistych**. Między nimi są tylko ślady, wycie i zjedzone zwierzęta — bez walki. Po każdym spotkaniu 6 h bez drapieżników.

| Spotkanie | Wariant | Co testuje | Co się zmienia |
|---|---|---|---|
| 1. | Młody, ciekawski | Czy gracz czyta zamiar i cofa się | Wilk tylko podchodzi i odchodzi; pierwsza zła akcja nie rani |
| 2. | Głodny, o zmierzchu | Czy rodzina trzyma się razem i używa ognia | Wilk ignoruje pierwszy hałas, celuje w Dziecko |
| 3. | Strzegący miejsca | Czy gracz umie zrezygnować z przejścia | Wilk nie atakuje pierwszy; walka jest wyłącznie wynikiem wejścia w jego strefę |

**Czego nie robimy:** nie zwiększamy statystyk, nie dodajemy „wilk alfa”, nie robimy powrotu tego samego bossa. Strach bierze się z rytmu: cisza, ślady, jedno spotkanie, znowu cisza. Trzecie spotkanie jest inne, bo inny jest powód wilka, nie ponieważ ma więcej zdrowia.

---

## 6. Nauka pierwszej walki bez okien samouczka

**Zasada:** uczymy przez konsekwencję i jedną linię dialogu, nie przez panel.

1. **Pierwszy wilk nie atakuje.** Stoi daleko, patrzy na Dziecko, robi dwa kroki i zatrzymuje się. Matka mówi: „Nie patrzy na ciebie. Patrzy na małego.”
2. **Gracz ma trzy karty.** „Cofnij się”, „Zastaw się”, „Schowaj dziecko”. Pierwsza zła decyzja podnosi tylko presję, nie rani.
3. **Pierwszy `retreat` zawsze się udaje.** Wilk odchodzi, rodzina dostaje `+1 morale`. Gracz widzi, że wyjście jest legalne.
4. **Druga tura uczy różnicy.** Jeśli gracz stoi, Matka mówi: „Jeży kark. To już nie ciekawość.” To odpowiednik tutorialu, ale w świecie.
5. **Po pierwszym spotkaniu nie ma podpowiedzi.** Kolejne wilki są cichsze, a gracz ma już wiedzę.

Nie ma okna „Kliknij, aby kontynuować”. Nie ma strzałki nad wilkiem. Jest tylko zachowanie zwierzęcia i jedno zdanie kogoś z rodziny — zgodnie z zasadą „jedna cicha linia na dole ekranu”.

---

## 7. Najmniejszy pierwszy krok, testy i decyzje

### Najmniejszy pierwszy krok

Dodać do `js/injuries.js` dwa wpisy: `wolfBiteLight` i `wolfBiteDeep`, oraz czystą funkcję `getWolfContext({ torchLit, rain, snow, night, wind })`, która zwraca wyłącznie modyfikatory do istniejącego rzutu `2d6`. Bez UI, bez nowych zasobów, bez nowych tekstów. Podpiąć to do `wolf_edge` i sprawdzić w konsoli.

### Pięć testów

1. Ten sam seed, ta sama pogoda i ta sama sekwencja akcji dają identyczny wynik.
2. Deszcz gasi pochodnię, ale `retreat` nadal kończy spotkanie; strzał z łuku w deszczu ma `-1`, a chybienie nie kończy impasu.
3. Zniszczona siekiera blokuje `last_resort`, ale „Odepchnij” daje `+1` do następnego `retreat`.
4. Dziecko może dostać tylko `wolfBiteLight`; test potwierdza, że nie da się ustawić `wolfBiteDeep` ani śmierci.
5. Drugie spotkanie nie pojawia się przed 72 h gry i 30 min rzeczywistych; trzecie jest ostatnie w świecie.

### Trzy decyzje dla autora

1. **Czy Dziecko może zostać ranne?** Rekomendacja: tak, tylko lekko i nigdy nie ginie. Daje to stawkę bez escort mission.
2. **Czy częstotliwość ma zostać 48 h, czy wydłużyć do 72 h?** Rekomendacja: 72 h i maksymalnie 3 spotkania. Rzadszy wilk budzi większy strach.
3. **Czy samotna wyprawa może mieć pełne spotkanie z wilkiem?** Rekomendacja: nie w MVP. Najpierw mikro-wybór „wróć / obejdź”, pełne spotkanie dopiero po wdrożeniu `wolf_edge`.

---

## Źródła

- `docs/GAME_RULES.md` — zasady nadrzędne; wymaga aktualizacji zapisu o łuku, pochodnia gaśnie w ulewie, statusy słowami.
- `docs/ENCOUNTERS_TURN_SPEC.md` — model impasu, presja, `2d6`, „Zły sen”.
- `docs/ANIMAL_ENCOUNTER_SPEC.md` — pierwszy wilk, ostrzeżenia, modyfikatory, częstotliwość.
- `docs/HUNTING_SPEC.md` — łuk i polowanie poza starciem z wilkiem.
- `docs/SERIOUS_INJURY_SPEC.md` — rany, 2–3 dni w domu, wyprawa jednej osoby.
- `docs/RESEARCH_BRIEF.md` — format raportu, zakaz nowych zasobów i frakcji.

---

## Dopisek Claude (2027-01-02): fakty, których w raporcie zabrakło

Arek pytał, czy hałas działa i czy nóż albo siekiera dadzą radę wilkowi. Przesłany plik na to nie odpowiada, więc sprawdzono osobno.

- **Hałas i rzucanie działają.** [Alaska](https://www.adfg.alaska.gov/static/species/livingwithwildlife/pdfs/living_with_wolves_rack_card.pdf): nie biegnij, stój przodem, hałasuj i rzucaj przedmiotami; cofaj się powoli tylko wtedy, gdy schronienie jest blisko. [Terytoria Północno-Zachodnie](https://www.gov.nt.ca/ecc/en/services/wildlife-safety-and-emergencies/safety-wolf-country): hałasuj, rzucaj, podnieś ręce, patrz w oczy.
- **Siekiera i gołe ręce wystarczyły w opisanych przypadkach, ale z ranami.** Kobieta z Dagestanu [zabiła siekierą wściekłego wilka](https://www.ibtimes.co.uk/russian-granny-hacks-rabid-wolf-to-death-with-axe-1667), z licznymi ugryzieniami ręki i uda. Mężczyzna w Kazachstanie [udusił wilka](https://www.themoscowtimes.com/2013/09/05/kazakh-man-kills-wolf-with-bare-hands-a27404), z ugryzieniami pleców i kończyn. To doniesienia prasowe.
- **Ataki są rzadkie i zwykle mają powód.** W latach 2002–2020 [489 ofiar na świecie, 78% przez wściekliznę](https://wolf.org/wolf-info/factsvsfiction/are-wolves-dangerous-to-humans/). Ryzyko rośnie, gdy wilk kojarzy ludzi z jedzeniem.
- **Wniosek dla gry:** krzyk Matki i kamyk Dziecka są właściwą pierwszą reakcją, a nie błędem, który podnosi presję.
- Nie sprawdzono: zachowania wilków po katastrofach (np. Czarnobyl). Samotny wilk w tym świecie to decyzja Arka.

### Różnice wobec słów Arka

| Temat | Arek | Raport |
|---|---|---|
| Udział rodziny | każdy coś robi: Dziecko kamyk, Matka krzyk, Ojciec łuk albo nóż | jedna karta na turę, działa jedna osoba |
| Atak nożem | tak, jako ostateczność | nóż pominięty, siekiera tylko odgania |
| Łuk | Ojciec strzela, gdy wilk patrzy gdzie indziej | jeden strzał na spotkanie, rani, nie zabija |
| Broń palna | kiedyś, 1–2 naboje | pominięta |
