# Demo i zajawka

Od `v0.5.125`. Zasady demo: `GAME_RULES.md` §1, „Wersja demo”.

## Paczka demo

`node tools/build-demo.mjs` składa `dist/post-apo-survival-demo-<wersja>.zip`. To te same pliki co w grze i jeden znacznik w `index.html`. Paczka działa z serwera (itch.io, GitHub Pages). Otwarta z dysku dwuklikiem nie ruszy, bo przeglądarki blokują wtedy moduły gry.

## Publikacja na itch.io (robi Arek, ze swojego konta)

Wymagania sprawdzone 2027-01-02 na https://itch.io/docs/creators/html5: `index.html` w środku, najwyżej 1000 plików i 500 MB. Paczka ma ok. 120 plików i 6 MB.

1. Wejdź na https://itch.io/game/new i wpisz tytuł, np. „Post-Apo Survival (demo)”.
2. **Kind of project:** HTML.
3. **Uploads:** wgraj ZIP i zaznacz „This file will be played in the browser”.
4. **Embed options:** „Click to launch in fullscreen”. Zaznacz „Mobile friendly”, orientacja Landscape.
5. W opisie podaj autorów z `CREDITS.md`. Jeśli strona pyta o użycie AI, odpowiedz, że tak.
6. Zostaw stronę jako Draft, przejdź demo na telefonie i dopiero potem ustaw Public.

„Click to launch in fullscreen” na komputerze wypełnia grą okno przeglądarki. Prawdziwy pełny ekran włącza przycisk „pełny ekran” w grze, bo przeglądarka pozwala na to dopiero po kliknięciu.

**Nowa wersja paczki:** Edit game, usuń stary ZIP w Uploads, wgraj nowy, znów zaznacz „This file will be played in the browser” i zapisz.

## Muzyka i YouTube

„Emotional Guitar” wolno użyć w grze i w filmie (Pixabay Content License), ale utwór jest w Content ID. YouTube może więc zgłosić roszczenie do zajawki. Wtedy odwołaj się, podając stronę utworu z `CREDITS.md` i licencję.

## Konkurs Asmongold's AI Game Jam 2027

Ta gra nie może wystartować. Zasady (https://joinaigamejam.com/#/rules, sprawdzone 2027-01-02): praca nad grą musi zacząć się 1 stycznia 2027 albo później, a wcześniejszego prototypu nie wolno kontynuować. Repo jest z 30 grudnia 2026.

## Zajawka (15 s)

| Czas | Ujęcie | Dźwięk |
|---|---|---|
| 0–2,7 s | Cień frontu nad polem, rodzina idzie | gitara z daleka, wiatr |
| 2,7–4,4 s | To samo pole w burzy, błyskawice | deszcz |
| 4,4–6,3 s | Ranczo w błyskawicy, ciemny dom w świetle latarki | deszcz zza ściany |
| 6,3–12,7 s | Salon, Ojciec gra, na końcu dymek „Zagrasz jeszcze?” | cała gitara |
| 12,7–15 s | Tytuł | wyciszenie |

Wszystko jest nagrane z gry, klatka po klatce. Nagranie różni się od zwykłej gry tylko tym, że przyciski są schowane, kadr bywa bliższy, a błyskawice, cień frontu i dymek przychodzą w wybranej chwili.

```bash
node tools/record-trailer.mjs /tmp/zajawka                          # ujęcia i dźwięk pogody
tools/cut-trailer.sh /tmp/zajawka zajawka.mp4 emotional-guitar.mp3  # montaż, utwór pobrany z Pixabay
```
