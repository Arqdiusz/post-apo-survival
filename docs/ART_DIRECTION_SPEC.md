# ART_DIRECTION_SPEC — oprawa, która robi wrażenie

> Zakres: światło, głębia, kolor, tekstury, cząsteczki i kamera. Nie powtarzam cieni i barw pór dnia (`LIVING_LIGHT_SPEC.md`), zachmurzenia ani przepisów pogodowych (`VISUAL_EFFECTS_SPEC.md`). Ten dokument nie zmienia kanonu: 960×540, pixel art 1:1, kamera ~80°, nocą świeci tylko to, co ma źródło, a efekt nie może zasłaniać drogi ani zagrożeń.

## 1. Co robi wrażenie w REPLACED

REPLACED nie wygrywa liczbą pikseli, tylko tym, że każdy kadr ma decyzję: gdzie stoi światło, co jest ciemne i co widz widzi jako pierwsze. To przenośna lekcja, nawet bez ich budżetu.

| Warstwa | Co konkretnie robi REPLACED | Co działa w ~80° z góry | Co zostaje tylko z boku |
|---|---|---|---|
| Światło | Własny pipeline, do 60 świateł w scenie, małe lampy ustawiane pod płaskie sprite’y, volumetric light i cinematic contrast [web:4][web:2] | Ostre plamy, stożki na podłodze, kontrast ciepłe/zimne, poświata źródła | Rima na sylwetce, backlight, prawdziwe god rays przez dym |
| Głębia | Tylko postacie są 2D; architektura to stylizowane 3D z realnym cieniem i paralaksą [web:4] | Warstwy: dach → ściana → podłoga; cień kontaktowy pod obiektem; pierwszy plan | Wieloplanowa paralaksa, perspektywa boczna, głębia korytarza |
| Kolor | Zgaszona baza, a kolor niesie głównie światło; scena ma jeden dominujący akcent [web:4][web:6] | Paleta 4–6 ramp + jeden ciepły punkt (okno, ogień, latarka) | Neonowe odbicia i bogate gradienty |
| Tekstury | Malowane materiały 3D bez AA: rdza, kurz, zużycie, różna chropowatość [web:4] | Dekale, smugi, 1-px highlighty, warianty mokre/suche | Mikrorzeźba i normalne od bliska |
| Cząsteczki | Dym, kurz i deszcz wiążą światło z powietrzem; cząsteczki są częścią kompozycji, nie overlayem [web:2] | 1-px pył w stożku, iskry, rozbryzgi, pasma deszczu | Wolumetryczny dym i światło przechodzące przez objętość |
| Kamera | Każde ujęcie ustawione ręcznie; ruch prowadzi wzrok i coś ukrywa [web:4] | Powolny push/pull, przesuw boczny, zatrzymanie na detalu | Głęboki dolly i kadry z perspektywą znikającą |

Wniosek: bierzemy **dyscyplinę światła, materiałów i kadru**, a nie cyberpunk. Nie kopiujemy neonów, rur i miejskiego tłoku.

## 2. Trzy inne kierunki

| Gra | Co jest jej siłą | Co warto dołożyć do REPLACED | Czego nie brać |
|---|---|---|---|
| Hyper Light Drifter | Sylwetki, płaskie plamy, jasny kolor jako rzadki akcent; ciemność buduje tajemnicę [web:21] | Jeden akcent na kadr; czytelna sylwetka rodziny na tle | Stała noc i neonowa paleta |
| Eastward | Top-down z shaderowym światłem, bump mapami, warstwami tła i pogodą [web:18] | Światło reagujące na materiał, warstwy głębi, drobny pył | Ciepła, gęsta kolorystyka i duża ilość detalu |
| Kentucky Route Zero | Teatralna scenografia, kadr jak w slow cinema, cisza i pusta przestrzeń [web:33][web:36] | Kompozycja kadru i powolna kamera; scena opowiada bez dialogu | Abstrakcyjne, płaskie dekoracje zamiast świata |

Rekomendacja: **REPLACED jako baza, Eastward jako technika top-down, KRZ jako reżyseria kadru, HLD jako dyscyplina koloru.**

## 3. Pięć zmian o najlepszym stosunku efektu do pracy

| Zmiana | Co widać | Jak zrobić | Koszt na średnim Androidzie |
|---|---|---|---|
| 1. Kotwice światła | Okno, drzwi, latarka i ogień tworzą wyraźne plamy i stożki; noc ma rytm | `LightAnchor` z typem, ciepłem, zasięgiem i maską; gradient 64/128 px prerenderowany do offscreen canvasu, rysowany `drawImage` z `lighter`/`screen`; maks. 3 widoczne źródła | 0,2–0,6 ms |
| 2. Cień kontaktowy | Meble, płoty i rodzina „siedzą” na ziemi, nie lewitują | 1–3 px ciemnej smugi pod obiektem, wypalonej w sprite/atlasie; bez dynamicznego cienia | 0 ms w klatce |
| 3. Mokre i chropowate powierzchnie | Asfalt odbija tylko światło, rdza ma grubą krawędź, dach połyskuje | 3 warianty kafli: suchy/wilgotny/mokry; 1-px highlighty, kałuże jako sprite’y, odbicia źródeł w pionowych kolumnach | 0,1–0,3 ms |
| 4. Pierwszy plan | Trawa, gałąź lub płot przechodzą przed kamerą i dają głębię | 2–3 przycięte pasy alpha 0,75–0,9, przesuwane o 1–2 px wolniej niż świat; nigdy wyżej niż 15% ekranu i nigdy na rodzinie/drodze | 0,1–0,3 ms |
| 5. Oddech kamery | Świat wydaje się większy, a scena ma ciężar | W eksploracji brak shake’a; w scenach powolny push 2–4 px/s i zatrzymanie; w burzy pojedynczy 1-px wstrząs co 2–4 s | 0 ms |

Łączny budżet: **+0,5–1,5 ms na klatkę** poza scenami z wieloma światłami. Wszystko mieści się w istniejącym budżecie Canvas 2D.

### Cienie kontaktowe na telefonie

Cień kontaktowy nie może być drugim systemem oświetlenia. Statyczne cienie budynków, płotów, drzew i mebli wypalamy w kafelkach chunków. Ruchoma rodzina dostaje jeden mały sprite z atlasu, w 3–4 wariantach rozmiaru (np. 8×3, 12×4, 16×5 px).

- Bez `shadowBlur`, `filter` i per-sprite `globalAlpha`; alpha jest wypalona w atlasie.
- Wszystkie plamy w jednym atlasie 256×256 lub 512×512, z 1-px marginesem wokół klatek.
- Źródło i cel `drawImage` mają całkowite współrzędne i identyczny rozmiar; bez ułamkowego skalowania.
- Pozycję postaci i cienia zaokrąglamy razem, dopiero potem dodajemy offset. Inaczej cień drga względem sylwetki.
- Kamera może mieć `float` dla logiki, ale do rysowania używamy `Math.round(camera.x/y)`.
- `imageSmoothingEnabled = false`, brak ułamkowego `translate`/`scale`, a canvas skalujemy tylko całkowitym mnożnikiem.
- Cienie poza kamerą pomijamy; w ulewie ograniczamy je do rodziny, drzwi, dużych mebli i pojazdów.
- Cel: poniżej 0,2 ms na klatkę dla dynamicznej warstwy cieni.

Cień animujemy skokowo o 1 px, nie o ułamki piksela. Jeśli cień ma się przesuwać, akumulujemy offset i zmieniamy pozycję po przekroczeniu pełnego piksela. Nie obracamy go o dowolny kąt — kierunki mają gotowe warianty w atlasie.

## 4. Czy warto dodać WebGL na końcu

Tak, ale **nie jako fundament, tylko opcjonalny „Polish Pass”** uruchamiany po testach wydajności.

| Kryterium | Ocena |
|---|---|
| Zysk | Spójny grading, winieta, ziarno i miękka poświata źródeł w jednym przebiegu; taniej niż robienie bloomu na CPU |
| Ryzyko | `texImage2D` z canvasa 2D co klatkę potrafi zatrzymać potok; utrata kontekstu; różnice GPU; rozmycie pixel artu przy złym filtrze |
| Koszt | 2–5 ms/frame, 150–250 linii, osobne testy i obsługa `webglcontextlost` |
| Kiedy | Po wdrożeniu świateł, cieni kontaktowych i mokrych materiałów; tylko jeśli nadal zostaje zapas do 16,7 ms |

Zakres przebiegu: **korekcja barw + winieta + ziarno + delikatna poświata**, bez rozmywania całej sceny. Poświatę lepiej robić sprite’em w Canvasie, a WebGL użyć do finalnego „zlania” kadru.

Gdy WebGL nie działa: `try/catch` przy tworzeniu kontekstu, nasłuch `webglcontextlost`, powrót do **prerenderowanej winietki, atlasu ziarna i świateł sprite’owych**. Kadr ma wyglądać identycznie w kompozycji, różnić się tylko miękkością poświaty.

## 5. Jak ożywić tekstury bez łamania pikseli

Zasada: **90% tekstury zostaje statyczne, animujemy tylko światło i 1-px detale.** Żadnego blur, gradientów na teksturze ani subpikseli.

- **Mokry asfalt:** trzy warianty kafli i osobne sprite’y kałuż. Odbicie to pionowa, przerywana kolumna 1–2 px w kolorze źródła, nie lustro nieba. Fala na kałuży: 1-px okrąg co 0,6 s.
- **Kurz w smudze:** 24–48 cząstek 1×1 px, widocznych tylko wewnątrz maski stożka; dryf zgodny z wiatrem, bez kolizji.
- **Rdza:** statyczny dekal z trzema kolorami (ciemny brąz, rudy, jasny odprysk). Animowany jest tylko 1-px płatek odrywający się co 3–6 s.
- **Dach:** pasy wilgoci 1 px o alpha 8–12%, przesuwane o 1 px co 0,4 s; bez gradientu i bez `shadowBlur`.
- **Ziemia i trawa:** górne źdźbła przesuwane o 1 px, drobne śmieci i kamienie bez ruchu. Dithering i rampy palety zamiast nowych kolorów.

## 6. Trzy momenty na zwiastun

1. **Burza nad polem (6–8 s).** Kadr szeroki, rodzina malutka w dolnej trzeciej, pole zajmuje 70% ekranu. Niebo zastąpione ciemną płaszczyzną, światło ledwo widoczne. Pierwsza błyskawica rysuje sylwetki na 2 klatki, potem trawa kładzie się seriami 1-px przesunięć, a deszcz zaczyna się od 12 kresek i gęstnieje. Kamera przesuwa się 20 px w bok i staje.
2. **Wejście do ciemnego domu (7–9 s).** Zmierzch na zewnątrz, drzwi to jedyny ciepły prostokąt. Kamera przechodzi przez próg, dach znika, pokój odsłania się pasami: najpierw podłoga, potem meble, na końcu ściana. Latarka rysuje stożek, w którym tańczy kurz. Bez jumpscare’a i bez nagłego dźwięku; napięcie robi ciemność.
3. **Pożar stacji paliw (6–8 s).** Noc, jedna pompa płonie po uderzeniu pioruna. Ogień to 3 klatki sprite’a i 8 iskier, dym przecina snop światła, mokry asfalt odbija pomarańczową plamę. Rodzina stoi daleko, w kadrze widzimy ją od tyłu. Kamera powoli odjeżdża, aż stacja staje się małym punktem.

Razem: **19–25 s**, z jednym cięciem na czarność i jednym na oddech. Każdy kadr ma jedno źródło światła i jedną dominującą barwę.

## Najmniejszy pierwszy krok

Dodaj `LightAnchor` i `ContactShadow` w jednej scenie testowej w głównym domu: jedno światło z okna, jedno z latarki oraz cienie pod pięcioma meblami i rodziną. Statyczne cienie wypal w kafelkach, dynamiczne rysuj z atlasu z całkowitymi współrzędnymi. Bez WebGL i bez nowych cząsteczek. To pozwoli ocenić, czy światło „trzyma” rodzinę, czy cień daje ciężar i czy nic nie migocze przy powolnym przesuwie kamery.

## 5 testów

1. Na średnim Androidzie 30 minut w domu i na dworze utrzymuje się płynność; frame time nie rośnie po wejściu do wnętrza.
2. Rodzina i zagrożenia są czytelne w każdym świetle; efekt nigdy nie zasłania drogi ani konturu postaci.
3. Nocą poza latarką, pochodnią, ogniem i domem z prądem nie widać żadnej plamy światła.
4. Przy powolnym przesuwie kamery cień nie migocze, nie rozjeżdża się z postacią o 1 px i nie ma szwów między chunkami.
5. Ten sam seed daje identyczne światła, kałuże i cząsteczki po ponownym uruchomieniu.

## 3 decyzje dla autora

1. **WebGL teraz czy później?** Rekomendacja: później, jako opcjonalny pass; najpierw Canvasowe światła i materiały.
2. **Ile pełnych świateł w jednej scenie?** Rekomendacja: 3 widoczne źródła z prawdziwą plamą, reszta jako wypalone sprite’y.
3. **Cienie kontaktowe: w pełni dynamiczne czy wypalane?** Rekomendacja: statyczne wypalić w kafelkach, dynamiczne rysować z atlasu jako gotowe sprite’y. Bez `shadowBlur` i bez cieniowania co klatkę.

## Źródła

- Steam, *REPLACED — Developer Blog #2: Lighting*: https://store.steampowered.com/news/app/1663850/view/3665421577809975923
- Bonus Action, wywiad z reżyserem REPLACED o 2.5D, światłach i kamerze: https://bonus-action.com/feature/replaceds-director-taught-himself-everything-from-scratch-to-make-the-most-beautiful-pixel-art-game-of-the-year-i-just-got-a-keen-eye-on-things/
- GamingBolt, *Replaced Interview — Inspirations for Art Style*: https://gamingbolt.com/replaced-interview-inspirations-for-art-style-ranged-and-melee-combat-exploration-and-more
- Game Developer, *Eastward’s creators share insights on making pixel art adventures*: https://www.gamedeveloper.com/art/eastward-s-creators-share-insights-on-making-pixel-art-adventures
- Game Developer, *How theater influenced the design of Kentucky Route Zero* (GDC 2014): https://www.gamedeveloper.com/design/video-how-theater-influenced-the-design-of-i-kentucky-route-zero-i-
- Polygon, wywiad o świetle i teatrze w Kentucky Route Zero: https://www.polygon.com/interviews/2020/2/5/21117009/kentucky-route-zero-ending-act-5-interview
- Curio, analiza palety i form Hyper Light Drifter: https://designbycurio.com/learn/hyper-light-drifter-2016


---

## Dopisek Claude (2027-01-02): raport a gra w `v0.5.114`

Porównanie z kodem i zrzutami. Czasów w milisekundach z raportu nikt nie zmierzył w tej grze, to szacunki.

| Propozycja | W grze | Czego brakuje |
|---|---|---|
| Kotwice światła | Stożek latarki, pochodnia, pochodnie na ścianach, prąd, słońce i księżyc przez okna (`weather.js`, `roomLight.js`, `skyLight.js`) | Cienie przedmiotów w świetle latarki i ognia, światło z drzwi i okien padające na dwór, ciepłe krawędzie |
| Cienie kontaktowe | Są pod meblami, rodziną, budynkami i wrakami, na dworze także cienie słońca (`furniture.js`, `family.js`, `sunShadow.js`) | Nic. „Najmniejszy pierwszy krok” z raportu jest więc w większości zrobiony |
| Mokre powierzchnie | Brak: w ulewie asfalt i pole wyglądają jak suche, tylko ciemniejsze | Kałuże, połysk, odbicia latarki, ognia i błyskawic, schnięcie po deszczu |
| Kurz i krople w świetle | Brak kurzu. Deszcz nie jaśnieje w stożku w sposób, który widać | Całość |
| Pierwszy plan | Brak | Ostrożnie: tylko w scenkach, bo w marszu zasłania zagrożenia |
| Oddech kamery | Najazdy w scenkach (`film.js`) | Wolny ruch i zatrzymanie przed burzą |
| WebGL | Brak | Później albo wcale, zgodnie z raportem |

Zastrzeżenia:

- Pożar stacji paliw wymaga nowego zdarzenia w grze. Zwiastun ma pokazywać to, co gra ma, więc ten moment czeka na osobną decyzję Arka.
- „Niebo jako ciemna płaszczyzna” nie działa w widoku z góry, bo nieba nie widać. Zastępuje je cień frontu sunący po polu.
- Wstrząs kamery w burzy odpada poza scenkami: na telefonie męczy wzrok.

Proponowana kolejność, każdy krok to osobna wersja po zgodzie Arka:

1. **Mokry świat (w grze od `v0.5.115`):** kałuże i mokry asfalt, odbicia latarki, pochodni i błyskawic, krople jaśniejsze w stożku, powolne schnięcie.
2. **Światło w domu (w grze od `v0.5.116`):** kurz w smugach słońca i w stożku latarki, cienie mebli odsuwające się od latarki i ognia, pokój odsłaniany światłem przy wejściu.
3. **Burza nad polem (w grze od `v0.5.117`):** cień frontu, fala wiatru w trawie i zbożu, grad, wolny ruch kamery w scence.
