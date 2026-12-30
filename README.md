# Post-Apo Road Trip

Przeglądarkowa gra survivalowa w czystym HTML5 Canvas + JavaScript, utrzymana w wysokim ujęciu z lotu ptaka (~80°) i ostrym pixel arcie 1:1.

## Czym jest ta gra

Świat nie skończył się przez wojnę ani wirusa. Skończył się, bo Matka Ziemia zrobiła „sprawdzenie” — globalny reset, po którym natura odzyskała przestrzeń, a ludzkość przestała być gatunkiem dominującym.

Nie ma frakcji, zombie ani mutantów. Są pojedynczy ludzie, zwierzęta, opuszczone miejsca i pogoda, która zmienia się bez ostrzeżenia. Gramy rodziną: Ojcem, Matką i Dzieckiem. Głównym antagonistą jest pogoda, a głównym celem — przetrwanie.

Pełny kanon świata znajduje się w [`WORLD_GENERATION.md`](WORLD_GENERATION.md), a skrót dla nowych czatów w [`PROJECT_BRIEF.md`](PROJECT_BRIEF.md).

## Rdzeń doświadczenia

- Rodzina ma różne wytrzymałości, potrzeby i umiejętności.
- Matka czyta sygnały pogodowe, ale nie daje pewnej prognozy.
- Dziecko jest pomocnikiem i obciążeniem jednocześnie — powodem, by się zatrzymać i zaopiekować rodziną.
- Pogoda działa w rytmie: front — okno — front. Okno trwa 6–12 godzin.
- Choroby i osłabienie wymuszają postoje trwające 1–5 dni.
- Postój odblokowuje lokalną eksplorację najbliższej okolicy.
- Zasoby są ograniczone i nie respawnują się.
- Pojazdy i kryjówki są tymczasowe. Nie budujemy stałej bazy.
- Gra ma chillować. Napięcie wynika z decyzji, nie z ekranu pełnego wrogów.

## Stan projektu

- **Wersja:** `v0.4` (system chunków, przewijana kamera i świat zewnętrzny)
- **Rozdzielczość logiczna:** `960×540`
- **Skalowanie:** CSS `image-rendering: pixelated`, bez wygładzania
- **Plik startowy:** `index.html`
- **Generowanie świata:** `js/world.js`

## Sterowanie

- **Komputer:** `WASD` lub `Strzałki`
- **Telefon / mysz:** wirtualny joystick 360° w lewym dolnym rogu

## Struktura projektu

- `index.html` — aktualna, działająca wersja gry.
- `js/world.js` — chunki, generator terenu, cache i kamera.
- `WORLD_GENERATION.md` — kanon świata, rodziny, pogody i pętli rozgrywki.
- `PROJECT_BRIEF.md` — skrót projektu i instrukcja dla nowych czatów.
- `STYLE_GUIDE.md` — zasady stylu graficznego i tworzenia mapy.
- `AGENTS.md` — techniczne zasady pracy z kodem i AI.
- `archive/` — starsze wersje prototypowe.

## Roadmapa

### Ukończone

1. [x] Ustalenie stylu graficznego i skali świata (`960×540`, ~80° z lotu ptaka).
2. [x] Dopasowanie zabudowy rancza do kąta dróg.
3. [x] Smukłe, czytelne sylwetki trzyosobowej rodziny z animacją chodu.
4. [x] Deterministyczny system chunków i proceduralne otoczenie.
5. [x] Kamera podążająca za rodziną i przewijany świat.

### Najbliższy krok: dom i wnętrza

6. [ ] Wejście do głównego domu: wyzwalacz przy drzwiach, przyciemnienie świata i płynne przejście.
7. [ ] Stan lokacji: `locationId`, `seed`, pozycja powrotu i zapamiętanie odwiedzonych miejsc.
8. [ ] Wnętrze domu złożone z 5 pokoi w klimacie lat 90.
9. [ ] Proceduralny układ wnętrz z zapamiętywaniem stanu po ID/seedzie.
10. [ ] Przeszukiwanie mebli i prosty ekwipunek: konserwy, woda, bandaże.

### Dalsze etapy

11. [ ] System potrzeb rodziny: zdrowie, woda, jedzenie, ciepło, zmęczenie i morale.
12. [ ] Choroby, urazy i przymusowe postoje trwające 1–5 dni.
13. [ ] Pogoda jako system: fronty, okna pogodowe i niepewne sygnały.
14. [ ] Lokalna eksploracja wokół kryjówki podczas postoju.
15. [ ] Pojazdy jako tymczasowe narzędzie podróży.
16. [ ] Pojedynczy ludzie i zwierzęta jako wydarzenia, nie frakcje.
17. [ ] Opcjonalna legenda o krainie odradzającej się cywilizacji.

## Zasady pracy nad kodem

- Po każdej działającej zmianie rób mały commit.
- Przed modyfikacją świata lub postaci sprawdź `STYLE_GUIDE.md`.
- Przed zmianą mechaniki sprawdź `WORLD_GENERATION.md` i `PROJECT_BRIEF.md`.
- Nie dodawaj frakcji, zombie ani mutantów.
- Nie zmieniaj sterowania bez wyraźnego polecenia.
- Do podglądu na telefonie włącz **GitHub Pages** (*Settings → Pages → Deploy from branch → main / root*).
