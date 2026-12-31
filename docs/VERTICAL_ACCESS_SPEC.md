# VERTICAL_ACCESS_SPEC — piętra, poddasza, piwnice i trudne wejścia

**Projekt:** Post-Apo Road Trip  
**Wersja bazowa:** v0.5.11  
**Zakres:** blokady przejść między kondygnacjami, łom, ciasne przejścia Dziecka, łup kondygnacji, światło i zapis stanu  
**Technologia:** HTML5 Canvas 2D, czyste ES6, 960×540, pixel art 1:1, kamera ~80°

## 1. Zasady nadrzędne

- Kondygnacje są opcjonalną częścią eksploracji domu, nie osobnym dungeonem.
- Każdą blokadę da się pokonać albo obejść. Nie ma przejścia zablokowanego na zawsze.
- Porażka kosztuje czas, zmęczenie lub ciepło. Nie odbiera zdrowia, nie niszczy unikalnego łupu i nie kończy gry.
- Dziecko nigdy nie wchodzi samo w tryb sterowania. Ciasne przejście jest krótką sceną wyboru i oczekiwania.
- Stan otwartych przejść i przeszukanych skrytek zapisuje się razem z lokacją.
- Wszystkie losowania korzystają z seeda lokacji, nigdy z `Math.random()`.

## 2. Trudne wejścia

### 2.1. Tabela blokad

| Blokada | Kto pokonuje | Czym | Czas | Koszt | Ryzyko | Niepowodzenie |
|---|---|---|---:|---|---|---|
| Zawalone schody na piętro | Ojciec; Matka z karą +50% czasu | Łom | 30 min | +8 zmęczenia | 15%: skręcenie przy zmęczeniu >65 | +15 min, +5 zmęczenia; przejście nadal da się otworzyć |
| Klapa na poddasze zabita deskami | Ojciec; Matka z karą +50% czasu | Łom albo siekiera | 15 min | +5 zmęczenia | Siekiera: 20% szansy na stępienie | Deska pęka częściowo: +10 min, +3 zmęczenia; bez trwałej blokady |
| Zardzewiały właz do piwnicy | Ojciec; Matka z karą +50% czasu | Łom + 1 Część | 25 min | +7 zmęczenia, 1 Część | Bez Części: 25% szansy na zgięty pręt | +20 min i +6 zmęczenia; można próbować dalej |
| Ciasna szpara za kominem | Tylko Dziecko | Bez narzędzia | 10–20 min | +4 zmęczenia, -5 ciepła | Wychłodzenie lub wysokie zmęczenie zwiększają stres | Dziecko wraca wcześniej z połową łupu; bez obrażeń |

Zasady wspólne:

- Matka może użyć łomu, ale robi to wolniej i męczy się bardziej. Ojciec pozostaje najlepszym wyborem, lecz choroba Ojca nie blokuje całkowicie dostępu.
- Siekiera otwiera klapę poddasza, ale nie jest dobrym narzędziem do włazu piwnicy. To zachowuje sens łomu.
- Każda próba jest rozstrzygana deterministycznie na podstawie `locationId`, `linkId` i liczby prób. Wczytanie zapisu nie pozwala przelosować wyniku.
- Po niepowodzeniu gra pokazuje konkretny komunikat, np. „Deska trzasnęła, ale trzyma. Ojciec potrzebuje jeszcze chwili.”

### 2.2. Łom — trzy warianty

| Wariant | Zalety | Wady | Wpływ na grę |
|---|---|---|---|
| Znajdowany raz na stałe | Wyraźny moment progresji; nagroda za eksplorację | Gracz może długo nie mieć narzędzia; trzeba pilnować spójności istniejącego eventu | Dobry, jeśli łom jest gwarantowany w pierwszym większym domu |
| Dostępny od początku jak siekiera | Zero fetch questów; spójny z eventem, który już wspomina łom Ojca; natychmiast czytelna mechanika | Mniej satysfakcji z odkrycia; Ojciec ma kolejne wbudowane narzędzie | Najprostszy i najbardziej odporny na błędy stanu |
| Brak łomu, siekiera + Części | Części zyskują kolejne zastosowanie; mniej narzędzi | Zbyt wiele blokad sprowadza się do jednej czynności; słabszy charakter łomu | Rozwiązanie awaryjne, nie główne |

**Zalecenie:** łom dostępny od początku jako wbudowane narzędzie Ojca, tak jak siekiera i latarka. Nie zajmuje slotu, nie ma osobnego paska zużycia i nie wymaga osobnej misji zdobycia.

Uzasadnienie: istniejący mikro-event już mówi o „łomie Ojca”, więc wariant znajdowany później wymagałby warunkowania tekstu flagą albo retconu. Gra unika ekwipunku przedmiotowego i dodatkowych slotów, a trudność ma wynikać z decyzji i pogody, nie z szukania jednego narzędzia. Łom nadal kosztuje czas i zmęczenie, więc nie upraszcza wejść do zera.

### 2.3. Ciasne przejścia tylko dla Dziecka

Ciasne przejście pojawia się w trzech wariantach:

- Za kominem na poddaszu, gdzie brakuje deski podłogowej.
- W niskim kanale wentylacyjnym piwnicy.
- W skrytce pod schodami, za przesuniętą skrzynią.

Dziecko może wynieść maksymalnie 1–2 jednostki lekkiego łupu: Jedzenie, Leki albo Części. Nie wynosi Wody, Paliwa ani Opału, bo są zbyt ciężkie lub nieporęczne.

Przebieg jest krótki i bez sterowania Dzieckiem:

1. Gracz wybiera „Dziecko spróbuje”.
2. Kamera zostaje przy wejściu, Ojciec lub Matka świecą w szparę.
3. Dziecko znika na 10–20 minut czasu gry.
4. Po powrocie pojawia się jedna linia i ikona łupu.

Strach pokazujemy bez paska psychiki:

- Dziecko ociąga się przed wejściem i ogląda za siebie.
- W ciasnym przejściu słychać przyspieszony oddech i szuranie.
- Latarka drży, gdy stożek światła pada na kurz i pajęczyny.
- Po powrocie Dziecko przez chwilę stoi bliżej Matki i nie od razu odpowiada.

Ryzyko:

- Przy `warmth < 40` lub `fatigue > 60`: +6 zmęczenia, -8 ciepła, -2 morale.
- Przy bardzo wysokim stresie Dziecko wraca przed czasem z połową łupu.
- Nigdy nie ma obrażeń, choroby ani śmierci.
- Rodzina czeka razem. Nie ma escort mission ani osobnej trasy powrotnej.

### 2.4. Informacja przed próbą i rezygnacja

Po naciśnięciu `[E]` przy blokadzie gracz widzi krótką kartę decyzji:

- rodzaj przeszkody,
- kto może ją pokonać,
- szacowany czas,
- koszt zmęczenia i ciepła,
- potrzebne narzędzie lub Części,
- widoczne ryzyko słowne: „Ojciec jest zmęczony. Może skręcić nogę.”

Matka może najpierw wykonać „Ocena”, kosztującą 10 minut. Ujawnia dokładny przedział ryzyka i pozwala bezpiecznie zrezygnować. To rozwinięcie jej roli badaczki, ale nie nowa umiejętność.

Przyciski:

- `[E] Spróbuj`
- `[Esc] Nie teraz`
- na telefonie: „Spróbuj” / „Wróć”

Rezygnacja nie zużywa czasu, narzędzi ani zasobów. Blokada pozostaje w stanie `blocked`, a gracz może wrócić później.

## 3. Po co wchodzić na inne kondygnacje

### 3.1. Charakter kondygnacji

| Cecha | Piętro | Poddasze | Piwnica |
|---|---|---|---|
| Łup | Leki, ubrania, baterie, książki, drobne Części | Jedzenie, Opał, stare meble, pamiątki, Części | Woda, przetwory, Opał, Paliwo, Części |
| Temperatura | Chłodniej niż parter, stabilnie | Gorąco w dzień, zimno w nocy | Chłodno i stabilnie |
| Wilgoć | Niska | Średnia przy przeciekach | Wysoka |
| Ciemność | Średnia; światło z okien | Wysoka w kątach | Bardzo wysoka |
| Dźwięki | Skrzypienie podłogi, wiatr w oknach | Deszcz na dachu, ptaki pod blachą | Kapanie, echo, szmery instalacji |
| Schronienie przed wichurą | Słabe; najbardziej czuć wiatr | Złe; hałas i ryzyko uszkodzonego dachu | Dobre, jeśli nie ma zalania |
| Schronienie przed burzą | Średnie | Słabe | Dobre |
| MEGA ulewa | Bezpieczne, dopóki dach trzyma | Ryzyko przecieków | Ryzyko zalania |

Piwnica jest najlepszym schronieniem przed wichurą i burzą, ale w MEGA ulewie zaczyna zbierać wodę. Po 10 minutach pojawia się ostrzeżenie: „Woda przybywa. Trzeba wyjść.” Po kolejnych 10 minutach rodzina wychodzi automatycznie, zostawiając nieprzeszukane skrytki.

Poddasze jest suche i ciche, dopóki dach nie przecieka. W czasie burzy jest najgorszym miejscem na odpoczynek, ale nadal można tam szukać łupu.

Piętro jest kompromisem: bezpieczniejsze od poddasza, mniej wilgotne od piwnicy, ale słabo chroni przed wichurą.

### 3.2. Częstość kondygnacji i blokad

| Typ domu | Piętro | Poddasze | Piwnica | Łącznie kondygnacji |
|---|---:|---:|---:|---:|
| Mały, 2–3 pokoje | 25% | 45% | 25% | 0–1 |
| Średni, 4–6 pokoi | 45% | 55% | 40% | 1–2 |
| Duży, 7–8 pokoi | 60% | 65% | 55% | 2–3 |

Zasady:

- Dom nie musi mieć żadnej dodatkowej kondygnacji.
- Jeśli dom ma tylko jedno przejście pionowe, pozostaje ono otwarte.
- W domach z dwoma lub trzema przejściami 55–65% z nich jest zablokowanych.
- Nigdy nie blokujemy wszystkich przejść w jednym domu.
- Poddasze częściej jest zabite deskami niż piwnica, bo dawni mieszkańcy używali go rzadziej.

### 3.3. Budżet łupu

Dodatkowa kondygnacja ma dawać 3–5 jednostek przy pierwszym pełnym przeszukaniu. To około 30–40% łupu średniego domu, ale wymaga 30–50 minut i zmęczenia.

| Kondygnacja | Łup bazowy | Dodatkowo |
|---|---:|---|
| Piętro | 2–4 jednostki | 25% szansy na 1 Lek |
| Poddasze | 2–4 jednostki | 20% szansy na +2 morale za pamiątkę |
| Piwnica | 3–5 jednostek | 1 gwarantowana Część; 30% szansy na 1 Paliwo |

Zasady ekonomii:

- Łup jest przypisany do konkretnych mebli, nie wypada z jednej skrzyni na końcu.
- Jedna kondygnacja nie może dać więcej niż 5 jednostek, żeby nie przebić budżetu zwykłego przeszukiwania.
- Nie ma unikalnego przedmiotu wymaganego do fabuły.
- Pamiątki dają morale i opis, nie nową pulę zasobów.
- Piwnica jest najlepszym źródłem Części, ale nie jedynym.
- Trudne wejście ma się opłacać, gdy rodzina jest w dobrej formie. Chory Ojciec powinien raczej odpuścić niż ryzykować.

### 3.4. Znaleziska i ślady dawnych mieszkańców

1. „Na poddaszu stoi choinka zawinięta w prześcieradło. Ktoś obiecał sobie, że ją rozpakuje w grudniu.”
2. „W piwnicy stoją słoiki z etykietami w dwóch pismach. Jedno jest większe, dziecięce.”
3. „Na schodach ktoś zaznaczył ołówkiem wzrost dziecka. Ostatnia kreska jest tuż pod poręczą.”
4. „W szafie na piętrze wisi płaszcz przeciwdeszczowy. W kieszeni jest jeszcze bilet autobusowy.”
5. „Na strychu leży stos gazet związanych sznurkiem. Najstarsza ma ogłoszenie o sprzedaży roweru.”
6. „W piwnicy pod schodami stoi rowerek bez przedniego koła. Rama jest czysta, jakby ktoś ją wycierał.”
7. „Na klapie poddasza widnieje napis: »Nie otwierać bez taty«. Litery są dziecinne i już wyblakłe.”
8. „W kuchni na parterze wisi kalendarz z zaznaczonym jednym dniem. Nikt nie dopisał, co się wtedy stało.”
9. „Na piętrze w szufladzie leżą okulary z jednym szkłem. Drugie pękło dawno temu i zostało wyrzucone.”
10. „W piwnicy stoi skrzynka narzędzi uporządkowana według rozmiaru. Ktoś lubił mieć wszystko na swoim miejscu.”
11. „Na poddaszu pod oknem stoi krzesło odwrócone w stronę dachu. Jakby ktoś lubił tu siadać i patrzeć w niebo.”
12. „W spiżarni została jedna puszka bez etykiety. Na wieczku ktoś wydrapał słowo »jutro«.”
13. „Na piętrze w szafie nocnej leży różaniec i zapasowa bateria do latarki. Jedno i drugie odłożone na ciężkie czasy.”
14. „W piwnicy na ścianie wisi mapa okolicy z kilkoma domami zakreślonymi ołówkiem. Wszystkie są puste.”
15. „Na strychu w kufrze leży sweter, wciąż złożony w kostkę. Na rękawie został metkowy sznurek.”

## 4. Prawdziwe domy wiejskie i z przedmieść z lat 80. i 90.

### 4.1. Układy kondygnacji

**Piętro**

- Najczęściej 2–3 sypialnie i mała łazienka albo garderoba.
- Schody wychodzą z hallu lub salonu, rzadziej z kuchni.
- Bieg ma zwykle 80–90 cm szerokości, a przy starszych domach bywa węższy.
- Wąski korytarz rozdziela pokoje; drzwi są naprzeciw siebie lub w jednej linii.
- Nad wejściem często znajduje się okno klatki schodowej.

**Poddasze**

- Klapa w suficie hallu lub korytarza, rzadziej w szafie.
- Typowy otwór ma 60×120 cm albo 70×120 cm; mniejsze klapy 60×60 cm występują w starszych domach.
- Skosy ograniczają użyteczną przestrzeń; część poddasza ma wysokość poniżej 1,9 m i nadaje się tylko na składowanie.
- Światło pochodzi z małego okna w szczycie albo połaciowego.
- Podłoga bywa deskowana tylko przy wejściu, dalej leży izolacja.

**Piwnica**

- Betonowe schody z kuchni, spiżarni lub hallu.
- W domach wiejskich często dodatkowe wejście z zewnątrz, przykryte ciężką klapą.
- Niskie okienka tuż pod stropem parteru.
- Wysokość 2,0–2,3 m, ale w starszych domach bywa niższa.
- Pomieszczenia: pralnia, skład opału, warsztat, spiżarka, czasem garaż.

W grze pozostawiamy istniejące wymiary przejść: schody `22×30 px`, drabina `12×11 px`, właz `20×15 px`. Są czytelne przy postaci 4×8 px i nie wymagają przebudowy generatora.

### 4.2. Meble i ich warianty

| Kondygnacja | Meble podstawowe | Warianty czytelne w pixel arcie |
|---|---|---|
| Piętro | Łóżko, szafa, komoda, nocny stolik, dywan | Pościel kremowa lub oliwkowa; szafa ciemna albo jasna; komoda z jednym brakującym uchwytem |
| Poddasze | Kufer, pudła, stara szafa, mebel pod prześcieradłem, fotel | Kufer z okuciami lub bez; pudła po jabłkach i po telewizorze; szafa odsunięta od ściany |
| Piwnica | Regał ze słoikami, warsztat, piec, skrzynie, beczka | Słoiki pełne, puste i przewrócone; warsztat z imadłem albo bez; piec rdzawy lub okopcony |

Detale zwiększające czytelność przy kamerze ~80°:

- Każdy mebel ma ciemniejszą płaszczyznę frontową i jaśniejszy blat.
- Wysokie meble dostają pionowy pas cienia po prawej stronie.
- Poddasze: skosy i belki przecinają górną część kadru.
- Piwnica: rury pod stropem i niskie okienka budują głębokość.
- Zniszczenie pokazujemy przez brak jednej deski, przechylenie, pęknięcie albo kurz, nie przez dodatkowe tekstury.

### 4.3. Rozpoznanie z zewnątrz

| Cecha | Piwnica | Użytkowe poddasze |
|---|---|---|
| Bryła | Podmurówka wyższa niż zwykle, dom sprawia wrażenie podniesionego | Dach stromy, z oknem w szczycie lub lukarną |
| Okna | Małe okienka przy gruncie, czasem zakratowane | Okno połaciowe albo druga kondygnacja okien |
| Wejścia | Zewnętrzne schody do piwnicy, klapa w podjeździe, niska wnęka | Duże okno klatki schodowej, wyraźny rząd okien na piętrze |
| Detale | Kratki wentylacyjne, rury spustowe, betonowy pas fundamentu | Komin z dodatkowym kanałem, wentylacja dachu, ślady ocieplenia |

Te sygnały są podpowiedzią, nie gwarancją. Gracz nadal musi wejść i sprawdzić. Dzięki temu eksploracja zachowuje niepewność, a nie zamienia się w skanowanie elewacji.

## 5. Światło w piwnicy i na poddaszu

Wykorzystujemy istniejący model z `VISIBILITY_CARRY_SPEC.md`, bez nowego paska baterii i bez drugiego systemu świateł.

| Miejsce | Ambient bez latarki | Latarka | Pochodnia |
|---|---:|---|---|
| Piwnica | 18 px | 150 px, 46° | 90 px, 360° |
| Poddasze w dzień | 55 px | 170 px, 48° | 95 px, 360° |
| Poddasze w nocy | 22 px | 170 px, 48° | 95 px, 360° |

Zasady:

- Latarka pozostaje wbudowana w Ojca i działa przez `[F]`.
- W piwnicy stożek pokazuje kurz, rury i wilgoć na ścianach, ale nie ujawnia całego pomieszczenia.
- Bliska poświata 38 px pozostaje zawsze, więc gracz nie jest całkowicie ślepy.
- Latarka zużywa 12,5% na godzinę. Typowe wejście na piwnicę kosztuje 4–6% charge, czyli jest odczuwalne, ale nie karze za każdą wizytę.
- Pochodnia daje pełne 360° i ciepło, ale ma krótszy zasięg. W piwnicy jest wygodniejsza do oświetlenia kąta, na poddaszu łatwiej nią zajrzeć za skos.
- Pochodnia nie gaśnie od deszczu, gdy rodzina jest pod dachem. Na poddaszu deszcz słychać, ale nie gasi ognia.
- Światło nie pokazuje źródeł dźwięku przez ściany. Skrzypnięcie można usłyszeć, ale dopiero stożek latarki ujawnia deskę albo rurę.
- Przy `charge < 15%` latarka migocze. To ostrzeżenie przed wejściem, nie niespodzianka w ciemności.

## 6. Struktury danych JS

```js
// js/verticalAccess.js — czyste dane i funkcje, bez Canvas i DOM.

export const ACCESS_KINDS = Object.freeze({
  stairs_collapse: {
    level: 1,
    label: 'Zawalone schody',
    tool: 'crowbar',
    minutes: 30,
    fatigue: 8,
    parts: 0,
    failChance: 0.15,
    failMinutes: 15,
    failFatigue: 5
  },
  attic_hatch: {
    level: 2,
    label: 'Klapa zabita deskami',
    tool: 'crowbar',
    minutes: 15,
    fatigue: 5,
    parts: 0,
    failChance: 0.10,
    failMinutes: 10,
    failFatigue: 3
  },
  cellar_hatch: {
    level: -1,
    label: 'Zardzewiały właz',
    tool: 'crowbar',
    minutes: 25,
    fatigue: 7,
    parts: 1,
    failChance: 0.25,
    failMinutes: 20,
    failFatigue: 6
  }
});

export const CHILD_GAP = Object.freeze({
  minutes: [10, 20],
  fatigue: 4,
  warmth: -5,
  maxLoot: 2,
  allowed: ['food', 'meds', 'parts']
});

export function createAccessState(plan) {
  const state = {};
  for (const link of plan.links ?? []) {
    if (link.level === 0) continue;
    state[link.id] = {
      state: link.blocked ? 'blocked' : 'open',
      attempts: 0
    };
  }
  return state;
}

export function canUseBlocker(blocker, family, inventory) {
  if (blocker.state !== 'blocked') return { ok: false, reason: 'open' };
  if (blocker.kind === 'cellar_hatch' && inventory.parts < 1) {
    return { ok: false, reason: 'parts', fallback: true };
  }
  return { ok: true, actor: family.father };
}
```

Zapis w `localStorage`:

```js
{
  locationId: 'house_12',
  seed: 918273,
  access: {
    link_1: { state: 'open', attempts: 1 },
    link_2: { state: 'blocked', attempts: 0 }
  }
}
```

Zasady implementacji:

- `attempts` zwiększa się po każdej próbie, także nieudanej.
- Wynik próby liczymy z `hash32(locationId, linkId, attempts)`, więc wczytanie zapisu nie zmienia rezultatu.
- Stan `open` jest trwały i nie wraca do `blocked`.
- Przejście otwarte po raz pierwszy dostaje krótką animację kurzu i dźwięk, ale nie zatrzymuje gry na dłużej niż 1 sekundę.

## 7. Najmniejszy pierwszy krok wdrożenia

1. Dodać `js/verticalAccess.js` ze stałymi `ACCESS_KINDS` i `createAccessState()`.
2. W `js/interiorPlan.js` oznaczyć istniejące linki jako `blocked` na podstawie seeda, z gwarancją jednego otwartego przejścia.
3. W `js/interiors.js` dodać interakcję `[E]` przy zablokowanym linku i kartę kosztu.
4. Po wybraniu „Spróbuj” odjąć czas, dodać zmęczenie i ustawić `state: 'open'`.
5. Zapisać `access` w istniejącym zapisie lokacji.
6. Nie dodawać jeszcze łupu kondygnacji ani ciasnych przejść Dziecka.

To jeden mały commit, który sprawdza cały pion: blokada → decyzja → koszt → otwarcie → zapis.

## 8. Testy

1. Ten sam seed daje ten sam zestaw zablokowanych przejść.
2. Dom z jednym przejściem pionowym nigdy nie ma go zablokowanego.
3. Karta decyzji pokazuje czas, zmęczenie i wymagane Części przed próbą.
4. Rezygnacja nie zmienia stanu blokady ani zasobów.
5. Łom otwiera blokadę, a stan `open` przeżywa zapis i ponowne wejście.
6. Nieudana próba dodaje czas i zmęczenie, ale nie blokuje przejścia na stałe.
7. Ciasne przejście Dziecka nigdy nie odejmuje zdrowia i daje maksymalnie 2 jednostki.
8. Piwnica podczas MEGA ulewy pokazuje ostrzeżenie i wymusza wyjście po 20 minutach.

## 9. Wnioski z innych gier survivalowych

| Gra | Rozwiązanie | Co przejąć | Czego unikać |
|---|---|---|---|
| This War of Mine | Łom otwiera zamknięte drzwi i skrytki, ale zużywa się po kilku użyciach; części lokacji wymagają łomu albo lockpicków | Czytelny podział narzędzi i kosztów; blokady jako decyzja, nie ściana | Zbyt wiele typów narzędzi i limit użyć, który zamienia eksplorację w księgowość |
| Project Zomboid | Łup zależy od typu pokoju; doświadczeni gracze sprawdzają piętro i piwnicę przed otwieraniem szuflad | Łup przypisany do mebli i kondygnacji; kolejność eksploracji ma znaczenie | Setki pojedynczych przedmiotów i przeciążenie ekwipunku |
| 7 Days to Die | Poddasza bywają głównym schowkiem domu, a typy domów różnią się liczbą kondygnacji | Poddasze jako nagroda za ryzyko; różnorodność brył | „Loot room” na końcu dungeonu i respawn łupu |
| State of Decay | Szybkie przeszukiwanie kontenerów i stałe lokacje z własnymi zasobami | Krótka interakcja i wyraźny stan „przeszukane” | Wielokrotne odświeżanie tych samych domów |

Najważniejszy wniosek: trudne wejście ma być **krótkim, czytelnym zakładem**, a nie osobnym poziomem do przejścia. Gracz powinien wiedzieć, ile płaci, i móc powiedzieć „nie” bez kary.

## 10. Otwarte decyzje

1. **Czy łom jest od początku, czy znajdowany raz?**  
   Zalecenie: od początku, jako wbudowane narzędzie Ojca. Upraszcza stan gry i pasuje do istniejącego mikro-eventu.

2. **Czy Dziecko może odnieść obrażenie w ciasnym przejściu?**  
   Zalecenie: nie. Kara to zmęczenie, ciepło i morale. Śmierć i choroba pozostają poza tą mechaniką.

3. **Czy piwnica zalewa się natychmiast w MEGA ulewie?**  
   Zalecenie: nie. Najpierw 10 minut ostrzeżenia, potem automatyczne wyjście po kolejnych 10 minutach.

4. **Czy poddasze ma być tylko schowkiem, czy czasem pokojem?**  
   Zalecenie: najczęściej schowek, ale 20–25% poddaszy może mieć ślad dawnego pokoju nastolatka lub pracowni. To buduje melancholię bez zmiany układu generatora.

## 11. Źródła

- [This War of Mine — Scavenge](https://this-war-of-mine.fandom.com/wiki/Scavenge)
- [This War of Mine — Crowbar](https://this-war-of-mine.fandom.com/wiki/Crowbar)
- [Project Zomboid — Looting Guide](https://projectzom.com/looting.html)
- [Project Zomboid Wiki — House](https://wiki.eso-ui.com/index.php/Project_Zomboid:House)
- [7 Days to Die Wiki — House](https://7daystodie.wiki.gg/wiki/House)
- [State of Decay Wiki — Searching Containers](https://stateofdecay.fandom.com/wiki/Searching_Containers)
- [Właz na strych — wymiary](https://jakie-wymiary.pl/wlaz-na-strych-wymiary)
- [Schody strychowe — wymiary i montaż](https://budujemydom.pl/wykanczanie/schody/a/99668-wylaz-strychowy-i-schody-strychowe-jaki-wybrac-i-jak-zamontowac)
- [Poddasze użytkowe — definicja i wysokość](https://www.archon.pl/poddasze-uzytkowe-co-oznacza-i-czym-sie-charakteryzuje-art-10653)
