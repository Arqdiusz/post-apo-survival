# MANAGEMENT_PANEL_SPEC — lekki panel zarządzania rodziną

> Raport Perplexity z 2026-12-31, zapisany bez zmian w treści. To propozycja: różnice wobec kodu i decyzji Arka są w `docs/WORLD_V2_ROADMAP.md` §4.6.

**Projekt:** Post-Apo Road Trip  
**Wersja:** 1.0  
**Zakres:** przebudowa panelu „Plecak” w panel „Rodzina”; wejście, zakładki, Postój, Zasoby, status rodziny, dostępność  
**Technologia:** HTML5 Canvas 2D + DOM, czyste ES6, logical 960×540, pixel art 1:1

> Dokument nie zmienia kanonu świata ani otwartych decyzji fabularnych. Rozwija wyłącznie warstwę UI opisaną w `docs/UI_CONTROLS_SPEC.md`.

---

## 1. Decyzja nadrzędna

Panel przestaje być „plecakiem”, a staje się spokojnym ekranem zarządzania rodziną. Nazwa: **Rodzina**. Ikona: prosty dom 16×16 z małym sercem w środku, rysowany w palecie `STYLE_GUIDE.md`, bez cienia i bez animacji poza zmianą koloru obrysu.

Panel ma **dwie zakładki**:

1. **Rodzina** — status ogólny, trzy osoby, odpoczynek, gotowanie Matki, narzędzia Ojca.
2. **Zasoby** — sześć pul, udźwig, opisy po kliknięciu, zostawianie nadmiaru oraz zwinięta **Kronika**.

Zakładka **Postój zostaje wchłonięta przez Rodzinę**. Zakładka **Kronika przestaje być osobnym tabem** i staje się zwijaną sekcją na dole Zasobów. Dzięki temu gracz ma dwa miejsca zamiast czterech i maksymalnie dwa tapnięcia do każdej akcji.

Kolejność w sekcji Postój jest stała i zgodna z decyzją autora:

1. Odpoczynek.
2. Gotowanie Matki.
3. Ojciec — siekiera, latarka, pochodnia.

---

## 2. Wejście do panelu

### 2.1 Porównanie trzech wariantów

| Wariant | Zasięg kciuka w pionie | Odkrywalność | Minimalizm | Ryzyko |
|---|---|---|---|---|
| A. Ikona 44×44 przy prawym końcu paska zasobów | Słaby — górna krawędź, poza strefą 35–40% | Dobra, widoczna stale | Średni — dodatkowa ikona | Mały cel na tle liczb; trzeba uważać, by nie otwierać panelu przypadkiem |
| B. Ikona u góry przy menu ☰ | Słaby — prawy górny róg jest najtrudniejszy dla kciuka | Średnia, konkuruje z menu | Słaby — dwa podobne przyciski obok siebie | Mylenie menu z rodziną; większy tłok w narożniku |
| C. Kliknięcie całego paska zasobów | Słaby zasięg, ale bardzo duży cel | Najwyższa — pasek jest zawsze widoczny | Najwyższy — zero nowych przycisków | Trzeba jasno oznaczyć, że pasek jest klikalny |

### 2.2 Zalecenie: wariant C

Rekomendacja: **cały pasek zasobów jest wejściem do panelu „Rodzina”**, z dyskretnym domkiem 16×16 na lewym końcu i etykietą dostępności „Otwórz panel rodziny”. Wysokość celu dotykowego: **48 px** na telefonie i **44 px** na desktopie. Pasek zachowuje dotychczasowy wygląd, ale dostaje stały, bardzo subtelny stan `:active` — obrys `#b89a62` na 120 ms.

To rozwiązanie wygrywa, bo nie dodaje przycisku obok akcji, nie zaśmieca rogu z menu i wykorzystuje element już obecny na ekranie. Słaby zasięg kciuka łagodzimy trzema rzeczami:

- gest przeciągnięcia od górnej krawędzi w dół otwiera ten sam panel,
- `Tab` na komputerze,
- panel jest rzadką czynnością, nie akcją walki, więc nie musi być pod kciukiem tak jak przycisk `[E]`.

Przycisk akcji zostaje **sam po prawej** i ma stałą szerokość. Nie dokładamy obok niego żadnej ikony panelu.

### 2.3 Stan wizualny

- Pasek zasobów: tło bez zmian, ikona domu `#b89a62`, brak podpisu na telefonie.
- Desktop: po najechaniu na pasek pojawia się krótki tooltip „Rodzina — Tab”.
- Panel otwarty: pasek przyciemniony do 70%, ale nadal widoczny nad szufladą.
- Zamknięcie: `Esc`, `Tab`, tap w tło, przycisk „Zamknij” 44×44.

---

## 3. Układ panelu

### 3.1 Telefon 412×839 px, pion

Panel jest dolną szufladą zajmującą **80% wysokości** ekranu. Górne 20% pozostaje przyciemnionym kadrem gry, żeby gracz nie tracił kontaktu ze światem.

```text
┌──────────────────────────────────────┐ 412 px
│ świat gry, przyciemniony 20%         │
├──────────────────────────────────────┤ y=168
│ HEADER 48 px                         │
│ [dom] Rodzina              [Zamknij] │
├──────────────────────────────────────┤
│ TABY 44 px                           │
│ [ Rodzina 194 ] [ Zasoby 194 ]       │
├──────────────────────────────────────┤
│ BODY 535 px, padding 12 px, scroll   │
│                                      │
│ STATUS 56 px                         │
│ „Jesteśmy zmęczeni”                  │
│                                      │
│ CZŁOWIEK 48 px                       │
│ Ojciec — zmęczony, siekiera stępiona │
│ CZŁOWIEK 48 px                       │
│ Matka — spokojna, czyta pogodę       │
│ CZŁOWIEK 48 px                       │
│ Dziecko — zmarznięte                 │
│                                      │
│ POSTÓJ 20 px                         │
│ [Odpocznij]                  48 px   │
│ [Ugotuj rosół]               48 px   │
│                                      │
│ OJCIEC 20 px                         │
│ Siekiera   ostra      [Napraw] 48 px │
│ Latarka    słabnie    [Włącz]  48 px │
│ Pochodnia  zgaszona   [Rozpal] 48 px │
└──────────────────────────────────────┘
```

Wymiary:

- Szerokość treści: 388 px (412 − 2×12).
- Karta statusu: 388×56 px.
- Wiersz członka rodziny: 388×48 px, odstęp 4 px.
- Wiersz akcji i narzędzia: 388×48 px, przycisk akcji po prawej 96×44 px.
- Sekcja przewijana niezależnie od headeru i tabów.
- Przy 200% powiększenia tekstu wiersze rosną do 64 px i całość się przewija; nic nie jest przycinane.

### 3.2 Komputer 1280×720 px

Panel jest prawą szufladą **400 px**, pełna wysokość, świat odsłonięty po lewej.

```text
┌───────────────────────────────┬──────────────┐
│ świat 880 px                  │ PANEL 400 px │
│                               │ HEADER 56    │
│                               │ TABY 44      │
│                               │ BODY 620     │
│                               │              │
│                               │ STATUS 56    │
│                               │ 3×48 osoby   │
│                               │ POSTÓJ       │
│                               │ 3×48 akcje   │
│                               │ OJCIEC       │
│                               │ 3×48 narzędzia│
└───────────────────────────────┴──────────────┘
```

Wymiary:

- Panel: 400×720 px, tło `#1a1a1a` z 92% kryciem, ramka `#3b352d`.
- Treść: 368 px (400 − 2×16).
- Wiersze: 368×48 px.
- Zasoby w desktopie: siatka 2 kolumny × 3 wiersze, kafelek 176×68 px, odstęp 8 px.
- Panel nie zasłania przycisku akcji ani joysticka, bo na desktopie controls są poza szufladą.

### 3.3 Zakładka Zasoby — oba układy

Telefon 412×839:

```text
┌──────────────────────────────────────┐
│ UDŹWIG 40 px                         │
│ 11,1 / 57 kg · komfort               │
├──────────────────────────────────────┤
│ [Jedzenie 116×64] [Woda] [Opał]      │
│ [Leki]            [Paliwo] [Części]  │
├──────────────────────────────────────┤
│ OPIS 64 px — tylko po kliknięciu     │
│ Woda: 0,75 kg za porcję.             │
│ [Zostaw 1]                    44 px  │
├──────────────────────────────────────┤
│ ▸ Kronika — 6 ostatnich wpisów 44 px │
└──────────────────────────────────────┘
```

Desktop 1280×720:

```text
┌──────────────────────────────────────┐
│ UDŹWIG 40 px                         │
│ 11,1 / 57 kg · komfort               │
├──────────────────────────────────────┤
│ [Jedzenie 176×68] [Woda 176×68]      │
│ [Opał]            [Leki]             │
│ [Paliwo]          [Części]           │
├──────────────────────────────────────┤
│ OPIS 64 px — tylko po kliknięciu     │
│ [Zostaw 1]                    44 px  │
├──────────────────────────────────────┤
│ ▸ Kronika — 6 ostatnich wpisów 44 px │
└──────────────────────────────────────┘
```

---

## 4. Narzędzia Ojca — jeden wiersz na narzędzie

Zasada: **nazwa, stan słowny i jedna akcja są zawsze widoczne**. Szczegóły pojawiają się dopiero po kliknięciu wiersza. Brak ikony „i”, brak drugiego panelu i brak pasków.

| Narzędzie | Zawsze widoczne | Po kliknięciu | Akcja |
|---|---|---|---|
| Siekiera | „Siekiera”, stan: ostra / stępiona / zniszczona | „Rąbanie męczy Ojca. Naprawa: 1 Część.” | `[Napraw]` tylko gdy nie jest ostra |
| Latarka | „Latarka”, stan: pełna / słabnie / migocze / pusta | „Świeci w kierunku ruchu. Doładowanie: 1 Część = +30%.” | `[Włącz]` / `[Wyłącz]`; `[Doładuj]` gdy nie pełna |
| Pochodnia | „Pochodnia”, stan: zgaszona / płonie 1,5 h | „Daje ciepło w promieniu 70 px. Gaśnie w ulewie.” | `[Rozpal 1 Opał]` |

Wiersz ma 48 px wysokości. Nazwa 15 px, stan 14 px w kolorze `#a89b88`. Akcja ma 96×44 px i stałą szerokość, żeby sąsiednie wiersze nie skakały. Stan nigdy nie jest przekazywany tylko kolorem — zmienia się też słowo i ikona.

Kolejność jest stała: **siekiera → latarka → pochodnia**, wewnątrz grupy „Ojciec”, po odpoczynku i gotowaniu.

---

## 5. Zasoby

### 5.1 Kafelek

- Telefon: **116×64 px**, siatka 3 kolumny, odstęp 8 px.
- Desktop: **176×68 px**, siatka 2 kolumny, odstęp 8 px.
- Zawartość: ikona 14×14 px, nazwa 14 px, liczba 18 px.
- Brak opisu na kafelku. Brak ikony „i”. Brak pasków i procentów.
- Kafelek jest przyciskiem z `aria-pressed`; aktywny dostaje obrys `#b89a62` 2 px.

### 5.2 Opis po kliknięciu

Opis pojawia się w jednym, stałym pasku pod siatką — **nie jako modal i nie jako tooltip**. Wysokość 64 px. Jedno kliknięcie otwiera, drugie zamyka, kliknięcie innego kafelka podmienia treść. Na raz otwarty jest tylko jeden opis.

Treść opisu:

- nazwa zasobu,
- jedna krótka linia zastosowania,
- waga jednej jednostki,
- przycisk `[Zostaw 1]` 44×44 px, jeśli stan > 0.

Przykład: „Woda — do picia i gotowania. 1 porcja waży 0,75 kg.”

### 5.3 Wyrzucanie nadmiaru

Nie ma osobnego menu wyrzucania, przeciągania ani kosza. `[Zostaw 1]` zostawia jedną jednostkę w `droppedPile` bieżącej lokacji. Kolejne tapnięcia powtarzają akcję. Po zostawieniu HUD pokazuje krótki dymek: „Zostawiono 1 Woda (0,75 kg)”. Limit stosu na ziemi: 24 jednostki łącznie.

### 5.4 Udźwig

Udźwig jest **miękki**: przeciążenie nigdy nie blokuje podnoszenia, tylko spowalnia rodzinę i przyspiesza zmęczenie. Panel pokazuje wyłącznie:

- sumę kg i pojemność rodziny,
- jeden z trzech stanów: `komfort`, `ciężki plecak`, `przeciążeni`,
- krótkie zdanie przy przeciążeniu: „Za dużo. Trzeba coś zostawić.”

Bez paska postępu i bez procentów. Wartości wynikają z `docs/VISIBILITY_CARRY_SPEC.md`: wagi 0,40 / 0,75 / 1,20 / 0,10 / 1,50 / 0,50 kg oraz nośność 32 + 18 + 7 kg.

---

## 6. Ogólny status rodziny

### 6.1 Skąd go liczyć

Status jest **pochodną**, nie kolejnym statem. Liczymy go z ukrytych potrzeb 0–100, morale i choroby:

```js
function memberCondition(m) {
  return Math.min(
    m.water,
    m.food,
    m.warmth,
    m.health,
    100 - m.fatigue,
    m.morale
  );
}

function familyCondition(family) {
  return Math.min(
    memberCondition(family.father),
    memberCondition(family.mother),
    memberCondition(family.child)
  );
}
```

Rodzina jest tak silna jak najsłabsze ogniwo. Dlatego status nie ukrywa chorego Dziecka pod dobrym średnim wynikiem Ojca.

Choroba obniża status o jeden poziom, gdy ktoś jest w fazie pełnych objawów. Ciężka choroba lub `forcedRest` ustawia co najmniej **Kryzys**.

### 6.2 Pięć poziomów słownych

| Poziom | Zakres ukryty | Tekst w panelu | Znaczenie |
|---|---:|---|---|
| 0 | 60–100 | „Spokój” | Nikt nie jest w złym stanie |
| 1 | 40–59 | „Zmęczenie” | Ktoś wymaga odpoczynku lub ciepła |
| 2 | 25–39 | „Napięcie” | Widoczne osłabienie, trzeba działać |
| 3 | 10–24 | „Kryzys” | Ktoś jest blisko załamania |
| 4 | 0–9 | „Załamanie” | Konieczny natychmiastowy postój |

Bez pasków HP, bez procentów i bez liczb w UI. Poziom zmienia wyłącznie tekst, ikonę i ton dymku.

### 6.3 Kiedy ostrzega

- Przy przejściu na **Napięcie**: jeden dymek, np. „Matka: trzeba się zatrzymać.”
- Przy przejściu na **Kryzys**: dymek + delikatne pulsowanie statusu 1,0→1,03× przez 600 ms.
- Przy **Załamaniu**: dymek i podświetlenie przycisku „Odpocznij”.
- Ostrzeżenie pojawia się tylko przy pogorszeniu poziomu, nie co klatkę. Minimalny odstęp: 90 s.
- Kolor nigdy nie jest jedynym nośnikiem: zmienia się też słowo i kształt ikony.

### 6.4 Wpływ na rozgrywkę

W v1 status **nie dodaje nowej kary**. Jest tylko czytelnym podsumowaniem istniejących potrzeb, chorób i morale. To ważne, żeby gracz nie był karany dwa razy za ten sam głód czy zmęczenie. Status wpływa wyłącznie na:

- treść dymków i dialogów,
- podpowiedź „Odpocznij”,
- kolejność priorytetów w panelu (sekcja Postój przewija się na górę przy Kryzysie).

Głębsze modyfikatory można dodać później, ale dopiero po playteście.

---

## 7. Dostępność

- Minimalne pole dotyku: **44×44 px** na desktopie, **48×48 px** na telefonie. Odstęp między celami: min. 8 px.
- Czcionka: minimum 14 px dla tekstu pomocniczego, 15–16 px dla treści, 18 px dla liczb zasobów. Nie schodzimy poniżej 13 px nigdzie.
- Kontrast: min. 4,5:1 dla tekstu zwykłego i 3:1 dla dużych napisów. Nie używamy szarości `#7d756b` do informacji krytycznych.
- Fokus widoczny: 2 px `#b89a62`, zawsze widoczny przy nawigacji klawiaturą.
- Klawiatura: `Tab` otwiera panel, strzałki przełączają zakładki, `Tab`/`Shift+Tab` chodzą po elementach, `Enter`/`Space` aktywują, `Esc` zamyka i wraca fokus do canvasa.
- `role="dialog"`, `aria-modal="true"`, `aria-label` dla ikon, `aria-live="polite"` tylko dla statusu i dymków.
- Panel respektuje `prefers-reduced-motion`: animacja 180 ms zamienia się w natychmiastowe pojawienie.
- Obsługa powiększenia tekstu 200% bez utraty funkcji; treść się przewija, nic nie jest ucinane.
- Nie blokujemy przewijania strony ani nie wymuszamy orientacji poziomej.

---

## 8. Wnioski z podobnych gier

| Gra / źródło | Co zrobili dobrze | Co przejmujemy | Czego unikamy |
|---|---|---|---|
| The Long Dark — HUD | Minimalizm, ikony zamiast tekstu, komunikaty blisko zmian w ekwipunku | Dyskretny HUD i krótkie, kontekstowe komunikaty | Zbyt wielu małych ikon bez etykiet |
| Survival horror inventory | Mało slotów, widoczny limit, stany slotów | Czytelny limit udźwigu i jedna akcja na zasób | Tetrisa, przeciągania i układania przedmiotów |
| Mobile game controls | Kciuk odpoczywa w dolnej części ekranu | Dolna szuflada i duże cele dotykowe | Przycisków w górnych narożnikach jako głównych akcji |
| Game UI accessibility | Safe area, skalowanie tekstu, kontrast, testy na małych ekranach | 44/48 px, kontrast, focus, 200% tekstu | Polegania wyłącznie na kolorze |
| Inventory management discussions | Mniej klikania i mniej organizowania | Dwie zakładki, opis po kliknięciu, „Zostaw 1” | Ciężkich menu i wielopoziomowych podmenu |

Źródła:

- [The Long Dark: Survival game HUD UI](https://www.gamedeveloper.com/design/long-dark-survival-game-hud-ui)
- [Survival Horror UI: Inventory, Health and Save Screen Design](https://gridwright.store/blog/survival-horror-game-ui-design)
- [Mobile game controls fail in the margins](https://dev.to/leo_wong_12555ba8c901c8ce/mobile-game-controls-fail-in-the-margins-not-the-input-mapping-5a32)
- [UI and UX in Games: Building Menus, HUDs, and Feedback Systems](https://respawn.outlookindia.com/amp/story/gaming/gaming-guides/ui-and-ux-in-games-building-menus-huds-and-feedback-systems)
- [Inventory Management in Survival/Crafting Games](https://www.reddit.com/r/gamedesign/comments/1r16qni/inventory_management_in_survivalcrafting_games/)

---

## 9. Najmniejszy pierwszy krok wdrożenia

Dodać wyłącznie **czystą funkcję `getFamilyStatus(family)`** w `js/family.js` lub nowym `js/familyStatus.js` oraz jedną linię statusu 56 px nad zakładkami w istniejącym panelu. Bez zmiany układu zakładek, bez przenoszenia Postoju i bez ruszania zasobów.

Zakres commita:

1. Stałe progów 60 / 40 / 25 / 10.
2. `memberCondition()` i `familyCondition()`.
3. Mapowanie na pięć tekstów.
4. Render tekstu w panelu i `aria-live`.
5. Testy jednostkowe dla granic i histerezy 3 punktów.

Dopiero po sprawdzeniu statusu przenosimy Postój do zakładki Rodzina i scalmy Kronikę z Zasobami.

---

## 10. Testy akceptacyjne

1. Na 412×839 pasek zasobów otwiera panel po tapnięciu w dowolnym miejscu; przycisk akcji pozostaje sam po prawej i nie zmienia szerokości.
2. `Tab` otwiera panel, `Esc` zamyka, fokus wraca do canvasa; nawigacja strzałkami przełącza dwie zakładki.
3. W Postoju kolejność to zawsze: odpoczynek, gotowanie Matki, Ojciec (siekiera, latarka, pochodnia).
4. Kliknięcie zasobu pokazuje dokładnie jeden opis pod siatką; drugie kliknięcie zamyka; brak ikony „i”.
5. `[Zostaw 1]` zmniejsza zasób o 1, aktualizuje kg i pokazuje dymek; nie otwiera modala.
6. Status pokazuje wyłącznie słowo i ikonę, nigdy procent ani pasek; przy pogorszeniu pojawia się jeden dymek, nie seria.
7. Wszystkie cele dotykowe mają min. 44×44 px, a przy 200% tekstu treść się przewija bez ucinania.
8. Na 1280×720 panel ma 400 px, świat pozostaje widoczny, a zasoby układają się w dwie kolumny.

---

## 11. Otwarte decyzje

1. **Nazwa panelu: „Rodzina” czy „Plecak”?**  
   Zalecenie: „Rodzina”. Panel nie jest już ekwipunkiem, tylko miejscem decyzji o ludziach i zasobach.

2. **Czy status ma karać mechanicznie?**  
   Zalecenie: nie w v1. Ma być pochodną potrzeb i chorób, bez dodatkowego mnożnika. Inaczej gracz dostaje podwójną karę.

3. **Czy Kronika zostaje osobną zakładką?**  
   Zalecenie: nie. Zwinięta sekcja na dole Zasobów, maks. 6 ostatnich wpisów.

4. **Czy dopuścić przeciąganie zasobów?**  
   Zalecenie: nie. Jedna akcja `[Zostaw 1]` i jeden stos na lokację są wystarczające i bezpieczniejsze na telefonie.
