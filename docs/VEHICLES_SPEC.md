# VEHICLES_SPEC.md — pojazd na jeden etap drogi

**Projekt:** Post-Apo Road Trip  
**Wersja odniesienia:** v0.5.26  
**Plik docelowy:** `docs/VEHICLES_SPEC.md`  
**Założenia:** Canvas 2D, 960×540, pixel art 1:1, czysty ES6, telefon z Androidem, świat deterministyczny, paliwo deficytowe, brak stałej bazy i stałego pojazdu.

## 1. Rekomendacja: stare kombi diesel

Pierwszym pojazdem do wdrożenia powinno być **stare, zaniedbane kombi z silnikiem diesla** — bez marki, bez modelu, bez „kultowego” statusu. Pasuje do drogi, mieści rodzinę i plecaki, daje osłonę przed deszczem i śniegiem, a jednocześnie jest wystarczająco awaryjne, by nie stało się domem na kółkach.

| Pojazd | Zasięg i prędkość | Udźwig | Odporność na trasę | Koszt wejścia | Werdykt |
|---|---:|---:|---|---|---|
| Stare kombi diesel | Wysoki jak na grę, ~90–120 px/s | 3 osoby + plecaki | Dobra na szosie, słaba w błocie i na zaspach | 4 Części, 3 Paliwa, 90 min | **Pierwszy do wdrożenia** |
| Ciągnik | Wolny, ~45–60 px/s | Duży, ale kabina dla 1–2 osób | Bardzo dobry w polu i błocie | 5 Części, 4 Paliwa | Później, jako rzadki wariant |
| Rower | Szybki i cichy, bez paliwa | Bardzo mały | Dobry na ubitych drogach | 1–2 Części | Nie dla trzyosobowej rodziny |
| Wózek pchany | Wolny, zależny od Ojca | Średni | Zły w śniegu i na podjazdach | 1 Część | Raczej narzędzie postoju niż pojazd |

Kombi wygrywa, bo gra jest grą drogi: szosa, pola, farms, wsie i lasy. Ciągnik byłby ciekawy, ale na dłuższą metę zbyt wolny i zbyt pojemny — kusiłby, by wozić nim pół świata. Rower i wózek nie rozwiązują problemu trzech osób i ograniczonego udźwigu.

## 2. Czy po latach auto i paliwo mogą działać?

W realnym świecie **paliwo nie leżakuje w nieskończoność**. Benzyna zachowuje użyteczność zwykle przez 3–6 miesięcy, diesel do około roku, a po tym czasie tworzy osady i lakier, które zapychają przewody, filtr i pompę. Auto stojące 10+ lat może mieć zapieczone hamulce, sparciałe węże, zatarty silnik, zniszczoną instalację i opony nadające się tylko na złom.

Dlatego w grze nie udajemy pełnego realizmu. Przyjmujemy **kontrolowane uproszczenie**:

- Paliwo z baków rozbitych aut jest zawsze złe — nie da się go przelać ani uruchomić nim silnika.
- Jedyne użyteczne Paliwo pochodzi z rzadkich, zamkniętych kanistrów. To abstrakcja, ale czytelna dla gracza.
- Auto nie jest „świeżo porzucone”. Stało pod dachem lub plandeką od czasów „Sprawdzenia”. Silnik kręci się ręcznie, ale wymaga wymiany płynów, przewodów i części.
- Nie robimy symulacji dieselgate. Samochód **może** odpalić, jeśli gracz zainwestuje 4 Części i 3 Paliwa. To nagroda za decyzję, nie cud.

Ważne: gra nie może sugerować, że ktoś niedawno zostawił sprawne auto. Kombi jest stare, zakurzone, bez kluczyków w stacyjce i bez śladów świeżej obecności człowieka.

## 3. Uruchomienie pojazdu

### Koszt i czas

| Element | Wartość |
|---|---:|
| Części | 4 |
| Paliwo | 3 |
| Czas bazowy | 90 minut |
| Dodatkowy czas | +30 min, jeśli Ojciec ma zmęczenie > 60 |
| Dodatkowy czas | +20 min podczas deszczu lub mrozu |

To duży wydatek: 3 Paliwa to równowartość 24 godzin prądu z agregatu. Gracz musi więc naprawdę chcieć przejechać etap drogi, a nie tylko „sprawdzić, czy się da”.

### Role rodziny

- **Ojciec** — główna naprawa. Wymienia filtr, przewody, sprawdza pompę i klemę. Przy zmęczeniu > 60 istnieje ryzyko, że jedna czynność zajmie dodatkowe 30 minut.
- **Matka** — czyta pogodę i ocenia stan paliwa. Jej obecność obniża szansę na „głupi” błąd o połowę i skraca pierwsze uruchomienie o 10 minut. Nie naprawia silnika.
- **Dziecko** — podaje narzędzia, świeci latarką i zauważa brakującą śrubę. Nie wchodzi pod auto i nie wykonuje ciężkich czynności. Jeśli `warmth < 40`, nie powinno stać na zewnątrz dłużej niż 20 minut — wtedy Matka przejmuje część czynności, ale całość trwa +20 minut.

### Co może się nie udać

Nie ma jednego „rzutu na odpalenie”. Są trzy progi, a porażka zawsze popycha historię do przodu:

1. **Elektryka** — brak prądu lub zapieczony rozrusznik. Koszt: 1 Część albo 30 minut i +8 zmęczenia Ojca.
2. **Paliwo** — zły filtr lub zapowietrzony układ. Koszt: 1 Paliwo albo dodatkowe 30 minut.
3. **Chłodzenie** — pęknięty wąż. Koszt: 1 Część. Bez tego silnik przegrzeje się po 60 sekundach jazdy.

Porażka nie zabiera przedmiotów bez ostrzeżenia. Gracz widzi komunikat: „Ojciec kręci głową. Wąż puścił przy zacisku.” i podejmuje decyzję: dokładać Część, czekać do rana, czy zostawić auto.

## 4. Jazda

### Prędkość i zużycie

| Parametr | Wartość |
|---|---:|
| Prędkość marszu | ~45 px/s |
| Prędkość jazdy po szosie | 90–120 px/s |
| Prędkość w terenie | 50–70 px/s |
| Maksymalna prędkość bezpieczna dla streamingu | 120 px/s |
| Zużycie Paliwa | 1 jednostka na 120 sekund jazdy |
| Zbiornik | 4 jednostki |
| Zasięg na pełnym zbiorniku | około 8 minut jazdy |

Przy 120 px/s telefon musi wczytać nowy chunk mniej więcej co 2–3 sekundy. To bezpieczne, jeśli świat ładuje się **2 chunki do przodu** i zwalnia wczytywanie za plecami. Nie dodajemy fizyki pojazdu ani zawieszenia — tylko przyspieszanie, hamowanie i obrót.

### Sterowanie

- **Joystick:** wychylenie do przodu daje gaz, wychylenie boczne obraca pojazd. Im większe wychylenie, tym szybszy obrót, ale nie ma driftu.
- **Klawiatura:** W/S — gaz i hamulec, A/D — skręt.
- **Dotyk:** osobny przycisk hamulca. Krótkie dotknięcie drogi wyznacza kierunek, ale pojazd nie jedzie sam.
- **Kliknięcie myszą:** przytrzymanie wskazuje kurs, pojazd obraca się w stronę kursora; gaz nadal wymaga przycisku.

### Przeszkody i pogoda

| Sytuacja | Efekt |
|---|---|
| Dziura lub wybój | -20% prędkości na 2 s, szansa 10% na +1 zmęczenie |
| Powalone drzewo | Zatrzymanie; Ojciec usuwa je w 10–20 min albo gracz zawraca |
| Noc | Stożek świateł; bez świateł prędkość spada do 60 px/s |
| Deszcz | Przyczepność -20%, hamowanie dłuższe, wycieraczki co 3 s |
| Śnieg | Prędkość maks. 70 px/s; głęboki śnieg wymaga łańcuchów lub Części |
| Zalana droga | Przy wodzie > 25 cm auto gaśnie; brodzenie pieszo kosztuje ciepło i czas |

Zła pogoda nie ma zabijać znienacka. Ma zmuszać do wyboru: jechać wolniej, przeczekać, zawrócić.

## 5. Agregat czy pojazd?

Oba korzystają z tej samej puli Paliwa, ale rozwiązują inny problem. Agregat daje **bezpieczny postój**, pojazd daje **przejście etapu**.

| Wydatek | Agregat | Pojazd |
|---|---|---|
| 1 Paliwo | 8 godzin prądu, światła, ciepła i możliwość zapisu po odpoczynku | 2 minuty jazdy, około 1 etapu drogi |
| 3 Paliwo | 24 godziny prądu, czyli 3 noce w schronieniu | Uruchomienie auta i 6 minut jazdy |
| 4 Części | Brak zastosowania | Naprawa auta |
| Czas | Natychmiastowe włączenie | 90 minut przygotowań |

Agregat wygrywa, gdy rodzina jest chora, zmęczona albo potrzebuje zapisu. Pojazd wygrywa, gdy trzeba uciec przed frontem, ominąć zalany odcinek albo przetransportować zapasy bez wychładzania Dziecka. Gracz nigdy nie dostaje „pojazdu na zawsze” — dostaje **jeden etap drogi za cenę trzech nocy prądu**.

## 6. Koniec pojazdu

Pojazd kończy się na trzy sposoby: awaria, brak paliwa albo ugrzęźnięcie. Każdy koniec jest **ostrzeżony** i daje wybór, co zabrać.

- **Awaria:** najpierw słychać zmianę dźwięku silnika, potem zapala się kontrolka. Gracz ma 30 sekund na zjechanie na bok. Po zatrzymaniu może oddać 1 Część i jechać dalej albo porzucić auto.
- **Brak paliwa:** silnik gaśnie łagodnie. Gracz może przelać resztkę z kanistra, jeśli ją ma, albo zostawić auto i iść pieszo.
- **Ugrzęźnięcie:** auto zapada się w błocie lub śniegu. Ojciec może je wypchnąć, tracąc 20 minut i +15 zmęczenia, albo rodzina zabiera plecaki i odchodzi.

Przy porzuceniu gracz widzi ekran „Co zabieramy?” z trzema kategoriami: **Paliwo, Części, Zapasy**. Nie ma szczegółowego ekwipunku — tylko decyzja, co zmieści się w plecakach. Auto oddaje 1 Część i do 2 jednostek Paliwa, więc nie jest to całkowita strata. Nikt nie choruje ani nie umiera z powodu porzucenia pojazdu. To koniec rozdziału, nie kara.

## Wnioski z innych gier

| Gra | Co rozwiązuje dobrze | Co przejąć | Czego unikać |
|---|---|---|---|
| **Pacific Drive** | Samochód jest osią runu, a nie bazą; trasa i awarie budują narrację | Pojazd jako rozdział, nie dom; ograniczony zasięg | Rozbudowanego craftingu i tuningu |
| **Project Zomboid** | Szczegółowy stan części, jakość silnika wpływa na szansę odpalenia | Czytelne progi awarii: elektryka, paliwo, chłodzenie | Grindu mechaniki i dziesiątek narzędzi |
| **The Long Drive** | Uruchamianie i mieszanie paliwa jest częścią survivalu | Prostą czynność „najpierw paliwo, potem kluczyk” | Symulacji proporcji paliw na telefonie |
| **The Long Dark** | Pogoda i postój wymuszają rytm | Okna pogodowe i decyzję „jechać czy czekać” | Losowych awarii bez ostrzeżenia |

## Najmniejszy pierwszy krok wdrożenia

1. Dodać do świata jeden typ POI: `vehicle_wreck_diesel` z flagą `canStart: false`.
2. Dodać interakcję `[E] Sprawdź auto` przy wraku — na razie tylko komunikat „Stoi tu od lat. Może da się je wskrzesić”.
3. Dodać licznik `vehicleRepair: { parts: 0, fuel: 0, minutes: 0 }`.
4. Po zużyciu 4 Części i 3 Paliwa odblokować `[E] Uruchom`.
5. Po uruchomieniu przełączyć rodzinę w tryb `driving` na 120 sekund, zużywając 1 Paliwo.
6. Po zakończeniu jazdy zostawić auto jako `abandoned` i przywrócić chodzenie.

To jeden mały commit: interakcja → koszt → jazda → porzucenie. Bez fizyki, bez modelu silnika i bez pełnej pogody.

## Testy

1. Gracz bez 4 Części nie może uruchomić auta; komunikat pokazuje brakującą liczbę.
2. Gracz z 4 Częściami i 3 Paliwa uruchamia auto po 90 minutach.
3. Podczas jazdy Paliwo spada o 1 co 120 sekund.
4. Po 120 sekundach jazdy rodzinna wraca do trybu pieszego, a auto zostaje jako `abandoned`.
5. Deszcz obniża prędkość maksymalną o 20%, ale nie blokuje jazdy.
6. Woda głębsza niż 25 cm zatrzymuje auto i wymusza decyzję.
7. Porzucenie auta oddaje 1 Część i maksymalnie 2 Paliwa.
8. Ponowne `[E]` na porzuconym aucie nie uruchamia go drugi raz.

## Otwarte decyzje

1. **Czy auto może holować przyczepkę?**  
   Zalecenie: nie w pierwszej wersji. Przyczepka kusi, by zrobić z auta magazyn, a to łamie zasadę „pojazd to rozdział, nie baza”.

2. **Czy Dziecko może prowadzić?**  
   Zalecenie: nie. Dziecko może tylko pomagać przy naprawie i trzymać latarkę. Prowadzenie auta przez dziecko zmienia ton gry i wymaga osobnej animacji.

3. **Czy można zatankować auto paliwem z wraku?**  
   Zalecenie: nie. Wraki mają tylko złe paliwo. Użyteczne Paliwo pochodzi wyłącznie z kanistrów, co upraszcza ekonomię i chroni zasadę deficytu.

4. **Czy porzucone auto może stać się punktem orientacyjnym?**  
   Zalecenie: tak, ale bez funkcji magazynu. Po powrocie gracz widzi wrak, może przeszukać go jeszcze raz po 1 Części, ale nie może w nim spać ani zostawić zapasów bez limitu.
