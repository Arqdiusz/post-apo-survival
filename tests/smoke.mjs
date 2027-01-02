#!/usr/bin/env node
// tests/smoke.mjs — szybki, deterministyczny test dymny wszystkich kluczowych modułów gry.
// Uruchomienie: node tests/smoke.mjs (zero zewnętrznych zależności, kilka sekund).

import { getSearchScene } from '../js/searchScenes.js';
import { computeViewportLayout } from '../js/input.js';
import { WOOD_EVENTS, WOOD_TRIP, countWoodTrip, finishWoodTrip, getWoodObstacle, pickWoodEvent, sanitizeWoodTrips } from '../js/woodTrip.js';
import { FAMILY_SPEED } from '../js/family.js';
import { createCrawlState, createJammedGap, isShedJammed, sanitizeCrawls } from '../js/childCrawl.js';
import { ALL_TALKS, createChildTalkState, pickChildTalk, sanitizeChildTalk } from '../js/childTalk.js';
import { getWindowLight } from '../js/skyLight.js';
import { FOREST_LAYOUT, getForestDepth, getForestTrailDistance, RELIEF, getHillInCell, getReliefHeight, isOnSlope } from '../js/worldGeo.js';
import { createScenario, getActiveScenario, getScenarioSeed, parseScenarioNumber } from '../js/testScenario.js';
import { FOREST_HAZARDS, applyHazard, createWarning, getInjuryLine, hazardChance, rollForestHazard, stepWarning } from '../js/forestHazards.js';
import { describeMarch, getFamilyOverview, getFamilyMoveSpeedMultiplier, getMemberQualitativeStatus, useMedsOnFamily } from '../js/familyNeeds.js';
import { meltSnow, straightenCrowbar } from '../js/familyNeeds.js';
import { TERRAIN_SPEED, getTerrainSpeed, getScarpsInBounds } from '../js/world.js';
import { CONDITION, FLOOD, SNOW, WADING, getConditionLevel, tryStartCondition, sanitizeWorldCondition } from '../js/worldCondition.js';
import { sampleFloodDepth } from '../js/worldGeo.js';
import { TIPS, createTutorial, createTutorialState, getTipText, sanitizeTutorial } from '../js/tutorial.js';
import { getSentences } from '../js/restScene.js';
import { ROAD_EVENTS, rollRoadEvent } from '../js/roadEvents.js';
import { createDialogueState, queueDialogue, updateDialogue } from '../js/dialogue.js';
import { MISSION_LIST, MISSIONS, createMissionState, describeMission, getClothesMarks, getMissionWood, leaveHouse, mendMission, sanitizeMissions, searchForMaterial, startOnRest, tearClothes } from '../js/missions.js';
import { createHuntingState, getCarcassInReach, getCarcasses, getHitChance, getHuntObstacle, getHuntingSkill, isBowPlace, resolveHunt, sanitizeHunting } from '../js/hunting.js';
import { getDayTint, getSunShadow } from '../js/sunShadow.js';
import { getNatureSigns } from '../js/natureSigns.js';
import { LURE, getLureGlow, getLurePoint, isLure } from '../js/lure.js';
import { GENERATOR, fixGenerator, fuelGenerator, getPowerHours } from '../js/generator.js';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  makeCircle,
  makeObb,
  resolveCollision,
  snapTargetToWalkable,
  findPath
} from '../js/engine.js';

import {
  WORLD_CONFIG,
  DEFAULT_WORLD_SEED,
  setActiveWorldSeed,
  setWorldMemory,
  getWorldMemory,
  rememberVisibleChunks,
  dreamWorldAnew,
  activateNewWorld,
  ChunkManager,
  getGlobalMainRoadSlope,
  ROAD_CONFIG,
  seedToUint32,
  buildChunkData,
  fillTerrainPixels,
  getGlobalMainRoadX,
  getRanchDirtRoadY
} from '../js/world.js';

import { getWindMix } from '../js/audio.js';
import { isBirdWeather } from '../js/birdSound.js';
import { DIFFICULTIES, getDifficulty } from '../js/difficulty.js';
import { HEAT, isScorching, sanitizeHeat } from '../js/heat.js';
import { isInShade } from '../js/sunShadow.js';
import { getExtraWood, quickDrinkFamily, getGroupActiveStatuses } from '../js/familyNeeds.js';
import { areTorchesLit, getTorchCost, getTorchSpots, lightTorches, sanitizeWallTorches } from '../js/wallTorches.js';
import { LEGS, getGloom, getLegsLevel, getMoodFatigue, getMoodIllness, sanitizeSpirits } from '../js/spirits.js';
import { INJURIES, createInjury, describeInjury, getInjurySpeed, injuryNeedsMeds, sanitizeInjury, tickInjury, treatInjury } from '../js/injuries.js';
import { BAD_LEG, careForLeg, createLegState, fallOnStep, getLaidUp, isStepRotten, leaveWithBadLeg, sanitizeLegState } from '../js/badLeg.js';
import { WOLF, applyBite, canWolfAppear, createWolfFight, createWolfState, getNextKind, getPlans, playTurn, sanitizeWolfState, settleWolf } from '../js/wolf.js';
import { getEnding } from '../js/wolfScene.js';
import { TRIPS, TRIP_EVENTS, finishTrip, getTripObstacle, getTripRole } from '../js/expedition.js';
import { getStopEventChance } from '../js/roadStop.js';
import { getLitArea } from '../js/roomLight.js';
import { TOGETHER, createTogetherState, getGuitarTalk, sanitizeTogether } from '../js/together.js';
import { getGuitarSpot, takeGuitar } from '../js/guitar.js';
import { DEMO_SEEDS, isDemo, isDemoOver } from '../js/demo.js';
import { getTogetherObstacle, spendTimeTogether } from '../js/familyNeeds.js';
import { TRACKS, createMusicClock, pickTrack } from '../js/music.js';
import { getRainMix } from '../js/rainSound.js';
import { COOK_RECIPES, getUnitWord } from '../js/inventory.js';
import { MEALS, splitPremiums, describeMainPremium, getMealWait, listBonuses } from '../js/meals.js';
import { createNightLesson, getShelterLine } from '../js/nightLesson.js';
import { EVENING_START_HOUR, createPowerLesson } from '../js/powerLesson.js';
import { createGuitarScene } from '../js/guitarScene.js';
import { getStartHour } from '../js/save.js';
import { SURFACES, createStepWatch } from '../js/footsteps.js';
import { drawSpill } from '../js/homeFurniture.js';
import { createRanchBuildings, createHouseShape, getActiveEntryTrigger, getBuildingColliders } from '../js/buildings.js';
import { createRanchYard, getColliderDistance, getOutline, YARD_GAP } from '../js/ranchYard.js';
import { skipLessons } from '../js/lessonMemory.js';
import { drawSearchedProp, getPropCollider } from '../js/searchedLook.js';

import {
  GEO_CONFIG,
  getBiomeAt,
  getWaterAt,
  sampleForestStrength,
  sampleWaterSignedDepth
} from '../js/worldGeo.js';

import {
  INTERIOR_VARIANT_COUNT,
  GENERATED_VARIANT_ID,
  createLocationState,
  enterInterior,
  exitInterior,
  getActiveFloor,
  validateInteriorReachability,
  hashLocationSeed,
  searchInteriorFurniture,
  switchInteriorFloor,
  cleanVisitedRecord,
  mulberry32,
  nextBlockerRoll,
  openInteriorLink,
  getInteriorInteractionTrigger,
  getInteriorTapTarget
} from '../js/interiors.js';
import { addStrain, getNeedFactor, setBodyClock } from '../js/bodyLuck.js';

import {
  RESOURCE_TYPES,
  createInventory,
  addResource,
  rollExteriorSearch,
  SEARCH_EVENTS,
  getSearchPlace,
  spendResource
} from '../js/inventory.js';

import {
  createSurvivalState,
  getCarryStatus,
  toggleFlashlight,
  rechargeFlashlight,
  igniteTorch,
  putOutTorch,
  tickSurvivalNeeds,
  getCollapsedRole,
  cookMealByMother,
  describeRoadStop,
  restOnRoad,
  getNightHours,
  restInShelter,
  eatSharedMeal,
  getNightKind,
  takeShoreWater,
  getFamilyStatus,
  applyBadDreamWake
} from '../js/familyNeeds.js';

import { getRoomGloom,
  createWeatherState,
  advanceWeather,
  getWeatherSeverityInfo,
  getMotherWeatherLine,
  computeVisibilityLightParams,
  setWeatherPresetForDev,
  renderWeatherOutside,
  setTimeOfDayForDev,
  describeWeatherEffects, tickWetness } from '../js/weather.js';
import { getCastShadow, getStretch } from '../js/indoorLight.js';
import { CLIPPINGS, createClippingState, getClippingTalk, getPaper, readPaper, sanitizeClippings } from '../js/clippings.js';
import { getPuddles } from '../js/wetGround.js';
import { getGustAt, getWavePower } from '../js/windField.js';
import { createFrontShadow, getFrontShade } from '../js/frontShadow.js';
import { getHail, getHailWindows } from '../js/hail.js';
import { HAIL_STRIKE, applyHailHit, createHailState, createHailStrikes, getHailLine, sanitizeHailState, trackHail } from '../js/hailStrike.js';

import {
  serializeGameState,
  validateSaveData,
  createNewWorldSeed,
  saveCheckpoint,
  loadCheckpoint,
  clearSave
} from '../js/save.js';
import { createCrowbar, createGap, getBlockerOptions, getClearing, isCrowbarBent, isShedLocked, resolveBlocker, resolveGap, sanitizeCrowbar, wearCrowbar } from '../js/verticalAccess.js';
import { getNightCold, getNightFatigue, isChildSleepy } from '../js/nightMarch.js';
import { getEveningLine, getNightForecast, getNightSign, NIGHT_BREAKS, WAKE_WOOD } from '../js/nightWeather.js';
import { INTRO_SEC, INTRO_STILL_SEC, createIntroLogo } from '../js/introLogo.js';
import { createBadDreamState, startBadDream, updateBadDream } from '../js/badDream.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  [OK] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err && err.stack ? err.stack : err}`);
  }
}

console.log('Post-Apo Road Trip — Smoke Test Suite\n');

// 1. Składnia modułów ES6 + brak Math.random() w modułach symulacji
runTest('Składnia wszystkich plików js/*.js oraz modułu w index.html', () => {
  const jsDir = path.join(ROOT_DIR, 'js');
  const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();
  assert.ok(jsFiles.length >= 16, `Oczekiwano min. 16 plików w js/, znaleziono ${jsFiles.length}`);
  for (const file of jsFiles) {
    const fullPath = path.join(jsDir, file);
    execFileSync(process.execPath, ['--check', fullPath], { stdio: 'pipe' });
    const src = fs.readFileSync(fullPath, 'utf8');
    const importMatches = src.matchAll(/\bfrom\s+['"](\.[^'"]+)['"]/g);
    for (const m of importMatches) {
      const target = path.resolve(jsDir, m[1]);
      assert.ok(fs.existsSync(target), `Błędny import '${m[1]}' w js/${file} (brak pliku)`);
    }
  }

  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  const inlineModuleMatch = indexHtml.match(/<script\s+type="module">([\s\S]*?)<\/script>/);
  if (inlineModuleMatch && inlineModuleMatch[1].trim().length > 0) {
    const tmpFile = path.join(os.tmpdir(), `post_apo_index_check_${process.pid}.mjs`);
    try {
      fs.writeFileSync(tmpFile, inlineModuleMatch[1], 'utf8');
      execFileSync(process.execPath, ['--check', tmpFile], { stdio: 'pipe' });
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  }
});

runTest('Brak Math.random() w deterministycznych modułach symulacji', () => {
  const deterministicFiles = [
    'world.js',
    'weather.js',
    'interiors.js',
    'inventory.js',
    'familyNeeds.js',
    'bodyLuck.js',
    'injuries.js',
    'forestHazards.js',
    'wildlife.js',
    'trees.js',
    'buildings.js',
    'ranchProps.js',
    'worldGeo.js',
    'poiPrefabs.js',
    'badDream.js'
  ];
  for (const file of deterministicFiles) {
    const raw = fs.readFileSync(path.join(ROOT_DIR, 'js', file), 'utf8');
    const codeOnly = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.equal(
      /\bMath\.random\s*\(/.test(codeOnly),
      false,
      `Znaleziono niedozwolone Math.random() w js/${file}`
    );
  }
});

// 2. Silnik: kolizje, snapTargetToWalkable i pathfinding A*
runTest('Engine: kolizje OBB/koło, snapTargetToWalkable i A* omija przeszkodę', () => {
  const box = makeObb(100, 100, 0, -20, -20, 20, 20);
  const rock = makeCircle(160, 100, 10);
  const colliders = [box, rock];
  const resolvePos = (x, y, r) => resolveCollision(x, y, r, colliders);

  const pushed = resolvePos(100, 100, 2);
  assert.ok(
    Math.abs(pushed.x - 100) >= 21 || Math.abs(pushed.y - 100) >= 21,
    'resolveCollision powinno wypchnąć punkt poza wnętrze OBB'
  );

  const snapped = snapTargetToWalkable(100, 100, 60, 100, 2, resolvePos);
  assert.ok(snapped && Number.isFinite(snapped.x) && Number.isFinite(snapped.y));
  const checkSnap = resolvePos(snapped.x, snapped.y, 2);
  assert.ok(Math.hypot(checkSnap.x - snapped.x, checkSnap.y - snapped.y) < 0.5, 'Cel po snap powinien być wolny');

  const pathPts = findPath(60, 100, 140, 100, 2, resolvePos, { maxRange: 120 });
  assert.ok(Array.isArray(pathPts) && pathPts.length >= 2, 'A* powinno znaleźć ścieżkę wokół OBB');
  const lastPt = pathPts[pathPts.length - 1];
  assert.ok(Math.hypot(lastPt.x - 140, lastPt.y - 100) < 8, 'Ostatni punkt A* powinien być blisko celu');
});

// 2b. Cienki, ukośny płot z bramą: droga ma prowadzić przez bramę, nigdy przez sztachety
runTest('Engine: findPath nie przeskakuje cienkiego płotu i idzie przez bramę', () => {
  const PLAYER = 1.5;
  for (const angle of [0, 0.35, Math.PI / 4, 1.2, Math.PI / 2]) {
    const colliders = [
      makeObb(0, 0, angle, -110, -1.2, 40, 1.2),
      makeObb(0, 0, angle, 70, -1.2, 110, 1.2)
    ];
    const resolvePos = (x, y, r) => resolveCollision(x, y, r, colliders);
    const at = (u, v) => ({ x: u * Math.cos(angle) - v * Math.sin(angle), y: u * Math.sin(angle) + v * Math.cos(angle) });
    for (let u = -90; u <= 30; u += 7) {
      const from = at(u, 3.2);
      const to = at(u - 5, -20);
      const pts = findPath(from.x, from.y, to.x, to.y, PLAYER, resolvePos, { cellSize: 6, padding: 150, maxNodes: 14000 });
      assert.ok(pts.length >= 2, `Brak drogi przez bramę (kąt ${angle}, u ${u})`);
      let prev = from;
      for (const p of pts) {
        const steps = Math.ceil(Math.hypot(p.x - prev.x, p.y - prev.y) / 0.5);
        for (let i = 1; i <= steps; i++) {
          const x = prev.x + ((p.x - prev.x) * i) / steps;
          const y = prev.y + ((p.y - prev.y) * i) / steps;
          const res = resolvePos(x, y, PLAYER);
          assert.ok(Math.hypot(res.x - x, res.y - y) < 1.2, `Droga wchodzi w płot (kąt ${angle}, u ${u})`);
        }
        prev = p;
      }
    }
  }
});

// 3. Świat: determinizm, ciągłość dróg, brak szwów i proceduralne POI
runTest('World: determinizm chunków, ciągłość dróg i proceduralne POI poza (0,0)', () => {
  const a = buildChunkData(1, 0, WORLD_CONFIG);
  const b = buildChunkData(1, 0, WORLD_CONFIG);
  assert.equal(a.trees.length, b.trees.length);
  assert.equal(a.buildings.length, b.buildings.length);
  assert.equal(a.props.length, b.props.length);

  // Ciągłość szosy i drogi gruntowej na granicach chunku (0,0)
  assert.ok(Math.abs(getGlobalMainRoadX(540) - getGlobalMainRoadX(539.5)) < 2);
  assert.ok(Math.abs(getRanchDirtRoadY(960) - getRanchDirtRoadY(959.5)) < 2);

  // Proceduralne POI w okolicznych chunkach
  let totalPoiBuildings = 0;
  let totalPoiProps = 0;
  for (let cy = -2; cy <= 2; cy++) {
    for (let cx = -2; cx <= 2; cx++) {
      if (cx === 0 && cy === 0) continue;
      const ch = buildChunkData(cx, cy, WORLD_CONFIG);
      totalPoiBuildings += ch.buildings.length;
      totalPoiProps += ch.props.length;
    }
  }
  assert.ok(totalPoiBuildings >= 2, `Oczekiwano min. 2 przydrożnych domów POI, jest ${totalPoiBuildings}`);
  assert.ok(totalPoiProps >= 6, `Oczekiwano min. 6 rekwizytów POI (wraki/kontenery/opał), jest ${totalPoiProps}`);
});

runTest('World: płynne przejście pikseli terenu na granicy chunku (0,0) -> (1,0)', () => {
  const W = WORLD_CONFIG.viewW;
  const H = WORLD_CONFIG.viewH;
  const c0 = buildChunkData(0, 0, WORLD_CONFIG);
  const c1 = buildChunkData(1, 0, WORLD_CONFIG);
  const p0 = new Uint8ClampedArray(W * H * 4);
  const p1 = new Uint8ClampedArray(W * H * 4);
  fillTerrainPixels(p0, c0, WORLD_CONFIG);
  fillTerrainPixels(p1, c1, WORLD_CONFIG);

  let diffSum = 0;
  for (let y = 0; y < H; y++) {
    const i0 = (y * W + (W - 1)) * 4;
    const i1 = (y * W + 0) * 4;
    diffSum += Math.abs(p0[i0] - p1[i1]) + Math.abs(p0[i0 + 1] - p1[i1 + 1]) + Math.abs(p0[i0 + 2] - p1[i1 + 2]);
  }
  const avgDiff = diffSum / (H * 3);
  assert.ok(avgDiff < 12, `Zbyt duża różnica na granicy chunków (0,0)-(1,0): ${avgDiff.toFixed(2)}`);
});

// 4. Wnętrza: 6 wariantów przechodzi BFS + wejście/wyjście i przeszukiwanie
runTest('Interiors: 6 dawnych układów ze starych zapisów przechodzą walidator BFS + cykl enter/search/exit', () => {
  const loc = createLocationState('smoke-test-seed');
  const inv = createInventory();
  const seenVariants = new Set();

  for (let i = 0; i < 36; i++) {
    const buildingId = `poi_house_smoke_${i}`;
    // Wpis odwiedzonego domu w postaci, w jakiej leży w zapisach sprzed generatora
    const locationId = `interior:${buildingId}`;
    loc.visited[locationId] = { locationId, seed: i, variantId: i % INTERIOR_VARIANT_COUNT, searched: [] };
    const interior = enterInterior(loc, buildingId, 100 + i * 10, 200);
    assert.ok(interior && interior.floors && typeof interior.floors === 'object');
    const floor = getActiveFloor(interior);
    assert.ok(floor && Array.isArray(floor.rooms) && floor.rooms.length >= 4);
    const bfs = validateInteriorReachability(floor);
    assert.equal(bfs.ok, true, `Wariant ${interior.variantId} (${buildingId}) nie przeszedł BFS`);
    seenVariants.add(interior.variantId);

    if (i === 0) {
      const f = floor.furniture.find((item) => item.searchable && !item.searched);
      assert.ok(f, 'Wnętrze powinno mieć co najmniej jeden przeszukiwalny mebel');
      const res1 = searchInteriorFurniture(loc, f.id, inv);
      assert.ok(res1 && res1.item && res1.loot, 'Pierwsze przeszukanie mebla powinno zwrócić wynik');
      const res2 = searchInteriorFurniture(loc, f.id, inv);
      assert.equal(res2, null, 'Powtórne przeszukanie tego samego mebla musi zwrócić null');
    }

    const ret = exitInterior(loc);
    assert.equal(loc.mode, 'exterior');
    assert.equal(ret.x, 100 + i * 10);
    assert.equal(ret.y, 200);
  }
  assert.equal(seenVariants.size, INTERIOR_VARIANT_COUNT, `Nie trafiono wszystkich ${INTERIOR_VARIANT_COUNT} wariantów`);
});

// 5. Ekonomia, 3 progi udźwigu (57 kg), latarka Ojca i pochodnia
runTest('FamilyNeeds: 6 pul zasobów, 3 progi udźwigu (57 kg), latarka [F] i pochodnia w ulewie', () => {
  assert.deepEqual([...RESOURCE_TYPES], ['food', 'water', 'wood', 'meds', 'fuel', 'parts']);
  const inv = createInventory({ food: 4, water: 4, wood: 2, meds: 1, fuel: 2, parts: 2 });
  assert.equal(addResource(inv, 'wood', 1), 3);
  assert.equal(spendResource(inv, 'wood', 1), true);

  const s = createSurvivalState();
  const cComfort = getCarryStatus(s, inv);
  assert.equal(cComfort.tier, 'comfort');
  assert.equal(cComfort.speedMultiplier, 1.0);
  assert.ok(cComfort.capacity > 50 && cComfort.capacity <= 57.1, `Nieoczekiwana nośność startowa: ${cComfort.capacity}`);

  const invHeavy = createInventory({ food: 10, water: 20, wood: 4, meds: 1, fuel: 5, parts: 2 });
  const cHeavy = getCarryStatus(s, invHeavy);
  assert.equal(cHeavy.tier, 'heavy');
  assert.equal(cHeavy.speedMultiplier, 0.82);

  const invOver = createInventory({ food: 10, water: 20, wood: 25, meds: 1, fuel: 15, parts: 4 });
  const cOver = getCarryStatus(s, invOver);
  assert.equal(cOver.tier, 'overloaded');
  assert.equal(cOver.speedMultiplier, 0.58);

  // Latarka Ojca
  assert.equal(s.flashlight.active, false);
  assert.equal(s.flashlight.charge, 65);
  assert.equal(toggleFlashlight(s).ok, true);
  assert.equal(s.flashlight.active, true);
  tickSurvivalNeeds(s, 1.0, { isInterior: false, coldMultiplier: 1, isDownpour: false, dtSec: 1, inventory: inv });
  assert.ok(Math.abs(s.flashlight.charge - 52.5) < 0.05, 'Latarka powinna zużyć 12.5% na 1h gry');
  assert.equal(rechargeFlashlight(s, inv).ok, true);
  assert.ok(Math.abs(s.flashlight.charge - 82.5) < 0.05, 'Doładowanie powinno dodać +30%');
  assert.equal(inv.parts, 1);

  // Pochodnia awaryjna i gaśnięcie po 8 s w ulewie
  assert.equal(igniteTorch(s, inv, false, false).ok, true);
  assert.equal(s.torch.active, true);
  const sig = tickSurvivalNeeds(s, 0.05, { isInterior: false, coldMultiplier: 1, isDownpour: true, dtSec: 8.5, inventory: inv });
  assert.equal(s.torch.active, false, 'Pochodnia powinna zgasnąć po >8 s w MEGA ulewie');
  assert.ok(sig && typeof sig.text === 'string' && sig.text.length > 0);
});

// 6. Pogoda i fizyka światła we mgle
runTest('Weather: determinizm, rampa mgły oraz rozproszenie latarki (backscatter)', () => {
  const w1 = createWeatherState(1337);
  const w2 = createWeatherState(1337);
  advanceWeather(w1, 45, 0.75);
  advanceWeather(w2, 45, 0.75);
  assert.equal(w1.gameHours, w2.gameHours);
  assert.equal(w1.type, w2.type);

  const wClear = createWeatherState(1337);
  wClear.type = 'clear';
  wClear.fogDensity = 0;
  wClear.rain = 0;
  wClear.intensity = 0;
  const clearLight = computeVisibilityLightParams(wClear, {
    flashlightOn: true,
    flashlightCharge: 65,
    aimAngle: 0,
    torchOn: false,
    torchBurnRatio: 0
  });
  assert.ok(clearLight.flashlight.range >= 180, 'W czystą noc latarka powinna sięgać ~190 px');
  assert.equal(clearLight.flashlight.backscatterAlpha, 0);

  const wFog = createWeatherState(1337);
  wFog.type = 'fog';
  wFog.fogDensity = 0.95;
  wFog.intensity = 0.95;
  const sevFog = getWeatherSeverityInfo(wFog);
  assert.equal(sevFog.isHeavyFog, true);
  const fogLight = computeVisibilityLightParams(wFog, {
    flashlightOn: true,
    flashlightCharge: 65,
    aimAngle: 0,
    torchOn: true,
    torchBurnRatio: 1
  });
  assert.ok(fogLight.flashlight.range < 100, 'W mlecznej mgle zasięg latarki musi spaść do ~82 px');
  assert.ok(fogLight.flashlight.backscatterAlpha > 0.1, 'W mlecznej mgle musi działać rozproszenie backscatter');
  assert.ok(fogLight.torch.range < 70, 'W mgle zasięg pochodni powinien być wyraźnie mniejszy niż 100 px');
});

// 7. Zapis i kompatybilność wsteczna
runTest('Save: round-trip serializacji + kompatybilność ze starym zapisem (bez wood/light)', () => {
  const s = createSurvivalState();
  s.flashlight.active = true;
  s.flashlight.charge = 42;
  s.torch.active = true;
  s.torch.burnHoursLeft = 0.9;

  const inv = createInventory({ food: 3, water: 2, wood: 5, meds: 1, fuel: 1, parts: 3 });
  const w = createWeatherState(1337);
  const payload = serializeGameState({
    worldSeed: 'smoke-seed',
    family: [{ role: 'father', x: 120, y: 240, facing: 'right' }],
    locationState: createLocationState('smoke-seed'),
    inventory: inv,
    weatherState: w,
    survivalState: s,
    chronicle: [{ kind: 'dialogue', speakerRole: 'mother', text: 'Test kroniki', ts: 1 }]
  });
  assert.equal(validateSaveData(payload), true, 'Poprawny zapis musi przejść walidację');
  assert.equal(payload.inventory.wood, 5);
  assert.equal(payload.survivalState.flashlight.active, true);
  assert.equal(payload.survivalState.flashlight.charge, 42);
  assert.equal(payload.survivalState.torch.active, true);

  // Stary zapis bez wood, flashlight, torch, prologFlags
  const legacy = structuredClone(payload);
  delete legacy.inventory.wood;
  delete legacy.survivalState.flashlight;
  delete legacy.survivalState.torch;
  delete legacy.prologFlags;
  assert.equal(validateSaveData(legacy), true, 'Stary zapis musi przejść walidację wsteczną');
  const migrated = serializeGameState({
    worldSeed: legacy.worldSeed,
    family: legacy.family,
    locationState: createLocationState(legacy.worldSeed),
    inventory: legacy.inventory,
    weatherState: legacy.weather,
    survivalState: legacy.survivalState,
    chronicle: legacy.chronicle,
    flags: legacy.flags
  });
  assert.equal(migrated.inventory.wood, 2);
  assert.equal(migrated.survivalState.flashlight.charge, 65);
  assert.equal(migrated.survivalState.torch.active, false);
});

// 8. Makro-geografia W2.1 (Lasy, Woda, Mosty, ochrona rancza (0,0))
runTest('WorldGeo (W2.1): ochrona rancza (0,0), prawdziwe lasy, rzeki/stawy i most na szosie', () => {
  // Wewnątrz rancza (0,0) nie może być wody ani głębokiego lasu
  const ranchWater = getWaterAt(WORLD_CONFIG.seed, 480, 270);
  assert.equal(ranchWater.isWater, false, 'Ranczo (0,0) nie może być zalane wodą');
  const ranchBiome = getBiomeAt(WORLD_CONFIG.seed, 480, 270);
  assert.equal(ranchBiome.dominant, 'field');

  // Skan szerszego świata: muszą istnieć prawdziwe lasy, głęboka woda i co najmniej jeden most na szosie
  let forestHits = 0;
  let waterHits = 0;
  let bridgeHits = 0;
  for (let y = -2800; y <= 2800; y += 80) {
    const rx = getGlobalMainRoadX(y);
    const rw = getWaterAt(WORLD_CONFIG.seed, rx, y, {
      distMainRoad: 0,
      mainRoadHalfW: ROAD_CONFIG.halfWidth
    });
    if (rw.isBridge && !rw.isImpassable) bridgeHits++;

    for (let x = -2400; x <= 2400; x += 240) {
      const b = getBiomeAt(WORLD_CONFIG.seed, x, y);
      if (b.forest >= 0.5) forestHits++;
      const w = getWaterAt(WORLD_CONFIG.seed, x, y);
      if (w.isImpassable) waterHits++;
    }
  }
  assert.ok(forestHits >= 20, `Oczekiwano rozległych lasów w świecie, trafień: ${forestHits}`);
  assert.ok(waterHits >= 8, `Oczekiwano rzek/stawów w świecie, trafień: ${waterHits}`);
  assert.ok(bridgeHits >= 1, `Oczekiwano co najmniej 1 mostu na szosie nad rzeką, trafień: ${bridgeHits}`);
});

// 9. Panel Dev: pogoda utrzymuje się po advanceWeather()
runTest('Weather Dev: presety Mleczna mgła i MEGA Ulewa utrzymują się po advanceWeather()', () => {
  const w = createWeatherState(1337);
  setWeatherPresetForDev(w, 'fog_milk');
  advanceWeather(w, 2.0, 0.75);
  const sevFog = getWeatherSeverityInfo(w);
  assert.equal(sevFog.isHeavyFog, true, 'Mleczna mgła z Dev musi utrzymywać się po advanceWeather');

  setWeatherPresetForDev(w, 'downpour');
  advanceWeather(w, 2.0, 0.75);
  const sevRain = getWeatherSeverityInfo(w);
  assert.equal(sevRain.isDownpour, true, 'MEGA Ulewa z Dev musi utrzymywać się po advanceWeather');

  setTimeOfDayForDev(w, 23);
  advanceWeather(w, 1.0, 0.75);
  assert.equal(getWeatherSeverityInfo(w).isDownpour, true, 'Zmiana godziny w Dev nie może kasować aktywnej pogody');
});

// 10. W2.2: gęstsza sieć dróg bocznych z odnogami oraz zniszczone ogrodzenia pól z wyrwami
runTest('World (W2.2): drogi boczne z rozwidleniami i ogrodzenia pól z przechodnimi wyrwami', () => {
  const ranchChunk = buildChunkData(0, 0, WORLD_CONFIG);
  assert.equal(ranchChunk.fieldFences.length, 0, 'Chunk rancza (0,0) nie powinien dostawać proceduralnych płotów pól');

  let sideRoadIds = new Set();
  let branchCount = 0;
  let intactFences = 0;
  let brokenGaps = 0;

  for (let cy = -2; cy <= 2; cy++) {
    for (let cx = -2; cx <= 2; cx++) {
      if (cx === 0 && cy === 0) continue;
      const ch = buildChunkData(cx, cy, WORLD_CONFIG);
      for (const sr of ch.sideRoads) {
        if (!sideRoadIds.has(sr.id)) {
          sideRoadIds.add(sr.id);
          if (sr.id.endsWith(':branch')) branchCount++;
        }
      }
      for (const f of ch.fieldFences) {
        if (f.broken) brokenGaps++;
        else intactFences++;
      }
    }
  }

  assert.ok(sideRoadIds.size >= 4, `Oczekiwano min. 4 dróg bocznych/odnóg w okolicy, jest ${sideRoadIds.size}`);
  assert.ok(branchCount >= 1, `Oczekiwano min. 1 rozwidlenia drogi bocznej, jest ${branchCount}`);
  assert.ok(intactFences >= 10, `Oczekiwano stojących przęseł ogrodzeń pól, jest ${intactFences}`);
  assert.ok(brokenGaps >= 5, `Oczekiwano przechodnich wyrw w ogrodzeniach pól, jest ${brokenGaps}`);
});

// 11. W2.3a: Audyt ciągu przyczynowego POI (80 chunków) + Wielka Pustka
runTest('POI Prefabs (W2.3a): ciąg przyczynowy (0 kontenerów/aut w polu, 0 kłód poza lasem) + Wielka Pustka', () => {
  const seedU32 = seedToUint32(WORLD_CONFIG.seed);
  let chunksScanned = 0;
  let emptyManMadeChunks = 0;
  let roadsideCount = 0;
  let shedCount = 0;
  let logCount = 0;

  for (let cy = -4; cy <= 4; cy++) {
    for (let cx = -4; cx <= 4; cx++) {
      if (cx === 0 && cy === 0) continue;
      chunksScanned++;
      const ch = buildChunkData(cx, cy, WORLD_CONFIG);
      let hasManMade = false;

      for (const p of ch.props) {
        // 1. Żaden prop nie może stać w wodzie
        const distRoad = Math.abs(p.x - getGlobalMainRoadX(p.y));
        const wd = sampleWaterSignedDepth(seedU32, p.x, p.y, 0, distRoad);
        assert.ok(wd <= -0.25, `Prop ${p.id} (${p.poiType}) stoi w wodzie (depth=${wd.toFixed(2)})`);

        if (p.poiType === 'fallen_log') {
          logCount++;
          const fStr = sampleForestStrength(seedU32, p.x, p.y);
          assert.ok(fStr >= GEO_CONFIG.forestEdgeStart, `Powalone drzewo ${p.id} poza lasem (forest=${fStr.toFixed(2)})`);
        } else {
          hasManMade = true;
          if (p.poiType === 'roadside_truck' || p.poiType === 'car_trailer' || p.poiType === 'roadside_yard') {
            roadsideCount++;
            assert.ok(distRoad <= 96, `Przydrożny obiekt ${p.id} (${p.poiType}) za daleko od szosy (${distRoad.toFixed(0)} px)`);
          }
        }
      }
      shedCount += ch.buildings.filter((b) => b.poiType === 'lone_shed').length;
      if (!hasManMade && ch.buildings.length === 0) emptyManMadeChunks++;
    }
  }

  const emptyRatio = emptyManMadeChunks / chunksScanned;
  assert.ok(emptyRatio >= 0.70, `Za mało pustki w świecie: ${(emptyRatio * 100).toFixed(1)}% pustych chunków (wymagane >= 70%)`);
  assert.ok(roadsideCount >= 2, `Oczekiwano przydrożnych trucków/przyczep/zatoczek, jest ${roadsideCount}`);
  assert.ok(logCount >= 3, `Oczekiwano powalonych drzew w lasach, jest ${logCount}`);
  assert.ok(shedCount >= 1, `Oczekiwano co najmniej 1 samotnej szopy na skraju lasu, jest ${shedCount}`);
});

// 12. W2.3b: Kompozycyjne Duże Farmy, rzadkie Wioski Outbackowe, 0 budynków/słupów w wodzie, 0 stawów na szosie
runTest('POI Prefabs (W2.3b): kompozycyjne Farmy, rzadkie Wioski Outbackowe, suche budynki/słupy i 0 stawów na szosie', () => {
  const seedU32 = seedToUint32(WORLD_CONFIG.seed);
  let farmChunks = 0;
  let villageChunks = 0;
  let enterableHouses = 0;
  const farmSignatures = new Set();

  // Skan 30 chunków wzdłuż korytarza głównej szosy (cy = -15..15)
  for (let cy = -15; cy <= 15; cy++) {
    if (cy === 0) continue;
    const midY = (cy + 0.5) * WORLD_CONFIG.chunkH;
    const cx = Math.floor(getGlobalMainRoadX(midY) / WORLD_CONFIG.chunkW);
    const ch = buildChunkData(cx, cy, WORLD_CONFIG);

    // Słupy energetyczne nie mogą stać w wodzie
    for (const pole of ch.poles) {
      const distMain = Math.abs(pole.x - getGlobalMainRoadX(pole.y));
      const wd = sampleWaterSignedDepth(seedU32, pole.x, pole.y, 0, distMain);
      assert.ok(wd <= -0.05, `Słup (${pole.x},${pole.y}) w chunku (${cx},${cy}) stoi w wodzie (depth=${wd.toFixed(2)})`);
    }

    let hasFarm = false;
    let hasVillage = false;
    for (const b of ch.buildings) {
      const distMain = Math.abs(b.x - getGlobalMainRoadX(b.y));
      const wd = sampleWaterSignedDepth(seedU32, b.x, b.y, 0, distMain);
      assert.ok(wd <= -0.35, `Budynek ${b.id} stoi w wodzie (depth=${wd.toFixed(2)})`);
      if (b.entryZone) enterableHouses++;
      if (b.poiType === 'full_farm') hasFarm = true;
      if (b.poiType === 'outback_village') hasVillage = true;
    }

    if (hasFarm) {
      farmChunks++;
      const sig = ch.buildings.map((b) => `${b.kind}:${b.w || b.r}:${b.roofTop || ''}`).join('|') + '#' + ch.props.length;
      farmSignatures.add(sig);
    }
    if (hasVillage) {
      villageChunks++;
      assert.ok(ch.buildings.length >= 3, `Wioska w (${cx},${cy}) powinna mieć >= 3 budynki, ma ${ch.buildings.length}`);
    }
  }

  assert.ok(farmChunks >= 2, `Oczekiwano min. 2 kompozycyjnych farm wzdłuż szosy, jest ${farmChunks}`);
  assert.ok(farmSignatures.size >= 2, `Farmy powinny się różnić kompozycją, unikalnych wariantów: ${farmSignatures.size}`);
  assert.ok(villageChunks >= 1, `Oczekiwano min. 1 rzadkiej Wioski Outbackowej na trasie, jest ${villageChunks}`);
  assert.ok(enterableHouses >= 4, `Oczekiwano domów z wejściem [E], jest ${enterableHouses}`);

  // Sprawdzenie, że stawy nie przecinają głównej szosy (szosa może mieć wodę tylko na krótkich mostach rzecznych, nie 400px stawach)
  let maxConsecutiveWetRoad = 0;
  let curWet = 0;
  for (let y = -6000; y <= 6000; y += 20) {
    const rx = getGlobalMainRoadX(y);
    const wd = sampleWaterSignedDepth(seedU32, rx, y, 0, 0);
    if (wd > 0) {
      curWet += 20;
      if (curWet > maxConsecutiveWetRoad) maxConsecutiveWetRoad = curWet;
    } else {
      curWet = 0;
    }
  }
  assert.ok(
    maxConsecutiveWetRoad <= 160,
    `Zbyt długi odcinek wody pod główną szosą (${maxConsecutiveWetRoad} px) — prawdopodobnie staw zamiast rzeki!`
  );
});

// 13. Domknięta pętla przetrwania (v0.5.7)
runTest('Zły sen: zaniedbana rodzina załamuje się, budzi w ostatnim odpoczynku i nie traci zapasów', () => {
  const inv = createInventory();
  const rested = createSurvivalState();
  const weather = createWeatherState(1337);
  const payload = (survivalState, inventory, worldSeed = 'sen') => ({
    worldSeed,
    family: [{ role: 'father', x: 10, y: 20, facing: 'down' }],
    locationState: createLocationState(worldSeed),
    inventory,
    weatherState: weather,
    survivalState
  });
  clearSave();
  assert.equal(loadCheckpoint('sen'), null);
  saveCheckpoint(payload(rested, inv));

  const s = createSurvivalState();
  let warned = false;
  let hours = 0;
  while (!getCollapsedRole(s) && hours < 24 * 6) {
    const sig = tickSurvivalNeeds(s, 0.25, { isInterior: false, inventory: inv }, () => 0.99);
    if (sig && /ledwo trzyma|słabnie z każdym|leci mi przez ręce/.test(sig.text)) warned = true;
    hours += 0.25;
  }
  assert.ok(hours > 24 && hours < 24 * 6, `Załamanie po ${hours} h`);
  assert.ok(warned, 'Przed załamaniem gracz musi dostać ostrzeżenie');

  assert.equal(loadCheckpoint('inny-swiat'), null, 'Odpoczynek z innej mapy nie może się wczytać');
  const back = loadCheckpoint('sen');
  assert.deepEqual(back.inventory, { ...inv });
  const moraleBefore = back.survivalState.members.mother.morale;
  applyBadDreamWake(back.survivalState, 'father');
  assert.equal(back.survivalState.members.father.morale, moraleBefore - 4);
  assert.equal(back.survivalState.members.mother.morale, moraleBefore - 2);
  assert.equal(getCollapsedRole(back.survivalState), null);
  applyBadDreamWake(s);
  assert.equal(getCollapsedRole(s), null, 'Po przebudzeniu nikt nie może być od razu załamany');

  const dream = createBadDreamState();
  startBadDream(dream, 'child');
  assert.equal(dream.dreamerRole, 'mother');
  let wakes = 0;
  for (let i = 0; i < 200; i++) if (updateBadDream(dream, 0.05)) wakes++;
  assert.equal(wakes, 1);
  assert.equal(dream.active, false);
  clearSave();
});

runTest('Zły sen: znane miejsca zostają, a odkryte we śnie powstają na nowo', () => {
  const chunks = [];
  for (let cy = -8; cy <= 8; cy++) for (let cx = -3; cx <= 3; cx++) if (cx || cy) chunks.push([cx, cy]);
  const content = () => new Map(chunks.map(([cx, cy]) => {
    const c = buildChunkData(cx, cy, WORLD_CONFIG);
    return [`${cx},${cy}`, JSON.stringify([c.buildings, c.props].map((list) => list.map((o) => [o.id, o.x, o.y])))];
  }));
  try {
    setActiveWorldSeed('sen-swiata');
    setWorldMemory(null);
    const before = content();
    rememberVisibleChunks(0, -4 * WORLD_CONFIG.chunkH); // poznane przed odpoczynkiem
    const rested = JSON.parse(JSON.stringify(getWorldMemory()));
    rememberVisibleChunks(0, 4 * WORLD_CONFIG.chunkH); // poznane dopiero we śnie
    dreamWorldAnew(rested);
    const after = content();
    const known = new Set(rested.known.map(([key]) => key));
    let changed = 0;
    for (const [key, value] of before) {
      if (known.has(key)) assert.equal(after.get(key), value, `Znane miejsce ${key} się zmieniło`);
      else if (after.get(key) !== value) changed++;
    }
    assert.ok(changed > 20, `Zmieniło się tylko ${changed} miejsc`);
    const saved = JSON.parse(JSON.stringify(getWorldMemory()));
    setWorldMemory(null);
    assert.deepEqual(content(), before);
    setWorldMemory(saved);
    assert.deepEqual(content(), after, 'Świat po śnie musi przetrwać zapis');
  } finally {
    setWorldMemory(null);
    setActiveWorldSeed(DEFAULT_WORLD_SEED);
  }
});

runTest('Trudne wejścia: łom otwiera na stałe, a Dziecko ginie tylko po przestrodze Matki', () => {
  const loc = createLocationState('wejscia');
  const house = { id: 'h', name: 'Dom', w: 58, d: 28, door: { offsetX: 0 }, windows: [], annex: null, levels: { upper: null, attic: null, cellar: 'blocked' } };
  const enter = () => enterInterior(loc, 'h', 0, 0, 0, house);
  let link = enter().floors[0].links[0];
  assert.equal(link.blocked, true);
  const [option] = getBlockerOptions(-1, { parts: 1 });
  assert.equal(option.parts, 1);
  let tries = 0;
  while (!resolveBlocker(-1, option, nextBlockerRoll(loc, link)).ok) assert.ok(++tries < 10);
  openInteriorLink(loc, link);
  // Zapis domu przechodzi przez JSON i czyszczenie
  loc.visited[loc.locationId] = cleanVisitedRecord(JSON.parse(JSON.stringify(loc.visited[loc.locationId])), loc.locationId);
  const again = enter();
  assert.equal(again.floors[0].links[0].blocked, false, 'Otwarte przejście zostaje otwarte');
  assert.ok(!again.floors[-1].furniture.some((f) => f.ransacked), 'Za zamkniętym wejściem nikogo nie było');
  assert.ok(again.floors[0].furniture.some((f) => f.ransacked));

  const seen = { safe: 0, scratch: 0, death: 0 };
  for (let i = 0; i < 4000; i++) {
    const gap = createGap(mulberry32(i * 7919));
    const outcome = resolveGap(gap, { warmth: 80, fatigue: 10 });
    seen[outcome]++;
    if (outcome === 'death') assert.ok(gap.worry, 'Śmierć bez przestrogi');
    assert.ok(gap.amount >= 2 && gap.amount <= 3 && ['food', 'meds', 'parts'].includes(gap.resource));
  }
  const survival = createSurvivalState();
  survival.members.child.health = 0;
  tickSurvivalNeeds(survival, 0.1, { isInterior: true, inventory: createInventory() }, () => 0.5);
  assert.equal(getCollapsedRole(survival), 'child', 'Śmierci nie cofa zwykłe leczenie');
  assert.ok(seen.death > 200 && seen.death < 400 && seen.scratch > 1500 && seen.safe > 1500, JSON.stringify(seen));
});

runTest('Nowa gra: inny seed daje inną, grywalną mapę bez szwu przy ranczu', () => {
  try {
    const oldRoad = getGlobalMainRoadX(3000);
    let n = 0;
    activateNewWorld(() => `test-${n++}`);
    assert.notEqual(getGlobalMainRoadX(3000), oldRoad, 'Szosa powinna biec inaczej');
    assert.equal(getGlobalMainRoadX(270), 340 + 0.4 * 270, 'Szosa przy ranczu musi zostać na miejscu');
    for (const y of [-900, -300, 0, 540, 900, 2400]) {
      assert.ok(Math.abs(getGlobalMainRoadX(y + 0.01) - getGlobalMainRoadX(y - 0.01)) < 0.05);
      const numeric = (getGlobalMainRoadX(y + 0.01) - getGlobalMainRoadX(y - 0.01)) / 0.02;
      assert.ok(Math.abs(numeric - getGlobalMainRoadSlope(y)) < 0.01, `Pochodna szosy w y=${y}`);
    }
    for (let y = -4000; y <= 4000; y += 20) {
      const w = getWaterAt(WORLD_CONFIG.seed, getGlobalMainRoadX(y), y, { distMainRoad: 0, mainRoadHalfW: ROAD_CONFIG.halfWidth });
      assert.equal(w.isImpassable, false, `Szosa zablokowana wodą w y=${y}`);
    }
    assert.notEqual(createNewWorldSeed(), createNewWorldSeed());
  } finally {
    setActiveWorldSeed(DEFAULT_WORLD_SEED);
  }
});

runTest('Teren liczony porcjami jest identyczny, a chunk za kadrem powstaje przed wejściem', () => {
  const { chunkW, chunkH } = WORLD_CONFIG;
  const chunk = buildChunkData(0, -1, WORLD_CONFIG);
  const whole = new Uint8ClampedArray(chunkW * chunkH * 4);
  const parts = new Uint8ClampedArray(chunkW * chunkH * 4);
  fillTerrainPixels(whole, chunk, WORLD_CONFIG);
  for (let r = 0; r < chunkH; r += 50) fillTerrainPixels(parts, chunk, WORLD_CONFIG, r, Math.min(chunkH, r + 50));
  assert.equal(Buffer.compare(Buffer.from(whole.buffer), Buffer.from(parts.buffer)), 0);

  // Atrapa Canvas: sprawdzamy kolejkę, nie rysunek
  const noop = () => {};
  const ctx = new Proxy({}, {
    get: (_, key) => (key === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : noop),
    set: () => true
  });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  try {
    const cm = new ChunkManager(WORLD_CONFIG);
    cm.getChunkRecord(0, 0);
    let clock = 0;
    for (let i = 0; i < 400 && !cm.cache.has('0,1'); i++) cm.prefetchAround(0, 200, () => (clock += 3));
    assert.ok(cm.cache.has('0,1'), 'Najbliższy chunk na południe powinien być gotowy');
    cm.prefetchAround(9000, 9000);
    assert.ok([...cm.pending.keys()].every((k) => k !== '-1,0'), 'Porzucone zadania muszą znikać');
  } finally {
    delete globalThis.document;
  }
});

runTest('Interfejs: brak zewnętrznych skryptów, a lokalny CSS zna klasy z index.html', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.equal(/<(script|link)[^>]+https?:/.test(html), false);
  const css = fs.readFileSync(path.join(ROOT_DIR, 'css/tailwind.css'), 'utf8').replace(/\\2c /g, ',').replace(/\\/g, '');
  const own = new Set(['note-x', 'joystick-base', 'joystick-knob', 'camp-alert-dot']);
  const missing = new Set();
  for (const m of html.matchAll(/class="([^"]+)"/g)) {
    for (const c of m[1].split(/\s+/)) if (c && !own.has(c) && !css.includes(`.${c}`)) missing.add(c);
  }
  assert.deepEqual([...missing], [], 'Przebuduj css/tailwind.css (komenda w README.md)');
});

runTest('W2.4: każdy przeszukiwalny obiekt ma wygląd po przeszukaniu, a zebrane drewno nie blokuje', () => {
  // Atrapa Canvas: liczy wypełnienia, bez oceny rysunku
  const countFills = (draw) => {
    let fills = 0;
    draw(new Proxy({}, { get: (_, key) => (key === 'fillRect' ? () => fills++ : () => {}), set: () => true }));
    return fills;
  };
  const props = createRanchYard(160, 90, 'stare-podworze').props.filter((p) => ['wreck', 'tractor', 'machinery'].includes(p.kind) || p.searchableWood);
  const kinds = new Set();
  for (let cy = -12; cy < 12; cy++) {
    for (let cx = -3; cx < 4; cx++) {
      for (const p of buildChunkData(cx, cy, WORLD_CONFIG).props) if (p.searchKind || p.searchableWood) props.push(p);
    }
  }
  for (const p of props) {
    kinds.add(p.kind);
    assert.ok(Number.isFinite(p.angle), `Brak kąta: ${p.id}`);
    const before = countFills((c) => p.draw(c));
    const after = countFills((c) => drawSearchedProp(c, p));
    const collider = getPropCollider(p);
    if (p.searchableWood) {
      assert.ok(after > 0, `Brak śladu po drewnie: ${p.id}`);
      if (collider) assert.equal(collider.clearedBy, p.id);
    } else {
      // Traktor i maszyny celowo bez śladu (decyzja Arka)
      if (!['tractor', 'machinery'].includes(p.kind)) assert.ok(after > before, `Brak wyglądu po przeszukaniu: ${p.kind}/${p.poiType}`);
      if (collider) assert.equal(collider.clearedBy, undefined);
    }
  }
  for (const k of ['wreck', 'container', 'crate_pile', 'woodpile', 'fallen_log', 'tractor']) assert.ok(kinds.has(k), `Nie sprawdzono: ${k}`);
});

runTest('W2.4b: generator domów daje różne, przechodnie i powtarzalne układy zgodne z bryłą', () => {
  const layouts = new Set();
  const roomCounts = new Set();
  const forms = new Set();
  const layoutOf = (floor) => JSON.stringify(floor.rooms.map((r) => [r.id, r.x, r.y, r.w, r.h]));
  const HOUSES = 150;
  const levelCounts = { upper: 0, attic: 0, cellar: 0, blocked: 0 };
  const cabinets = { left: 0, gone: 0 };
  const oddities = { smallHeart: 0, bigBath: 0 };
  let withoutBed = 0;
  for (let i = 0; i < HOUSES; i++) {
    const shape = createHouseShape((k) => (seedToUint32(`dom-${i}-${k}`) % 9973) / 9973);
    const house = { id: `gen_${i}`, name: 'Dom', kind: 'rect', x: 0, y: 0, angle: 0, wallH: 5, ...shape };
    forms.add(shape.roofForm);
    const loc = createLocationState('gen-seed');
    const interior = enterInterior(loc, house.id, 0, 0, 0, house);
    const floor = getActiveFloor(interior);
    assert.equal(floor.variantId, GENERATED_VARIANT_ID);
    const check = validateInteriorReachability(floor);
    assert.ok(check.ok, `Dom ${i}: brak dojścia ${check.missingRooms} ${check.unreachedFurniture}`);
    const all = Object.values(interior.floors).flatMap((f) => f.furniture);
    if (!all.some((f) => f.kind === 'double_bed')) withoutBed++;
    assert.equal(new Set(all.map((f) => f.id)).size, all.length, `Dom ${i}: powtórzone id mebli`);

    // Kondygnacje: każdą da się odwiedzić i z niej wrócić, także po wyważeniu wejścia
    for (const [name, level] of [['upper', 1], ['attic', 2], ['cellar', -1]]) {
      const link = floor.links.find((l) => l.to === level);
      assert.equal(Boolean(link), Boolean(shape.levels[name]), `Dom ${i}: ${name}`);
      if (!link) continue;
      assert.equal(link.blocked, shape.levels[name] === 'blocked');
      // Za zablokowanym wejściem kondygnacja też istnieje: łom ma dokąd prowadzić
      levelCounts[link.blocked ? 'blocked' : name]++;
      for (const to of [level, 0]) {
        const spot = switchInteriorFloor(interior, to);
        const pos = resolveCollision(spot.x, spot.y, 1.5, interior.colliders);
        assert.ok(Math.hypot(pos.x - spot.x, pos.y - spot.y) < 0.1, `Dom ${i}: przejście na ${to} zastawione`);
        assert.ok(validateInteriorReachability(getActiveFloor(interior)).ok, `Dom ${i}: kondygnacja ${to}`);
      }
    }
    // Dom jak prawdziwy: mała łazienka z wejściem z korytarza, największy jest salon albo izba
    const sizeOf = (r) => r.w * r.h;
    const roleOf = (id) => id.replace(/_\d+$/, '');
    const wholeArea = floor.rooms.reduce((sum, r) => sum + sizeOf(r), 0);
    const heart = floor.rooms.find((r) => r.id === 'salon' || r.id === 'cabin');
    if (floor.rooms.some((r) => r !== heart && sizeOf(r) >= sizeOf(heart))) oddities.smallHeart++;
    for (const r of floor.rooms) if (roleOf(r.id) === 'bathroom' && sizeOf(r) > wholeArea * 0.12) oddities.bigBath++;
    for (const f of Object.values(interior.floors)) {
      for (const d of f.doors) {
        const pair = d.rooms.map(roleOf);
        const other = (role) => pair.find((r) => r !== role);
        if (pair.includes('bathroom')) assert.equal(other('bathroom'), 'hall', `Dom ${i}: łazienka z ${other('bathroom')}`);
        if (pair.includes('master_bedroom')) assert.ok(['hall', 'cabin'].includes(other('master_bedroom')), `Dom ${i}: sypialnia przechodnia`);
      }
    }
    layouts.add(layoutOf(floor));
    roomCounts.add(floor.rooms.length);

    // Dom splądrowany: większość schowków otwarta i pusta, kilka pominiętych
    const left = floor.furniture.filter((f) => f.searchable).length;
    const gone = floor.furniture.filter((f) => f.ransacked).length;
    assert.ok(left >= 1 && (left <= 2 || left < gone), `Dom ${i}: nieruszone ${left}, puste ${gone}`);

    for (const c of floor.wallCabinets) {
      cabinets[c.searchable ? 'left' : 'gone']++;
      if (!c.searchable) continue;
      const { decor } = c;
      assert.equal(getInteriorTapTarget(interior, decor.x + decor.w / 2, decor.y + 5)?.trigger.furniture, c, `Dom ${i}: szafka ścienna pod palcem`);
    }

    // Drzwi na mapie: da się stanąć w strefie wejścia
    const stand = { x: shape.door.offsetX, y: shape.d / 2 + 6 };
    assert.ok(getActiveEntryTrigger([house], stand.x, stand.y), `Dom ${i}: brak wejścia`);
    const free = resolveCollision(stand.x, stand.y, 1.5, getBuildingColliders([house]));
    assert.ok(Math.hypot(free.x - stand.x, free.y - stand.y) < 0.1, `Dom ${i}: wejście zablokowane`);

    // Powrót po zapisie: ten sam układ i pamięć przeszukanych mebli
    const item = floor.furniture.find((f) => f.searchable);
    searchInteriorFurniture(loc, item.id, createInventory());
    const again = getActiveFloor(enterInterior(loc, house.id, 0, 0, 0, house));
    assert.equal(layoutOf(again), layoutOf(floor));
    assert.equal(again.furniture.find((f) => f.id === item.id).searched, true);
  }
  const cabinetShare = cabinets.left / (cabinets.left + cabinets.gone);
  assert.ok(cabinetShare > 0.2 && cabinetShare < 0.45, `Szafki ścienne: ${JSON.stringify(cabinets)}`);
  assert.ok(layouts.size > HOUSES * 0.95, `Tylko ${layouts.size} różnych układów`);
  assert.ok(roomCounts.size >= 5, `Liczby pokoi: ${[...roomCounts]}`);
  assert.ok(oddities.smallHeart + oddities.bigBath <= HOUSES * 0.02, `Dziwne proporcje: ${JSON.stringify(oddities)}`);
  assert.equal(forms.size, 4);
  assert.ok(withoutBed <= HOUSES * 0.02, `Domy bez łóżka: ${withoutBed}`);
  for (const [name, count] of Object.entries(levelCounts)) assert.ok(count >= 5, `Za mało: ${name} ${count}`);
});

runTest('Szopy i stodoły: schronienie bez wnętrza, wolne wejście', () => {
  const sheds = createRanchBuildings(0, 0, 0).filter((b) => b.shelterOnly);
  assert.equal(sheds.length, 2);
  for (let cy = -20; cy < 20; cy++) {
    for (let cx = -4; cx < 5; cx++) {
      const { buildings, props } = buildChunkData(cx, cy, WORLD_CONFIG);
      const solid = getBuildingColliders(buildings).concat(props.map((p) => p.collider).filter(Boolean));
      for (const b of buildings.filter((o) => o.shelterOnly)) {
        sheds.push(b);
        const [ex, ey] = [b.door.offsetX, b.d / 2 + 7];
        const x = b.x + ex * Math.cos(b.angle) - ey * Math.sin(b.angle);
        const y = b.y + ex * Math.sin(b.angle) + ey * Math.cos(b.angle);
        const free = resolveCollision(x, y, 1.5, solid);
        assert.ok(Math.hypot(free.x - x, free.y - y) < 3, `Zastawione wejście: ${b.id}`);
        assert.ok(getActiveEntryTrigger([b], x, y), b.id);
      }
    }
  }
  for (const type of ['lone_shed', 'full_farm']) assert.ok(sheds.some((b) => b.poiType === type), type);
  const loc = createLocationState('szopy');
  for (const b of sheds) {
    const inside = enterInterior(loc, b.id, 5, 6, 0, b);
    assert.ok(inside.shelterOnly && loc.mode === 'interior', b.id);
    assert.equal(getInteriorInteractionTrigger(inside, 0, 0), null);
    assert.deepEqual(exitInterior(loc), { x: 5, y: 6 });
  }
});

runTest('Pogoda wokół domu: deszcz, noc i mgła zmieniają otoczenie, pogodny dzień nie', () => {
  const paint = (preset, hour) => {
    const state = createWeatherState(1);
    if (hour) setTimeOfDayForDev(state, hour);
    setWeatherPresetForDev(state, preset);
    let fills = 0;
    renderWeatherOutside(new Proxy({}, { get: (_, key) => (key === 'fillRect' ? () => fills++ : () => {}), set: () => true }), state, 960, 540);
    return fills;
  };
  assert.equal(paint('clear'), 0);
  assert.ok(paint('clear', 23) > 0, 'noc');
  assert.ok(paint('fog_milk') > 0, 'mgła');
  assert.ok(paint('downpour') > 200, 'ulewa');
});

runTest('Postój w drodze: zmęczenie schodzi dopiero po odpowiednim czasie, bez zapisu i nie w ulewie', () => {
  const rest = (hours, { fatigue = 50, env = {}, opts } = {}) => {
    const survival = createSurvivalState();
    const inventory = createInventory();
    for (const m of Object.values(survival.members)) Object.assign(m, { fatigue, water: 50, warmth: 60 });
    const forecast = describeRoadStop(survival, hours, env);
    const water = inventory.water;
    const res = restOnRoad(survival, inventory, env, hours, opts);
    assert.equal(inventory.water, water, 'Postój nie kosztuje wody');
    return { ...res, forecast, father: survival.members.father };
  };
  assert.equal(rest(1, { env: { isDownpour: true } }).ok, false);
  const short = rest(0.5);
  assert.deepEqual([short.hours, short.father.fatigue, short.savedCheckpoint], [0.5, 50, false]);
  assert.match(short.forecast, /za krótko/);
  assert.match(short.message, /za krótko/);
  const long = rest(2);
  assert.ok(long.father.fatigue < 40 && long.father.water < 50 && long.father.warmth < 60);
  assert.deepEqual([long.forecast, /Zmęczenie puściło/.test(long.message)], ['powinno wystarczyć', true]);
  assert.ok(rest(2, { fatigue: 90 }).father.fatigue > 65, 'Wyczerpani potrzebują dużo więcej');
  assert.ok(rest(4, { fatigue: 30 }).father.fatigue >= 25, 'Resztę sił daje sen');
  const at = (heat) => rest(2, { env: { heat } }).father.fatigue;
  assert.ok(at('shade') < at('sun'), 'W cieniu lepiej niż w słońcu');
  const [lucky, unlucky] = [0, 0.99].map((r) => rest(1, { opts: { rng: () => r } }).father.fatigue);
  assert.ok(lucky < unlucky, 'Los zmienia, ile trzeba siedzieć');
  const cut = rest(3, { opts: { hoursToRain: 1 } });
  assert.ok(cut.hours === 1 && /deszcz/.test(cut.message));
  assert.ok(getStopEventChance(0.5) < 0.3 && Math.abs(getStopEventChance(1) - 0.45) < 1e-9 && getStopEventChance(4) === 0.75);
});

runTest('Dziecko: długi marsz je męczy i zwalnia rodzinę, a postój pomaga', () => {
  const survival = createSurvivalState();
  const inventory = createInventory();
  const march = (hours, env = {}) => {
    const lines = [];
    for (let t = 0; t < hours - 1e-9; t += 0.1) {
      const line = tickSurvivalNeeds(survival, 0.1, { isMarching: true, dtSec: 6, ...env });
      if (line) lines.push(line.text);
    }
    return lines;
  };
  const speed = () => getFamilyMoveSpeedMultiplier(survival, inventory);
  const fresh = speed();
  march(2);
  assert.equal(speed(), fresh);
  assert.ok(march(1).some((t) => /Bolą mnie nogi/.test(t)), 'Prosi o postój');
  assert.ok(speed() < fresh);
  assert.ok(march(2).some((t) => /nie nadąża/.test(t)));
  assert.ok(getGroupActiveStatuses(survival, inventory).includes('Dziecko nie nadąża'));
  for (const m of Object.values(survival.members)) m.fatigue = 20;
  assert.match(describeRoadStop(survival, 0.5, {}), /za krótko/);
  assert.match(describeRoadStop(survival, 2.5, {}), /wystarczyć/);
  restOnRoad(survival, inventory, {}, 2.5);
  assert.deepEqual([getLegsLevel(survival.spirits.legs), speed()], [0, fresh]);
  march(2, { isMarching: false });
  assert.ok(survival.spirits.legs < 1, 'Stojąc, też trochę odpoczywa');
  assert.deepEqual(sanitizeSpirits({ legs: 99, legsTold: 7 }), { legs: LEGS.max, legsTold: 0, moodTold: 0, news: null });
});

runTest('Ciężko skręcona noga: goi się pod dachem, a drugi rodzic wychodzi sam i zawsze coś przynosi', () => {
  const s = createSurvivalState();
  const { members, leg } = s;
  const step = { key: 'a', roll: 0, gameHours: 34, hasSlept: true, isDark: false };
  assert.ok(isStepRotten(leg, members, step));
  for (const change of [{ hasSlept: false }, { isDark: true }, { roll: 0.9 }]) assert.ok(!isStepRotten(leg, members, { ...step, ...change }));
  members.father.health = 20;
  fallOnStep(s, 'father', 34, mulberry32(1));
  assert.equal(members.father.health, 20, 'Upadek nie zabija');
  assert.ok(!isStepRotten(leg, members, step));
  assert.equal(getLaidUp(members), 'father');
  const { injury } = members.father;
  const slow = getInjurySpeed(members);
  const start = injury.stay;
  assert.equal(tickInjury(members.father, 5, false, false), null);
  assert.equal(injury.stay, start, 'W marszu się nie goi');
  leaveWithBadLeg(s);
  assert.ok(injury.stay > start && injury.stay <= BAD_LEG.maxStay);
  const bag = { food: 0, water: 2, meds: 1, wood: 0, parts: 0 };
  const left = injury.stay;
  assert.ok(careForLeg(s, bag, 34).ok && !careForLeg(s, bag, 35).ok);
  assert.ok(injuryNeedsMeds(members.father));
  treatInjury(members.father);
  assert.ok(!injuryNeedsMeds(members.father), 'Leki pomagają raz');
  assert.ok(injury.stay < left - 15);
  assert.deepEqual(sanitizeInjury(injury), injury);

  assert.equal(getTripRole(members), 'mother');
  assert.equal(getTripObstacle(s, { gameHours: 34, isDownpour: false }), '');
  assert.match(getTripObstacle(s, { gameHours: 42, isDownpour: false }), /rano/);
  assert.match(getTripObstacle(s, { gameHours: 34, isDownpour: true }), /leje/);
  for (const event of TRIP_EVENTS) {
    for (const option of event.options) {
      for (const distance of Object.keys(TRIPS)) {
        const inv = { food: 0, water: 0, meds: 0, wood: 0, parts: 0 };
        const trip = structuredClone(s);
        const health = trip.members.mother.health;
        finishTrip(trip, inv, { role: 'mother', distance, option, returnHour: 12 }, () => 0);
        assert.ok(inv.food > 0 && inv.water > 0 && inv.wood > 0 && trip.members.mother.health === health, `${event.id}: ${option.label}`);
      }
    }
  }
  assert.equal(tickInjury(members.father, 99, false, true), 'canWalk');
  assert.ok(getInjurySpeed(members) > slow && !getLaidUp(members));
  assert.equal(tickInjury(members.father, 99, false), 'healed');
  assert.deepEqual(sanitizeLegState(null), createLegState());
});

runTest('Światło w domu: cień mebla ucieka od światła, a wysoki mebel rzuca dłuższy', () => {
  const table = { x: 50, y: 50, w: 20, h: 10 };
  const reach = (light, kind) => getCastShadow(table, light, getStretch(kind));
  const fromLeft = reach({ x: 20, y: 55 }, 'coffee_table');
  const fromRight = reach({ x: 100, y: 55 }, 'coffee_table');
  assert.ok(Math.max(...fromLeft.map((p) => p.x)) > 80 && Math.min(...fromLeft.map((p) => p.x)) === 50);
  assert.ok(Math.min(...fromRight.map((p) => p.x)) < 30 && Math.max(...fromRight.map((p) => p.x)) === 70);
  assert.ok(Math.max(...reach({ x: 20, y: 55 }, 'wardrobe').map((p) => p.x)) > 200);
  assert.equal(reach({ x: 55, y: 55 }, 'coffee_table'), null, 'Światło na stole nie rzuca cienia stołu');
});

runTest('Burza nad polem: fala wiatru, cień frontu i krótki grad', () => {
  assert.ok(getWavePower(2) === 0 && getWavePower(10) < 0.3 && getWavePower(48) === 1);
  for (let i = 0; i < 400; i++) {
    const gust = getGustAt(i * 7, i * 3, i * 11);
    assert.ok(gust >= 0 && gust <= 1);
  }

  const weather = { phase: 'FRONT_APPROACH', approachProgress: 0.01, gameHours: 9, type: 'clear', wind: { dir: 0 }, nextFront: { type: 'storm', windDir: 0 } };
  const family = { x: 500, y: 300 };
  const shadow = createFrontShadow();
  shadow.advance(0.05, weather, family, 550);
  assert.equal(shadow.getMode(), 'none');
  shadow.enter(weather, family, 250);
  assert.ok(shadow.getCover(100, 300) === 1 && shadow.getCover(900, 300) === 0, 'Chmura idzie od strony wiatru');
  for (let i = 0; i < 20 * 60; i++) shadow.advance(0.05, weather, family, 550);
  assert.equal(shadow.getMode(), 'full');
  Object.assign(weather, { phase: 'FRONT_DECAY', type: 'clear' });
  for (let i = 0; i < 20 * 60; i++) shadow.advance(0.05, weather, family, 550);
  assert.equal(shadow.getMode(), 'none', 'Po froncie cień schodzi z pola');
  assert.equal(getFrontShade({ phase: 'FRONT_APPROACH', nextFront: { type: 'fog' } }), 0, 'Mgła nie rzuca cienia');

  const count = { storm: 0, rain: 0, windstorm: 0, snow: 0 };
  for (const frontType of Object.keys(count)) {
    for (let frontIndex = 0; frontIndex < 100; frontIndex++) {
      const front = { weatherSeed: 77, frontIndex, _cycle: { frontType, frontStartHours: 50, frontHours: 16 } };
      const spans = getHailWindows(front);
      count[frontType] += spans.length;
      assert.deepEqual(getHailWindows(front), spans);
      spans.forEach((span, i) => {
        assert.ok(span.from >= 50 && span.to <= 66 && span.to - span.from <= 2 / 3 + 1e-9, 'Grad trwa najwyżej 40 minut');
        assert.ok(!i || span.from > spans[i - 1].to + 0.7, 'Poprzedni zdążył stopnieć');
        assert.equal(getHail({ ...front, gameHours: (span.from + span.to) / 2 }).fall, 1);
        const after = getHail({ ...front, gameHours: span.to + 0.1 });
        assert.ok(after.fall === 0 && after.lie > 0.5, 'Ziarna topnieją');
      });
    }
  }
  assert.ok(count.storm > 280 && count.rain > 100 && count.windstorm > 80 && count.snow === 0, JSON.stringify(count));
  assert.deepEqual(getHailWindows({ frontIndex: 0, _cycle: { frontType: 'storm', frontStartHours: 10, frontHours: 13 } }), [], 'Pierwszego dnia bez gradu');
  assert.ok(getRainMix({ rain: 1, hail: 1, place: 'attic' }).hailRoof > 0 && getRainMix({ rain: 1, place: 'open' }).hailGround === 0);
});

runTest('Opis urazu: każdy ma wyjaśnienie, bez liczb', () => {
  const s = createSurvivalState();
  assert.equal(describeInjury(s.members.father, 'father'), null);
  for (const id of Object.keys(INJURIES)) {
    s.members.father.injury = createInjury(id, mulberry32(5));
    const { tag, text } = describeInjury(s.members.father, 'father');
    assert.ok(tag && text.length > 40 && !/\d/.test(tag + text), id);
  }
  Object.assign(s.members.father.injury = createInjury('hail', mulberry32(5)), { t: 2 });
  assert.equal(describeInjury(s.members.father, 'father').stage, 'prawie wygojone');
});

runTest('Po opał: ciężar, kto może iść i co przynosi', () => {
  const s = createSurvivalState();
  const noon = { gameHours: 36, isDownpour: false, isHail: false };
  assert.equal(getCarryStatus(s, createInventory({ food: 6, water: 6, wood: 4 })).tier, 'comfort', 'Opał na jedną noc da się nieść');
  assert.equal(getCarryStatus(s, createInventory({ food: 6, water: 6, wood: 8 })).tier, 'heavy');
  assert.equal(getCarryStatus(s, createInventory({ food: 6, water: 6, wood: 12 })).tier, 'overloaded');
  const bag = createInventory({ wood: 0 });
  assert.equal(getWoodObstacle(s, bag, noon), '');
  assert.equal(getWoodObstacle(s, createInventory({ wood: WOOD_TRIP.enough }), noon), null, 'Z zapasem nikt nie wychodzi');
  for (const change of [{ gameHours: 47 }, { isDownpour: true }, { isHail: true }]) assert.ok(getWoodObstacle(s, bag, { ...noon, ...change }));
  for (let i = 0; i < WOOD_TRIP.perDay; i++) countWoodTrip(s.woodTrips, 36);
  assert.ok(getWoodObstacle(s, bag, noon) && getWoodObstacle(s, bag, { ...noon, gameHours: 60 }) === '');
  assert.deepEqual(sanitizeWoodTrips(JSON.parse(JSON.stringify(s.woodTrips))), s.woodTrips);

  const rng = mulberry32(11);
  let hurts = 0;
  for (const role of ['father', 'mother']) {
    for (const event of [null, ...WOOD_EVENTS]) {
      for (const option of event?.options ?? [undefined]) {
        for (let i = 0; i < 20; i++) {
          const home = createSurvivalState();
          const store = createInventory({ wood: 0 });
          const { message, loot, isHurt } = finishWoodTrip(home, store, { role, distance: i % 2 ? 'near' : 'far', option, returnHour: 14, isSnowy: i % 3 === 0 }, rng);
          hurts += isHurt;
          assert.ok(loot.wood >= 1 && store.wood === loot.wood && store.wood <= 8 && message.length > 20);
          assert.ok(!home.members.child.injury && home.members[role].fatigue > createSurvivalState().members[role].fatigue && home.members[role].health > 50);
        }
      }
    }
  }
  assert.ok(hurts > 5 && hurts < 90, `Urazy: ${hurts}`);
  const seen = Array.from({ length: 40 }, () => pickWoodEvent(s.woodTrips, rng)?.id ?? null);
  assert.ok(seen.includes(null) && seen.every((id, i) => !id || id !== seen[i - 1]));
  assert.ok(/najwięcej waży Opał/.test(describeMarch(createSurvivalState(), createInventory({ wood: 10 }), null, false).text));
});

runTest('Jasność wnętrza idzie za pogodą, frontem i porą dnia', () => {
  const at = (change) => getRoomGloom({ type: 'clear', phase: 'WINDOW', gameHours: 12, rain: 0, snow: 0, intensity: 0.8, ...change });
  const storm = at({ type: 'storm', phase: 'FRONT_ACTIVE', rain: 1 });
  const rain = at({ type: 'rain', phase: 'FRONT_ACTIVE', intensity: 0.3, rain: 0.3 });
  assert.equal(at({}), 0);
  assert.ok(storm > 0.55 && storm < 0.7 && rain > 0.25 && rain < 0.4);
  const coming = [0, 0.5, 1].map((approachProgress) => at({ phase: 'FRONT_APPROACH', approachProgress, nextFront: { type: 'storm' } }));
  assert.ok(coming[0] === 0 && coming[1] < coming[2] && coming[2] < storm, 'Ciemnieje stopniowo');
  assert.ok(at({ type: 'fog', phase: 'FRONT_ACTIVE', fogDensity: 1 }) >= 0.3);
  assert.ok(at({ gameHours: 20 }) > 0.3 && at({ gameHours: 6 }) > 0.2);
});

runTest('Duży grad: z cienia da się zejść, a stanie w miejscu kończy się źle', () => {
  const span = { frontIndex: 3, _cycle: { frontType: 'storm', hasHail: true, frontStartHours: 50, frontHours: 10 } };
  const play = (move, speed, options = {}) => {
    const state = createHailState();
    const strikes = createHailStrikes({ getState: () => state, isOpen: () => true, isWater: () => false });
    const weather = { ...span, gameHours: 49.6 };
    const family = [{ x: 0, y: 0 }, { x: -6, y: 5 }, { x: 6, y: 6 }];
    const seen = { warn: 0, start: 0, impact: 0, hit: 0, end: 0, firstSec: 0 };
    for (let i = 0; i < 90 * 30; i++) {
      weather.gameHours += 1 / 60 / 30;
      const [mx, my] = move(strikes.getStrikes(), family[0], i / 30);
      for (const m of family) { m.x += mx * speed / 30; m.y += my * speed / 30; }
      for (const event of strikes.advance(1 / 30, { weather, family, isOutside: true, isHeld: false, seed: options.seed ?? 5, difficulty: 'fair' })) {
        seen[event.type]++;
        if (event.type === 'impact' && !seen.firstSec) seen.firstSec = (weather.gameHours - 50) * 60;
      }
    }
    assert.ok(!strikes.isActive() && strikes.getStrikes().length === 0);
    return { ...seen, craters: state.craters.length };
  };
  const still = play(() => [0, 0], 0);
  assert.ok(still.warn === 1 && still.start === 1 && still.end === 1 && still.firstSec > 5, JSON.stringify(still));
  assert.ok(still.hit >= 3 && still.impact > 15 && still.craters === still.impact, JSON.stringify(still));
  // Gracz, który patrzy na cienie i schodzi z najbliższego, zwykle wychodzi cało nawet przy wolnym marszu
  const dodge = (list, p) => {
    const s = list.filter((o) => Math.hypot(o.x - p.x, (o.y - p.y) / 0.7) < o.r + 16).sort((a, b) => (b.sec - b.fall) - (a.sec - a.fall))[0];
    if (!s) return [0, 0];
    const d = Math.hypot(p.x - s.x, p.y - s.y) || 1;
    return d < 1.5 ? [1, 0] : [(p.x - s.x) / d, (p.y - s.y) / d];
  };
  let hits = 0;
  for (let seed = 1; seed <= 10; seed++) hits += play(dodge, FAMILY_SPEED * HAIL_STRIKE.slowest * HAIL_STRIKE.run * 0.88, { seed }).hit;
  assert.ok(hits <= 10, `Uważny gracz: ${hits} trafień w 10 opadach`);
  let straight = 0;
  for (let seed = 1; seed <= 10; seed++) straight += play(() => [1, 0], 40, { seed }).hit;
  assert.ok(straight >= 20, `Bieg na oślep: ${straight} trafień w 10 opadach`);

  const survival = createSurvivalState();
  const rng = mulberry32(4);
  const hit = (isCrouched = false) => applyHailHit(survival, { isCrouched, gameHours: 50, rng }).kind;
  assert.deepEqual([hit(true), hit(true), hit(), hit(), hit()], ['saved', 'sore', 'hurt', 'again', 'again']);
  const { father, mother, child } = survival.members;
  assert.ok(!child.injury && [father, mother].filter((m) => m.injury?.id === 'hail').length === 1, 'Dziecku nic się nie dzieje');
  assert.ok(Math.min(father.health, mother.health, child.health) > 90, 'Grad nie zabija');
  assert.ok(getGroupActiveStatuses(survival, createInventory(), null, false).includes('Obici gradem'));

  const state = createHailState();
  trackHail(state, { ...span, gameHours: 49 });
  assert.ok(trackHail(state, { frontIndex: 4, _cycle: null, gameHours: 60 }).to > 50, 'Ślady zostają, także gdy rodzina przespała grad');
  assert.ok(state.scarAt > 50 && trackHail(state, { frontIndex: 4, _cycle: null, gameHours: 61 }) === null);
  state.craters.push({ x: 1, y: 2, at: 60 });
  assert.deepEqual(sanitizeHailState(JSON.parse(JSON.stringify(state))), state);
  assert.deepEqual(sanitizeHailState({ craters: [null, { x: 'a' }], id: 'x' }), createHailState());
  for (const kind of ['warn', 'start', 'saved', 'passed', 'inside', 'caught']) assert.ok(getHailLine(kind, 7).text.length < 90);
});

runTest('Opał liczy się w ciężkich szczapach, reszta zapasów w sztukach', () => {
  assert.deepEqual([0, 1, 2, 5, 12, 22].map((n) => getUnitWord('wood', n)), ['ciężkich szczap', 'ciężka szczapa', 'ciężkie szczapy', 'ciężkich szczap', 'ciężkich szczap', 'ciężkie szczapy']);
  assert.equal(getUnitWord('food', 2), 'szt.');
});

runTest('Wycinki gazet: stała kolejność, stałe miejsce i zapis', () => {
  assert.equal(new Set(CLIPPINGS.map((c) => c.id)).size, CLIPPINGS.length);
  for (const clipping of CLIPPINGS) {
    for (const { speakerRole, text } of getClippingTalk(clipping).lines) assert.ok(speakerRole && text.length <= 60, text);
  }
  const state = createClippingState();
  const location = createLocationState('gazety');
  const enter = (i) => enterInterior(location, `dom${i}`, 0, 0);
  let found = 0;
  for (let i = 0; i < 40; i++) {
    const interior = enter(i);
    const paper = getPaper(state, interior, 'gazety');
    if (!paper) continue;
    if (found < CLIPPINGS.length) assert.equal(paper.clipping, CLIPPINGS[found], 'Wycinki idą po kolei');
    assert.equal(readPaper(state, paper), true);
    found++;
    const again = getPaper(sanitizeClippings(JSON.parse(JSON.stringify(state))), enter(i), 'gazety');
    assert.ok(again.isRead && again.clipping === paper.clipping && again.x === paper.x && again.y === paper.y, 'Gazeta zostaje w swoim domu');
    const free = resolveCollision(paper.x, paper.y, 8, interior.floors[0].colliders);
    assert.ok(Math.hypot(free.x - paper.x, free.y - paper.y) < 0.01);
  }
  assert.equal(found, CLIPPINGS.length, 'Po ostatnim numerze nie ma następnych');
  assert.deepEqual(sanitizeClippings({ read: ['x', 'storks', 'storks'], houses: { a: 'x' } }), { read: ['storks'], houses: {} });
});

runTest('Mokra ziemia: moknie, schnie i trzyma kałuże w tych samych miejscach', () => {
  assert.ok(tickWetness(0, 1, { rain: 0.9 }) === 1 && tickWetness(0, 5, { rain: 0.1 }) < 0.5, 'Mżawka nie robi powodzi');
  const sunny = tickWetness(1, 3, { rain: 0 });
  assert.ok(sunny > 0.2 && sunny < tickWetness(1, 3, { rain: 0, isDay: false }), 'W słońcu schnie szybciej niż nocą');

  // Długi skok czasu (sen, wczytanie gry) daje tę samą ziemię co marsz
  const jump = createWeatherState(77);
  const walk = createWeatherState(77);
  advanceWeather(jump, 60 * 60, 1);
  for (let i = 0; i < 360; i++) advanceWeather(walk, 10, 1);
  assert.ok(Math.abs(jump.gameHours - walk.gameHours) < 1e-6 && Math.abs(jump.wetness - walk.wetness) < 0.12);

  const box = { x0: 0, y0: 0, x1: 960, y1: 540 };
  const puddles = getPuddles('q2', box, () => false);
  assert.ok(puddles.length > 20 && puddles.length < 200);
  const shifted = new Set(getPuddles('q2', { x0: 90, y0: 60, x1: 1050, y1: 600 }, () => false).map((p) => `${p.x},${p.y},${p.need}`));
  assert.ok(puddles.filter((p) => p.x > 130 && p.y > 100).every((p) => shifted.has(`${p.x},${p.y},${p.need}`)));
  assert.equal(getPuddles('q2', box, () => true).length, 0, 'Na rzece nie ma kałuż');
});

runTest('Wilk: pierwszy uczy, czytanie zamiaru się opłaca, a Dziecko nigdy nie ginie', () => {
  const pick = (fight, plans) => ({ watch: 'noise', circle: 'shield', crouch: 'shield', waver: 'retreat' })[fight.intent] ?? plans[0];
  const play = (kind, choose) => {
    let bites = 0;
    for (let i = 0; i < 300; i++) {
      const rng = mulberry32(i + 1);
      const s = createSurvivalState();
      s.hunting.hasBow = true;
      const fight = createWolfFight(kind, rng);
      const bag = { food: 1 };
      for (let turn = null; !turn?.outcome;) {
        const plans = getPlans(fight, s, bag);
        assert.ok(plans.length <= 4 && plans.includes('retreat'), 'Zawsze można się wycofać');
        turn = playTurn(fight, choose(fight, plans), s, {}, rng);
        if (turn.bite) {
          bites++;
          assert.ok(turn.bite.role !== 'child' || !turn.bite.isDeep);
          applyBite(s, turn.bite, rng);
        }
      }
      assert.ok(fight.turn <= WOLF.maxTurns && s.members.child.health >= WOLF.childHealthFloor);
    }
    return bites / 300;
  };
  assert.equal(play('curious', pick), 0);
  assert.ok(play('hungry', pick) < play('hungry', () => 'noise') * 0.6, 'Sam hałas to za mało');
  assert.ok(play('hungry', pick) < play('hungry', () => 'shield'));

  const s = createSurvivalState();
  const env = { gameHours: 40, forestDepth: 0 };
  assert.ok(!canWolfAppear(s, env), 'Nie przed pierwszym snem');
  s.meals.wokeAt = 30;
  assert.ok(canWolfAppear(s, env) && !canWolfAppear(s, { ...env, forestDepth: -400 }));
  assert.equal(getNextKind(s.wolf), 'curious');
  settleWolf(s, { food: 2 }, { kind: 'curious', outcome: 'escaped' }, 40);
  assert.ok(!canWolfAppear(s, { ...env, gameHours: 40 + WOLF.gapHours - 1 }) && canWolfAppear(s, { ...env, gameHours: 40 + WOLF.gapHours }));
  settleWolf(s, { food: 2 }, { kind: 'hungry', outcome: 'wounded' }, 112);
  assert.equal(getNextKind(s.wolf), 'hurt', 'Postrzelony wraca ranny');
  settleWolf(s, { food: 2 }, { kind: 'hurt', outcome: 'scared' }, 200);
  assert.ok(!canWolfAppear(s, { ...env, gameHours: 900 }), 'Najwyżej trzy spotkania');
  applyBite(s, { role: 'father', isDeep: true }, mulberry32(3));
  assert.equal(getLaidUp(s.members), 'father', 'Głęboka rana to dni w domu');
  assert.deepEqual(sanitizeWolfState(null), createWolfState());
  assert.equal(getEnding('bored', 1), getEnding('mauled', 2), 'Po ugryzieniu rodzina mówi o ranie');
  assert.notEqual(getEnding('bored', 0), getEnding('mauled', 2));
  assert.notEqual(getEnding('killed', 1), getEnding('mauled', 2));
});

runTest('Nastrój: kłopoty psują go szybciej, a zły męczy, zwalnia i sprzyja chorobom', () => {
  const survival = createSurvivalState();
  const { father } = survival.members;
  assert.equal(getGloom({ ...father, water: 80, food: 80, warmth: 80, fatigue: 10 }), 1);
  assert.ok(getGloom({ ...father, food: 20, warmth: 20 }, { isDark: true }) > 2);
  const [good, bad] = [90, 10].map((morale) => ({ ...father, morale }));
  assert.ok(getMoodFatigue(good) < 1 && getMoodFatigue(bad) > 1.2 && getMoodIllness(good) < 1 && getMoodIllness(bad) > 1.5);
  const inventory = createInventory();
  const before = getFamilyMoveSpeedMultiplier(survival, inventory);
  for (const m of Object.values(survival.members)) m.morale = 40;
  assert.ok(getFamilyMoveSpeedMultiplier(survival, inventory) < before);
  assert.ok(getGroupActiveStatuses(survival, inventory).includes('Ciężki nastrój'));
  assert.match(tickSurvivalNeeds(survival, 0.01, { dtSec: 1 }).text, /nikt się nie odzywa/);
  assert.doesNotMatch(tickSurvivalNeeds(survival, 0.01, { dtSec: 1 })?.text ?? '', /nikt się nie odzywa/, 'Mówi to raz');
});

runTest('S4: woda z brzegu przegotowana jest pewna, surowa syci od razu i może zaszkodzić', () => {
  const inventory = createInventory();
  Object.assign(inventory, { water: 0, wood: 1 });
  const survival = createSurvivalState();
  for (const m of Object.values(survival.members)) m.water = 20;
  assert.equal(takeShoreWater(survival, inventory, { boil: true, isDownpour: true }).ok, false, 'W ulewie nie ma ognia');
  assert.ok(takeShoreWater(survival, inventory, { boil: true }, () => 0).ok);
  assert.deepEqual([inventory.water, inventory.wood], [3, 0]);
  assert.ok(Object.values(survival.members).every((m) => m.illness.stage === 'healthy' && m.water === 20));
  assert.equal(takeShoreWater(survival, inventory, { boil: true }).ok, false, 'Bez opału nie ma gotowania');
  assert.ok(takeShoreWater(survival, inventory, { boil: false, isDownpour: true }, () => 0.13).ok);
  assert.equal(inventory.water, 6);
  const { father, mother, child } = survival.members;
  assert.ok(father.water === 90 && mother.water === 90 && child.water === 90);
  assert.deepEqual([father, mother, child].map((m) => m.illness.stage), ['healthy', 'healthy', 'incubation'], 'Dziecko choruje najłatwiej');
});

runTest('UI2: stan rodziny wynika z najsłabszej potrzeby i podaje przyczynę', () => {
  const survival = createSurvivalState();
  assert.deepEqual(getFamilyStatus(survival), { level: 0, word: 'Spokój', cause: '' });
  survival.members.child.warmth = 34;
  survival.members.father.food = 40;
  assert.deepEqual(getFamilyStatus(survival), { level: 2, word: 'Napięcie', cause: 'Dziecko marznie' });
  survival.members.mother.water = 7;
  assert.deepEqual(getFamilyStatus(survival), { level: 4, word: 'Załamanie', cause: 'Matka spragniona' });
  const sick = createSurvivalState();
  sick.members.father.illness = { stage: 'acute', t: 5, severity: 2 };
  assert.deepEqual(getFamilyStatus(sick), { level: 3, word: 'Kryzys', cause: 'Ojciec chory' });
});

runTest('S6: po dwóch domach bez jedzenia w trzecim zawsze coś zostało', () => {
  const state = createLocationState('spizarnia');
  const levels = {};
  const foodOf = (interior) => interior.floors[0].furniture.filter((f) => f.loot && f.loot.resource === 'food');
  let dry = 0;
  let helped = 0;
  for (let i = 0; i < 60; i++) {
    const interior = enterInterior(state, `dom-${i}`, 0, 0, 0, { id: `dom-${i}`, name: 'Dom', w: 60, d: 40, levels });
    const found = foodOf(interior).length;
    if (dry === 2) {
      assert.ok(found > 0, `Trzeci dom z rzędu bez jedzenia: ${i}`);
      const record = JSON.parse(JSON.stringify(state.visited[`interior:dom-${i}`]));
      const again = createLocationState('spizarnia');
      again.visited[record.locationId] = record;
      assert.deepEqual(foodOf(enterInterior(again, `dom-${i}`, 0, 0, 0, { id: `dom-${i}`, name: 'Dom', w: 60, d: 40, levels })).map((f) => f.id), foodOf(interior).map((f) => f.id), 'Łup jest stały po wczytaniu');
      helped++;
    }
    dry = found ? 0 : dry + 1;
  }
  assert.ok(helped > 2, `Zasada zadziałała ${helped} razy`);
});

runTest('S7: przy gotowaniu rodzina odpoczywa, a kasza wzmacnia następny nocleg', () => {
  const tired = () => {
    const s = createSurvivalState();
    for (const m of Object.values(s.members)) Object.assign(m, { fatigue: 90, food: 40, water: 60 });
    return s;
  };
  const stock = () => Object.assign(createInventory(), { food: 6, water: 6, wood: 6 });
  const cooked = tired();
  const pot = stock();
  const res = cookMealByMother(cooked, pot, 'broth', true);
  assert.deepEqual([res.ok, res.hours, pot.food, pot.water, pot.wood], [true, 2.5, 4, 5, 5]);
  const { father } = cooked.members;
  assert.ok(father.fatigue < 60 && father.food > 70 && father.water > 60 && father.water < 80, 'Odpoczęli, zjedli, napili się, a czas minął');
  assert.equal(father.buff.hours, 10, 'Bonus liczy się od posiłku');
  const plain = tired();
  cookMealByMother(cooked, pot, 'groats', true);
  plain.members.father.fatigue = father.fatigue = 100;
  restInShelter(cooked, pot, 'night');
  restInShelter(plain, stock(), 'night');
  assert.ok(father.fatigue < plain.members.father.fatigue - 10);
});

runTest('W2.5: agregat zamienia Paliwo w prąd, a prąd zastępuje Opał i ładuje latarkę', () => {
  const broken = { id: 'gen_test', fault: 2 };
  const s = createSurvivalState();
  const inv = createInventory({ food: 5, water: 5, wood: 0, meds: 0, fuel: 1, parts: 1 });
  assert.equal(fixGenerator(s, inv, broken).ok, false, 'Za mało Części');
  addResource(inv, 'parts', 1);
  assert.equal(fuelGenerator(s, inv, broken, 10).ok, false, 'Zepsuty agregat nie ruszy');
  assert.equal(fixGenerator(s, inv, broken).ok, true);
  assert.equal(fuelGenerator(s, inv, broken, 10).ok, true);
  assert.deepEqual([inv.fuel, inv.parts], [0, 0]);
  assert.equal(getPowerHours(s, 'gen_test', 12), GENERATOR.hoursPerFuel - 2);
  assert.equal(getPowerHours(s, 'gen_test', 99), 0);
  assert.equal(restInShelter(s, inv, 'night', 3).ok, false, 'Prąd na pół nocy nie zastąpi Opału');
  const before = s.flashlight.charge;
  assert.equal(restInShelter(s, inv, 'night', 6).ok, true);
  assert.ok(s.flashlight.charge > before);
  assert.equal(cookMealByMother(s, inv, 'groats', true, 2).ok, true);

  let generators = 0;
  const faults = [0, 0, 0, 0];
  let houses = 0;
  for (let cy = -60; cy < 60; cy++) {
    const cx = Math.floor(getGlobalMainRoadX(cy * WORLD_CONFIG.chunkH + 270) / WORLD_CONFIG.chunkW);
    const { buildings, props } = buildChunkData(cx, cy, WORLD_CONFIG);
    houses += buildings.filter((b) => b.entryZone && !b.shelterOnly).length;
    for (const g of props.filter((p) => p.kind === 'generator')) {
      generators++;
      faults[g.fault]++;
      assert.ok(buildings.some((b) => b.generatorId === g.id));
      assert.ok(Math.abs(g.x - getGlobalMainRoadX(g.y)) > 30, `${g.id} stoi na szosie`);
    }
  }
  assert.ok(generators > houses * 0.15 && generators < houses * 0.7, `agregaty: ${generators}/${houses}`);
  assert.ok(faults.every((n) => n > 0) && faults[0] < generators * 0.35, `usterki: ${faults}`);
});

runTest('Błysk w oddali: szopy i kontenery migają z daleka, a z bliska i poza zasięgiem nie', () => {
  let lures = 0;
  for (let cy = -40; cy < 40; cy++) {
    const cx = Math.floor(getGlobalMainRoadX(cy * WORLD_CONFIG.chunkH + 270) / WORLD_CONFIG.chunkW);
    for (const dx of [-1, 0, 1]) {
      const { buildings, props } = buildChunkData(cx + dx, cy, WORLD_CONFIG);
      for (const o of [...buildings, ...props].filter(isLure)) {
        lures++;
        const glow = (dist) => Array.from({ length: 70 }, (_, i) => getLureGlow(o, dist, i / 10));
        assert.ok(Math.max(...glow(400)) > 0.9 && glow(400).filter((g) => g === 0).length > 40, 'Krótki błysk, nie stałe światło');
        assert.equal(Math.max(...glow(LURE.range + 1), ...glow(10)), 0);
        const p = getLurePoint(o);
        assert.ok(Math.hypot(p.x - o.x, p.y - o.y) < 40);
      }
    }
  }
  assert.ok(lures >= 20, `błyskających obiektów: ${lures}`);
});

runTest('Zdarzenia na postoju: nie powtarzają się, a żaden wybór nie zabija i nie robi długów', () => {
  const rngOf = (...values) => () => (values.length > 1 ? values.shift() : values[0]);
  const make = () => ({ survivalState: createSurvivalState(), inventory: createInventory({ food: 1, water: 2, wood: 3, meds: 0, fuel: 0, parts: 1 }), hoursToRain: 3, hour: 7 });
  const seen = make();
  const possible = ROAD_EVENTS.filter((e) => e.when(seen));
  assert.deepEqual(ROAD_EVENTS.filter((e) => !possible.includes(e)).map((e) => e.id), ['warm_stone', 'pebble'], 'Rano kamień jest zimny, a Dziecko wypoczęte');
  const ids = possible.map(() => rollRoadEvent(seen, rngOf(0, 0.5)).id);
  assert.equal(new Set(ids).size, possible.length, 'Najpierw każde zdarzenie raz');
  assert.ok(rollRoadEvent(seen, rngOf(0, 0.5)), 'Potem mogą wrócić');
  assert.equal(rollRoadEvent(make(), rngOf(0.99)), null);
  const can = (id, ctx) => ROAD_EVENTS.find((e) => e.id === id).when({ ...make(), ...ctx });
  assert.ok(can('warm_stone', { hour: 18 }) && !can('warm_stone', { hour: 18, isSnowy: true }) && !can('dew', { hour: 14 }) && !can('hare', { hour: 23 }));
  assert.ok(['warm_stone', 'ants', 'dew'].every((id) => !can(id, { hour: id === 'dew' ? 6 : 18, isWet: true })), 'W deszczu nie ma rosy, mrówek ani ciepłego kamienia');
  for (const event of ROAD_EVENTS) {
    const count = event.options(make()).length;
    for (let i = 0; i < count; i++) {
      for (const roll of [0, 0.2, 0.5, 0.65, 0.99]) {
        const c = make();
        c.survivalState.members.child.health = 2;
        const { message, minutes } = event.options(c)[i].run(c, rngOf(roll));
        assert.ok(message.length > 5 && minutes >= 0);
        assert.ok(Object.values(c.inventory).every((n) => n >= 0), event.id);
        assert.ok(c.survivalState.members.child.health >= 1, event.id);
      }
    }
    assert.ok(event.options({ ...make(), inventory: createInventory({ food: 1, water: 0, wood: 2, meds: 0, fuel: 0, parts: 0 }) }).some((o) => !o.disabled));
  }
});

runTest('Podtopienia: tylko po ulewie przeczekanej pod dachem, opadają same, ranczo zostaje suche', () => {
  const survival = createSurvivalState();
  const cycle = { decayFloodLevel: 2, frontEndHours: 90, frontIntensity: 0.5 };
  const weather = (gameHours, current = { decayFloodLevel: 0, frontEndHours: 0 }) => ({ gameHours, _cycle: current });
  assert.equal(tryStartCondition(survival, weather(20, { ...cycle, frontEndHours: 15 }), null), false, 'Pierwsza doba sucha');
  assert.equal(tryStartCondition(survival, weather(80, cycle), null), false, 'Front jeszcze trwa');
  assert.equal(tryStartCondition(survival, weather(100), null), false, 'Zwykła pogoda nic nie zmienia');
  assert.ok(tryStartCondition(survival, weather(100), cycle), 'Front skończył się podczas snu');
  const { endsAt } = survival.worldCondition;
  assert.equal(endsAt, 100 + FLOOD.minHours + FLOOD.extraHours * 0.5);
  assert.deepEqual([100, endsAt - 5, endsAt - 1, endsAt].map((h) => getConditionLevel(survival.worldCondition, 'flooded', h)), [3, 2, 1, 0]);
  assert.equal(tryStartCondition(survival, weather(endsAt + 5, { ...cycle, frontEndHours: endsAt }), null), false, 'Przerwa między podtopieniami');
  assert.deepEqual(sanitizeWorldCondition({ type: 'flooded', endsAt: 5, x: 1 }), { type: 'flooded', endsAt: 5 });
  assert.equal(sanitizeWorldCondition({ type: 'lava', endsAt: 5 }), null);

  const seed = seedToUint32('powodz');
  let wet = 0;
  let count = 0;
  for (let y = -6000; y < 6000; y += 97) {
    for (let x = -4000; x < 4000; x += 89) {
      const depths = [0, 1, 2, 3].map((level) => sampleFloodDepth(seed, x, y, level));
      assert.ok(depths.every((d, i) => i === 0 || d >= depths[i - 1]), 'Wyższy poziom to nigdy płycej');
      if (x >= 0 && x <= 960 && y >= 0 && y <= 540) assert.equal(depths[3], 0, 'Ranczo suche');
      if (depths[3] >= WADING.min) wet++;
      count++;
    }
  }
  assert.ok(wet / count > 0.12 && wet / count < 0.5, `Woda na ${(100 * wet / count).toFixed(0)}% świata`);
});

runTest('Lasy: osobne kompleksy na około ćwierci mapy, rzadko przy szosie, zwarte i ze ścieżkami', () => {
  const usualSeed = WORLD_CONFIG.seed;
  const N = 150;
  const STEP = 160;
  let total = 0;
  let nearRoad = 0;
  let roadSamples = 0;
  let largest = 0;
  const seeds = ['q2', 'a', 'b', 'c', 'd', 'e'];
  for (const seed of seeds) {
    setActiveWorldSeed(seed);
    const seedU32 = seedToUint32(seed);
    const cells = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) cells[i] = getForestDepth(seedU32, ((i % N) - N / 2) * STEP, (Math.floor(i / N) - N / 2) * STEP) > 0 ? 1 : 0;
    total += cells.reduce((sum, v) => sum + v, 0) / (N * N * seeds.length);
    for (let start = 0; start < N * N; start++) {
      if (!cells[start]) continue;
      cells[start] = 0;
      const queue = [start];
      let size = 0;
      while (queue.length) {
        const at = queue.pop();
        size++;
        for (const next of [at % N ? at - 1 : -1, at % N < N - 1 ? at + 1 : -1, at - N, at + N]) {
          if (!cells[next]) continue;
          cells[next] = 0;
          queue.push(next);
        }
      }
      largest = Math.max(largest, (size * STEP * STEP) / (960 * 540));
    }
    for (let y = -12000; y < 12000; y += 80) {
      roadSamples++;
      if (getForestDepth(seedU32, getGlobalMainRoadX(y) + 90, y) > 0) nearRoad++;
    }
  }
  assert.ok(total > 0.19 && total < 0.3, `Las na ${Math.round(total * 100)}% mapy`);
  assert.ok(largest <= 40, `Największy kompleks: ${largest.toFixed(1)} ekranu`);
  assert.ok(nearRoad / roadSamples < 0.22, `Las przy ${Math.round((100 * nearRoad) / roadSamples)}% szosy`);

  // Zwarty rdzeń: korony (z drugim piętrem) kryją go niemal w całości, a na ścieżkach nie ma pni
  setActiveWorldSeed('q2');
  const seedU32 = seedToUint32('q2');
  let covered = 0;
  let core = 0;
  for (let cy = -14; cy < -8; cy++) {
    for (let cx = -5; cx < -1; cx++) {
      const { trees, canopyFill, bounds } = buildChunkData(cx, cy);
      for (const t of trees) assert.ok(getForestDepth(seedU32, t.x, t.y) < FOREST_LAYOUT.edgeDepth || getForestTrailDistance(seedU32, t.x, t.y) > FOREST_LAYOUT.trailHalf, 'Ścieżka bez pni');
      const crowns = [...trees, ...canopyFill];
      for (let y = bounds.y0 + 45; y < bounds.y1 - 40; y += 45) {
        for (let x = bounds.x0 + 40; x < bounds.x1 - 40; x += 80) {
          if (getForestDepth(seedU32, x, y) < 110 || getForestTrailDistance(seedU32, x, y) < 24) continue;
          core++;
          if (crowns.some((t) => ((x - t.x) / t.r) ** 2 + ((y - t.y + t.trunkH) / (t.r * 0.7)) ** 2 < 1)) covered++;
        }
      }
    }
  }
  setActiveWorldSeed(usualSeed);
  assert.ok(core > 200 && covered / core > 0.75, `Korony kryją ${Math.round((100 * covered) / core)}% rdzenia (${core} prób)`);
  console.log(`   las ${Math.round(total * 100)}%, największy ${largest.toFixed(1)} ekranu, przy szosie ${Math.round((100 * nearRoad) / roadSamples)}%, korony ${Math.round((100 * covered) / core)}%`);
});

runTest('Wzniesienia: z dala od wody i rancza, bez uskoków na granicach, stok zwalnia, szosa nie', () => {
  const seed = seedToUint32('wzgorza');
  let hills = 0;
  let cells = 0;
  for (let row = -12; row < 12; row++) {
    for (let col = -6; col < 6; col++) {
      cells++;
      const hill = getHillInCell(seed, col, row);
      if (hill) {
        hills++;
        assert.equal(sampleFloodDepth(seed, hill.x, hill.y, 3), 0, 'Szczyt nie stoi w wodzie');
        assert.ok(getReliefHeight(seed, hill.x, hill.y) > 0.95);
      }
      for (let i = 0; i <= 20; i++) {
        assert.equal(getReliefHeight(seed, (col + i / 20) * RELIEF.cellW, row * RELIEF.cellH), 0, 'Granica komórki jest płaska');
        assert.equal(getReliefHeight(seed, col * RELIEF.cellW, (row + i / 20) * RELIEF.cellH), 0, 'Granica komórki jest płaska');
      }
    }
  }
  assert.ok(hills / cells > 0.2 && hills / cells < 0.6, `Wzniesienia w ${Math.round((100 * hills) / cells)}% komórek`);
  for (let x = 0; x <= 960; x += 60) for (let y = 0; y <= 540; y += 60) assert.equal(getReliefHeight(seed, x, y), 0, 'Ranczo płaskie');

  // Gdy szosa biegnie stokiem, tempo zostaje takie jak na równinie
  let roadSlope = null;
  let fieldSlope = null;
  for (let y = -20000; y < 20000; y += 40) {
    const road = getGlobalMainRoadX(y);
    if (isOnSlope(seed, road, y)) roadSlope = getTerrainSpeed(road, y, Infinity, 'wzgorza');
    if (isOnSlope(seed, road + 200, y)) fieldSlope = getTerrainSpeed(road + 200, y, Infinity, 'wzgorza');
  }
  assert.equal(roadSlope, TERRAIN_SPEED.asphalt);
  assert.ok(fieldSlope <= TERRAIN_SPEED.field * TERRAIN_SPEED.slope + 1e-9, `Stok w polu: ${fieldSlope}`);
});

runTest('Skarpy: jednakowe w sąsiednich chunkach, z dala od dróg, każdą da się obejść', () => {
  const usualSeed = WORLD_CONFIG.seed;
  let count = 0;
  let worstDetour = 0;
  for (const seed of ['q2', 'skarpy']) {
    setActiveWorldSeed(seed);
    const chunks = new Map();
    const chunkAt = (cx, cy) => {
      const key = `${cx},${cy}`;
      if (!chunks.has(key)) chunks.set(key, buildChunkData(cx, cy));
      return chunks.get(key);
    };
    const resolve = (x, y, r) => {
      const near = [];
      for (let cy = Math.floor((y - 20) / 540); cy <= Math.floor((y + 20) / 540); cy++) {
        for (let cx = Math.floor((x - 20) / 960); cx <= Math.floor((x + 20) / 960); cx++) near.push(...chunkAt(cx, cy).colliders.filter((c) => c.x0 < x + 20 && (c.x1b ?? c.x1) > x - 20 && c.y0 < y + 20 && (c.y1b ?? c.y1) > y - 20));
      }
      return resolveCollision(x, y, r, near);
    };
    for (const run of getScarpsInBounds(-4000, -3500, 4000, 3500)) {
      count++;
      let length = 0;
      for (let i = 1; i < run.length; i++) length += Math.hypot(run[i].x - run[i - 1].x, run[i].y - run[i - 1].y);
      assert.ok(length > 80 && length <= 620, `Długość ${length}`);
      for (const p of run) assert.ok(Math.abs(p.x - getGlobalMainRoadX(p.y)) > 50, 'Szosa ma wykop');
      const owners = chunkAt(Math.floor(run[0].x / 960), Math.floor(run[0].y / 540)).scarps;
      assert.ok(owners.some((other) => JSON.stringify(other) === JSON.stringify(run)), 'Ta sama skarpa w danych chunka');

      // Od stopy na górę: wprost się nie da, dookoła zawsze
      const mid = run[Math.floor(run.length / 2)];
      const spot = (d) => snapTargetToWalkable(mid.x + mid.nx * d, mid.y + mid.ny * d, mid.x + mid.nx * d * 2, mid.y + mid.ny * d * 2, 1.5, resolve);
      const foot = spot(26);
      const top = spot(-22);
      const path = findPath(foot.x, foot.y, top.x, top.y, 1.5, resolve, { cellSize: 12, padding: 600, maxNodes: 30000, allowPartial: true });
      const end = path[path.length - 1];
      assert.ok(end && Math.hypot(end.x - top.x, end.y - top.y) < 1, `Jest obejście: ${seed} ${Math.round(mid.x)},${Math.round(mid.y)}`);
      let walked = 0;
      let last = foot;
      for (const p of path) {
        walked += Math.hypot(p.x - last.x, p.y - last.y);
        last = p;
      }
      assert.ok(walked > 100, 'Skarpa blokuje przejście wprost');
      worstDetour = Math.max(worstDetour, walked);
    }
  }
  setActiveWorldSeed(usualSeed);
  assert.ok(count >= 8, `Skarp: ${count}`);
  assert.ok(worstDetour < 600, `Najdłuższe obejście ${Math.round(worstDetour)} px`);
  console.log(`   skarp: ${count}, najdłuższe obejście ${Math.round(worstDetour)} px`);
});

runTest('Nocleg: sam Opał zależnie od pogody, zimna noc za darmo, głód na śniegu szybszy tylko na dworze', () => {
  const night = (mode, kind, { wood = 5, power = 0, buff = null, brew = null } = {}) => {
    const s = createSurvivalState();
    for (const m of Object.values(s.members)) Object.assign(m, { fatigue: 90, health: 50, warmth: 60, buff, brew });
    const inv = createInventory({ food: 5, water: 5, wood, meds: 0, fuel: 0, parts: 0 });
    const res = restInShelter(s, inv, mode, power, kind, 22);
    assert.deepEqual([inv.food, inv.water], [5, 5], 'Nocleg nie zabiera Jedzenia ani Wody');
    return { ok: res.ok, saved: res.savedCheckpoint, burned: wood - inv.wood, ...s.members.child };
  };
  assert.deepEqual([getNightKind(false, 1.15), getNightKind(false, 1.5), getNightKind(true, 1)], ['usual', 'cold', 'snowy']);
  assert.deepEqual(['usual', 'cold', 'snowy'].map((kind) => night('night', kind).burned), [2, 3, 4]);
  assert.equal(night('night', 'snowy', { power: 6 }).burned, 0, 'Z prądem bez Opału');
  assert.equal(night('night', 'snowy', { wood: 3 }).ok, false);
  const warm = night('night', 'usual');
  const cold = night('cold', 'snowy', { wood: 0 });
  assert.deepEqual([cold.ok, cold.saved, cold.burned, cold.warmth], [true, true, 0, 35], 'Bez Opału da się spać i zapisać');
  assert.ok(cold.fatigue > warm.fatigue + 30 && cold.health < 54 && warm.health >= 56 && warm.health < 60, JSON.stringify({ cold, warm }));
  const asleep = (buff, brew) => Math.round(night('night', 'usual', { buff: buff && { ...buff, hours: 10 }, brew: brew && { ...brew, hours: 10 } }).health - warm.health);
  const dish = (id) => COOK_RECIPES.find((recipe) => recipe.id === id).effects;
  assert.equal(asleep(MEALS.find((meal) => meal.id === 'dinner').buff), 0, 'Kolacja nie leczy');
  const [broth, groats, herbal, both] = [asleep(dish('broth').buff), asleep(dish('groats').buff), asleep(null, dish('herbal').brew), asleep(dish('broth').buff, dish('herbal').brew)];
  assert.deepEqual([groats, herbal, both - broth], [0, 6, 6], 'Leczy rosół, a wywar dokłada swoje');
  assert.ok(broth >= 9 && broth <= 12, `Rosół ${broth}`);
  assert.ok(night('night', 'usual', { buff: { ...dish('groats').buff, hours: 10 } }).morale >= warm.morale + 9, 'Po kaszy wraca nastrój');

  const hunger = (env) => {
    const s = createSurvivalState();
    const before = s.members.father.food;
    tickSurvivalNeeds(s, 5, { coldMultiplier: 1, ...env }, null);
    return before - s.members.father.food;
  };
  const usual = hunger({ isInterior: false });
  assert.ok(Math.abs(hunger({ isInterior: false, hungerMultiplier: 1.2 }) / usual - 1.2) < 1e-6);
  assert.equal(hunger({ isInterior: true, hungerMultiplier: 1.2 }), hunger({ isInterior: true }), 'Pod dachem bez zmian');
});

runTest('Ogólny stan rodziny mówi słowami o średniej całej trójki', () => {
  const s = createSurvivalState();
  const words = () => Object.fromEntries(getFamilyOverview(s).map(({ name, word, isLow }) => [name, isLow ? `${word}!` : word]));
  for (const m of Object.values(s.members)) Object.assign(m, { water: 80, food: 60, fatigue: 90 });
  assert.deepEqual([words().Woda, words().Jedzenie, words()['Siły']], ['napojeni', 'coś by zjedli', 'wyczerpani!']);
  s.members.father.water = 0;
  assert.equal(words().Woda, 'przydałby się łyk', 'Jedna osoba nie czyni całej rodziny spragnioną');
});

runTest('Wspólne posiłki: pory, koszt, jedna premia, przedłużenie i rytm dnia', () => {
  const s = createSurvivalState();
  const inv = createInventory({ food: 12, water: 12, wood: 4, meds: 0, fuel: 0, parts: 0 });
  const father = s.members.father;
  const eat = (at, env = { isInterior: true }) => eatSharedMeal(s, inv, at, env);
  for (const m of Object.values(s.members)) Object.assign(m, { food: 50, water: 50 });
  assert.equal(eat(5).ok, false, 'O piątej jeszcze nie pora');
  assert.equal(eat(7, { isInterior: false, isDownpour: true }).ok, false, 'Nie w ulewie');
  assert.equal(eat(7).ok, true);
  assert.deepEqual([inv.food, inv.water], [11, 11]);
  assert.ok(father.food > 58 && father.water > 68, 'Posiłek syci i poi');
  assert.equal(getFamilyMoveSpeedMultiplier(s, inv, null, false), 1.1);
  assert.equal(eat(9).ok, false, 'Jedno śniadanie na dobę');
  tickSurvivalNeeds(s, 4, { isInterior: true }, null);
  const chilled = (father.warmth = 50);
  assert.equal(eat(12, { isInterior: false, coldMultiplier: 1 }).ok, true);
  assert.equal(inv.wood, 3, 'Obiad gotuje się na Opale');
  assert.ok(father.warmth > chilled, 'Obiad grzeje także w drodze');
  assert.deepEqual([father.buff, father.boost.id, father.boost.hours], [null, 'lunch', 6], 'Działa dodatek z ostatniego posiłku');
  assert.equal(cookMealByMother(s, inv, 'broth', true).ok, true);
  assert.deepEqual([father.buff.id, father.buff.hours, father.boost.id], ['heal', 10, 'lunch'], 'Premia główna działa obok dodatku');
  assert.equal(eat(18).ok, true);
  assert.ok(father.buff.id === 'heal' && father.buff.hours > 12 && father.boost.id === 'dinner', 'Kolacja przedłuża premię rosołu i daje swój dodatek');
  assert.match(restInShelter(s, inv, 'night', 0, 'usual', 21).message, /spokojny dzień/);
  assert.equal(eat(27.5).ok, true, 'Po pobudce śniadanie o każdej porze');
  assert.doesNotMatch(restInShelter(s, inv, 'night', 0, 'usual', 28).message, /spokojny dzień/, 'Nagroda raz na dobę');
  // Głodna rodzina: po posiłku nikt nie ma statusu „głodny” ani „spragniony”, po zwykłej cenie porcji
  for (const m of Object.values(s.members)) Object.assign(m, { food: 15, water: 20 });
  const before = { ...inv };
  Object.assign(inv, { food: 12, water: 12 });
  assert.equal(eat(42).ok, true);
  assert.ok(Object.values(s.members).every((m) => m.food >= 50 && m.water >= 50), 'Po posiłku nikt nie jest głodny');
  assert.deepEqual([12 - inv.food, 12 - inv.water], [4, 2]);
  Object.assign(inv, before);
  for (const m of Object.values(s.members)) Object.assign(m, { food: 15, water: 60 });
  s.members.child.food = 0;
  Object.assign(inv, { food: 2, water: 5 });
  assert.match(eat(54.9 + 24).message, /nie starczyło/);
  assert.ok(inv.food === 0 && s.members.child.food > 15, 'Przy braku zapasów najwięcej dostaje najgłodniejsza osoba');
  for (const m of Object.values(s.members)) Object.assign(m, { food: 70, water: 70 });
  s.meals = createSurvivalState().meals;
  const poor = createInventory({ food: 5, water: 0, wood: 0, meds: 0, fuel: 0, parts: 0 });
  assert.equal(eatSharedMeal(s, poor, 43, { isInterior: true }).ok, false);
  assert.equal(poor.food, 5, 'Bez Wody nie znika Jedzenie');
  poor.water = 5;
  assert.equal(eatSharedMeal(s, poor, 60, { isInterior: true }).ok, false, 'Obiad bez Opału tylko przy prądzie');
  assert.equal(eatSharedMeal(s, poor, 60, { isInterior: true, hasFire: true, powerHours: 5 }).ok, true);
});

runTest('Pory posiłków zazębiają się, a kolacja trwa do drugiej w nocy', () => {
  const meals = createSurvivalState().meals;
  const open = (hour) => MEALS.filter((meal) => !getMealWait(meal, meals, hour)).map((meal) => meal.id).join();
  assert.deepEqual([5, 7, 11.5, 14, 16.5, 22, 25.5, 26].map(open), ['', 'breakfast,hearty', 'breakfast,hearty,lunch', 'lunch', 'lunch,dinner', 'dinner', 'dinner', '']);
});

runTest('Startowa farma: inne podwórze w każdym świecie, te same rzeczy i szerokie przejścia', () => {
  const layouts = new Set();
  for (let n = 0; n < 60; n++) {
    const { props } = createRanchYard(160, 90, `farma-${n}`);
    layouts.add(props.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(' '));
    const count = (kind) => props.filter((p) => p.kind === kind).length;
    assert.deepEqual(['wreck', 'woodpile', 'tractor', 'machinery', 'generator'].map(count), [5, 3, 1, 1, 1], `farma-${n}`);
    for (const p of props) if (p.kind !== 'wreck') assert.ok(p.y - 90 < 206 - ((p.x - 160 - 327) / 177) * 44, `farma-${n}: ${p.id} za płotem`);
    props.forEach((a, i) => props.slice(i + 1).forEach((b) => {
      if (a.kind === 'crate' && b.kind === 'crate') return; // para skrzyń stoi bez szczeliny
      const gap = Math.min(...getOutline(b.collider).map(({ x, y }) => getColliderDistance(a.collider, x, y)));
      assert.ok(gap >= YARD_GAP - 0.5, `farma-${n}: ${a.id} i ${b.id}: ${gap.toFixed(1)} px`);
    }));
  }
  assert.equal(layouts.size, 60);
  assert.deepEqual(createRanchYard(160, 90, 'x').props.map((p) => p.x), createRanchYard(160, 90, 'x').props.map((p) => p.x), 'Ten sam świat, to samo podwórze');
});

runTest('„Znam już drogę”: bez lekcji, a reszta gry bez zmian', () => {
  const [flags, hunting] = [{ intro: false, firstNight: false, firstLight: false }, createHuntingState()];
  skipLessons(flags, hunting);
  assert.deepEqual([flags.intro, flags.firstNight, flags.firstLight, hunting.lesson, hunting.hasBow], [false, true, false, 'done', false]);
});

runTest('Start po zmroku: agregat w trzech ujęciach, spokojna noc i stare zapisy bez zmian', () => {
  const flags = { firstPower: false };
  const s = { hour: EVENING_START_HOUR, power: false, indoors: false, father: { x: 0, y: 190 } };
  const shots = new Set();
  let shown = 0;
  const make = () => createPowerLesson({
    film: { aim: (plan) => plan && shots.add(plan.x) }, flags, house: { x: 1, y: 1 }, getGenerator: () => ({ x: 50, y: 0 }), getFather: () => s.father,
    getGameHours: () => s.hour, isDark: () => true, isIndoors: () => s.indoors, hasPower: () => s.power, canPower: () => true, isCalm: () => true, onShow: () => shown++, onHold: () => {}
  });
  const lesson = make();
  const run = (sec) => { for (let t = 0; t < sec; t += 0.1) { lesson.update(0.1); lesson.moveCamera(0.1); } };
  run(5);
  assert.deepEqual([lesson.isActive(), lesson.isEvening()], [false, true], 'Z daleka cisza');
  s.father = { x: 0, y: 40 };
  run(20);
  assert.ok(shots.has(50) && shown === 1, 'Kamera i latarka pokazują agregat');
  assert.match(lesson.getView(false).text, /agregat/);
  s.power = true;
  run(20);
  assert.equal(lesson.isActive(), true, 'Zdanie o Paliwie czeka na ×');
  lesson.skip(true);
  assert.equal(lesson.isActive(), true);
  lesson.skip();
  run(1);
  assert.deepEqual([flags.firstPower, /do domu/.test(lesson.getView(false).text)], [true, true]);
  s.indoors = true;
  run(1);
  assert.equal(lesson.getView(false).text, '');
  flags.firstPower = false;
  Object.assign(s, { power: false, indoors: false, father: { x: 0, y: 900 } });
  make().update(0.1);
  assert.equal(flags.firstPower, true, 'Kto odszedł, temu lekcja nie przeszkadza');

  for (let seed = 1; seed < 60; seed++) {
    const w = createWeatherState(seed * 31, { startHour: EVENING_START_HOUR });
    advanceWeather(w, (31 - EVENING_START_HOUR) * 60, 1);
    assert.equal(['storm', 'rain', 'windstorm'].includes(w.type), false, `Świat ${seed}: pierwsza noc jest spokojna`);
  }
  assert.deepEqual([getStartHour({ startHour: 20.25 }), getStartHour({ gameHours: 50 }), getStartHour(undefined)], [20.25, 9, 9]);
  assert.deepEqual([getNightHours(true, 21.5), getNightHours(true, 26), getNightHours(false, 21.5)], [8, 6, 6]);
});

runTest('Gitara: scena z rozmową, a Dziecko pyta raz i dopiero później', () => {
  let done = 0;
  const p = { x: 5, y: 5 };
  const scene = createGuitarScene({ film: { aim() {} }, getPoint: () => p, toPoint: () => p, getFather: () => p, onHold() {} });
  const together = { hasGuitar: true, isAsked: false, songs: 0 };
  scene.play({ x: 40, y: 9 }, () => done++);
  scene.update(0.1);
  assert.equal(scene.getGuitar().x, 40, 'Najpierw stoi przy ścianie');
  for (let t = 0; t < 30; t += 0.1) { scene.update(0.1); scene.moveCamera(0.1); }
  assert.deepEqual([done, scene.isActive(), scene.getGuitar()], [1, false, null]);
  let asked = 0;
  for (let t = 0; t < 60; t += 1) asked += scene.isTimeToAsk(together, t > 5, 1);
  assert.equal(asked, 1);
});

runTest('Pierwszy wieczór: scena na dworze, zdanie pod dachem i tylko raz', () => {
  const flags = { firstNight: false };
  let hour = 15;
  let place = 'outdoors';
  let sheltered = 0;
  const shots = new Set();
  const lesson = createNightLesson({
    film: { aim: (plan) => shots.add(plan ? `${plan.x}` : 'wolna') }, flags, getFather: () => ({ x: 1, y: 1 }), getGameHours: () => hour,
    isClearSky: () => true, getPlace: () => place, findRoof: () => ({ x: 77, y: 5 }), onShelter: () => sheltered++, onHold: () => {}
  });
  const run = (sec) => { for (let t = 0; t < sec; t += 0.1) { lesson.update(0.1); lesson.moveCamera(0.1); } };
  run(5);
  assert.equal(lesson.isActive(), false, 'Po południu cisza');
  hour = 18.5;
  run(3);
  assert.equal(lesson.isCinematic(), true);
  run(40);
  assert.ok(shots.has('77'), 'Kamera pokazuje dach');
  assert.equal(lesson.isActive(), false);
  assert.match(lesson.getView(false).text, /dom albo szop/, 'Podpowiedź nie gaśnie sama');
  assert.equal(flags.firstNight, false, 'Lekcja kończy się dopiero pod dachem');
  place = 'shelter';
  run(5);
  hour = 42.5;
  place = 'outdoors';
  run(5);
  assert.deepEqual([sheltered, flags.firstNight, lesson.isActive()], [1, true, false]);
  assert.match(getShelterLine({ mood: 'cold', hasPower: false, hasWood: false }), /Opału nie starczy/);
  assert.equal(getNightForecast('cold', 12, false), null);
  assert.match(getNightForecast('cold', 22, false).text, /bez ognia/);
});

runTest('Panel: „spowolnieni” zawsze mają przyczynę, a pogoda opis bez liczb', () => {
  const inv = createInventory({ food: 1, water: 1, wood: 0, meds: 0, fuel: 0, parts: 0 });
  const calm = { moveSpeedMultiplier: 1, label: 'pogodnie', fogDensity: 0 };
  const march = (change, severity = calm) => {
    const s = createSurvivalState();
    change(s);
    return describeMarch(s, inv, severity, false);
  };
  assert.deepEqual(march(() => {}), { word: 'zwykłym krokiem', isLow: false, text: 'Nic was nie spowalnia.' });
  const slow = [
    [/Ulewa/, march(() => {}, { ...calm, moveSpeedMultiplier: 0.72, isDownpour: true })],
    [/Dziecko jest senne/, march((s) => { s.isChildSleepy = true; })],
    [/Matka: skręcona kostka/, march((s) => { s.members.mother.injury = { id: 'sprain', t: 5, age: 0 }; })],
    [/Brakuje zdrowia: Dziecko/, march((s) => { s.members.child.health = 30; })]
  ];
  for (const [cause, { isLow, text }] of slow) assert.ok(isLow && cause.test(text) && !/\d/.test(text), text);
  const storm = describeWeatherEffects({ ...calm, moveSpeedMultiplier: 0.72, isDownpour: true, isLowVisibility: true }, 2.6, false);
  assert.ok(/bardzo szybko.*Ulewa.*zachorować.*przeczekać/.test(storm) && !/\d/.test(storm), storm);
});

runTest('Noc na dworze: zimniej, ciężej i senne Dziecko, ale bez nagłej śmierci', () => {
  assert.deepEqual([getNightCold(1, 0, false), getNightCold(1, 1, false), getNightCold(1, 1, true), getNightCold(2.4, 1, false)], [1, 2, 1.4, 3.4]);
  assert.deepEqual([isChildSleepy(1, 22, null), isChildSleepy(0.9, 20.9, null), isChildSleepy(1, 27, 26), isChildSleepy(1, 46, 30)], [true, false, false, true]);
  const walk = (hasTorch, night) => {
    const s = createSurvivalState();
    for (let i = 0; i < 80; i++) tickSurvivalNeeds(s, 0.1, { isInterior: false, coldMultiplier: getNightCold(1, night, hasTorch), nightFatigue: getNightFatigue(night) });
    return s.members.child;
  };
  const [day, dark, lit] = [walk(false, 0), walk(false, 1), walk(true, 1)];
  assert.ok(dark.warmth < lit.warmth && lit.warmth < day.warmth && dark.fatigue > day.fatigue);
  assert.ok(dark.warmth > 25 && dark.health > 90, 'Jedna noc w marszu nikogo nie zabija');
  const s = createSurvivalState();
  s.isChildSleepy = true;
  assert.ok(getMemberQualitativeStatus(s, 'child').includes('senne') && !getMemberQualitativeStatus(s, 'father').includes('senne'));
});

runTest('Danie z garnka: w porze posiłku jest tym posiłkiem i syci głodną rodzinę', () => {
  const s = createSurvivalState();
  const inv = createInventory({ food: 20, water: 12, wood: 6, meds: 0, fuel: 0, parts: 0 });
  for (const m of Object.values(s.members)) Object.assign(m, { food: 5, water: 10 });
  assert.match(cookMealByMother(s, inv, 'broth', true, 0, 12).message, /ugotowała obiad/);
  assert.ok(Object.values(s.members).every((m) => m.food >= 50 && m.water >= 50), 'Po obiedzie nikt nie jest głodny');
  assert.equal(eatSharedMeal(s, inv, 13, { isInterior: false }).ok, false, 'Po daniu gra nie przypomina o obiedzie');
  cookMealByMother(s, inv, 'herbal', true, 0, 17);
  assert.deepEqual([s.members.child.buff.id, s.members.child.brew.id, s.meals.dinner], ['heal', 'herbal', null], 'Wywar działa obok premii i nie zajmuje pory kolacji');
  const bonuses = listBonuses(s);
  assert.deepEqual(bonuses.map((bonus) => bonus.name), ['na leczenie', 'wywar']);
  for (const { text } of bonuses) assert.ok(/sen leczy/i.test(text) && !/\d|undefined/.test(text), text);
  const fed = [true, false].map((isInterior) => {
    const t = createSurvivalState();
    eatSharedMeal(t, { ...inv }, 19, { isInterior });
    return t.members.child.boost.hours;
  });
  assert.deepEqual(fed, [10, 6], 'Posiłek pod dachem działa dłużej');
  const campfire = MEALS.find((meal) => meal.id === 'lunch').buff;
  const march = COOK_RECIPES.find((recipe) => recipe.id === 'stew').effects.buff;
  assert.ok(1 - march.fatigueRate > 1.4 * (1 - campfire.fatigueRate) && 1 - march.warmthLoss > 1.4 * (1 - campfire.warmthLoss), 'Zacierka wzmacnia marsz mocniej niż obiad z ogniska');
  const hiker = createSurvivalState();
  const bag = createInventory({ food: 5, water: 5, wood: 0, meds: 0, fuel: 0, parts: 0 });
  assert.equal(eatSharedMeal(hiker, bag, 13, { isInterior: false }, 'quickLunch').hours, 0.5, 'Szybki lunch bez Opału');
  assert.equal(hiker.members.child.boost, null, 'Szybki lunch nie daje premii');
  assert.equal(eatSharedMeal(hiker, { ...bag, wood: 3 }, 14, { isInterior: false }, 'quickLunch').ok, false, 'Lunch raz na dobę');
  assert.equal(eatSharedMeal(hiker, { ...bag, wood: 3 }, 14, { isInterior: false }, 'lunch').ok, true, 'Po lunchu dalej jest obiad');
  assert.equal(hiker.members.child.boost.hours, 6, 'Obiad w terenie działa 6 h');
  const wood = inv.wood;
  assert.doesNotMatch(cookMealByMother(s, inv, 'groats', true, 0, 14).message, /obiad/, 'Gotować można też po obiedzie');
  assert.equal(inv.wood, wood - 1);
  s.meals.wokeAt = 36;
  assert.equal(eatSharedMeal(s, inv, 36, { isInterior: false }, 'breakfast').meal, 'breakfast', 'Po późnej pobudce każdy przycisk daje swój posiłek');
  assert.equal(eatSharedMeal(s, inv, 36.8, { isInterior: false }, 'lunch').meal, 'lunch');
  s.members.mother.health = 10;
  assert.equal(cookMealByMother(s, inv, 'broth', true, 0, 60).ok, false);
});

runTest('Premie z posiłków: jedna główna z celem, skromna nie kasuje pełnej, mniejsze posiłki ją wzmacniają', () => {
  const s = createSurvivalState();
  const inv = createInventory({ food: 40, water: 40, wood: 40, meds: 0, fuel: 0, parts: 0 });
  const { child } = s.members;
  const cook = (id, at = 2) => assert.equal(cookMealByMother(s, inv, id, true, 0, at).ok, true, id);
  const keys = (buff) => Object.keys(buff).filter((key) => !['id', 'label'].includes(key));
  const dishes = COOK_RECIPES.filter((recipe) => recipe.modest);
  assert.equal(new Set(dishes.flatMap(({ effects }) => keys(effects.buff))).size, dishes.flatMap(({ effects }) => keys(effects.buff)).length, 'Każde danie pomaga w czymś innym');
  for (const { id, cost, hours, effects, modest } of dishes) {
    assert.deepEqual(keys(modest.effects.buff), keys(effects.buff), id);
    assert.ok(modest.cost.food < cost.food && modest.hours < hours && modest.effects.food < effects.food, id);
    for (const key of keys(effects.buff)) {
      const base = ['healthRegen', 'restMorale'].includes(key) ? 0 : 1;
      const share = (modest.effects.buff[key] - base) / (effects.buff[key] - base);
      assert.ok(share >= 0.45 && share <= 0.6, `${id} ${key}: ${share}`);
    }
  }
  cook('stew_small');
  assert.deepEqual([child.buff.id, child.buff.hours], ['march_small', 6]);
  cook('groats');
  assert.deepEqual([child.buff.id, child.buff.hours], ['rest', 10], 'Nowe danie zastępuje skromne');
  cook('broth_small');
  assert.ok(child.buff.id === 'rest' && child.buff.hours > 11, 'Skromne nie kasuje pełnego, tylko je przedłuża');
  cook('stew');
  assert.equal(child.buff.id, 'march');
  assert.match(describeMainPremium(s, true), /na marsz.*zastąpi/);

  const eat = (at, id, isInterior = true) => assert.equal(eatSharedMeal(s, inv, at, { isInterior }, id).ok, true, id);
  eat(7, 'hearty');
  assert.equal(eatSharedMeal(s, inv, 8, { isInterior: true }, 'breakfast').ok, false, 'Jedno z dwóch śniadań');
  assert.deepEqual([child.buff.id, child.boost.id], ['march', 'hearty']);
  const before = child.boost.hours;
  eat(13, 'lunch', false);
  assert.ok(child.boost.id === 'hearty' && child.boost.hours > before, 'Obiad przedłuża obfite śniadanie');
  const texts = listBonuses(s);
  assert.deepEqual(texts.map(({ title }) => title), ['Premia', 'Dodatek']);
  assert.match(texts[1].text, /mróz, upał/);
  for (const { text } of texts) assert.ok(!/\d|undefined/.test(text), text);
  for (let day = 2, at = 31; day < 5; day++, at += 24) eat(at, 'breakfast');
  assert.ok(child.buff === null || child.buff.hours <= 16, 'Premii nie da się przedłużać bez końca');

  // „Zahartowani”: mniej marzną i mniej piją w upale; rosół skraca uraz
  const walk = (boost, env) => {
    const t = createSurvivalState();
    for (const m of Object.values(t.members)) m.boost = boost && { ...boost, hours: 9 };
    tickSurvivalNeeds(t, 3, { isInterior: false, coldMultiplier: 1, ...env }, null);
    return t;
  };
  const { buff: hearty } = MEALS.find((meal) => meal.id === 'hearty');
  assert.ok(walk(hearty, { coldMultiplier: 2 }).members.child.warmth > walk(null, { coldMultiplier: 2 }).members.child.warmth + 3);
  const [hard, soft] = [walk(hearty, { heat: 'sun' }), walk(null, { heat: 'sun' })];
  assert.ok(hard.members.child.water > soft.members.child.water && hard.heat.exposure < soft.heat.exposure);
  const heal = (buff) => {
    const m = { injury: { id: 'hail', t: 20, age: 0, infected: false }, buff };
    tickInjury(m, 5, true);
    return 20 - m.injury.t;
  };
  assert.ok(heal(dishes.find(({ id }) => id === 'broth').effects.buff) > heal(null) * 1.3);

  const old = createSurvivalState();
  old.members.child.buff = { id: 'dinner', label: 'Ciepły wieczór', hours: 5, restEfficiency: 1.15 };
  const loaded = splitPremiums(old.members.child);
  assert.deepEqual([loaded.buff, loaded.boost.id], [null, 'dinner'], 'Starszy zapis');
});

runTest('Śnieg: po śnieżycy przeczekanej pod dachem, woda z topienia kosztuje opał', () => {
  const survival = createSurvivalState();
  const cycle = { decayFloodLevel: 0, frontType: 'snow', frontIntensity: 0.6, frontStartHours: 60, frontEndHours: 70 };
  const at = (gameHours, current = cycle) => ({ gameHours, _cycle: current });
  assert.equal(tryStartCondition(survival, at(61), null), false, 'Dopiero zaczęło sypać');
  assert.equal(tryStartCondition(survival, at(66, { ...cycle, frontIntensity: 0.4 }), null), false, 'Słaby śnieg nic nie zmienia');
  assert.ok(tryStartCondition(survival, at(66), null));
  assert.equal(survival.worldCondition.type, 'snow');
  assert.equal(survival.worldCondition.endsAt, 66 + SNOW.minHours + SNOW.extraHours * 0.6);
  assert.equal(getConditionLevel(survival.worldCondition, 'snow', 66), CONDITION.maxLevel);
  assert.equal(getConditionLevel(survival.worldCondition, 'flooded', 66), 0, 'Jedna odmiana naraz');
  assert.deepEqual(sanitizeWorldCondition(survival.worldCondition), survival.worldCondition);

  const bag = createInventory({ food: 0, water: 0, wood: 1, meds: 0, fuel: 0, parts: 0 });
  assert.ok(meltSnow(survival, bag).ok);
  assert.deepEqual([bag.water, bag.wood], [2, 0]);
  assert.equal(meltSnow(survival, bag).ok, false, 'Bez opału nie ma na czym');
  assert.ok(meltSnow(survival, bag, 5).ok, 'W domu z prądem bez opału');
});

runTest('Tempo marszu: szosa, droga boczna, podwórko, pole, las', () => {
  const y = -3000;
  const road = getGlobalMainRoadX(y);
  assert.equal(getTerrainSpeed(road, y), TERRAIN_SPEED.asphalt);
  assert.equal(getTerrainSpeed(road + 300, y, 5), TERRAIN_SPEED.dirt);
  assert.equal(getTerrainSpeed(480, 480), 1, 'Podwórko rancza');
  const offRoad = new Set();
  for (let row = 0; row < 8; row++) {
    const at = y - row * 900;
    for (let x = 200; x < 6000; x += 100) offRoad.add(getTerrainSpeed(getGlobalMainRoadX(at) + x, at));
  }
  for (const speed of [TERRAIN_SPEED.forest, TERRAIN_SPEED.field]) assert.ok(offRoad.has(speed), 'Poza drogą pole i las');
  assert.ok(Math.max(...offRoad) <= TERRAIN_SPEED.field, 'Nigdzie poza drogą nie idzie się szybciej niż polem');
});

runTest('W2.4b: budynki i rekwizyty na farmach i we wsiach nie zachodzą na siebie', () => {
  let houses = 0;
  for (let cy = -60; cy < 60; cy++) {
    const cx = Math.floor(getGlobalMainRoadX(cy * WORLD_CONFIG.chunkH + 270) / WORLD_CONFIG.chunkW);
    const { buildings, props } = buildChunkData(cx, cy, WORLD_CONFIG);
    for (const b of buildings) {
      if (!b.entryZone) continue;
      houses++;
      const own = getBuildingColliders([b]);
      const hits = (x, y, r) => {
        const p = resolveCollision(x, y, r, own);
        return Math.hypot(p.x - x, p.y - y) > 0.1;
      };
      for (const p of props) assert.ok(!hits(p.x, p.y, 1), `${p.id} stoi w ${b.id}`);
      for (const o of buildings) {
        if (o === b) continue;
        const hw = (o.w || o.r * 2) / 2;
        const hd = (o.d || o.r * 2) / 2;
        for (const [lx, ly] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0], [0, hd], [0, -hd]]) {
          const ca = Math.cos(o.angle || 0);
          const sa = Math.sin(o.angle || 0);
          assert.ok(!hits(o.x + lx * ca - ly * sa, o.y + lx * sa + ly * ca, 0.5), `${o.id} wchodzi w ${b.id}`);
        }
      }
      // Wejście wolne od rekwizytów i sąsiednich budynków
      const ey = b.d / 2 + 7;
      const ex = b.door.offsetX;
      const ca = Math.cos(b.angle);
      const sa = Math.sin(b.angle);
      const sx = b.x + ex * ca - ey * sa;
      const sy = b.y + ex * sa + ey * ca;
      const all = getBuildingColliders(buildings).concat(props.map((p) => p.collider).filter(Boolean));
      const free = resolveCollision(sx, sy, 1.5, all);
      assert.ok(Math.hypot(free.x - sx, free.y - sy) < 3, `Zastawione wejście: ${b.id}`);
    }
  }
  assert.ok(houses > 15, `Za mało domów do sprawdzenia: ${houses}`);
});

runTest('v0.5.34: zagrożenia w lesie — szanse, limity, ostrzeżenie, urazy i leczenie', () => {
  const calm = { onPath: false, isDark: false, isFoggy: false, isRaining: false, isSnowy: false, isWetGround: false, windSpeed: 8 };
  assert.equal(hazardChance(calm), 0.012);
  assert.ok(hazardChance({ ...calm, onPath: true }) < 0.004, 'Ścieżka jest dużo bezpieczniejsza');
  assert.equal(hazardChance({ ...calm, isDark: true, isRaining: true, isSnowy: true }), 0.032, 'Limit po zsumowaniu');

  // 60 dób po 50 minut marszu nocą w burzy: nigdy więcej niż 2 urazy i 1 ciężki na dobę
  const state = createSurvivalState();
  let step32 = 77;
  const rng = () => (step32 = (step32 * 1664525 + 1013904223) >>> 0) / 4294967296;
  const storm = { ...calm, isDark: true, isRaining: true, isWetGround: true, windSpeed: 28 };
  const kinds = new Set();
  let total = 0;
  for (let day = 0; day < 60; day++) {
    let injuries = 0;
    let severe = 0;
    for (let minute = 0; minute < 300; minute++) {
      const at = day * 24 + 6 + minute / 60;
      const threat = rollForestHazard(storm, state, at, rng);
      if (!threat) continue;
      kinds.add(threat.hazard.id);
      applyHazard(state, threat, at, rng);
      if (threat.hazard.id !== 'lost') injuries++;
      if (threat.hazard.isSevere) severe++;
      for (const m of Object.values(state.members)) Object.assign(m, { injury: null, health: 100 });
    }
    assert.ok(injuries <= 2 && severe <= 1, `Doba ${day}: ${injuries} urazów, ${severe} ciężkich`);
    total += injuries;
  }
  assert.equal(kinds.size, FOREST_HAZARDS.length, 'Zdarzają się wszystkie zagrożenia');
  assert.ok(total > 60);
  for (let i = 0; i < 5000; i++) {
    const threat = rollForestHazard(calm, { ...state, forestHazards: { day: -1, injuries: 0, severe: 0, calmUntil: 0, lostUntil: 0 } }, 12, rng);
    if (threat) assert.ok(['sprain', 'cut', 'tick'].includes(threat.hazard.id), `W ładny dzień: ${threat.hazard.id}`);
  }

  // Ostrzeżenie: marsz dalej kończy się urazem, ale nie wcześniej niż po 3 s; postój albo ścieżka ratuje
  const step = { dt: 0.1, movedPx: 4, onPath: false, inForest: true, isDark: false };
  const threat = { hazard: FOREST_HAZARDS[0], role: 'father' };
  const march = createWarning(threat, false);
  let frames = 1;
  while (!stepWarning(march, step)) frames++;
  assert.ok(frames >= 30 && frames < 40, `Czas na reakcję: ${frames / 10} s`);
  assert.equal(stepWarning(createWarning(threat, false), { ...step, onPath: true }), 'avoided');
  const stand = createWarning(threat, false);
  frames = 1;
  while (!stepWarning(stand, { ...step, movedPx: 0 })) frames++;
  assert.ok(frames <= 11, 'Wystarczy stanąć na chwilę');

  // Najgorszy uraz u wszystkich nie zabija, nie zatrzymuje marszu i goi się przez odpoczynek
  const hurt = createSurvivalState();
  const bag = createInventory();
  const base = getCarryStatus(hurt, bag).capacity;
  for (const role of ['father', 'mother', 'child']) {
    hurt.members[role].health = 10;
    applyHazard(hurt, { hazard: FOREST_HAZARDS.find((h) => h.id === 'branch'), role }, 12, rng);
    assert.ok(hurt.members[role].health >= 1);
  }
  assert.ok(getFamilyMoveSpeedMultiplier(hurt, bag) >= 0.48);
  assert.ok(getCarryStatus(hurt, bag).capacity < base * 0.25);
  assert.ok(getMemberQualitativeStatus(hurt, 'mother').includes('mocno potłuczona'));
  assert.equal(getFamilyStatus(hurt).cause.length > 0, true);
  bag.meds = 1;
  assert.ok(useMedsOnFamily(hurt, bag, 'father').ok);
  assert.ok(hurt.members.father.injury.t <= 18, 'Leki skracają ciężki uraz');
  for (let i = 0; i < 3; i++) tickSurvivalNeeds(hurt, 6, { isInterior: true, sleeping: true, hasFire: true, coldMultiplier: 0.3 }, null);
  assert.ok(Object.values(hurt.members).every((m) => m.injury === null), 'Trzy noclegi leczą bez leków');

  // Zakażona rana przechodzi w chorobę po 12 h, kleszcza usuwa postój
  const sick = createSurvivalState();
  sick.members.child.injury = { id: 'cut', t: 30, age: 0, infected: true };
  sick.members.mother.injury = { id: 'tick', t: 12, age: 0, infected: true };
  tickSurvivalNeeds(sick, 1, { sleeping: true }, null);
  assert.equal(sick.members.mother.injury, null, 'Postój usuwa kleszcza');
  tickSurvivalNeeds(sick, 11, { isInterior: true }, null);
  assert.equal(sick.members.child.illness.stage, 'prodrome');
  assert.deepEqual(sick.injuryNews.map((n) => n.change), ['tickRemoved', 'infected']);
  for (const news of sick.injuryNews) assert.ok(getInjuryLine(news).text);
});

runTest('Scenariusze testowe: numer wyznacza wszystko, miejsce stoi na suchym', () => {
  assert.equal(parseScenarioNumber('0123'), null);
  assert.equal(parseScenarioNumber('4821'), 4821);
  const before = WORLD_CONFIG.seed;
  const seen = new Set();
  for (let number = 1000; number < 1040; number++) {
    setActiveWorldSeed(getScenarioSeed(number));
    const scenario = createScenario(number);
    assert.equal(getActiveScenario(), number);
    assert.deepEqual(createScenario(number), scenario, 'Ten sam numer, ten sam scenariusz');
    assert.ok(!getWaterAt(WORLD_CONFIG.seed, scenario.x, scenario.y).isWater || scenario.text.startsWith('szosa'), scenario.text);
    seen.add(scenario.text.split(',')[0]);
  }
  setActiveWorldSeed(before);
  assert.equal(seen.size, 5, `Miejsca: ${[...seen]}`);
});

runTest('Światło z okien: rano w lewo, wieczorem w prawo, nocą księżyc', () => {
  const [morning, noon, evening, moon] = [7, 13, 19, 25].map((h) => getWindowLight(h));
  assert.ok(morning.slant < 0 && evening.slant > 0 && Math.abs(noon.slant) < 0.1);
  assert.ok(morning.reach > noon.reach && !noon.isMoon && moon.isMoon);
  assert.equal(getWindowLight(20.7), null, 'Po zachodzie, przed księżycem');
  assert.ok(getWindowLight(13, 0.2).alpha < noon.alpha / 2, 'Chmury gaszą plamę');
});

runTest('Pytania Dziecka: teksty, rytm i kolejność tajemnicy', () => {
  for (const { id, lines } of ALL_TALKS) {
    assert.ok(lines.length >= 2 && lines.length <= 4 && lines[0].speakerRole === 'child', id);
    for (const { text, speakerRole } of lines) assert.ok(text.length <= 60 && speakerRole, `${id}: ${text}`);
  }
  assert.equal(new Set(ALL_TALKS.map((t) => t.id)).size, ALL_TALKS.length);
  const context = { mode: 'walk', seed: 7, tags: ['snow'], morale: 60, isCrisis: false };
  let state = createChildTalkState();
  assert.equal(pickChildTalk(state, { ...context, gameHours: 10, isCrisis: true }), null);
  assert.equal(pickChildTalk(state, { ...context, gameHours: 10 }).id, 'snow', 'Najpierw to, co widać');
  assert.equal(pickChildTalk(state, { ...context, gameHours: 12 }), null, 'Za wcześnie');
  const mysteries = [];
  const ids = [];
  for (let day = 1; day <= 30; day++) {
    for (const hour of [8, 13, 18, 23]) {
      const talk = pickChildTalk(state, { ...context, mode: 'scene', gameHours: day * 24 + hour, isIntimate: hour >= 18 });
      if (talk) (talk.id.startsWith('mystery') ? mysteries : ids).push(talk.id);
      state = sanitizeChildTalk(JSON.parse(JSON.stringify(state)));
    }
  }
  assert.deepEqual(mysteries, Array.from({ length: 10 }, (_, i) => `mystery${i + 1}`));
  assert.ok(new Set(ids.slice(0, 15)).size === 15, 'Bez powtórek na początku');
});

runTest('Słońce: cień obchodzi dom od zachodu na wschód, blednie pod chmurami i znika w nocy', () => {
  const hours = Array.from({ length: 29 }, (_, i) => 6 + i * 0.5);
  const sun = hours.map((h) => getSunShadow(h));
  for (let i = 1; i < sun.length; i++) assert.ok(sun[i].x > sun[i - 1].x && sun[i].x - sun[i - 1].x < 0.25, `skok o ${hours[i]}`);
  assert.ok(sun[0].x < -1.5 && Math.abs(getSunShadow(13).x) < 0.01 && sun.at(-1).x > 1.5);
  assert.ok(getSunShadow(13, 0.2).alpha < getSunShadow(13).alpha / 4);
  assert.equal(getSunShadow(23), null);
  assert.equal(getSunShadow(24 + 4), null);
  for (let h = 0; h < 24; h += 0.1) {
    const [a, b] = [getDayTint(h), getDayTint(h + 0.1)];
    assert.ok(a.every((v, i) => v >= 140 && v <= 255 && Math.abs(v - b[i]) <= 9), `barwa o ${h.toFixed(1)}: ${a} ${b}`);
  }
  assert.ok(getDayTint(18.5)[2] < getDayTint(18.5)[0] - 40, 'Złota godzina jest ciepła');
});

runTest('Znaki natury: rosa o świcie, świetliki po zmierzchu, nic w deszczu i na śniegu', () => {
  const calm = { clarity: 1, windSpeed: 8 };
  const at = (gameHours, more) => getNatureSigns({ ...calm, gameHours, ...more });
  assert.ok(at(30.5).dew > 0.5 && at(30).mist > 0.5 && at(22).fireflies > 0.5);
  assert.deepEqual(at(13), { dew: 0, mist: 0, fireflies: 0 });
  for (const more of [{ rain: 0.5 }, { snow: 0.5 }, { isSnowy: true }]) for (const h of [6.5, 22]) assert.deepEqual(at(h, more), { dew: 0, mist: 0, fireflies: 0 });
});

runTest('Polowanie: celność, wprawa, zmęczenie, leżąca sarna i stały los', () => {
  const clear = { isRain: false, isMurky: false };
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} zamiast ${b}`);
  near(getHitChance(0, 120, clear), 0.4);
  near(getHitChance(0, 400, { isRain: false, isMurky: true }), 0.1);
  near(getHitChance(20, 120, clear), 0.55);
  assert.equal(getHuntingSkill(6).food, 3);
  const shot = { seed: 9, tries: 4, distance: 200, weather: clear };
  assert.deepEqual(resolveHunt(shot), resolveHunt(shot), 'Wczytanie gry nie zmienia losu');
  let hits = 0;
  for (let seed = 1; seed <= 2000; seed++) hits += resolveHunt({ ...shot, seed: seed * 7919 }).isHit ? 1 : 0;
  assert.ok(Math.abs(hits / 2000 - 0.35) < 0.04, `trafień: ${hits}`);
  const father = { health: 80, fatigue: 20, illness: { stage: 'none' } };
  const hunting = { ...createHuntingState(), hasBow: true, tries: 1, lesson: 'done', carcasses: [{ x: 10, y: 20, facing: 1, food: 2, at: 10 }] };
  assert.ok(getHuntObstacle(hunting, father, 1), 'Nie po ciemku');
  assert.equal(getHuntObstacle(hunting, father, 0), null);
  let [shots, tired] = [0, { ...father, fatigue: 10 }];
  while (!getHuntObstacle(hunting, tired, 0)) {
    tired.fatigue += resolveHunt(shot).fatigue;
    shots++;
  }
  assert.ok(shots >= 3 && shots <= 4, `Wypoczęty Ojciec: ${shots} próby, potem odpoczynek`);
  assert.equal(getHuntObstacle({ ...hunting, lesson: 'waiting' }, tired, 0), null, 'Lekcja nie czeka na pełne siły');
  assert.ok(getCarcassInReach(hunting, 12, 20, 30) && !getCarcassInReach(hunting, 12, 60, 30), 'Zbiera się z bliska');
  assert.equal(getCarcasses(hunting, 34).length, 0, 'Po dobie sarny już nie ma');
  assert.deepEqual(sanitizeHunting(JSON.parse(JSON.stringify(hunting))), hunting);
  assert.deepEqual(sanitizeHunting(undefined), createHuntingState());
  assert.ok(resolveHunt({ ...shot, tries: 0, distance: 400, isSure: true }).isHit, 'Pierwszy strzał w lekcji trafia');
  assert.equal(sanitizeHunting({ hasBow: true, tries: 3 }).lesson, 'done');
  // Łuk: auto albo szopa w drodze, nigdy na ranczu
  assert.ok(isBowPlace({ kind: 'shed', id: 'poi_1' }) && isBowPlace({ kind: 'wreck', id: 'poi_2' }));
  assert.ok(!isBowPlace({ kind: 'crate_pile', id: 'poi_4' }) && !isBowPlace({ kind: 'container', id: 'poi_5' }), 'Łuk tylko w aucie albo szopie');
  assert.ok(!isBowPlace({ kind: 'wreck', id: 'ranch_wreck_1' }) && !isBowPlace({ kind: 'silo', id: 'poi_3' }));
});

runTest('Łom wygina się po 8 użyciach, ale zawsze działa, a odgruzowanie wymaga sił', () => {
  const crowbar = createCrowbar();
  for (let i = 1; i <= 8; i++) assert.equal(wearCrowbar(crowbar), i === 8);
  assert.ok(isCrowbarBent(crowbar) && !wearCrowbar(crowbar));
  const [straight, bent] = [false, true].map((isBent) => getBlockerOptions('shed', { isBent })[0]);
  assert.deepEqual([straight.minutes, straight.fatigue, bent.minutes, bent.fatigue, bent.failChance], [15, 10, 23, 15, 0]);
  assert.deepEqual(sanitizeCrowbar(undefined), createCrowbar());
  const members = { father: { fatigue: 75 }, mother: { fatigue: 0 } };
  assert.equal(getClearing(members, createCrowbar()).obstacle, null);
  assert.ok(getClearing(members, crowbar).obstacle);
  const state = createSurvivalState();
  state.crowbar = crowbar;
  assert.ok(!straightenCrowbar(state, { parts: 0 }).ok && straightenCrowbar(state, { parts: 1 }).ok && !isCrowbarBent(state.crowbar));
});

runTest('Zmienny los: średnio jak w zasadach, w widełkach, troska pomaga, wczytanie go nie zmienia', () => {
  const body = (extra) => ({ food: 80, water: 80, warmth: 80, fatigue: 50, ...extra });
  const tire = (member, key) => {
    const before = member.fatigue;
    const note = addStrain(member, 'father', 10, key);
    return { gain: member.fatigue - before, note };
  };
  const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  let hours = 12;
  try {
    setBodyClock(1234, () => hours);
    const sample = (extra) => Array.from({ length: 400 }, (_, i) => tire(body(extra), `drzewo:${i}`).gain);
    const usual = sample();
    assert.ok(Math.min(...usual) >= 6.6 && Math.max(...usual) <= 13.4 && Math.abs(average(usual) - 10) < 0.4, `Średnio ${average(usual)}`);
    assert.ok(average(sample({ fatigue: 20, buff: {} })) < 9 && average(sample({ food: 20, water: 20, warmth: 20 })) > 10.9);
    assert.equal(tire(body(), 'x').gain, tire(body(), 'x').gain);
    for (const note of Array.from({ length: 60 }, (_, i) => tire(body(), i + 'n').note)) assert.ok(!/\d/.test(note));
    const days = Array.from({ length: 400 }, (_, i) => {
      hours = i * 8;
      return getNeedFactor(body(), 'child', 'food');
    });
    assert.ok(Math.min(...days) >= 0.75 && Math.max(...days) <= 1.25 && Math.abs(average(days) - 1) < 0.03);
  } finally {
    setBodyClock(0, null);
  }
  for (const level of ['1', '2', '-1', 'shed']) for (const o of getBlockerOptions(level, { axeUsable: true, parts: 2 })) assert.ok(!o.label.includes('zmęczenie'), o.label);
});

runTest('Sklepik: półki, lada i zaplecze zamiast domowych mebli', () => {
  const home = new Set(['sofa', 'tv_crt', 'wall_unit', 'double_bed', 'child_bed', 'bathtub', 'armchair']);
  const layouts = new Set();
  for (let i = 0; i < 80; i++) {
    const shape = createHouseShape((k) => (seedToUint32(`sklep-${i}-${k}`) % 9973) / 9973);
    const interior = enterInterior(createLocationState('sklep'), `s${i}`, 0, 0, 0, { id: `s${i}`, name: 'Stary sklepik', ...shape, use: 'shop', levels: {} });
    const floor = getActiveFloor(interior);
    assert.equal(floor.variantId, GENERATED_VARIANT_ID);
    assert.deepEqual(floor.rooms.map((r) => r.id).sort(), ['shop', 'storeroom']);
    assert.ok(validateInteriorReachability(floor).ok, `Sklep ${i}`);
    const kinds = floor.furniture.map((f) => f.kind);
    assert.ok(!kinds.some((k) => home.has(k)) && ['shop_counter', 'shop_gondola', 'shop_rack'].every((k) => kinds.includes(k)), `Sklep ${i}: ${kinds}`);
    layouts.add(kinds.length + floor.furniture.map((f) => `${f.x},${f.y}`).join());
  }
  assert.equal(layouts.size, 80);
});

runTest('Samouczek: jedna podpowiedź naraz, czeka na ×, wraca raz, a zrobione znika', () => {
  for (const tip of TIPS) for (const device of ['touch', 'pad']) assert.doesNotMatch(getTipText(tip, device), /Tab|WSAD|\bF\b|undefined|—/, tip.id);
  let state = createTutorialState();
  const t = createTutorial(() => state);
  const facts = { panel: null, idleSec: 3, hasMoved: false, isIndoors: true, isBlind: true };
  const run = (sec, isCalm = true) => { for (let i = 0; i < sec; i++) t.update(1, facts, isCalm); };
  run(5, false);
  assert.equal(t.getActive(), null, 'Nie przerywa scen');
  run(300);
  assert.equal(t.getActive().id, 'walk', 'Czeka na gracza');
  facts.hasMoved = true;
  run(1);
  assert.deepEqual([t.getActive(), state.known], [null, ['walk']]);
  run(6);
  assert.equal(t.getActive().id, 'light');
  t.close();
  run(6);
  assert.equal(t.getActive().id, 'panel', 'Zamknięta ustępuje następnej');
  facts.panel = 'family';
  run(1);
  assert.deepEqual([t.getActive(), state.known.includes('panel')], [null, true], 'Otwarty panel to odrobiona lekcja');
  facts.panel = null;
  run(100);
  assert.equal(t.getActive().id, 'light', 'Wraca raz');
  t.close();
  run(300);
  assert.equal(t.getActive(), null, 'Dwa razy zamknięta już nie wraca');
  t.ask('axe');
  run(6);
  assert.equal(t.getActive().id, 'axe');
  state = { ...state, isOff: true };
  run(1);
  assert.equal(t.getActive(), null, '„Znam już drogę”');
  assert.equal(sanitizeTutorial(undefined).isOff, true, 'Stary zapis bez samouczka');
  assert.deepEqual(sanitizeTutorial({ known: ['walk', 'x'], closes: { light: 9, y: 1 } }), { isOff: false, known: ['walk'], closes: { light: 2 } });
});

runTest('Rodzina nie mówi o klawiszach, a kwestia czeka na zamknięcie', () => {
  const talk = createDialogueState();
  queueDialogue(talk, { text: 'drobna uwaga', isBrief: true });
  updateDialogue(talk, 90);
  assert.equal(talk.active.text, 'drobna uwaga', 'Kwestia czeka na zamknięcie');
  queueDialogue(talk, { text: 'ważne' });
  assert.deepEqual([talk.active.text, talk.queue.length], ['ważne', 0], 'Drobna uwaga nie wraca ze stosu');
  for (const file of ['js/game.js', 'js/interactions.js']) assert.doesNotMatch(fs.readFileSync(path.join(ROOT_DIR, file), 'utf8'), /text: ['`][^'`]*(\[[A-Z][a-z]*\]|WSAD)/, file);
});

runTest('Zdania pasują do miejsca: szopa bez okien, prąd bez ognia, pod dachem sucho, jagody nie na śniegu', () => {
  const scenes = (options) => Array.from({ length: 48 }, (_, i) => getSentences({ from: i / 4, to: i / 4 + 6, dish: 'broth', meal: 'lunch', ...options })).flat().join(' ');
  for (const { id } of COOK_RECIPES) assert.doesNotMatch(scenes({ kind: 'cook', dish: id, place: 'interior', isWarm: true }), /undefined/, `Scena zna danie ${id}`);
  for (const { id } of [...MEALS, { id: 'quickLunch' }]) for (const isWarm of [true, false]) assert.doesNotMatch(scenes({ kind: 'meal', meal: id, place: 'exterior', isWarm }), /undefined/, `Scena zna posiłek ${id}`);
  for (const kind of ['sleep', 'stop', 'cook']) for (const isMild of [false, kind === 'sleep']) assert.doesNotMatch(scenes({ kind, isMild, isWarm: !isMild, place: 'shed' }), /okn|domu/, kind);
  for (const kind of ['sleep', 'cook']) assert.doesNotMatch(scenes({ kind, isWarm: true, isPowered: true, place: 'interior' }), /ogni/, kind);
  for (let frontIndex = 1; frontIndex < 40; frontIndex++) {
    for (const type of ['rain', 'storm', 'windstorm', 'snow']) {
      const line = getMotherWeatherLine({ weatherSeed: 7, frontIndex, phase: 'FRONT_ACTIVE', type, gameHours: 50 }, 1, true);
      assert.doesNotMatch(line, /Przemokniemy|Szukajmy|oczy/);
    }
  }
  assert.ok(!ROAD_EVENTS.find((e) => e.id === 'berries').when({ isSnowy: true }));
});

runTest('Przeszukiwanie na dworze: tekst pasuje do rzeczy, a dorośli mają powód, żeby dostać mniej', () => {
  const props = [];
  for (let cx = -12; cx <= 12; cx++) for (let cy = -12; cy <= 12; cy++) props.push(...buildChunkData(cx, cy, WORLD_CONFIG).props.filter((p) => p.searchKind));
  const places = new Set(props.map(getSearchPlace));
  for (const place of ['car', 'truck', 'crates', 'container']) assert.ok(places.has(place), place);
  for (const place of [...places, 'shed', 'silo', 'tractor']) {
    const { title, text, options } = SEARCH_EVENTS[place];
    for (const { role } of options) {
      const scene = getSearchScene(place, role);
      const [{ speakerRole, text: comment }] = scene.after.lines;
      assert.ok(scene.after.isHeld && speakerRole === 'mother' && comment.length > 15 && !/[Dd]zieck/.test(comment), `${place} ${role}`);
    }
    assert.ok(title && /Dzieck/.test(text), `${place}: czemu Dziecko`);
    assert.ok(options.every((o) => o.label && o.result), place);
    const kind = props.find((p) => getSearchPlace(p) === place)?.searchKind ?? place;
    for (let i = 0; i < 40; i++) {
      const res = rollExteriorSearch(kind, `p${i}`, i, null, false, place);
      assert.ok(res.outcome === 'event' ? res.event === SEARCH_EVENTS[place] : res.flavor.length > 5, place);
    }
  }
});

runTest('Szopy tylko dla Dziecka: rancho otwarte, pierwsza uczy bez śmierci, zapis pamięta lekcje', () => {
  const shed = { id: 'poi_shed_1_1', shelterOnly: true };
  assert.ok(isShedJammed(shed, 119) && !isShedJammed(shed, 120) && !isShedJammed({ ...shed, id: 'ranch_barn' }, 0) && !isShedJammed({ id: 'poi_house' }, 0));
  for (let seed = 0; seed < 300; seed++) {
    const first = createJammedGap(mulberry32(seed), true);
    assert.deepEqual([first.worry, resolveGap(first, { warmth: 5, fatigue: 95 })], [true, 'scratch']);
    const next = createJammedGap(mulberry32(seed), false);
    assert.ok(next.resource !== 'meds' && (next.worry || resolveGap(next, null) !== 'death'));
  }
  assert.deepEqual(sanitizeCrawls(undefined), createCrawlState());
  assert.deepEqual(sanitizeCrawls({ car: true, shedId: 'poi_1' }), { car: true, shedId: 'poi_1' });
});

runTest('Zaryglowane szopy: część otwiera łom, rancho otwarte, w środku nigdy pusto', () => {
  const shed = { id: 'poi_shed_1_1', shelterOnly: true };
  assert.ok(isShedLocked(shed, 399) && !isShedLocked(shed, 400));
  assert.ok(!isShedLocked({ ...shed, id: 'ranch_barn' }, 0) && !isShedLocked({ id: 'poi_house' }, 0));
  for (const option of getBlockerOptions('shed')) assert.ok(resolveBlocker('shed', option, () => 0).ok);
  for (let i = 0; i < 200; i++) {
    const res = rollExteriorSearch('shed', `s${i}`, i, null, true);
    assert.ok(res.outcome === 'event' || res.amount === 2 || res.resource === 'fuel');
  }
});

runTest('Pogoda w nocy: ciepła noc bez Opału, rzadkie załamania i ogień po przebudzeniu', () => {
  const count = { mild: 0, front: 0, cold: 0, broken: 0 };
  for (let seed = 1; seed < 150; seed++) {
    const weather = createWeatherState(seed * 977);
    advanceWeather(weather, 60 * 12);
    for (let day = 0; day < 20; day++, advanceWeather(weather, 60 * 24)) {
      const sign = getNightSign(weather, false);
      count[sign.mood]++;
      assert.equal(getNightSign(weather, true).mood, 'cold', 'Na śniegu nie ma ciepłej nocy');
      if (!sign.breaksIn) continue;
      count.broken++;
      assert.ok(sign.mood === 'mild' && sign.breaksIn >= 1 && sign.breaksIn < 6 && NIGHT_BREAKS[weather.nextFront.type]);
    }
  }
  const share = count.broken / count.mild;
  assert.ok(count.mild > 250 && share > 0.05 && share < 0.25, JSON.stringify(count));
  assert.ok(getEveningLine('mild', 21) && getEveningLine('front', 26) && !getEveningLine('cold', 12));
  assert.equal(getEveningLine('mild', 21), getEveningLine('mild', 27), 'Zdanie nie zmienia się w ciągu nocy');

  const sleep = (mode, wakeWood = null) => {
    const s = createSurvivalState();
    for (const m of Object.values(s.members)) Object.assign(m, { fatigue: 90, health: 50, warmth: 60 });
    const inv = createInventory({ food: 0, water: 0, wood: 2, meds: 0, fuel: 0, parts: 0 });
    return { ...restInShelter(s, inv, mode, 0, 'snowy', 22, wakeWood), wood: inv.wood, ...s.members.child };
  };
  const [mild, cold, woken] = [sleep('mild'), sleep('cold'), sleep('night', WAKE_WOOD)];
  assert.deepEqual([mild.ok, mild.wood, woken.ok, woken.wood], [true, 2, true, 0]);
  assert.ok(mild.fatigue < cold.fatigue - 30 && mild.health > cold.health && woken.warmth > cold.warmth);
});

runTest('Meble stoją frontem do pokoju, a bałagan jest tylko po dawnych gościach', () => {
  const house = createRanchBuildings(160, 90, 0).find((b) => b.id === 'ranch_main_house');
  const sides = { down: 0, up: 0, left: 0, right: 0 };
  for (let i = 0; i < 40; i++) {
    const interior = enterInterior(createLocationState(hashLocationSeed(`meble-${i}`, 7)), house.id, 0, 0, 0, house);
    for (const floor of Object.values(interior.floors)) {
      for (const f of floor.furniture) {
        if (f.kind === 'chair') continue;
        const room = floor.rooms.find((r) => r.id === f.roomId);
        sides[f.facing]++;
        // Odległość od ściany, w którą patrzy front
        const gap = {
          down: room.y + room.h - f.y - f.h,
          up: f.y - room.y - room.northFaceH,
          left: f.x - room.x,
          right: room.x + room.w - f.x - f.w
        }[f.facing];
        assert.ok(gap > 6, `Dom ${i}: ${f.id} patrzy w ścianę (${f.facing}, ${gap} px)`);
      }
    }
  }
  assert.ok(Object.values(sides).every((n) => n > 10), JSON.stringify(sides));

  let drawn = 0;
  const ctx = { fillRect: () => { drawn++; } };
  const room = { x: 0, y: 0, w: 200, h: 200 };
  const dresser = { kind: 'dresser', x: 60, y: 184, w: 28, h: 15, facing: 'up' };
  drawSpill(ctx, { ...dresser, searched: true }, room);
  assert.equal(drawn, 0, 'Rodzina niczego nie wyrzuca na podłogę');
  for (let x = 60; x < 66; x++) drawSpill(ctx, { ...dresser, x, ransacked: true }, room);
  assert.ok(drawn > 0);
});

runTest('Zgaszona pochodnia czeka niedopalona i zapala się bez Opału', () => {
  const s = createSurvivalState();
  const inv = createInventory({ food: 0, water: 0, wood: 1, meds: 0, fuel: 0, parts: 0 });
  igniteTorch(s, inv);
  s.torch.burnHoursLeft = 0.9;
  assert.equal(putOutTorch(s).ok, true);
  assert.deepEqual([igniteTorch(s, inv).ok, s.torch.burnHoursLeft, inv.wood], [true, 0.9, 0]);
});

runTest('Trudność: rośnie zużycie jedzenia i zmęczenie, ostra dokłada Opał na noc', () => {
  const day = (difficulty) => {
    const s = { ...createSurvivalState(), difficulty };
    for (let i = 0; i < 100; i++) tickSurvivalNeeds(s, 0.1, { isInterior: true });
    return s;
  };
  const [plain, mild, fair, harsh] = [undefined, 'mild', 'fair', 'harsh'].map(day);
  const food = (s) => s.members.mother.food;
  assert.ok(food(plain) > food(mild) && food(mild) > food(fair) && food(fair) > food(harsh));
  assert.ok(harsh.members.child.fatigue > fair.members.child.fatigue && fair.members.child.fatigue > mild.members.child.fatigue);
  assert.deepEqual(DIFFICULTIES.map(({ id }) => getExtraWood({ ...createSurvivalState(), difficulty: id })), [0, 0, 1]);
  assert.equal(getDifficulty({}).food, 1);
});

runTest('Upał: trzy ostrzeżenia przed udarem, cień i woda chłodzą, udar mija po odpoczynku i nie zabija', () => {
  const walk = (s, hours, heat) => {
    const said = [];
    for (let t = 0; t < hours; t += 0.02) {
      const line = tickSurvivalNeeds(s, 0.02, { isInterior: false, heat, dtSec: 1.6 });
      if (line && !said.includes(line.text)) said.push(line.text);
    }
    return said;
  };
  const sunny = createSurvivalState();
  const said = walk(sunny, 3.9, 'sun').filter((t) => /cień|cieni|Cień/.test(t));
  assert.equal(said.length, 3, said.join(' | '));
  assert.equal(sunny.heat.stroke, null, 'Przed progiem nikt nie pada');
  assert.ok(getGroupActiveStatuses(sunny, createInventory(), null, false).includes('Przegrzani'));
  walk(sunny, 0.3, 'sun');
  assert.ok(sunny.heat.stroke && sunny.members[sunny.heat.stroke.role].health >= HEAT.strokeHealthFloor);
  assert.ok(getFamilyMoveSpeedMultiplier(sunny, createInventory()) >= 0.48, 'Zawsze da się dojść do cienia');
  assert.ok(sanitizeHeat(JSON.parse(JSON.stringify(sunny.heat))).stroke, 'Udar przechodzi przez zapis');
  walk(sunny, 2.1, 'shade');
  assert.equal(sunny.heat.stroke, null);

  const shady = createSurvivalState();
  walk(shady, 8, 'shade');
  assert.ok(shady.heat.exposure === 0 && shady.members.father.water > 30, 'Cały dzień w cieniu jest bezpieczny');
  const s = createSurvivalState();
  walk(s, 2, 'sun');
  const before = s.heat.exposure;
  quickDrinkFamily(s, createInventory({ water: 1 }));
  assert.ok(s.heat.exposure < before);

  assert.equal(isScorching({ type: 'heat', gameHours: 37 }, 1), true);
  for (const [type, gameHours, clarity] of [['clear', 13, 1], ['heat', 20, 1], ['heat', 13, 0.3]]) assert.equal(isScorching({ type, gameHours }, clarity), false);

  const tree = { x: 100, y: 100, r: 12, trunkH: 10 };
  const shed = { x: 300, y: 100, w: 60, d: 40, wallH: 14, angle: 0 };
  const near = (x, y, sun = { x: 1, y: 0.45 }) => isInShade(x, y, sun, [{ trees: [tree, { ...tree, x: 200, r: 4 }], buildings: [shed] }]);
  assert.ok(near(115, 107) && near(340, 110) && near(300, 124), 'Cień drzewa, cień domu i miejsce pod ścianą');
  assert.ok(!near(150, 100) && !near(215, 107) && !near(240, 100), 'Otwarte pole, krzak i słoneczna strona domu');
});

runTest('Światło w domu: nie przechodzi przez ściany, a przez otwarte drzwi tak', () => {
  const wall = (x, y, h) => ({ x, y, w: 4, h, vertical: true });
  const floor = { w: 200, h: 100, backWallH: 20, walls: [wall(98, 4, 92)], wallSegments: [wall(98, 4, 40), wall(98, 64, 32)] };
  const isLit = (from, x, y) => {
    const area = getLitArea(floor, from);
    let isIn = false;
    for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
      const [a, b] = [area[i], area[j]];
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) isIn = !isIn;
    }
    return isIn;
  };
  const from = { x: 50, y: 54 };
  assert.ok(isLit(from, 20, 20) && isLit(from, 20, -15), 'Cały pokój i lico tylnej ściany');
  assert.ok(isLit(from, 150, 54), 'Przez drzwi');
  assert.ok(!isLit(from, 150, 10) && !isLit(from, 150, 95) && !isLit(from, 110, -15), 'Za ścianą ciemno');
  assert.ok(!isLit({ x: 20, y: 90 }, 120, 95) && !isLit(from, 101, 99), 'Także przy narożniku');
});

runTest('Pochodnie na ścianach: uchwyty raz, Opał co noc, światło piętra do rana i lepszy nastrój', () => {
  const state = createSurvivalState();
  const inv = createInventory();
  Object.assign(inv, { parts: 2, wood: 5 });
  assert.deepEqual(getTorchCost(state, 'dom'), { parts: 2, wood: 2 });
  assert.deepEqual(['mild', 'fair', 'harsh'].map((id) => getTorchCost({ ...state, difficulty: id }, 'dom').wood), [1, 2, 3]);
  const before = state.members.mother.morale;
  assert.ok(lightTorches(state, inv, 'dom', 0, 23).ok);
  assert.deepEqual([inv.parts, inv.wood], [0, 3]);
  assert.ok(areTorchesLit(state, 'dom', 0, 29.9) && !areTorchesLit(state, 'dom', 0, 30), 'Gasną o 6 rano');
  assert.ok(!areTorchesLit(state, 'dom', 1, 24) && !areTorchesLit(state, 'inny', 0, 24));
  assert.equal(state.members.mother.morale, before + 6);
  assert.ok(lightTorches(state, inv, 'dom', 1, 24).ok, 'Drugie piętro bez Części');
  assert.equal(state.members.mother.morale, before + 6, 'Nastrój raz na wieczór');
  assert.ok(!lightTorches(state, inv, 'dom', -1, 24).ok && inv.wood === 1, 'Bez Opału nic nie schodzi');
  assert.deepEqual(sanitizeWallTorches(JSON.parse(JSON.stringify(state.wallTorches))), state.wallTorches);
  assert.deepEqual(sanitizeWallTorches({ a: null, b: { floors: { 0: 'x' } } }), { b: { floors: {} } });
});

runTest('Gitara: bez niej nie ma grania, rozmowy idą po kolei', () => {
  const guitar = TOGETHER.find((a) => a.id === 'guitar');
  const s = createSurvivalState();
  const inv = createInventory();
  assert.equal(getTogetherObstacle(s.together, inv, guitar), 'nie macie gitary');
  takeGuitar(s.together);
  const before = s.members.child.morale;
  assert.ok(spendTimeTogether(s, inv, 'guitar').ok && s.members.child.morale > before);
  assert.equal(getGuitarTalk(s.together.songs).lines[0].text, 'Zagrasz jeszcze?');
  assert.equal(getGuitarTalk(99), null);
  assert.deepEqual(sanitizeTogether(JSON.parse(JSON.stringify(s.together))), s.together);
  assert.deepEqual(sanitizeTogether(undefined), createTogetherState());
});

runTest('Demo: koniec po nocy, nie po drzemce; na każdej mapie burza wieczorem, a na ranczu czeka gitara', () => {
  assert.equal(isDemo, false, 'Repo to pełna gra');
  assert.ok(!isDemoOver(15, 15) && !isDemoOver(23, null) && isDemoOver(27, 27) && isDemoOver(33, null));
  const active = WORLD_CONFIG.seed;
  for (const seed of DEMO_SEEDS) {
    const cycle = createWeatherState(seedToUint32(seed))._cycle;
    assert.ok(cycle.frontType === 'storm' && cycle.frontStartHours > 16 && cycle.frontStartHours < 18.5, seed);
    setActiveWorldSeed(seed);
    const location = createLocationState(seed);
    enterInterior(location, 'ranch_main_house', 0, 0, 0, createRanchBuildings(160, 90, Math.atan2(-0.27, 1)).find((b) => b.id === 'ranch_main_house'));
    const spot = getGuitarSpot(createTogetherState(), location.activeInterior, getPaper(createClippingState(), location.activeInterior, seed));
    assert.ok(spot, seed);
    assert.equal(getGuitarSpot({ hasGuitar: true }, location.activeInterior, null), null);
  }
  setActiveWorldSeed(active);
});

runTest('Opowieść w ciepłą porę nie bierze Opału; ptaki milkną przed frontem i w deszczu', () => {
  const story = TOGETHER.find((a) => a.id === 'story');
  const s = createSurvivalState();
  const inv = createInventory({ food: 0, water: 0, wood: 0, meds: 0, fuel: 0, parts: 0 });
  assert.equal(getTogetherObstacle(s.together, inv, story, 0, false), 'brak Opału');
  assert.equal(spendTimeTogether(s, inv, 'story', 0, true).ok, true);
  s.together.done = [];
  const powered = spendTimeTogether(s, inv, 'story', 12);
  assert.ok(powered.ok && !powered.isLit && !/ogni/.test(powered.message), 'Przy prądzie nikt nie pali ognia');
  assert.doesNotMatch(getSentences({ kind: 'together', activity: 'story', isFireless: true, place: 'interior', from: 20, to: 22 }).join(' '), /ogni/);
  assert.equal(inv.wood, 0);
  const calm = { hour: 11, place: 'open', phase: 'WINDOW', approachProgress: 0, rain: 0, speed: 8, type: 'clear' };
  assert.equal(isBirdWeather(calm), true);
  for (const change of [{ hour: 23 }, { place: 'house' }, { rain: 0.5 }, { phase: 'FRONT_APPROACH', approachProgress: 0.6 }]) {
    assert.equal(isBirdWeather({ ...calm, ...change }), false, JSON.stringify(change));
  }
});

runTest('Wiatr: cisza i podmuchy przy słabym, świst tylko w wichurze, ciszej pod dachem', () => {
  const sum = (speed, place) => {
    const out = { gain: 0, whistle: 0, cutoff: 0, quiet: 0 };
    for (let sec = 0; sec < 600; sec++) {
      const mix = getWindMix({ speed, place, sec });
      for (const key of ['gain', 'whistle', 'cutoff']) out[key] += mix[key] / 600;
      if (mix.gain < 0.03) out.quiet++;
      assert.ok(mix.gain >= 0 && mix.gain <= 1 && mix.cutoff > 90 && mix.cutoff < 1500, JSON.stringify(mix));
    }
    return out;
  };
  const [calm, windy, storm] = [6, 20, 60].map((speed) => sum(speed, 'open'));
  assert.ok(calm.gain < windy.gain && windy.gain < storm.gain);
  assert.ok(calm.quiet > 100 && storm.quiet === 0, 'Słaby wiatr cichnie, silny nie ustaje');
  assert.ok(calm.whistle === 0 && windy.whistle === 0 && storm.whistle > 0);
  const places = ['open', 'attic', 'house', 'cellar'].map((place) => sum(60, place).gain);
  assert.ok(places.every((gain, i) => i === 0 || gain < places[i - 1]), JSON.stringify(places));
});

runTest('Deszcz: bez deszczu cisza, pod dachem dudni, w piwnicy prawie nic', () => {
  const total = (rain, place) => { const { air, ground, roof } = getRainMix({ rain, place }); return air + ground + roof; };
  for (const place of ['open', 'forest', 'shed', 'attic', 'house', 'cellar']) {
    assert.equal(total(0, place), 0);
    assert.ok(total(0.2, place) < total(1, place) && total(1, place) < 1.5, place);
  }
  assert.ok(getRainMix({ rain: 1, place: 'open' }).roof === 0 && getRainMix({ rain: 1, place: 'attic' }).roof > 0.5);
  assert.ok(total(1, 'attic') > total(1, 'house') && total(1, 'cellar') < total(1, 'house') / 4);
});

runTest('Kroki: Ojca słychać co krok, Matkę co drugi, a przy ścianie nikogo', () => {
  const count = (speed) => {
    const takeSteps = createStepWatch();
    const family = [['father', 0], ['mother', 1.4]].map(([role, walkPhase]) => ({ role, walkPhase, isMoving: true, x: 0, y: 0 }));
    const heard = { father: 0, mother: 0 };
    for (let i = 0; i < 600; i++) {
      for (const m of family) {
        m.walkPhase += 10 / 60;
        m.x += speed / 60;
      }
      for (const { role } of takeSteps(family)) heard[role]++;
    }
    return heard;
  };
  const walk = count(40);
  assert.ok(walk.father >= 30 && walk.father <= 32 && walk.mother >= 15 && walk.mother <= 16, JSON.stringify(walk));
  assert.deepEqual(count(0), { father: 0, mother: 0 });
  for (const seed of ['a', 'b', 'c']) {
    const interior = enterInterior(createLocationState(seed), 'ranch_main_house', 0, 0, 0, createRanchBuildings(0, 0, 0)[0]);
    for (const { rooms } of Object.values(interior.floors)) for (const r of rooms) assert.ok(SURFACES[r.floorType], `Kroki na podłodze ${r.floorType}`);
  }
});

runTest('Muzyka: utwór pasuje do miejsca, pory i pogody, nigdy ten sam dwa razy z rzędu', () => {
  for (const place of ['home', 'road']) {
    for (const isHeavy of [false, true]) {
      const fits = (t) => [place, 'any'].includes(t.place) && t.mood !== (isHeavy ? 'calm' : 'heavy');
      const heard = new Set();
      let last = null;
      for (let i = 0; i < 400; i++) {
        const track = pickTrack(place, isHeavy, last, () => ((i * 37) % 400) / 400);
        assert.ok(track.id !== last && fits(track), track.id);
        heard.add(last = track.id);
      }
      assert.equal(heard.size, TRACKS.filter(fits).length);
    }
  }
});

runTest('Muzyka: gra wkrótce po wejściu do domu i po wyruszeniu, a między utworami jest cisza', () => {
  const clock = createMusicClock(() => 0.5);
  /** Po ilu sekundach wchodzi utwór; `Infinity`, gdy przez 10 minut nic. */
  const wait = (place, isMoving = false) => {
    for (let sec = 1; sec <= 600; sec++) if (clock.tick(1, { place, isMoving })) return sec;
    return Infinity;
  };
  assert.equal(wait('road'), Infinity, 'Stanie w miejscu nie włącza muzyki');
  assert.ok(wait('road', true) <= 20, 'Rodzina ruszyła w drogę');
  clock.onEnd();
  assert.ok(wait('home') >= 45, 'Wejście do domu zaraz po utworze nie zabiera ciszy');
  clock.onEnd();
  const pause = wait('home');
  assert.ok(pause >= 40 && pause <= 90, `W domu cisza ${pause} s`);
  clock.onEnd();
  assert.ok(wait('home') < 100 && wait('road', true) <= 20);
  clock.onEnd();
  const march = wait('road', true);
  assert.ok(march >= 180 && march <= 300, `W drodze cisza ${march} s marszu`);
});

runTest('Czołówka: pojawia się i znika bez śladu, a gotowe logo jest czyste w pionie i w poziomie', () => {
  for (const [w, h] of [[422, 195], [256, 554]]) {
    const draw = createIntroLogo(w, h);
    const frame = new Uint32Array(w * h);
    const at = (sec) => { draw(frame, sec); return frame; };
    for (const sec of [0, INTRO_SEC]) assert.ok(at(sec).every((c) => c >>> 24 === 0), 'Na początku i na końcu nic nie zasłania gry');
    at(INTRO_STILL_SEC);
    assert.ok(frame.every((c) => c >>> 24 === 255));
    const paper = frame[0];
    const black = frame.filter((c) => c === 0xff060505).length;
    assert.ok(black > 10000, 'Tabliczka jest złożona');
    // Poza tabliczką 166×136 zostaje samo tło
    const left = Math.round((w - 166) / 2);
    const top = Math.round((h - 136) / 2) - 2;
    frame.forEach((c, i) => {
      const x = i % w - left;
      const y = Math.floor(i / w) - top;
      if (x < 0 || y < 0 || x >= 166 || y >= 136) assert.equal(c, paper);
    });
  }
});

runTest('Małe misje: skutek od razu, dwa znaleziska, naprawa z zapasem albo prowizoryczna, dom, bez powtórek', () => {
  const s = createSurvivalState();
  const { missions, members } = s;
  const { child } = members;
  const low = () => 0;
  const high = () => 0.99;
  const inv = createInventory();
  const look = (kind, spot, env = {}) => searchForMaterial(missions, members, { kind, spot, gameHours: 32, hasSlept: true, rng: low, ...env });
  const mend = (gameHours, stock = inv) => mendMission(missions, { inventory: stock, members, isSheltered: true, gameHours });
  assert.equal(look('wardrobe', 'a', { gameHours: 20 }), null, 'Przy szafie nie w pierwszej dobie');
  assert.equal(tearClothes(missions, members, 'safe', 5, high), null);
  assert.equal(startOnRest(missions, members, { gameHours: 20, house: 'h', rng: low }), null);

  const drain = (need) => {
    child[need] = need === 'fatigue' ? 20 : 90;
    const from = child[need];
    tickSurvivalNeeds(s, 1, { isInterior: false, coldMultiplier: 1, inventory: createInventory() }, null);
    return Math.abs(child[need] - from);
  };
  const usual = { warmth: drain('warmth'), fatigue: drain('fatigue') };
  child.warmth = 80;
  assert.match(tearClothes(missions, members, 'scratch', 5, high).text, /rękaw/, 'Pierwsze zadrapania drą rękaw');
  assert.equal(missions.active, 'sleeve');
  assert.ok(child.warmth < 80, 'Skutek od razu');
  assert.equal(tearClothes(missions, members, 'scratch', 5, low), null, 'Jedna misja naraz');
  assert.ok(Math.abs(drain('warmth') / usual.warmth - MISSION_LIST.sleeve.factor) < 0.02);
  assert.ok(getMemberQualitativeStatus(s, 'child').includes('podarty rękaw'));

  assert.equal(look('stove', 'a'), null);
  assert.ok(look('wardrobe', 'a') && !look('wardrobe', 'a'), 'Ten sam mebel liczy się raz');
  assert.equal(mend(40).ok, false);
  assert.ok(look('double_bed', 'b') && !look('dresser', 'c'), 'Trzeciego kawałka nie ma');
  assert.deepEqual(sanitizeMissions(JSON.parse(JSON.stringify(missions))), { ...missions, here: null });
  assert.deepEqual(sanitizeMissions({ active: 'x' }), createMissionState());
  assert.equal(mendMission(missions, { inventory: inv, members, isSheltered: false, gameHours: 40 }).ok, false, 'Tylko pod dachem');
  assert.ok(mend(40).ok && !mend(40).ok);
  assert.deepEqual([describeMission(missions, true), getClothesMarks(missions)], [null, { sleeve: MISSION_LIST.sleeve.patch }]);
  assert.equal(tearClothes(missions, members, 'scratch', 50, low), null, 'Przerwa po naprawie');

  // Wszystkie misje z listy: słowa bez liczb, znaleziska z ich mebli, naprawa z zapasem i bez
  for (const [id, mission] of Object.entries(MISSION_LIST)) {
    Object.assign(missions, { active: id, spots: [], house: mission.isHouse ? 'h' : null, here: 'h' });
    for (const [i, kind] of Object.keys(mission.finds).slice(0, 2).entries()) assert.equal(typeof look(kind, `${id}${i}`).cloth, 'string', id);
    const row = describeMission(missions, true, {});
    assert.ok(row.canMend && !/\d/.test(Object.values({ ...row, count: null }).join(' ')), id);
    assert.equal(row.count, '2/2', id);
    assert.ok(mission.scene.length === 3 && mission.starts.length === 2, id);
    const stock = { parts: 2, wood: 1 };
    const res = mend(100, mission.cost ? stock : {});
    assert.ok(res.ok && !res.isImprovised, id);
    for (const [key, n] of Object.entries(mission.cost ?? {})) assert.equal(stock[key], (key === 'parts' ? 2 : 1) - n);
    if (mission.cost) {
      Object.assign(missions, { active: id, spots: ['a', 'b'], house: mission.isHouse ? 'h' : null, here: 'h' });
      const poor = mend(100, { parts: 0, wood: 0 });
      assert.ok(poor.ok && poor.isImprovised && poor.minutes > MISSIONS.mendMinutes, id);
    }
  }

  // Dom: skutek tylko w tym domu, wyjście kończy misję bez kary
  Object.assign(missions, { active: 'draught', spots: [], house: 'h', here: 'h' });
  assert.equal(getMissionWood(missions), 1);
  missions.here = 'inny';
  assert.equal(getMissionWood(missions), 0);
  leaveHouse(missions, null, 120);
  assert.deepEqual([missions.active, missions.house], [null, null]);

  // Losowanie nie powtarza ostatnich misji i zna wszystkie
  const seen = [];
  const rng = mulberry32(5);
  let hours = 200;
  for (let i = 0; i < 80; i++) {
    hours += MISSIONS.longQuiet;
    startOnRest(missions, members, { gameHours: hours, house: 'h', rng }) ?? assert.fail('Po ciszy misja jest pewna');
    assert.ok(!seen.slice(-MISSIONS.memory).includes(missions.active), 'Bez powtórek');
    seen.push(missions.active);
    Object.assign(missions, { active: null, house: null, endedAt: hours });
    tearClothes(missions, members, 'scratch', hours += MISSIONS.quiet, () => 0.1);
    seen.push(missions.active);
    Object.assign(missions, { active: null, endedAt: hours });
  }
  assert.deepEqual([...new Set(seen)].sort(), Object.keys(MISSION_LIST).sort());
  assert.equal(startOnRest(missions, members, { gameHours: hours + MISSIONS.quiet, house: null, rng: () => 0 }) && MISSION_LIST[missions.active].isHouse, undefined, 'W szopie nie ma misji domowych');
});

runTest('Okno gry: na komputerze bez czarnych pasów, na telefonie stały kadr', () => {
  for (const [vw, vh, viewW, viewH] of [[1920, 1080, 960, 540], [1920, 945, 1098, 540], [2560, 1080, 1280, 540], [1024, 768, 960, 720], [3840, 1080, 1306, 540], [900, 1400, 960, 724]]) {
    const l = computeViewportLayout(vw, vh);
    assert.deepEqual([l.viewW, l.viewH], [viewW, viewH], `${vw}x${vh}`);
    assert.ok(l.canvasW >= vw && l.canvasH >= vh, `Pas przy ${vw}x${vh}`);
  }
  const phone = computeViewportLayout(915, 412, undefined, undefined, true);
  assert.deepEqual([phone.viewW, phone.viewH], [960, 540]);
});

runTest('Dokumentacja na bieżąco: wersja, historia, zadania i moduły (AGENTS.md)', () => {
  const read = (file) => fs.readFileSync(path.join(ROOT_DIR, file), 'utf8');
  const version = read('js/game.js').match(/GAME_VERSION = '(v[\d.]+)'/)[1];
  const mentions = (text, v) => new RegExp(`${v.replace(/\./g, '\\.')}(?!\\d)`).test(text);
  for (const file of ['README.md', 'PROJECT_BRIEF.md', 'AGENTS.md', 'ARCHITECTURE.md', 'docs/GAME_RULES.md', 'docs/WORLD_V2_ROADMAP.md', 'TASKS.md']) {
    assert.ok(mentions(read(file), version), `${file} nie zna wersji ${version}`);
  }

  const history = read('docs/GAME_RULES.md').split('## 4. Wdrożenia')[1].split('## 5.')[0];
  const listed = new Set();
  for (const [, cell] of history.matchAll(/^\| (.*?`v0\.5\..*?) \|/gm)) {
    const nums = [...cell.matchAll(/v0\.5\.(\d+)/g)].map((m) => Number(m[1]));
    if (cell.includes('–')) for (let n = nums[0]; n <= nums[1]; n++) listed.add(n);
    else nums.forEach((n) => listed.add(n));
  }
  const tasks = read('TASKS.md').split('\n').filter((l) => l.startsWith('### ')).join('\n');
  const last = version.startsWith('v0.5.') ? Number(version.split('.')[2]) : 67;
  for (let n = 7; n <= last; n++) {
    assert.ok(listed.has(n), `Brak v0.5.${n} w docs/GAME_RULES.md §4`);
    assert.ok(mentions(tasks, `v0.5.${n}`), `Brak v0.5.${n} w TASKS.md`);
  }

  const architecture = read('ARCHITECTURE.md');
  for (const file of fs.readdirSync(path.join(ROOT_DIR, 'js')).filter((f) => f.endsWith('.js'))) {
    assert.ok(architecture.includes(`js/${file}`), `Brak js/${file} w ARCHITECTURE.md`);
  }
  const index = read('docs/README.md');
  for (const file of fs.readdirSync(path.join(ROOT_DIR, 'docs')).filter((f) => f.endsWith('_SPEC.md'))) {
    assert.ok(index.includes(file), `Brak ${file} w spisie docs/README.md`);
  }
});

console.log(`\nWynik: ${passed} OK, ${failed} FAIL`);
if (failed > 0) {
  process.exit(1);
}
