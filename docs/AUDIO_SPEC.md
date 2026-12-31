# AUDIO_SPEC — oszczędne udźwiękowienie w przeglądarce

**Projekt:** Post-Apo Road Trip  
**Technologia:** HTML5 Canvas 2D, czyste ES6, bez bundlera  
**Główne urządzenie:** telefon z Androidem  
**Status:** propozycja wdrożeniowa, zgodna z `docs/RESEARCH_BRIEF.md` i `docs/VISIBILITY_CARRY_SPEC.md` §8

## 1. Zasady nadrzędne

- Klimat jest pusty, cichy i niepokojący. Cisza jest domyślnym stanem świata, a dźwięk pojawia się tylko wtedy, gdy coś się dzieje.
- Dźwięk pomaga orientować się w nocy, mgle i ulewie, ale nie zastępuje widzenia i nie działa przez ściany.
- Gra pozostaje w pełni grywalna bez dźwięku. Każdy sygnał krytyczny ma odpowiednik wizualny lub tekstowy.
- Nie dodajemy muzyki bohaterskiej, jumpscare'ów, growlów, zombie ani stałego „napięcia”. Napięcie wynika z pogody i ograniczonych zasobów.
- Nie zmieniamy palety, sterowania ani proporcji postaci. Audio jest osobnym, lekkim systemem.
- Wszystkie losowe odstępy i warianty dźwięku korzystają z deterministycznego PRNG, nie z `Math.random()`.

## 2. Piętnaście dźwięków w kolejności wdrażania

| # | Dźwięk | Typ | Kiedy gra | Zasięg bazowy | Etap |
|---:|---|---|---|---:|---:|
| 1 | Wiatr — niska warstwa tła | proceduralny | zawsze na zewnątrz, siła od pogody | globalny | 1 |
| 2 | Kroki — miękka ziemia, trawa, igliwie | nagranie + proceduralny transient | ruch rodziny poza budynkiem | 150 px | 1 |
| 3 | Kroki — żwir, asfalt, gruz | nagranie | ruch po drodze i podwórku | 170 px | 1 |
| 4 | Kroki — drewno wewnątrz | nagranie | ruch po podłodze domu | 130 px | 1 |
| 5 | Klik latarki | proceduralny | `[F]`, włączenie i wyłączenie | 60 px | 1 |
| 6 | Deszcz na zewnątrz | proceduralny | `rain > 0,05` poza dachem | globalny | 2 |
| 7 | Deszcz pod dachem | proceduralny | wnętrze lub wiata podczas deszczu | globalny, lokalny | 2 |
| 8 | Niski pomruk frontu | proceduralny | 1–6 h przed silnym frontem | globalny, bardzo cicho | 2 |
| 9 | Rzeka | nagranie pętli + proceduralna warstwa | w pobliżu wody | 500 px | 2 |
| 10 | Szelest trawy i liści | nagranie, 3 warianty | ruch w wysokiej roślinności | 180 px | 3 |
| 11 | Skrzypnięcie drzwi | nagranie, 3 warianty | otwieranie, wiatr, wejście | 260 px | 3 |
| 12 | Przeszukiwanie mebli | nagranie, 5–6 krótkich wariantów | akcja `[E] Przeszukaj` | 140 px | 3 |
| 13 | Pochodnia — trzask i palenie | proceduralny | aktywna pochodnia | 90 px | 3 |
| 14 | Stukot blachy | nagranie, 2 warianty | dach, silos, wrak, wiatr | 300 px | 3 |
| 15 | Agregat | proceduralny | uruchomienie i praca generatora | 450 px | 4 |

Zasięgi 260/190/120 px dla drzwi, 300/220/150 px dla blachy i 180/150/90 px dla szelestu pochodzą z `VISIBILITY_CARRY_SPEC.md` §8. Pozostałe wartości są propozycją do strojenia, nie kanonem.

### Dlaczego taka kolejność

1. Najpierw ruch i cisza: kroki, wiatr, latarka i przełącznik wyciszenia.
2. Potem pogoda: deszcz, dach i pomruk frontu. To najważniejsza warstwa informacyjna gry.
3. Następnie wnętrza i interakcje: drzwi, przeszukiwanie, pochodnia, blacha.
4. Na końcu punktowe źródła: rzeka i agregat, które wymagają dopracowania odległości i tłumienia.

## 3. Co syntetyzować, a co nagrać

### Web Audio — dźwięki proceduralne

Te dźwięki nie zajmują miejsca na dysku i mogą płynnie reagować na pogodę:

- **Wiatr:** różowy szum → filtr dolnoprzepustowy 350–900 Hz modulowany LFO 0,05–0,15 Hz → gain 0,04–0,14. Druga warstwa świstu 1,2–2,5 kHz tylko przy `wind > 0,7`.
- **Deszcz zewnętrzny:** biały szum → highpass 700 Hz + lowpass 7 kHz; głośność i jasność rosną z `rain`. Kropelki to krótkie impulsy szumu, maksymalnie 4 na sekundę.
- **Deszcz pod dachem:** ten sam bufor deszczu → lowpass 1,1 kHz + rzadkie, niskie uderzenia 80–160 Hz. Osobny, cichszy kanał bez pannera.
- **Pomruk frontu:** dwa sinusoidalne oscylatory 28 i 41 Hz z bardzo wolną obwiednią 8–20 s, gain maksymalnie 0,08. Ma być wyczuwalny bardziej niż słyszalny.
- **Rzeka:** różowy szum → bandpass 300–1 200 Hz → powolna modulacja 0,1 Hz; opcjonalnie 2–3 krótkie „bulknięcia” na minutę.
- **Klik latarki:** impuls 3–6 ms + highpass 1,5 kHz + krótki ogon 40 ms. Bez „pstryknięcia z filmu”.
- **Pochodnia:** brązowy szum + losowe trzaski 10–40 ms przez bandpass 900–2 500 Hz; losowość z seeda.
- **Agregat:** piła 42–48 Hz + szum + LFO 7–9 Hz, wszystko przez lowpass 500 Hz; start z 1,2 s narastaniem obrotów.

### Nagrania — krótkie, konkretne one-shoty

Nagrania mają sens tam, gdzie potrzebna jest faktura, której nie warto syntetyzować na telefonie:

- Kroki na trzech podłożach: po 4 warianty, 0,25–0,7 s, mono.
- Skrzypnięcie drzwi: 3 warianty, 0,4–1,4 s.
- Przeszukiwanie: 6 wariantów tkaniny, drewna, szkła i metalu, 0,2–0,8 s.
- Szelest: 3 warianty, 0,3–1,0 s.
- Stukot blachy: 2 warianty, 0,4–1,2 s.
- Rzeka: jedna pętla 20–30 s, mono, dobra do zapętlenia bez słyszalnego szwu.

### Źródła CC0 i licencje

Korzystamy wyłącznie z plików wyraźnie oznaczonych jako CC0. Przy każdym pliku zapisujemy w `CREDITS.md`: autora, URL źródła, datę pobrania i licencję.

| Źródło | Do czego | Katalog | Licencja |
|---|---|---|---|
| Freesound — filtr CC0 | drzwi, kroki, szelest, blacha, przeszukiwanie | https://freesound.org/browse/tags/CC0/ | https://creativecommons.org/publicdomain/zero/1.0/ |
| Kenney Audio | kliknięcia UI, lekkie uderzenia, krótkie one-shoty | https://kenney.nl/assets?q=audio | https://creativecommons.org/publicdomain/zero/1.0/ |
| OpenGameArt — zasoby CC0 | pętle deszczu, rzeki, wiatru | https://opengameart.org/ | https://creativecommons.org/publicdomain/zero/1.0/ |
| Lots of Sounds | ambience i pojedyncze efekty | https://www.lotsofsounds.com/sounds | https://creativecommons.org/publicdomain/zero/1.0/ |

Nie pobieramy plików z kategorii „royalty-free” bez sprawdzenia licencji. Pixabay nie jest CC0 i nie trafia do tej listy. Jeśli plik z Freesound ma w opisie „CC0”, ale w metadanych widnieje inna licencja, traktujemy go jako niedostępny.

## 4. Kierunek, odległość i tłumienie

### Model 2D

Słuchaczem jest środek rodziny, a nie kamera. Nie używamy HRTF ani pełnego 3D — w rzucie z lotu ptaka wystarczy pozioma panorama i odległość.

```js
export const AUDIO_CONFIG = Object.freeze({
  masterVolume: 0.70,
  maxVoices: 8,
  refDistance: 90,
  rolloff: 1.35,
  panWidth: 420,
  indoorCutoff: 1100,
  basementCutoff: 520,
  rainCutoff: 4200
});

function spatialGain(distance, maxDistance) {
  const t = clamp(1 - distance / maxDistance, 0, 1);
  return Math.pow(t, AUDIO_CONFIG.rolloff);
}

function spatialPan(dx) {
  return clamp(dx / AUDIO_CONFIG.panWidth, -0.85, 0.85);
}
```

- `gain` wyliczamy z odległości i mnożymy przez głośność źródła.
- `pan` zależy tylko od `dx` względem słuchacza; `dy` wpływa na głośność, nie na stronę.
- Poza `maxDistance` źródło jest niesłyszalne. Nie ma „ściany dźwięku” ani markerów przez przeszkody.
- Dla źródeł globalnych (wiatr, deszcz, pomruk) nie używamy pannera.
- Aktualizujemy pan i gain 10 razy na sekundę, nie w każdej klatce.

### Tłumienie

| Kontekst | Gain | Filtr | Dodatkowa warstwa |
|---|---:|---|---|
| Otwarte pole, czysta noc | 0 dB | brak | wiatr i owady bardzo cicho |
| Pod dachem | −6 dB | lowpass 1,1 kHz | deszcz na dachu, osobny kanał |
| Piwnica | −12 dB | lowpass 520 Hz | krótki pogłos 0,35 s i kapanie |
| MEGA ulewa | −3 dB | lowpass 4,2 kHz | głośniejszy szum deszczu |
| Mgła | 0 dB | lowpass 8 kHz | bez dodatkowej warstwy |

Mgła nie wycisza świata fizycznie, ale w grze skracamy zasięg, żeby gracz nie dostawał zbyt precyzyjnej informacji. Ulewa działa inaczej: podnosi szum tła i odcina wysokie tony, więc dalekie źródła stają się mniej czytelne.

### Zasięg w złej pogodzie

| Sygnał | Czysta noc | Mgła | MEGA ulewa |
|---|---:|---:|---:|
| Drzwi | 260 px | 190 px | 120 px |
| Blacha | 300 px | 220 px | 150 px |
| Szelest | 180 px | 150 px | 90 px |
| Kroki | 150 px | 120 px | 80 px |
| Rzeka | 500 px | 400 px | 260 px |

### Zasady zgodne z §8

- W ciemności nie rysujemy ikony ani strzałki do źródła.
- Po 0,4 s oświetlenia źródła w promieniu 48 px pokazujemy jedną krótką linię, np. „Zawiasy drzwi drgnęły od wiatru.”
- Latarka nie ujawnia dźwięku przez ścianę. Pochodnia również nie.
- Mokra blacha może dać refleks, ale nie kontur obiektu.
- Dźwięk nigdy nie jest zamiennikiem światła; jest drugim, nieprecyzyjnym kanałem.

## 5. Android, iPhone i przeglądarki

### Odblokowanie dźwięku

- `AudioContext` tworzymy dopiero po pierwszym geście użytkownika: tapnięciu „Start”, kliknięciu lub `keydown`.
- W tym samym handlerze wywołujemy `await ctx.resume()`.
- Jeśli `ctx.state === 'suspended'`, pokazujemy dyskretny komunikat „Dotknij, aby włączyć dźwięk” tylko wtedy, gdy użytkownik wcześniej nie wyciszył gry.
- Nie polegamy na autoplay. Chrome Android i Safari blokują dźwięk bez interakcji.

```js
export async function unlockAudio(ctx) {
  if (ctx.state === 'suspended') await ctx.resume();
  return ctx.state === 'running';
}
```

### Praca w tle

- Gra nie gra dźwięku w tle. Przy `visibilitychange` do `hidden` wywołujemy `ctx.suspend()` i zatrzymujemy zegary.
- Po powrocie nie zakładamy, że kontekst wstał sam. Sprawdzamy `state`; jeśli jest `suspended`, wznawiamy przy następnym dotknięciu.
- Nie tworzymy drugiego `AudioContext` po powrocie. Jeden kontekst na całą grę.

### Wyciszony telefon

iPhone domyślnie traktuje Web Audio jako dźwięk ambientowy, więc przełącznik Ring/Silent może wyciszyć grę. To zachowanie **zostawiamy**. Nie ustawiamy `navigator.audioSession.type = 'playback'`, bo ominięcie wyciszenia jest agresywne, przerywa muzykę użytkownika i łamie oczekiwanie „telefon jest wyciszony”.

Na Androidzie dźwięk idzie przez strumień multimedialny. Jeśli głośność mediów jest zerowa, gra też jest cicha — i to jest poprawne. Interfejs nadal pokazuje napisy dźwiękowe.

### Bateria i wydajność

- Jeden `AudioContext`, maksymalnie 8 równoczesnych głosów, w praktyce 5–6.
- Bez HRTF, bez ConvolverNode, bez kosztownego raycastingu co klatkę.
- Wspólne bufory szumu i pętli; żadnego tworzenia nowego bufora na krok.
- Węzły jednorazowe odłączamy w `onended`.
- Aktualizacja przestrzeni 10 Hz, nie 60 Hz.
- Po 30 s bez ruchu i bez zdarzeń można ściszyć wiatr do 50%, ale nie wyłączamy go całkowicie — cisza musi mieć kontekst.

### Rozmiar plików

| Pozycja | Budżet |
|---|---:|
| 20–24 one-shoty mono, OGG/AAC 32 kHz | 450–600 KB |
| pętla rzeki 20–30 s | 250–350 KB |
| pętla deszczu na dach 15–20 s | 180–260 KB |
| proceduralne warstwy | 0 KB |
| **Razem, pierwszy load** | **≤ 1,2 MB** |
| **Twardy limit całego audio** | **2,5 MB** |

Preferujemy OGG Vorbis dla Androida i AAC/M4A jako fallback dla Safari. Sprawdzamy `canPlayType`, ale nie pobieramy obu formatów na zapas. Wszystkie pliki są mono; stereo tylko dla wyjątkowych pętli, jeśli naprawdę dodają przestrzeń.

## 6. Ustawienia i dostępność

### Panel ustawień

- Jedna ikona głośnika w menu pauzy, nie w HUD.
- Przełącznik „Dźwięk: włączony / wyciszony”.
- Suwak głośności 0–100, domyślnie 70.
- Osobny przełącznik „Napisy dźwiękowe” domyślnie włączony.
- Osobny przełącznik „Wibracje” domyślnie wyłączony, tylko Android.
- Ustawienia zapisujemy w `localStorage` pod jednym kluczem, np. `postapo.audio.v1`.

### Wskazówki wizualne bez dźwięku

Osoba grająca bez dźwięku musi dostać tę samą informację funkcjonalną, ale bez radaru i strzałek:

- Jedna linia na dole ekranu, maksymalnie 60 znaków, np. „Z lewej, blisko: skrzypnięcie drzwi.”
- Kierunek tylko słownie: lewo, prawo, przód, tył, blisko, daleko.
- Czas 2,2 s, maksymalnie jedna linia na raz; kolejka priorytetów: fabuła > zagrożenie > zasób > tło.
- Cooldown 2,5 s dla tego samego źródła, żeby napisy nie mrugały.
- Napisy nie wskazują przez ścianę. Jeśli źródło jest poza zasięgiem, nie ma komunikatu.
- W ciemności nadal nie ma ikony ani strzałki. Tekst to jedyny dodatek.
- Wibracja może dać jeden krótki impuls przy bardzo bliskim zagrożeniu, ale jest opcjonalna i wyłączona domyślnie.

Przykłady komunikatów:

- „Z prawej, daleko: stukot blachy.”
- „Deszcz bębni o dach.”
- „Wiatr się wzmaga.”
- „Z lewej, blisko: coś szeleszcze w trawie.”

## 7. Muzyka

**Rekomendacja na v1: brak muzyki.** Świat ma być pusty, a cisza jest częścią projektu. Stała muzyka odbiera poczucie samotności i przykrywa informacje pogodowe.

Jeśli muzyka pojawi się później:

- Maksymalnie 3 krótkie utwory po 45–90 s.
- Nie częściej niż raz na 20–30 minut.
- Tylko w bezpiecznym wnętrzu, po przejściu frontu albo o świcie.
- Bez melodii bohaterskiej i bez perkusji. Raczej pojedyncze smyczki, fortepian i niski drone.
- Głośność 0,10–0,18 względem mastera, zawsze pod ambience.
- Muzyka nie może być jedynym nośnikiem informacji o zagrożeniu.

Muzyka jest dodatkiem, nie systemem. Jeśli miałaby być proceduralna, ograniczamy ją do jednego powolnego drone'a i wygaszamy po 60 s.

## 8. Czego uczyć się z innych gier

| Gra | Co przejąć | Czego unikać |
|---|---|---|
| **Inside** | cisza jako materiał, detaliczne kroki i oddech, niepokój bez krzyku | industrialnego horroru, głośnych drone'ów i groteskowych efektów |
| **Journey** | muzyka jako rzadka warstwa związana z miejscem, nie stały soundtrack | ciągłej orkiestry, która podpowiada emocje za gracza |
| **The Long Dark** | wiatr jako czytelna informacja o pogodzie i temperaturze | nieustannego wycia, które męczy po 10 minutach |
| **Firewatch** | oszczędne ambience i cisza między zdaniami | gadatliwości i muzyki w każdej scenie |

Inside pokazuje, że pojedyncze kroki i brak muzyki mogą być bardziej niepokojące niż głośny horror. Journey pokazuje, że muzyka działa najlepiej, gdy pojawia się rzadko i wynika z miejsca, a nie z timera.

## 9. Struktury danych

```js
export const SFX = Object.freeze({
  foot_soft:  { files: 4, gain: 0.20, maxDist: 150, cooldown: 0.32 },
  foot_hard:  { files: 4, gain: 0.24, maxDist: 170, cooldown: 0.30 },
  foot_wood:  { files: 4, gain: 0.22, maxDist: 130, cooldown: 0.34 },
  door:       { files: 3, gain: 0.48, maxDist: 260, cooldown: 1.20 },
  search:     { files: 6, gain: 0.34, maxDist: 140, cooldown: 0.18 },
  rustle:     { files: 3, gain: 0.18, maxDist: 180, cooldown: 0.45 },
  metal:      { files: 2, gain: 0.40, maxDist: 300, cooldown: 1.50 },
  click:      { files: 0, gain: 0.30, maxDist: 60,  cooldown: 0.10 }
});

export const WEATHER_AUDIO = Object.freeze({
  windMax: 0.14,
  rainMax: 0.22,
  roofRainMax: 0.16,
  frontRumbleMax: 0.08,
  rainHighCut: 4200,
  roofLowpass: 1100
});
```

```js
export function playWorldSound(id, x, y, listener, ctx) {
  const def = SFX[id];
  if (!def || def.files === 0) return null;

  const dx = x - listener.x;
  const dy = y - listener.y;
  const distance = Math.hypot(dx, dy);
  if (distance > def.maxDist) return null;

  const gain = spatialGain(distance, def.maxDist) * def.gain;
  if (gain < 0.01) return null;

  const src = ctx.createBufferSource();
  src.buffer = pickVariant(def, listener.seed);

  const pan = ctx.createStereoPanner();
  pan.pan.value = spatialPan(dx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = listener.indoors
    ? AUDIO_CONFIG.indoorCutoff
    : 12000;

  const amp = ctx.createGain();
  amp.gain.value = gain;

  src.connect(filter).connect(pan).connect(amp).connect(ctx.destination);
  src.start();
  src.onended = () => src.disconnect();
  return src;
}
```

Docelowo `pickVariant()` korzysta z seeda lokacji i licznika zdarzeń, a nie z `Math.random()`. `listener` zawiera `x`, `y`, `indoors`, `floor` i `seed`.

### Priorytety

1. Fabuła i drzwi wejściowe.
2. Zagrożenie pogodowe: pomruk frontu, nagły wiatr, blacha.
3. Zasoby i przeszukiwanie.
4. Tło: rzeka, szelest, agregat.

Maksymalnie 8 głosów. Jeśli limit jest pełny, nowy dźwięk z niższym priorytetem jest odrzucany, a nie kolejkowany w nieskończoność.

## 10. Kolejność wdrożenia

### Najmniejszy pierwszy krok

Dodać `js/audio.js` i podłączyć go w `index.html` bez żadnych plików audio:

1. Jeden `AudioContext` tworzony po pierwszym geście.
2. Funkcja `unlockAudio()` i obsługa `visibilitychange`.
3. Master gain 0,7 i trwałe wyciszenie w `localStorage`.
4. Proceduralny wiatr z jednego bufora różowego szumu.
5. Ikona głośnika w menu pauzy.

To jeden mały commit. Po nim gra ma cichy, żywy świat, a jeszcze nie pobiera ani jednego kilobajta dźwięku.

### Dalsze kroki

1. Dodać kroki na trzech podłożach i wybór podłoża z kafla mapy.
2. Dodać deszcz zewnętrzny i pod dachem oraz płynne przejście między nimi.
3. Dodać pomruk frontu i ograniczenie zasięgów w mgle i ulewie.
4. Dodać drzwi, przeszukiwanie, szelest, blachę i pochodnię.
5. Dodać rzekę i agregat z pannerem oraz tłumieniem za ścianą.
6. Dodać napisy dźwiękowe i test bez dźwięku.
7. Dopiero potem rozważyć muzykę.

## 11. Testy

1. **Pierwszy gest:** po tapnięciu „Start” `ctx.state === 'running'`; przed gestem nie ma dźwięku i nie ma błędu w konsoli.
2. **Wyciszenie:** wyłączenie dźwięku i odświeżenie strony zachowuje stan; suwak 0–100 działa bez trzasków.
3. **Tło:** przejście do innej aplikacji zawiesza kontekst; powrót nie tworzy drugiego `AudioContext` ani zdublowanego wiatru.
4. **Telefon wyciszony:** iPhone z przełącznikiem Silent i Android z głośnością mediów 0 nie grają, ale napisy dźwiękowe nadal się pokazują.
5. **Dach i piwnica:** ten sam deszcz jest wyraźnie cichszy i ciemniejszy pod dachem, a w piwnicy dochodzi krótki pogłos.
6. **Kierunek:** źródło po lewej ma pan < 0, po prawej > 0; poza zasięgiem nie gra wcale.
7. **Wydajność:** 60 s ruchu z deszczem, kroki i jednym źródłem punktowym nie przekracza 8 głosów; brak narastania liczby węzłów.
8. **Rozmiar:** pierwszy load audio ≤ 1,2 MB, całość ≤ 2,5 MB; gra działa z wyłączonym dźwiękiem od pierwszej klatki.

## 12. Otwarte decyzje

### 1. Czy w v1 jest muzyka?

**Zalecenie:** nie. Cisza i pogoda wystarczą. Muzykę dodajemy dopiero po zamknięciu systemu wnętrz i potrzeb rodziny.

### 2. Czy gra ma respektować wyciszenie telefonu?

**Zalecenie:** tak. Nie omijamy przełącznika Silent i nie ustawiamy `playback` dla gry. Wyciszony telefon oznacza cichą grę i widoczne napisy.

### 3. Czy napisy dźwiękowe są domyślnie włączone?

**Zalecenie:** tak, ale tylko jako jedna linia tekstu. Bez radaru, strzałek i ikon przez ściany. Gracz może je wyłączyć w ustawieniach.

### 4. Jaki jest twardy budżet audio?

**Zalecenie:** 2,5 MB na całość i 1,2 MB na pierwszy load. Jeśli projekt przekracza budżet, najpierw skracamy pętle, potem rezygnujemy z wariantów nagrań, nigdy z proceduralnego wiatru i deszczu.

## 13. Źródła

- MDN, *Autoplay guide for media and Web Audio APIs*: https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay
- Chrome for Developers, *Autoplay policy in Chrome*: https://developer.chrome.com/blog/autoplay
- Freesound, zasoby CC0: https://freesound.org/browse/tags/CC0/
- Creative Commons, CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/
- Kenney, audio: https://kenney.nl/assets?q=audio
- OpenGameArt: https://opengameart.org/
- Game Developer, *The Sound Design of Journey*: https://www.gamedeveloper.com/audio/the-sound-design-of-i-journey-i-
- Game Developer, *Audio Design Deep Dive: Inside*: https://www.gamedeveloper.com/audio/audio-design-deep-dive-using-a-human-skull-to-create-the-sounds-of-i-inside-i-
