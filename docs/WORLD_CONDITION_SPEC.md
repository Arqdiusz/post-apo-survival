# WORLD_CONDITION_SPEC.md — Odmiana świata

## 1. Zasada działania

`worldCondition` jest osobnym, zapisywanym stanem świata. Nie zmienia seeda ani geometrii chunków. Zmienia paletę, poziom wody, kolizje, tempo zużycia potrzeb i dostępność wybranych interakcji.

```js
const worldCondition = {
  type: 'normal',        // normal | snow | flooded | scorched
  phase: 'stable',       // stable | receding
  startedAt: 0,
  endsAt: 0,
  severity: 0.7,         // 0.5–1.0
  waterLevelOffset: 0,   // flooded: 0–3
  seed: 0
};
```

Zmiana jest sprawdzana tylko po odpoczynku trwającym co najmniej 4 godziny, rozpoczętym podczas `FRONT_ACTIVE` lub `FRONT_DECAY`. Gracz musi być w schronieniu. Poza domem, w trakcie marszu i podczas zwykłego okna pogodowego stan się nie zmienia.

| Odmiana | Wyzwalacz | Szansa na kwalifikujący odpoczynek | Czas trwania | Ustępowanie |
|---|---|---:|---:|---|
| `snow` | front `snow` o intensywności ≥ 0,6 albo `windstorm` przy temperaturze ≤ 2°C | 12% | 48–72 h | odwilż po `clear` lub `heat`; 6–8 h |
| `flooded` | `rain` lub `storm` o intensywności ≥ 0,7 i `floodLevel ≥ 2` | 15% | 36–60 h | faza `receding` przez 8–12 h, woda opada o 1 poziom co 3 h |
| `scorched` | `storm` o intensywności ≥ 0,8 po oknie `heat` i co najmniej 12 h suchej ziemi | 8% | 48–72 h | popiół zwiewa `windstorm`, a deszcz skraca stan o 50%; 6–12 h |

Dodatkowe ograniczenia:

- Maksymalnie jedna odmiana na 72 godziny gry. Po zakończeniu stanu przez co najmniej 24 h obowiązuje `normal`.
- Pierwsza odmiana może wystąpić dopiero po 24 h rozgrywki, nie podczas nauki sterowania.
- Przy nakładających się warunkach pierwszeństwo ma `flooded`, potem `snow`, na końcu `scorched`.
- Jeśli losowanie nie wypadnie, licznik „pechowych” odpoczynków rośnie. Po pięciu kwalifikujących odpoczynkach bez zmiany następna szansa wynosi 30%. To zabezpieczenie przed sytuacją, w której gracz nigdy nie zobaczy systemu.
- `severity` wpływa tylko na siłę efektów wizualnych i głębokość wody, nigdy na szansę wystąpienia.

## 2. Wpływ na rozgrywkę

Wartości są mnożnikami obecnych kosztów. Nie wymagają zmiany bazowego balansu potrzeb.

| Efekt | `snow` | `flooded` | `scorched` |
|---|---:|---:|---:|
| Tempo marszu | 80% na śniegu, 65% w zaspie | 85% przy kostce, 55% przy kolanie | 95% |
| Zużycie ciepła na zewnątrz | 150% | 115% przez przemoczenie | 70% |
| Zużycie ciepła w nieogrzewanym wnętrzu | 125% | 100% | 80% |
| Zużycie pragnienia | 90% | 100% | 150% |
| Dostęp do wody | topienie śniegu: 1 Opał → 1 Woda, 10 min | woda w każdym miejscu o głębokości ≥ 1 | rzeka płytsza o 1 poziom, stawy wyschnięte, ale nigdy zero |
| Opał | odpoczynek zużywa +50% Opału | zewnętrzne sterty wymagają 2× czasu przeszukania | +50% Opału z osmalonych pni i desek |
| Jedzenie | −15% szans na zapas w lesie | −10% z powodu obejść | −25% z powodu braku roślin i zwierząt |
| Nowa korzyść | świeże tropy prowadzą do jednej dodatkowej skrytki na 2 chunki; płytkie rozlewiska zamarzają i skracają drogę | darmowa woda i dodatkowy łup w zalanych piwnicach | popiół odsłania klapy piwnic i fundamenty; łatwy Opał |

Zasada „trudniej, ale da się przeżyć”:

- Żadna odmiana nie odbiera całkowicie dostępu do wody. Śnieg daje topnienie, powódź wodę, a spalona ziemia pozostawia płytką rzekę.
- W promieniu dwóch ekranów od schronienia zawsze znajdują się co najmniej 2 jednostki Opału i jedna skrytka z Jedzeniem.
- Odmiana nie usuwa istniejącego łupu. Dodaje najwyżej jedną skrytkę tematyczną.
- `flooded` nigdy nie zalewa domu startowego na ranczu. Podwórko może mieć głębokość 1, ale parter pozostaje suchy.

## 3. Podtopienia

### Głębokości

| Poziom | Woda | Tempo | Zasada |
|---:|---|---:|---|
| 0 | sucho | 100% | Normalny marsz |
| 1 | 1–15 cm | 85% | Przechodnie, zostawia ślady i chlupnięcie |
| 2 | 16–35 cm | 55% | Przechodnie; Dziecko idzie za rękę, +10% zmęczenia |
| 3 | 36–55 cm | 0% | Blokuje całą rodzinę; delikatne cofnięcie i komunikat |
| 4 | powyżej 55 cm | 0% | Głęboka woda, tylko tło i kolizja |

Poziom 3 nie rani i nie zabija. Rodzina po prostu nie wchodzi. To ważne na telefonie, gdzie precyzyjne omijanie kałuży byłoby frustrujące.

### Obejścia i brak utknięcia

- Generator flood maski sprawdza każde POI i każdy chunk pod kątem połączenia z suchym lądem.
- Jeśli POI jest otoczone wodą poziomu 3, algorytm obniża głębokość wzdłuż najkrótszej trasy do poziomu 2. Nie tworzy prostego korytarza wzdłuż szosy, więc nie wraca „efekt Mojżesza”.
- Szosa może zniknąć pod wodą poziomu 2 i pojawić się na drugim brzegu. Głębszy odcinek wymaga obejścia górą, przez nasyp, kładkę lub płyciznę.
- Przy wejściu w poziom 3 gra pokazuje jedną krótką linijkę: „Za głęboko. Trzeba obejść.” i cofa rodzinę o 8–12 px.
- Każde POI ma maksymalnie 12 chunków drogi do najbliższego suchego punktu. Testy sprawdzają, że nie istnieje POI bez takiego połączenia.

### Domy i piwnice

- Dom z wodą na parterze można przeszukać, ale nie można w nim odpoczywać. Komunikat: „Woda w środku. Przenocujemy gdzie indziej.”
- Przy głębokości 2 na parterze przeszukiwane są tylko pokoje przy wejściu i meble stojące wysoko. Dalsze pomieszczenia są chwilowo niedostępne.
- Piwnica przy głębokości ≥ 2 jest zamknięta. Nie tracimy jej zawartości.
- Po opadnięciu wody piwnica odsłania jednorazową skrytkę `floodDeposit`: osad, przyniesione przedmioty, jedna dodatkowa pula Jedzenia albo Części.
- Zalany dom nigdy nie staje się pułapką. Gracz może zawrócić bez kary, a wejście ma zawsze suche obejście.

### Gdy woda opada

Stan przechodzi w `receding`. Poziom wody spada o 1 co 3 godziny. Przez 6 godzin po ustąpieniu:

- tempo marszu na błocie wynosi 85%,
- widoczne są linie osadu na ścianach i ślady po wodzie,
- piwnice są dostępne, a `floodDeposit` można zebrać tylko raz,
- źródła wody wracają do normalnych poziomów,
- niskie odcinki dróg mogą być jeszcze płytkie, ale przechodnie.

## 4. Wygląd i tanie przemalowanie terenu

Palety są stonowane i nie zmieniają kontrastu postaci. Rodzina zawsze zachowuje ciemny kontur i czytelny kolor ubrań.

| Stan | Ziemia | Cień | Roślinność | Dach | Akcent |
|---|---|---|---|---|---|
| `snow` | `#D7DDE0` | `#AAB6BE` | `#6F7F79` | `#8C979E` | `#F2F5F6` |
| `flooded` | `#5D6B60` | `#46544C` | `#556B5E` | `#6F665A` | `#93A79F` |
| `scorched` | `#4A443E` | `#332F2B` | `#2F2B28` | `#5A5149` | `#B07A52` |

Sposób renderowania:

- Po wejściu w stan wywołaj `ChunkManager.invalidateAll()` i przebuduj tylko widoczne chunki do buforów poza klatką ruchu.
- Zamiast podmieniać piksele co klatkę, zastosuj jeden tint przez `globalCompositeOperation = 'source-atop'` oraz prostą tabelę kolorów terenu. To jednorazowy koszt przy zmianie stanu.
- Śnieg: 1–2 px czapy na dachach, jasne plamy na koronach drzew, ciemniejsze zagłębienia i tropy.
- Powódź: półprzezroczysta tafla rysowana jako prosty polygon głębokości, 2 px linii brzegowej i pojedyncze 1 px błyski. Zero fizyki wody.
- Spalona ziemia: przygaszone podłoże, czarne pnie bez liści, jasny popiół na dachach i parapetach.
- Latający popiół: pula 24–40 cząsteczek 1 px, od góry ekranu, bez kolizji. Rysowane tylko w kadrze.
- Ślady stóp: bufor ostatnich 24 odcisków, zanik po 8–10 s. Nie modyfikują terenu i nie są zapisywane.
- Na Androidzie liczy się brak alokacji w pętli. Wszystkie bufory, kolory i cząsteczki są tworzone raz przy zmianie stanu.

## 5. Ostrzeżenie i pierwszy widok

Ostrzeżenie ma trzy warstwy i nigdy nie zdradza dokładnego typu.

1. Na 2–4 godziny przed końcem frontu Matka mówi: „Nie wychodźcie przed świtem. Coś się zmieniło.”  
2. W schronieniu pojawia się fizyczna wskazówka: szron na szybie, woda pod drzwiami albo pył na parapecie.  
3. Po przebudzeniu nie ma planszy „Nowy biom”. Jest tylko krótka linijka: „Świat wygląda inaczej.”

Pierwszy widok po wyjściu:

- ekran przyciemnia się na 1,2 s, potem następuje płynne rozjaśnienie,
- kamera zatrzymuje się na 1,5 s przy znajomym punkcie: bramie, zakręcie szosy albo martwym drzewie,
- gracz widzi ten sam dom, drogę i las, ale w nowej palecie,
- dopiero po tym włącza się sterowanie i pojawia się pierwszy ślad: odcisk buta, linia wody albo warstwa popiołu.

To zestawienie „znajome miejsce + obca barwa” ma być głównym nośnikiem emocji, nie napis ani cutscenka.

## 6. Kolejność wdrożenia

Najpierw `flooded`. Powód jest techniczny i projektowy:

- w kodzie istnieje już woda, kolizje i `waterLevelOffset`,
- roadmapa §4.1 wskazuje zalewanie szosy i domów jako następny naturalny krok,
- powódź uruchamia cały łańcuch: stan zapisu, przebudowę chunków, głębokości, obejścia i zasady wnętrz,
- śnieg i spalona ziemia są potem głównie wariantami palety i modyfikatorów.

Kolejność: `flooded` → `snow` → `scorched`. `snow` drugi, bo nie wymaga nowej geometrii. `scorched` ostatni, bo potrzebuje cząsteczek, nowej logiki Opału i uzasadnienia pożaru bez wprowadzania aktywnego ognia.

## 7. Wnioski z gier survivalowych

| Gra | Rozwiązanie | Co przejąć | Czego unikać |
|---|---|---|---|
| Don't Starve | Monsun wywołuje powodzie, które później wysychają, a część struktur jest chwilowo bezużyteczna [web:5] | Powódź jako czasowy stan, wyłączanie wybranych interakcji zamiast niszczenia | Sztywnego kalendarza pór roku i długiego czekania na koniec sezonu |
| Frostpunk | Temperatura stale się zmienia, a przetrwanie wymaga izolacji i planowania ciepła [web:7] | Przygotowanie przed zmianą i czytelny wpływ na ciepło | Niekończącego się pogarszania, które zamienia grę w wyścig z systemem |
| The Long Dark | Nagła zamieć potrafi zdecydować o życiu i śmierci [web:3] | Wyrazistości pierwszej chwili po wyjściu i pamiętnej zmiany | Natychmiastowej śmierci bez ostrzeżenia i bez możliwości reakcji |
| Day R Survival | Zamieć daje prosty, czytelny modyfikator −20% tempa marszu [web:13] | Jednego mocnego efektu liczbowego zamiast wielu ukrytych kar | Kar nakładających się bez komunikatu |

Wniosek dla naszej gry: odmiana ma być rzadka, rozpoznawalna i przejściowa. Kara musi być widoczna w zachowaniu rodziny, ale nie może odbierać możliwości powrotu.

## 8. Najmniejszy pierwszy krok

`W2.6a — stan i zalana paleta`:

1. Dodaj `worldCondition` do stanu gry i zapisu.
2. Dodaj przełącznik w Panelu Testowym: `normal` / `flooded`.
3. Przy `flooded` ustaw `waterLevelOffset = 1` i przebuduj widoczne chunki z nową paletą.
4. Nie dodawaj jeszcze piwnic, łupu, obejść ani blokad wnętrz.
5. Sprawdź, że po `F5` stan i paleta wracają, a geometria domu, drogi i rzeki się nie zmienia.

To najmniejszy fragment, który daje widoczny efekt i jednocześnie nie rusza balansu.

## 9. Testy

1. Ten sam seed, front i czas odpoczynku dają tę samą odmianę. W kodzie nie ma `Math.random()`.
2. Odmiana nie uruchamia się poza schronieniem ani przy odpoczynku krótszym niż 4 h.
3. Po `F5` wracają `type`, `phase`, `endsAt` i `waterLevelOffset`.
4. Głębokości 1 i 2 są przechodnie, 3 blokuje, a cofnięcie nie zabiera zdrowia.
5. Każde POI ma trasę do suchego lądu; żaden dom startowy nie ma zalanego parteru.
6. Zalany dom pozwala przeszukać parter, ale odmawia odpoczynku. Po opadnięciu wody piwnica daje `floodDeposit` tylko raz.
7. Wejście w `flooded` nie przekracza 120 ms przebudowy widocznych chunków na średnim Androidzie; w trakcie ruchu nie ma alokacji w pętli.
8. Zrzuty 960×540 i 390×844 pokazują czytelny kontrast rodziny, drogi i wody.

## 10. Otwarte decyzje

1. Czy w zasypanym, nieogrzewanym domu można spać?  
   Zalecenie: tak, ale odpoczynek zużywa o 50% więcej Opału i nie odnawia morale do pełna.

2. Czy powódź może bezpowrotnie zniszczyć zapasy?  
   Zalecenie: nie. Woda tylko opóźnia dostęp i dodaje jednorazową skrytkę po opadnięciu.

3. Czy Dziecko może zostać przeniesione przez wodę poziomu 3?  
   Zalecenie: nie. Poziom 3 blokuje całą rodzinę, żeby uniknąć skomplikowanego przenoszenia i utknięcia na telefonie.

4. Czy spalona ziemia ma aktywne pożary?  
   Zalecenie: nie. Tylko zimny popiół po suchych burzach i dawnych pożarach. Aktywne ognie wymagałyby nowego systemu zagrożeń i odwracałyby uwagę od pogody.
