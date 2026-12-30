# STYLE_GUIDE — Styl wizualny i zasady tworzenia mapy

## 1. Kamera i rozdzielczość
- **Rozdzielczość logiczna canvasa:** `960×540` (proporcje 16:9).
- **Skalowanie:** wyłącznie `nearest-neighbor` (`image-rendering: pixelated; image-rendering: crisp-edges;`). Zero wygładzania, zero subpixelowego rozmycia przy renderowaniu gotowej klatki.
- **Tło poza canvasem:** ciemny węgiel / czerń (`#111`–`#1a1a1a`).
- **Kąt kamery:** wysoki rzut z lotu ptaka (~80°). Widzimy głównie płaszczyzny górne (dachy, drogi, pola) oraz cienką południową ściankę frontową budynków i mebli, co daje delikatny efekt głębi 3D bez pełnej izometrii.
- **Skala:** szeroka, oddalona perspektywa — świat ma przytłaczać przestrzenią, a zabudowania i ludzie mają być drobni i proporcjonalni.

## 2. Zasady tworzenia mapy (jak budować nowe lokacje)
1. **Najpierw droga, potem zabudowa:**
   - Główna oś to diagonalna, pęknięta asfaltowa szosa z wyblakłymi pasami, łatami smoły i ubytkami na krawędziach.
   - Drogi boczne / gruntowe odchodzą od niej naturalnie i prowadzą bezpośrednio w głąb podwórza (ślady kół, żwirowe pobocza, otwarte/przekrzywione bramy).
   - **Wszystkie budynki, płoty i podjazdy muszą być dopasowane kątem do osi drogi**, a nie "wklejone" prosto do krawędzi ekranu.
2. **Warstwowanie terenu:**
   - Podłoże pól buduj z proceduralnego ditheringu (przeplatające się oliwkowe, wyblakłe żółte i ziemiste brązy) z widocznymi bruzdami upraw i zaroślami przy rowach.
   - Dookoła drogi umieszczaj detale prowadzące wzrok: rowy melioracyjne, kępy wyschniętej trawy, słupy energetyczne ze zwisającymi przewodami, kamienie i drobne śmieci.
3. **Budynki i podwórze:**
   - Dachy nie mogą być gładkimi prostokątami: stosuj żebrowanie/kalenice, rynny, kominy, łaty rdzy i brakujące arkusze blachy/gontu.
   - Wokół zabudowań dodawaj ślady życia i upadku: zardzewiałe wraki samochodów, maszyny rolnicze, stosy palet/desek, beczki, zbiorniki na wodę, zniszczone drewniane ogrodzenia.
4. **Cienie i światło:**
   - Jedno, konsekwentne źródło światła — wszystkie budynki, płoty, drzewa, słupy i postacie rzucają długie, subtelne cienie w tym samym kierunku.
   - Atmosfera: delikatnie unoszące się w powietrzu drobinki kurzu.

## 3. Paleta barw (post-apo, przykurzony realizm)
- **Pola / trawa:** wyblakła oliwka, suche siano, ziemisty brąz (zero jaskrawych zieleni).
- **Asfalt / drogi:** spłowiały grafit, ciemnoszare łaty, zakurzone pobocza w kolorze ochry/brązu.
- **Drewno / dachy:** zgaszone brązy, wyblakłe szarości, rdzawa czerwień i przygaszony błękit/stal na blachach.
- **Kontrast:** postacie i obiekty interaktywne mają delikatnie wyraźniejszą czytelność niż tło, ale nadal mieszczą się w tej samej zgaszonej, filmowej palecie.

## 4. Postacie (3-osobowa rodzina)
- **Proporcje:** smukłe, drobne sylwetki dopasowane do skali `960×540`:
  - Dorośli: ok. `3–4 px` szerokości × `10 px` wysokości.
  - Dziecko: ok. `3 px` szerokości × `7 px` wysokości.
- **Czytelność:** nie mogą być prostymi kwadratami — widoczna głowa, ramiona, zarys kurtki/ubrania, plecak przetrwania, ruch rąk i nóg.
- **Animacja:** kierunek ruchu (`up`/`down`/`left`/`right`), naprzemienny krok nóg i rąk, subtelny pionowy ruch podczas chodu oraz spójny cień na ziemi.
- **Formacja:** poruszają się jako 3-osobowa grupa (lider + 2 podążających za nim).

## 5. Wnętrza budynków (kanon — Wariant C)
- **Wejście bez czarnego cięcia:** płynne zbliżenie kamery wprost z mapy na budynek, zdjęcie dachu (*roof cutaway*) i przyciemnienie podwórza w tle (~70% na parterze, ~82% na piętrze, ~92% na strychu, 100% w piwnicy) — podwórko pozostaje widoczne wokół domu.
- **Zgodność kątowa:** wnętrze zachowuje skos budynku względem drogi (`CROSS_ANGLE`), a sterowanie mapuje kierunek ekranu na ruch w lokalnej przestrzeni domu.
- **Poczucie 3D w rzucie ~80°:** widoczne wewnętrzne ściany północne (~10–12 px wysokości z tapetą/tynkiem, listwą, oknami i smugami światła dziennego na podłodze), meble w klimacie lat 90. z górną płaszczyzną, przednią ścianką i cieniem oraz Y-sorting mebli z lekko powiększoną rodziną (~1.6–2× bliżej niż na mapie).
- **Wielokondygnacyjność i proceduralność:** architektura danych gotowa na `floors` (piwnica `-1`, parter `0`, piętro `1`, strych `2`); układ 5 pokoi losowany deterministycznie i zapamiętywany po `locationId` / `seed`.
