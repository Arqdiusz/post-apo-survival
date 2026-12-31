# ANIMAL_ENCOUNTER_SPEC.md

**Projekt:** Post-Apo Road Trip  
**Zakres:** pierwsze groźne spotkanie ze zwierzęciem, uzupełnienie `docs/ENCOUNTERS_TURN_SPEC.md`  
**Wersja bazowa:** `v0.5.26`  
**Zasada:** zwierzę nie jest przeciwnikiem do pokonania, tylko istotą z własnym powodem do konfrontacji.

## 1. Wybór pierwszego zwierzęcia

**Rekomendacja: wilk na skraju lasu (`wolf_edge`).**

Wilk najlepiej uczy podstawowej filozofii systemu: zachowaj dystans, nie uciekaj biegiem, daj zwierzęciu drogę odwrotu. Zdrowy dziki wilk zwykle boi się człowieka i się wycofuje; eksperci uznają odległość około 30 m za bliskie spotkanie, a parki narodowe zalecają co najmniej 50 m. To pozwala zbudować groźne spotkanie, które nadal daje się przeżyć bez walki.

Wilk jest też najmniejszym krokiem technicznym: szablon `wolf_edge` już istnieje w `ENCOUNTERS_TURN_SPEC.md`, więc nie trzeba projektować nowej maszyny stanów.

| Zwierzę | Zaleta | Problem | Decyzja |
|---|---|---|---|
| Wilk | Czytelne ostrzeżenia, naturalna ucieczka, istniejący szablon | Wymaga dobrego telegrafu, żeby nie wyglądał jak „potwór” | **Pierwsze wdrożenie** |
| Dzik z warchlakami | Bardzo silny motyw terytorium i młodych | Locha atakuje gwałtownie i bez negocjacji, łatwo o nieuniknioną karę | Drugi etap |
| Zdziczały pies | Motyw głodu i strachu, bliski foxowi | Zachowanie mniej przewidywalne, ryzyko wścieklizny i „pieska do adopcji” | Później, po lisie |

Dzik z młodymi realnie atakuje, gdy czuje się osaczony, a gwałtowny ruch lub błysk światła może wywołać szarżę. To świetny materiał na późniejsze, trudniejsze spotkanie, ale zbyt ostry na pierwszy kontakt gracza z systemem. Zdziczałe psy często reagują lękiem i agresją obronną, co jest ciekawe, lecz mniej czytelne bez animacji uszu, ogona i szczekania.

## 2. Ostrzeżenia przed spotkaniem

Spotkanie nie może zaczynać się od nagłego zoomu. Gracz dostaje **12 sekund narastających sygnałów**, a na obejście ma **10–14 sekund spokojnego marszu**. Ostrzeżenia są diegetyczne, bez ikony „wilk”.

| Czas przed spotkaniem | Sygnał | Co widzi lub słyszy gracz |
|---|---|---|
| 12 s | Ślady | Odciski łap przecinają drogę, kilka przysypanych liśćmi |
| 9 s | Ptaki | Wrony zrywają się z jednego drzewa i lecą w przeciwną stronę |
| 6 s | Szelest | Krótki ruch w krzakach poza stożkiem latarki |
| 3 s | Oczy | Dwie jasne punkty odbijają światło, ale tylko przy włączonej latarce lub pochodni |
| 0 s | Impas | Kamera zwalnia, wilk wychodzi z cienia, pojawiają się cztery akcje |

Ostrzeżenia działają w dzień i w nocy, ale nocą są krótsze: ślady i ptaki mogą zostać pominięte, więc pozostają szelest i odbicie oczu. Mgła skraca widoczność sygnałów o połowę, ale wydłuża czas dojścia wilka, co daje rodzinie dodatkowe 2 sekundy na decyzję.

**Obejście:** żółta, przerywana smuga na ziemi pojawia się dopiero po pierwszym sygnale i prowadzi łukiem 20–35 m od zwierzęcia. Nie jest to waypoint ani strzałka nad głową — to naturalna ścieżka, np. między pniami. Wejście w nią w ciągu 10 sekund kończy zagrożenie bez impasu. Po 14 sekundach wilk podchodzi i rozpoczyna spotkanie.

## 3. Przejście z marszu do impasu

Wykorzystujemy istniejący model tur, dystansów i czterech reakcji. Ten raport dodaje wyłącznie warstwę zwierzęcą.

- **Kamera:** zoom z `1.0` do `1.55×` w `1.2 s`, punkt zainteresowania 55% na wilku i 45% na rodzinie. Powrót w `0.8 s`.
- **Wejście:** nie ma osobnego ekranu ani czarnego cięcia. Rodzina zatrzymuje się automatycznie, joystick znika.
- **Telefon:** cztery przyciski w siatce `2×2`, minimum `64×44 px`, na dole ekranu. Etykiety: „Cofnij się”, „Zastaw się”, „Mów spokojnie”, „Schowaj dziecko”.
- **PC:** klawisze `1–4`, strzałki do podświetlenia, `Enter` lub `E` do zatwierdzenia.
- **Czas:** maksymalnie 6 tur po około 7 sekund na decyzję i animację, plus intro i wyjście. Całość trwa **35–60 sekund**.
- **Piąta akcja:** „Ostatnia próba” pojawia się tylko w zwarciu, jako przygaszony przycisk poza główną czwórką. Nie łamie limitu czterech widocznych akcji.

Po zakończeniu impasu rodzina wraca do marszu, a wilk znika za krawędzią ekranu lub odchodzi w las. Nie ma ekranu wyniku ani podsumowania punktów.

## 4. Wpływ warunków i przedmiotów

Wszystkie modyfikatory dodajemy do rzutu `2d6` z istniejącego systemu. Nie zmieniamy progów `2–6`, `7–9`, `10–12`.

| Czynnik | Modyfikator | Uwagi |
|---|---|---|
| Dzień | `+1` | Wilk częściej rezygnuje, jeśli widzi całą rodzinę |
| Zmierzch | `0` | Stan domyślny dla `wolf_edge` |
| Noc | `-1` | Zwierzę czuje się pewniej, rodzina widzi mniej |
| Mgła | `-1` | Dodatkowo skraca ostrzeżenia o połowę |
| Zmęczenie Ojca ≥ 70 | `-1` | Ojciec oddycha ciężko, wolniej reaguje |
| Latarka skierowana na wilka, dystans `far` lub `near` | `+1` | Snop światła odsłania zwierzę i pokazuje, że zostało zauważone |
| Latarka skierowana na wilka w `close` | `-2` | Nagły blask prowokuje odruch obronny |
| Zapalona pochodnia Matki | `+2` | Wilk zaczyna w `near`, nie w `close`; ogień budzi respekt |
| Widoczna siekiera Ojca | `+1` | Tylko przy `deter`; Ojciec nie wymachuje nią bez powodu |
| Rzucone jedzenie, dystans `far` lub `near` | Automatyczne `PASSED` | Koszt: 1 Jedzenie; morale `-1`, bo rodzina oddaje zapas |
| Rzucone jedzenie w `close` | Brak efektu | Wilk jest zbyt blisko, żeby bezpiecznie odłożyć jedzenie |

**Pora dnia i światło:** pochodnia jest najlepszym narzędziem obronnym, ale kosztuje Opał i zwraca uwagę na rodzinę. Latarka jest darmowa, lecz działa tylko w wąskim stożku — źle użyta w zwarciu pogarsza sytuację.

**Jedzenie:** nie jest „przynętą do oswojenia wilka”. To jednorazowy koszt zakończenia impasu. Wilk odchodzi z jedzeniem i więcej się nie pojawia w tym wątku.

**Siekiera:** nie zadaje obrażeń w normalnej turze. Jest przedmiotem zastraszającym i awaryjnym. Użycie `last_resort` może uszkodzić siekierę: przy wyniku `2–6` traci jeden stopień stanu (`ostra → stępiona → zniszczona`).

**Zmęczenie:** każda tura `deter` lub `last_resort` dodaje Ojcu `+4 zmęczenia`. Trzy takie akcje z rzędu mogą przesunąć modyfikator o kolejne `-1`.

## 5. Skutki i częstotliwość

| Wynik | Co się dzieje | Skutki mechaniczne |
|---|---|---|
| `ESCAPED` | Rodzina spokojnie się wycofała | `+4 zmęczenia` łącznie, bez ran |
| `DETERRED` | Wilk odchodzi po hałasie lub ogniu | `+6 zmęczenia` Ojca, morale `-1` |
| `PASSED` | Wilk traci zainteresowanie lub dostaje jedzenie | `-1 Jedzenie` przy karmieniu, morale `-1` |
| `CRITICAL` | Zły sen | Powrót do ostatniego zapisu, `-4 morale` dla śpiącego rodzica i `-2` dla pozostałych |

**Rana:** tylko po `last_resort` lub przy presji 5. Lekka rana to `+8 zmęczenia` i `-3 morale`. Cięższa rana daje `-1` do wszystkich fizycznych akcji Ojca do czasu opatrzenia i zużywa `1 Lek`. Nie dodajemy losowego zakażenia w pierwszej wersji — kara musi być przewidywalna.

**Morale:** spokojne obejście daje `+1` morale, ponieważ rodzina udowodniła, że potrafi czytać świat. Każde użycie siekiery w obronie daje `-3 morale`, nawet jeśli skończy się dobrze.

**Częstotliwość:** pierwszy wilk jest zdarzeniem skryptowym przy drugim wejściu w las lub pierwszym zmierzchu po 10 minutach wędrówki. Później ten sam typ spotkania może wystąpić nie częściej niż **raz na 48 godzin w grze** i **raz na 25 minut rzeczywistej drogi**. Po każdym spotkaniu obowiązuje **10 minut przerwy** i **6 godzin w grze** bez drapieżników. Maksymalnie jedno spotkanie na odcinek podróży.

## 6. Wątek lisa

Lis nie jest groźnym zwierzęciem i nie należy do systemu impasu. To **pięciostopniowa nić poboczna**, oparta na tym samym osobniku i tym samym seedzie.

| Krok | Gdzie i kiedy | Zachowanie lisa | Co dostaje rodzina |
|---|---|---|---|
| 1 | Pierwszy postój przy lesie | Lis obserwuje z 20 m, znika, gdy ktoś wstaje | Nic, tylko wzmianka w dzienniku |
| 2 | Następny postój, minimum 1 dzień później | Lis wraca na 12 m, obwąchuje ślady rodziny | Matka zauważa, że to ten sam osobnik |
| 3 | Trzeci postój | Lis podchodzi na 8 m do odłożonego jedzenia | Opcjonalne `-1 Jedzenie`; lis zjada i odchodzi |
| 4 | Czwarte spotkanie | Lis siedzi na 5 m i nie ucieka | Ostrzega przed zagrożeniem: jeden dodatkowy sygnał przed wilkiem lub dzikiem |
| 5 | Piąte spotkanie | Lis idzie równolegle do drogi przez kilkanaście sekund | `+2 morale` dla Dziecka, wpis „Znajomy lis” |

**Czego lis nie robi:** nie wchodzi do ekwipunku, nie ma paska głodu, nie trzeba go karmić, nie można go stracić w wyniku przegranej. Po piątym kroku może zniknąć na kilka dni i wrócić jako tło. Dzięki temu nie powstaje obowiązek opieki ani drugi „zwierzak” do zarządzania.

Jeśli rodzina użyje `deter` lub `last_resort` w obecności lisa, wątek kończy się trwale. To czytelna konsekwencja, nie kara.

## 7. Wnioski z innych gier

| Gra | Jak rozwiązano zwierzęta | Co przejąć | Czego unikać |
|---|---|---|---|
| The Long Dark | Wilki najpierw stalkują, reagują na światło i zapach, a dopiero potem atakują | Etap obserwacji i powolnego zbliżania, pochodnia jako realna obrona | Walki w zwarciu opartej na szybkim klikaniu, która bywa nieunikniona |
| Red Dead Redemption 2 | Ataki zwierząt są krótkimi, skryptowymi scenami, często bez wcześniejszego sygnału | Diegetyczne zachowanie zwierząt w świecie, reakcja na obecność człowieka | Nagłych grapple'ów odbierających kontrolę i losowych zasadzek |
| Green Hell | Zwierzęta dzielą się na pasywne, agresywne i dekoracyjne, część można hodować | Różnorodność zachowań i spokojne tło przyrodnicze | Hodowli, respawnu i walki jako głównej pętli |

Najważniejsza lekcja: **groźne zwierzę musi mieć etap ostrzegawczy i wyraźną drogę wyjścia**. Gracz powinien bać się konsekwencji, nie sterowania.

## 8. Najmniejszy pierwszy krok

Dodać do `js/encounters.js` profil `wolf_edge` z polami `animal`, `warningLead`, `detourWindow` i czystą funkcją `getAnimalModifiers(context)`. Nie podpinać jeszcze kamery ani przycisków. Uruchomić cztery scenariusze w konsoli: dzień, noc, pochodnia, rzucenie jedzenia. Dopiero po potwierdzeniu determinizmu dodać znacznik ostrzeżenia w `world.js`.

## 9. Testy

1. Ten sam seed i ta sama sekwencja akcji dają identyczny wynik spotkania.
2. Wejście w obejście w ciągu 10 sekund kończy zagrożenie bez uruchomienia impasu.
3. Brak reakcji przez 14 sekund uruchamia impas z wilkiem w stanie `alert`.
4. Pochodnia zmienia start z `close` na `near` i dodaje `+2` do rzutu.
5. Latarka użyta w `close` daje `-2`, a nie `+1`.
6. Rzucenie jedzenia w `near` kończy spotkanie, zużywa 1 Jedzenie i nie uruchamia `CRITICAL`.
7. `last_resort` przy wyniku `2–6` uszkadza siekierę o jeden stopień.
8. Po zakończeniu spotkania timer blokuje kolejne zagrożenie przez 10 minut rzeczywistych.

## 10. Otwarte decyzje

**Czy wilk może zginąć?** Zalecenie: nie. `last_resort` kończy się odgonieniem lub zranieniem zwierzęcia, bez trupa i łupu. Śmierć zwierzęcia łamie zasadę „bez polowania dla łupu”.

**Czy Dziecko może zostać ranne?** Zalecenie: nie bezpośrednio w pierwszej wersji. Dziecko traci morale i chowa się, ale nie ma własnego paska zdrowia. Dzięki temu nie powstaje eskortowa porażka.

**Czy rana wymaga natychmiastowego leczenia?** Zalecenie: nie. Rana daje karę do akcji Ojca, a `1 Lek` usuwa ją dobrowolnie. Brak losowego zakażenia w `v0.6.0`.

**Czy lis może zostać stałym towarzyszem?** Zalecenie: nie. Pięć kroków kończy się „znajomym lisem”, który pojawia się jako tło i daje drobne korzyści, ale nie zajmuje slotu ani nie wymaga karmienia.
