# FORESTS_SPEC — lasy: rozkład, budowa, render i chodzenie

Dokument projektowo-techniczny dla `Post-Apo Road Trip`. Zakres: świat, renderowanie i poruszanie się po lasach. Nie zmienia kanonu rodziny, pogody ani gospodarki zasobów. Jednostka odniesienia: **1 ekran = 960×540 px = 518 400 px²**.

## 1. Rozkład lasów na mapie

Las ma być **wydarzeniem na trasie**, a nie tłem. Docelowo pokrywa **22–26% mapy**, z czego większość przypada na kilka zwartych kompleksów rozdzielonych otwartym terenem.

| Element | Udział w mapie | Wielkość | Częstotliwość |
|---|---:|---|---|
| Duże kompleksy | 15–18% | 10–24 ekrany, wyjątkowo 30–40 | 1 na 70–100 ekranów trasy |
| Zagajniki | 3–4% | 0,3–1,2 ekranu | 4–6 na 100 ekranów |
| Pasy śródpolne | 2,5–4% | 0,25–0,4 ekranu szerokości, 3–6 ekranów długości | 2–3 na 100 ekranów |
| Reszta mapy | 74–78% | pola, łąki, wsie, drogi, woda | — |

Zasady rozmieszczania:

- Żaden kompleks nie przekracza **40 ekranów**; typowy ma 10–24 ekrany.
- Między dużymi kompleksami zostaje **8–15 ekranów otwartego terenu**.
- Las dotyka szosy na **maksymalnie 20% jej długości** i nigdy nie ciągnie się wzdłuż drogi dłużej niż **3 ekrany**.
- Przy drodze las pokazuje najpierw ciemną ścianę koron na 1–2 ekrany przed wejściem, potem przerwę lub polanę. Gracz ma widzieć, że wjeżdża w coś dużego.
- Zagajniki pełnią rolę przystanków: 10–30 drzew, jedna kępa, często przy miedzy, strumieniu lub skarpie.
- Pasy śródpolne są wąskie i liniowe, ale mają przerwy co 1–2 ekrany, żeby nie tworzyć ścian na całą mapę.

## 2. Typy lasu

Pięć typów, każdy z wyraźnym składem, gęstością i ściółką. Procenty dotyczą powierzchni wszystkich lasów.

| Typ | Udział | Skład | Gęstość pni | Korony | Ściółka | Gdzie |
|---|---:|---|---|---|---|---|
| Sosnowy | 35% | sosna 80%, brzoza 15%, świerk 5% | 1 pień co 14–20 px | 10–18 px, pokrycie 85–92% | rdzawa igliwa, ciemny brąz | piaszczyste wzniesienia, skraje pól |
| Liściasty | 30% | dąb 40%, buk 25%, brzoza 20%, klon 15% | 1 pień co 18–28 px | 22–40 px, pokrycie 90–96% | brązowo-oliwkowe liście, dither | żyzne zbocza, sąsiedztwo pól |
| Młodnik | 15% | brzoza 45%, olcha 25%, sosna 20%, leszczyna 10% | 1 pień co 8–14 px | 6–14 px, pokrycie 65–80% | trawa, chwasty, igliwie | obrzeża, stare polany, po wiatrołomie |
| Suchy lub spalony | 12% | sosna 70%, martwe pnie 30% | 1 pień co 22–36 px | 6–14 px, pokrycie 25–50% | popiół, ochra, odsłonięta ziemia | południowe zbocza, wydmy, skraje |
| Podmokły | 8% | olcha 45%, wierzba 25%, brzoza 20%, świerk 10% | 1 pień co 16–26 px | 16–30 px, pokrycie 70–82% | ciemny torf, mech, kałuże | doliny rzek, jeziora, obniżenia |

Typ lasu wynika z wysokości, wilgotności i odległości od wody, nie z losowego rzutu przy każdym drzewie. Granice typów mają szeroki na **24–48 px** pas przejściowy, żeby sosna nie kończyła się linią prostą.

## 3. Budowa lasu od brzegu do środka

Las nie może być jednolitą chmurą koron. Potrzebuje trzech stref i czytelnych przerw.

| Strefa | Głębokość od brzegu | Pokrycie koronami | Odstęp pni | Zawartość | Tempo |
|---|---:|---:|---|---|---:|
| Brzeg | 0–24 px | 35–55% | 26–40 px | krzewy, młode drzewa, trawy, jeżyny | 85% |
| Podszyt | 24–72 px | 60–75% | 18–28 px | młode drzewa, krzaki, pojedyncze stare pnie | 76% |
| Rdzeń | powyżej 72 px | 88–96% | 14–24 px | zwarte korony, deadfall, ciemne dno | 76% |
| Polana | 0,1–0,5 ekranu | 0–20% | brak | trawa, jeden charakterystyczny pniak lub głaz | 88% |
| Dukt | 12–24 px szerokości | 0–10% nad ścieżką | brak na samej ścieżce | zwierzęca ścieżka, igliwie, błoto | 100% |

Dodatkowe elementy:

- **Krzewy** rosną głównie w pasie 0–72 px od brzegu i przy polanach; w rdzeniu tylko w lukach koron.
- **Młode drzewa** tworzą gęste, ale krótkie ściany przy brzegu. Nie blokują całkowicie — zostawiają 20–24 px przejścia.
- **Zwarte korony** w rdzeniu zachodzą na siebie tak, że z góry tworzą jedną masę, ale pnie pozostają czytelne przy rodzinie.
- **Polany** pojawiają się co 2–6 ekranów w większym kompleksie. Mają 0,1–0,5 ekranu i działają jak punkty orientacyjne.
- **Wiatrołomy** zajmują 2–4% lasu, mają 40–160 px średnicy i 1–3 powalone pnie z Opałem. Są twardą przeszkodą, ale zawsze z obejściem.
- **Dukty i przecinki** to naturalne korytarze zwierzęce oraz luki po przewróconych drzewach. Nie mają znaków, desek ani śladów człowieka. Sieć duktów łączy brzeg z wnętrzem i polanami.

## 4. Wygląd z góry w pixel arcie

### Korony jako masa, nie kropki

- Rysuj korony w **grupach po 8–16 drzew**, nie jako osobne okręgi.
- Grupa ma szerokość **48–128 px** i nieregularny, postrzępiony brzeg z pojedynczych pikseli.
- Każda grupa dostaje trzy tony: cień, bazę i rozjaśnienie. Czwarty ton tylko na 1 px rims light od strony światła.
- Między grupami zostają wąskie, ciemne szczeliny 2–6 px. Dno lasu prześwituje tylko miejscami.
- Nie rysuj czarnych konturów wokół każdej korony. Ciemna masa wynika z nakładania grup, nie z outline’ów.

### Cieniowanie

- Światło konsekwentnie z północnego zachodu.
- Cień grupy koron przesuń o **2 px na południowy wschód**.
- Wnętrze lasu jest ciemniejsze o 15–25% niż brzeg; nie przez czarną nakładkę, ale przez ciemniejszą paletę podłoża i koron.
- Ściółka: 3–4 kolory, dither 2×2 lub 4×4. Bez pojedynczych pikseli losowo rozrzuconych po całym ekranie.

### Czytelność rodziny i terenu

- Rodzina dostaje stały, ciemny cień pod stopami, widoczny nawet pod koronami.
- Korony nad rodziną stają się półprzezroczyste tylko w elipsie **28–36 px** wokół grupy, do **55–65% krycia**. Nie robimy pełnej dziury w lesie.
- Dziecko i Matka mają 1 px cieplejszego akcentu (kurtka, plecak), żeby nie znikali na tle ściółki.
- Skarpy zaznaczaj pasem kontrastu 2 px i krótkim cieniowaniem u podnóża; nie tylko zmianą koloru.
- Ścieżki mają 8–14 px i jaśniejszą, mineralną ziemię. Dukt jest czytelny jako linia w ciemnej masie.
- Na telefonie rezygnujemy z drobnych detali podszycia w odległości większej niż 1 ekran od rodziny. Priorytetem jest sylwetka, ścieżka i krawędź skarpy.

## 5. Wydajność

Las nie może rysować 760 osobnych drzew na ekran. Renderujemy go warstwowo i grupami.

- Każdy chunk ma **3 bufory**: dno lasu, bazę koron i rozjaśnienia. Rysowanie w grze to 3× `drawImage` na chunk.
- Korony są zorganizowane w **10–18 grup na ekran**, każda jako jeden lub kilka sprite’ów.
- Pojedyncze pnie rysujemy tylko w promieniu ok. 1,5 ekranu od rodziny.
- Przezroczystość wokół rodziny wykonujemy **jednym przebiegiem maski eliptycznej**, nie przez `globalAlpha` dla każdego drzewa.
- Kolizje pni pochodzą z danych chunka, nie z obrazu. Używamy spatial hash.
- LOD: na średnim Androidzie poniżej 50 FPS wyłączamy warstwę rozjaśnień i część krzewów, zachowując bazę koron i dukty.

| Obiekt na ekran | Limit |
|---|---:|
| Grupy koron | 10–18 |
| Rysowane sprite’y koron | 35–60 |
| Krzewy i młode drzewa | 20–35 |
| Powalone pnie | 0–5 |
| Kolidery pni w zasięgu | 100–160 |
| Dodatkowe draw calle lasu | poniżej 20 |

## 6. Chodzenie i trasy

Las ma spowalniać, ale nie frustrować. Gęstwina nie może tworzyć labiryntu bez wyjścia.

- Każdy kompleks ma **co najmniej jeden dukt przechodzący z brzegu do rdzenia** i jedną polanę.
- W rdzeniu żaden punkt nie leży dalej niż **0,7 ekranu** od jakiejś ścieżki.
- Twarde przeszkody to pnie 2 px, powalone logs i zwarte krzaki. Maksymalna ciągła szerokość blokady: **16 px**.
- W młodniku i gęstwinie co **64 px** musi istnieć luka przejściowa szerokości co najmniej **20 px**.
- Generator wykonuje flood fill po siatce 8 px i odrzuca las, w którym brzeg nie łączy się z wnętrzem.

Tempo:

| Teren | Mnożnik |
|---|---:|
| Szosa | 115% |
| Dukt leśny | 100% |
| Brzeg lasu | 85% |
| Pole | 88% |
| Rdzeń lasu | 76% |
| Młodnik | 65% |
| Podmokły | 60% |

Dukt nie jest szybszy od szosy. Przywraca normalne tempo i nagradza znajomość terenu.

Dla A*:

- siatka **8 px**,
- koszt: droga 0,65; pole 0,9; dukt 1,0; las 1,6; młodnik 2,1; krzaki 2,4; bagno 2,8,
- wygładzanie ścieżki przez line-of-sight,
- tapnięcie w nieprzechodni punkt: wybierz najbliższy osiągalny punkt w promieniu **32 px**; nie pokazuj błędu, po prostu poprowadź rodzinę do brzegu gęstwiny.

## 7. Rozgrywka

Las daje i odbiera, ale nie dodaje nowych pasków ani zasobów.

| Daje | Grozi |
|---|---|
| Opał z wiatrołomów i deadfallu, jednorazowo | ciemność pod koronami, mniejsza widoczność |
| Osłonę od wiatru: −40% wychładzania w rdzeniu, −20% na brzegu | deszcz i wilgoć utrzymują się dłużej |
| Częściową osłonę od deszczu: −25% moczenia w zwartym lesie | zgubienie kierunku bez charakterystycznych punktów |
| Polany i dukty jako naturalne punkty orientacyjne | dziecko boi się nocą, Matka czyta wiatr |
| Możliwość schronienia się na krótko | wolniejsze tempo i trudniejszy odwrót |

Zasady:

- Opał w lesie pochodzi z **2–5 powalonych pni na większy kompleks**. Nie respawnuje się.
- Żywe drzewo można ściąć siekierą Ojca, ale to kosztuje czas i wytrzymałość; nie jest główną pętlą zbierania.
- Las nie zawiera obozowisk, starych znaków, płotów ani śladów ludzi. Dukty są zwierzęce.
- Brak minimapy z ikonami. Orientację dają polany, skarpy, strumienie i charakterystyczne pnie.
- Ciemność lasu zmniejsza zasięg latarki o 10–20%, ale nie tworzy nowego systemu widzenia.

## 8. Wdrożenie

### Najmniejszy pierwszy krok

Zastąp obecny model „lasu jako jednego wielkiego klastra” funkcją `forestMask(x, y)`, która zwraca typ i zagęszczenie lasu. Na tym etapie nie zmieniaj jeszcze renderowania rodziny ani UI. Dodaj debugowy overlay pokazujący procent lasu, granice kompleksów i odległość od drogi. Cel: **22–26% mapy, brak kompleksu większego niż 40 ekranów**.

### Etapy

1. **Maska i typy** — makroregiony lasu, 5 typów, polany, maksymalny udział przy drodze. Bez nowych sprite’ów.
2. **Brzeg i strefy** — pas krzewów, młodnik, rdzeń, dukty, wiatrołomy. Gęstość z tabeli stref.
3. **Render grupowy** — bufory chunka, grupy koron, cień, przezroczysta elipsa nad rodziną, LOD.
4. **Ruch i rozgrywka** — koszty A*, snapowanie tapnięć, jednorazowy Opał, osłona od wiatru i deszczu.

### Testy

1. Na 100 seedach las zajmuje 22–26% mapy i nie ma kompleksu większego niż 40 ekranów.
2. Las przy szosie nie przekracza 20% długości drogi i 3 ekranów ciągłego kontaktu.
3. Każdy duży kompleks ma brzeg, rdzeń i co najmniej jedną polanę.
4. Flood fill z każdego brzegu dociera do środka i na przeciwną stronę.
5. A* z 20 losowych punktów nie wpada w ślepy zaułek; trasa nie jest dłuższa niż 1,4× linii prostej.
6. Tapnięcie w gęstwinę wybiera osiągalny punkt w promieniu 32 px.
7. Na średnim Androidzie las utrzymuje co najmniej 55 FPS; liczba draw calls lasu nie przekracza 20.
8. Ten sam seed daje identyczne drzewa i dukty po obu stronach granicy chunka.
9. Opał z wiatrołomu nie respawnuje się po ponownym wejściu w chunk.
10. Rodzina pozostaje widoczna pod koronami; alpha nie spada poniżej 55%.

## 9. Wnioski z referencji

Na zdjęciach lotniczych las nie jest siatką równych kropek. Widać nieregularne płaty, luki i łagodny gradient przy brzegu. Badania UAS wykazały spadek pokrycia koronami w odległości 45–50 m od krawędzi i ponowny wzrost dopiero około 100 m w głąb lasu [web:3]. W grze przenosimy proporcję, nie metry: dlatego brzeg ma 24 px, podszyt 72 px, a zwarty rdzeń zaczyna się dopiero za nimi.

Gęstość drzew w lasach zamkniętych wynosi około 600 drzew/ha, w półzamkniętych 375, a w półotwartych 190 [web:18]. To uzasadnia trzy poziomy: zwarty rdzeń, rzadszy podszyt i otwarty brzeg. Nie kopiujemy jednak 600 pni na ekran — w grze liczy się wrażenie masy, nie liczba obiektów.

| Źródło | Co przejąć | Czego unikać |
|---|---|---|
| Zdjęcia lotnicze i badania edge effect [web:3] | nieregularny brzeg, luki, gradient gęstości | równego rozstawu drzew i ostrej granicy lasu |
| Gęstość lasów zamkniętych i półotwartych [web:18] | trzy strefy gęstości | liczenia każdego pnia osobno na ekranie |
| Darkwood — las z góry i ograniczona widoczność [web:17] | las jako ciemna masa, dukty jako czytelne linie | niemal całkowitego zasłaniania rodziny i horrorowego tempa |
| Dyskusja o gęstym listowiu w 2D [web:2] | wygaszanie całej warstwy lub maska wokół gracza | indywidualnego shadera przezroczystości dla każdego drzewa |
| Wydajność lasu w 2D [web:9] | grupowanie drzew, LOD, mniej przezroczystości | setek osobnych, animowanych drzew z alpha |

## Otwarte decyzje

1. **Czy „suchy” i „spalony” to jeden typ, czy dwa?**  
   Zalecenie: jeden typ „suchy lub spalony” w ramach limitu pięciu lasów. Osobny spalony las byłby zbyt rzadki i zbyt mocno przyciągał uwagę.

2. **Czy dukty mogą być stare, leśne drogi, czy wyłącznie zwierzęce?**  
   Zalecenie: wyłącznie zwierzęce i naturalne. Stara droga leśna to ślad człowieka, a kanon mówi wyraźnie: bez obozowisk i śladów ludzi.

3. **Czy las ma chronić przed deszczem, czy tylko przed wiatrem?**  
   Zalecenie: wiatr −40% w rdzeniu, deszcz −25% tylko w zwartym lesie. Brzeg i młodnik dają połowę tej osłony.

4. **Czy korony mogą znikać nad rodziną?**  
   Zalecenie: tak, ale tylko w elipsie 28–36 px i do 55–65% krycia. Nigdy pełna dziura — las ma pozostać masą, a rodzina czytelnym punktem.
