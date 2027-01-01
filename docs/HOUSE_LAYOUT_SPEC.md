# HOUSE_LAYOUT_SPEC.md — Jak projektować domy i wnętrza

> Raport projektowy dla generatora w `post-apo-survival`. Nadrzędne są `docs/GAME_RULES.md` §3, `STYLE_GUIDE.md` i determinizm świata. Skala jest umowna: liczą się proporcje, nie metry.

## 1. Zasady prawdziwych domów

Dobry mały dom dzieli się na **strefę dzienną** (wejście, salon, kuchnia, spiżarnia) i **nocną** (sypialnie, łazienka). Strefy łączy krótki korytarz; im mniejszy dom, tym bardziej korytarz ustępuje przejściu przez salon. Salon jest sercem domu i największym pokojem, kuchnia drugim co do ważności, a łazienka i spiżarnia są celowo małe.

Kuchnia i łazienka powinny dzielić **mokrą ścianę** — wspólny pion wodno-kanalizacyjny — ale nie wspólne drzwi. To obniża koszt instalacji i jest standardem w małych domach. Łazienka otwiera się na korytarz, nie na kuchnię ani salon. Wejście prowadzi do hallu lub bezpośrednio do salonu; nigdy przez sypialnię.

Światło idzie od strony publicznej: salon i kuchnia dostają najwięcej okien, sypialnie po jednym, łazienka małe i wysokie, spiżarnia żadnego. Korytarz może mieć okno tylko na końcu. Dom parterowy z 3 sypialniami praktycznie wymaga hallu; chatka i shotgun mogą go nie mieć.

**Źródła:** zasada stref i mokrej ściany — [Houseyog: Wet Walls](https://www.houseyog.com/blog/wet-walls-house-design/), [Archithaus: circulation](https://archithaus.com/building-layout/building-layout-design-principles-for-circulation-access-and-flexibility/); bungalow i hall — [Plan7Architect](https://plan7architect.com/bungalow-house-definition-pros-cons-key-features-ai1/); shotgun bez korytarza — [Wikipedia](https://en.wikipedia.org/wiki/Shotgun_house); Queenslander z centralnym holem — [Uperplans](https://uperplans.com/queenslander-style-house-floor-plans/); dogtrot — [Wikipedia](https://en.wikipedia.org/wiki/Dogtrot_house); ranch — [Houseplans.net](https://www.houseplans.net/ranch-house-plans/).

## 2. Udziały pokoi

Udziały dotyczą **powierzchni netto między ścianami** i sumują się do 100%. W grze liczymy piksele, nie metry; poniższe metry służą tylko jako punkt odniesienia.

| Pokój | Typowo m² | Typowy udział | Chatka min–max | Zwykły min–max | Długi min–max | Proporcje boków | Okna |
|---|---:|---:|---:|---:|---:|---|---:|
| Salon | 16–24 | 22–28% | — | 22–30% | 18–24% | 1:1–1.6 | 2 |
| Kuchnia | 9–14 | 12–16% | — | 12–18% | 11–16% | 1:1–1.8 | 1 |
| Sypialnia rodziców | 11–16 | 13–17% | — | 13–18% | 12–17% | 1:1–1.5 | 1 |
| Pokój dziecka | 9–12 | 9–12% | — | 9–14% | 9–14% | 1:1–1.4 | 1 |
| Łazienka | 4–7 | 5–8% | — | 5–9% | 4–8% | 1:1–1.8 | 1 małe |
| Korytarz | 4–8 | 6–10% | — | 7–12% | 8–14% | 1:3–1:6 | 0–1 |
| Spiżarnia | 2–4 | 2–4% | 0–8% | 2–5% | 2–5% | 1:1–2 | 0 |
| Gabinet | 6–10 | 6–9% | — | 0–8% | 5–9% | 1:1–1.5 | 1 |
| Izba (chatka) | 25–40 | 75–100% | 82–100% | — | — | 1:1–1.6 | 2 |

**Twarde limity generatora:** łazienka 4–10% (nigdy >12%), spiżarnia 2–5%, korytarz 7–14%, salon 18–30%, kuchnia 11–20%. Chatka ma jedną izbę; opcjonalnie wąska spiżarnia w dobudówce, bez osobnej łazienki (wychodek poza bryłą). Długi dom może mieć drugi pokój dziecka zamiast gabinetu, ale nie więcej niż 2 pokoje dziecięce.

## 3. Sąsiedztwo i drzwi

| Para | Wspólne drzwi | Uwaga |
|---|---|---|
| Hall — salon | muszą | Główne wejście do strefy dziennej |
| Hall — kuchnia | mogą | Kuchnia nie musi być otwarta na salon |
| Hall — sypialnie | muszą | Każda sypialnia przy hallu, gdy hall istnieje |
| Hall — łazienka | muszą | Jedyne dopuszczalne wejście do łazienki |
| Hall — spiżarnia | mogą | Alternatywa: wejście z kuchni |
| Salon — kuchnia | mogą | Tylko w małych domach i shotgunie |
| Salon — sypialnia | mogą | Tylko chatka, bungalow bez hallu, maks. 1 sypialnia |
| Salon — łazienka | **nie** | Łazienka nie może być widoczna z kanapy |
| Kuchnia — łazienka | **nie** | Mokra ściana tak, drzwi nie |
| Kuchnia — spiżarnia | mogą | Preferowane, krótka droga po zapasy |
| Sypialnia — sypialnia | **nie** | Dziecko nie przechodzi przez cudzą sypialnię |
| Sypialnia — łazienka | **nie** | Brak en-suite w tej skali |
| Spiżarnia — łazienka | **nie** | |
| Pokój dziecka — gabinet | mogą | Tylko przez hall, nie bezpośrednio |

**Kiedy hall:** obowiązkowy w zwykłym i długim domu, gdy są co najmniej 2 sypialnie albo łazienka nie sąsiaduje z salonem. W chatce i shotgunie wystarcza przejście przez izbę/salon, ale wtedy łazienka musi leżeć przy wejściu. Drzwi zewnętrzne tylko przez hall lub salon.

## 4. Typy domów

| Typ | Schemat | Bryła | Wnętrze |
|---|---|---|---|
| Shotgun | `[salon][syp][kuch]` | wąski, długi, dach dwuspadowy | brak hallu, pokoje w amfiladzie |
| Camelback | `[salon][syp][kuch]` + piętro z tyłu | długi, piętro cofnięte | parter jak shotgun, na górze 1–2 sypialnie |
| Dogtrot | `[izba]::przejście::[kuchnia]` | dwie bryły pod jednym dachem | otwarty korytarz/breezeway dzieli strefy |
| Ranch | `[salon][kuch][hall][syp][syp]` | długi, niski, szeroki | otwarty salon z kuchnią, sypialnie w wiązce |
| Bungalow | `[ganek][salon][hall][syp][łazienka]` | parterowy, niski dach, duży ganek | krótki hall, ciemniejsza strefa nocna |
| Farmhouse / I-house | `[salon][hall][kuchnia]` + piętro | dwukondygnacyjny, symetryczny | centralny hall, po bokach pokoje dzienne |
| Queenslander | `[weranda][salon][hall][syp]` | na palach, weranda 2–3 strony | centralny hall od wejścia do tyłu |
| Hall-and-parlor | `[salon][hall][kuchnia][syp]` | mały, parterowy | hall ważniejszy niż salon, 2–3 pokoje |
| Stumped cottage | `[ganek][izba][syp]` | mały, na niskich palach | jedna izba z kuchnią, sypialnia w tyle |

## 5. Meble

| Pokój | Reguły |
|---|---|
| Salon | Sofa pod ścianą naprzeciw TV/meblościanki; ława 35–45 cm przed sofą; fotel domyka układ; dywan pod ławą; przejście 70–90 cm. |
| Kuchnia | Lodówka–zlew–kuchenka w rzędzie na mokrej ścianie; stół po przeciwnej stronie; krzesła dostępne z 3 stron; blat i przejście min. 70 cm. |
| Sypialnia | Łóżko zagłówkiem do ściany, dostęp z 2 stron; szafa na ścianie bez okna; stolik przy łóżku; komoda naprzeciw łóżka, nie przed drzwiami. |
| Pokój dziecka | Łóżko pod ścianą, biurko przy oknie, półka nad biurkiem, skrzynia z zabawkami pod przeciwległą ścianą; podłoga na środku wolna. |
| Łazienka | Wanna wzdłuż ściany, umywalka przy drzwiach, toaleta obok, półka na ręczniki naprzeciw wanny; min. 60 cm przed umywalką. |
| Korytarz | Tylko komoda, wieszak i chodnik; nic nie zwęża przejścia poniżej 70 cm; drzwi otwierają się na ścianę, nie na środek. |
| Spiżarnia | Regały wzdłuż 2 ścian, skrzynia pod regałem, wolne wejście; żadnego mebla na środku. |
| Gabinet | Biurko przy oknie lub pod ścianą, krzesło tyłem do pokoju, regał naprzeciw biurka; 80 cm za krzesłem. |

**Błędy maszyny:** meble w równej linii bez odstępów; łóżko zastawione szafą; stół przy samych drzwiach; dywan wchodzący pod drzwi; wolna ściana bez powodu; wszystkie pokoje z identycznym rytmem; mebel do przeszukania w rogu bez dostępu; okno zasłonięte szafą; łazienka większa od kuchni.

## 6. Bryła zdradza wnętrze

**Zawsze się zgadza:** liczba okien na elewacji odpowiada pokojom od tej strony; komin leży nad kuchnią lub piecem; ganek jest przed drzwiami; dobudówka ma własne okno i wejście z jednego pokoju; piętro ma okna tylko nad pomieszczeniami piętra.

**Może się rozjechać:** kształt dachu, szerokość ganku, kolor okien, faktura ścian, rozmiar okna w pokoju gospodarczym. Gracz nie liczy cegieł — sprawdza, czy dom „ma sens” z zewnątrz.

## 7. Powtarzalność

Cel: **żaden dokładny układ nie powtarza się w 4 kolejnych domach**, ten sam typ bryły maks. 2 razy pod rząd. 9 archetypów × 3 warianty mebli × lustro daje ponad 50 czytelnych odmian.

- **Project Zomboid:** ręczne mapy, ale łup zależy od `roomDef` (salon, kuchnia, sypialnia). Nauczka: semantyka pokoju steruje zawartością, nie sam kształt. [PZwiki](https://pzwiki.net/wiki/Room_definitions_and_item_spawns)
- **Unexplored:** cykliczny graf + symbole nieterminalne; najpierw topologia, potem wypełnienie. Nauczka: najpierw graf sąsiedztwa i role, na końcu meble. [BorisTheBrave](https://www.boristhebrave.com/2021/04/10/dungeon-generation-in-unexplored/)
- **RimWorld:** osady składane z prefabrykatów i pokoi o roli; wnętrze oceniane przez funkcję. Nauczka: kilka sprawdzonych modułów + wariacje bije losowy plan. [RimWorld Wiki](https://rimworldwiki.com/wiki/Colony_Building_Guide)

## 8. Ślady domowników

| Domownik | 3 znaki z mebli i przedmiotów |
|---|---|
| Starsi państwo | Dwa fotele przy oknie; półka z lekarstwami i radiem; serweta i ramka na komodzie. |
| Młoda rodzina | Skrzynia z zabawkami; niski stołek przy stole; plakat i małe łóżko w pokoju dziecka. |
| Mechanik / rolnik | Warsztat w piwnicy; skrzynka narzędzi przy drzwiach; kalendarz i zużyte buty w korytarzu. |
| Nauczyciel / urzędnik | Regał z książkami; biurko z maszyną do pisania; stos gazet przy fotelu. |
| Rodzina z nastolatkiem | Zamknięte drzwi pokoju; plakaty; radio i kasety na półce. |
| Dom letników | Koce na sofie; walizka w szafie; stare zdjęcia i muszle na komodzie. |

## 9. Czego nie robimy

- **Open plan** — w tej skali gubi role i światło.
- **Łazienka en-suite** — nie pasuje do wiejskiego domu i komplikuje graf.
- **Wszystkie drzwi z salonu** — salon staje się korytarzem.
- **Losowe meble bez roli** — pierwszy znak, że dom ułożyła maszyna.
- **Symetria showroomu** — prawdziwe domy są asymetryczne i lekko „krzywe”.

## Wdrożenie

1. **Udziały i limity pokoi** — najpierw łazienka ≤10%, hall 7–14%, salon 18–30%; poprawić `interiorPlan.js`.
2. **Graf sąsiedztwa i hall** — dodać reguły „musi/może/nie”, wymusić hall w zwykłym i długim domu.
3. **Profile typów domów** — 9 archetypów, dobór po bryle i seedzie, bez powtórki w 4 domach.
4. **Ślady domowników** — 6 zestawów po 3 meble/przedmioty, bez nowych zasobów.

```js
function planHouse(seed, shell) {
  const rnd = mulberry32(seed);
  const type = pickType(shell, rnd);           // shotgun, ranch, bungalow...
  const shares = SHARES[type];                  // sumują się do 100
  const rooms = splitByShares(shell, shares, rnd);
  assignRoles(rooms, type);                     // salon, kuchnia, łazienka...
  enforceLimits(rooms);                         // łazienka <= 10%, salon >= 18%
  const graph = buildAdjacency(rooms, type);    // hall wymagany, jeśli 2+ sypialnie
  const doors = placeDoors(graph, rooms);
  const windows = placeWindows(rooms, shell);   // elewacja = wnętrze
  return furnish(rooms, doors, windows, rnd);   // meble wg ról
}
```

## Testy automatyczne

1. Łazienka nigdy nie przekracza 12% domu.
2. Salon jest większy od kuchni i od każdej sypialni.
3. Każdy pokój osiągalny z wejścia.
4. Łazienka nie ma drzwi do kuchni ani salonu.
5. Przy 2+ sypialniach istnieje hall.
6. Każdy mebel do przeszukania ma dostęp z co najmniej jednej strony.
7. Liczba okien na elewacji zgadza się z pokojami.
8. Ten sam seed daje identyczny plan; inny seed zmienia typ lub układ.

## Decyzje dla autora

1. **Hall w chatce?** Rekomendacja: nie, została jedna izba; hall tylko w zwykłym i długim.
2. **Limit łazienki:** 10% miękko, 12% twardo. Rekomendacja: 10/12.
3. **Powtórki:** zakaz dokładnego planu w 4 domach. Rekomendacja: 4 domy, max. 2 te same bryły pod rząd.
