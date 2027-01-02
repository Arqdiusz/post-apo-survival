# ARCHITECTURE.md — Mapa projektu, zasady „Biura AI” i start dla nowych wątków

> **Dla każdego AI (Claude, Antigravity, Perplexity) oraz nowej osoby w projekcie:**
> Przeczytaj ten plik **jako pierwszy** razem z `PROJECT_BRIEF.md`. Zawiera aktualny stan kodu, dokładną mapę modułów, kontrakty danych oraz zasady oszczędnej, bezbłędnej pracy.

- **Projekt:** Post-Apo Road Trip (przeglądarkowy survival drogi 2D, pixel art 1:1, HTML5 Canvas + czyste moduły ES6, bez bundlerów i bez frameworków).
- **Aktualna wersja gry:** `v0.5.133`.
- **Uruchomienie lokalne:** dowolny serwer statyczny w katalogu głównym, np.:
  ```bash
  python3 -m http.server 8000
  ```
  Następnie otwórz `http://localhost:8000/index.html`.
- **Szybka weryfikacja (przed każdym commitem):**
  ```bash
  node tests/smoke.mjs
  ```

---

## 1. Mapa plików i modułów (`js/`)

Cały projekt to czysty JS/HTML podzielony na wyspecjalizowane moduły:

| Plik | Linie | Dział | Za co odpowiada | Kluczowe eksporty / wejście |
|---|---:|---|---|---|
| `index.html` | 75 | **Szkielet HTML/CSS** | Minimalistyczny markup DOM + `<script type="module" src="./js/game.js">` | punkt startowy przeglądarki |
| `js/game.js` | ~1275 | **Główny koordynator** | Inicjalizacja świata/rancza, pętla `update`/`render`, obsługa `resizeCanvas`, klikanie mapy/obiektów i zapis/odczyt | `GAME_VERSION`, `startGame` |
| `js/hud.js` | ~520 | **Gameplay / UI** | DOM HUD (zasoby, zegar, statusy), Menu/Pauza + Panel Testowy (Dev), Pełny ekran, toasty, skróty `[P]`/`[F]`/`[Esc]` oraz integracja panelu `Rodzina [Tab]` | `createHudController` |
| `js/interactions.js` | ~385 | **Gameplay** | Wyzwalacze `[E]`, klikanie podświetlonych obiektów, wejścia/wyjścia z domów, przeszukiwanie mebli/POI, opał i karta mikro-eventów | `createInteractionController` |
| `js/engine.js` | 705 | **Engine** | Kolizje (OBB, koła, odcinki), sortowanie głębi DAG, lokalny A* `findPath` i `snapTargetToWalkable` | `WORLD_CONFIG`, `resolveCollisions`, `findPath`, `snapTargetToWalkable`, `renderWorldEntities` |
| `js/weather.js` | 2076 | **Engine** | Rozregulowany klimat (9 typów, brak pór roku), płynna rampa mgły → mleko, MEGA ulewa, noc, stożek latarki (`backscatter`), krąg pochodni, znaczniki zmysłowe | `createWeatherState`, `advanceWeather`, `getWeatherSeverityInfo`, `computeVisibilityLightParams`, `renderWeatherAtmosphere`, `renderDarknessSensoryCues` |
| `js/input.js` | 827 | **Engine** | Jednolite sterowanie PC (WASD + click-to-move) i Mobile (tylko poziom, na cały ekran, `Dotyk / Pad`), konwersja współrzędnych bufora | `createInputController`, `computeViewportLayout`, `clientToBufferCoords`, `drawMoveTargetMarker` |
| `js/worldGeo.js` | ~230 | **World** | Deterministyczna makro-geografia (W2.1/W2.3b): prawdziwe lasy, meandrujące rzeki, stawy (z wykluczeniem szosy), mosty, płytkie brody i ochrona rancza `(0,0)` | `GEO_CONFIG`, `FOREST_LAYOUT`, `getForestDepth`, `getForestType`, `RELIEF`, `getReliefHeight`, `isOnSlope`, `traceScarp`, `getBiomeAt`, `getWaterAt`, `sampleForestStrength`, `sampleWaterSignedDepth` |
| `js/poiPrefabs.js` | ~890 | **World** | Kompozycyjny, przyczynowy generator rzadkich POI (W2.3a+b): Wielka Pustka, Duże Farmy (`[E]`), rzadkie Wioski Outbackowe (3–5 budynków), trucki/przyczepy/zatoczki z kontenerem, samotne szopy i powalone drzewa w lesie | `generateChunkCausalPois` |
| `js/world.js` | ~2520 | **World** | Zunifikowany generator terenu (`Bayer 4×4` + fBm, zero szwów z `(0,0)`), lasy ze ściółką, rzeki/stawy/mosty/brody, drogi boczne z rozwidleniami, ogrodzenia pól z wyrwami, `blendPoiGround` | `ChunkManager`, `blendPoiGround` |
| `js/buildings.js` | 471 | **World** | Zabudowa rancza i przydrożnych domów-schronień (~80°), cienie, kolizje, wyzwalacz wejścia | `createRanchBuildings`, `getBuildingColliders`, `getActiveEntryTrigger`, `drawBuilding` |
| `js/ranchProps.js` | 417 | **World** | Rekwizyty rancza (wraki, traktor, wiata, sterty opału, ogrodzenie z bramami) | `createRanchProps`, `getRanchPropColliders` |
| `js/trees.js` | 717 | **World** | Organiczne 3-typowe pikselowe korony drzew i krzaków bez nakładających się pikseli | `drawTreeTrunk`, `drawTreeCrown`, `isUnderTreeCrown` |
| `js/wildlife.js` | 854 | **World** | Deterministyczne stada ptaków (reagują na fronty) i płochliwe jelenie (`wildlifeState.deers`) | `createWildlifeState`, `updateWildlife`, `renderWildlifeGround`, `renderWildlifeSky` |
| `js/family.js` | 795 | **Engine / Gameplay** | 3-osobowa rodzina (Ojciec, Matka, Dziecko), podążanie po śladzie lidera (*breadcrumb trail*), omijanie narożników, rysowanie sylwetek | `createFamily`, `updateFamily`, `drawCharacter` |
| `js/interiors.js` | 2363 | **Gameplay** | Wnętrza w **Stylu B** (`-3.5°`, wysoka ściana północna 22 px, cokoły 4 px, Aktywny Pokój, 6 wariantów + walidator BFS, wielokondygnacyjność `floors`) | `createLocationState`, `enterInterior`, `exitInterior`, `getInteriorInteractionTrigger`, `searchInteriorFurniture`, `renderInterior` |
| `js/inventory.js` | 984 | **Gameplay** | 6 ogólnych pul zasobów (`food`, `water`, `wood`, `meds`, `fuel`, `parts`), realistyczny loot per pokój, mikro-eventy `[E] Przeszukaj`, przepisy gotowania | `createInventory`, `addResource`, `spendResource`, `COOK_RECIPES`, `rollExteriorSearch` |
| `js/familyNeeds.js` | 1382 | **Gameplay** | Ukryte potrzeby `0–100`, 4-etapowa choroba, 3 progi udźwigu (`57 kg`), siekiera Ojca, latarka Ojca (`[F]`), pochodnia (`1 Opał`), gotowanie Matki, odpoczynek | `createSurvivalState`, `tickSurvivalNeeds`, `getCarryStatus`, `toggleFlashlight`, `rechargeFlashlight`, `igniteTorch`, `cookMealByMother`, `restInShelter` |
| `js/ui.js` | ~600 | **Gameplay** | Ikony SVG zasobów na HUD, panel rodziny `[Tab]`: podpisy i menu wokół postaci, obok panel boczny ze stanem rodziny albo wybranym modułem | `renderResourceHudHTML`, `createCampPanelUI` |
| `js/dialogue.js` | ~230 | **Gameplay** | Kolejka kwestii rodziny (`4/4..1/4`) + Kronika | `createDialogueState`, `queueDialogue`, `dismissDialogue`, `recordChronicle` |
| `js/gameLog.js` | ~100 | **Gameplay / narzędzia** | Dziennik diagnostyczny: stan rodziny i zapasów przed czynnością i po niej z ostatnich 8 h gry, kopiowany z menu | `createGameLog`, `copyText` |
| `js/childTalk.js` | ~230 | **Gameplay** | Pytania Dziecka: teksty, wybór rozmowy, odtwarzanie kwestii | `pickChildTalk`, `createTalkPlayer` |
| `js/film.js` | ~60 | **Gameplay** | Kadr filmowy scen w świecie: pasy, zbliżenie, podpowiedź | `createFilm` |
| `js/searchScenes.js` | ~90 | **Gameplay** | Scenki przy zdarzeniu podczas szukania: komentarze Matki i ustawienie „Scenki” | `getSearchScene`, `loadSceneSetting` |
| `js/childCrawl.js` | ~230 | **Gameplay** | Dziecko w aucie i zawalonej szopie: zasady miejsc i scena | `createChildCrawl`, `isShedJammed` |
| `js/tutorial.js` | ~270 | **Gameplay** | Samouczek: pulsujące podpowiedzi na czarnym pasie na środku ekranu, ramka wokół przycisku, „Pomoc” w menu | `TIPS`, `createTutorial`, `createTutorialView`, `createHelpView` |
| `js/shedRuin.js` | ~300 | **Engine** | Wygląd szopy z zapadniętym dachem i szopy, której połowa leży | `drawShedRuin` |
| `js/huntLesson.js` | ~270 | **Gameplay** | Pierwsza lekcja polowania: ujęcia filmowe, podejście, podpowiedzi, rozmowa | `createHuntLesson` |
| `js/lessonMemory.js` | ~45 | **Gameplay** | Czy lekcje były już widziane i ich pomijanie | `knowsLessons`, `skipLessons` |
| `js/ranchYard.js` | ~150 | **World** | Układ podwórza startowej farmy, inny w każdym świecie | `createRanchYard` |
| `js/hunting.js` | ~200 | **Gameplay** | Łuk: szansa, wprawa, wybór sarny, „poluj”, lot strzały, leżąca sarna i „zbierz” | `createHunt`, `resolveHunt`, `getCarcassInReach` |
| `js/missions.js` | ~300 | **Gameplay** | Małe misje: lista `MISSION_LIST` (co, komu, skutek, skąd rzeczy, koszt, teksty), start, naprawa. Nowa misja to jeden wpis | `tearClothes`, `startOnRest`, `searchForMaterial`, `mendMission` |
| `js/birdSound.js` | ~75 | **Engine** | Ptasie głosy robione w kodzie: ćwierkanie w spokojny dzień i krakanie samotnego ptaka | `createBirdVoices`, `isBirdWeather` |
| `js/difficulty.js` | ~40 | **Gameplay** | Trzy poziomy trudności: mnożniki zużycia i wybór zapamiętany na urządzeniu | `DIFFICULTIES`, `getDifficulty`, `loadDifficulty` |
| `js/heat.js` | ~150 | **Gameplay** | Upał: słońce i cień, przegrzanie, ostrzeżenia, udar | `HEAT`, `tickHeat`, `isScorching` |
| `js/wallTorches.js` | ~140 | **Gameplay** | Pochodnie na ścianach domu bez prądu: koszt, czas do rana, miejsca i rysunek | `lightTorches`, `getTorchCost`, `areTorchesLit`, `getTorchSpots`, `drawWallTorches` |
| `js/roadStop.js` | ~110 | **Gameplay** | Postój w drodze na wybrany czas: ile daje, przeczucie przy liczniku, szansa na zdarzenie | `recoverOnRoad`, `getStopForecast`, `getStopEventChance` |
| `js/badLeg.js` | ~150 | **Gameplay** | Ciężko skręcona noga: zgniły stopień, upadek, okład raz dziennie, wyjście mimo bólu, teksty kart | `isStepRotten`, `fallOnStep`, `getLaidUp`, `careForLeg`, `leaveWithBadLeg` |
| `js/expedition.js` | ~120 | **Gameplay** | Samotna wyprawa zdrowego rodzica: kiedy można, zdarzenie z wyborem, łup | `getTripRole`, `getTripObstacle`, `pickTripEvent`, `finishTrip` |
| `js/woodTrip.js` | ~165 | **Survival** | Samotne wyjście Ojca albo Matki po Opał: kto i kiedy może iść, zdarzenia, łup i urazy | `getWoodObstacle`, `getGoerObstacle`, `pickWoodEvent`, `finishWoodTrip` |
| `js/wolf.js` | ~260 | **Gameplay** | Zasady spotkania z wilkiem: zamiary, wspólne plany, rany, kiedy się pojawia | `canWolfAppear`, `getPlans`, `playTurn`, `applyBite`, `settleWolf` |
| `js/wolfScene.js` | ~430 | **Gameplay** | Przebieg spotkania: ślady, wrony, sylwetka, tury, kadr i przyciski planów | `createWolfScene` |
| `js/wolfArt.js` | ~200 | **Engine** | Rysunek wilka, oczu, śladów, wron, kamyka i krzyku | `drawWolf`, `drawWolfEyes`, `drawWolfTracks` |
| `js/spirits.js` | ~130 | **Gameplay** | Nastrój jako trudność i zmęczenie Dziecka długim marszem | `tickSpirits`, `getGloom`, `getMoodLevel`, `getLegsLevel` |
| `js/roomLight.js` | ~75 | **Engine** | Dokąd w domu dochodzi światło: ściany je zatrzymują, drzwi przepuszczają | `getLitArea` |
| `js/indoorLight.js` | ~215 | **Engine** | Światło w pokoju: cienie mebli i ludzi od latarki, ognia i pochodni, kurz w smugach, dom odsłaniany po wejściu | `drawCastShadows`, `drawBeamDust`, `drawCarriedDust`, `drawReveal` |
| `js/weatherOmen.js` | ~65 | **Gameplay** | Przeczucie Matki przed frontem: zbliżenie kamery i jej zdanie | `createWeatherOmen` |
| `js/together.js` | ~60 | **Gameplay** | Wspólny czas: zajęcia, skutki, zdania do sceny, znalezienie książki | `TOGETHER`, `findBook`, `sanitizeTogether` |
| `js/drops.js` | ~70 | **Gameplay** | Wyrzucone rzeczy na ziemi: paczki, czas leżenia, rysunek | `addDrop`, `getDrops`, `getDropInReach`, `drawDrop`, `sanitizeDrops` |
| `js/panelGuide.js` | ~30 | **Gameplay** | Teksty poradnika pod „i” w panelu rodziny | `PANEL_GUIDE` |
| `js/canvasLoss.js` | ~65 | **Engine** | Po powrocie z innej aplikacji zamawia ponowne narysowanie terenu, cieni i koron, które telefon skasował w tle | `watchCanvasLoss` |
| `js/natureSigns.js` | ~130 | **Engine** | Rosa, poranna mgiełka i świetliki liczone z pory dnia i pogody, bez zapisywanego stanu | `getNatureSigns`, `renderDew`, `renderGroundMist`, `renderFireflies` |
| `js/sunShadow.js` | ~220 | **Engine** | Kierunek i siła cieni, barwa dnia, warstwa cieni pod postaciami | `getSunShadow`, `getDayTint`, `createSunShadowLayer` |
| `js/wetGround.js` | ~400 | **Engine** | Mokra ziemia: kałuże z numeru świata, mokry asfalt, kręgi po kroplach, odbicia postaci i światła. Wilgotność liczy `js/weather.js` (`tickWetness`) | `createWetGround`, `getPuddles` |
| `js/windField.js` | ~140 | **Engine** | Fale wiatru w trawie i zbożu: kępy z numeru świata, podmuch biegnący z wiatrem, kafle malowane 12 razy na sekundę | `createWindField`, `getGustAt`, `getWavePower` |
| `js/frontShadow.js` | ~125 | **Engine** | Cień frontu: brzeg chmury nasuwa się od strony wiatru, po froncie zjeżdża z pola | `createFrontShadow`, `getFrontShade` |
| `js/hail.js` | ~160 | **Engine** | Grad w burzy, deszczu i wichurze: pory opadów z numeru frontu, ziarna w locie, odbicia, warstwa na ziemi i topnienie | `getHailWindows`, `getHailWindow`, `getHail`, `createHailGround`, `drawHailFall` |
| `js/hailStrike.js` | ~430 | **Survival** | Duży grad: cienie i spadające bryły, celowanie, skulenie się, skutki trafień, ślady na ziemi przez dwa dni i kwestie rodziny. Liczby w `HAIL_STRIKE` | `createHailStrikes`, `createHailScars`, `applyHailHit`, `trackHail`, `getHailLine` |
| `js/guitar.js` | ~80 | **Gameplay** | Gitara w salonie na ranczu: miejsce pod ścianą, wzięcie, rysunek | `getGuitarSpot`, `takeGuitar`, `drawStandingGuitar` |
| `js/guitarScene.js` | ~90 | **Gameplay** | Znalezienie gitary: zbliżenie pod dachem, rozmowa Ojca z Matką, późniejsze pytanie Dziecka | `createGuitarScene`, `GUITAR_QUESTION` |
| `js/song.js` | ~50 | **Engine** | Piosenka Ojca: odtworzenie i wyciszenie `assets/sfx/guitar-song.ogg` (robi ją `tools/guitar-song.sh`) | `createSong` |
| `js/demo.js` | ~75 | **Engine** | Wersja demo: wybrane mapy, ukrycie narzędzi testowych, koniec po pierwszej dobie, plansza | `isDemo`, `DEMO_SEEDS`, `isDemoOver`, `createDemo` |
| `js/clippings.js` | ~175 | **Engine** | Stare gazety w domach: osiem wycinków w stałej kolejności, rozmowy po lekturze, miejsce na podłodze, stan do zapisu | `CLIPPINGS`, `getPaper`, `readPaper`, `drawPaper`, `sanitizeClippings` |
| `js/clippingView.js` | ~290 | **UI** | Gazeta z bliska: kartka, rysunki w tonach druku, zamykanie dotknięciem | `createClippingView` |
| `js/nightWeather.js` | ~75 | **Gameplay** | Ocena nadchodzącej nocy, zdania na wieczór i karty po załamaniu pogody we śnie | `getNightSign`, `getEveningLine`, `NIGHT_BREAKS`, `WAKE_WOOD` |
| `js/nightMarch.js` | ~45 | **Gameplay** | Noc na dworze: większy chłód, cięższy marsz, senne Dziecko, ulga z pochodni | `getNightCold`, `getNightFatigue`, `isChildSleepy`, `getSleepyLine` |
| `js/generator.js` | ~170 | **Gameplay** | Żółte agregaty: usterki, naprawa za Części, prąd z Paliwa, rysunek | `GENERATOR`, `GENERATOR_FAULTS`, `getPowerHours`, `drawGenerator` |
| `js/meals.js` | ~240 | **Gameplay** | Śniadanie, obiad i kolacja: pory, porcje, rytm dnia; premia główna, dodatek i wywar | `MEALS`, `planMeal`, `applyDishBuff`, `applySmallMeal`, `getPremium`, `finishNight` |
| `js/roadEvents.js` | ~220 | **Gameplay** | Losowe zdarzenia na postoju w drodze | `ROAD_EVENTS`, `rollRoadEvent` |
| `js/lure.js` | ~50 | **World** | Błysk w oddali: drzwi szop i blacha kontenerów w mroku | `LURE`, `isLure`, `getLureGlow` |
| `js/restScene.js` | ~400 | **Gameplay / UI** | Scena upływu czasu: układ postaci i rzeczy, zdania, pasek czasu, zbliżenie | `createRestScene` |
| `js/skyLight.js` | ~45 | **World** | Słońce i księżyc według godziny, światło z okien | `getWindowLight` |
| `js/intro.js` | ~130 | **Gameplay / UI** | Czołówka twórcy na czas wczytywania: uruchamia ją, pomija po dotknięciu, `introStarted` i `markGameReady` dla `game.js` | `introStarted`, `markGameReady` |
| `js/introLogo.js` | ~600 | **Gameplay / UI** | Rysunek czołówki ARQDIUSZ klatka po klatce: czysta funkcja czasu, bez DOM | `createIntroLogo` |
| `js/introPlayer.js` | ~80 | **Gameplay / UI** | Zegar czołówki: czekanie na grę, koniec | `createIntroPlayer` |
| `js/introWorker.js` | ~15 | **Gameplay / UI** | Czołówka w osobnym wątku, płynna mimo układania świata | (wątek roboczy) |
| `js/startScreen.js` | ~80 | **Gameplay / UI** | Ekran startowy: dalej, nowa droga, zachęta do poziomu | `createStartScreen` |
| `js/audio.js` | ~195 | **Engine** | Dźwięk: jeden `AudioContext` po pierwszym dotknięciu, wiatr z szumu zależny od pogody i miejsca, głośność i wyciszenie w `localStorage` | `createAudio`, `getWindMix`, `createWind` |
| `js/footsteps.js` | ~90 | **Engine** | Kroki rodziny: który moment to krok, głośność osób, brzmienie podłoża (`SURFACES`) z dwóch nagrań: żwir i deski (`assets/sfx/steps-*.ogg`) | `createFootsteps`, `createStepWatch` |
| `js/music.js` | ~85 | **Engine** | Muzyka co jakiś czas: lista utworów, pora i pogoda, przerwy; plik pobiera się dopiero, gdy ma zagrać (`assets/music/`) | `createMusic`, `pickTrack`, `TRACKS` |
| `js/rainSound.js` | ~105 | **Engine** | Deszcz robiony w kodzie: szum i krople na ziemi albo na dachu, zależnie od miejsca | `createRain`, `getRainMix` |
| `js/nightLesson.js` | ~125 | **Gameplay** | Pierwszy wieczór: krótka scena o zmierzchu (dach i opał na noc), zdanie Matki pod dachem | `createNightLesson`, `getShelterLine` |
| `js/powerLesson.js` | ~115 | **Gameplay** | Start po zmroku: godzina początku nowej gry i lekcja agregatu na ranczu | `EVENING_START_HOUR`, `createPowerLesson` |
| `js/soundEffects.js` | ~45 | **Engine** | Krótkie dźwięki czynności (`EFFECTS`), po kilka wariantów z `assets/sfx/` | `createSoundEffects`, `loadSound` |
| `js/dialogueView.js` | ~50 | **Gameplay / UI** | Kwestie rodziny jako tekst nad krajobrazem. Style całego interfejsu: `css/ui.css` | `createDialogueView` |
| `js/floatingText.js` | 152 | **Gameplay** | Krótkie unoszące się etykiety nad obiektami (`+1 Woda`, `+1 Opał`, `Pusto`) | `createFloatingTextState`, `spawnFloatingText`, `renderFloatingTexts` |
| `js/worldCondition.js` | ~50 | **World** | Odmiana świata po przeczekanej pogodzie: kiedy zaczynają się podtopienia albo śnieg, jak długo trwają i jak ustępują | `CONDITION`, `FLOOD`, `SNOW`, `getConditionLevel`, `tryStartCondition` |
| `js/forestHazards.js` | ~260 | **Gameplay** | Zagrożenia w głębi lasu: szanse, limity, ostrzeżenie i czas na reakcję, karty. Czysta logika; pętla w `game.js` (`updateForestHazards`) | `rollForestHazard`, `stepWarning`, `applyHazard` |
| `js/injuries.js` | ~100 | **Gameplay** | Urazy (`member.injury`): tempo, udźwig, gojenie, zakażenie, Leki | `INJURIES`, `tickInjury` |
| `js/testScenario.js` | ~110 | **Gameplay** | Losowane sytuacje startowe z numerem (`?test=1234`): miejsce, pora, pogoda, zapasy, stan rodziny | `createScenario`, `getActiveScenario` |
| `js/searchedLook.js` | ~150 | **World** | Wygląd obiektów i budynków po przeszukaniu oraz oznaczanie koliderów drewna (`clearedBy`), które znikają po zebraniu | `drawSearchedProp`, `drawSearchedBuilding`, `getPropCollider` |
| `js/interiorPlan.js` | ~820 | **World** | Generator układu pomieszczeń: cztery układy domu (korytarz w głąb, sień z łazienką na końcu, dzienna połowa z korytarzem do sypialni, chatka z izbą), dozwolone drzwi (`DOOR_PAIRS`), udziały pokoi (`SHARES`), okna, meble. Czyste dane bez Canvas | `generateInteriorPlan`, `getInteriorShape`, `cutWallsByDoors` |
| `js/bodyLuck.js` | ~95 | **Gameplay** | Zmienny los ciała: zmęczenie po pracy i tempo potrzeb w widełkach, przesuwane troską o rodzinę. Każda praca męczy przez `addStrain` | `setBodyClock`, `addStrain`, `getNeedFactor`, `getCare` |
| `js/shopFurniture.js` | ~215 | **World** | Rysunek wyposażenia sklepiku (regały, półki, lada, lodówka, skrzynki, wózek). Budynek z `use: 'shop'` dostaje układ `planShop` z `interiorPlan.js` | `drawShopFurniture`, `drawShopLitter`, `SHOP_RISE` |
| `js/homeFurniture.js` | ~585 | **World** | Rysunek mebli mieszkalnych (`style` = tkanina i drobiazgi, `finish` = drewno albo emalia), `facing` = strona, w którą patrzy front (nadaje ją `assembleFloor` według ściany), stan po przeszukaniu oraz gazety, książki i ubrania po dawnych gościach | `drawHomeFurniture`, `drawSpill`, `getHomeRise` |
| `js/furniture.js` | ~400 | **World** | Wybór rysunku mebla, wyposażenie piwnicy i strychu, chodniki, schody, drabiny i włazy | `drawFurnitureItem`, `drawFloorLink`, `drawHallRunner` |
| `js/badDream.js` | ~80 | **Gameplay** | „Zły sen”: przebieg sekwencji (odbarwienie → błysk → pobudka) i jej obraz. Skutki w `familyNeeds.js`, cofnięcie świata w `game.js` | `startBadDream`, `updateBadDream`, `renderBadDream` |
| `js/verticalAccess.js` | ~120 | **Gameplay** | Zasady trudnych wejść: koszt i szanse łomu, szczeliny dla Dziecka, przestroga Matki. Czyste dane; karty wyboru w `interactions.js`, stan w `interiors.js` (`opened`, `attempts`) | `getBlockerOptions`, `resolveBlocker`, `createGap`, `resolveGap` |
| `js/save.js` | ~440 | **Gameplay** | Serializacja, walidacja i zapis (tylko przy odpoczynku pod dachem) w `localStorage` (`post_apo_road_trip_save_v1`), ostatni bezpieczny odpoczynek (`post_apo_road_trip_checkpoint_v1`) i seed nowej gry z zachowaniem kompatybilności wstecznej | `serializeGameState`, `saveGame`, `loadGame`, `clearSave` |

---

## 2. Główne kontrakty danych (czego pilnować przy zmianach)

- **Pamięć świata (`world.js`):** zapis trzyma `worldMemory` (`epoch` i poznane chunki). „Zły sen” woła `dreamWorldAnew`: poznane chunki zachowują swoją epokę, reszta dostaje nową, czyli inne domy, wraki i łup. Drogi, woda i lasy zależą tylko od seeda. Id obiektów z epoki > 0 mają przyrostek `~epoka`.

1. **`inventory`** — zawsze dokładnie 6 ogólnych pul (zero pojedynczych przedmiotów typu „puszka grochu”):
   `{ food, water, wood, meds, fuel, parts }`.
2. **`survivalState`** (`js/familyNeeds.js`):
   - `members`: `{ father, mother, child }` — każdy ma ukryte `water`, `food`, `warmth`, `fatigue`, `morale`, `health` (0–100), `illness: { stage, t, severity }`, `buff`.
   - `axe`: `{ state: 'sharp'|'dull'|'broken', usesLeft }` — wbudowane narzędzie Ojca.
   - `flashlight`: `{ active, charge }` (start `65`, pobór `12.5/h`, `1 Część = +30%`).
   - `torch`: `{ active, burnHoursLeft, wetTimer }` (`1 Opał = 1.5 h`, gaśnie po `8 s` w MEGA ulewie).
3. **`getCarryStatus(survivalState, inventory)`**:
   - Zwraca `{ weight, capacity, ratio, tier, overencumbered, speedMultiplier, fatigueMultiplier }`.
   - Baza nośności: `Ojciec 32 kg + Matka 18 kg + Dziecko 7 kg = 57 kg` (skalowane zdrowiem i zmęczeniem).
   - 3 progi: `comfort` (`≤0.70`, `1.00×`), `heavy` (`≤1.00`, `0.82×` / zmęczenie `1.35×`), `overloaded` (`>1.00`, `0.58×` / zmęczenie `1.90×`).
4. **`locationState`** (`js/interiors.js`):
   - `{ mode: 'exterior'|'interior', worldSeed, locationId, activeInterior, returnPos, visited }`.
   - Każdy budynek (ranczo lub przydrożny POI) ma unikalne `building.id` → `locationId = "interior:" + building.id`.
   - Układ domu zapisuje się tylko jako `visited[id].variantId`: `0–5` to dawne stałe układy (stare zapisy), `6` (`GENERATED_VARIANT_ID`) to generator. Plan odtwarza się z seeda lokacji i bryły budynku, więc **zmiana reguł w `interiorPlan.js` lub `createHouseShape` zmienia odwiedzone już domy w istniejących zapisach**. Przy takiej zmianie dodaj nowy numer układu.
   - Kondygnacje: `building.levels = { upper, attic, cellar }` (`null` / `'open'` / `'blocked'`) → `activeInterior.floors[1 | 2 | -1]`. Zmienia je tylko `switchInteriorFloor`. Zapis trzyma `location.floor`. Przejścia są w `floor.links`.
5. **`wildlifeState`** (`js/wildlife.js`):
   - Jelenie są przechowywane pod kluczem **`wildlifeState.deers`** (nie `deer`).
6. **Seed świata** — `WORLD_CONFIG.seed` ustawia tylko `setActiveWorldSeed()` / `activateNewWorld()` raz, na starcie `js/game.js`, przed budową świata. Seed `post-apo-road-trip` musi dawać dokładnie dawną mapę (stare zapisy).
7. **Wczytywanie terenu** — `ChunkManager.prefetchAround()` liczy teren za kadrem porcjami wierszy (`fillTerrainPixels(..., rowStart, rowEnd)`). W pętlach pikselowych nie używaj `Math.hypot` (jest wielokrotnie wolniejszy od `Math.sqrt`).
8. **CSS** — `css/tailwind.css` jest generowany; komenda w `README.md`. Bez skryptów z CDN.

---

## 3. Niezmienniki projektu (NIE ZMIENIAJ bez wyraźnej decyzji użytkownika)

- **Rozdzielczość logiczna `960×540`** (na komputerze kadr dopasowuje się do proporcji okna: `computeViewportLayout` w `js/input.js`, od `960×540` do `1306×540` albo `960×724`; ekran startowy pokazuje na chwilę jeszcze szerszy: `setViewSize`; kod liczy kadr z `WORLD_CONFIG.viewW/viewH`, a mapę z `chunkW/chunkH`), ostre skalowanie `nearest-neighbor` (1:1), kąt kamery na zewnątrz `~80°`, mikro-skala postaci.
- **Zunifikowany świat bez szwów:** chunk `(0,0)` i wszystkie pozostałe chunki muszą korzystać z tego samego generatora w `js/world.js`.
- **Determinizm:** wyłącznie `mulberry32` / funkcje haszujące — **zero `Math.random()`** w logice świata, pogody, lootu i potrzeb. Jedyny wyjątek od determinizmu to wylosowanie seeda nowej gry (`createNewWorldSeed`).
- **Wnętrza w Stylu B:** kąt `-3.5°`, wysoka ściana północna `22 px` nad podłogą, niskie cokoły działowe `4 px`, aktywny pokój z półmrokiem sąsiednich.
- **Kanon świata:** brak zombie, mutantów, frakcji, stałej bazy, grindu, respawnu zasobów i 18 pasków HP; rozregulowany klimat bez klasycznych pór roku.
- **Sterowanie wieloplatformowe:** nigdy nie psuj równoczesnego działania WASD + click-to-move (PC) oraz trybu `Dotyk / Pad` w układzie `65%/35%` (Mobile Portrait).

---

## 4. Organizacja „Biura AI” i oszczędny cykl pracy

Aby nie przepalać limitów tokenów i unikać regresji:

1. **Małe i średnie zmiany (1–3 pliki):** wykonuje bezpośrednio **Główny Koordynator / Lead Architect** w jednym wątku — bez powoływania subagentów.
2. **Stałe „Biuro 3 specjalistów” (tylko dla dużych, niezależnych prac):**
   - Jeśli praca wymaga równoległych zmian w odrębnych działach, utrzymujemy maksymalnie **3 stałych, reużywanych specjalistów**: **Engine**, **World**, **Gameplay**.
   - **ZAKAZ** tworzenia nowego jednorazowego subagenta do każdej drobnej poprawki (nowy wątek czyta pliki od zera i wielokrotnie zwiększa koszt). Kolejne zlecenia idą do tego samego stałego wątku; świeży wątek otwieramy dopiero przy nowym dużym kamieniu milowym.
3. **Praca w małych, przetestowanych paczkach:**
   - Zamiast 10 osobnych mikro-commitów zbieramy 3–6 uwag z sesji testowej i wdrażamy je razem (chyba że jedna szybka zmiana odblokowuje wygodne testowanie).
4. **Obowiązkowa checklista przed każdym `commit + push`:**
   - [ ] Sprawdzenie składni `node --check js/*.js` (oraz modułu w `index.html`).
   - [ ] Odpalenie `node tests/smoke.mjs` (od Etapu 2).
   - [ ] Przy zmianach wyglądu lub sterowania — jeden pasujący scenariusz `node tests/playthrough.mjs <nazwa>` (zasady w `AGENTS.md`).
   - [ ] Aktualizacja `GAME_VERSION` (jeśli zmienia się build gry), `TASKS.md` i `PROJECT_BRIEF.md`.
   - [ ] Krótki, zrozumiały raport końcowy (co zmieniono, jak sprawdzić, co dalej).

---

## 5. Indeks dokumentacji i specyfikacji (`docs/`)

- `docs/GAME_RULES.md` — obowiązujące zasady gry, decyzje Arka, liczby i historia wersji.
- `PROJECT_BRIEF.md` — wizja, kanon, aktualny stan i otwarte decyzje.
- `AGENTS.md` — role i twarde reguły techniczne.
- `STYLE_GUIDE.md` — paleta barw, pixel art 1:1 i Styl B wnętrz.
- `WORLD_GENERATION.md` — kanon świata, pogody, rodziny i podróży.
- `CODING_STANDARDS.md` — standardy ES6, wersjonowanie i workflow Git.
- `TASKS.md` — pełna historia ukończonych zadań i szablon raportu.
- `INTERIORS_SPEC.md` — specyfikacja wnętrz.
- `docs/RESEARCH_BRIEF.md` — instrukcja kontekstowa dla researchu (np. Perplexity). **Uwaga dla Perplexity:** zawsze krótki, unikalny tytuł w 1. linii promptu, a odwołanie do `docs/RESEARCH_BRIEF.md` w 2. linii.
- Gotowe specyfikacje i roadmapy w `docs/`:
  - **`WORLD_V2_ROADMAP.md`** — **aktywny roadmap przebudowy świata („Gra Drogi”: biomy, lasy, woda/rzeki, rzadkie dopieszczone POI z ciągiem przyczynowym, stany Przed/Po, znaczniki za dnia — etapy `W2.0–W2.5`)**.
  - Stan wszystkich raportów (co działa, co zostało): `WORLD_V2_ROADMAP.md` §4.2.
  - `WEATHER_SPEC.md`, `EVENTS_SPEC.md`, `FAMILY_MODEL_SPEC.md`, `WORLD_GEN_SPEC.md`, `RESOURCE_ECONOMY_SPEC.md`, `UI_CONTROLS_SPEC.md`, `ENCOUNTERS_TURN_SPEC.md`, `VISIBILITY_CARRY_SPEC.md`, `VERTICAL_ACCESS_SPEC.md`.

---

## 6. Plan porządkowania fundamentów (ukończony)

| Etap | Zakres | Status |
|---|---|---|
| **Etap 1** | Sprzątnięcie starych subagentów, utworzenie `ARCHITECTURE.md` i aktualizacja `AGENTS.md` | **Ukończony** |
| **Etap 2** | Automatyczny skrypt testowy `tests/smoke.mjs` (świat, A*, wnętrza BFS, udźwig, światło, zapis) | **Ukończony** |
| **Etap 3** | Rozbicie `index.html` (cz. 1): wydzielenie `js/hud.js` i `js/interactions.js` + test | **Ukończony** |
| **Etap 4** | Rozbicie `index.html` (cz. 2): wydzielenie `js/game.js` (75 linii w `index.html`) + podgląd Desktop/Mobile | **Ukończony** |

**Aktualny kolejny priorytet:** przebudowa świata wg `docs/WORLD_V2_ROADMAP.md` (bieżąca kolejka w §4.3).
