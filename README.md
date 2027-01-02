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

- **Wersja:** `v0.5.125`
- **Rozdzielczość logiczna:** `960×540`, skalowanie bez wygładzania (`image-rendering: pixelated`)
- **Zależności w przeglądarce:** żadne. Gra działa bez zewnętrznych serwerów i bez bundlera.

### Co działa

- Nieskończony, deterministyczny świat: szosa, drogi boczne, lasy, rzeki, stawy, farmy i rzadkie wioski.
- Każda nowa gra dostaje własną mapę. Zapis zawsze wraca na swoją.
- Domy układane przez generator: różne bryły, dachy, przybudówki oraz liczba, wielkość i układ pokoi. Część ma piętro, poddasze lub piwnicę, czasem z zablokowanym wejściem.
- Wnętrza domów z przeszukiwaniem mebli, 6 ogólnych zasobów i udźwig.
- Potrzeby rodziny, choroby, gotowanie, odpoczynek, latarka, pochodnia i siekiera.
- Pogoda, noc, mgła, ulewy, ptaki i jelenie. Po silnym froncie świat bywa podtopiony albo pod śniegiem.
- Wzniesienia, skarpy do obejścia i zwarte lasy, w których trzeba uważać na urazy.
- Agregaty na Paliwo: prąd, światło i gotowanie bez Opału.
- **„Zły sen”:** gdy czyjeś zdrowie spadnie do zera, rodzina budzi się w miejscu ostatniego noclegu (na początku gry: na ranczu). Czas i zapasy cofają się do tamtej chwili, a rodzina traci trochę morale. Znane wcześniej miejsca zostają, a domy, wraki i łup odkryte dopiero we śnie powstają na nowo.
- Przeszukane wraki, kontenery, skrzynie, szopy i meble zostają otwarte i puste, a zebrane drewno znika.
- Zablokowane schody, klapy i włazy otwierane łomem oraz ciasne szczeliny, w które może wejść tylko Dziecko (ryzykownie).
- W szopach, warsztatach i stodołach można się schronić: kamera zbliża się do budynku i pojawia się menu (przeszukanie, postój z noclegiem, posiłki). Z domu i szopy widać pogodę i porę dnia na zewnątrz. W drodze można zrobić krótki postój bez zapisu.
- Gra zapisuje się tylko podczas odpoczynku pod dachem. Po zamknięciu karty gra wraca do przerwanego marszu, ale „Zły sen” cofa do ostatniego odpoczynku.

### Czego jeszcze nie ma

- Pojazdów i ludzi spotykanych w drodze.

## Uruchomienie

```bash
python3 -m http.server 8000   # potem otwórz http://localhost:8000
node tests/smoke.mjs          # testy, kilka sekund
node tests/playthrough.mjs    # przejście gry w Chrome, około minuty (wymaga Playwright)
node tools/build-demo.mjs     # paczka demo na itch.io w dist/ (docs/DEMO_I_ZAJAWKA.md)
```

Playwright nie jest zależnością gry. Jednorazowa instalacja: `npm i --no-save playwright && npx playwright install chromium`. Kiedy uruchamiać który test, mówi [`AGENTS.md`](AGENTS.md).

Po dodaniu nowych klas Tailwind w `index.html` lub `js/` przebuduj lokalny arkusz:

```bash
npx tailwindcss@3 -i css/tailwind.src.css -o css/tailwind.css --minify --content "index.html,js/*.js"
```

## Sterowanie

- **Komputer:** `WASD` / strzałki albo kliknięcie w teren, `E` interakcja, `Tab` albo dwuklik w rodzinę: panel rodziny, dwuklik w obiekt: przeszukanie, `F` latarka, `Q` siekiera przy drzewie, `P` pauza
- **Telefon:** dotyk albo wirtualny joystick (przełącznik w menu)

## Struktura projektu

- `index.html` i `css/` — szkielet strony i lokalny arkusz stylów.
- `js/` — moduły gry; mapa modułów jest w [`ARCHITECTURE.md`](ARCHITECTURE.md).
- `tests/smoke.mjs` — testy bez zależności; `tests/playthrough.mjs` — scenariusze w przeglądarce i na emulowanym telefonie.
- [`docs/GAME_RULES.md`](docs/GAME_RULES.md) — obowiązujące zasady gry, decyzje i historia wersji.
- `docs/` — raporty i specyfikacje mechanik oraz [`WORLD_V2_ROADMAP.md`](docs/WORLD_V2_ROADMAP.md).
- `TASKS.md` — historia i kolejka zadań.

## Co dalej

Plan i decyzje do podjęcia: [`docs/WORLD_V2_ROADMAP.md`](docs/WORLD_V2_ROADMAP.md) §4.3.

## Zasady pracy nad kodem

- Po każdej działającej zmianie rób mały commit.
- Przed modyfikacją świata lub postaci sprawdź `STYLE_GUIDE.md`.
- Przed zmianą mechaniki sprawdź `docs/GAME_RULES.md`, `WORLD_GENERATION.md` i `PROJECT_BRIEF.md`.
- Nie dodawaj frakcji, zombie ani mutantów.
- Nie zmieniaj sterowania bez wyraźnego polecenia.
- Do podglądu na telefonie włącz **GitHub Pages** (*Settings → Pages → Deploy from branch → main / root*).
