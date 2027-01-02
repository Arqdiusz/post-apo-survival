# STORM_DODGE_SPEC — chwila pod uderzeniem

**Zakres:** tylko brakujące unikanie dużego gradu, pioruna i lecącej blachy na otwartym polu. Nie powtarza wczesnych znaków frontu, tempa marszu, chłodu, 60 s w gradzie, konara, leczenia ani schronienia pod dachem. Grad, fale wiatru i błyskawice są już rysowane; ten raport dodaje im cel i reakcję.

## 1. Co robią inne gry

| Gra | Ostrzeżenie | Pole | Kształt i dźwięk | Ocena |
|---|---:|---|---|---|
| ARC Raiders — Bombardier | ok. 2–3 s | małe, kilka metrów | czerwone koła na ziemi, narastający świst moździerza; grzmot po uderzeniu [web:51][web:52] | Uczciwe: gracz widzi miejsce i może odskoczyć. Męczy, gdy dwa koła nakładają się na wąską ścieżkę. |
| Helldivers 2 — orbitalne | 3 s (precyzyjne), 2,05–3,45 s (serie) | 7–25 m | snop światła, ikona, komunikat, spadający pocisk [web:13][web:18] | Czytelne, bo ostrzeżenie jest wcześniejsze niż pierwszy wybuch. Wersja „natychmiastowa” jest niesprawiedliwa. |
| Diablo IV — Meteor | 1,25 s | 4 jardy | ognisty krąg i cień kamienia; ryk płomieni [web:44] | Dobre tempo na klawiaturze, za krótkie na telefonie. |
| Risk of Rain 2 — Royal Capacitor | 0,5 s | 3 m | błysk i trzask, celownik na wrogu [web:31] | Efektowna, ale to pułapka reakcyjna; nie nadaje się dla rodziny. |
| Brawl Stars — Deszcz Meteorytów | 3 s | duże koło | czerwony okrąg + dźwięk, potem uderzenie [web:72][web:75] | Najlepszy wzorzec mobilny: dużo czasu, jednoznaczne pole, jedna decyzja. |
| No Man’s Sky — meteory | ok. 2 s | średnie | czerwony krąg na ziemi, ryk w chmurach [web:88] | Uczciwe, ale sam kolor jest niewidoczny dla części graczy. |

**Wniosek:** 1,8–2,2 s ostrzeżenia, pole 90–120 px i wyraźna droga ucieczki. Poniżej 1 s gra staje się testem refleksu; powyżej 3 s napięcie znika.

## 2. Zagrożone miejsce bez sztucznych kółek

Nie rysujemy obwódek. Każde zagrożenie ma **inny kształt cienia, inny ruch i inny dźwięk**:

| Zagrożenie | Znak na ziemi | Ruch | Dźwięk |
|---|---|---|---|
| Duży grad | okrągły, miękki cień 90–110 px, ciemniejszy środek, postrzępiona krawędź | cień rośnie i przesuwa się z wiatrem; trawa kładzie się na zewnątrz | stukanie o blachę, potem basowy świst powietrza |
| Piorun | nie ma koła; w miejscu uderzenia pełznie jasna, rozwidlona smuga i podnosi się kurz | włosy i ubranie unoszą się, metal dzwoni, cienie na sekundę gęstnieją | bzyczenie ogrodzenia, trzask, dopiero potem grzmot |
| Lecąca blacha | wydłużony cień 140×40 px, obracający się jak skrzydło | blacha kołysze się w kadrze, cień przeskakuje zgodnie z obrotem | łopot, świst, metaliczny klang przed upadkiem |

Cień jest **ciemniejszy od podłoża o 35–45%**, ma jasny, jednopikselowy rant i animację, nie tylko barwę. To spełnia zasadę „nigdy sam kolor”: kształt, kontrast, ruch i dźwięk niosą znaczenie [web:126][web:128].

W ciemnej ulewie i na telefonie:
- Cień pozostaje czarny z kościanym rantem `#d8c7a3`; nie używamy czerwieni ani zieleni jako jedynego sygnału.
- Minimalna szerokość znaku na ekranie telefonu: 44 px; przy gradzie 72 px.
- Grad ma podwójny sygnał: cień + serie drobnych odbić światła w trawie.
- Piorun ma pionową smugę i rozgałęzienie, blacha — prostokąt i obrót. W skali szarości nadal są trzema różnymi kształtami.

## 3. Co naprawdę zapowiada uderzenie

- **Piorun:** nie ma bezpiecznego miejsca na dworze, gdy słychać grzmot; uderza też 10–15 mil od deszczu [web:93][web:169]. W grze nie udajemy precyzyjnej przepowiedni: 1,6 s przed uderzeniem pojawia się lokalny sygnał statyczny (włosy, metal, cienie), a nie „celownik pioruna”. Na otwartym polu: zejść w dół, nie stać na grani, pod izolowanym drzewem, przy wodzie i metalu; kucnąć ze stopami razem, nie kłaść się; rozproszyć rodzinę na kilka kroków [web:91][web:96]. Odczekać 30 min po ostatnim grzmocie [web:93].
- **Duży grad:** groźny zaczyna się od 1 cala; 1–1,75 cala spada 25–40 mph, a większy ponad 100 mph i może ranić [web:160][web:107]. Na otwartym polu: chronić głowę i kark, odwrócić się plecami do wiatru, iść do rowu lub zagłębienia, nie pod pojedyncze drzewo.
- **Blacha:** przy 41–50 km/h lekka blacha już może oderwać się i lecieć, a w burzy osiąga prędkość wiatru [web:159][web:110]. Sygnał: jeden róg blachy podnosi się i klapie. Reakcja: odejść prostopadle do toru lotu, nisko, za osłonę; nie chwytać blachy.

## 4. Trzy osoby pod jednym joystickiem

Rodzina idzie **jednym „wstążkowym” celem**: Ojciec prowadzi, Matka idzie 0,18 s za nim, Dziecko 0,35 s za Matką, po dokładnie tych samych punktach. Dziecko nie ma własnego hitboxu wobec pogody. Trafienie w ogon kolumny to **„blisko”**, nie rana Dziecka: dorosły zasłania je ramieniem, rodzina traci oddech i morale, ale nikt nie zostaje ranny „bez winy”.

- Joystick: pełne wychylenie daje 52 px/s przez 1,6 s (krótki pośpiech), potem wraca do 28 px/s.
- Dotknięcie: wybiera punkt oddalony najwyżej 120 px; rodzina idzie tam po linii prostej, a Child podąża śladem.
- Pole gradowe: 100 px średnicy; bezpieczny margines 40 px. Przy 390×844 w poziomie po zoomie 1,1× pole ma ok. 110 px, czyli ponad dwukrotność palca.
- Cel dotykowy: 48×48 px — zgodnie z wytycznymi Android/WCAG [web:131].

Czas reakcji: proste światło 180–200 ms, ale na telefonie z dotykiem realnie 300–350 ms [web:140][web:149]. Dlatego ostrzeżenie ma **1,8 s** (pierwsze w grze 2,5 s), a nie 0,5 s.

## 5. Rytm, częstotliwość i spokojna droga

- **Długość:** 8–12 s, 2–3 uderzenia. Pierwsze zawsze pojedyncze, ostatnie zawsze daje 2 s ciszy przed końcem.
- **Częstość:** najwyżej raz na 48 h gry, nigdy w pierwszej dobie, szansa 8% na front z gradem/wichurą; po zdarzeniu 24 h spokoju.
- **Koniec:** wszyscy cali — krótkie zdanie i oddech; jedno trafienie — status „obity gradem” na 2 h, tempo ×0,9, morale −4, nigdy śmierć; schronienie — zdarzenie kończy się natychmiast.
- **Spokojna droga:** jeśli w promieniu 40 px jest rów, fosa, zagłębienie lub gęsty pas zboża, wystarczy wejść tam i **przykucnąć**. To daje ten sam wynik co unik: żadnej rany, tylko mokre ubranie i 10 s strachu. Kucnięcie na otwartym polu zamienia trafienie w „blisko” raz na zdarzenie. Gracz nie lubiący zręczności nie przegrywa.

## 6. Ślady po chwili

| Po czym | Ślad | Czas |
|---|---|---|
| Duży grad | wgniecenia w glebie, połamane źdźbła, zdarty kurz, białe kulki w trawie | lód 10–20 min, zboże 2 dni |
| Piorun | wypalony krąg 24–40 px, promieniste pęknięcia, popiół i jaśniejsza trawa | 2–3 dni, deszcz skraca o połowę |
| Wichura | położone pasy trawy, blacha, sztacheta, gałęzie w jednej linii | 2–4 dni |

Ślady są deterministyczne dla danego seeda, maks. 3 na chunk, bez lootu i bez nowych zasobów. Nie klikamy ich; są tylko pamięcią świata.

## Najmniejszy pierwszy krok

Dodać jedną funkcję `updateStormDodge(dt)` i jedno zagrożenie: **cień dużego gradu**. Bez pioruna, blachy i śladów. Rodzina ma wspólny capsule, Dziecko nie ma hitboxa, trafienie daje tylko status „obity gradem”. Test na telefonie w poziomie.

## Testy

1. Przy 390×844 w poziomie cień gradu ma ≥72 px, a przycisk/joystick ≥48 px.
2. Brak inputu przez całe zdarzenie: nikt nie ginie, pojawia się „obity gradem”, Dziecko nie ma rany.
3. Wejście w rów i kucnięcie daje taki sam wynik jak udany unik.
4. Zrzut w skali szarości: grad, piorun i blacha różnią się kształtem i ruchem bez czytania barw.
5. Ten sam seed i ten sam czas dają to samo zdarzenie; nie częściej niż raz na 48 h.

## Decyzje dla autora

1. **Czy Dziecko może oberwać w tej chwili?** Rekomendacja: nie bezpośrednio. Wspólny status rodziny, dorosły zasłania Dziecko.
2. **Czy „spokojna droga” wymaga rowu?** Rekomendacja: rów daje pełny wynik, kucnięcie na płaskim zamienia jedno trafienie w „blisko”.
3. **Jak długo zostają ślady?** Rekomendacja: grad 2 dni, piorun 3 dni, wichura 4 dni; maks. 3 na chunk.

---

## Dopisek Claude (2027-01-02): porównanie z grą

Raport odpowiada na wszystkie pytania. Przed wdrożeniem trzeba poprawić liczby, bo nie pasują do tempa rodziny.

- **Pole 100 px jest za duże.** Rodzina idzie 28 px/s, na polu ×0,88, a w ulewie ×0,72 (`js/family.js`, `TERRAIN_SPEED`, `WEATHER_DIFFICULTY_SPEC.md` §2). Nawet przy pośpiechu 52 px/s, po odjęciu reakcji 0,35 s, w 1,8 s przejdzie ok. 48 px, a od środka pola do brzegu jest 50 px. Kto stoi w środku, zawsze by obrywał. Na początek: promień 30–34 px, ostrzeżenie 2,4 s (pierwsze 3 s).
- **Raport podaje telefon 390×844 „w poziomie”.** Gramy na ok. 919×423, gdzie jeden piksel gry to prawie jeden piksel ekranu, więc pole o średnicy 64 px jest dość duże dla palca i oka.
- **Częstość 8% na front i raz na 48 h** oznacza, że wielu graczy nigdy tego nie zobaczy. Grad ma dziś około dwie trzecie burz (`js/hail.js`), więc lepiej: zawsze, gdy duży grad złapie rodzinę na otwartym polu, ale najwyżej raz na dobę gry i nigdy w pierwszej.
- **Kucnięcie** nie potrzebuje nowego przycisku: przycisk czynności pokazuje „skulcie się”, tak jak dziś „przeczytaj” albo „porąb”.
- **Rów** przy szosie już istnieje w świecie (`ditchOffset`), ale nie jest miejscem, do którego można wejść jako schronienie. Trzeba to dodać.
- **Ślady:** ziarna leżą i topnieją od `v0.5.117`. Brakuje wgnieceń i połamanego zboża.
- **Piorun:** raport sam przyznaje, że w rzeczywistości nie da się przewidzieć miejsca uderzenia. Iskrzenie trawy to umowność gry.
- Odnośniki `[web:…]` z raportu nie mają adresów, więc danych o innych grach i prędkościach nie sprawdzono.
- Skutki gradu z `WEATHER_DIFFICULTY_SPEC.md` (siniaki po 60 s) i ten raport trzeba połączyć w jedną zasadę, żeby rodzina nie dostawała dwa razy za to samo.
