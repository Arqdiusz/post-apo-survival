# TUTORIAL_SPEC — podpowiedzi dla nowych graczy

**Status:** propozycja wdrożenia. Nie zmienia sterowania, panelu ani mechanik. Uzupełnia zasadę „bez samouczka” o ciche podpowiedzi na dole ekranu, które czekają na zamknięcie krzyżykiem.

## 1. Czego uczą inne gry w pierwszych minutach

| Gra | Pierwsze minuty | Czego uczy | Na co narzekają gracze |
|---|---|---|---|
| This War of Mine | Schron, pierwsza noc, wyprawa po zapasy | Niedoboru, wyboru, że potrzeby trzeba dzielić między ludzi | Za dużo potrzeb naraz, kruche postaci, niejasne priorytety [web:3] |
| Don't Starve | Gracz od razu trafia na mapę; dzień, głód, noc | Szukania krzemienia, ognia i jedzenia; śmierć uczy kolejności | Zima i systemy poznawane dopiero po porażce; część zasad jest ukryta [web:4][web:5] |
| The Long Dark | Wintermute uczy podstaw, Survival zostawia gracza samego | Zimna, ognia, schronienia i ograniczonego czasu | „Nie wiem, co mogę zrobić”; gracze polecają fabułę jako tutorial [web:8][web:10] |
| Project Zomboid | Około 10 minut tutorialu, potem piaskownica i śmierć | Sterowania, potem telewizor, radio i kolejne próby | Tutorial uczy tylko klawiszy; „gra nic nie robi, żeby nauczyć” [web:18][web:24][web:26] |
| 60 Parsecs | 60 sekund na zbieranie zapasów i wybór załogi, potem zarządzanie | Priorytetów, bo nie da się zabrać wszystkiego | Trial and error bywa frustrujący, zanim gracz zrozumie system [web:61][web:65] |

Wniosek: najlepsze początki dają jedną czynność, bezpieczną próbę i natychmiastową reakcję świata. Największy problem to nie brak tekstu, tylko kilka potrzeb naraz i kara za coś, czego gracz nie zdążył zrozumieć [web:3][web:21][web:26].

## 2. Kolejność lekcji dla naszego początku

| Moment | Lekcja | Kiedy pokazać | Czego nie pokazywać |
|---|---|---|---|
| Start | Ruch i dom | Po 5 s bez ruchu; potem przy drzwiach | Klawiszy i joysticka — to już jest w UI |
| Ciemny dom | Światło | Po wejściu, gdy wokół jest ciemno | Procentów baterii |
| Pierwszy mebel | Przeszukanie | Przy pierwszej szafce lub komodzie | Listy możliwych znalezisk |
| Agregat | Naprawa i paliwo | Po podejściu do agregatu | Trzech poziomów usterki |
| Prąd | Panel rodziny | Po uruchomieniu agregatu | Opisu pięciu działów naraz |
| Wieczór | Sen i zapis | W porze noclegu | Zasad „Złego snu” |
| Poranek | Posiłek | Przy pierwszym śniadaniu | Wszystkich premii dań |
| Pierwsze przeciążenie | Udźwig | Gdy plecak przekroczy 70% | Kilogramów i procentów |
| Pierwszy front | Pogoda | Przy pierwszym sygnale Matki | Pełnej prognozy i liczb |

Od razu pokazujemy tylko dom, ciemność i pierwszy mebel. Agregat, panel, posiłek i sen pojawiają się dokładnie wtedy, gdy są potrzebne. Udźwig czeka na pierwsze przeciążenie, a pogoda na pierwszy prawdziwy sygnał. Pomijamy naukę polowania, wejście Dziecka do auta, zwiedzanie panelu i tłumaczenie sterowania [web:21].

## 3. Panel rodziny: pięć działów, trzy działania

Zasada: gracz ma coś zrobić, a nie przeczytać opis. Panel uczymy w trzech krokach, maksymalnie osiem słów w kroku.

1. „Zajrzyjcie do rodziny.” — gracz otwiera panel z prawej strony.
2. „W Postoju wybierzcie sen.” — gracz sam uruchamia nocleg i zapis.
3. „W Posiłkach zjedzcie śniadanie.” — gracz sam wybiera poranny posiłek.

Pozostałe działy poznaje przy okazji. „Zasoby” pokazują się przy pierwszym przeciążeniu: „Plecak ciąży. Zostaw coś w Zasobach.” „Sprzęt” pojawia się, gdy latarka słabnie: „Latarka słabnie. Zajrzyj do Sprzętu.” „Kronika” nie wymaga osobnego kroku — po pierwszej nocy sama dostaje wpis „Pierwsza noc”. Gracz widzi pięć działów, ale wykonuje trzy proste czynności.

## 4. Jak zwrócić uwagę na dole telefonu

Rekomendacja: spokojny wjazd, jedno pulsowanie i statyczna strzałka. Bez migania.

- Karta wjeżdża 180 ms, potem raz delikatnie rośnie do 1,02× przez 600 ms i zostaje w miejscu.
- Nie ma pętli ani błysków. WCAG dopuszcza najwyżej trzy błyski na sekundę, ale dla nas bezpieczniej jest ich zero [web:33].
- Ruch trwa krócej niż 5 s i ma krzyżyk, więc spełnia zasadę „pauza, stop, ukryj” [web:31].
- Przy `prefers-reduced-motion` wjazd i pulsowanie znikają; zostaje natychmiastowa karta i statyczna strzałka [web:32].
- Dźwięk: jeden cichy szelest, najwyżej 80 ms, tylko gdy dźwięk jest włączony. Nie powtarza się i nie jest jedynym sygnałem.
- Wskazanie celu: jedna krótka obwódka wokół właściwego przycisku i strzałka. Nie sam kolor — dodatkowo kształt, ikona i słowo.
- Krzyżyk ma 48×48 px i etykietę „Zamknij podpowiedź”. Karta na 919×423 stoi nad joystickiem i przyciskiem akcji, maks. 420 px szerokości.
- Jeśli kiedyś pojawi się komunikat znikający sam, musi wisieć co najmniej 6 s; 5 s plus 1 s na każde 120 słów to dolna granica czytelności [web:51]. Nasza podpowiedź czeka na krzyżyk, więc tego problemu nie ma.

## 5. Pauza, kolejka i zamknięcie bez czytania

Gra staje tylko wtedy, gdy otwarta jest podpowiedź. Nie płynie czas, pogoda ani potrzeby. Gracz może spokojnie przeczytać jedno zdanie i zamknąć kartę.

Na dole może być tylko jedna podpowiedź tutorialowa. Dymki świata chowają się na ten czas. Jeśli dwa wyzwalacze zadziałają naraz, pierwszeństwo ma ten wcześniejszy w kolejności lekcji; drugi czeka, maksymalnie trzy w kolejce.

Gdy gracz zamknie podpowiedź bez czytania, znika do „Pomocy”. Wraca automatycznie tylko raz, po 90 s i tylko wtedy, gdy gracz nie wykonał jeszcze danej czynności. Po drugim zamknięciu zostaje wyłącznie w „Pomocy”. Gdy gracz zrobi coś przed podpowiedzią, lekcja jest zaliczona i karta się nie pokazuje.

## 6. Powrót do nauki i tryb dla znających grę

Zamknięte podpowiedzi trafiają do „Pomocy” → „Podpowiedzi”. Każda ma ten sam tekst, krótki warunek i przycisk „Pokaż ponownie”. „Kronika” dostaje tylko jedną linijkę wpisu, bez drugiego tutorialu.

Wybór „Znam już drogę” wyłącza podpowiedzi startowe i całą naukę panelu. Nie ukrywa podstawowego UI ani zasad świata. W ustawieniach można włączyć „Podpowiedzi dla nowych” z powrotem.

Test na pięciu osobach: trzy osoby na komputerze, dwie na telefonie w poziomie. Nikt nie podpowiada. Mierzymy czas wejścia do domu, zapalenia światła, uruchomienia agregatu, otwarcia panelu i rozpoczęcia snu. Po sesji pytamy: „Co zapisuje grę?”, „Co daje prąd?”, „Gdzie sprawdzisz plecak?”. Sukces: 4/5 osób kończy każdy etap w 3 minuty, nikt nie utknął na minutę, 4/5 umie wyjaśnić światło, zapis i panel.

## Gotowa lista podpowiedzi

| Nr | Tekst | Warunek pokazania |
|---:|---|---|
| 1 | „Prowadź rodzinę. Dom jest przed wami.” | Start, po 5 s bez ruchu |
| 2 | „Wejdźcie do środka. Tam jest dach.” | Blisko drzwi domu |
| 3 | „Jest ciemno. Zapal latarkę.” | Wnętrze domu, brak światła |
| 4 | „Zajrzyj do szafki.” | Pierwszy mebel w zasięgu |
| 5 | „Agregat nie działa. Ojciec sprawdzi usterkę.” | Blisko agregatu |
| 6 | „Wlej paliwo. Prąd da światło.” | Agregat naprawiony, brak paliwa |
| 7 | „Zajrzyjcie do rodziny.” | Prąd włączony po raz pierwszy |
| 8 | „W Postoju wybierzcie sen.” | Panel otwarty wieczorem |
| 9 | „W Posiłkach zjedzcie śniadanie.” | Pierwszy poranek po nocy |
| 10 | „Plecak ciąży. Zostaw coś w Zasobach.” | Obciążenie powyżej 70% |
| 11 | „Latarka słabnie. Zajrzyj do Sprzętu.” | Pierwsze osłabienie latarki |
| 12 | „Matka czuje zmianę. Sprawdźcie pogodę.” | Pierwszy sygnał frontu |

## Najmniejszy pierwszy krok

Dodać `js/tutorial.js` z jedną kolejką, jednym stanem `activeHint` i renderowaniem karty DOM nad canvasem. Podłączyć tylko trzy pierwsze wyzwalacze: bezruch, drzwi i ciemność. Pauza świata działa tylko przy otwartej karcie. Zamknięcie przenosi tekst do „Pomocy”. Bez nowych zasobów i bez zmian w renderze świata.

## 5 testów

1. Gracz stojący 5 s bez ruchu widzi dokładnie jedną podpowiedź ruchu.
2. Wejście do ciemnego domu pokazuje światło, a czas i potrzeby stoją.
3. Zamknięcie krzyżykiem przenosi tekst do „Pomocy”; wraca najwyżej raz.
4. Wykonanie czynności przed podpowiedzią anuluje ją i oznacza lekcję jako zaliczoną.
5. Na 919×423 karta nie zasłania joysticka ani akcji, krzyżyk ma 48 px, a tryb reduced motion wyłącza wjazd i pulsowanie.

## 3 decyzje dla autora

1. **Czy świat ma stać przy otwartej podpowiedzi?** Rekomendacja: tak. Karta czeka na krzyżyk, więc gracz nie może zginąć z głodu, gdy czyta.
2. **Czy podpowiedź ma wracać po zamknięciu?** Rekomendacja: raz, po 90 s, tylko gdy czynność nie została wykonana. Potem wyłącznie „Pomoc”.
3. **Jak nazwać pominięcie nauki?** Rekomendacja: użyć istniejącego „Znam już drogę”, zamiast dodawać drugi przełącznik.
