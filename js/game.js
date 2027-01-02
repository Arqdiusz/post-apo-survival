// game.js — główny punkt wejścia gry, inicjalizacja świata/rancza, pętla update/render i obsługa resize.
// Wydzielone z index.html w Etapie 4 porządkowania fundamentów.
import { WORLD_CONFIG, setViewSize, setActiveWorldSeed, activateNewWorld, ROAD_CONFIG, BAYER4, seedToUint32, fbmTerrain, getGlobalMainRoadX, getRanchDirtRoadY, ChunkManager, updateCamera, rememberVisibleChunks, getTerrainSpeed, isOnRoad, isNearScarp, getScarpsInBounds, setFloodLevel, getActiveFloodLevel, setSnowLevel, getActiveSnowLevel, drawPropContact, getWorldMemory, setWorldMemory, dreamWorldAnew } from './world.js';
import { WADING, SNOW_WALK, getConditionLevel, tryStartCondition } from './worldCondition.js';
import { sampleWaterSignedDepth, sampleFloodDepth, RELIEF, getHillInCell, isSnowDrift, getWaterAt, FOREST_LAYOUT, getForestDepth, getForestTrailDistance, getForestType, isForestGlade } from './worldGeo.js';
import { TREE_MIN_RADIUS, TREE_TRUNK_RADIUS, createTree, drawBush, drawTreeContact, drawTreeTrunk, drawTreeCrown, isTreeVisible, isUnderTreeCrown, forgetCrownSprites, setSnowOnTrees } from './trees.js';
import { DEFAULT_FAMILY_VARIANT, PLAYER_R, FOLLOWER_R, createFamily, updateFamily, updateFacing, drawCharacter, setFigureSun } from './family.js';
import { createRanchBuildings, getBuildingColliders, isBuildingVisible, drawBuildingContact, drawBuilding, isOverBuilding, setShedRuins, setSnowOnRoofs } from './buildings.js';
import { makeCircle, resolveCollision, snapTargetToWalkable, findPath, renderWorldEntities } from './engine.js';
import { createRanchYard } from './ranchYard.js';
import { RESOURCE_LABELS, RESOURCE_TYPES, createInventory, addResource } from './inventory.js';
import { createLocationState, hashLocationSeed, enterInterior, exitInterior, switchInteriorFloor, getAdaptiveInteriorZoom, getInteriorInteractionTrigger, getInteriorTapTarget, cleanVisitedRecord, renderInterior, drawWindowLight, getFloorDimAlpha, INTERIOR_TARGET_ANGLE } from './interiors.js';
import { createDialogueState, queueDialogue, dismissDialogue, updateDialogue, recordChronicle } from './dialogue.js';
import { createAudio } from './audio.js';
import { introStarted, markGameReady } from './intro.js';
import { START_VIEW_SCALE, createStartScreen } from './startScreen.js';
import { createRestScene } from './restScene.js';
import { getGuitarTalk } from './together.js';
import { watchCanvasLoss } from './canvasLoss.js';
import { drawBeamDust, drawCarriedDust, drawReveal } from './indoorLight.js';
import { GUITAR_RANGE, getGuitarSpot } from './guitar.js';
import { GUITAR_QUESTION, createGuitarScene } from './guitarScene.js';
import { CLIPPINGS, PAPER_RANGE, getClippingTalk, getPaper, readPaper } from './clippings.js';
import { loadSceneSetting, saveSceneSetting } from './searchScenes.js';
import { createClippingView } from './clippingView.js';
import { createWetGround } from './wetGround.js';
import { createWindField } from './windField.js';
import { createFrontShadow } from './frontShadow.js';
import { createHailGround, drawHailFall, getHail, getHailWindow } from './hail.js';
import { HAIL_STRIKE, applyHailHit, createHailScars, createHailStrikes, getHailLine, trackHail } from './hailStrike.js';
import { createSunShadowLayer, getDayTint, getSunBreak, getSunShadow, isInShade } from './sunShadow.js';
import { getNatureSigns, renderDew, renderFireflies, renderGroundMist } from './natureSigns.js';
import { createHunt, createHuntingState, COLLECT, getCarcasses, getHuntObstacle, resolveHunt } from './hunting.js';
import { LESSON_SHOT, createHuntLesson } from './huntLesson.js';
import { createNightLesson, getShelterLine, isFirstNightHour } from './nightLesson.js';
import { EVENING_START_HOUR, createPowerLesson } from './powerLesson.js';
import { getLitArea } from './roomLight.js';
import { isScorching } from './heat.js';
import { DIFFICULTIES, loadDifficulty, saveDifficulty } from './difficulty.js';
import { createWeatherOmen } from './weatherOmen.js';
import { createFilm } from './film.js';
import { forgetShedRuins } from './shedRuin.js';
import { applyBite, avoidWolf, canWolfAppear, getNextKind, settleWolf, WOLF } from './wolf.js';
import { createWolfScene } from './wolfScene.js';
import { createChildCrawl, createCrawlState } from './childCrawl.js';
import { getWindowLight } from './skyLight.js';
import { createChildTalkState, createTalkPlayer, pickChildTalk, sanitizeChildTalk } from './childTalk.js';
import { consumeLessonSkip, knowsLessons, rememberLessons, requestLessonSkip, skipLessons } from './lessonMemory.js';
import { createHelpView, createTutorial, createTutorialView } from './tutorial.js';
import { createDialogueView } from './dialogueView.js';
import { createFloatingTextState, updateFloatingTexts, renderFloatingTexts, spawnFloatingText, getResourceFloatColor } from './floatingText.js';
import { createWeatherState, advanceWeather, getMotherWeatherLine, getWeatherWindVector, getWeatherSeverityInfo, getRoomGloom, getSkyClarity, computeVisibilityLightParams, forgetCloudSprite, renderWeatherGroundEffects, renderWeatherAtmosphere, renderWeatherOutside, renderDarknessSensoryCues, setTimeOfDayForDev, setWeatherPresetForDev, getFormattedGameClock } from './weather.js';
import { createWildlifeState, updateWildlife, renderWildlifeGround, renderWildlifeSky, scareDeer, stageDeer } from './wildlife.js';
import { addStrain, setBodyClock } from './bodyLuck.js';
import { createSurvivalState, getCarryStatus, tickSurvivalNeeds, getFamilyMoveSpeedMultiplier, getCollapsedRole, getMemberQualitativeStatus, applyBadDreamWake, getExtraWood, getNightKind, getNightWood, FAMILY_ROLES, LIGHT_CONFIG, toggleFlashlight } from './familyNeeds.js';
import { getNightSign } from './nightWeather.js';
import { getNightCold, getNightFatigue, getSleepyLine, isChildSleepy } from './nightMarch.js';
import { saveGame, loadGame, saveCheckpoint, loadCheckpoint, saveSuspended, loadSuspended, clearSave, createNewWorldSeed, getStartHour } from './save.js';
import { BAD_DREAM_LINES, createBadDreamState, startBadDream, updateBadDream, renderBadDream } from './badDream.js';
import { createInputController, computeViewportLayout, clientToBufferCoords, drawMoveTargetMarker, isTouchDevice, saveMobileControlMode, MobileControlMode, LayoutMode } from './input.js';
import { getPropCollider, drawSearchedProp } from './searchedLook.js';
import { FOREST_HAZARDS, rollForestHazard, pickVictim, applyHazard, createWarning, stepWarning, getHazardCard, getInjuryLine } from './forestHazards.js';
import { createDemo, isDemo, takeDemoSeed } from './demo.js';
import { createScenario, getActiveScenario, getScenarioSeed, parseScenarioNumber } from './testScenario.js';
import { createHudController } from './hud.js';
import { getClothesMarks, leaveHouse } from './missions.js';
import { createGameLog } from './gameLog.js';
import { addDrop, getDrops } from './drops.js';
import { LURE, getLureGlow, getLurePoint, isLure, renderLureLight } from './lure.js';
import { areTorchesLit, getFlame, getTorchSpots, isHouseTorchlit } from './wallTorches.js';
import { canStartGenerator, createGeneratorProp, drawGenerator, getPowerHours, isGeneratorBroken } from './generator.js';
import { createInteractionController } from './interactions.js';

(function () {
  'use strict';
  // Zapis gry wraca na swoją mapę; nowa gra dostaje nowy seed. Musi być przed budową świata.
  // Scenariusz testowy z adresu `?test=1234` zaczyna grę od nowa; po starcie znika z adresu, żeby odświeżenie wracało do gry.
  const scenarioNumber = isDemo ? null : parseScenarioNumber(new URLSearchParams(window.location.search).get('test'));
  if (scenarioNumber) window.history.replaceState(null, '', window.location.pathname);
  const restSave = scenarioNumber ? null : loadGame();
  const suspended = restSave && loadSuspended(restSave.worldSeed);
  const initialSave = suspended || restSave;
  if (scenarioNumber) setActiveWorldSeed(getScenarioSeed(scenarioNumber));
  else if (initialSave && initialSave.worldSeed) {
    setActiveWorldSeed(initialSave.worldSeed);
    setWorldMemory(initialSave.worldMemory);
  }
  else activateNewWorld(isDemo ? takeDemoSeed : createNewWorldSeed);
  // Rozmiar bufora: zmienia go resizeCanvas na czas widoku z daleka za ekranem startowym
  let W = WORLD_CONFIG.viewW;
  let H = WORLD_CONFIG.viewH;
  const FOOTPRINT = Object.freeze({ step: 5, lifeSec: 10 });
  // Słowa Matki, gdy odmiana świata się zaczyna, słabnie i mija
  const CONDITION_LINES = {
    flooded: [
      'Słyszycie? Woda wyszła z brzegów. Na zewnątrz wszystko wygląda inaczej.',
      'Woda powoli opada. Widać już, dokąd sięgała.',
      'Woda zeszła. Zostało błoto i cisza.'
    ],
    snow: [
      'Cicho jakoś… Zasypało wszystko. Rzeka chyba stanęła.',
      'Kapie z dachu. Śnieg siada, uważajcie na lód.',
      'Śnieg puścił. Znowu widać ziemię.'
    ]
  };
  const GAME_VERSION = 'v0.5.133';
  const VERSION_LABEL = isDemo ? `${GAME_VERSION} · demo` : getActiveScenario() ? `${GAME_VERSION} · test ${getActiveScenario()}` : GAME_VERSION;
  const GAME_TIME_SCALE = 0.75; // 2x wolniejsze mijanie czasu (1 h gry ≈ 80 s realnych)
  /** Bez światła: piwnica nie ma okien, strych prawie nie ma. */
  const DIM_ROOM_MAX = 0.48;
  const WANTS_LIGHT = 0.4; // od takiego półmroku w domu widać przycisk latarki
  const FLOOR_DARKNESS = Object.freeze({ '-1': 0.94, 2: 0.6 });
  const VERSION_COLOR = '#b3a98f';
  const FORGOTTEN_LIGHT_SEC = 3; // tyle w jasnym miejscu i światło wygląda na zapomniane
  const VERSION_FONT = '10px monospace';
  const FAMILY_TAP_RADIUS_PX = 26;
  const DOUBLE_TAP = { ms: 450, px: 32 };
  /** Odsunięcie numeru wersji od rogu: zaokrąglony ekran telefonu nie może go zakryć. */
  const VERSION_MARGIN = Object.freeze({ x: 40, y: 14 });
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const buffer = document.createElement('canvas');
  buffer.width = W; buffer.height = H;
  const bctx = buffer.getContext('2d', { alpha: false });
  bctx.imageSmoothingEnabled = false;
  let chunkManager = null;
  function makeRng(seed) { let s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const OX = 160;
  const OY = 90;
  const CROSS_ANGLE = Math.atan2(-0.27, 1);
  const RANCH_BUILDINGS = createRanchBuildings(OX, OY, CROSS_ANGLE);
  const { props: RANCH_PROPS, fence: RANCH_FENCE, yard: RANCH_YARD } = createRanchYard(OX, OY, WORLD_CONFIG.seed);
  const COLLIDERS = [
    ...getBuildingColliders(RANCH_BUILDINGS),
    ...RANCH_FENCE.colliders,
    ...RANCH_PROPS.map(getPropCollider).filter(Boolean)
  ];
  const TREES = []; // lokalne duże drzewa rancza (r >= 6), pnie w Y-sortingu, korony w warstwie górnej
  const RANCH_BUSHES = []; // lokalne krzaki rancza rysowane na terenie
  function addTree(t) { TREES.push(t); COLLIDERS.push(makeCircle(t.x, t.y, TREE_TRUNK_RADIUS)); }
  const dustMotes = [];
  (function initDust() { const rand = makeRng(44921); for (let i = 0; i < 120; i++) dustMotes.push({ x: rand()*W, y: rand()*H, vx: 5 + rand()*10, vy: -0.8 + rand()*2.2, size: rand() < 0.85 ? 1 : 2, alpha: 0.10 + rand()*0.22 }); })();
  function initRanchFlora() {
    const rand = makeRng((20261230 ^ seedToUint32(WORLD_CONFIG.seed)) >>> 0);
    for (let i = 0; i < 120; i++) {
      const tx = Math.floor(rand() * WORLD_CONFIG.chunkW);
      const ty = Math.floor(rand() * WORLD_CONFIG.chunkH);
      // Bezpieczny margines od krawędzi chunku (0,0), by cienie nie ucinały się na granicy
      if (tx < 24 || tx > WORLD_CONFIG.chunkW - 24 || ty < 24 || ty > WORLD_CONFIG.chunkH - 24) continue;
      const roadX = getGlobalMainRoadX(ty);
      const dirtY = getRanchDirtRoadY(tx);
      if (Math.abs(tx - roadX) < 34 || Math.abs(ty - dirtY) < 18) continue;
      // Wykluczenie podwórza rancza i punktu startu rodziny
      if (tx > OX + 296 && tx < OX + 488 && ty > OY + 34 && ty < OY + 204) continue;
      if (Math.hypot(tx - (OX + 312), ty - (OY + 298)) < 24) continue;
      if (RANCH_PROPS.some((p) => Math.hypot(tx - p.x, ty - p.y) < 26)) continue;
      const tr = 4 + Math.floor(rand() * 7);
      if (tr < TREE_MIN_RADIUS) {
        RANCH_BUSHES.push({ x: tx, y: ty, r: tr });
      } else {
        addTree(createTree(tx, ty, tr));
      }
    }
    TREES.sort((a, b) => a.y - b.y);
  }
  const WORLD_SEED_U32 = seedToUint32(WORLD_CONFIG.seed);
  const ranchOverlay = {
    onImageData(img) {
      // Miękko wtopiona elipsa klepiska podwórza (w środku chunku (0,0), z Bayer 4x4 ditheringiem)
      const data = img.data;
      const cx = OX + 384;
      const cy = OY + 118;
      const cosA = Math.cos(-CROSS_ANGLE);
      const sinA = Math.sin(-CROSS_ANGLE);
      const minX = Math.max(0, Math.floor(cx - 132));
      const maxX = Math.min(WORLD_CONFIG.chunkW - 1, Math.ceil(cx + 132));
      const minY = Math.max(0, Math.floor(cy - 108));
      const maxY = Math.min(WORLD_CONFIG.chunkH - 1, Math.ceil(cy + 108));
      for (let y = minY; y <= maxY; y++) {
        const roadX = getGlobalMainRoadX(y);
        const bayerRow = BAYER4[y & 3];
        const rowOff = y * WORLD_CONFIG.chunkW;
        for (let x = minX; x <= maxX; x++) {
          if (Math.abs(x - roadX) < 20) continue;
          if (Math.abs(y - getRanchDirtRoadY(x)) < 9.5) continue;
          const relX = x - cx;
          const relY = y - cy;
          const ryX = relX * cosA - relY * sinA;
          const ryY = relX * sinA + relY * cosA;
          const yardEllipse = (ryX / RANCH_YARD.rx) ** 2 + (ryY / RANCH_YARD.ry) ** 2;
          if (yardEllipse >= 1.0) continue;
          const bayer = bayerRow[x & 3] * 0.0625;
          const n = fbmTerrain(WORLD_SEED_U32, x, y);
          if ((1.0 - yardEllipse) * 1.45 + (n - 0.5) * 0.38 + bayer * 0.24 > 0.52) {
            const idx = (rowOff + x) * 4;
            if (bayer > 0.5) {
              data[idx] = 126; data[idx + 1] = 110; data[idx + 2] = 80;
            } else {
              data[idx] = 98; data[idx + 1] = 84; data[idx + 2] = 60;
            }
          }
        }
      }
    },
    onCanvas(tctx) {
      // Płot rancza, łukowaty podjazd z drogi gruntowej na podwórze, cienie obiektów, lokalna zieleń i cienie budynków
      RANCH_FENCE.draw(tctx);
      tctx.strokeStyle = 'rgba(72,58,40,0.45)';
      tctx.lineWidth = 2;
      tctx.beginPath();
      tctx.moveTo(OX + 276, getRanchDirtRoadY(OX + 276) - 2);
      tctx.quadraticCurveTo(OX + 328, OY + 140, OX + 382, OY + 118);
      tctx.stroke();
      tctx.beginPath();
      tctx.moveTo(OX + 276, getRanchDirtRoadY(OX + 276) + 4);
      tctx.quadraticCurveTo(OX + 330, OY + 147, OX + 384, OY + 125);
      tctx.stroke();
      tctx.lineWidth = 1;
      for (const p of RANCH_PROPS) drawPropContact(tctx, p);
      for (const b of RANCH_BUSHES) drawBush(tctx, b.x, b.y, b.r);
      for (const t of TREES) drawTreeContact(tctx, t);
      for (const b of RANCH_BUILDINGS) drawBuildingContact(tctx, b);
    }
  };
  /** Nowa gra rusza o zmierzchu, bliżej domu; demo i testy rano. */
  const isEveningStart = !initialSave && !isDemo && !scenarioNumber;
  const family = createFamily(OX + 312, OY + (isEveningStart ? 214 : 298));
  for (const m of family) {
    if (m && !Number.isFinite(m.fatigue)) m.fatigue = 20;
    if (m && !Number.isFinite(m.warmth)) m.warmth = 75;
  }
  const familyByRole = {
    father: family.find(m => m.role === 'father') || null,
    mother: family.find(m => m.role === 'mother') || null,
    child: family.find(m => m.role === 'child') || null
  };
  const EXTERIOR_SEARCHABLES = [];
  for (const b of RANCH_BUILDINGS) {
    if (b.id === 'ranch_silo') {
      EXTERIOR_SEARCHABLES.push({ id: b.id, kind: 'silo', label: 'Silos', x: b.x, y: b.y, radius: 23 });
    }
  }
  for (const p of RANCH_PROPS) {
    if (p.kind === 'wreck') {
      EXTERIOR_SEARCHABLES.push({ id: p.id, kind: 'wreck', label: 'Wrak auta', x: p.x, y: p.y, radius: 22 });
    } else if (p.kind === 'tractor') {
      EXTERIOR_SEARCHABLES.push({ id: p.id, kind: 'tractor', label: 'Traktor', x: p.x, y: p.y, radius: 22 });
    } else if (p.kind === 'machinery') {
      EXTERIOR_SEARCHABLES.push({ id: p.id, kind: 'tractor', label: 'Maszyna rolnicza', x: p.x, y: p.y, radius: 22 });
    } else if (p.searchableWood === true) {
      EXTERIOR_SEARCHABLES.push({ id: p.id, kind: 'woodpile', searchableWood: true, label: p.label || 'Sterta drewna', x: p.x, y: p.y, radius: 22 });
    }
  }
  const exteriorSearchState = { searchedIds: new Set(), dryStreak: 0, lastWasEvent: false, activeEvent: null };
  let input = null;
  let currentLayout = computeViewportLayout(window.innerWidth, window.innerHeight, undefined, undefined, isTouchDevice());
  const locationState = createLocationState(WORLD_CONFIG.seed);
  const inventory = createInventory();
  const survivalState = createSurvivalState();
  const survivalRng = makeRng((WORLD_SEED_U32 ^ 0x51A7BEEF) >>> 0);
  const dialogueState = createDialogueState();
  const floatingTextState = createFloatingTextState();
  const weatherState = createWeatherState(WORLD_SEED_U32, { startHour: isEveningStart ? EVENING_START_HOUR : getStartHour(initialSave?.weather) });
  setBodyClock(WORLD_SEED_U32, () => weatherState.gameHours);
  const wildlifeState = createWildlifeState(WORLD_CONFIG.seed);
  const choppedTreeKeys = new Set();
  /** Numer nocy, w której ktoś już powiedział, że Dziecko zasypia. */
  let sleepyNight = -1;
  const prologFlags = { intro: false, firstHouse: false, firstResource: false, firstRainHint: false, firstDark: false, firstNight: false, firstLight: false, firstPower: !isEveningStart };
  let lastDrizzleFrontIndex = -1;
  let lastFogRiseFrontIndex = -1;
  let lastDownpourFrontIndex = -1;
  const badDream = createBadDreamState();
  const childTalk = createChildTalkState();
  const talkPlayer = createTalkPlayer();
  /** Rozmowa po przeczytaniu starej gazety; w przeciwieństwie do `talkPlayer` działa pod dachem. */
  const paperTalk = createTalkPlayer();
  const clippingView = createClippingView();
  const READ_LINE_SEC = 12;
  let litInBrightSec = 0;
  let nextTalkCheck = 90; // sekundy gry; na początku rodzina idzie w ciszy
  const NAV_MAX_NODES = 14000;
  const NAV_MAX_RETRIES = 2;
  const NAV_WIDE_PADDING = 600;
  const NAV_WIDE_NODES = 30000;
  let nextDetourLine = 0;
  const navPath = { pending: null, goal: null, retries: 0, waypoints: [], space: 'exterior', stuckTimer: 0, lastX: family[0].x, lastY: family[0].y };
  /** Wyznacza drogę do celu z omijaniem przeszkód. Zwraca `false`, gdy nie da się nawet zbliżyć. */
  function startNavTo(x, y) {
    const inside = locationState.mode === 'interior';
    const lead = family[0];
    const resolve = createNavResolver();
    const snapped = snapTargetToWalkable(x, y, lead.x, lead.y, PLAYER_R, resolve);
    if (!snapped) return false;
    const search = (cellSize) => findPath(lead.x, lead.y, snapped.x, snapped.y, PLAYER_R, resolve, {
      cellSize,
      padding: inside ? 60 : 150,
      maxNodes: NAV_MAX_NODES,
      allowPartial: true
    });
    const distToGoal = (pts) => {
      const end = pts[pts.length - 1];
      return end ? Math.hypot(end.x - snapped.x, end.y - snapped.y) : Infinity;
    };
    let path = search(inside ? 4 : 6);
    if (distToGoal(path) > 1) {
      // Wąskie przejście mogło zniknąć między kratkami: druga próba na gęstszej siatce
      const fine = search(inside ? 2 : 3);
      if (distToGoal(fine) < distToGoal(path)) path = fine;
    }
    if (!inside && distToGoal(path) > 1) {
      // Długa skarpa albo rzeka: rzadsza siatka na dużo większym obszarze
      const wide = findPath(lead.x, lead.y, snapped.x, snapped.y, PLAYER_R, resolve, { cellSize: 12, padding: NAV_WIDE_PADDING, maxNodes: NAV_WIDE_NODES, allowPartial: true });
      if (distToGoal(wide) < distToGoal(path)) {
        path = wide;
        announceDetour(wide);
      }
    }
    if (!path.length) return false;
    navPath.waypoints = path;
    navPath.space = locationState.mode;
    navPath.stuckTimer = 0;
    navPath.lastX = lead.x;
    navPath.lastY = lead.y;
    navPath.goal = { x, y };
    const end = path[path.length - 1];
    input.setMoveTarget(end.x, end.y, locationState.mode);
    return true;
  }
  /** Matka uprzedza, że trasa prowadzi dookoła skarpy; najwyżej raz na pół godziny gry. */
  function announceDetour(path) {
    if (weatherState.gameHours < nextDetourLine || !path.some((p) => isNearScarp(p.x, p.y, 40))) return;
    nextDetourLine = weatherState.gameHours + 0.5;
    queueDialogue(dialogueState, { speakerRole: 'mother', text: 'Skarpa. Obejdziemy ją.', priority: true });
  }
  /** Po dojściu przechodzi schodami albo włazem, w które stuknął gracz. */
  function finishNav() {
    const target = navPath.pending;
    clearNavPath();
    input.clearMoveTarget();
    if (target && target.inReach(family[0].x, family[0].y)) startEntryTransition(target.trigger);
  }
  function clearNavPath() {
    navPath.waypoints = [];
    navPath.goal = null;
    navPath.pending = null;
    navPath.stuckTimer = 0;
  }
  function getTreeKey(t) {
    return `${Math.round(t.x)},${Math.round(t.y)}`;
  }
  /** Czym gra ten gracz: od tego zależą podpowiedzi. */
  const getControls = () => (currentLayout.mode === LayoutMode.DESKTOP ? 'mouse' : document.body.dataset.pad === 'on' ? 'pad' : 'touch');
  const tutorial = createTutorial(() => survivalState.tutorial);
  const tutorialView = createTutorialView(tutorial.close);
  const helpView = createHelpView(getControls);
  function maybeTriggerFirstResourceProlog() {
    if (prologFlags.firstResource) return;
    prologFlags.firstResource = true;
    queueDialogue(dialogueState, {
      speakerRole: 'father',
      text: 'Każdy zapas się liczy. Opał zbierajmy ze stert drewna — w ostateczności porąbię drzewo siekierą, ale stępi się i będzie wymagać Części.',
    });
  }
  let lastCamX = 0;
  let lastCamY = 0;
  let lastAimAngle = Math.PI / 2;
  function getCurrentLightInfo() {
    if (restScene.isActive()) return { torchOn: Boolean(restScene.getFire()), torchBurnRatio: 1 };
    const fl = survivalState && survivalState.flashlight ? survivalState.flashlight : null;
    const torch = survivalState && survivalState.torch ? survivalState.torch : null;
    const maxBurn = LIGHT_CONFIG && LIGHT_CONFIG.torch ? LIGHT_CONFIG.torch.burnHours : 1.5;
    return {
      flashlightOn: Boolean(fl && fl.active && fl.charge > 0),
      flashlightCharge: fl && Number.isFinite(fl.charge) ? fl.charge : 0,
      aimAngle: lastAimAngle,
      torchOn: Boolean(torch && torch.active),
      torchBurnRatio: torch && Number.isFinite(torch.burnHoursLeft) ? Math.max(0, Math.min(1, torch.burnHoursLeft / maxBurn)) : 0
    };
  }
  /** Za ile godzin lunie, jeśli deszcz lub burza już nadciąga; inaczej `null`. */
  function getHoursToRain() {
    const { phase, nextFront, gameHours } = weatherState;
    return phase === 'FRONT_APPROACH' && ['rain', 'storm'].includes(nextFront.type) ? nextFront.etaHours - gameHours : null;
  }
  /** Godziny prądu w domu, w którym jest rodzina. */
  function getHousePower() {
    const house = locationState.mode === 'interior' ? entryState.targetBuilding : null;
    return house ? getPowerHours(survivalState, house.generatorId, weatherState.gameHours) : 0;
  }
  /** Pochodnie na ścianach piętra, na którym jest rodzina. */
  function getWallTorches() {
    const interior = locationState.mode === 'interior' ? locationState.activeInterior : null;
    const house = entryState.targetBuilding;
    if (!interior || interior.shelterOnly || !house) return { hasBrackets: false, isLit: false };
    return {
      hasBrackets: Boolean(survivalState.wallTorches[house.id]),
      isLit: getHousePower() <= 0 && areTorchesLit(survivalState, house.id, interior.currentFloor, weatherState.gameHours)
    };
  }
  /** Skąd rodzina słucha wiatru i deszczu i czy to dobra chwila na muzykę. */
  function getSoundScene() {
    const interior = locationState.mode === 'interior' ? locationState.activeInterior : null;
    let place = getForestDepth(WORLD_SEED_U32, family[0].x, family[0].y) > FOREST_LAYOUT.coreDepth ? 'forest' : 'open';
    if (interior) place = interior.shelterOnly ? 'shed' : { '-1': 'cellar', 2: 'attic' }[interior.currentFloor] || 'house';
    const severity = getWeatherSeverityInfo(weatherState);
    return {
      speed: weatherState.wind.speed,
      rain: weatherState.rain,
      hail: getHail(weatherState).fall,
      place,
      hour: weatherState.gameHours % 24,
      phase: weatherState.phase,
      approachProgress: weatherState.approachProgress,
      type: weatherState.type,
      isHeavy: severity.nightFactor > 0.5 || severity.isDownpour || ['storm', 'windstorm', 'snow'].includes(weatherState.type),
      isMoving: family[0].isMoving,
      // Muzyka schodzi w tło, gdy dzieje się coś ważnego
      isAction: Boolean(exteriorSearchState.activeEvent || hazardWatch.warning) || hailStrikes.isActive() || wolfScene.isNear() || badDream.active || hunt.isBusy() || huntLesson.isActive() || childCrawl.isActive(),
      canStart: !startScreen.isOpen() && !hud.isMenuOpen() && !restScene.isActive() && !isLineFresh()
    };
  }
  /** Po czym idzie rodzina: podłoże na dworze albo podłoga pokoju. */
  function getStepSurface() {
    const { x, y } = family[0];
    if (locationState.mode === 'interior') {
      const interior = locationState.activeInterior;
      const floor = interior && !interior.shelterOnly && interior.floors[interior.currentFloor];
      const room = floor && floor.rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
      return floor ? room?.floorType || 'wood' : null;
    }
    if (getActiveSnowLevel() > 0.3) return 'snow';
    if (Math.abs(x - getGlobalMainRoadX(y)) <= ROAD_CONFIG.halfWidth) return 'asphalt';
    const isYard = Math.hypot((x - OX - 384) / 112, (y - OY - 118) / 88) < 1;
    return isYard || isOnRoad(x, y, chunkManager.getSideRoadDistance(x, y)) ? 'gravel' : 'grass';
  }
  /** Jak ciemno jest tu, gdzie stoi rodzina, gdy nic nie świeci (0..1). */
  function getDarknessHere(severity) {
    const interior = locationState.activeInterior;
    // Sama ulewa za dnia przygasza świat, ale nie jest ciemnością
    if (locationState.mode !== 'interior' || !interior) return Math.max(severity.nightFactor, 0.45 * (severity.downpourFactor || 0));
    if (interior.shelterOnly || getHousePower() > 0 || getWallTorches().isLit) return 0;
    // Burza przygasza pokój, ale nadal widać w nim meble, więc przeszukiwać można bez światła
    return Math.max(severity.nightFactor, FLOOR_DARKNESS[interior.currentFloor] || 0, Math.min(DIM_ROOM_MAX, getRoomGloom(weatherState) * 0.75));
  }
  /** Ciemno i nikt nie świeci. */
  function isWithoutLight(severity) {
    const { flashlightOn, torchOn } = getCurrentLightInfo();
    return getDarknessHere(severity) > 0.5 && !flashlightOn && !torchOn;
  }
  /** W deszczu smugę z okna ledwo widać, a w ulewie, burzy i gęstej mgle nie ma jej wcale. */
  function getBeamStrength() {
    const { downpourFactor, fogDensity } = getWeatherSeverityInfo(weatherState);
    return Math.max(0, 1 - Math.max(downpourFactor * 2.2, fogDensity * 1.4));
  }
  /** Prostokąt domu na ekranie i jego ciemność dla `renderWeatherAtmosphere`. */
  function getRoomLight(interior, zoom) {
    const floor = interior.floors[interior.currentFloor];
    const h = floor.h + floor.backWallH + floor.foundationH;
    return {
      zoom,
      lit: getHousePower() > 0,
      dark: FLOOR_DARKNESS[interior.currentFloor] || 0,
      dim: restScene.isActive() ? 0.68 : 1, // w scenie także zimnej nocy musi być widać, kto śpi
      angle: currentInteriorAngle,
      rect: { w: floor.w * zoom, h: h * zoom, cap: floor.wallThickness * zoom, south: floor.southWallFaceH * zoom },
      origin: { x: floor.w / 2, y: (floor.h - floor.backWallH + floor.foundationH) / 2 },
      torches: getWallTorches().isLit ? getTorchSpots(floor).map((spot) => ({ ...getFlame(spot), area: spot.area })) : [],
      area: getLitArea(floor, restScene.getFire() ?? family[0])
    };
  }
  /** Latarka, pochodnia albo ogień ze sceny postoju w układzie piętra; `null`, gdy nikt nie świeci. */
  function getCarriedLight(interior) {
    const { flashlight, torch } = computeVisibilityLightParams({ visualTime: weatherState.visualTime }, getCurrentLightInfo());
    if (!flashlight.active && !torch.active) return null;
    const { x, y } = restScene.getFire() ?? family[0];
    return {
      x, y,
      area: getLitArea(interior.floors[interior.currentFloor], { x, y }),
      flashlight: flashlight.active ? { ...flashlight, aimAngle: flashlight.aimAngle - currentInteriorAngle } : null,
      torchRange: torch.range,
      range: Math.max(flashlight.range, torch.range)
    };
  }
  /** Domy z pracującym agregatem i z pochodniami na ścianach świecą w nocy. */
  function getLamps(camX, camY) {
    return getActiveWorldBuildings(camX, camY)
      .filter((b) => getPowerHours(survivalState, b.generatorId, weatherState.gameHours) > 0 || isHouseTorchlit(survivalState, b.id, weatherState.gameHours))
      .map((b) => ({ x: b.x - camX, y: b.y - camY + 6, r: b.w * 1.5 }));
  }
  /** Ognisko ze sceny postoju świeci w nocy tak jak lampa. */
  function getFireLamp(camX, camY) {
    const fire = restScene.getFire();
    return fire ? [{ x: fire.x - camX, y: fire.y - camY, r: 90 }] : [];
  }
  let currentInteriorAngle = INTERIOR_TARGET_ANGLE;
  let currentInteriorZoom = getAdaptiveInteriorZoom(window.innerWidth);
  let gameElapsedSec = 0;
  const VALID_FACINGS = new Set(['up', 'down', 'left', 'right']);
  function getSavePayload() {
    return {
      worldSeed: WORLD_CONFIG.seed,
      worldMemory: getWorldMemory(),
      family,
      locationState,
      inventory,
      exteriorSearchState,
      weatherState,
      survivalState,
      chronicle: dialogueState.chronicle,
      choppedTreeKeys,
      prologFlags,
      childTalk,
      flags: {
        introPlayed: prologFlags.intro,
        enteredHouseOnce: prologFlags.firstHouse
      }
    };
  }
  /** Zapisuje grę. Wywoływane tylko przy odpoczynku pod dachem (i z Panelu Testowego). */
  function saveRest() {
    // Okolica odpoczynku zawsze należy do znanego świata, także po wczytaniu gry wewnątrz domu
    const outside = locationState.mode === 'interior' && locationState.returnPos ? locationState.returnPos : family[0];
    rememberVisibleChunks(outside.x - W / 2, outside.y - H / 2);
    rememberLessons(prologFlags, survivalState.hunting);
    saveGame(getSavePayload());
    saveCheckpoint(getSavePayload());
  }
  /** Przerwany marsz: po zamknięciu karty gra wraca w to samo miejsce, ale „Zły sen” dalej cofa do odpoczynku. */
  function suspendMarch() {
    // Zanim świat się ułoży, rodzina nie stoi jeszcze tam, gdzie w zapisie
    if (!chunkManager || demo.isOver()) return;
    const payload = getSavePayload();
    // Otwarta karta zdarzenia przepadnie razem ze stroną, więc jej obiekt zostaje do przeszukania
    const openProp = exteriorSearchState.activeEvent && exteriorSearchState.activeEvent.prop;
    if (openProp) {
      const searchedIds = new Set(exteriorSearchState.searchedIds);
      searchedIds.delete(openProp.id);
      payload.exteriorSearchState = { ...exteriorSearchState, searchedIds };
    }
    saveSuspended(payload);
  }
  /** Gdzie rodzina stoi w upale: 'sun', 'shade' albo `null`, gdy nie praży. Cień liczy się najwyżej co ćwierć sekundy. */
  const shade = { at: -1, isIn: false };
  function getHeatMode() {
    if (locationState.mode === 'interior' || !chunkManager || !isScorching(weatherState, getSkyClarity(weatherState))) return null;
    if (Math.abs(gameElapsedSec - shade.at) > 0.25) {
      shade.at = gameElapsedSec;
      const { x, y } = family[0];
      const sun = getSunShadow(weatherState.gameHours);
      const { casters } = getShadowCasters(x - 80, y - 80, 160, 160);
      shade.isIn = getForestDepth(WORLD_SEED_U32, x, y) > FOREST_LAYOUT.coreDepth || isInShade(x, y, sun, casters);
    }
    return shade.isIn ? 'shade' : 'sun';
  }
  /** Upływ czasu przy dłuższej czynności: idzie pogoda i rosną potrzeby. */
  function passTime(minutes) {
    advanceWeather(weatherState, minutes / GAME_TIME_SCALE, GAME_TIME_SCALE);
    const severity = getWeatherSeverityInfo(weatherState);
    const env = locationState.mode === 'interior' ? { isInterior: true, inventory, powerHours: getHousePower() } : { isInterior: false, isDownpour: severity.isDownpour, coldMultiplier: getOutdoorCold(severity), hungerMultiplier: getGroundHunger(), nightFatigue: getNightFatigue(severity.nightFactor), heat: getHeatMode(), inventory };
    tickSurvivalNeeds(survivalState, minutes / 60, env, survivalRng);
    syncClockAndStatusHud();
  }
  function applySavedFamilyPositions(savedFamily, resolvePos) {
    if (!Array.isArray(savedFamily) || savedFamily.length === 0) return;
    for (let i = 0; i < family.length; i++) {
      const ch = family[i];
      const src = savedFamily.find((item) => item && item.role === ch.role) || savedFamily[i];
      if (!src || !Number.isFinite(src.x) || !Number.isFinite(src.y)) continue;
      const radius = i === 0 ? PLAYER_R : FOLLOWER_R;
      const resolved = resolvePos(src.x, src.y, radius);
      ch.x = resolved.x;
      ch.y = resolved.y;
      if (VALID_FACINGS.has(src.facing)) ch.facing = src.facing;
      ch.isMoving = false;
      if (i === 0) {
        ch.trail = [{ x: resolved.x, y: resolved.y }];
        ch.hasMoved = false;
      } else {
        ch.trailIndex = 0;
        ch.avoidSign = 0;
        ch.avoidTimer = 0;
        ch.stuckTimer = 0;
      }
    }
  }
  function restoreSavedGame(saved) {
    if (!saved) return false;
    if (saved.inventory) {
      Object.assign(inventory, createInventory(saved.inventory));
    }
    if (saved.exteriorSearch) {
      if (Array.isArray(saved.exteriorSearch.searchedIds)) {
        exteriorSearchState.searchedIds = new Set(
          saved.exteriorSearch.searchedIds.filter((id) => typeof id === 'string')
        );
      }
      if (Number.isFinite(saved.exteriorSearch.dryStreak)) {
        exteriorSearchState.dryStreak = Math.max(0, Math.floor(saved.exteriorSearch.dryStreak));
      }
      if (typeof saved.exteriorSearch.lastWasEvent === 'boolean') {
        exteriorSearchState.lastWasEvent = saved.exteriorSearch.lastWasEvent;
      }
    }
    if (saved.location) {
      if (saved.location.visited && typeof saved.location.visited === 'object') {
        const nextVisited = {};
        for (const [locId, rec] of Object.entries(saved.location.visited)) {
          if (!rec || typeof rec !== 'object') continue;
          nextVisited[locId] = cleanVisitedRecord(rec, locId, hashLocationSeed(locId, locationState.worldSeed));
        }
        locationState.visited = nextVisited;
      }
      if (
        saved.location.returnPos &&
        Number.isFinite(saved.location.returnPos.x) &&
        Number.isFinite(saved.location.returnPos.y)
      ) {
        locationState.returnPos = { x: saved.location.returnPos.x, y: saved.location.returnPos.y };
      } else {
        locationState.returnPos = null;
      }
    }
    if (saved.weather && Number.isFinite(saved.weather.gameHours)) {
      const deltaHours = saved.weather.gameHours - weatherState.gameHours;
      if (deltaHours > 0) {
        advanceWeather(weatherState, deltaHours * 60, 1.0);
      }
      weatherState._lastAnnouncedFrontIndex = weatherState.frontIndex;
      weatherState._lastAnnouncedPhase = weatherState.phase;
    }
    if (saved.survivalState && typeof saved.survivalState === 'object') {
      Object.assign(survivalState, saved.survivalState);
    }
    syncCondition(); // przed ustawieniem rodziny: na zamarzniętej rzece da się stać
    if (Array.isArray(saved.chronicle)) {
      dialogueState.chronicle = saved.chronicle.slice(-60);
    }
    if (Array.isArray(saved.choppedTreeKeys)) {
      choppedTreeKeys.clear();
      for (const k of saved.choppedTreeKeys) {
        if (typeof k === 'string' && k.length > 0) choppedTreeKeys.add(k);
      }
    }
    Object.assign(childTalk, sanitizeChildTalk(saved.childTalk));
    if (saved.prologFlags && typeof saved.prologFlags === 'object') {
      prologFlags.intro = Boolean(saved.prologFlags.intro);
      prologFlags.firstHouse = Boolean(saved.prologFlags.firstHouse);
      prologFlags.firstResource = Boolean(saved.prologFlags.firstResource);
      prologFlags.firstRainHint = Boolean(saved.prologFlags.firstRainHint);
      prologFlags.firstDark = Boolean(saved.prologFlags.firstDark);
      prologFlags.firstNight = Boolean(saved.prologFlags.firstNight);
      prologFlags.firstLight = Boolean(saved.prologFlags.firstLight);
      prologFlags.firstPower = saved.prologFlags.firstPower !== false;
    } else if (saved.flags && typeof saved.flags === 'object') {
      if (typeof saved.flags.introPlayed === 'boolean') prologFlags.intro = saved.flags.introPlayed;
      if (typeof saved.flags.enteredHouseOnce === 'boolean') prologFlags.firstHouse = saved.flags.enteredHouseOnce;
    }
    const activeBuildingId = saved.location && saved.location.activeBuildingId;
    let house = activeBuildingId
      ? RANCH_BUILDINGS.find((b) => b.id === activeBuildingId) || null
      : null;
    if (!house && activeBuildingId && saved.mode === 'interior' && chunkManager && locationState.returnPos) {
      const poiBuildings = chunkManager.getVisibleBuildings(
        locationState.returnPos.x - W / 2,
        locationState.returnPos.y - H / 2
      );
      house = poiBuildings.find((b) => b.id === activeBuildingId) || null;
    }
    if (saved.mode === 'interior' && house) {
      const retX = locationState.returnPos ? locationState.returnPos.x : house.x;
      const retY = locationState.returnPos ? locationState.returnPos.y : house.y + 24;
      enterInterior(locationState, house.id, retX, retY, INTERIOR_TARGET_ANGLE, house);
      if (saved.location.floor) switchInteriorFloor(locationState.activeInterior, saved.location.floor);
      const retCam = updateCamera({ x: retX, y: retY }, WORLD_CONFIG);
      entryState.baseCamCenterX = retCam.camX + W / 2;
      entryState.baseCamCenterY = retCam.camY + H / 2;
      entryState.interiorBlend = 1;
      entryState.targetBuilding = house;
      entryState.transition = 'idle';
      currentInteriorAngle = INTERIOR_TARGET_ANGLE;
      currentInteriorZoom = getAdaptiveInteriorZoom(window.innerWidth);
      applySavedFamilyPositions(saved.family, resolveActivePos);
      entryState.activeTrigger = getInteriorInteractionTrigger(locationState.activeInterior, family[0].x, family[0].y);
      syncEntryPrompt();
    } else {
      entryState.interiorBlend = 0;
      entryState.targetBuilding = null;
      entryState.transition = 'idle';
      if (saved.mode === 'exterior') {
        applySavedFamilyPositions(saved.family, resolveWorldPos);
      } else if (locationState.returnPos) {
        placeFamilyAt(locationState.returnPos.x, locationState.returnPos.y, 'down', resolveWorldPos, [[-6, 4], [6, 4]]);
      }
    }
    syncClockAndStatusHud();
    return true;
  }
  /** Cofa świat do ostatniego bezpiecznego odpoczynku. Wywoływane na szczycie błysku „Złego snu”. */
  function wakeFromBadDream() {
    wolfScene.stop();
    guitarScene.stop();
    const checkpoint = loadCheckpoint(WORLD_CONFIG.seed);
    const seenProlog = { ...prologFlags };
    interactions.closeMicroEventCard();
    paperTalk.stop();
    dialogueState.active = null;
    dialogueState.queue = [];
    dialogueState.recentLines = [];
    dialogueState.stackPeak = 0;
    clearNavPath();
    input.clearMoveTarget();
    if (checkpoint) {
      dreamWorldAnew(checkpoint.worldMemory);
      chunkManager.reset();
      choppedTreeKeys.clear();
      exitInterior(locationState);
      // Zegar pogody umie iść tylko do przodu, więc startujemy od zera i przewijamy do chwili odpoczynku
      Object.assign(weatherState, createWeatherState(WORLD_SEED_U32, { startHour: getStartHour(checkpoint.weather) }));
      weatherOmen.reset();
      frontShadow.forget();
      lastDrizzleFrontIndex = -1;
      lastFogRiseFrontIndex = -1;
      lastDownpourFrontIndex = -1;
      restoreSavedGame(checkpoint);
      for (const key of Object.keys(prologFlags)) prologFlags[key] = prologFlags[key] || seenProlog[key];
    }
    applyBadDreamWake(survivalState, badDream.dreamerRole);
    queueDialogue(dialogueState, {
      speakerRole: badDream.dreamerRole,
      text: BAD_DREAM_LINES[badDream.dreamerRole],
    });
    syncClockAndStatusHud();
    saveRest();
  }
  function getSpeakerScreenPos(role) {
    const ch = familyByRole[role];
    return ch ? toScreenPoint(ch) : null;
  }
  /** Odwrotność `toScenePoint`: miejsce w świecie albo na piętrze zamienione na punkt kadru. */
  function toScreenPoint(ch) {
    if (locationState.mode === 'interior' && locationState.activeInterior) {
      const interior = locationState.activeInterior;
      if (interior.shelterOnly) return { x: W / 2, y: H / 2 - 24 };
      const floor = interior.floors && interior.floors[interior.currentFloor];
      const originX = floor ? floor.w / 2 : interior.w / 2;
      const originY = floor ? (floor.h - floor.backWallH + floor.foundationH) / 2 : interior.h / 2;
      const lx = ch.x - originX;
      const ly = ch.y - originY;
      const cosA = Math.cos(currentInteriorAngle);
      const sinA = Math.sin(currentInteriorAngle);
      return {
        x: W / 2 + (lx * cosA - ly * sinA) * currentInteriorZoom,
        y: H / 2 + (lx * sinA + ly * cosA) * currentInteriorZoom
      };
    }
    return { x: ch.x - lastCamX, y: ch.y - lastCamY };
  }
  /** Gdzie na ekranie stoją postacie, w pikselach okna. */
  const FIGURE_H = Object.freeze({ father: 10, mother: 9, child: 7 });
  const FIGURE_HALF_W = 2;
  function getFamilyPoints() {
    return Object.fromEntries(Object.keys(familyByRole).map((role) => {
      const { x, y } = getSpeakerScreenPos(role);
      return [role, toWindowPoint(x, y)];
    }));
  }
  /** Stopy i czubek głowy mówiącej osoby. Gdy ktoś stoi tuż za nią, liczy się wyższa głowa, żeby kreska nie weszła na postać. */
  function getSpeakerPoint(role) {
    const points = getFamilyPoints();
    const heads = Object.keys(points).map((who) => {
      const { x, y } = familyByRole[who];
      const head = toScreenPoint({ x, y: y - FIGURE_H[who] });
      const side = toScreenPoint({ x: x + FIGURE_HALF_W * 2, y });
      return { x: points[who].x, y: toWindowPoint(head.x, head.y).y, reach: toWindowPoint(side.x, side.y).x - points[who].x };
    });
    const { x, y } = points[role];
    return { x, y, headY: Math.min(y, ...heads.filter((h) => Math.abs(h.x - x) <= Math.abs(h.reach) && h.y < y).map((h) => h.y)) };
  }
  /** Wycinek kadru pokazany z bliska w lekcji polowania, `null` w zwykłej grze. */
  let filmView = null;
  function toWindowPoint(x, y) {
    // Bez przesunięcia kadru przy otwartym panelu, dlatego nie `getBoundingClientRect`
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = canvas;
    const { x: viewX, y: viewY, zoom } = filmView ?? { x: 0, y: 0, zoom: 1 };
    return { x: offsetLeft + (((x - viewX) * zoom) / W) * offsetWidth, y: offsetTop + (((y - viewY) * zoom) / H) * offsetHeight };
  }
  /** Podwójne dotknięcie którejś z postaci otwiera panel. */
  function isFamilyTapped(bufX, bufY) {
    const reach = (FAMILY_TAP_RADIUS_PX * W) / canvas.clientWidth;
    return Object.keys(familyByRole).some((role) => {
      const { x, y } = getSpeakerScreenPos(role);
      return Math.hypot(x - bufX, y - 8 - bufY) < reach;
    });
  }
  /** Pod dachem kwestia stoi u góry kadru, żeby nie zasłaniała pokoi. */
  function syncDialogueView() {
    const sceneTalk = restScene.getTalk(toScreenPoint);
    if (sceneTalk) {
      dialogueView.sync(sceneTalk.state, sceneTalk.point && toWindowPoint(sceneTalk.point.x, sceneTalk.point.y), false, true);
      return;
    }
    const lesson = getLesson();
    if (lesson) {
      const { view } = lesson.talk;
      dialogueView.sync(view, view.active && getSpeakerPoint(view.active.speakerRole), hud.isMenuOpen() || hud.isCampOpen(), true);
      return;
    }
    if (talkPlayer.isActive()) {
      const isHidden = hud.isMenuOpen() || hud.isCampOpen() || restScene.isActive() || entryState.transition !== 'idle' || Boolean(exteriorSearchState.activeEvent);
      dialogueView.sync(talkPlayer.view, getSpeakerPoint(talkPlayer.view.active.speakerRole), isHidden, true);
      return;
    }
    if (paperTalk.isActive()) {
      dialogueView.sync(paperTalk.view, getSpeakerPoint(paperTalk.view.active.speakerRole), hud.isMenuOpen() || hud.isCampOpen() || restScene.isActive() || clippingView.isOpen(), true);
      return;
    }
    const { active } = dialogueState;
    const speaker = active && locationState.mode === 'exterior' && active.speakerRole ? getSpeakerPoint(active.speakerRole) : null;
    dialogueView.sync(dialogueState, speaker, startScreen.isOpen() || restScene.isActive() || hud.isMenuOpen() || hud.isCampOpen() || entryState.transition !== 'idle');
  }
  function getVisibleBufferRect() {
    if (!canvas || typeof canvas.getBoundingClientRect !== 'function') {
      return { x: 0, y: 0, w: W, h: H };
    }
    const cRect = canvas.getBoundingClientRect();
    if (!cRect || cRect.width <= 0 || cRect.height <= 0) {
      return { x: 0, y: 0, w: W, h: H };
    }
    const sRect = canvasContainerEl && typeof canvasContainerEl.getBoundingClientRect === 'function'
      ? canvasContainerEl.getBoundingClientRect()
      : null;
    if (!sRect || sRect.width <= 0 || sRect.height <= 0) {
      return { x: 0, y: 0, w: W, h: H };
    }
    const visLeft = Math.max(cRect.left, sRect.left);
    const visRight = Math.min(cRect.right, sRect.right);
    const visTop = Math.max(cRect.top, sRect.top);
    const visBottom = Math.min(cRect.bottom, sRect.bottom);
    if (visRight <= visLeft || visBottom <= visTop) {
      return { x: 0, y: 0, w: W, h: H };
    }
    const x0 = ((visLeft - cRect.left) / cRect.width) * W;
    const x1 = ((visRight - cRect.left) / cRect.width) * W;
    const y0 = ((visTop - cRect.top) / cRect.height) * H;
    const y1 = ((visBottom - cRect.top) / cRect.height) * H;
    const x = Math.max(0, Math.min(W, x0));
    const y = Math.max(0, Math.min(H, y0));
    const right = Math.max(x, Math.min(W, x1));
    const bottom = Math.max(y, Math.min(H, y1));
    const w = right - x;
    const h = bottom - y;
    if (w <= 0 || h <= 0) {
      return { x: 0, y: 0, w: W, h: H };
    }
    return { x, y, w, h };
  }
  function getWaterInfo(x, y) {
    const distRanchDirt = Math.abs(y - getRanchDirtRoadY(x));
    const distSide = chunkManager ? chunkManager.getSideRoadDistance(x, y) : Infinity;
    return getWaterAt(WORLD_SEED_U32, x, y, {
      distMainRoad: Math.abs(x - getGlobalMainRoadX(y)),
      mainRoadHalfW: ROAD_CONFIG.halfWidth,
      distDirtRoad: distRanchDirt < distSide ? distRanchDirt : distSide,
      dirtRoadHalfW: ROAD_CONFIG.sideRoadHalfWidth
    });
  }
  /** Głębokość rozlanej wody 0–1; most, ranczo i suchy ląd dają 0. */
  function getFloodDepth(x, y) {
    const level = getActiveFloodLevel();
    if (level === 0 || getWaterInfo(x, y).isBridge) return 0;
    const depth = sampleFloodDepth(WORLD_SEED_U32, x, y, level);
    return depth >= WADING.min ? depth : 0;
  }
  /** Czy budynek, w którym jest rodzina, stoi w wodzie. */
  function getFloodAtShelter() {
    const house = entryState.targetBuilding;
    return Boolean(house) && getFloodDepth(house.x, house.y) > 0;
  }
  /** Przemalowuje teren, gdy woda albo śnieg przybrały lub ustąpiły. */
  function syncCondition() {
    const { worldCondition } = survivalState;
    const snow = getConditionLevel(worldCondition, 'snow', weatherState.gameHours);
    const floodChanged = setFloodLevel(getConditionLevel(worldCondition, 'flooded', weatherState.gameHours));
    const snowChanged = setSnowLevel(snow);
    if (!floodChanged && !snowChanged) return false;
    setSnowOnTrees(snow > 1);
    setSnowOnRoofs(snow > 1);
    footprints.length = 0;
    if (chunkManager) chunkManager.reset();
    return true;
  }
  /** Lód puścił pod rodziną: stają na najbliższym brzegu, nikt się nie topi. */
  function leaveThawedIce() {
    const [lead] = family;
    if (locationState.mode !== 'exterior' || !isPointInDeepWater(lead.x, lead.y)) return;
    for (let r = 12; r < 1600; r += 12) {
      for (let i = 0; i < 24; i++) {
        const x = lead.x + Math.cos((i * Math.PI) / 12) * r;
        const y = lead.y + Math.sin((i * Math.PI) / 12) * r;
        if (isPointInDeepWater(x, y) || resolveCollision(x, y, PLAYER_R, getWorldCollidersNear(x, y, 24)).collided) continue;
        placeFamilyAt(x, y, lead.facing, resolveWorldPos, [[-6, 4], [6, 4]]);
        return;
      }
    }
  }
  /** Po odpoczynku, gotowaniu i postoju: tylko wtedy świat może się zmienić. */
  function onTimeSkipped(cycleBefore) {
    const before = getActiveFloodLevel() + getActiveSnowLevel();
    if (locationState.mode === 'interior') tryStartCondition(survivalState, weatherState, cycleBefore);
    if (!syncCondition()) return;
    leaveThawedIce();
    const { activeInterior } = locationState;
    if (activeInterior && !activeInterior.shelterOnly && activeInterior.currentFloor === -1 && getFloodAtShelter()) {
      const spot = switchInteriorFloor(activeInterior, 0);
      placeFamilyAt(spot.x, spot.y, 'down', resolveActivePos, [[-6, 4], [6, 4]]);
    }
    const level = getActiveFloodLevel() + getActiveSnowLevel();
    const [starts, eases, ends] = CONDITION_LINES[survivalState.worldCondition.type];
    const text = level > before ? starts : level === 0 ? ends : eases;
    queueDialogue(dialogueState, { speakerRole: 'mother', text, priority: true });
    recordChronicle(dialogueState, { kind: 'event', speakerRole: 'mother', text });
  }
  const isFrozen = () => getActiveSnowLevel() >= SNOW_WALK.iceLevel;
  /** O ile szybciej ucieka ciepło na dworze: w wodzie albo na śniegu. */
  function getGroundCold() {
    if (locationState.mode !== 'exterior') return 1;
    if (getActiveSnowLevel() > 0) return SNOW_WALK.coldMultiplier;
    return getFloodDepth(family[0].x, family[0].y) > 0 ? WADING.coldMultiplier : 1;
  }
  /** Chłód na dworze razem z podłożem i porą nocy; `hasTorch` można podać, gdy liczy się sama pogoda. */
  const getOutdoorCold = (severity, hasTorch = survivalState.torch.active) =>
    getNightCold(severity.coldMultiplier * getGroundCold(), severity.nightFactor, hasTorch);
  /** Nocą na dworze Dziecko zasypia: wolniejszy marsz, słowo przy nim w panelu i jedno zdanie na noc. */
  function updateSleepyChild(severity) {
    const isSleepy = locationState.mode === 'exterior' && isChildSleepy(severity.nightFactor, weatherState.gameHours, survivalState.meals.wokeAt);
    survivalState.isChildSleepy = isSleepy;
    const night = Math.floor((weatherState.gameHours + 12) / 24);
    if (!isSleepy || sleepyNight === night || entryState.transition !== 'idle' || nightLesson.isActive() || powerLesson.isEvening()) return;
    sleepyNight = night;
    queueDialogue(dialogueState, { ...getSleepyLine(night) });
  }
  const getGroundHunger = () => (locationState.mode === 'exterior' && getActiveSnowLevel() > 0 ? SNOW_WALK.hungerMultiplier : 1);
  /** Tempo marszu w tym miejscu: droga, pole, las, woda albo śnieg. */
  function getGroundSpeed(x, y) {
    const wading = getFloodDepth(x, y);
    // W wodzie nie ma znaczenia, czy pod spodem jest droga
    if (wading > 0) return wading < WADING.knee ? WADING.ankleSpeed : WADING.kneeSpeed;
    const sideRoad = chunkManager.getSideRoadDistance(x, y);
    const speed = getTerrainSpeed(x, y, sideRoad);
    if (getActiveSnowLevel() === 0) return speed;
    if (isOnRoad(x, y, sideRoad)) return speed * SNOW_WALK.road;
    return speed * (isFrozen() && isSnowDrift(WORLD_SEED_U32, x, y) ? SNOW_WALK.drift : SNOW_WALK.field);
  }
  /** Jedno zdanie o podłożu, gdy spowalnia marsz. */
  function getGroundNote() {
    if (locationState.mode !== 'exterior') return '';
    const { x, y } = family[0];
    if (getFloodDepth(x, y) > 0) return 'Brodzicie w wodzie.';
    if (getGroundSpeed(x, y) >= 1) return '';
    return getActiveSnowLevel() > 0 ? 'Śnieg utrudnia każdy krok.' : 'Drogą szłoby się szybciej.';
  }
  // Zagrożenia w głębi lasu: minuta marszu to jedno losowanie, potem ostrzeżenie i czas na reakcję
  const hazardWatch = { x: 0, y: 0, marchMin: 0, warning: null, devIndex: 0 };
  let paperDevIndex = 0;
  function warnAboutHazard(threat, onPath) {
    const { warnings } = threat.hazard;
    const text = warnings.find((line) => !dialogueState.recentLines.includes(line));
    // Bez wypowiedzianego ostrzeżenia nie ma skutku
    if (!text) return;
    queueDialogue(dialogueState, { speakerRole: 'mother', text, isBrief: true });
    hazardWatch.warning = createWarning(threat, onPath);
  }
  function strikeHazard(threat) {
    applyHazard(survivalState, threat, weatherState.gameHours, survivalRng);
    const card = getHazardCard(threat);
    if (card) interactions.openEventCard(card);
  }
  function updateForestHazards(dt, severity) {
    for (const news of survivalState.injuryNews.splice(0)) queueDialogue(dialogueState, getInjuryLine(news));
    const { x, y } = family[0];
    const movedPx = Math.hypot(x - hazardWatch.x, y - hazardWatch.y);
    hazardWatch.x = x;
    hazardWatch.y = y;
    const { warning } = hazardWatch;
    // Skok w panelu testowym albo wczytanie zapisu to nie marsz
    if (locationState.mode !== 'exterior' || entryState.transition !== 'idle' || movedPx > 20) {
      hazardWatch.warning = null;
      return;
    }
    if (!warning && movedPx < 0.05) return;
    const inForest = Boolean(warning && warning.isForced) ||
      (getForestDepth(WORLD_SEED_U32, x, y) > FOREST_LAYOUT.coreDepth && !isForestGlade(WORLD_SEED_U32, x, y) && !isOnRoad(x, y, chunkManager.getSideRoadDistance(x, y)));
    const onPath = inForest && getForestTrailDistance(WORLD_SEED_U32, x, y) < FOREST_LAYOUT.trailHalf;
    const isDark = isWithoutLight(severity);
    if (warning) {
      const outcome = stepWarning(warning, { dt, movedPx, onPath, inForest, isDark });
      if (!outcome) return;
      hazardWatch.warning = null;
      if (outcome === 'hit') strikeHazard(warning);
      else hud.showSearchToast('Idziecie ostrożniej. Nic się nie stało.');
      return;
    }
    if (!inForest) return;
    hazardWatch.marchMin += dt * GAME_TIME_SCALE;
    if (hazardWatch.marchMin < 1) return;
    hazardWatch.marchMin -= 1;
    const threat = rollForestHazard({
      onPath,
      isDark,
      isFoggy: severity.isHeavyFog,
      isRaining: severity.isWet,
      isSnowy: getActiveSnowLevel() > 0,
      isWetGround: getActiveSnowLevel() === 0 && getForestType(WORLD_SEED_U32, x, y) === 'wet',
      windSpeed: weatherState.wind.speed
    }, survivalState, weatherState.gameHours, survivalRng);
    if (!threat) return;
    // Zgubienie drogi samo jest kartą z wyborem, więc nie potrzebuje osobnego ostrzeżenia
    if (threat.hazard.id === 'lost') strikeHazard(threat);
    else warnAboutHazard(threat, onPath);
  }
  const isOpenGround = (x, y) => !isPointInBuilding(x, y);
  const isWaterAt = (x, y) => getWaterInfo(x, y).isWater && !getWaterInfo(x, y).isBridge;
  const hailStrikes = createHailStrikes({ getState: () => survivalState.hail, isOpen: isOpenGround, isWater: isWaterAt });
  const hailScars = createHailScars({ isGrassAt, isOpen: isOpenGround, isWater: isWaterAt });
  const hailWatch = { hours: NaN, lines: 0 };
  function isPointInBuilding(x, y) {
    return getActiveWorldBuildings(x - W / 2, y - H / 2).some((b) => isOverBuilding(b, x, y, 4));
  }
  /** Grad już pada albo zaraz zacznie. */
  function isHailNear() {
    const span = getHailWindow(weatherState);
    return Boolean(span) && weatherState.gameHours >= span.from - HAIL_STRIKE.warnHours && weatherState.gameHours < span.to;
  }
  function sayInHail(kind, role) {
    queueDialogue(dialogueState, { ...getHailLine(kind, hailWatch.lines++, role), isBrief: true });
  }
  /** Duży grad: ostrzeżenie, cienie na ziemi, trafienia i to, co po nim zostaje. */
  function updateHail(dt) {
    const now = weatherState.gameHours;
    const isOutside = locationState.mode === 'exterior' && entryState.transition === 'idle';
    const ended = trackHail(survivalState.hail, weatherState);
    // Postój na dworze przeskoczył cały opad
    if (ended && isOutside && now - hailWatch.hours > 0.2 && ended.to > hailWatch.hours) {
      survivalState.hail.soreUntil = now + HAIL_STRIKE.soreHours;
      sayInHail('caught');
    }
    hailWatch.hours = now;
    const events = hailStrikes.advance(dt, {
      weather: weatherState,
      family,
      isOutside,
      isHeld: Boolean(getLesson()) || wolfScene.isNear() || hunt.isBusy() || !prologFlags.intro,
      difficulty: survivalState.difficulty,
      cover: getActiveSnowLevel() > 0 ? 0 : Math.max(0, Math.min(1, getForestDepth(WORLD_SEED_U32, family[0].x, family[0].y) / FOREST_LAYOUT.coreDepth)),
      seed: WORLD_SEED_U32
    });
    for (const event of events) {
      if (event.type === 'warn') sayInHail('warn');
      else if (event.type === 'start') {
        hazardWatch.warning = null;
        sayInHail('start');
      } else if (event.type === 'impact') {
        if (event.near < 320) audio.play('hailHit', 1 - event.near / 400);
      } else if (event.type === 'hit') {
        const { kind, role } = applyHailHit(survivalState, { isCrouched: event.isCrouched, gameHours: now, rng: survivalRng });
        sayInHail(kind, kind === 'saved' ? undefined : role);
      } else if (event.type === 'end') sayInHail(event.isInside ? 'inside' : 'passed');
    }
    if (hailStrikes.isActive() && family[0].isMoving) {
      for (const role of FAMILY_ROLES) addStrain(survivalState.members[role], role, HAIL_STRIKE.runFatigue * dt, 'hail');
    }
    for (const m of family) m.isCrouched = hailStrikes.isCrouched();
  }
  /** Ślady stóp na śniegu: ostatnie kroki całej rodziny, bledną po kilku sekundach. */
  const footprints = [];
  function updateFootprints() {
    while (footprints.length && gameElapsedSec - footprints[0].t > FOOTPRINT.lifeSec) footprints.shift();
    if (getActiveSnowLevel() === 0 || locationState.mode !== 'exterior') return;
    family.forEach((m, i) => {
      const last = footprints.findLast((f) => f.i === i);
      if (last && Math.hypot(m.x - last.x, m.y - last.y) < FOOTPRINT.step) return;
      footprints.push({ x: m.x, y: m.y, i, side: last ? -last.side : 1, t: gameElapsedSec });
    });
  }
  function drawFootprints(c) {
    for (const f of footprints) {
      c.fillStyle = `rgba(84, 98, 110, ${(0.75 * (1 - (gameElapsedSec - f.t) / FOOTPRINT.lifeSec)).toFixed(2)})`;
      c.fillRect(Math.round(f.x) + f.side, Math.round(f.y), 1, 2);
    }
  }
  function isPointInDeepWater(x, y) {
    return !isFrozen() && getWaterInfo(x, y).isImpassable;
  }
  /** Miejsce, z którego można nabrać wody, w zasięgu ręki; z mostu się nie da. */
  const shore = { x: NaN, y: NaN, spot: null };
  function getShorePoint(px, py) {
    if (px === shore.x && py === shore.y) return shore.spot;
    Object.assign(shore, { x: px, y: py, spot: null });
    if (getWaterInfo(px, py).isBridge) return null;
    for (let i = 0; i < 8 && !shore.spot; i++) {
      const x = px + Math.cos((i * Math.PI) / 4) * 18;
      const y = py + Math.sin((i * Math.PI) / 4) * 18;
      const w = getWaterInfo(x, y);
      if (w.isWater && !w.isBridge) shore.spot = { x, y, ice: isFrozen() };
      else if (getFloodDepth(x, y) > 0) shore.spot = { x, y, flood: true };
    }
    return shore.spot;
  }
  const river = { key: '', spot: null };
  /** Najbliższa woda w zasięgu słuchu; liczona od nowa co kilkanaście kroków. */
  function getNearestWater(px, py) {
    const key = `${Math.round(px / 24)},${Math.round(py / 24)}`;
    if (river.key === key) return river.spot;
    Object.assign(river, { key, spot: null });
    if (isFrozen()) return null; // pod lodem nie szumi
    for (let r = 40; r <= 340 && !river.spot; r += 30) {
      for (let i = 0; i < 16 && !river.spot; i++) {
        const x = px + Math.cos((i * Math.PI) / 8) * r;
        const y = py + Math.sin((i * Math.PI) / 8) * r;
        if (getWaterInfo(x, y).isWater) river.spot = { x, y };
      }
    }
    return river.spot;
  }
  /** Co widać i czuć tu i teraz; od tego zależy, o co zapyta Dziecko. */
  function getTalkTags() {
    const severity = getWeatherSeverityInfo(weatherState);
    const { x, y } = family[0];
    const { type, phase } = weatherState;
    const isClear = getSkyClarity(weatherState) > 0.8;
    const isInterior = locationState.mode === 'interior';
    const tags = {
      rain: phase === 'FRONT_ACTIVE' && (type === 'rain' || type === 'storm'),
      wind: phase === 'FRONT_ACTIVE' && type === 'windstorm',
      fog: severity.fogDensity > 0.5,
      heat: type === 'heat' && severity.nightFactor < 0.1,
      silence: type === 'silence',
      snow: getActiveSnowLevel() > 0,
      clear: isClear && severity.nightFactor < 0.1,
      night: isClear && !isInterior && severity.nightFactor > 0.6,
      forest: !isInterior && getForestDepth(WORLD_SEED_U32, x, y) > FOREST_LAYOUT.coreDepth,
      river: !isInterior && ((p) => p && Math.hypot(p.x - x, p.y - y) < 110)(getNearestWater(x, y)),
      deer: !isInterior && wildlifeState.deers.some((d) => Math.hypot(d.x - x, d.y - y) < 170),
      hungry: Object.values(survivalState.members).some((m) => m.food < 35),
      house: isInterior && !locationState.activeInterior.shelterOnly,
      flooded: isInterior && getFloodAtShelter()
    };
    return Object.keys(tags).filter((key) => tags[key]);
  }
  function askChild(mode, tags, isIntimate = false) {
    const members = Object.values(survivalState.members);
    return pickChildTalk(childTalk, {
      mode,
      tags,
      isIntimate,
      gameHours: weatherState.gameHours,
      seed: WORLD_SEED_U32,
      morale: Math.min(...members.map((m) => m.morale)),
      isCrisis: members.some((m) => m.health < 30 || m.injury || m.illness?.stage === 'acute')
    });
  }
  /** Kwestie czekają na dotknięcie; przeczytana, lecz niezamknięta nie może uciszyć następnych scen na zawsze. */
  const isLineFresh = () => Boolean(dialogueState.active) && dialogueState.active.elapsed < READ_LINE_SEC;
  /** Rozmowa w marszu: tylko na dworze, w spokojnej chwili, a świeża kwestia rodziny ma pierwszeństwo. */
  function updateChildTalk(dt) {
    if (isLineFresh() || getLesson() || hailStrikes.isActive() || wolfScene.isNear() || locationState.mode !== 'exterior' || entryState.transition !== 'idle') {
      talkPlayer.stop();
      return;
    }
    talkPlayer.update(dt);
    if (talkPlayer.isActive() || gameElapsedSec < nextTalkCheck) return;
    nextTalkCheck = gameElapsedSec + 2;
    if (!family[0].isMoving || hazardWatch.warning || getWeatherSeverityInfo(weatherState).isDownpour) return;
    const talk = askChild('walk', getTalkTags());
    if (talk) talkPlayer.play(talk);
  }
  /** Scena upływu czasu, czasem z pytaniem Dziecka. */
  function playRestScene(options) {
    const { kind, isWarm, isMild, dish, from } = options;
    talkPlayer.stop();
    let tags = getTalkTags();
    if (kind === 'sleep') tags = [isWarm || isMild ? 'warmNight' : 'coldNight'];
    else if (dish === 'broth') tags = ['broth'];
    const hour = from % 24;
    const isIntimate = (hour >= 17 || hour < 4) && (isWarm || locationState.mode === 'interior');
    if (options.activity === 'guitar') {
      restScene.play({ ...options, talk: getGuitarTalk(survivalState.together.songs), onEnd: audio.stopSong });
      if (restScene.isActive()) audio.playSong();
      return;
    }
    restScene.play({ ...options, talk: restScene.isEnabled() && !options.isBroken && !options.isWoken && kind !== 'mend' && kind !== 'trip' ? askChild('scene', tags, isIntimate) : null });
  }
  function isWildlifeBlocked(x, y) {
    if (Math.abs(x - getGlobalMainRoadX(y)) < 36) return true;
    if (x > OX + 270 && x < OX + 500 && y > OY + 20 && y < OY + 215) return true;
    if (sampleWaterSignedDepth(WORLD_SEED_U32, x, y, 0) > -0.15) return true;
    return false;
  }
  function getWorldCollidersNear(x, y, radius) {
    const extra = chunkManager ? chunkManager.getCollidersNear(x, y, radius) : [];
    const near = extra.length ? COLLIDERS.concat(extra) : COLLIDERS;
    return near.filter((c) => !c.clearedBy || !exteriorSearchState.searchedIds.has(c.clearedBy));
  }
  /** Szybszy odpowiednik `resolveWorldPos` na czas jednego szukania drogi: przeszkody zebrane kratkami. */
  function createNavResolver() {
    if (locationState.mode === 'interior') return resolveActivePos;
    const CELL = 32;
    const REACH = CELL / 2 + 8;
    const cells = new Map();
    return (x, y, r) => {
      const cx = Math.floor(x / CELL);
      const cy = Math.floor(y / CELL);
      const key = `${cx},${cy}`;
      let list = cells.get(key);
      if (!list) {
        const mx = (cx + 0.5) * CELL;
        const my = (cy + 0.5) * CELL;
        list = getWorldCollidersNear(mx, my, REACH).filter((c) => {
          const maxX = c.t === 's' ? c.x1b : c.x1;
          const maxY = c.t === 's' ? c.y1b : c.y1;
          return maxX >= mx - REACH && c.x0 <= mx + REACH && maxY >= my - REACH && c.y0 <= my + REACH;
        });
        cells.set(key, list);
      }
      return resolveWorldPos(x, y, r, list);
    };
  }
  function resolveWorldPos(nx, ny, r, colliders = getWorldCollidersNear(nx, ny, 48)) {
    const pos = resolveCollision(nx, ny, r, colliders);
    if (isPointInDeepWater(pos.x, pos.y)) {
      let wx = pos.x;
      let wy = pos.y;
      for (let step = 0; step < 8 && isPointInDeepWater(wx, wy); step++) {
        const dx = sampleWaterSignedDepth(WORLD_SEED_U32, wx + 4, wy, 0) - sampleWaterSignedDepth(WORLD_SEED_U32, wx - 4, wy, 0);
        const dy = sampleWaterSignedDepth(WORLD_SEED_U32, wx, wy + 4, 0) - sampleWaterSignedDepth(WORLD_SEED_U32, wx, wy - 4, 0);
        const len = Math.hypot(dx, dy);
        if (len > 1e-5) {
          wx -= (dx / len) * 3.5;
          wy -= (dy / len) * 3.5;
        } else {
          wy -= 4;
        }
      }
      return { x: wx, y: wy };
    }
    return pos;
  }
  function getActiveWorldBuildings(camX, camY) {
    const extra = chunkManager ? chunkManager.getVisibleBuildings(camX, camY) : [];
    return extra.length ? RANCH_BUILDINGS.concat(extra) : RANCH_BUILDINGS;
  }
  function getActiveWorldProps(camX, camY) {
    const extra = chunkManager ? chunkManager.getVisibleProps(camX, camY) : [];
    return extra.length ? RANCH_PROPS.concat(extra) : RANCH_PROPS;
  }
  function resolveActivePos(nx, ny, r) {
    if (locationState.mode === 'interior' && locationState.activeInterior) {
      return resolveCollision(nx, ny, r, locationState.activeInterior.colliders);
    }
    return resolveWorldPos(nx, ny, r);
  }
  function placeFamilyAt(x, y, facing, resolvePos, followerOffsets) {
    clearNavPath();
    if (input) input.clearMoveTarget();
    const lead = family[0];
    const leadPos = resolvePos(x, y, PLAYER_R);
    lead.x = leadPos.x;
    lead.y = leadPos.y;
    lead.facing = facing;
    lead.isMoving = false;
    if ('trail' in lead) lead.trail = [{ x: leadPos.x, y: leadPos.y }];
    if ('hasMoved' in lead) lead.hasMoved = false;
    for (let i = 1; i < family.length; i++) {
      const follower = family[i];
      const offset = followerOffsets[i - 1] || [0, 0];
      const fPos = resolvePos(leadPos.x + offset[0], leadPos.y + offset[1], FOLLOWER_R);
      follower.x = fPos.x;
      follower.y = fPos.y;
      follower.facing = facing;
      follower.isMoving = false;
      if ('trailIndex' in follower) follower.trailIndex = 0;
      if ('avoidSign' in follower) follower.avoidSign = 0;
      if ('avoidTimer' in follower) follower.avoidTimer = 0;
      if ('stuckTimer' in follower) follower.stuckTimer = 0;
    }
  }
  const EXT_ZOOM_TARGET = 2.6;
  const entryState = {
    activeTrigger: null,
    transition: 'idle',
    interiorBlend: 0,
    targetBuilding: null,
    baseCamCenterX: W / 2,
    baseCamCenterY: H / 2
  };
  function smoothstep(t) {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  /** Ustawia rodzinę, porę, pogodę i zapasy według scenariusza testowego i pokazuje jego numer. */
  function applyScenario(scenario) {
    for (const [role, state] of Object.entries(scenario.members)) Object.assign(survivalState.members[role], state);
    Object.assign(inventory, scenario.inventory);
    survivalState.flashlight.charge = scenario.flashlight;
    setTimeOfDayForDev(weatherState, scenario.hour);
    setWeatherPresetForDev(weatherState, scenario.weather);
    survivalState.worldCondition = scenario.condition && { type: scenario.condition, endsAt: weatherState.gameHours + 48 };
    syncCondition();
    placeFamilyAt(scenario.x, scenario.y, 'down', resolveWorldPos, [[-6, 4], [6, 4]]);
    prologFlags.intro = true;
    syncClockAndStatusHud();
    interactions.openEventCard({ title: `Test ${scenario.number}`, text: `${scenario.text}. Numer widać też w lewym dolnym rogu. Podaj go w zgłoszeniu.`, options: () => [{ label: 'Zaczynamy', run: () => null }] });
  }
  /** Stopa najbliższej skarpy, do skoku z Panelu Testowego; za drugim razem następnej. */
  function findNearestScarpFoot(x, y) {
    let best = null;
    for (const run of getScarpsInBounds(x - 5000, y - 4000, x + 5000, y + 4000)) {
      const p = run[Math.floor(run.length / 2)];
      const dist = Math.hypot(p.x - x, p.y - y);
      if (dist > 120 && (!best || dist < best.dist)) best = { x: p.x + p.nx * 34, y: p.y + p.ny * 34, dist };
    }
    return best;
  }
  /** Najbliższe wzniesienie, do skoku z Panelu Testowego; za drugim razem następne. */
  function findNearestHill(x, y) {
    let best = null;
    const col = Math.floor(x / RELIEF.cellW);
    const row = Math.floor(y / RELIEF.cellH);
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const hill = getHillInCell(WORLD_SEED_U32, col + dx, row + dy);
        if (!hill) continue;
        const dist = Math.hypot(hill.x - x, hill.y - y);
        if (dist > hill.rx && (!best || dist < best.dist)) best = { ...hill, dist };
      }
    }
    return best;
  }
  function handleDevAction(action) {
    if (typeof action !== 'string') return;
    const [group, val] = action.split(':');
    if (group === 'time') {
      const hour = Number(val);
      setTimeOfDayForDev(weatherState, hour);
      hud.syncClockAndStatusHud();
      hud.showSearchToast(`[Dev] Pora dnia: ${String(hour).padStart(2, '0')}:00`);
      return;
    }
    if (group === 'weather') {
      setWeatherPresetForDev(weatherState, val);
      hailStrikes.forget();
      hud.syncClockAndStatusHud();
      const labels = {
        clear: 'Czysto',
        heat: 'Upał',
        drizzle: 'Mżawka',
        downpour: 'MEGA Ulewa',
        front: 'Nadciąga front',
        hail: 'Grad',
        fog_rising: 'Rampa mgły',
        fog_milk: 'Mleczna mgła'
      };
      hud.showSearchToast(`[Dev] Pogoda: ${labels[val] || val}`);
      hud.closeGameMenu();
      return;
    }
    if (val === 'crawl') {
      survivalState.crawls = createCrawlState();
      hud.showSearchToast('[Dev] Następne auto i szopa w drodze są znów pierwsze.');
      hud.closeGameMenu();
      return;
    }
    if (val === 'night') {
      prologFlags.firstNight = false;
      nightLesson.reset();
      film.forget();
      powerLesson.reset();
      setTimeOfDayForDev(weatherState, 19);
      hud.showSearchToast('[Dev] Pierwszy wieczór.');
      hud.closeGameMenu();
      return;
    }
    if (group === 'lesson') {
      survivalState.hunting = { ...createHuntingState(), hasBow: true };
      setTimeOfDayForDev(weatherState, 11);
      setWeatherPresetForDev(weatherState, 'clear');
      huntLesson.restart();
      hud.showSearchToast('[Dev] Lekcja polowania. Jeśli nic się nie dzieje, wyjdź na otwartą trawę.');
      hud.closeGameMenu();
      return;
    }
    if (group === 'paper') {
      hud.closeGameMenu();
      showClipping(CLIPPINGS[paperDevIndex++ % CLIPPINGS.length], true);
      return;
    }
    if (group === 'guitar') {
      survivalState.together.hasGuitar = true;
      hud.showSearchToast('[Dev] Gitara jest w sprzęcie. Gra się w Postoju.');
      hud.closeGameMenu();
      return;
    }
    if (group === 'music') {
      audio.skipToMusic();
      hud.closeGameMenu();
      return;
    }
    if (val === 'wolf') {
      hud.closeGameMenu();
      if (locationState.mode !== 'exterior') hud.showSearchToast('[Dev] Najpierw wyjdź na dwór.');
      else if (!startWolf()) hud.showSearchToast('[Dev] Za ciasno na wilka, przejdź kawałek.');
      return;
    }
    if (val === 'leg') {
      hud.closeGameMenu();
      if (locationState.mode !== 'interior') hud.showSearchToast('[Dev] Najpierw wejdź do domu.');
      else interactions.hurtLeg(survivalRng() < 0.5 ? 'father' : 'mother');
      return;
    }
    if (group === 'hazard') {
      const hazard = FOREST_HAZARDS[hazardWatch.devIndex++ % FOREST_HAZARDS.length];
      const threat = pickVictim(hazard, survivalState, survivalRng);
      hud.closeGameMenu();
      if (!threat) hud.showSearchToast('[Dev] Wszyscy są już ranni.');
      else if (hazard.id === 'lost') strikeHazard(threat);
      else warnAboutHazard({ ...threat, isForced: true }, true);
      return;
    }
    if (group === 'world') {
      survivalState.worldCondition = val === 'normal' ? null : { type: val, endsAt: weatherState.gameHours + 48 };
      syncCondition();
      leaveThawedIce();
      const names = { flooded: 'podtopienia na 48 h', snow: 'śnieg na 48 h', normal: 'zwykły' };
      hud.showSearchToast(`[Dev] Świat: ${names[val]}.`);
      hud.closeGameMenu();
      return;
    }
    if (group === 'res') {
      if (val === 'all5') {
        for (const k of RESOURCE_TYPES) addResource(inventory, k, 5);
        hud.syncClockAndStatusHud();
        hud.showSearchToast('[Dev] Dodano +5 do wszystkich zasobów.');
      } else if (val === 'overload') {
        addResource(inventory, 'wood', 20);
        hud.syncClockAndStatusHud();
        hud.showSearchToast('[Dev] Dodano +20 Opał (test przeciążenia).');
      }
      return;
    }
    if (group === 'jump') {
      if (locationState.mode === 'interior') {
        interactions.closeMicroEventCard();
        exitInterior(locationState);
        entryState.interiorBlend = 0;
        entryState.transition = 'idle';
        entryState.targetBuilding = null;
      }
      clearNavPath();
      if (input) input.clearMoveTarget();
      let tx = OX + 312;
      let ty = OY + 298;
      let face = 'down';
      if (val === 'north') {
        ty = family[0].y - 1200;
        tx = getGlobalMainRoadX(ty);
        face = 'up';
      } else if (val === 'south') {
        ty = family[0].y + 1200;
        tx = getGlobalMainRoadX(ty);
        face = 'down';
      } else if (val === 'west') {
        tx = family[0].x - 1200;
        ty = family[0].y;
        face = 'left';
      } else if (val === 'east') {
        tx = family[0].x + 1200;
        ty = family[0].y;
        face = 'right';
      }
      if (val === 'hill') {
        const hill = findNearestHill(family[0].x, family[0].y);
        if (hill) {
          tx = hill.x;
          ty = hill.y + hill.ry * 0.8;
          face = 'up';
        }
      }
      if (val === 'scarp') {
        const foot = findNearestScarpFoot(family[0].x, family[0].y);
        if (foot) ({ x: tx, y: ty } = foot);
        face = 'up';
      }
      placeFamilyAt(tx, ty, face, resolveWorldPos, [[-6, 4], [6, 4]]);
      hud.closeGameMenu();
      hud.showSearchToast(
        val === 'ranch'
          ? '[Dev] Powrót na Ranczo (0,0).'
          : `[Dev] Skok (${Math.round(tx)}, ${Math.round(ty)}).`
      );
    }
  }
  if (initialSave) rememberLessons(initialSave.prologFlags ?? {}, initialSave.survivalState?.hunting ?? {});
  function setDifficulty(id) {
    survivalState.difficulty = id;
    saveDifficulty(id);
  }
  setDifficulty(loadDifficulty());
  let areScenesOn = loadSceneSetting();
  // Przed HUD-em: jego skróty klawiszowe mają czekać, aż zniknie ekran startowy
  const startScreen = createStartScreen({
    saveLabel: initialSave ? getFormattedGameClock(initialSave.weather).label.toLowerCase() : '',
    isSkipped: Boolean(scenarioNumber),
    isKnown: knowsLessons(),
    difficulties: DIFFICULTIES,
    getDifficulty: () => survivalState.difficulty,
    onDifficulty: setDifficulty,
    onNewGame: (hasLessons) => {
      if (!hasLessons) requestLessonSkip();
      clearSave();
      window.location.reload();
    },
    onSkipLessons: () => {
      skipLessons(prologFlags, survivalState.hunting);
      survivalState.tutorial.isOff = true;
      saveRest();
    },
    onLeave: leaveFarView
  });
  const demo = createDemo({
    onEnd() {
      clearSave();
      if (hud.isCampOpen()) hud.toggleCampPanel();
      audio.playSong();
    }
  });
  const dialogueView = createDialogueView(() => (getLesson() ? getLesson().talk.next() : paperTalk.isActive() ? paperTalk.next() : dismissDialogue(dialogueState)));
  const restScene = createRestScene({
    family,
    getPlace() {
      const interior = locationState.mode === 'interior' ? locationState.activeInterior : null;
      if (interior?.shelterOnly) return { space: 'shed', x: 0, y: 0 };
      return {
        space: interior ? 'interior' : 'exterior',
        x: family[0].x,
        y: family[0].y,
        furniture: interior ? interior.floors[interior.currentFloor].furniture : [],
        isFree(x, y) {
          const pos = resolveActivePos(x, y, 3);
          return Math.hypot(pos.x - x, pos.y - y) < 0.5 && (Boolean(interior) || !isOnRoad(x, y));
        }
      };
    }
  });
  const isSnowyHere = () => getActiveSnowLevel() > 0;
  const gameLog = createGameLog({
    version: GAME_VERSION,
    getState: () => ({
      at: weatherState.gameHours,
      clock: getFormattedGameClock(weatherState).label,
      place: `${locationState.mode === 'interior' ? `dom, poziom ${locationState.activeInterior?.currentFloor ?? 0}` : `${Math.round(family[0].x)},${Math.round(family[0].y)}`}, ${getWeatherSeverityInfo(weatherState).label}${isSnowyHere() ? ', śnieg' : ''}`,
      members: survivalState.members,
      inventory,
      statuses: Object.keys(familyByRole).map((role) => getMemberQualitativeStatus(survivalState, role).join(', ')).join(' / ')
    })
  });
  dialogueState.onRecord = gameLog.add;
  window.addEventListener('error', (e) => gameLog.add(`BŁĄD ${e.message} (${String(e.filename).split('/').pop()}:${e.lineno})`));
  const audio = createAudio(() => WORLD_SEED_U32 ^ Math.round(weatherState.gameHours * 60));
  const hud = createHudController({
    gameLog,
    getLogDetails: () => `Świat ${WORLD_CONFIG.seed}${getActiveScenario() ? `, test ${getActiveScenario()}` : ''}, ekran ${window.innerWidth}x${window.innerHeight}, ${isTouchDevice() ? 'dotyk' : 'mysz'}`,
    gameTimeScale: GAME_TIME_SCALE,
    inventory,
    survivalState,
    survivalRng,
    weatherState,
    locationState,
    dialogueState,
    exteriorSearchState,
    entryState,
    getInput: () => input,
    getCurrentLayout: () => currentLayout,
    clearNavPath,
    saveRest,
    getHousePower,
    onHelp: helpView.open,
    canPowerHouse: () => locationState.mode === 'interior' && canPowerHouse(entryState.targetBuilding),
    isHailClose: () => locationState.mode === 'exterior' && isHailNear(),
    isDarkHere: () => getDarknessHere(getWeatherSeverityInfo(weatherState)) > 0.5,
    audio,
    onAxeSwitch: () => interactions.switchAxe(),
    onRoadStop: (hours) => interactions.openRoadEvent(hours),
    onTripStart: () => interactions.openTripCard(),
    onWoodTripStart: () => interactions.openWoodTripCard(),
    getHoursToRain,
    onNightBreak: (night) => interactions.openNightBreak(night),
    playRestScene,
    getFloodAtShelter,
    onTimeSkipped,
    getOutdoorCold,
    getHeatMode,
    getGroundHunger,
    getGroundNote,
    isSnowy: isSnowyHere,
    setDifficulty,
    getScenesOn: () => areScenesOn,
    setScenesOn(isOn) {
      areScenesOn = isOn;
      saveSceneSetting(isOn);
    },
    passTime,
    onResizeRequested: () => resizeCanvas(),
    leaveOnGround,
    getFamilyPoints,
    onDevAction: handleDevAction
  });
  const {
    canvasContainerEl,
    mobileControlsDeckEl,
    joystickBaseEl,
    joystickKnobEl,
    mobileModeBtn,
    searchToastEl
  } = hud.els;
  const {
    syncClockAndStatusHud,
    syncMobileControlsUi,
    syncEntryPrompt,
    toggleCampPanel
  } = hud;
  const hunt = createHunt({
    getDeers: () => huntLesson.filterDeers(wildlifeState.deers),
    getHunter: () => familyByRole.father,
    isAutoAim: () => document.body.dataset.pad === 'on' && locationState.mode === 'exterior' && survivalState.hunting.hasBow
      && !getHuntObstacle(survivalState.hunting, survivalState.members.father, getWeatherSeverityInfo(weatherState).nightFactor),
    onShoot(deer, distance) {
      const { hunting, members } = survivalState;
      const severity = getWeatherSeverityInfo(weatherState);
      const obstacle = getHuntObstacle(hunting, members.father, severity.nightFactor);
      if (obstacle) {
        hud.showSearchToast(obstacle);
        return null;
      }
      clearNavPath();
      input.clearMoveTarget();
      const isMurky = severity.fogDensity > 0.5 || weatherState.snow > 0.1;
      const result = resolveHunt({ seed: WORLD_SEED_U32, tries: hunting.tries, distance, weather: { isRain: weatherState.rain > 0.1, isMurky }, isSure: huntLesson.isActive() });
      if (huntLesson.isActive()) {
        Object.assign(result, LESSON_SHOT);
        huntLesson.onShoot();
      }
      hunting.tries++;
      return result;
    },
    onDone(deer, { isHit, food, minutes, fatigue, line: [speakerRole, text] }) {
      const { deers } = wildlifeState;
      if (isHit) {
        deers.splice(deers.indexOf(deer), 1);
        survivalState.hunting.carcasses.push({ x: deer.x, y: deer.y, facing: deer.facing, food, at: weatherState.gameHours });
      }
      for (const d of deers) scareDeer(d, family[0].x, family[0].y);
      const father = survivalState.members.father;
      addStrain(father, 'father', fatigue, `polowanie:${survivalState.hunting.tries}`);
      recordChronicle(dialogueState, { kind: 'event', speakerRole: 'father', text: isHit ? 'Sarna upolowana. Trzeba po nią podejść.' : 'Strzał chybił, sarna uciekła.' });
      if (huntLesson.isActive()) huntLesson.onShotDone();
      else queueDialogue(dialogueState, { speakerRole, text, isBrief: true });
      passTime(minutes);
    }
  });
  /** Miejsce, w którym rodzina teraz stoi: dwór albo piętro domu. Z szopy bez wnętrza rzeczy lądują przed nią. */
  /** Stara gazeta na podłodze. Po ciemku i w zalanym domu jej nie widać. */
  function getGuitarHere() {
    return locationState.mode === 'interior' ? getGuitarSpot(survivalState.together, locationState.activeInterior, getPaperHere()) : null;
  }
  function getPaperHere() {
    const interior = locationState.mode === 'interior' ? locationState.activeInterior : null;
    if (!interior || interior.shelterOnly || getFloodAtShelter() || isWithoutLight(getWeatherSeverityInfo(weatherState))) return null;
    return getPaper(survivalState.clippings, interior, WORLD_CONFIG.seed);
  }
  function showClipping(clipping, isFirst) {
    paperTalk.stop();
    clippingView.open(clipping, {
      isDark: getDarknessHere(getWeatherSeverityInfo(weatherState)) > 0.5,
      onClose: () => isFirst && paperTalk.play(getClippingTalk(clipping))
    });
  }
  function openPaper(paper) {
    holdFamily();
    const isFirst = readPaper(survivalState.clippings, paper);
    if (isFirst) recordChronicle(dialogueState, { speakerRole: 'mother', text: `Stara gazeta: „${paper.clipping.title}”.` });
    showClipping(paper.clipping, isFirst);
  }
  function getDropSpace() {
    const interior = locationState.mode === 'interior' ? locationState.activeInterior : null;
    return interior && !interior.shelterOnly ? `${locationState.locationId}:${interior.currentFloor}` : 'ext';
  }
  function leaveOnGround(key) {
    const space = getDropSpace();
    const at = space === 'ext' && locationState.mode === 'interior' && locationState.returnPos ? locationState.returnPos : family[0];
    survivalState.drops = addDrop(survivalState.drops, { space, x: at.x - 8, y: at.y + 3, key, gameHours: weatherState.gameHours });
  }
  function collectDrop(pile) {
    survivalState.drops = survivalState.drops.filter((d) => d !== pile);
    const got = Object.entries(pile.items);
    for (const [key, n] of got) addResource(inventory, key, n);
    got.forEach(([key, n], i) => spawnFloatingText(floatingTextState, { x: pile.x, y: pile.y - 10 - i * 9, text: `+${n} ${RESOURCE_LABELS[key]}`, color: getResourceFloatColor(key), space: locationState.mode }));
    hud.syncClockAndStatusHud();
  }
  /** „Zbierz” przy upolowanej sarnie: Ojciec oprawia ją nożem. */
  function collectDeer(carcass) {
    holdFamily();
    hunt.gather(() => {
      const { hunting, members } = survivalState;
      hunting.carcasses = getCarcasses(hunting, weatherState.gameHours).filter((c) => c !== carcass);
      addStrain(members.father, 'father', COLLECT.fatigue, `oprawianie:${hunting.tries}`);
      addResource(inventory, 'food', carcass.food);
      spawnFloatingText(floatingTextState, { x: carcass.x, y: carcass.y - 10, text: `+${carcass.food} Jedzenie`, color: getResourceFloatColor('food'), space: 'exterior' });
      recordChronicle(dialogueState, { kind: 'resource', speakerRole: 'father', text: `Sarna oprawiona nożem (+${carcass.food} Jedzenie).` });
      passTime(COLLECT.minutes);
    });
  }
  const holdFamily = () => {
    clearNavPath();
    input.clearMoveTarget();
  };
  const film = createFilm(() => {
    const { father } = familyByRole;
    const { x, y } = locationState.mode === 'interior' ? toScreenPoint(father) : father;
    return { x, y: y - 6 };
  });
  const guitarScene = createGuitarScene({ film, getPoint: (role) => toScreenPoint(familyByRole[role]), toPoint: toScreenPoint, getFather: () => familyByRole.father, onHold: holdFamily });
  function playGuitarScene(spot, onDone) {
    if (areScenesOn) return guitarScene.play(spot, onDone);
    queueDialogue(dialogueState, { speakerRole: 'father', text: 'Gitara. Kiedyś z tego żyłem.' });
    onDone();
  }
  const childCrawl = createChildCrawl({ film, getFather: () => familyByRole.father, getPerson: (role) => familyByRole[role], isBusy: () => Boolean(exteriorSearchState.activeEvent), onHold: holdFamily });
  const walkWatch = { x: NaN, y: NaN, idleSec: 0, hasMoved: false };
  /** Co samouczek wie o grze (js/tutorial.js). */
  function getTutorialFacts(dt) {
    const { x, y } = family[0];
    const { mx, my } = input.computeMoveVector(x, y, locationState.mode);
    if (mx || my) walkWatch.hasMoved = true;
    walkWatch.idleSec = prologFlags.intro && !walkWatch.hasMoved ? walkWatch.idleSec + dt : 0;
    const { flashlight, torch, meals } = survivalState;
    const hour = weatherState.gameHours % 24;
    const isIndoors = locationState.mode === 'interior';
    const isLit = flashlight.active || torch.active;
    const isBeforePower = powerLesson.isEvening() && !prologFlags.firstPower;
    return {
      panel: hud.getPanelModule(),
      hasMoved: walkWatch.hasMoved,
      idleSec: walkWatch.idleSec,
      isIndoors,
      isBlind: (isIndoors || !isBeforePower) && !isLit && flashlight.charge > 0 && getDarknessHere(getWeatherSeverityInfo(weatherState)) > 0.5,
      hasLit: isLit && !powerLesson.isEvening(),
      isEvening: hour >= 19 || hour < 4,
      // Najpierw Matka mówi, czy można tu zostać na noc (js/nightLesson.js)
      isNightTalkDue: !prologFlags.firstNight && isFirstNightHour(weatherState.gameHours) && !getFloodAtShelter(),
      hasSlept: meals.wokeAt !== null,
      canSearch: (isIndoors || !isBeforePower) && ['search', 'ext_search'].includes(entryState.activeTrigger?.action),
      isMorning: meals.wokeAt !== null && hour >= 5 && hour < 10 && inventory.food >= 1,
      hasEaten: meals.wokeAt !== null && [meals.breakfast, meals.pot_breakfast].some((at) => at !== null && at >= meals.wokeAt),
      isLoaded: getCarryStatus(survivalState, inventory).ratio > 0.7,
      isFading: flashlight.active && flashlight.charge < 25 && inventory.parts >= 1,
      isFrontNear: weatherState.phase === 'FRONT_APPROACH' && !isIndoors
    };
  }
  function updateTutorial(dt) {
    const isCalm = entryState.transition === 'idle' && !exteriorSearchState.activeEvent && !isLineFresh() && !isFilming() && !hailStrikes.isActive()
      && !wolfScene.isNear() && !hazardWatch.warning && !hunt.isBusy() && !huntLesson.isActive() && !badDream.active && !clippingView.isOpen();
    tutorial.update(dt, getTutorialFacts(dt), isCalm);
  }
  /** Scena, która właśnie rządzi kadrem i rozmową. */
  const getLesson = () => (wolfScene.isActive() ? wolfScene : guitarScene.isActive() ? guitarScene : childCrawl.isActive() ? childCrawl : huntLesson.isActive() ? huntLesson : powerLesson.isActive() ? powerLesson : nightLesson.isActive() ? nightLesson : weatherOmen.isActive() ? weatherOmen : null);
  const isFilming = () => wolfScene.isHolding() || guitarScene.isActive() || childCrawl.isActive() || huntLesson.isCinematic() || powerLesson.isCinematic() || nightLesson.isCinematic() || weatherOmen.isCinematic();
  const wolfScene = createWolfScene({
    film,
    people: familyByRole,
    survivalState,
    inventory,
    rng: survivalRng,
    getEnv() {
      const severity = getWeatherSeverityInfo(weatherState);
      return { isTorchLit: getCurrentLightInfo().torchOn, isDark: getDarknessHere(severity) > 0.5, isRough: severity.isDownpour || weatherState.wind.speed > 40, isSnowy: getActiveSnowLevel() > 0 };
    },
    isFree(x, y) {
      const pos = resolveWorldPos(x, y, 3);
      return Math.hypot(pos.x - x, pos.y - y) < 0.5 && !isPointInDeepWater(x, y);
    },
    isWater: isPointInDeepWater,
    onSign: ([speakerRole, text]) => queueDialogue(dialogueState, { speakerRole, text, isBrief: true, priority: true }),
    playSound: (name) => audio.play(name),
    onMeet(angle) {
      holdFamily();
      hunt.clear();
      dialogueState.active = null;
      dialogueState.queue = [];
      lastAimAngle = angle;
      const { flashlightOn, torchOn, flashlightCharge } = getCurrentLightInfo();
      if (!flashlightOn && !torchOn && flashlightCharge > 0 && isWithoutLight(getWeatherSeverityInfo(weatherState))) toggleFlashlight(survivalState);
    },
    onBite: (bite) => applyBite(survivalState, bite, survivalRng),
    onAvoided: () => avoidWolf(survivalState, weatherState.gameHours),
    onDone(result) {
      settleWolf(survivalState, inventory, result, weatherState.gameHours);
      const how = { scared: 'Przestraszył się, gdy stanęli razem.', escaped: 'Rodzina powoli się wycofała.', bored: 'W końcu odszedł.', fed: 'Dostał jedzenie i odszedł.', wounded: 'Uciekł ranny.', killed: 'Nie przeżył.', mauled: 'Odszedł dopiero, gdy polała się krew.' };
      recordChronicle(dialogueState, { kind: 'event', speakerRole: 'father', text: `Wilk na skraju lasu. ${how[result.outcome]}` });
      passTime(WOLF.minutes);
    }
  });
  const wolfWatch = { marchMin: 0, x: 0, y: 0 };
  /** Skraj lasu w marszu: minuta gry to jedno losowanie, a zapowiedź idzie razem z marszem. */
  function updateWolf(dt) {
    if (locationState.mode !== 'exterior' || entryState.transition !== 'idle') {
      if (wolfScene.isNear()) wolfScene.stop(); // pod dachem nikt nie czeka na wilka
      return;
    }
    wolfScene.watch(dt);
    const { x, y } = family[0];
    const isWalking = Math.hypot(x - wolfWatch.x, y - wolfWatch.y) > 0.05;
    Object.assign(wolfWatch, { x, y });
    if (wolfScene.isNear() || !isWalking || getLesson() || hailStrikes.isActive() || isLineFresh() || hazardWatch.warning || hunt.isBusy() || talkPlayer.isActive()) return;
    wolfWatch.marchMin += dt * GAME_TIME_SCALE;
    if (wolfWatch.marchMin < 1) return;
    wolfWatch.marchMin -= 1;
    if (!canWolfAppear(survivalState, { gameHours: weatherState.gameHours, forestDepth: getForestDepth(WORLD_SEED_U32, x, y) })) return;
    if (survivalRng() < WOLF.minuteChance) startWolf();
  }
  /** Wilk staje w lesie przed rodziną, najlepiej w stronę, w którą idzie. */
  function startWolf() {
    const { x, y } = family[0];
    const angle = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3].map((d) => lastAimAngle + d)
      .find((a) => getForestDepth(WORLD_SEED_U32, x + Math.cos(a) * 190, y + Math.sin(a) * 190) > 0) ?? lastAimAngle;
    return wolfScene.start(getNextKind(survivalState.wolf), angle);
  }
  const huntLesson = createHuntLesson({
    film,
    getHunter: () => familyByRole.father,
    getHunting: () => survivalState.hunting,
    isCalm() {
      if (locationState.mode !== 'exterior' || entryState.transition !== 'idle' || exteriorSearchState.activeEvent || hazardWatch.warning || hailStrikes.isActive() || childCrawl.isActive() || wolfScene.isNear() || nightLesson.isActive() || weatherOmen.isActive()) return false;
      const { nightFactor, isDownpour, fogDensity } = getWeatherSeverityInfo(weatherState);
      if (nightFactor > 0.3 || isDownpour || fogDensity > 0.5) return false;
      return !getHuntObstacle(survivalState.hunting, survivalState.members.father, nightFactor);
    },
    stageDeer() {
      const spot = findDeerStage();
      return spot && stageDeer(wildlifeState, spot.x, spot.y, spot.x < family[0].x ? -1 : 1);
    },
    releaseDeer(deer) {
      deer.isStaged = false;
    },
    getHunt: () => ({ hasTarget: hunt.hasTarget(), shotPoint: hunt.getShotPoint() }),
    getControls,
    onHold: holdFamily
  });
  const weatherOmen = createWeatherOmen({
    film,
    isEnabled: () => areScenesOn,
    getMother: () => (locationState.mode === 'exterior' ? familyByRole.mother : null),
    isCalm: () => !getLesson() && !hailStrikes.isActive() && !wolfScene.isNear() && !talkPlayer.isActive() && !isLineFresh() && !hunt.isBusy() && !badDream.active && !restScene.isActive() && !hud.isMenuOpen() && !hud.isCampOpen() && !startScreen.isOpen()
      && entryState.transition === 'idle' && !exteriorSearchState.activeEvent && !hazardWatch.warning,
    onHold: holdFamily,
    onShown(text) {
      recordChronicle(dialogueState, { speakerRole: 'mother', text });
      frontShadow.enter(weatherState, familyByRole.mother, 250);
    },
    getFrontDir: () => weatherState.nextFront.windDir,
    onMissed: (text) => queueDialogue(dialogueState, { speakerRole: 'mother', text })
  });
  const ranchHouse = RANCH_BUILDINGS[0];
  const getHouseGenerator = (house) => (house?.generatorId ? getActiveWorldProps(house.x - W / 2, house.y - H / 2).find((p) => p.id === house.generatorId) ?? null : null);
  /** Dom ma agregat, który da się teraz uruchomić, a prądu jeszcze nie ma. */
  function canPowerHouse(house) {
    const generator = getHouseGenerator(house);
    return Boolean(generator) && getPowerHours(survivalState, generator.id, weatherState.gameHours) <= 0 && canStartGenerator(survivalState, inventory, generator);
  }
  const powerLesson = createPowerLesson({
    film,
    flags: prologFlags,
    house: ranchHouse,
    getGenerator: () => getHouseGenerator(ranchHouse),
    getFather: () => familyByRole.father,
    getGameHours: () => weatherState.gameHours,
    isDark: () => getWeatherSeverityInfo(weatherState).nightFactor > 0.3,
    isIndoors: () => locationState.mode === 'interior',
    hasPower: () => getPowerHours(survivalState, ranchHouse.generatorId, weatherState.gameHours) > 0,
    canPower: () => canPowerHouse(ranchHouse),
    isCalm: () => prologFlags.intro && entryState.transition === 'idle' && !exteriorSearchState.activeEvent && !isLineFresh() && !wolfScene.isNear() && !childCrawl.isActive() && !huntLesson.isActive() && !weatherOmen.isActive() && !hunt.isBusy(),
    onShow({ x, y }) {
      const { father } = familyByRole;
      const { flashlightOn, flashlightCharge } = getCurrentLightInfo();
      lastAimAngle = Math.atan2(y - father.y, x - father.x);
      updateFacing(father, x - father.x, y - father.y);
      if (!flashlightOn && flashlightCharge > 0) toggleFlashlight(survivalState);
      prologFlags.firstDark = true;
    },
    onHold() {
      holdFamily();
      dialogueState.active = null; // zwykła kwestia nie wraca po scenie
      dialogueState.queue = [];
    }
  });
  const nightLesson = createNightLesson({
    film,
    flags: prologFlags,
    getFather: () => familyByRole.father,
    getGameHours: () => weatherState.gameHours,
    isClearSky: () => getSkyClarity(weatherState) > 0.6,
    getPlace() {
      const card = exteriorSearchState.activeEvent;
      if (!prologFlags.intro || entryState.transition !== 'idle' || (card && !card.shelter) || isLineFresh() || wolfScene.isNear() || childCrawl.isActive() || huntLesson.isActive() || weatherOmen.isActive()) return null;
      if (locationState.mode === 'interior') return getFloodAtShelter() ? null : 'shelter';
      if (powerLesson.isEvening()) return null;
      return hazardWatch.warning || hailStrikes.isActive() || hunt.isBusy() ? null : 'outdoors';
    },
    /** Dach widoczny w kadrze, do którego da się wejść bez łomu i odgruzowania. */
    findRoof() {
      if (getDarknessHere(getWeatherSeverityInfo(weatherState)) > 0.5) return null; // w ciemności kamera nic by nie pokazała
      const view = getVisibleBufferRect();
      const { x, y } = familyByRole.father;
      const isInView = (b) => b.x - lastCamX > view.x + 30 && b.x - lastCamX < view.x + view.w - 30 && b.y - lastCamY > view.y + 30 && b.y - lastCamY < view.y + view.h - 30;
      return getActiveWorldBuildings(lastCamX, lastCamY)
        .filter((b) => isInView(b) && interactions.isOpenShelter(b))
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] ?? null;
    },
    onShelter() {
      const powerHours = getHousePower();
      const needed = getNightWood(getNightKind(isSnowyHere(), getWeatherSeverityInfo(weatherState).coldMultiplier), powerHours);
      const wood = needed && needed + getExtraWood(survivalState);
      const text = getShelterLine({ mood: getNightSign(weatherState, isSnowyHere()).mood, hasPower: wood === 0, hasWood: inventory.wood >= wood, canPower: canPowerHouse(entryState.targetBuilding) });
      queueDialogue(dialogueState, { speakerRole: 'mother', text });
    },
    onHold: holdFamily
  });
  /** Miejsce dla sarny z lekcji: otwarta trawa w kadrze, do której da się podejść prosto od rodziny. */
  function findDeerStage() {
    const { x, y } = familyByRole.father;
    const view = getVisibleBufferRect();
    let fallback = null;
    for (const distance of [235, 215, 250]) {
      for (const tilt of [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6]) {
        for (const side of [1, -1]) {
          const [ux, uy] = [Math.cos(tilt) * side, Math.sin(tilt)];
          const spot = { x: Math.round(x + ux * distance), y: Math.round(y + uy * distance) };
          const sx = spot.x - lastCamX;
          const sy = spot.y - lastCamY;
          if (sx < view.x + 50 || sx > view.x + view.w - 50 || sy < view.y + 60 || sy > view.y + view.h - 70) continue;
          if (isWildlifeBlocked(spot.x, spot.y) || getFloodDepth(spot.x, spot.y) > 0.05) continue;
          // Las i woda zasłaniają albo odcinają drogę; słup, płot czy pojedyncze drzewo da się obejść
          let isOpen = true;
          let blocked = 0;
          for (let d = 14; d <= distance + 8 && isOpen; d += 8) {
            const px = x + ux * d;
            const py = y + uy * d;
            const pos = resolveWorldPos(px, py, PLAYER_R);
            if (Math.hypot(pos.x - px, pos.y - py) > 0.5) blocked += d > distance - 20 ? 9 : 1;
            isOpen = blocked < 5 && !isPointInDeepWater(px, py) && getForestDepth(WORLD_SEED_U32, px, py) < 0;
          }
          if (!isOpen) continue;
          if (isGrassAt(spot.x, spot.y)) return spot;
          fallback ??= spot;
        }
      }
    }
    return fallback;
  }
  const interactions = createInteractionController({
    playSound: audio.play,
    shootDeer: hunt.shoot,
    collectDeer,
    collectDrop,
    getDropSpace,
    getPaperHere,
    getGuitarHere,
    playGuitarScene,
    openPaper,
    family,
    familyByRole,
    TREES,
    EXTERIOR_SEARCHABLES,
    choppedTreeKeys,
    inventory,
    survivalState,
    survivalRng,
    locationState,
    dialogueState,
    floatingTextState,
    exteriorSearchState,
    entryState,
    prologFlags,
    getChunkManager: () => chunkManager,
    getLastCam: () => ({ x: lastCamX, y: lastCamY }),
    getInput: () => input,
    getActiveWorldBuildings,
    getActiveWorldProps,
    getGameHours: () => weatherState.gameHours,
    getHoursToRain,
    resolveActivePos,
    resolveWorldPos,
    placeFamilyAt,
    getTreeKey,
    clearNavPath,
    maybeTriggerFirstResourceProlog,
    passTime,
    getShorePoint,
    isSnowy: () => getActiveSnowLevel() > 0,
    isWet: () => getWeatherSeverityInfo(weatherState).isWet,
    getFloodAtShelter,
    isDownpour: () => getWeatherSeverityInfo(weatherState).isDownpour,
    hail: hailStrikes,
    playCrawl: childCrawl.play,
    areScenesOn: () => areScenesOn,
    tutorial,
    hud
  });
  setShedRuins(interactions.getShedRuin);
  const { chooseMicroEventOption, startEntryTransition, updateEntryState } = interactions;
  function update(dt){
    const snap = input.consume();
    if (restScene.isActive()) {
      weatherState.visualTime += dt;
      return;
    }
    if (badDream.active) {
      if (updateBadDream(badDream, dt)) wakeFromBadDream();
      return;
    }
    if (startScreen.isOpen() || demo.isOver()) return;
    demo.update(weatherState.gameHours, survivalState.meals.wokeAt, entryState.transition === 'idle' && !exteriorSearchState.activeEvent && !wolfScene.isHolding() && !isFilming());
    if (hud.isMenuOpen()) {
      return;
    }
    if (clippingView.isOpen()) {
      if (snap.contextPressed || snap.cancelPressed) clippingView.close();
      return;
    }
    if (entryState.transition === 'idle') paperTalk.update(dt);
    else paperTalk.stop();
    if (wolfScene.isHolding()) {
      weatherState.visualTime += dt;
      if (snap.contextPressed || snap.cancelPressed) wolfScene.skip();
      wolfScene.update(dt, snap.choiceIndex);
      return;
    }
    // Scenka z rodziną: zegar i pogoda stoją, aż ktoś ją zamknie. Trawa i deszcz dalej się ruszają
    const pause = guitarScene.isActive() ? guitarScene : childCrawl.isActive() ? childCrawl : powerLesson.isActive() ? powerLesson : weatherOmen.isActive() ? weatherOmen : null;
    if (pause) {
      weatherState.visualTime += dt;
      windField.advance(dt, weatherState.wind.speed);
      frontShadow.advance(dt, weatherState, family[0], Math.hypot(W, H) / 2);
      if (snap.contextPressed || snap.cancelPressed) pause.skip();
      pause.update(dt);
      if (pause !== childCrawl) updateFamily(family, 0, 0, dt, resolveActivePos);
      return;
    }
    updateTutorial(dt);
    // Samouczek: świat czeka, aż gracz przeczyta albo zrobi to, o czym mowa
    if (tutorial.getActive() && !hud.isCampOpen()) {
      if (snap.cancelPressed) tutorial.close();
      else if (!snap.panelPressed && !snap.contextPressed) {
        weatherState.visualTime += dt;
        windField.advance(dt, weatherState.wind.speed);
        updateFamily(family, 0, 0, dt, resolveActivePos);
        return;
      }
    }
    if (snap.panelPressed && !isFilming()) {
      toggleCampPanel();
    }
    if (hud.isCampOpen()) {
      return;
    }
    if (exteriorSearchState.activeEvent) {
      const { shelter } = exteriorSearchState.activeEvent;
      if (snap.choiceIndex >= 0) chooseMicroEventOption(snap.choiceIndex);
      if (!shelter) {
        if (snap.cancelPressed) dismissDialogue(dialogueState);
        return;
      }
    }
    advanceWeather(weatherState, dt, GAME_TIME_SCALE);
    const dtHours = (dt * GAME_TIME_SCALE) / 60;
    const severity = getWeatherSeverityInfo(weatherState);
    const wind = getWeatherWindVector(weatherState);
    for(const m of dustMotes){
      const speedScale = 0.55 + (m.vx - 5) * 0.06;
      const dvx = wind.vx * speedScale;
      const dvy = wind.vy * speedScale + m.vy * 0.6;
      m.x = ((m.x + dvx * dt) % W + W) % W;
      m.y = ((m.y + dvy * dt) % H + H) % H;
    }
    gameElapsedSec += dt;
    if (!prologFlags.intro && gameElapsedSec >= 1.2) {
      prologFlags.intro = true;
      queueDialogue(dialogueState, {
        speakerRole: 'mother',
        text: weatherState.gameHours > 18 ? 'Robi się ciemno. Ten dom wygląda na pusty, przenocujmy tu.' : 'Cicho tu. Sprawdźmy to ranczo, zanim pogoda się odwróci.',
      });
    }
    if (severity.isFogRising && weatherState.frontIndex !== lastFogRiseFrontIndex) {
      lastFogRiseFrontIndex = weatherState.frontIndex;
      queueDialogue(dialogueState, {
        speakerRole: 'mother',
        text: 'Mgła się podnosi… Za chwilę możemy nic nie widzieć.',
      });
    }
    if (severity.isDrizzle && weatherState.frontIndex !== lastDrizzleFrontIndex) {
      lastDrizzleFrontIndex = weatherState.frontIndex;
      prologFlags.firstRainHint = true;
      queueDialogue(dialogueState, {
        speakerRole: 'mother',
        text: `Zaczyna kropić… To może być zapowiedź większej ulewy.${locationState.mode === 'interior' ? '' : ' Rozejrzyjmy się za dachem.'}`,
      });
    }
    if (severity.isDownpour && locationState.mode === 'exterior' && weatherState.frontIndex !== lastDownpourFrontIndex) {
      lastDownpourFrontIndex = weatherState.frontIndex;
      prologFlags.firstRainHint = true;
      queueDialogue(dialogueState, {
        speakerRole: 'mother',
        text: 'Rozpadało się na dobre, ledwo widać na kilka kroków! Musimy znaleźć dach.',
        priority: true
      });
    }
    const weatherLine = getMotherWeatherLine(weatherState, 1, locationState.mode === 'interior');
    if (weatherLine) {
      // Przeczucie przed frontem dostaje zbliżenie; pozostałe zapowiedzi lecą zwykłą kwestią
      if (weatherState.phase === 'FRONT_APPROACH') weatherOmen.say(weatherLine);
      else queueDialogue(dialogueState, { speakerRole: 'mother', text: weatherLine });
    }
    const housePower = getHousePower();
    updateSleepyChild(severity);
    const needSignal = tickSurvivalNeeds(
      survivalState,
      dtHours,
      {
        isInterior: locationState.mode === 'interior',
        coldMultiplier: getOutdoorCold(severity),
        moraleMultiplier: getWallTorches().isLit ? 0 : 1,
        nightFatigue: locationState.mode === 'interior' ? 1 : getNightFatigue(severity.nightFactor),
        hungerMultiplier: getGroundHunger(),
        isDownpour: severity.isDownpour,
        heat: getHeatMode(),
        isMarching: locationState.mode === 'exterior' && family[0].isMoving,
        groundLoad: locationState.mode === 'exterior' ? Math.max(1, Math.min(1.5, 1 / getGroundSpeed(family[0].x, family[0].y))) : 1,
        isDark: isWithoutLight(severity),
        dtSec: dt,
        inventory,
        hasFire: housePower > 0,
        powerHours: housePower
      },
      survivalRng
    );
    const collapsedRole = entryState.transition === 'idle' ? getCollapsedRole(survivalState) : null;
    if (collapsedRole) {
      startBadDream(badDream, collapsedRole);
      suspendMarch(); // zamknięcie karty w trakcie snu nie cofa śmierci
      return;
    }
    if (needSignal) {
      queueDialogue(dialogueState, { speakerRole: needSignal.speakerRole, text: needSignal.text });
    }
    leaveHouse(survivalState.missions, locationState.mode === 'interior' ? locationState.locationId : null, weatherState.gameHours);
    familyByRole.child.marks = getClothesMarks(survivalState.missions);
    const dark = getDarknessHere(severity) > 0.5;
    // We mgle latarka się przydaje także w dzień
    const isBright = getDarknessHere(severity) < 0.3 && !(severity.isHeavyFog && locationState.mode !== 'interior');
    litInBrightSec = isBright ? litInBrightSec + dt : 0;
    hud.syncLightButton(dark || (locationState.mode === 'interior' && getDarknessHere(severity) > WANTS_LIGHT), litInBrightSec > FORGOTTEN_LIGHT_SEC);
    gameLog.tick(weatherState.gameHours);
    if (dark && !prologFlags.firstDark && (locationState.mode === 'interior' || !powerLesson.isEvening()) && entryState.transition === 'idle' && prologFlags.intro && gameElapsedSec > 8) {
      prologFlags.firstDark = true;
      const { flashlightOn, torchOn } = getCurrentLightInfo();
      if (!flashlightOn && !torchOn) {
        queueDialogue(dialogueState, { speakerRole: 'child', text: 'Nic nie widzę… Tato, zapal latarkę.' });
      }
    }
    updateEntryState(dt);
    syncClockAndStatusHud(severity);
    updateDialogue(dialogueState, dt);
    updateChildTalk(dt);
    hunt.update(dt);
    huntLesson.update(dt);
    childCrawl.update(dt);
    powerLesson.update(dt);
    if (guitarScene.isTimeToAsk(survivalState.together, locationState.mode === 'interior' && entryState.transition === 'idle' && !isLineFresh(), dt)) queueDialogue(dialogueState, { ...GUITAR_QUESTION });
    nightLesson.update(dt);
    weatherOmen.update(dt);
    windField.advance(dt, weatherState.wind.speed);
    frontShadow.advance(dt, weatherState, family[0], Math.hypot(W, H) / 2);
    updateFloatingTexts(floatingTextState, dt);
    updateFootprints();
    updateHail(dt);
    if (!wolfScene.isNear() && !hailStrikes.isActive()) updateForestHazards(dt, severity);
    updateWolf(dt);
    const isFullyInterior = locationState.mode === 'interior' && entryState.interiorBlend >= 1;
    if (!isFullyInterior) {
      const lx = locationState.mode === 'interior' && locationState.returnPos ? locationState.returnPos.x : family[0].x;
      const ly = locationState.mode === 'interior' && locationState.returnPos ? locationState.returnPos.y : family[0].y;
      updateWildlife(
        wildlifeState,
        dt,
        lx,
        ly,
        {
          phase: weatherState.phase,
          approachProgress: weatherState.approachProgress,
          windDir: weatherState.wind.dir,
          type: weatherState.type,
          intensity: weatherState.intensity,
          gameHours: weatherState.gameHours
        },
        isWildlifeBlocked
      );
      if (wildlifeState.isCalling && locationState.mode === 'exterior') audio.play('caw');
    }
    if (entryState.transition !== 'idle') {
      // W drzwiach latarka świeci tam, dokąd rodzina idzie: w głąb domu albo na dwór
      lastAimAngle = entryState.transition === 'entering' ? -Math.PI / 2 : Math.PI / 2;
      if (snap.cancelPressed) dismissDialogue(dialogueState);
      return updateFamily(family, 0, 0, dt, resolveActivePos);
    }
    if (snap.cancelPressed) {
      if (!dismissDialogue(dialogueState)) {
        clearNavPath();
        input.clearMoveTarget();
      }
    }
    if (isFilming()) {
      if (snap.contextPressed || snap.cancelPressed) getLesson().skip();
      return updateFamily(family, 0, 0, dt, resolveActivePos);
    }
    if (hunt.isBusy()) return updateFamily(family, 0, 0, dt, resolveActivePos);
    if (snap.contextPressed && hunt.hasTarget() && (huntLesson.isActive() || !entryState.activeTrigger)) hunt.shoot();
    else if (snap.contextPressed) {
      startEntryTransition(entryState.activeTrigger);
      if (entryState.transition !== 'idle' || exteriorSearchState.activeEvent) {
        return updateFamily(family, 0, 0, dt, resolveActivePos);
      }
    }
    if (locationState.activeInterior && locationState.activeInterior.shelterOnly) return updateFamily(family, 0, 0, dt, resolveActivePos);
    let { mx, my, usingTarget } = input.computeMoveVector(family[0].x, family[0].y, locationState.mode);
    if (!usingTarget) {
      // Bez celu: albo właśnie doszli (sterowanie gasi cel tuż przed metą), albo gracz przejął ruch
      if (navPath.pending && mx === 0 && my === 0) finishNav();
      else clearNavPath();
    } else if (navPath.waypoints.length > 0 && navPath.space === locationState.mode) {
      while (navPath.waypoints.length > 0) {
        const wp = navPath.waypoints[0];
        // Mały margines: skracanie zakrętów wpychało rodzinę na słupki i rogi
        if (Math.hypot(wp.x - family[0].x, wp.y - family[0].y) < Math.max(1.2, 60 * dt)) {
          navPath.waypoints.shift();
        } else {
          break;
        }
      }
      if (navPath.waypoints.length === 0) {
        finishNav();
        mx = 0;
        my = 0;
        usingTarget = false;
      } else {
        const wp = navPath.waypoints[0];
        const wdx = wp.x - family[0].x;
        const wdy = wp.y - family[0].y;
        const wDist = Math.hypot(wdx, wdy);
        mx = wDist > 1e-6 ? wdx / wDist : 0;
        my = wDist > 1e-6 ? wdy / wDist : 0;
      }
    }
    if (locationState.mode === 'interior' && locationState.activeInterior && !usingTarget && (mx !== 0 || my !== 0)) {
      const a = INTERIOR_TARGET_ANGLE;
      if (a !== 0) {
        const ca = Math.cos(a), sa = Math.sin(a);
        const lmx = mx * ca + my * sa;
        const lmy = -mx * sa + my * ca;
        mx = lmx;
        my = lmy;
      }
    }
    const isInterior = locationState.mode === 'interior';
    if (Math.hypot(mx, my) > 0.05) {
      lastAimAngle = Math.atan2(my, mx);
    }
    const march = getFamilyMoveSpeedMultiplier(survivalState, inventory, severity, isInterior);
    const isRun = !isInterior && hailStrikes.isActive();
    const moveSpeedMult = isRun ? Math.max(march, HAIL_STRIKE.slowest) * HAIL_STRIKE.run : march;
    const groundSpeed = isInterior ? 1 : getGroundSpeed(family[0].x, family[0].y);
    mx *= moveSpeedMult * groundSpeed;
    my *= moveSpeedMult * groundSpeed;
    const famRes = updateFamily(family, mx, my, dt, resolveActivePos, isRun ? HAIL_STRIKE.run : 1);
    if (usingTarget) {
      const moved = Math.hypot(family[0].x - navPath.lastX, family[0].y - navPath.lastY);
      if (moved < 0.35) {
        navPath.stuckTimer += dt;
        if (navPath.stuckTimer > 0.45) {
          // Coś stoi na drodze: poszukaj nowej, zamiast napierać
          const goal = navPath.goal;
          if (!goal || navPath.retries >= NAV_MAX_RETRIES || !startNavTo(goal.x, goal.y)) {
            finishNav();
          }
          navPath.retries++;
        }
      } else {
        navPath.stuckTimer = 0;
        navPath.lastX = family[0].x;
        navPath.lastY = family[0].y;
      }
    }
    return famRes;
  }
  function drawWorldProp(c, p) {
    if (exteriorSearchState.searchedIds.has(p.id)) drawSearchedProp(c, p);
    else if (p.kind === 'generator') {
      const running = getPowerHours(survivalState, p.id, weatherState.gameHours) > 0;
      drawGenerator(c, p, running ? 'running' : isGeneratorBroken(survivalState, p) ? 'broken' : null, gameElapsedSec);
    } else p.draw(c);
  }
  const TRUNK_REACH = 40;
  const CANOPY_HOLE = [[40, 30, 0.3], [29, 22, 0.5]]; // promienie i siła prześwitu, przy samej rodzinie zostaje ok. 35% krycia
  const canopyCanvas = document.createElement('canvas');
  canopyCanvas.width = W;
  canopyCanvas.height = H;
  const canopyCtx = canopyCanvas.getContext('2d');
  let canopyFade = 0;
  const worldScene = {
    buildings: RANCH_BUILDINGS,
    props: RANCH_PROPS,
    trees: TREES,
    family,
    variant: DEFAULT_FAMILY_VARIANT,
    isBuildingVisible,
    drawBuilding,
    drawProp: drawWorldProp,
    isTreeVisible,
    drawTreeTrunk,
    drawTreeCrown,
    isUnderTreeCrown,
    drawCharacter: restScene.drawPerson
  };
  /** Drzewa leśne przy rodzinie: ich pnie rysują się w kolejności głębi, reszta jest w obrazku terenu. */
  function getTreesNearFamily(list) {
    return list.filter((t) => family.some((ch) => Math.abs(t.x - ch.x) < TRUNK_REACH && Math.abs(t.y - ch.y) < TRUNK_REACH));
  }
  /** Korony nad światem. Gdy rodzina wejdzie pod liście, w elipsie wokół niej korony stają się półprzezroczyste. */
  function drawCanopy(c, camX, camY, nearTrees) {
    const isUnder = nearTrees.some((t) => family.some((ch) => isUnderTreeCrown(t, ch.x, ch.y)));
    canopyFade += ((isUnder ? 1 : 0) - canopyFade) * 0.12;
    if (canopyFade < 0.03) {
      chunkManager.drawCanopy(c, camX, camY);
      return;
    }
    const g = canopyCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.translate(-camX, -camY);
    chunkManager.drawCanopy(g, camX, camY);
    const x = family.reduce((sum, ch) => sum + ch.x, 0) / family.length;
    const y = family.reduce((sum, ch) => sum + ch.y, 0) / family.length - 4;
    g.globalCompositeOperation = 'destination-out';
    for (const [rx, ry, alpha] of CANOPY_HOLE) {
      g.globalAlpha = alpha * canopyFade;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    c.drawImage(canopyCanvas, camX, camY);
  }
  const sunShadows = createSunShadowLayer();
  const wetGround = createWetGround({ isWater: (x, y) => getWaterInfo(x, y).isWater });
  /** Ziemia pod śniegiem nie jest mokra. */
  const getWetness = () => (getActiveSnowLevel() > 0 ? 0 : weatherState.wetness);
  /** Światło odbite w kałużach i na mokrym asfalcie. */
  function renderWetShine(c, camX, camY, focusPos, lightInfo) {
    const { nightFactor, downpourFactor } = getWeatherSeverityInfo(weatherState);
    const light = { ...computeVisibilityLightParams(weatherState, lightInfo), time: weatherState.visualTime };
    wetGround.drawShine(c, camX, camY, W, H, light, focusPos, {
      wetness: getWetness(),
      darkness: Math.max(nightFactor, downpourFactor * 0.5),
      flash: weatherState.lightningFlash,
      lamps: lightInfo.lamps
    });
  }
  const RANCH_CASTERS = { trees: TREES, buildings: RANCH_BUILDINGS, props: RANCH_PROPS, fences: RANCH_FENCE.segments, poles: [] };
  function getShadowCasters(x, y, w, h) {
    const ground = chunkManager.getCasters(x, y, w, h);
    return { key: ground.key, casters: [RANCH_CASTERS, ...ground.casters] };
  }
  /** Ile słońca dochodzi do ziemi: pogoda, a przy ładnym niebie także pojedyncze chmury. */
  const getSunClarity = () => getSkyClarity(weatherState) * lerp(0.55, 1, getSunBreak(weatherState.visualTime));
  /** Barwa pory dnia na całym kadrze. */
  function renderDayTint(c) {
    const tint = getDayTint(weatherState.gameHours, getSunClarity());
    if (tint.every((v) => v > 250)) return;
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = `rgb(${tint.join(',')})`;
    c.fillRect(0, 0, W, H);
    c.restore();
  }
  /** Rosa i świetliki pytają co klatkę o te same miejsca, więc odpowiedzi są zapamiętane. */
  const grassMemory = new Map();
  function isGrassAt(x, y) {
    const key = `${Math.round(x)},${Math.round(y)}`;
    if (grassMemory.size > 4000) grassMemory.clear();
    if (!grassMemory.has(key)) grassMemory.set(key, !isOnRoad(x, y, chunkManager.getSideRoadDistance(x, y)) && !getWaterInfo(x, y).isWater);
    return grassMemory.get(key);
  }
  const getSigns = () => getNatureSigns({
    gameHours: weatherState.gameHours,
    clarity: getSkyClarity(weatherState),
    rain: weatherState.rain,
    snow: weatherState.snow,
    windSpeed: weatherState.wind.speed,
    isSnowy: getActiveSnowLevel() > 0
  });
  const windField = createWindField({ isGrassAt });
  const frontShadow = createFrontShadow();
  const hailGround = createHailGround({ isWater: (x, y) => getWaterInfo(x, y).isWater });
  const getDaylight = () => 1 - getWeatherSeverityInfo(weatherState).nightFactor;
  /** Grad skacze po ziemi i dachach. */
  function drawFallingHail(c, camX, camY) {
    drawHailFall(c, camX, camY, W, H, { fall: getHail(weatherState).fall, seconds: weatherState.visualTime, windX: getWeatherWindVector(weatherState).vx, day: getDaylight() });
  }
  /** Teren i cienie, które kładzie na nim słońce. */
  function drawGround(c, camX, camY) {
    if (!chunkManager) {
      c.fillStyle = '#111';
      c.fillRect(0, 0, W, H);
      return;
    }
    chunkManager.renderVisible(c, camX, camY);
    const clarity = getSunClarity();
    wetGround.drawGround(c, camX, camY, W, H, {
      wetness: getWetness(),
      day: 1 - getWeatherSeverityInfo(weatherState).nightFactor,
      rain: weatherState.rain,
      seed: WORLD_CONFIG.seed,
      seconds: weatherState.visualTime
    });
    windField.draw(c, camX, camY, W, H, { seed: WORLD_SEED_U32, speed: weatherState.wind.speed, dir: weatherState.wind.dir, isSnowy: getActiveSnowLevel() > 0, getBoost: frontShadow.getSquall() });
    hailScars.draw(c, camX, camY, W, H, { state: survivalState.hail, now: weatherState.gameHours, seed: WORLD_SEED_U32, isSnowy: getActiveSnowLevel() > 0 });
    hailGround.draw(c, camX, camY, W, H, getHail(weatherState).lie, WORLD_SEED_U32);
    sunShadows.draw(c, camX, camY, W, H, weatherState.gameHours, clarity, getShadowCasters);
    const sun = getSunShadow(weatherState.gameHours, clarity);
    setFigureSun(sun);
    survivalState.hunting.carcasses = getCarcasses(survivalState.hunting, weatherState.gameHours);
    wildlifeState.carcasses = survivalState.hunting.carcasses;
    wildlifeState.drops = getDrops(survivalState.drops, weatherState.gameHours, 'ext');
    wildlifeState.sun = sun && clarity > 0.4 ? sun : null;
  }
  function renderExteriorZoomedBackground(c, house, ease, visibleFamily = []) {
    const cx = lerp(entryState.baseCamCenterX, house.x, ease);
    const cy = lerp(entryState.baseCamCenterY, house.y, ease);
    const extZoom = lerp(1.0, EXT_ZOOM_TARGET, ease);
    const camX = cx - W / 2;
    const camY = cy - H / 2;
    const roofAlpha = house.shelterOnly ? 1 : ease <= 0.15 ? 1 : (ease >= 0.45 ? 0 : 1 - (ease - 0.15) / 0.30);
    worldScene.buildings = getActiveWorldBuildings(camX, camY);
    worldScene.props = getActiveWorldProps(camX, camY);
    worldScene.trees = TREES;
    worldScene.drawCanopy = chunkManager ? (g) => chunkManager.drawCanopy(g, camX, camY) : null;
    const bgScene = {
      ...worldScene,
      family: visibleFamily,
      drawBuilding: (g, b, ox, oy) => {
        if (b.id === house.id) {
          if (roofAlpha <= 0.02) return;
          g.save();
          g.globalAlpha *= roofAlpha;
          drawBuilding(g, b, ox, oy);
          g.restore();
          return;
        }
        drawBuilding(g, b, ox, oy);
      }
    };
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(extZoom, extZoom);
    c.translate(-W / 2, -H / 2);
    c.imageSmoothingEnabled = false;
    drawGround(c, camX, camY);
    renderWeatherGroundEffects(c, weatherState, camX, camY, W, H);
    c.save();
    c.translate(-camX, -camY);
    renderWildlifeGround(c, wildlifeState, camX, camY, W, H);
    renderWorldEntities(c, bgScene, camX, camY, W, H);
    renderWildlifeSky(c, wildlifeState, camX, camY, W, H);
    renderFloatingTexts(c, floatingTextState, 'exterior');
    c.restore();
    frontShadow.draw(c, camX, camY, W, H, getDaylight());
    drawFallingHail(c, camX, camY);
    c.restore();
    renderDayTint(c);
  }
  /** Schronienie bez wnętrza: zbliżenie na szopę w prawdziwej pogodzie, rodzina siedzi w środku. */
  function renderShelterView(shed, ease) {
    renderExteriorZoomedBackground(bctx, shed, ease);
    // Bez kręgu widoczności: spod dachu widać okolicę i to, co się na niej dzieje
    if (ease < 1) renderWeatherAtmosphere(bctx, weatherState, W, H, false, { x: W / 2, y: H / 2 }, null);
    else {
      renderWeatherOutside(bctx, weatherState, W, H);
      // Spod dachu szopy widać podwórze, ale noc i burza nie mogą przy tym nagle pojaśnieć
      const { nightFactor, downpourFactor } = getWeatherSeverityInfo(weatherState);
      bctx.fillStyle = `rgba(9,14,24,${Math.max(0.42 * nightFactor, 0.26 * downpourFactor).toFixed(3)})`;
      bctx.fillRect(0, 0, W, H);
    }
    drawVersion(bctx);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buffer, 0, 0, canvas.width, canvas.height);
  }
  /** Numer wersji w lewym dolnym rogu tego, co widać: na telefonie brzegi kadru są ucięte. */
  function drawVersion(c) {
    const view = getVisibleBufferRect();
    const x = Math.round(view.x + VERSION_MARGIN.x);
    const y = Math.round(view.y + view.h - VERSION_MARGIN.y);
    c.font = VERSION_FONT;
    c.textBaseline = 'alphabetic';
    c.fillStyle = 'rgba(11,11,9,0.8)';
    c.fillText(VERSION_LABEL, x + 1, y + 1);
    c.fillStyle = VERSION_COLOR;
    c.fillText(VERSION_LABEL, x, y);
  }
  /**
   * Dyskretne gwiazdki: za dnia migoczą na nieprzeszukanych rzeczach, w mroku i we mgle na skraju widoczności
   * wskazują kierunek także do budynków i saren. Podpis ma tylko rzeka: „szum”.
   */
  function collectCues(camX, camY, isLowVisibility) {
    const cues = [];
    const glint = (o, onObject) => cues.push({ screenX: o.x - camX, screenY: o.y - camY, kind: 'glint', onObject, seed: Math.round(o.x * 7 + o.y) });
    for (const p of getActiveWorldProps(camX, camY)) {
      const lootable = p.searchKind || p.searchableWood || ['wreck', 'tractor', 'machinery'].includes(p.kind);
      if (lootable && !exteriorSearchState.searchedIds.has(p.id)) glint(p, !isLowVisibility);
    }
    for (const c of getCarcasses(survivalState.hunting, weatherState.gameHours)) glint(c, !isLowVisibility);
    for (const d of getDrops(survivalState.drops, weatherState.gameHours, 'ext')) glint(d, !isLowVisibility);
    if (!isLowVisibility) return cues;
    for (const b of getActiveWorldBuildings(camX, camY)) glint(b, false);
    for (const d of wildlifeState.deers) {
      // Szelest słychać tylko wtedy, gdy zwierzę naprawdę się rusza
      if (d.state === 'flee' || d.walkTimer > 0) cues.push({ screenX: d.x - camX, screenY: d.y - camY, kind: 'sound', label: 'szelest' });
      else glint(d, false);
    }
    const water = getNearestWater(family[0].x, family[0].y);
    if (water) cues.push({ screenX: water.x - camX, screenY: water.y - camY, kind: 'sound', label: 'szum' });
    return cues;
  }
  /** Nieprzeszukane szopy, stodoły i kontenery, których metal błyska w mroku, mgle i ulewie. */
  function getLures() {
    return RANCH_BUILDINGS.concat(chunkManager.getPreparedObjects())
      .filter((o) => isLure(o) && !exteriorSearchState.searchedIds.has(o.id));
  }
  function renderLures(camX, camY, severity) {
    if (!severity.isLowVisibility || !chunkManager) return;
    const view = getVisibleBufferRect();
    for (const o of getLures()) {
      const p = getLurePoint(o);
      const glow = getLureGlow(o, Math.hypot(p.x - family[0].x, p.y - family[0].y), gameElapsedSec);
      renderLureLight(bctx, p.x - camX, p.y - camY, glow, severity.fogDensity, view);
      if (glow > 0.6 && !prologFlags.firstLight && !isLineFresh()) {
        prologFlags.firstLight = true;
        queueDialogue(dialogueState, { speakerRole: 'child', text: 'Widzieliście? Tam coś błysnęło…' });
      }
    }
  }
  /** Ekran startowy: świat z większej odległości, bez kręgu widoczności wokół rodziny. */
  function renderFarView() {
    const isIndoors = locationState.mode === 'interior';
    const { camX, camY } = updateCamera(isIndoors ? locationState.returnPos : family[0], WORLD_CONFIG);
    lastCamX = camX;
    lastCamY = camY;
    entryState.baseCamCenterX = camX + W / 2;
    entryState.baseCamCenterY = camY + H / 2;
    renderExteriorZoomedBackground(bctx, entryState.targetBuilding ?? family[0], 0, isIndoors ? [] : family);
    renderWeatherOutside(bctx, weatherState, W, H);
    ctx.drawImage(buffer, 0, 0);
  }
  /** Zapamiętuje widok z daleka i wraca do zwykłego kadru; od tej chwili kamera się zbliża. */
  function leaveFarView() {
    farView = document.createElement('canvas');
    Object.assign(farView, { width: W, height: H });
    farView.getContext('2d').drawImage(buffer, 0, 0);
  }
  /** Zbliżenie: kadr gry rośnie i wyłania się na środku zapamiętanego widoku. */
  function renderZoomIn() {
    const t = smoothstep(startScreen.getZoom());
    const scale = lerp(1 / START_VIEW_SCALE, 1, t);
    const centered = (image, alpha) => {
      const w = image.width * scale;
      const h = image.height * scale;
      ctx.globalAlpha = alpha;
      ctx.drawImage(image, (W - w) / 2, (H - h) / 2, w, h);
    };
    ctx.imageSmoothingEnabled = true;
    const fade = Math.min(1, t * 1.4);
    centered(farView, 1);
    if (getWeatherSeverityInfo(weatherState).isLowVisibility) {
      // W nocy, mgle i ulewie brzeg widoku gaśnie do koloru kadru, żeby nie było widać jego krawędzi
      farEdgeColor ??= `rgb(${bctx.getImageData(2, 2, 1, 1).data.slice(0, 3).join(',')})`;
      ctx.globalAlpha = fade;
      ctx.fillStyle = farEdgeColor;
      ctx.fillRect(0, 0, W, H);
    }
    centered(buffer, fade);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
  }
  function render(){
    if (entryState.interiorBlend > 0 && locationState.activeInterior && entryState.targetBuilding) {
      const interior = locationState.activeInterior;
      const house = entryState.targetBuilding;
      const ease = smoothstep(entryState.interiorBlend);
      if (interior.shelterOnly) {
        renderShelterView(house, ease);
        return;
      }
      const dimAlpha = getFloorDimAlpha(interior.currentFloor) * ease;

      renderExteriorZoomedBackground(bctx, house, ease);
      if (dimAlpha > 0.005) {
        bctx.fillStyle = `rgba(11,11,9,${dimAlpha.toFixed(3)})`;
        bctx.fillRect(0, 0, W, H);
      }

      // W piwnicy nic nie widać; wyżej pogoda i pora dnia zostają na otoczeniu domu
      if (entryState.interiorBlend >= 1 && interior.currentFloor >= 0) renderWeatherOutside(bctx, weatherState, W, H);

      const interiorAlpha = ease <= 0.12 ? 0 : Math.min(1, (ease - 0.12) / 0.48);
      // Na wąskim ekranie cały dom musi zmieścić się w kadrze
      const targetInteriorZoom = Math.min(getAdaptiveInteriorZoom(window.innerWidth), getVisibleBufferRect().w / (interior.w + 24));
      const interiorZoom = lerp(targetInteriorZoom * 0.56, targetInteriorZoom, ease);
      const interiorAngle = lerp(house.angle, INTERIOR_TARGET_ANGLE, ease);
      currentInteriorAngle = interiorAngle;
      currentInteriorZoom = interiorZoom;
      const highlightedFurnitureId =
        entryState.transition === 'idle' &&
        entryState.activeTrigger &&
        entryState.activeTrigger.action === 'search' &&
        entryState.activeTrigger.furniture
          ? entryState.activeTrigger.furniture.id
          : null;
      const windowLight = getWindowLight(weatherState.gameHours, getSkyClarity(weatherState) * getBeamStrength());
      setFigureSun(null);
      const carried = getCarriedLight(interior);
      const darkHere = getDarknessHere(getWeatherSeverityInfo(weatherState));
      const paperHere = getPaperHere();
      const guitarHere = guitarScene.getGuitar() ?? getGuitarHere();
      renderInterior(bctx, interior, restScene.getCast() ?? family, DEFAULT_FAMILY_VARIANT, restScene.drawPerson, {
        centerX: W / 2,
        centerY: H / 2,
        angle: interiorAngle,
        zoom: interiorZoom,
        alpha: interiorAlpha,
        powered: getHousePower() > 0,
        // Przy świetle w domu szyby pokazują, co jest na dworze; bez niego ściemnia je mrok pokoju
        outside: getHousePower() > 0 || getWallTorches().isLit ? { night: getWeatherSeverityInfo(weatherState).nightFactor, gloom: getRoomGloom(weatherState) } : null,
        wallTorches: { ...getWallTorches(), timeSec: gameElapsedSec },
        drops: getDrops(survivalState.drops, weatherState.gameHours, getDropSpace()),
        guitar: guitarHere && { ...guitarHere, isNear: entryState.activeTrigger?.action === 'guitar', timeSec: gameElapsedSec },
        paper: paperHere && { ...paperHere, isNear: entryState.activeTrigger?.action === 'paper', timeSec: gameElapsedSec },
        flooded: getFloodAtShelter(),
        sunlight: windowLight && !windowLight.isMoon ? windowLight : null,
        castLight: {
          carried,
          torches: getWallTorches().isLit ? getTorchSpots(interior.floors[interior.currentFloor]).map((spot) => ({ ...getFlame(spot), area: spot.area })) : [],
          // Przy pochodniach na ścianach dom nie jest ciemny, ale ich własne cienie zostają
          strength: getWallTorches().isLit ? getWeatherSeverityInfo(weatherState).nightFactor : darkHere
        },
        highlightedFurnitureId
      });
      if (interior.switchFade > 0) {
        // Krótkie ściemnienie przy zmianie kondygnacji
        bctx.fillStyle = `rgba(11,11,9,${interior.switchFade.toFixed(3)})`;
        bctx.fillRect(0, 0, W, H);
      }

      /** Układ współrzędnych pokoju; po rysowaniu potrzebne jest `restore`. */
      const useRoomSpace = () => {
        const activeFloor = interior.floors && interior.floors[interior.currentFloor];
        const originX = activeFloor ? activeFloor.w / 2 : interior.w / 2;
        const originY = activeFloor ? (activeFloor.h - activeFloor.backWallH + activeFloor.foundationH) / 2 : interior.h / 2;
        bctx.save();
        bctx.globalAlpha *= interiorAlpha;
        bctx.translate(W / 2, H / 2);
        if (interiorAngle !== 0) bctx.rotate(interiorAngle);
        if (interiorZoom !== 1) bctx.scale(interiorZoom, interiorZoom);
        bctx.translate(-originX, -originY);
      };
      if (interiorAlpha > 0.01) {
        useRoomSpace();
        drawMoveTargetMarker(bctx, input.state.moveTarget, gameElapsedSec, 'interior');
        bctx.restore();
      }

      const inside = entryState.interiorBlend >= 1;
      const lightInfo = { ...getCurrentLightInfo(), room: inside ? getRoomLight(interior, interiorZoom) : null };
      renderWeatherAtmosphere(bctx, weatherState, W, H, inside, toScreenPoint(restScene.getFire() ?? family[0]), lightInfo);
      // Napisy nad ciemnością: znalezisko trzeba przeczytać także w piwnicy
      if (interiorAlpha > 0.01) {
        useRoomSpace();
        // Księżyc kładzie się na podłodze nad ciemnością, ale pokoju nie rozjaśnia
        if (windowLight?.isMoon && getHousePower() <= 0 && !getWallTorches().isLit) drawWindowLight(bctx, interior.floors[interior.currentFloor], windowLight);
        const floor = interior.floors[interior.currentFloor];
        const mote = 1 / interiorZoom;
        if (windowLight && getHousePower() <= 0 && interior.currentFloor >= 0) drawBeamDust(bctx, floor, windowLight, gameElapsedSec, mote);
        if (carried) drawCarriedDust(bctx, carried, darkHere, gameElapsedSec, mote);
        if (!inside) drawReveal(bctx, floor, family[0], smoothstep(Math.max(0, entryState.interiorBlend - 0.35) / 0.65), lerp(0.62, 0.95, darkHere));
        renderFloatingTexts(bctx, floatingTextState, 'interior');
        bctx.restore();
      }
      drawVersion(bctx);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buffer, 0, 0, canvas.width, canvas.height);
      return;
    }
    const { camX, camY } = updateCamera(family[0], WORLD_CONFIG);
    lastCamX = camX;
    lastCamY = camY;
    if (!badDream.active) rememberVisibleChunks(camX, camY);
    const nearTrees = chunkManager ? getTreesNearFamily(chunkManager.getVisibleTrees(camX, camY)) : [];
    worldScene.buildings = getActiveWorldBuildings(camX, camY);
    worldScene.props = getActiveWorldProps(camX, camY).concat(wolfScene.getProp() ?? []);
    worldScene.trees = nearTrees.length ? TREES.concat(nearTrees) : TREES;
    worldScene.drawCanopy = chunkManager ? (g) => drawCanopy(g, camX, camY, nearTrees) : null;
    worldScene.family = restScene.getCast() ?? family;
    drawGround(bctx, camX, camY);
    renderWeatherGroundEffects(bctx, weatherState, camX, camY, W, H);
    bctx.save();
    bctx.translate(-camX, -camY);
    const signs = getSigns();
    const view = { x: camX, y: camY, w: W, h: H };
    renderDew(bctx, signs, view, gameElapsedSec, isGrassAt);
    wetGround.drawReflections(bctx, worldScene.family.map((ch) => ({ x: ch.x, y: ch.y, height: ch.role === 'child' ? 7 : 10 })), getWetness());
    drawFootprints(bctx);
    wolfScene.renderGround(bctx);
    renderWildlifeGround(bctx, wildlifeState, camX, camY, W, H);
    drawMoveTargetMarker(bctx, input.state.moveTarget, gameElapsedSec, 'exterior');
    renderWorldEntities(bctx, worldScene, camX, camY, W, H);
    if (!isFilming()) interactions.renderActiveTriggerHighlight(bctx, gameElapsedSec);
    huntLesson.renderLine(bctx, gameElapsedSec);
    hunt.renderArrow(bctx);
    childCrawl.renderDust(bctx);
    wolfScene.renderEffects(bctx);
    renderGroundMist(bctx, signs, view, gameElapsedSec);
    renderWildlifeSky(bctx, wildlifeState, camX, camY, W, H);
    bctx.restore();
    frontShadow.draw(bctx, camX, camY, W, H, getDaylight());
    for (const m of dustMotes) {
      bctx.fillStyle = `rgba(232,220,185,${m.alpha.toFixed(2)})`;
      bctx.fillRect(Math.floor(m.x), Math.floor(m.y), m.size, m.size);
    }
    renderDayTint(bctx);
    const focusPos = { x: family[0].x - camX, y: family[0].y - camY };
    const lightInfo = { ...getCurrentLightInfo(), isScene: restScene.isActive() || wolfScene.isHolding(), lamps: getLamps(camX, camY).concat(getFireLamp(camX, camY)) };
    renderWeatherAtmosphere(bctx, weatherState, W, H, false, focusPos, lightInfo);
    drawFallingHail(bctx, camX, camY);
    renderWetShine(bctx, camX, camY, focusPos, lightInfo);
    bctx.save();
    bctx.translate(-camX, -camY);
    hailStrikes.draw(bctx, () => {
      bctx.globalAlpha = 0.8;
      for (const m of [...family].sort((a, b) => a.y - b.y)) drawCharacter(bctx, m, DEFAULT_FAMILY_VARIANT);
      bctx.globalAlpha = 1;
    });
    wolfScene.renderEyes(bctx);
    renderFireflies(bctx, signs, view, gameElapsedSec, isGrassAt);
    renderFloatingTexts(bctx, floatingTextState, 'exterior');
    bctx.restore();
    const isInterior = locationState.mode === 'interior';
    const severity = getWeatherSeverityInfo(weatherState);
    if (!isInterior && !wolfScene.isHolding()) renderDarknessSensoryCues(bctx, focusPos, collectCues(camX, camY, severity.isLowVisibility), gameElapsedSec, W, H);
    if (!isInterior) renderLures(camX, camY, severity);
    drawVersion(bctx);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buffer, 0, 0, canvas.width, canvas.height);
  }
  let farView = null;
  let farEdgeColor = null;
  /** Scena upływu czasu: zwykły kadr o godzinie, którą pokazuje pasek, a potem zbliżenie na rodzinę. */
  function renderRestScene(dt) {
    restScene.advance(dt);
    if (!restScene.isActive()) {
      render();
      return;
    }
    const { gameHours } = weatherState;
    weatherState.gameHours = restScene.getHours();
    render();
    restScene.present(ctx, buffer, toScreenPoint, 1 - getWeatherSeverityInfo(weatherState).nightFactor);
    weatherState.gameHours = gameHours;
  }
  function renderFrame(dt) {
    if (restScene.isActive()) {
      renderRestScene(dt);
      return;
    }
    if (!startScreen.isOpen()) {
      render();
      return;
    }
    if (startScreen.isFarView()) {
      renderFarView();
      return;
    }
    if (currentLayout.viewW !== W) resizeCanvas();
    const isIndoors = locationState.mode === 'interior';
    startScreen.advance(dt, isIndoors);
    // Pod dachem kadr gry to najpierw dom z zewnątrz, a potem to samo wejście co w grze
    if (isIndoors) entryState.interiorBlend = startScreen.isOpen() ? Math.max(0.001, startScreen.getEntry()) : 1;
    render();
    if (startScreen.isOpen()) renderZoomIn();
    else farView = null;
  }
  function presentLesson(dt) {
    const isCovered = startScreen.isOpen() || restScene.isActive() || hud.isMenuOpen() || hud.isCampOpen();
    const isIndoorScene = guitarScene.isActive() && locationState.mode === 'interior';
    const isHidden = isCovered || (locationState.mode !== 'exterior' && !isIndoorScene);
    const lesson = wolfScene.isHolding() ? wolfScene : guitarScene.isActive() ? guitarScene : getLesson() === weatherOmen ? weatherOmen : childCrawl.isActive() || childCrawl.getView(false).text ? childCrawl : powerLesson.isCinematic() || powerLesson.getView(isHidden).text ? powerLesson : nightLesson.isCinematic() || (!huntLesson.isActive() && nightLesson.getView(false).text) ? nightLesson : huntLesson;
    lesson.moveCamera(dt);
    const view = lesson.getView(isHidden);
    if (film.isClosed(view.text)) view.text = '';
    tutorialView.sync(tutorial.getActive(), getControls(), startScreen.isOpen() || restScene.isActive() || hud.isMenuOpen() || view.isCinematic || Boolean(exteriorSearchState.activeEvent));
    filmView = film.present(view, isIndoorScene ? { camX: 0, camY: 0, w: W, h: H } : { camX: lastCamX, camY: lastCamY, w: W, h: H }, isCovered);
    if (filmView && !isHidden) ctx.drawImage(buffer, filmView.x, filmView.y, W / filmView.zoom, H / filmView.zoom, 0, 0, W, H);
  }
  let lastTs=0; function loop(ts){
    if (currentLayout.mode === LayoutMode.MOBILE_PORTRAIT) {
      // Gra czeka, aż telefon wróci do poziomu
      lastTs = ts;
      requestAnimationFrame(loop);
      return;
    }
    if(!lastTs)lastTs=ts; const dt=Math.min(0.05,(ts-lastTs)/1000); lastTs=ts; update(dt); renderFrame(dt);
    audio.update(dt, getSoundScene, family, getStepSurface);
    presentLesson(dt);
    syncDialogueView();
    const canShoot = hunt.sync((p) => toWindowPoint(p.x - lastCamX, p.y - lastCamY), locationState.mode !== 'exterior' || startScreen.isOpen() || restScene.isActive() || hud.isMenuOpen() || hud.isCampOpen() || Boolean(exteriorSearchState.activeEvent));
    hud.syncPadAction(canShoot);
    const huntDarkness = hunt.getDarkness();
    if (huntDarkness > 0) {
      ctx.fillStyle = `rgba(8,8,6,${huntDarkness.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    hud.placeActionNearFamily();
    if (badDream.active && !restScene.isActive()) renderBadDream(ctx, badDream, W, H);
    if (chunkManager && locationState.mode === 'exterior') chunkManager.prefetchAround(lastCamX, lastCamY);
    requestAnimationFrame(loop); }
  function setBufferSize(w, h) {
    for (const m of dustMotes) {
      m.x *= w / W;
      m.y *= h / H;
    }
    W = w;
    H = h;
    const config = setViewSize(W, H);
    if (chunkManager) chunkManager.config = config;
    if (input) Object.assign(input, { logicalW: W, logicalH: H });
    Object.assign(buffer, { width: W, height: H });
    Object.assign(canopyCanvas, { width: W, height: H });
    bctx.imageSmoothingEnabled = false;
  }
  function resizeCanvas(){
    const vw = (window.visualViewport && window.visualViewport.width) || window.innerWidth;
    const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    const layout = computeViewportLayout(vw, vh, undefined, undefined, isTouchDevice());
    currentLayout = layout;
    currentInteriorZoom = getAdaptiveInteriorZoom(vw);
    const viewScale = startScreen.isFarView() ? START_VIEW_SCALE : 1;
    const viewW = Math.round((layout.viewW * viewScale) / 2) * 2;
    const viewH = Math.round((layout.viewH * viewScale) / 2) * 2;
    if (viewW !== W || viewH !== H) setBufferSize(viewW, viewH);
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = layout.canvasW + 'px';
    canvas.style.height = layout.canvasH + 'px';
    ctx.imageSmoothingEnabled = false;
    if (canvasContainerEl) {
      canvasContainerEl.style.width = layout.stageW + 'px';
      canvasContainerEl.style.height = layout.stageH + 'px';
    }
    if (mobileControlsDeckEl) {
      if (layout.mode === LayoutMode.DESKTOP) {
        mobileControlsDeckEl.className = 'hidden';
        mobileControlsDeckEl.style.cssText = '';
      } else {
        mobileControlsDeckEl.className = 'fixed bottom-0 left-0 right-0 z-20 flex items-end justify-between w-full pointer-events-none';
        mobileControlsDeckEl.style.height = 'auto';
        mobileControlsDeckEl.style.paddingTop = '12px';
        mobileControlsDeckEl.style.paddingBottom = 'max(14px, env(safe-area-inset-bottom, 14px))';
        mobileControlsDeckEl.style.paddingLeft = 'max(16px, env(safe-area-inset-left, 16px))';
        mobileControlsDeckEl.style.paddingRight = 'max(16px, env(safe-area-inset-right, 16px))';
      }
    }
    document.body.classList.toggle('is-portrait', layout.mode === LayoutMode.MOBILE_PORTRAIT);
    if (searchToastEl) {
      if (layout.mode === LayoutMode.DESKTOP) {
        searchToastEl.style.bottom = '';
      } else {
        searchToastEl.style.bottom = 'max(78px, calc(env(safe-area-inset-bottom, 0px) + 78px))';
      }
    }
    syncMobileControlsUi();
    syncEntryPrompt();
    // Po obróceniu telefonu podpisy muszą trafić na nowe miejsce rodziny
    if (hud.isCampOpen()) requestAnimationFrame(hud.refreshCampPanel);
  }
  /** Zamienia punkt kadru na współrzędne świata albo piętra, na którym stoi rodzina. */
  function toScenePoint(bufX, bufY) {
    const interior = locationState.mode === 'interior' ? locationState.activeInterior : null;
    if (!interior) return { x: lastCamX + bufX, y: lastCamY + bufY };
    const floor = interior.floors && interior.floors[interior.currentFloor];
    const originX = floor ? floor.w / 2 : interior.w / 2;
    const originY = floor ? (floor.h - floor.backWallH + floor.foundationH) / 2 : interior.h / 2;
    const zoom = currentInteriorZoom || 1;
    const sx = (bufX - W / 2) / zoom;
    const sy = (bufY - H / 2) / zoom;
    const cosNeg = Math.cos(-currentInteriorAngle);
    const sinNeg = Math.sin(-currentInteriorAngle);
    return { x: sx * cosNeg - sy * sinNeg + originX, y: sx * sinNeg + sy * cosNeg + originY };
  }
  function getTappedObject(x, y) {
    if (locationState.mode !== 'interior') return null;
    const paper = getPaperHere();
    if (paper && Math.hypot(paper.x - x, paper.y - y) <= 13) {
      return { trigger: { action: 'paper', paper }, x: paper.x, y: paper.y, inReach: (px, py) => Math.hypot(paper.x - px, paper.y - py) <= PAPER_RANGE };
    }
    const guitar = getGuitarHere();
    if (guitar && Math.abs(guitar.x - x) <= 9 && y > guitar.y - 25 && y < guitar.y + 7) {
      return { trigger: { action: 'guitar', guitar }, x: guitar.x, y: guitar.y, inReach: (px, py) => Math.hypot(guitar.x - px, guitar.y - py) <= GUITAR_RANGE };
    }
    return getInteriorTapTarget(locationState.activeInterior, x, y);
  }
  // Czynności dopiero przy `click`: karta albo panel otwarte przy uniesieniu palca dostałyby jeszcze to samo dotknięcie
  let clickAction = null;
  let lastClick = null;
  function runDoubleTap(bufX, bufY) {
    if (isFilming()) return;
    const { x, y } = toScenePoint(bufX, bufY);
    // Kwadrat obiektu przed rodziną: stojąc obok, można go przeszukać mimo ciasnoty
    if (interactions.hitTestActiveTrigger(x, y, true)) startEntryTransition(entryState.activeTrigger);
    else if (isFamilyTapped(bufX, bufY)) hud.toggleCampPanel();
    else {
      const tapped = getTappedObject(x, y);
      if (tapped && tapped.inReach(family[0].x, family[0].y)) startEntryTransition(tapped.trigger);
      else if (interactions.hitTestActiveTrigger(x, y)) startEntryTransition(entryState.activeTrigger);
    }
  }
  input = createInputController(canvas, {
    joystickZone: hud.els.joystickWrapEl,
    joystickBase: joystickBaseEl,
    joystickKnob: joystickKnobEl,
    /** Jedno stuknięcie prowadzi rodzinę. Przeszukuje dopiero podwójne albo przycisk. */
    onCanvasTap(bufX, bufY, pointerType) {
      clickAction = null;
      if (hud.isMenuOpen() || hud.isCampOpen()) return;
      if (isFilming()) {
        getLesson().skip(true);
        return;
      }
      const tip = tutorial.getActive();
      if (tip?.id === 'walk') tutorial.finish('walk');
      else if (tip) return;
      if (isFamilyTapped(bufX, bufY)) return;
      if (exteriorSearchState.activeEvent || entryState.transition !== 'idle') return;
      const { x, y } = toScenePoint(bufX, bufY);
      const tapped = getTappedObject(x, y);
      // Przejście i gazetę wystarczy wskazać raz
      const isPassage = Boolean(tapped) && ['floor', 'paper', 'guitar'].includes(tapped.trigger.action);
      if (tapped && tapped.inReach(family[0].x, family[0].y)) {
        if (isPassage) clickAction = () => startEntryTransition(tapped.trigger);
        return;
      }
      if (!tapped && interactions.hitTestActiveTrigger(x, y)) {
        const trigger = entryState.activeTrigger;
        if (trigger.action === 'exit') clickAction = () => startEntryTransition(trigger);
        return;
      }
      const stand = huntLesson.getStandPoint(x, y);
      if (locationState.mode === 'exterior' && survivalState.hunting.hasBow && hunt.selectAt(x, y, W / canvas.clientWidth)) {
        clearNavPath();
        input.clearMoveTarget();
        return;
      }
      hunt.clear();
      navPath.retries = 0;
      const goal = tapped ?? stand ?? { x, y };
      const isOnWay = startNavTo(goal.x, goal.y);
      navPath.pending = isOnWay && isPassage ? tapped : null;
    },
    onMobileModeChange() {
      syncMobileControlsUi();
    }
  });
  canvas.addEventListener('click', (e) => {
    const act = clickAction;
    clickAction = null;
    const previous = lastClick;
    lastClick = null;
    if (hud.isMenuOpen() || hud.isCampOpen() || exteriorSearchState.activeEvent || entryState.transition !== 'idle') return;
    if (act) {
      act();
      return;
    }
    const { bufX, bufY, inside } = clientToBufferCoords(canvas, e.clientX, e.clientY, W, H);
    if (!inside) return;
    const isDouble = previous && e.timeStamp - previous.time < DOUBLE_TAP.ms
      && Math.hypot(e.clientX - previous.x, e.clientY - previous.y) < DOUBLE_TAP.px;
    if (isDouble) runDoubleTap(bufX, bufY);
    else lastClick = { time: e.timeStamp, x: e.clientX, y: e.clientY };
  });
  if (mobileModeBtn) {
    mobileModeBtn.addEventListener('click', () => {
      mobileModeBtn.blur();
      const nextMode = input.state.mobileMode === MobileControlMode.PAD
        ? MobileControlMode.TOUCH
        : MobileControlMode.PAD;
      input.setMobileMode(nextMode);
      saveMobileControlMode(nextMode);
      syncMobileControlsUi();
    });
  }
  document.getElementById('rotate-screen').addEventListener('click', hud.goLandscape);
  watchCanvasLoss(
    [canvas, buffer],
    () => chunkManager.cache.get(chunkManager.getChunkKey(Math.floor((lastCamX + W / 2) / WORLD_CONFIG.chunkW), Math.floor((lastCamY + H / 2) / WORLD_CONFIG.chunkH)))?.canvas ?? null,
    () => {
      chunkManager.reset();
      forgetCrownSprites();
      forgetCloudSprite();
      forgetShedRuins();
      sunShadows.forget();
      wetGround.forget();
      windField.forget();
      hailGround.forget();
      hailScars.forget();
      restScene.forgetSprites();
      bctx.imageSmoothingEnabled = false;
      resizeCanvas();
    }
  );
  window.addEventListener('pagehide', suspendMarch);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') suspendMarch();
  });
  window.addEventListener('resize', resizeCanvas);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resizeCanvas);
  }
  window.addEventListener('orientationchange', () => { setTimeout(resizeCanvas, 120); });
  function startGame() {
    demo.hideTools();
    resizeCanvas();
    initRanchFlora();
    chunkManager = new ChunkManager(WORLD_CONFIG, (cx, cy) => (cx === 0 && cy === 0 ? ranchOverlay : null));
    restoreSavedGame(initialSave);
    if (scenarioNumber) applyScenario(createScenario(scenarioNumber));
    if (suspended) hud.showSearchToast('Wracacie do przerwanego marszu.');
    // Początek gry na ranczu jest pierwszym bezpiecznym miejscem, do którego da się wrócić
    if (consumeLessonSkip() && !initialSave) {
      skipLessons(prologFlags, survivalState.hunting);
      survivalState.tutorial.isOff = true;
    }
    if (!initialSave) saveRest();
    else if (!loadCheckpoint(WORLD_CONFIG.seed)) saveCheckpoint(getSavePayload());
    renderFrame(0);
    requestAnimationFrame(loop);
    markGameReady();
  }
  // Układanie świata zajmuje główny wątek na sekundy, więc najpierw rusza czołówka (w osobnym wątku).
  // Moduł wykonuje się po wczytaniu dokumentu, na DOM nie trzeba czekać.
  introStarted.then(startGame);
})();
