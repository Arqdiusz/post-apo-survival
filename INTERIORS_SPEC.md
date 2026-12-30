# Post-Apo Road Trip — Raport techniczny: wnętrza domu z lat 90.

**Skala:** 960×540 px, pixel art 1:1, kamera top-down ~80°, postać 4×8 px, kafelek bazowy 8×8 px.  
**Cel:** czytelny, pięciopokojowy dom wiejski z lat 90. oraz deterministyczne warianty wnętrz bez blokowania przejść.
## 1. Układ domu i ciąg komunikacyjny

### 1.1. Bryła i proporcje

Przyjmujemy rzut **432×256 px** (54×32 kafelki), czyli około 45% szerokości i 47% wysokości ekranu. Dom nie wypełnia całego kadru — zostaje miejsce na UI, podwórko i oddech kompozycyjny. Ściany mają **8 px** grubości, a południowa ścianka frontowa jest cieńsza wizualnie (4–6 px), zgodnie z rzutem ~80°.
Skrzydła mają po 176×256 px (po ~41% szerokości), a hall z łazienką 64×256 px (~15%). Pozostałe 16 px to ściany i zapas.
Hall jest **kręgosłupem** domu: prowadzi od drzwi wejściowych na południu do łazienki na północy. Wszystkie pozostałe pokoje otwierają się bezpośrednio na hall, więc nie trzeba przechodzić przez salon, by dostać się do kuchni lub sypialni.
### 1.2. Rzut schematyczny

```text
+----------------------+--------+----------------------+
|  SALON               | ŁAZIEN.|  SYPIALNIA RODZICÓW  |
|  176×128             | 64×64  |  176×128             |
|                      |        |                      |
|        D1            |   D5   |             D3       |
+----------+-----------+--------+-----------+----------+
|          |   HALL    |        |                      |
| KUCHNIA  |  64×192   |        |  POKÓJ DZIECKA       |
| 176×128  |           |        |  176×128             |
|     D2   |           |   D4   |                      |
+----------+-----+-----+--------+----------------------+
                 | WEJŚCIE |
                 +---------+
```
### 1.3. Drzwi i czytelność

- Drzwi wewnętrzne mają **16 px szerokości** (2 kafelki), czyli 2 szerokości postaci. To minimum czytelne przy 4×8 px.
- Przed każdymi drzwiami rezerwujemy **obszar 24×24 px** (3×3 kafelki) po obu stronach progu. Meble nie mogą wchodzić w ten obszar.
- Drzwi zewnętrzne: 24 px, osadzone centralnie w hallu, z progiem i cieniem 4 px.
- Nie stosujemy drzwi przesuwnych ani łuków — w mikro-skali liczy się kontrast prostokąta i wyraźny punkt wejścia.
- Każde pomieszczenie ma co najmniej **jeden pas ruchu 16 px** wzdłuż ściany z drzwiami. Dzięki temu postać nie „klei się” do mebli.

### 1.4. Proporcje pokoi

Salon i kuchnia mają po 176×128 px; mieszczą odpowiednio meblościankę z sofą oraz ciąg roboczy z kredensem i stołem. Łazienka 64×64 px mieści wannę 56×24 px, toaletę i umywalkę. Sypialnia 176×128 px pozostawia 32 px przejścia przy łóżku 48×64 px i szafie. Pokój dziecka ma miejsce na łóżko, biurko i skrzynię. Hall 64×192 px jest jednocześnie przedsionkiem.

## 2. Katalog mebli z lat 90.

Paleta: wyblakłe brązy, szarości i oliwka. Brak nasyconych kolorów; akcenty to rdza, krem i przygaszony błękit.

Kolory: ciemny brąz `#4A3B2E` (korpusy), średni brąz `#6B5A43` (podłogi), oliwka `#6F7355` (tapicerka), krem `#C9BFA4` (ceramika), szary `#8A806C` (ściany), rdza `#8A5A42` (dywan) i przygaszony błękit `#5F6F72` (łazienka).

### 2.1. Salon

| Mebel | Rozmiar | Kolor | Przeszukiwalny |
|---|---:|---|---|
| Meblościanka | 80×16 px | `#5A4938` + `#8A806C` | Tak — szuflady, bark |
| Telewizor CRT | 24×16 px | `#B7AB8B`, ekran `#3A3830` | Nie |
| Sofa | 48×20 px | `#6F7355` | Tak — pod poduszkami |
| Ława | 32×16 px | `#6B5A43` | Nie |
| Dywan | 64×40 px | `#8A5A42` | Nie |
| Kredens z witryną | 40×16 px | `#4A3B2E` | Tak — konserwy, bandaże |
| Fotel | 20×20 px | `#7A6A52` | Nie |

Meblościanka to ikona okresu — funkcjonalna, lecz często kojarzona z „złym gustem” lat 80. i 90. [web:8]. W grze warto ją pokazać jako długi, ciemny prostokąt z jasnymi witrynami, nie jako pojedynczy mebel.

### 2.2. Kuchnia

| Mebel | Rozmiar | Kolor | Przeszukiwalny |
|---|---:|---|---|
| Kredens kuchenny | 40×16 px | `#6B5A43` | Tak — woda, konserwy |
| Lodówka | 16×20 px | `#D8D2BF` | Tak — woda, jedzenie |
| Piec/kuchenka | 24×20 px | `#8A806C` | Tak — garnki, zapałki |
| Zlew | 24×16 px | `#B7AB8B` | Nie |
| Stół z ceratą | 40×32 px | `#6B5A43`, cerata `#7E8B76` | Tak — szuflada |
| Krzesło | 8×8 px | `#5A4938` | Nie |
| Szafka pod zlewem | 24×16 px | `#5A4938` | Tak — środki czystości |

### 2.3. Łazienka

| Mebel | Rozmiar | Kolor | Przeszukiwalny |
|---|---:|---|---|
| Wanna | 56×24 px | `#D8D2BF` | Tak — apteczka |
| Toaleta | 16×20 px | `#D8D2BF` | Nie |
| Umywalka | 20×14 px | `#C9BFA4` | Tak — szafka |
| Lustro | 20×8 px | `#5F6F72` | Nie |
| Półka na ręczniki | 24×8 px | `#6B5A43` | Tak — bandaże |
| Prania | 16×16 px | `#B7AB8B` | Nie |

### 2.4. Sypialnia rodziców

| Mebel | Rozmiar | Kolor | Przeszukiwalny |
|---|---:|---|---|
| Łóżko małżeńskie | 48×64 px | `#6F7355`, pościel `#C9BFA4` | Tak — pod łóżkiem |
| Szafa | 48×16 px | `#4A3B2E` | Tak — ubrania, bandaże |
| Komoda | 32×16 px | `#6B5A43` | Tak — dokumenty, baterie |
| Nocny stolik | 16×16 px | `#5A4938` | Tak — latarka |
| Lampka | 8×8 px | `#C9BFA4` | Nie |
| Dywan | 48×32 px | `#7A6A52` | Nie |

### 2.5. Pokój dziecka

| Mebel | Rozmiar | Kolor | Przeszukiwalny |
|---|---:|---|---|
| Łóżko piętrowe | 32×56 px | `#6B5A43`, `#7E8B76` | Tak — skrytka |
| Biurko | 32×16 px | `#6B5A43` | Tak — kredki, notes |
| Krzesło | 8×8 px | `#5A4938` | Nie |
| Skrzynia z zabawkami | 24×16 px | `#8A5A42` | Tak — konserwy, woda |
| Półka | 32×12 px | `#4A3B2E` | Tak — książki, bandaże |
| Plakat | 16×12 px | `#5F6F72` | Nie |
| Mały dywan | 32×24 px | `#7E8B76` | Nie |

### 2.6. Zasady lootu

Przeszukiwalne są meble z pojemnikiem: szuflady, szafki, skrytki i poduszki. Każdy mebel ma jeden rzut na seed i po otwarciu zmienia sprite. Loot: kuchnia — woda i konserwy; łazienka — bandaże i leki; sypialnia — latarka i baterie; pokój dziecka — konserwy i notes; salon — bandaże i konserwy. Duże meble wymagają czasu lub dwóch postaci.

## 3. Deterministyczny generator wariantów wnętrz

### 3.1. Założenia

Architektura jest stała: 5 pokoi + hall, drzwi w tych samych portach. Zmieniamy tylko **symetrię, przypisanie skrzydeł i zestawy mebli**. Dzięki temu nie trzeba generować ścian ani sprawdzać, czy dom się „domyka”.

Generator korzysta z własnego PRNG opartego na seedzie (mulberry32), więc ten sam seed zawsze daje ten sam układ — niezależnie od przeglądarki i platformy.

### 3.2. Warianty

```js
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function variantFor(seed) {
  const rnd = mulberry32(seed);
  const mirror = rnd() < 0.5;          // 0/1: lustrzane odbicie
  const swapWings = rnd() < 0.5;       // 0/1: zamiana skrzydeł
  const furnitureSet = Math.floor(rnd() * 3); // 0/1/2: zestaw mebli
  return { mirror, swapWings, furnitureSet };
}
```

Daje to **2×2×3 = 12** kombinacji, z których wybieramy 6 „ręcznie zatwierdzonych” przez filtr realizmu:

Z tego zbioru wybieramy sześć wariantów: bazowy; lustrzany; z zamianą skrzydeł; lustrzany z zamianą; bazowy z zestawem C; oraz lustrzany z zamianą i zestawem C. Daje to wyraźnie różne domy bez utraty czytelności.

W praktyce `seed % 6` wybiera wariant, a pozostałe losowania decydują o drobiazgach: dywanach, plakatach, ustawieniu krzeseł.

### 3.3. Gwarancja nieblokowania przejść

Stosujemy trzy warstwy zabezpieczeń:

1. **Strefy chronione.** Drzwi i podejścia do nich to prostokąty 24×24 px. Generator nie może postawić mebla, którego footprint nachodzi na strefę.
2. **Szkielet komunikacyjny.** Hall i pasy 16 px wzdłuż ścian są z góry zdefiniowane jako korytarze. Meble są lokowane wyłącznie w „wnękach” między korytarzami.
3. **Weryfikacja flood fill.** Po ustawieniu mebli rastrujemy kolizje do siatki 8×8 px i sprawdzamy, czy z drzwi wejściowych da się dojść do każdego pokoju. Jeśli nie — wariant jest odrzucany, a generator cofa się do układu bazowego.

Podejście „najpierw połącz, potem sprawdź flood filleem” jest standardem w generowaniu pomieszczeń; sam podział na pokoje nie wystarcza, bo krzesło w drzwiach potrafi zablokować poziom [web:5]. W naszym przypadku treść mebla jest znana z góry, więc test jest tani i deterministyczny.

### 3.4. Rozmieszczanie mebli

```js
function placeFurniture(room, items, rnd, occupied) {
  const placed = [];
  for (const item of items) {
    for (let tries = 0; tries < 40; tries++) {
      const x = room.x + 8 + Math.floor(rnd() * (room.w - item.w - 16) / 8) * 8;
      const y = room.y + 8 + Math.floor(rnd() * (room.h - item.h - 16) / 8) * 8;
      const box = { x, y, w: item.w, h: item.h };
      if (overlaps(box, occupied) || overlaps(box, room.protected)) continue;
      placed.push({ ...item, ...box });
      occupied.push(box);
      break;
    }
  }
  return placed;
}
```

- Meble „przyścienne” (meblościanka, szafa, kredens) mają preferowaną orientację i są dosuwane do ściany.
- Meble środkowe (stół, dywan, ława) mają większy margines i nie mogą przecinać osi drzwi.
- Maksymalnie **40 prób** na mebel; po przekroczeniu mebel jest pomijany, a nie stawiany „na siłę”.

### 3.5. Deterministyczność i zapis stanu

- Seed gospodarza: `houseSeed = hash(locationId, worldSeed)`.
- Każdy pokój ma własny `roomSeed = hash(houseSeed, roomId)`, więc zmiana jednego pokoju nie przestawia całego domu.
- Stan zapisujemy jako `{ locationId, seed, variantId, searched: [ids] }`.
- Po powrocie do domu odtwarzamy meble z tego samego seeda i nakładamy stan „przeszukane”.
- Brak zależności od czasu, kolejności klatek ani `Math.random()`.

### 3.6. Wydajność

- Dom to maksymalnie ~1 700 kafelków 8×8 px — jeden bufor tła i lista sprite'ów.
- Generator uruchamia się raz przy wejściu, nie co klatkę.
- Flood fill na siatce 54×32 to maksymalnie 1 728 komórek — koszt znikomy.
- Meble rysujemy w kolejności `y + h`, co daje poprawne nakładanie przy rzucie ~80°.

## Referencje

- SLYNYRD, *Pixelblog 35 — Top Down Interiors*: wnętrza jako tilemapa z osobnymi sprite'ami mebli [web:13].
- Coding Quests, *How to Guarantee Every Procedural Dungeon Room Is Reachable*: flood fill i kontrola propsów blokujących przejścia [web:5].
- GameDev StackExchange, *How to generate doorways procedurally...*: spójne porty drzwi po obu stronach i gwarancja dostępności [web:4].
- Allegro, *Meblościanka — kultowy mebel*: kontekst kulturowy meblościanki w polskich domach [web:8].
