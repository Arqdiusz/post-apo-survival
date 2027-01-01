# SERIOUS_INJURY_SPEC.md

**Projekt:** Post-Apo Road Trip  
**Zakres:** pierwsza ciężka kontuzja, 2–3 dni w jednym domu, wyprawa jednej osoby  
**Wersja bazowa:** `v0.5.67`  
**Zasada:** poważny uraz nie jest walką ani karą. To spowolnienie świata i czas, w którym rodzina musi zostać razem.

## 1. Pierwsza ciężka kontuzja: upadek, nie wilk

**Rekomendacja:** pierwszym ciężkim urazem jest upadek przez spróchniały stopień lub zapadniętą deskę na strychu. Ojciec łamie żebro. Wilk pozostaje osobnym, późniejszym krokiem.

| Źródło | Co mówi | Wniosek dla gry |
|---|---|---|
| CDC — upadki z drabin | Urazy drabinowe są częste, wiele zdarza się w domu; w 2020 r. w USA odnotowano 22 710 urazów zawodowych związanych z drabinami [web:18] | Upadek z drabiny jest zwyczajny, czytelny i nie wymaga nowego antagonisty |
| NINA — ataki wilków | W Europie i Ameryce Północnej w latach 2002–2020 odnotowano 12 ataków i 14 ofiar, w tym 2 śmiertelne [web:21] | Wilk jest zbyt rzadki i zbyt „fabularny” na pierwszy ciężki uraz |
| NHS — złamane żebra | Żebra goją się zwykle 4–6 tygodni, a chodzenie jest zalecane, bo pomaga oddychać [web:3] | Ból może zatrzymać na 2–3 dni, ale nie trzeba czynić z rodziny pacjentów na miesiąc |
| Cleveland Clinic — obojczyk | Złamany obojczyk goi się 6–12 tygodni, a temblak nosi się kilka tygodni [web:6] | Realistyczne, ale zbyt długo blokuje Ojca i wymaga nowych zasad noszenia |

**Ostrzeżenie:** przed wejściem na strych Matka zauważa ciemną plamę wilgoci i mówi: „Nie stawaj na tej desce”. Deska ugina się pod stopą, słychać trzask, ale gracz może się cofnąć. **Wycofanie:** zejść i zabrać drabinę z szopy albo ominąć strych. Dopiero drugie wejście na uszkodzony stopień uruchamia upadek.

**Dlaczego nie wilk:** ANIMAL_ENCOUNTER_SPEC już opisuje wilka jako spotkanie z ostrzeżeniem i obejściem. Powtarzanie go jako źródła pierwszej ciężkiej rany miesza dwa systemy. Najpierw należy wdrożyć samo spotkanie `wolf_edge` bez ciężkich ran, a dopiero potem pozwolić zwierzęciu powodować lekkie obrażenia. Pierwsza ciężka kontuzja ma być wypadkiem, nie walką.

## 2. Uraz, który zatrzymuje na 2–3 dni

**Wybór:** złamane żebro po upadku na krawędź skrzyni lub stopnia.

| Uraz | Ile realnie ogranicza | Co potem | Problem |
|---|---|---|---|
| Złamane żebro | Największy ból pierwsze 2–3 dni; chodzenie jest wskazane, ale ograniczone [web:3][web:5] | Ból maleje przez 4–6 tygodni; można chodzić wolniej | Trzeba uczciwie powiedzieć, że gra skraca leczenie |
| Złamany obojczyk | Temblak 2–3 tygodnie, kość 6–8 tygodni [web:2] | Ramię nieużyteczne znacznie dłużej niż 3 dni | Za długo blokuje Ojca i wymaga nowych zasad noszenia |
| Ciężkie skręcenie kostki | But lub stabilizator do 10 dni, powrót do obciążania stopniowy [web:1] | 6–8 tygodni do pełnej sprawności | Zbyt blisko istniejącej „skręconej kostki” |
| Złamanie kości śródstopia | Kilka dni bez pełnego obciążenia, potem but ochronny | 6–8 tygodni | Wymaga nowego przedmiotu i komplikuje chodzenie |

**Uczciwe uproszczenie:** gra nie twierdzi, że żebro zrasta się w 3 dni. Przez pierwsze **48–72 godziny gry** rodzina zostaje w domu, bo Ojciec nie może dźwigać i źle śpi. Potem żebro nadal jest złamane, ale pozwala iść: **tempo 70%, udźwig osoby 0, brak ciężkich prac przez 7 dni gry**. Gracz widzi status „złamane żebro”, nie liczbę dni ani procentów.

## 3. Jak rodzina dociera do schronienia

Pierwszy ciężki uraz **nigdy nie zdarza się w otwartym terenie**. Wyzwalacz działa tylko w domu albo bezpośrednio przy nim: na strychu, przy drabinie, na spróchniałych schodach do piwnicy. Dzięki temu nie trzeba projektować noszy ani transportu przez pół mapy.

Jeżeli w późniejszej wersji wypadek zdarzy się w drodze:

- Ranny Ojciec idzie podtrzymywany przez Matkę, Dziecko niesie lekki plecak.
- Tempo spada do **35%**, nie ma losowania nowych zagrożeń ani spotkań.
- Trasa do najbliższego schronienia nie może być dłuższa niż **1 godzina gry**; inaczej zdarzenie nie jest uruchamiane.
- Gra nie generuje nowego domu. Schronieniem jest najbliższy już istniejący budynek.
- Ojciec z żebrem może iść. Nie trzeba go nieść, więc rodzina nie utknie.

Jeżeli ranna jest Matka, Ojciec prowadzi rodzinę i zwalnia do jej tempa. Dziecko idzie obok Matki i podaje jej wodę. To scena, nie system ekwipunku.

## 4. Przebieg 2–3 dni w domu

Każdy dzień ma cztery krótkie ogniwa. Gracz nie klika wyłącznie „śpij”.

| Pora | Co robi gracz | Czas rzeczywisty |
|---|---|---|
| Poranek | Rozpalić ogień, nalać wody, sprawdzić oddech rannego, wybrać jedną drobną pracę: zasłonić okno, naprawić drzwi, przeczytać Dziecku | 45–60 s |
| Wyprawa | Jedna osoba idzie po zapasy; druga zostaje z Dzieckiem i rannym | 90–150 s |
| Powrót | Rozładować plecak, ugotować coś ciepłego, usłyszeć, czy ranny spał | 30–45 s |
| Wieczór | Siedzenie przy rannym, jedna rozmowa, decyzja: oszczędzać Opał czy palić do rana | 60–90 s |
| Noc | Krótka scena przejścia, bez sterowania | 15–20 s |

**Cały dzień:** 4–6 minut rzeczywistych. **Dwa dni:** 8–12 minut. **Trzy dni:** 12–18 minut. To wystarczy, żeby postoje nie były karą, a jednocześnie nie rozwlekły gry do godziny.

Drobne prace są opcjonalne i dają wyłącznie morale albo ciepło. Nie dodają nowych zasobów ani nie tworzą stałej bazy.

## 5. Wyprawa jednej osoby

**Na początek: krótka scena z wyborem, nie swobodne chodzenie po mapie.** Scena trwa 90–150 sekund i odpowiada około 2 godzinom gry. Gracz widzi dwa–trzy kadry: skraj lasu, opuszczoną szopę, powrót. Wybiera jedną z dwóch dróg:

- **Bliżej, bezpieczniej:** 2 Jedzenia, 2 Wody, 1 Opał.
- **Dalej, więcej:** 4 Jedzenia, 3 Wody, 2 Opału albo 1 Lek, ale ryzyko lekkiego urazu i późnego powrotu.

To rozwiązanie wygrywa na początku, ponieważ nie wymaga rozdzielania rodziny w kodzie, nowej kamery ani drugiego zestawu kolizji. Zachowuje też zasadę „rodzina chodzi razem” i pozwala przetestować napięcie przed dodaniem swobodnej wyprawy.

**Udźwig:** jedna osoba niesie maksymalnie 4 Jedzenia, 3 Wody, 2 Opału albo 1 Lek. Nie zabiera rzeczy, których rodzina nie potrzebuje.

**Zagrożenia:** istniejące lekkie urazy z lasu, zmiana pogody, zgubienie drogi. Bez wilka i bez nowych stworzeń.

**W domu:** czas płynie, ogień gaśnie, Dziecko pyta, kiedy tamten wróci. Jeśli wyprawa trwa dłużej niż do zmierzchu, po powrocie rodzina traci 3 morale, a łup jest o połowę mniejszy. Gracz nie dostaje ekranu „porażki”.

**Gdy wyprawie grozi śmierć:** w pierwszej wersji **nikt nie ginie na wyprawie**. Najgorszy wynik to lekki uraz, pusty plecak i późny powrót. Śmierć zostaje przy istniejącym „Złym śnie”, ale nie jest wywoływana przez scenę wyprawy.

## 6. Ojciec i Matka na wyprawie

| | Wyprawa Ojca | Wyprawa Matki |
|---|---|---|
| Odczucie | Ciężka, powolna, więcej drewna i Części | Krótsza, uważna, więcej jedzenia i Leków |
| Przewaga | Może podnieść belkę, otworzyć zapadnięte drzwi, przynieść Opał | Czyta pogodę, wcześniej zawraca, znajduje wodę i Lek |
| Dom | Matka milczy przy ogniu, Dziecko nasłuchuje kroków | Ojciec nie umie zająć Dziecka, krząta się bez celu |
| Ranny | Matka jest ranna: Ojciec idzie, Dziecko zostaje z nią i podaje wodę | Ojciec jest ranny: Matka idzie, Dziecko siedzi przy nim i czyta |

Gdy ranny jest Ojciec, Matka przejmuje decyzje i wyprawę. Gdy ranna jest Matka, Ojciec idzie, ale w domu jest niespokojny i mniej rozmowny. Gdy ranne jest Dziecko, **żadne z rodziców nie wychodzi daleko**; jedna krótka scena pokazuje zbieranie chrustu za domem. Dziecko nie jest ranne w pierwszej wersji tego zdarzenia — ma zdrowie i morale, ale ciężki uraz Dziecka zostaje na później.

## 7. Bilans zapasów na 3 dni

Najgorszy uczciwy przypadek, bez gotowania i bez oszczędzania:

| Zasób | Obliczenie | Razem |
|---|---|---:|
| Jedzenie | 3 dni × 4 | 12 |
| Woda | 3 dni × 3 | 9 |
| Opał | 3 noce × 4 | 12 |
| Leki | jedna rana, opcjonalnie | 1 |

**Zabezpieczenie:** dom, w którym dochodzi do pierwszego ciężkiego urazu, ma zamkniętą piwnicę gospodarza. Znajduje się w niej dokładnie **12 Jedzenia, 9 Wody, 12 Opału i 1 Lek**. To nie nowy zasób ani stała baza — to jednorazowy zapas fabularny, zgodny z zasadą, że nietknięta bywa zamknięta piwnica.

Dzięki temu rodzina przeżyje trzy dni nawet bez wyprawy. Wyprawa nadal ma sens, bo daje Lek, lepsze jedzenie i morale.

**Jeśli gracz ruszy wcześniej:** po 24 godzinach może wyjść, ale dostaje ostrzeżenie „Ojciec nie uniesie plecaka”. Tempo spada do 40%, uraz wydłuża się o 24 godziny, morale spada o 5. Rodzina pozostawia 3 Opału. Nie ma blokady ani śmierci z powodu pośpiechu.

## 8. Częstotliwość

- Pierwszy ciężki uraz: **raz na świat**, po pierwszej nocy w domu i po co najmniej jednej pełnej dobie, najlepiej w drugim lub trzecim dniu podróży.
- Nigdy w pierwszej godzinie gry, w nocy, podczas burzy, na pierwszym noclegu ani w trakcie spotkania z wilkiem.
- Nigdy, gdy rodzina ma mniej niż 6 Jedzenia i 4 Wody — chyba że uruchamia się zapas z piwnicy.
- Maksymalnie **jeden ciężki uraz naraz**.
- Następny ciężki uraz nie wcześniej niż po **6 dniach gry** i po 60–90 minutach rzeczywistych.
- Nie uruchamiać, gdy Dziecko jest samo, gdy trwa „Zły sen” albo gdy gracz właśnie wczytał zapis.

## 9. Wnioski z innych gier

| Gra | Co przejąć | Czego unikać | Źródło |
|---|---|---|---|
| The Long Dark | Leczenie zależy od przyczyny, a odpoczynek jest realną częścią terapii | Losowych skręceń przy każdym kroku i walki w zwarciu | [web:37] |
| This War of Mine | Łóżko, bandaż i spokój są ważniejsze niż bohaterstwo; ranny potrzebuje pomocy | Niewidocznego pogarszania stanu bez czytelnego sygnału | [web:31] |
| Don't Starve | Sen i jedzenie są zrozumiałą, spokojną formą regeneracji | Paska zdrowia i natychmiastowych mikstur leczących wszystko | [web:46] |
| Project Zomboid | Uraz ma funkcjonalne skutki: bandaż, szyna, ograniczenie ruchu | Ukrytego licznika infekcji i śmierci bez szansy na reakcję | [web:36] |
| Frostpunk | Ciepło i opieka nad chorym są częścią przetrwania | Triagingu i amputacji jako kary za błąd gracza | [web:47] |

## 10. Co świadomie odrzucamy

- **Wilka jako pierwszą ciężką kontuzję.** Najpierw musi zadziałać samo spotkanie i obejście.
- **Nowe zasoby: bandaże, szyny, antybiotyki.** Zostają tylko Jedzenie, Woda, Opał, Leki, Paliwo i Części.
- **Paski zdrowia i liczby skutków.** Gracz widzi „złamane żebro”, nie „−25 zdrowia”.
- **Trwałą śmierć rannego lub osoby na wyprawie.** Pierwsza wersja kończy się urazem i powrotem, nie ekranem porażki.
- **Budowania bazy i ulepszania łóżka.** Dom jest schronieniem na 2–3 dni, nie projektem na całą grę.

## Kwestie rodziny

**Ojciec:** „Nie schodzę. Tylko złapałem powietrze.”  
**Matka:** „Nie ruszaj się. Oddychaj powoli.”  
**Dziecko:** „To dlatego, że deska była mokra?”  
**Ojciec:** „Tak. Tylko dlatego.”  
**Matka:** „Zostaniemy tu, dopóki nie wstanie o własnych siłach.”  
**Dziecko:** „A jeśli zabraknie jedzenia?”  
**Matka:** „To pójdę ja. Ty zostaniesz z nim.”  
**Ojciec:** „Nie idź daleko. Wróć przed zmrokiem.”  
**Dziecko:** „Policzę, ile razy odetchnąłeś.”  
**Matka:** „Nie licz. Po prostu posiedź.”  
**Ojciec:** „Jest cicho. Dobrze, że jest cicho.”  
**Dziecko:** „Kiedy wstanie?”  
**Matka:** „Nie wiem. Ale wstanie.”

## Wdrożenie

1. **Najmniejszy krok:** dodać do `js/injuries.js` wpis `brokenRib` z polami `restHours: 48`, `walkHours: 120`, `speed: 0.7`, `carry: 0`, `label` i czystą funkcję `canTravel(member)`. Bez UI i bez wyzwalacza.
2. Dodać wyzwalacz w domu, status „złamane żebro” i blokadę wyjścia na 48 godzin. Dodać piwnicę z zapasem.
3. Dodać scenę wyprawy z dwoma wyborami, łupem i powrotem. Bez swobodnego chodzenia.
4. Dodać dialogi, morale i zapis stanu urazu. Dopiero potem podłączyć wilka jako osobny system.

## Dane JavaScript

```js
export const SERIOUS_INJURY = Object.freeze({
  brokenRib: Object.freeze({
    id: 'brokenRib',
    restHours: 48,
    walkHours: 120,
    speed: 0.7,
    carry: 0,
    medsHours: 24,
    labels: ['złamane żebro', 'złamane żebro', 'złamane żebro']
  })
});

export const INJURY_HOUSE_CACHE = Object.freeze({
  food: 12,
  water: 9,
  wood: 12,
  meds: 1
});

export const EXPEDITION = Object.freeze({
  short: { hours: 2, food: 2, water: 2, wood: 1, risk: 0 },
  long: { hours: 3, food: 4, water: 3, wood: 2, risk: 1 }
});
```

## Testy automatyczne

1. `brokenRib` blokuje wyjście z domu przez pierwsze 48 godzin.
2. Po 48 godzinach tempo wynosi 0,7, a udźwig osoby 0.
3. Piwnica daje dokładnie 12 Jedzenia, 9 Wody, 12 Opału i 1 Lek.
4. Trzy dni bez wyprawy nie kończą się głodem ani śmiercią.
5. Wcześniejsze wyjście wydłuża uraz o 24 godziny i nie blokuje gry.
6. Wyprawa „długa” zawsze kończy się łupem albo lekkim urazem, nigdy śmiercią.
7. Drugi ciężki uraz nie pojawia się przed upływem 6 dni.
8. Zapytanie i wczytanie przywraca fazę urazu oraz zawartość piwnicy.

## Decyzje dla autora

1. **Czy pierwszym ciężkim urazem ma być upadek, a nie wilk?** Rekomendacja: upadek. Wilk zostaje osobnym krokiem po wdrożeniu spotkania.
2. **Czy wyprawa ma być krótką sceną, czy swobodnym chodzeniem po mapie?** Rekomendacja: scena na początek. Mały koszt, brak rozdzielania rodziny w kodzie.
3. **Czy osoba na wyprawie może zginąć?** Rekomendacja: nie w pierwszej wersji. Najgorszy wynik to uraz, pusty plecak i późny powrót.
4. **Czy Dziecko może doznać ciężkiego urazu w tym zdarzeniu?** Rekomendacja: nie. Dziecko ma zdrowie i morale, ale pierwszy ciężki uraz dotyczy rodzica; uraz Dziecka zostaje na późniejszy etap.
