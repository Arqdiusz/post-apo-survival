# QUESTS_SPEC.md — Małe misje rodziny

**Projekt:** Post-Apo Road Trip  
**Typ dokumentu:** raport koncepcyjny, nie zmiana kodu  
**Stan gry:** `v0.5.91`  
**Zakres:** małe misje z potrzeb rodziny, domu, pogody i zwierząt. Bez nowych zasobów, frakcji i żywych obcych ludzi.

## 1. Wniosek z gier referencyjnych

Mała misja działa wtedy, gdy gracz **rozpoznaje potrzebę**, a nie gdy dostaje listę do odhaczenia. W `This War of Mine` napięcie bierze się z niedoboru i decyzji, a nie z questowych zleceniodawców; twórcy podkreślają też znaczenie długich, spokojnych okresów i braku samouczka. W `The Long Dark` gra daje informacje, ale nie odpowiedzi, a krótkie cele są częścią survivalu — jedna z misji polega choćby na naprawie odzieży. `Don't Starve` steruje presją przez systemy i zegary, nie przez dziennik zadań.

Dlatego nasza misja ma być **krótkim epizodem w życiu rodziny**, a nie kontraktem. Trzy filary:

- Powód jest widoczny na ciele, w domu albo w pogodzie.
- Postęp wynika z normalnego przeszukiwania, nie z osobnej wyprawy po znacznik.
- Zakończenie zmienia coś w świecie i daje ulgę opisana słowami.

### Co ciekawi, a co robi „przynieś 5 sztuk”

| Ciekawe | Nudne |
|---|---|
| Konkretny przedmiot i konkretna osoba: przetarty rękaw Ojca, zimne ręce Dziecka | Licznik `0/5` bez związku z kimś |
| Dwie lub trzy sensowne znajdźki po drodze | Dziesięć identycznych szmatek w losowych skrzyniach |
| Miejsce pasuje do rzeczy: materiał w szafie, rzemień w bagażniku | Materiał w kuchni, bo tak wylosował generator |
| Naprawa jest czynnością i sceną | Kliknięcie „oddaj” i nagroda w menu |
| Ulga widoczna w zachowaniu rodziny | `+10 ciepła` i zamknięcie okna |
| Misja może się skończyć w każdym schronieniu | Powrót do jednego domu na drugim końcu mapy |

## 2. Wspólny schemat misji

Wszystkie misje korzystają z jednego, płaskiego stanu. Nie ma osobnych przedmiotów misji, ekwipunku misji ani drzewa zadań.

```js
missions: {
  activeId: null,          // 'clothes' | 'boots' | ... | null
  stage: 0,                // 0 = potrzeba zauważona, 1 = materiał, 2 = gotowe do naprawy
  foundSpots: [],          // id mebli, w których już policzono znajdźkę
  startedAt: 0,            // godzina gry
  lastEndedAt: 0,
  ignoredIds: [],
  usedIds: [],
  cooldowns: {}            // { clothes: 240 } — godziny gry
}
```

`foundSpots` wystarcza do odtworzenia postępu po wczytaniu. Miejsca znajdźki wynikają z `locationId` i seeda lokacji, więc nie zapisujemy całych list mebli. Nie zapisujemy też żadnego „kawałka materiału” jako zasobu.

### Start

1. Gra sprawdza kontekst: dzień, pogodę, stan ubrania, dom, chorobę, ostatnią misję.
2. Wybiera jedną misję z puli dostępnych.
3. Pokazuje **jedno zdanie** w istniejącym panelu rodziny, np. „Matka odwraca rękaw: szew puścił.”
4. Nie ma okna „przyjąć / odrzucić”. Misja jest aktywna, ale spokojna. Gracz może ją zignorować.

Start następuje przy pobudce pod dachem, przy pierwszym przeszukaniu w nowym miejscu albo po powrocie z marszu. Nie przerywa marszu i nie zatrzymuje gry.

### Postęp

- Potrzebne są **dwie znajdźki**, nie pięć.
- Znajdźka pojawia się w zwykłym meblu, który i tak dałby zasób albo opis.
- Po znalezieniu: krótka kwestia i `stage++`. Żadnego przedmiotu w plecaku.
- Druga znajdźka mówi wprost, że materiału wystarczy: „To powinno wystarczyć na jedną łatę.”
- Jeśli gracz przeszukał już wszystkie sensowne miejsca w okolicy, jedna znajdźka jest gwarantowana w następnym domu albo szopie. Rodzina nigdy nie utknie.

### Koniec

- Naprawa odbywa się w **dowolnym schronieniu**, nie tylko w jednym domu.
- To zwykła czynność przy rodzinie: „Napraw” przy Ojcu, Matce albo przy przedmiocie.
- Trwa 10–30 minut gry i pokazuje krótką scenę: igła, drut, łata, para z oddechu.
- Po naprawie znika problem, a nie pojawia się nagroda. Jedna kwestia i widoczna zmiana: łatka na rękawie, suchy koc, cicha deska.
- Misja trafia do `usedIds`, `activeId = null`.

### Porzucenie

- Gracz może zignorować misję. Po 72 godzinach gry bez postępu trafia do `ignoredIds`.
- Nie ma kary, utraty zasobów ani blokady. Problem zostaje w tle jako słowny stan rodziny.
- Następna misja może się pojawić po 48 godzinach. Porzucona misja nie wraca w tej samej formie, chyba że autor zdecyduje inaczej.
- Rodzina zawsze może iść dalej. Żadna misja nie jest wymagana do ukończenia gry.

### Kary, koszty i misje postojowe

Misja bez konsekwencji jest tylko ozdobnikiem. Dlatego porzucenie misji **może** pogarszać życie rodziny, ale nigdy nie blokuje drogi, snu ani jedzenia. Kary są stopniowe, widoczne w zachowaniu i odwracalne po naprawie.

- **Kara pierwsza:** problem przeszkadza od razu. Wiatr słychać w kuchni, Ojciec utyka, latarka gaśnie.
- **Kara druga:** po dwóch nocach albo dwóch dniach bez naprawy dochodzi wyraźny koszt: więcej Opału, wolniejsze pakowanie, kaszel Dziecka, dłuższe gotowanie.
- **Kara trzecia:** po trzech dniach problem jest częścią życia, ale nadal nie odbiera kontroli. Rodzina śpi w jednym pokoju, gotuje na dworze albo zakłada wszystko na siebie.
- **Brak śmierci i blokady:** ignorowana misja nie zabija, nie zatruwa i nie zamyka przejścia. Najgorszy skutek to zły sen, lekki katar, dodatkowy Opał albo wolniejszy marsz.

Niektóre naprawy zużywają istniejące zasoby. To tworzy prawdziwy wybór: oddać 1 Część na okno czy zachować ją na agregat. Jeśli rodzina nie ma wymaganego zasobu, może wykonać **naprawę prowizoryczną**: trwa o godzinę dłużej i bardziej męczy, ale działa. Dzięki temu koszt jest odczuwalny, a rodzina nigdy nie utknie.

### Misje postojowe

Gdy rodzina zostaje w tym samym schronieniu na drugą noc, gra może zaproponować misję związaną z tym domem. Przykład:

> Matka: Jeśli mamy tu zostać jeszcze jedną noc, trzeba zatkać to okno.

Zasady misji postojowych:

- Pojawiają się po 24 godzinach w tym samym schronieniu, najwyżej jedna naraz.
- Dotyczą tylko tego budynku: okno, dach, komin, wilgotna sypialnia.
- Gracz może wyjść i porzucić misję bez kary. Konsekwencje dotyczą wyłącznie pozostania.
- Każda kolejna noc bez naprawy pogarsza warunki, ale po trzeciej nocy skutek jest ograniczony.
- Po opuszczeniu schronienia misja wygasa. Nie wraca jako „dług” na drugim końcu mapy.

To rozwiązanie sprawia, że decyzja „zostajemy jeszcze dzień” ma wagę, ale nie zamienia gry w obowiązkową listę remontów.

## 3. Dziesięć misji

| # | Misja | Powód | Gdzie szukać | Rola rodziny | Nagroda | Gdy zignorowana |
|---|---|---|---|---|---|---|
| 1 | **Ubrania** | Szwy na rękawach puszczają po zimnych nocach | Szafy, komody, stare płaszcze, zasłony w domach i szopach | Matka ceruje, Dziecko podaje, Ojciec trzyma światło | Ubrania przestają przepuszczać zimno; rodzina idzie spokojniej w wietrze | Wszyscy wkładają na siebie wszystko, co mają; Dziecko narzeka, ale idzie |
| 2 | **Buty Ojca** | Podeszwa odchodzi przy palcach | Bagażniki, szopy, szafki warsztatowe, stare walizki | Ojciec naprawia, Matka ocenia, czy wytrzyma | Suche stopy w śniegu; Ojciec nie utyka na twardej skorupie | Ojciec owija stopę szmatą i wolniej schodzi ze wzniesień |
| 3 | **Wilgotny koc** | Koc przesiąkł po nocy pod przeciekającym dachem | Bielizna, tapczan, szafa, stos pościeli | Matka suszy i ceruje, Dziecko dokłada do ognia | Ciepła, sucha noc bez dokładania opału | Rodzina śpi w ubraniach; rano wszyscy są sztywni i marudni |
| 4 | **Przeciąg w oknie** | W kuchni gwizdże wiatr, choć okno zamknięte | Szopa, strych, stolarka, stare ramy | Ojciec uszczelnia, Dziecko przytrzymuje deskę | Kuchnia przestaje być najzimniejszym pokojem; ogień wystarcza na dłużej | Drzwi do kuchni zostają zamknięte; w domu jest ciemniej i ciaśniej |
| 5 | **Migająca latarka** | Światło gaśnie przy każdym potrząśnięciu | Szuflady, radio, zegar, szuflada w szopie | Ojciec czyści styk, Matka sprawdza zapas | Pewne światło w ciemnym pokoju i piwnicy | Rodzina dzieli jedno światło; wieczorne przeszukiwanie trwa dłużej |
| 6 | **Pasek plecaka** | Pasek prawie pęka pod ciężarem | Pasy walizek, rzemienie, stara uprząż, szopa | Ojciec wzmacnia, Matka przeszywa | Plecak nie wymaga poprawek w drodze | Rodzina zatrzymuje się co jakiś czas, żeby związać pasek |
| 7 | **Cieknący dach** | Na strychu widać świeżą smugę po deszczu | Deski, papa, gwoździe, szopa przy domu | Ojciec łata, Dziecko wskazuje miejsce | Strych pozostaje suchy; rzeczy nie wilgotnieją | Pod dziurą stoi wiadro; trzeba palić więcej, żeby wysuszyć powietrze |
| 8 | **Dym w izbie** | Komin ciągnie słabo, dym wraca do środka | Strych, szopa, drut, stara szczotka | Ojciec czyści, Matka pilnuje ognia | Ogień pali się równo, mniej kaszlu przy kolacji | Ogień trzeba rozpalać dłużej, a w izbie zostaje zapach dymu |
| 9 | **Rękawice Dziecka** | Dziecko chowa ręce w rękawach i nie chce nieść | Komoda, kuchnia, kurtki, szuflada | Matka dopasowuje, Dziecko wybiera guzik | Ciepłe dłonie; Dziecko chętniej pomaga przy drobnych rzeczach | Dziecko oddaje wszystko rodzicom i idzie przy ognisku bez zajęcia |
| 10 | **Zasłona w oknie** | Księżyc świeci Dziecku w twarz i budzi je co noc | Firany, pościel, szafa, stara serweta | Matka szyje, Ojciec wiesza | Dziecko przesypia noc; rano jest spokojniejsze | Dziecko wstaje niewyspane i marudzi przy śniadaniu |

Każda misja ma dwa warianty tekstu zależne od miejsca i pogody. Nie zmieniamy nazw zasobów ani nie dodajemy przedmiotów fabularnych.

### Koszt naprawy i konsekwencje

| Misja | Koszt | Kara po ignorowaniu |
|---|---|---|
| Ubrania | Czas Matki, bez zasobu | Po dwóch dniach Dziecko marznie szybciej; rano trzeba dłużej palić |
| Buty Ojca | 1 Część | Ojciec utyka na śniegu i kamieniach; rodzina idzie wolniej |
| Wilgotny koc | 1 Opał na wysuszenie | Noc jest zimniejsza; trzeba dołożyć Opał albo spać w ubraniach |
| Przeciąg w oknie | 1 Część | Wiatr chłodzi kuchnię; ogień pali się szybciej, a po dwóch nocach Dziecko kaszle |
| Migająca latarka | 1 Część | Wieczorne przeszukiwanie trwa dłużej; w ciemności rodzina idzie ciaśniej |
| Pasek plecaka | 1 Część | Co jakiś czas trzeba się zatrzymać i zawiązać pasek |
| Cieknący dach | 2 Części | Wilgoć na strychu; po dwóch nocach trzeba suszyć rzeczy i palić więcej |
| Dym w izbie | 1 Część | Ogień słabnie, dym zostaje w izbie; gotowanie trwa dłużej, rodzina kaszle |
| Rękawice Dziecka | Czas Matki, bez zasobu | Dziecko oddaje wszystko rodzicom i rzadziej pomaga |
| Zasłona w oknie | Czas Matki, bez zasobu | Dziecko budzi się niewyspane i rano jest wolniejsze |

Kara nigdy nie jest ukryta: pojawia się w zdaniu rodziny, w wolniejszym marszu albo w większym zużyciu Opału. Gracz ma czas zareagować, zanim zrobi się naprawdę niewygodnie.


## 4. Częstotliwość i zabezpieczenia

- Pierwsza misja nie wcześniej niż w drugiej dobie i po pierwszym noclegu pod dachem.
- Misja postojowa może wystartować po 24 godzinach w tym samym schronieniu, nawet jeśli w drodze nie było wcześniej żadnej misji.
- Najwyżej jedna aktywna misja.
- Nowa misja może się pojawić nie częściej niż co **48–96 godzin gry** od zakończenia lub porzucenia poprzedniej.
- Szansa na start przy pobudce pod dachem: około 35%. Po pięciu dniach ciszy następna misja jest gwarantowana, żeby gracz nie poczuł, że system zniknął.
- Najwyżej jedna misja na daną lokację.
- Po ośmiu misjach pula się zamyka; dalej działają tylko zdania o stanie rodziny. To gra o skończonym świecie, nie o nieskończonym dzienniku.

Zabezpieczenia przed powtórkami:

- `usedIds` blokuje tę samą misję do końca gry.
- `cooldowns` blokuje kategorię na 8–12 dni, gdy podobna misja była niedawno.
- Nowa misja nie może mieć tej samej kategorii (odzież, dom, światło, plecak) dwie razy z rzędu.
- Wybór zależy od kontekstu: śnieg faworyzuje ubrania i buty, deszcz — koc i dach, ciemność — latarkę, kurz — komin.
- Każda misja ma dwa warianty opisu i co najmniej dwa typy miejsca. Nie powtarza się ten sam mebel.
- Gdy pula jest pusta, gra milczy. Cisza jest lepsza niż losowy wypełniacz.

## 5. Telefon w poziomie

- Bez nowego stałego HUD-u, strzałek i znaczników na mapie.
- Misja żyje w istniejącym panelu „Przy rodzinie”, pod pogodą: jedna linia, np. `Ubrania — przetarty rękaw`.
- Dotknięcie linii rozwija trzy krótkie zdania: co się dzieje, czego brakuje, gdzie warto patrzeć. To ten sam panel, nie nowe okno.
- Na mapie nie ma ikony misji. Przy meblu działa zwykły przycisk „Przeszukaj”, a po znajdźce pojawia się jedna kwestia na dole ekranu.
- Przy naprawie przycisk zmienia się na „Napraw” dopiero wtedy, gdy rodzina stoi przy właściwym miejscu albo osobie.
- Postęp jest opisywany słowami: „Matka ma już dość materiału”, nigdy `2/2`.
- Zakończenie to jedno zdanie i zniknięcie linii. Bez nagrody, wybuchu i samouczka.
- Wszystko działa w poziomie 960×540, z jednym palcem i bez nowych przycisków przy joysticku.

## 6. Najmniejszy pierwszy krok

Wdrożyć tylko stan misji i **jedną misję „Ubrania”**:

1. Dodać `missions` do zapisu.
2. Podczas zwykłego przeszukania szafy lub komody w pierwszym domu po drugiej dobie ustawić `activeId = 'clothes'`.
3. Dwie znajdźki w sensownych meblach zwiększają `stage`.
4. Przy rodzinie pod dachem pojawia się „Napraw”; po akcji znika problem, a na rękawie widać łatkę.
5. Bez nowego przedmiotu, bez nowego okna i bez markera.

To wystarcza, żeby sprawdzić cały cykl: potrzeba → dwie znajdźki → naprawa → ulga.

### Pięć testów

1. **Start:** misja pojawia się tylko po drugiej dobie, pod dachem, i tylko gdy nie ma innej aktywnej.
2. **Postęp:** dwie znajdźki w dwóch różnych meblach zwiększają etap; ten sam mebel nie liczy się dwa razy.
3. **Ekwipunek:** po znalezieniu materiału liczba slotów i zasobów się nie zmienia.
4. **Porzucenie i kara:** po 72 godzinach bez naprawy misja znika z panelu, kara jest widoczna słownie, ale nie blokuje marszu ani następnej misji. Wyjście ze schronienia kończy misję postojową.
5. **Zapis:** po wczytaniu wraca ten sam etap i te same odwiedzone meble; nie można zdobyć trzeciej znajdźki ani zduplikować naprawy.

### Trzy decyzje dla autora

1. Czy ignorowana misja może po dwóch–trzech dniach dać lekki stan (katar, kaszel), czy tylko zwiększać zużycie Opału i spowalniać rodzinę?
2. Czy brak Części zawsze pozwala na naprawę prowizoryczną, czy niektóre misje mają poczekać na właściwy zasób?
3. Czy misja postojowa ma pierwszeństwo przed misją w drodze, gdy rodzina zatrzymuje się na dwa–trzy dni?

## 7. Czego nie robić

- Nie dodawać nowego zasobu, slotu ani „plecaka misji”.
- Nie pokazywać `0/5`, paska postępu i listy zadań.
- Nie stawiać zleceniodawcy, obozu, obcego człowieka ani tablicy ogłoszeń.
- Nie karać za ignorowanie misji śmiercią, trwałą chorobą albo zablokowaniem drogi. Lekki katar, kaszel i dodatkowy Opał są dopuszczalne.
- Nie wymagać powrotu do konkretnego domu na drugim końcu mapy.
- Nie robić misji z walką, eskortą i limitem czasu.
- Nie powtarzać tej samej misji co kilka dni tylko po to, żeby coś się działo.
- Nie nagradzać genericznym zasobem za każdym razem; nagrodą ma być ulga i zmiana w świecie.
- Nie opisywać skutków liczbami ani nie tłumaczyć zasad w grze.

## 8. Źródła

- [7 things I've learnt from designing This War of Mine — Game Developer](https://www.gamedeveloper.com/design/7-things-i-ve-learnt-from-designing-this-war-of-mine)
- [A Production Studies Perspective on Moral Game Design — Games and Culture](https://journals.sagepub.com/doi/10.1177/1555412017725996)
- [The Long Dark — Survival Mode (oficjalna strona)](https://www.thelongdark.com/survival-mode/)
- [The Basics of Survival — The Long Dark Wiki](https://thelongdark.fandom.com/wiki/The_Basics_of_Survival)
- [Special Events — This War of Mine Wiki](https://this-war-of-mine.fandom.com/wiki/Special_Events)
- [Events — Don't Starve Wiki](https://dontstarve.wiki.fextralife.com/Events)
