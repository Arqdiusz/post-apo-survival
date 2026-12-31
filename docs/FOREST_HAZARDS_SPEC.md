# FOREST_HAZARDS_SPEC — przechodzenie przez las i jego zagrożenia

**Wersja:** 1.0  
**Zakres:** ryzyko w lesie, urazy bez nowych pasków, bilans Leków, nagroda za skrót i karty zdarzeń.  
**Uwaga:** w repozytorium nie ma pliku `docs/FORESTS_SPEC.md`. Raport oparto na `docs/RESEARCH_BRIEF.md`, `docs/WORLD_GEN_SPEC.md`, `docs/FAMILY_MODEL_SPEC.md` i `docs/TERRAIN_BARRIERS_SPEC.md` oraz na podanych założeniach.

## 1. Zasada nadrzędna

Las nie jest strefą kary. Jest **wolniejszą, cichszą trasą z czytelnym ryzykiem**. Gracz zawsze dostaje sygnał przed zagrożeniem, a każde obrażenie ma drogę wyjścia bez Leków. Rodzina nigdy nie zostaje unieruchomiona ani odcięta od świata.

| Teren | Tempo | Rola |
|---|---:|---|
| Szosa | 115% | Najszybciej, ale dłużej i bez osłony |
| Pole | 88% | Kompromis, słaba osłona od wiatru |
| Las — rdzeń | 76% | Skrót, osłona, opał, ryzyko urazu |
| Las — ścieżka | 82% | Bezpieczniejszy wariant tego samego skrótu |

## 2. Sześć zagrożeń

Częstości dotyczą **jednej minuty marszu w suchym lesie w dzień**. Na ścieżce mnożnik wynosi `0,30`, w nocy `1,50`, w deszczu `1,35`, na śniegu `1,70`. Mnożniki stackują się, ale łączna szansa jest ograniczona do `3,2%/min`.

| Zagrożenie | Kto jest narażony | Kiedy grozi | Częstość w rdzeniu | Skutek | Czas | Leczenie |
|---|---|---|---:|---|---|---|
| Skręcona kostka | Ojciec i Matka; Dziecko rzadziej | Zejście z ścieżki, korzenie, kamienie, zmęczenie >60, deszcz | 0,36%/min | Tempo 65%, udźwig 75%, brak biegu i wspinaczki | 12–24 h | Odpoczynek 6 h skraca o połowę; Leki niepotrzebne |
| Skaleczenie o gałąź | Dziecko i Ojciec | Gęste poszycie, noc, wichura, omijanie zwalonego drzewa | 0,28%/min | Tempo 90%, rana brudna, 20% ryzyka zakażenia po 12 h | 24–48 h | Przemycie Wodą i odpoczynek; 1 Leki tylko przy zaczerwienieniu lub gorączce |
| Kleszcz | Dziecko i Matka | Wysoka trawa, zbieractwo, zejście ze ścieżki | 0,14%/min | Brak kary natychmiast; po 12 h ryzyko choroby 15% | 12 h okno | Sprawdzenie przy postoju; 1 Leki tylko przy rumieniu lub gorączce |
| Spadający konar | Każdy | Wiatr ≥0,70, stare drzewa, burza, noc | 0,07%/min | Zdrowie −25, tempo 50%, udźwig 20%, czynności wymagają pomocy | 24–36 h | 1 Leki i 12 h odpoczynku; bez Leków 24 h odpoczynku |
| Zgubienie kierunku | Każdy; Ojciec najpóźniej zauważa | Zejście ze ścieżki, mgła, noc bez latarki | 0,20%/min | Nadkładanie 1–4 h, Zmęczenie +12, Ciepło −8, Morale −4 | 1–4 h | Zawrócenie do ostatniego landmarku; światło i ścieżka skracają błąd |
| Zapadnięcie w podmokłym | Dziecko i Ojciec | Deszcz, roztopy, brzeg strumienia, ciemna trawa | 0,12%/min | Tempo 70% przez 2 h, Ciepło −20, Zmęczenie +10 | 2–4 h | Wyjście na kępę lub korzenie, osuszenie i 2 h przy ogniu; Leki niepotrzebne |

Suma częstości w suchym rdzeniu wynosi około `1,17%/min`. Po zaokrągleniu kontrola zagrożenia używa `1,2%/min`.

### Limit dobowy

- Maksymalnie **2 urazy losowe na dobę gry**.
- Maksymalnie **1 uraz ciężki** (konar) na dobę.
- Po drugim urazie kontrola zagrożeń jest wyłączona do świtu; istniejące stany nadal się rozwijają.
- Po każdym urazie obowiązuje **20 minut spokoju bez nowego losowania**, żeby jedna zła minuta nie zabierała całej rodziny.
- Zgubienie kierunku nie liczy się do limitu urazów, ale maksymalnie raz na 6 h.

## 3. Ostrzeżenia i unikanie

Żadna kara nie może pojawić się bez wcześniejszego sygnału. Minimalne okno reakcji to **2–5 sekund** albo czytelny stan przed wejściem w strefę.

| Zagrożenie | Co gracz widzi lub słyszy | Co może zrobić |
|---|---|---|
| Skręcona kostka | Postać stawia stopę na korzeniu, słychać trzask gałązki, Matka mówi: „Tu jest nierówno.” | Zwolnić, wrócić na ścieżkę, zapalić latarkę |
| Skaleczenie | Rękaw zahacza o gałąź, słychać szarpnięcie i krótki syk | Ominąć gęsty pas, iść ścieżką, nie skracać nocą |
| Kleszcz | Dziecko ociera się o wysoką trawę, po postoju widać ciemny punkt | Sprawdzić rodzinę przy postoju, unikać trawy |
| Konar | Korona drzewa się kołysze, słychać przeciągły trzask, wiatr rośnie | Odejść 30 px od pnia, przeczekać burzę, zawrócić |
| Zgubienie kierunku | Ścieżka znika, landmark chowa się we mgle, dźwięk drogi cichnie | Zawrócić w ciągu 30 s, zapalić światło, iść w dół zbocza |
| Podmokłe | Ciemna trawa, lustra wody, mlaszczący krok, mech na pniach | Stąpać po korzeniach, ominąć obniżenie, wrócić na ścieżkę |

Zasada projektowa: **najpierw sygnał, potem decyzja, dopiero na końcu konsekwencja**. Jeśli gracz nie może zareagować, zdarzenie nie losuje urazu.

## 4. Urazy bez nowych pasków

Uraz jest znacznikiem na członku rodziny i modyfikuje istniejące wartości oraz dostępne czynności. Nie dodajemy paska bólu ani osobnego HP kończyny.

| Uraz | Tempo | Udźwig | Ograniczenia czynności | Czy można iść dalej? |
|---|---:|---:|---|---|
| Skręcona kostka | 65% | 75% | Brak biegu, wspinaczki i dźwigania Ojca | Tak, wolniej; 6 h odpoczynku pod dachem skraca stan |
| Skaleczenie | 90% | 100% | Dziecko nie pomaga przy ciężkich pracach | Tak; rana wymaga sprawdzenia po 12 h |
| Kleszcz | 100% | 100% | Brak | Tak; trzeba sprawdzić ciało przy najbliższym postoju |
| Konar | 50% | 20% | Ojciec nie naprawia i nie niesie; Matka przejmuje lekki bagaż | Tak, tylko do najbliższego schronienia |
| Zgubienie kierunku | 100% | 100% | Brak | Tak; koszt to czas i potrzeby |
| Podmokłe | 70% przez 2 h | 90% | Brak | Tak; mokre ubranie zwiększa spadek Ciepła |

### Odpoczynek i Leki

- **Odpoczynek** w schronieniu lub przy ogniu skraca każdy uraz o 25–50%. To podstawowa droga leczenia.
- **Leki** działają tylko na zakażenie, gorączkę i uraz ciężki. Nie są uniwersalnym „lecz wszystko”.
- Skręcona kostka i podmokłe **nie zużywają Leków**.
- Skaleczenie bez oznak zakażenia leczy się odpoczynkiem. Po 12 h bez poprawy potrzebny jest 1 Leki.
- Konar wymaga 1 Leki i 12 h odpoczynku. Bez Leków rodzina dojdzie do schronienia, ale odpoczynek trwa 24 h.

### Gwarancja braku utknięcia

- Tempo nigdy nie spada poniżej **50%**.
- Udźwig nigdy nie spada poniżej **20%**, a pozostała dwójka przejmuje najpotrzebniejsze zasoby.
- Żaden uraz nie blokuje wejścia do schronienia ani wejścia do pojazdu.
- Jeśli Ojciec jest ciężko ranny, Matka prowadzi rodzinę, a Dziecko niesie lekki bagaż.
- Śmierć nie następuje od samego urazu. Tylko zaniedbane zakażenie połączone z wychłodzeniem lub głodem może doprowadzić do „Złego snu”.

## 5. Liczby i bilans Leków

| Sytuacja | Szansa na minutę |
|---|---:|
| Rdzeń lasu, dzień, sucho | 1,20% |
| Ścieżka, dzień, sucho | 0,35% |
| Rdzeń, noc | 1,80% |
| Rdzeń, deszcz | 1,62% |
| Rdzeń, śnieg | 2,04% |
| Noc + deszcz | 2,43% |
| Noc + śnieg | 3,06% |
| Limit po stackowaniu | 3,20% |

### Budżet na 7 dni

- Oczekiwana liczba urazów: **3–5**, czyli około 0,5–0,7 na dobę.
- Około **55–65% urazów nie wymaga Leków**.
- Zapotrzebowanie na Leki: **2–3 jednostki na 7 dni**, w tym choroby.
- Start: **2 Leki**.
- Świat: średnio **1 Leki na 2,5 dnia**, czyli około 2,8 jednostki na 7 dni.
- Łączna podaż: około **4,8 Leki**, zapas bezpieczeństwa: **1,5–2 jednostki**.

Leki są rzadkie, ale nie mogą być jedyną drogą przeżycia. Każdy uraz ma wariant leczenia odpoczynkiem, tylko dłuższy. Dzięki temu brak Leków zwiększa koszt czasu i morale, a nie kończy gry.

## 6. Nagroda za ryzyko

Las musi się opłacać, inaczej gracz zawsze wybierze szosę.

- **Skrót:** przejście przez las ma sens, gdy skraca trasę o co najmniej 25% i oszczędza 4–8 minut marszu.
- **Osłona od wiatru:** w zagłębieniu lub po zawietrznej stronie drzew spadek Ciepła jest mniejszy o 25%.
- **Opał:** powalone konary dają 1–2 Opału bez zużywania siekiery.
- **Jedzenie:** późnym latem można znaleźć jagody lub grzyby jako 1 Jedzenie, ale tylko raz na obszar leśny.
- **Woda:** czysty strumień pozwala uzupełnić 1–2 Wody, jeśli rodzina ma pojemnik.
- **Morale:** pierwszy spokojny postój w lesie bez urazu daje +2 Morale całej rodzinie.
- **Obserwacja:** wysoka polana odsłania dach lub skręt drogi w promieniu 900 px.

Żadnych śladów ludzi, obozowisk, notatek ani pozostawionych narzędzi. Las nagradza tym, co daje natura: czasem, ciepłem, wodą i spokojem.

## 7. Karty zdarzeń

### Karta 1 — „Ścieżka znika”

**Warunek:** las, noc lub mgła, zejście ze ścieżki.  
**Opis:** mokra trawa zasłania ślady. Pomiędzy drzewami nie ma już znajomego kształtu.

- **Zawróć do ostatniego drzewa z nacięciem** — tracisz 30 min, ale unikasz błędu.
- **Idź dalej po skosie** — 50% szansy na skrót, 50% na 1–2 h nadkładania.
- **Zapal latarkę i szukaj drogi** — koszt 1 baterii, ale następna próba jest bezpieczna.

Matka: „Wróćmy do tego starego dębu. Wolę stracić pół godziny niż cały wieczór.”  
Ojciec: „Droga jest po prawej. Słyszę ją między drzewami.”  
Dziecko: „Tam był ten kamień, co wyglądał jak grzyb.”

### Karta 2 — „Konar pod wiatr”

**Warunek:** wiatr ≥0,70, stary las.  
**Opis:** korona drzewa przechyla się wolniej niż inne. Gdzieś wysoko trzeszczy drewno.

- **Odejdź od pnia i przeczekaj** — tracisz 20 min, brak ryzyka.
- **Przebiegnij obok** — ryzyko urazu ciężkiego, ale oszczędzasz czas.
- **Zawróć na ścieżkę** — dodatkowe 10 min, bezpiecznie.

Ojciec: „Nie stój pod tym. Patrz na korzenie.”  
Matka: „Wiatr się wzmaga. Przeczekajmy.”  
Dziecko: „Słyszałem trzask. Ten sam, co wtedy przy stodole.”

### Karta 3 — „Coś na skórze”

**Warunek:** postój po lesie, wysokie trawy.  
**Opis:** Dziecko drapie się za uchem. Matka odsuwa mu włosy i widzi mały ciemny punkt.

- **Wyjmij kleszcza i zdezynfekuj** — 1 Leki tylko przy rumieniu; inaczej spokojny postój.
- **Sprawdź najpierw całą rodzinę** — tracisz 15 min, ale znasz stan wszystkich.
- **Zostaw i ruszaj dalej** — ryzyko choroby po 12 h.

Matka: „Stój spokojnie. To tylko kleszcz.”  
Dziecko: „Nie boli. Tylko łaskocze.”  
Ojciec: „Sprawdźmy jeszcze ręce. Wszyscy.”

## 8. Najmniejszy pierwszy krok

Dodać `js/forestHazards.js` z danymi i czystą funkcją `rollForestHazard()`. Bez nowych pasków, bez nowych zasobów i bez zmian w renderze.

```js
export const FOREST_HAZARD = Object.freeze({
  CHECK_MS: 60000,
  CORE_RATE: 0.012,
  PATH_MULT: 0.30,
  NIGHT_MULT: 1.50,
  RAIN_MULT: 1.35,
  SNOW_MULT: 1.70,
  MAX_RATE: 0.032,
  MAX_INJURIES_PER_DAY: 2,
  MAX_SEVERE_PER_DAY: 1,
  MERCY_MS: 20 * 60000
});

export const HAZARDS = Object.freeze([
  { id: 'sprain', weight: 30, severity: 'light' },
  { id: 'cut', weight: 24, severity: 'light' },
  { id: 'tick', weight: 12, severity: 'light' },
  { id: 'branch', weight: 6, severity: 'severe' },
  { id: 'lost', weight: 17, severity: 'none' },
  { id: 'bog', weight: 11, severity: 'light' }
]);

export function hazardChance({ onPath, night, rain, snow }) {
  let p = FOREST_HAZARD.CORE_RATE;
  if (onPath) p *= FOREST_HAZARD.PATH_MULT;
  if (night) p *= FOREST_HAZARD.NIGHT_MULT;
  if (rain) p *= FOREST_HAZARD.RAIN_MULT;
  if (snow) p *= FOREST_HAZARD.SNOW_MULT;
  return Math.min(p, FOREST_HAZARD.MAX_RATE);
}
```

Wpięcie w pętlę: akumuluj czas marszu po lesie, co 60 s wykonaj jeden test PRNG, a po trafieniu wybierz zagrożenie wagowo. Wynik zapisz w istniejącym stanie członka rodziny jako `injury: { id, t, severity }`.

## 9. Testy

1. Na ścieżce szansa jest niższa niż w rdzeniu lasu.
2. Noc, deszcz i śnieg podnoszą szansę, ale nigdy powyżej 3,2%/min.
3. Po dwóch urazach w ciągu doby nie losuje się trzeci.
4. Konar pojawia się maksymalnie raz na dobę.
5. Skręcona kostka nie zużywa Leków i mija po odpoczynku.
6. Każdy uraz pozostawia tempo co najmniej 50% i pozwala dojść do schronienia.
7. Ten sam seed i ten sam czas marszu dają ten sam wynik losowania.
8. Karta zdarzenia nie pojawia się bez wcześniejszego sygnału ostrzegawczego.

## 10. Wnioski z innych gier

| Gra | Rozwiązanie | Co przejąć | Czego unikać |
|---|---|---|---|
| The Long Dark — skręcenia | Skręcona kostka blokuje bieg, nadgarstek blokuje wspinaczkę i broń; bandaż lub 2–4 h snu [web:3][web:7] | Czytelne ograniczenie czynności i odpoczynek jako realna droga leczenia | Częste losowe skręcenia podczas zwykłego marszu po nierównym terenie |
| The Long Dark — zakażenie | Rana daje Infection Risk; antiseptyk lub opatrunek zatrzymuje rozwój, zaniedbanie wymaga antybiotyku i 8 h snu [web:6] | Okno reakcji i progresja zamiast natychmiastowej śmierci | Karę za brak konkretnego przedmiotu, która kończy grę bez alternatywy |
| Green Hell — rany | Osobne stany ran, infekcji i pasożytów, leczenie zależne od przyczyny [web:14] | Wyraźny związek „przyczyna → objaw → leczenie” | Mikrozarządzanie ciałem i dziesiątki typów obrażeń |

Nasz las ma być bliżej The Long Dark niż Green Hell: mniej klikania, więcej decyzji i czytelnych konsekwencji.

## Otwarte decyzje

1. **Czy uraz w lesie może skończyć się śmiercią?**  
   Zalecenie: nie bezpośrednio. Tylko zaniedbane zakażenie lub ciężki uraz połączony z wychłodzeniem może doprowadzić do „Złego snu”. Samo skręcenie nigdy nie zabija.

2. **Czy skręcona kostka ma wymagać Leków?**  
   Zalecenie: nie. Odpoczynek i czas wystarczą; Leki zostają na zakażenia i urazy ciężkie.

3. **Czy kleszcz ma przenosić chorobę?**  
   Zalecenie: tak, ale jako jeden istniejący stan choroby po 12 h, z 15% szansą i pełną drogą leczenia odpoczynkiem oraz 1 Leki.

4. **Czy skrót przez las ma być automatyczny?**  
   Zalecenie: nie. Gracz wybiera wejście na ścieżkę lub w rdzeń; system pokazuje przewidywany zysk czasu i poziom ryzyka bez liczb.
