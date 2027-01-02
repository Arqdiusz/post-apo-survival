#!/usr/bin/env node
// tests/playthrough.mjs — pełne przejście gry w prawdziwym Chrome sterowanym przez Playwright.
// Cięższy od smoke.mjs: uruchamiać przed większą wersją albo jednym scenariuszem po zmianie wyglądu/sterowania.
//
//   node tests/playthrough.mjs                    wszystkie scenariusze
//   node tests/playthrough.mjs phone              tylko wybrane (desktop, paths, home, pad, comeback, hunt, power, nightfall, tutorial, tutorialday, floors, stairs, scenario, risk, stop, scene, wet, storm, hailstrike, woodtrip, indoor, roomweather, meals, searchscene, paper, flood, snow, hills, scarps, forest, hazards, searched, dream, phone)
//   SHOTS=/tmp/shots node tests/playthrough.mjs   dodatkowo zrzuty ekranu
//
// Playwright nie jest zależnością gry. Jednorazowo: npm i --no-save playwright && npx playwright install chromium

import assert from 'node:assert/strict';
import { createClippingState, getPaper } from '../js/clippings.js';
import { getGuitarSpot } from '../js/guitar.js';
import { createTogetherState } from '../js/together.js';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createRanchBuildings, getActiveEntryTrigger } from '../js/buildings.js';
import { createLocationState, enterInterior, getActiveFloor, getAdaptiveInteriorZoom, getInteriorInteractionTrigger, hashLocationSeed, INTERIOR_TARGET_ANGLE } from '../js/interiors.js';
import { WORLD_CONFIG, buildChunkData, getScarpsInBounds, getGlobalMainRoadX, seedToUint32, setActiveWorldSeed } from '../js/world.js';
import { getForestDepth, getForestTrailDistance, getForestType, getReliefHeight, getWaterAt, sampleFloodDepth, sampleWaterSignedDepth } from '../js/worldGeo.js';
import { createRanchYard } from '../js/ranchYard.js';
import { getHuntingSkill, isBowPlace, resolveHunt } from '../js/hunting.js';
import { hasRubblePassage, isShedHalf, isShedLocked } from '../js/verticalAccess.js';
import { advanceWeather, createWeatherState } from '../js/weather.js';
import { getNightSign } from '../js/nightWeather.js';
import { isShedJammed } from '../js/childCrawl.js';
import { SEARCH_EVENTS, getSearchPlace, rollExteriorSearch } from '../js/inventory.js';
import { DRAWER_KINDS } from '../js/homeFurniture.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAVE = 'post_apo_road_trip_save_v1';
const CHECKPOINT = 'post_apo_road_trip_checkpoint_v1';
const RANCH_ORIGIN = [160, 90];
const HOUSE = 'ranch_main_house';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ogg': 'audio/ogg' };

const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

/** Sceny upływu czasu (js/restScene.js) gra pomija przy ograniczonym ruchu; ogląda je scenariusz `scene`. */
async function openGame(browser, { isEvening = false, isTutored = false, ...contextOptions }) {
  const context = await browser.newContext({ reducedMotion: 'reduce', ...contextOptions });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon/.test(m.location().url)) page.problems.push(m.text());
  });
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(ORIGIN)) page.problems.push(`Zewnętrzne żądanie: ${r.url()}`);
  });
  // Nowa gra rusza o zmierzchu; sam początek ogląda scenariusz `nightfall`, pozostałe wolą dzień
  if (!isEvening) {
    await page.route('**/js/powerLesson.js', async (route) => {
      const body = (await (await route.fetch()).text()).replace('EVENING_START_HOUR = 20.25', 'EVENING_START_HOUR = 9');
      await route.fulfill({ body, contentType: 'text/javascript' });
    });
  }
  // Samouczek zatrzymuje grę, więc włącza go tylko scenariusz `tutorial`
  if (!isTutored) {
    await page.route('**/js/tutorial.js', async (route) => {
      const body = (await (await route.fetch()).text()).replace('({ isOff: false, known', '({ isOff: true, known');
      await route.fulfill({ body, contentType: 'text/javascript' });
    });
  }
  await page.goto(`${ORIGIN}/index.html`);
  await page.waitForFunction((k) => localStorage.getItem(k), SAVE);
  await start(page);
  return page;
}

/** Przechodzi przez ekran startowy. */
async function start(page) {
  // Układanie świata trwa kilka sekund, a przy kilku scenariuszach naraz dłużej niż zwykły limit
  await page.locator('#start-go').click({ timeout: 25000 });
  await page.locator('#start-screen').waitFor({ state: 'hidden' });
}
async function reload(page) {
  await page.reload();
  await start(page);
}

/** Otwiera panel rodziny i moduł z menu pod postaciami. */
async function openPanel(page, module) {
  if (!(await page.locator('#camp-panel-backdrop.is-open').count())) await page.keyboard.press('Tab');
  if (module) await page.locator(`[data-key="act-${module}"]`).click();
}

const stored = (page, key = SAVE) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);

/** Zapisuje grę przyciskiem z menu i zwraca stan. */
async function saved(page) {
  await page.evaluate(() => document.querySelector('#menu-save-btn').click());
  return stored(page);
}
const father = (state) => state.family.find((m) => m.role === 'father');

/** Podstawia zmieniony zapis i ładuje grę od nowa (gra nie nadpisze go przy zamykaniu strony). */
async function loadModified(page, change, checkpoint = null) {
  const state = await saved(page);
  state.prologFlags.firstPower = true;
  state.prologFlags.firstNight = true; // scena pierwszego wieczoru ma własny scenariusz
  change(state);
  await page.evaluate(([save, cp, a, b]) => {
    Storage.prototype.setItem = () => {};
    localStorage[a] = save;
    if (cp) localStorage[b] = cp;
  }, [JSON.stringify(state), checkpoint && JSON.stringify(checkpoint), SAVE, CHECKPOINT]);
  await reload(page);
  await page.waitForTimeout(900);
}
function placeFamily(state, x, y) {
  state.family.forEach((m, i) => Object.assign(m, { x: x + (i ? i * 2 : 0), y }));
}

/** Czekanie na podpowiedzi samouczka (js/tutorial.js). */
const tutorialTools = (() => {
  const tip = (page, re) => page.waitForFunction((src) => {
    const el = document.querySelector('#tutorial:not([hidden])');
    return el && new RegExp(src).test(el.textContent);
  }, re.source, { timeout: 25000 }).catch(async () => { await shot(page, 'samouczek-blad'); throw new Error(`Brak podpowiedzi ${re}`); });
  const gone = (page) => page.locator('#tutorial').waitFor({ state: 'hidden' });
  const tutored = (page, change) => loadModified(page, (s) => { s.survivalState.tutorial.known = ['walk']; s.weather.startHour = 20.25; change(s); });
  return { tip, gone, tutored };
})();

/** Świat z otwartą trawą przy pierwszym aucie; w lesie lekcja czeka na lepsze miejsce. */
const LESSON_SEED = 'lekcja-1';

/** Lekcja polowania z panelu testowego, na otwartym polu przy aucie. */
async function startLessonFromPanel(page, press, isPad = false) {
    await page.route('**/js/wildlife.js', async (route) => {
      const body = (await (await route.fetch()).text()).replace('function updateDeers(state, dt, leaderX, leaderY, weather, isBlockedFn) {', '$& globalThis.__deers = { list: state.deers, x: leaderX, y: leaderY };');
      await route.fulfill({ body, contentType: 'text/javascript' });
    });
    await loadModified(page, (s) => {
    Object.assign(s, { worldSeed: LESSON_SEED, worldMemory: null });
    setActiveWorldSeed(s.worldSeed);
    for (let c = 0; ; c++) {
      const wreck = buildChunkData(c % 20, Math.floor(c / 20), WORLD_CONFIG).props.find((p) => p.kind === 'wreck' && isBowPlace(p));
      if (wreck) return placeFamily(s, wreck.x, wreck.y + 24);
    }
  });
  if (isPad) for (const id of ['#menu-btn', '#mobile-mode-btn', '#menu-resume-btn']) await page[press](id);
  await page.waitForTimeout(300);
  await page[press]('#menu-btn');
  await page[press]('#dev-panel-toggle-btn');
  await page[press]('[data-dev-action="lesson:hunt"]');
  await page.waitForFunction(() => document.body.classList.contains('is-cinematic'), null, { timeout: 15000 });
}

async function shot(page, name) {
  if (!process.env.SHOTS) return;
  fs.mkdirSync(process.env.SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) });
}

/** Wykonuje ruch i sprawdza, że Ojciec przesunął się w oczekiwaną stronę. */
async function expectMove(page, label, act, dirX, dirY) {
  const a = father(await saved(page));
  await act();
  const b = father(await saved(page));
  const along = (b.x - a.x) * dirX + (b.y - a.y) * dirY;
  assert.ok(along > 8, `${label}: ruch ${(b.x - a.x).toFixed(1)}, ${(b.y - a.y).toFixed(1)}`);
}
async function holdKey(page, key, ms = 700) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}
async function canvasPoint(page, dx, dy) {
  const box = await page.locator('canvas').first().boundingBox();
  return [box.x + box.width / 2 + dx, box.y + box.height / 2 + dy];
}
const promptText = (page) => page.locator('#entry-prompt').textContent();

/** Miejsce na zewnątrz, z którego działa wejście do domu na ranczu. */
function houseEntrance() {
  const buildings = createRanchBuildings(...RANCH_ORIGIN, Math.atan2(-0.27, 1));
  const house = buildings.find((b) => b.id === HOUSE);
  const spots = [];
  for (let y = house.y - 40; y < house.y + 60; y++) {
    for (let x = house.x - 40; x < house.x + 40; x++) {
      if (getActiveEntryTrigger([house], x, y)) spots.push([x, y]);
    }
  }
  return [0, 1].map((i) => spots.reduce((sum, s) => sum + s[i], 0) / spots.length);
}

const ranchHouse = () => createRanchBuildings(...RANCH_ORIGIN, Math.atan2(-0.27, 1)).find((b) => b.id === HOUSE);

/** Miejsce w domu, z którego można przeszukać mebel. */
function furnitureSpot(worldSeed, kinds = null) {
  const loc = createLocationState(worldSeed);
  enterInterior(loc, HOUSE, 0, 0, 0, ranchHouse());
  const floor = getActiveFloor(loc.activeInterior);
  for (const f of floor.furniture.filter((item) => item.searchable && (!kinds || kinds.has(item.kind)))) {
    const x = f.x + f.w / 2;
    for (const y of [f.y + f.h + 9, f.y - 9]) {
      if (getInteriorInteractionTrigger(loc.activeInterior, x, y)?.furniture === f) return [x, y];
    }
  }
  throw new Error('Brak mebla do przeszukania');
}

/** Gra postawiona na skraju lasu; `meet` zapowiada wilka z panelu testowego, `fight` gra tury według `pick`. */
async function openWolf(browser, isQuick = true) {
  const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.route('**/js/wolfScene.js', async (route) => {
    // Test musi wiedzieć, gdzie stoi wilk, żeby od niego odejść
    let body = (await (await route.fetch()).text()).replace("enter('tracks');", "globalThis.testWolf = { x: wolf.x, y: wolf.y };\n    enter('tracks');");
    // Zapowiedź ogląda scenariusz `wolf`; w pozostałych liczy się sama walka
    if (isQuick) body = body.replace('STAGE_SEC = 4.5', 'STAGE_SEC = 0.5').replace('PATIENCE_SEC = 15', 'PATIENCE_SEC = 2.6');
    await route.fulfill({ body, contentType: 'text/javascript' });
  });
  const click = (action) => page.evaluate((a) => document.querySelector(`[data-dev-action="${a}"]`).click(), action);
  await click('weather:clear');
  const seed = seedToUint32((await saved(page)).worldSeed);
  let edge = null;
  for (let r = 500; r < 4000 && !edge; r += 40) {
    for (let a = 0; a < 6.28 && !edge; a += 0.2) {
      const [x, y] = [Math.round(480 + Math.cos(a) * r), Math.round(270 + Math.sin(a) * r)];
      const d = getForestDepth(seed, x, y);
      if (d < -40 && d > -75 && sampleWaterSignedDepth(seed, x, y, 0) < -0.5) edge = [x, y];
    }
  }
  const panel = page.locator('#wolf-panel');
  const meet = async (change, hour = 11) => {
    await loadModified(page, (s) => {
      s.weather.gameHours = hour;
      s.location.activeBuildingId = null;
      s.mode = 'exterior';
      placeFamily(s, ...edge);
      s.survivalState.difficulty = 'fair';
      change(s.survivalState, s);
    });
    await click('hazard:wolf');
  };
  /** Gra tury według `pick`, aż wilk odejdzie. */
  const fight = async (name, pick) => {
    let turns = 0;
    while (turns < 7) {
      await panel.locator('button').first().waitFor({ timeout: 30000 }).catch(() => {});
      if (!(await panel.locator('button').first().isVisible())) break;
      await page.waitForTimeout(450);
      await shot(page, `wilk-${name}-${++turns}`);
      const text = await panel.innerText();
      const ids = await panel.locator('button').evaluateAll((list) => list.map((b) => b.dataset.plan));
      await panel.locator(`[data-plan="${pick(text, ids)}"]`).tap();
      await page.waitForTimeout(1150);
      await shot(page, `wilk-${name}-${turns}-ruch`);
      // Koniec tury: nowe plany albo pożegnanie z wilkiem
      await page.waitForFunction(() => !document.querySelector('#wolf-panel.is-acting:not([hidden])'), null, { timeout: 15000 });
      if (await panel.isHidden()) break;
    }
    await shot(page, `wilk-${name}-koniec`);
    await page.waitForFunction(() => !document.body.classList.contains('is-cinematic'), null, { timeout: 30000 });
    return turns;
  };
  /** Klawisz, który najszybciej oddala od wilka i nie prowadzi do wody. */
  const getWayOut = async () => {
    const wolf = await page.evaluate(() => globalThis.testWolf);
    const gap = Math.hypot(wolf.x - edge[0], wolf.y - edge[1]);
    const ways = { d: [1, 0], a: [-1, 0], s: [0, 1], w: [0, -1] };
    const score = ([dx, dy]) => {
      for (let d = 10; d <= 200; d += 10) if (sampleWaterSignedDepth(seed, edge[0] + dx * d, edge[1] + dy * d, 0) > -0.1) return 9;
      return (dx * (wolf.x - edge[0]) + dy * (wolf.y - edge[1])) / gap;
    };
    const best = Object.keys(ways).sort((a, b) => score(ways[a]) - score(ways[b]))[0];
    console.log(`  wilk ${Math.round(wolf.x - edge[0])},${Math.round(wolf.y - edge[1])}; odejście: ${best}`);
    return best;
  };
  return { page, meet, fight, getWayOut };
}

const scenarios = {
  /** Dziecko nie nadąża i ciężki nastrój: statusy, licznik postoju z przeczuciem i ulga po odpoczynku. */
  async spirits(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:clear"]').click());
    await saved(page);
    await loadModified(page, (s) => {
      s.weather.gameHours = 11;
      s.survivalState.spirits = { legs: 4.45, legsTold: 1, moodTold: 0 };
      for (const m of Object.values(s.survivalState.members)) Object.assign(m, { morale: 40, fatigue: 45 });
    });
    const statuses = page.locator('#clock-hud-statuses');
    for (const key of ['d', 'a', 'd', 'a']) await holdKey(page, key, 1800);
    assert.match(await statuses.textContent(), /Dziecko nie nadąża.*Ciężki nastrój/);
    await shot(page, 'dziecko-nie-nadaza');
    await openPanel(page, 'rest');
    const panel = page.locator('.cp-side');
    await shot(page, 'postoj-licznik');
    for (let i = 0; i < 5; i++) await page.locator('[data-key="stop-more"]').tap();
    assert.match(await panel.innerText(), /3,5 h[\s\S]*powinno wystarczyć/);
    assert.ok(await panel.locator('.cp-more').isHidden(), 'Licznik nie otwiera wyjaśnienia');
    await shot(page, 'postoj-licznik-dlugo');
    await page.locator('[data-key="rest-short"]').tap();
    const { survivalState } = await saved(page);
    assert.ok(survivalState.spirits.legs < 2.5 && survivalState.members.father.fatigue < 40);
    assert.doesNotMatch(await statuses.textContent(), /nie nadąża/);
    await shot(page, 'postoj-po');

    // Długa karta zdarzenia mieści się na telefonie; po wyborze „na barana” Dziecku lżej, a Ojcu ciężej
    await loadModified(page, (s) => {
      s.survivalState.spirits.legs = 4.4;
      s.survivalState.roadEventsSeen = ['rustle', 'berries', 'strap', 'rain_smell', 'where_to', 'dog', 'sign', 'ants', 'warm_stone', 'hare', 'dew'];
    });
    const card = page.locator('#micro-event-card');
    for (let i = 0; i < 12 && !(await card.isVisible()); i++) {
      if (!(await page.locator('[data-key="rest-short"]').isVisible())) await openPanel(page, 'rest');
      await page.locator('[data-key="rest-short"]').tap();
      await page.evaluate(() => 0);
    }
    assert.match(await card.innerText(), /Kamyk w bucie/);
    await shot(page, 'zdarzenie-kamyk');
    await card.getByText('na barana').tap();
    await shot(page, 'zdarzenie-kamyk-skutek');
    await card.getByText('Idziemy dalej').tap();
    return page;
  },

  /** Mokra ziemia: kałuże w ulewie, odbicia latarki i pochodni, schnięcie i płynność. */
  async wet(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const click = (action) => page.evaluate((a) => document.querySelector(`[data-dev-action="${a}"]`).click(), action);
    await page.route('**/js/weather.js', async (route) => {
      const body = (await (await route.fetch()).text()).replace('  syncDerivedFields(state);\n  return state;\n}', '  globalThis.testWeather = state;\n  syncDerivedFields(state);\n  return state;\n}');
      await route.fulfill({ body, contentType: 'text/javascript' });
    });
    const getWetness = () => page.evaluate(() => globalThis.testWeather.wetness);
    await click('weather:clear');
    const place = async (change) => {
      await loadModified(page, (s) => {
        s.worldSeed = 'q2';
        s.weather.gameHours = 11;
        s.location.activeBuildingId = null;
        s.mode = 'exterior';
        placeFamily(s, Math.round(getGlobalMainRoadX(330)) - 6, 330);
        change(s.survivalState);
      });
      await holdKey(page, 's', 300);
      await page.addStyleTag({ content: '#family-line, #search-toast, .toast, #dialogue-line { opacity: 0 !important }' });
    };
    await place((s) => Object.assign(s.flashlight, { owned: true, active: true, charge: 90 }));
    assert.equal(await getWetness(), 0);
    await shot(page, 'mokro-sucho');
    await click('weather:downpour');
    await page.waitForTimeout(700);
    await shot(page, 'mokro-ulewa');
    await click('time:23');
    await page.waitForTimeout(700);
    await shot(page, 'mokro-noc-latarka');
    await page.evaluate(() => { globalThis.testWeather.lightningFlash = 1; });
    await shot(page, 'mokro-blysk');
    await click('weather:clear');
    await page.waitForTimeout(700);
    await shot(page, 'mokro-noc-po-deszczu');
    await click('time:11');
    await page.waitForTimeout(700);
    await shot(page, 'mokro-po-deszczu');
    const wet = await getWetness();
    await page.waitForTimeout(1500);
    assert.ok(wet > 0.8 && await getWetness() < wet, 'Po deszczu ziemia schnie');
    await page.evaluate(() => { globalThis.testWeather.wetness = 0.4; });
    await page.waitForTimeout(300);
    await shot(page, 'mokro-schnie');

    await place((s) => { s.torch = { active: true, burnHoursLeft: 1.4, wetTimer: 0 }; s.flashlight.active = false; });
    await click('weather:downpour');
    await click('time:23');
    await page.waitForTimeout(500);
    await shot(page, 'mokro-noc-pochodnia');
    return page;
  },

  /** Wilk: ślady, wrony, sylwetka i pierwszy, który tylko uczy. */
  async wolf(browser) {
    const { page, meet, fight, getWayOut } = await openWolf(browser, false);
    await meet(() => {});
    await page.waitForTimeout(1300);
    await shot(page, 'wilk-slady');
    await page.waitForTimeout(4200);
    await shot(page, 'wilk-wrony');
    await page.waitForTimeout(4600);
    await shot(page, 'wilk-skraj');
    await fight('mlody', () => 'retreat');
    const state = (await saved(page)).survivalState;
    assert.equal(state.wolf.met, 1);
    assert.ok(Object.values(state.members).every((m) => !m.injury), 'Pierwszy wilk nie rani');

    // Kto zawróci, ten nie walczy
    await meet(() => {});
    await page.waitForTimeout(600);
    const { x, y } = father(await saved(page));
    const way = await getWayOut();
    await page.keyboard.down(way);
    await page.waitForFunction(() => /Został przy drzewach/.test(document.querySelector('#family-line').textContent), null, { timeout: 25000 });
    await page.keyboard.up(way);
    const after = await saved(page);
    assert.ok(after.survivalState.wolf.met === 1 && after.survivalState.wolf.nextAt > 30 && Math.hypot(father(after).x - x, father(after).y - y) > 30);
    return page;
  },

  /** Głodny wilk: łuk, nóż w zwarciu i rany. */
  async wolffight(browser) {
    const { page, meet, fight } = await openWolf(browser);
    await meet((s) => { s.wolf = { met: 1, nextAt: null, isHurt: false }; s.hunting.hasBow = true; });
    await fight('glodny', (text, ids) => (ids.includes('shot') ? 'shot' : ids.includes('strike') ? 'strike' : 'noise'));
    const state = (await saved(page)).survivalState;
    assert.equal(state.wolf.met, 2);
    assert.ok(state.members.child.health > 20);

    return page;
  },

  /** Wilk w nocy: latarka zapala się sama, oczy świecą. */
  async wolfnight(browser) {
    const { page, meet, fight } = await openWolf(browser);
    await meet((s) => { s.wolf = { met: 2, nextAt: null, isHurt: false }; s.torch = { active: false, burnHoursLeft: 0, wetTimer: 0 }; }, 23);
    await fight('noc', () => 'shield');
    assert.equal((await saved(page)).survivalState.wolf.met, 3);
    return page;
  },

  /** Zgniły stopień, kilka dni w domu ze skręconą nogą, okład i samotna wyprawa drugiego rodzica. */
  async leg(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    await page.route('**/js/badLeg.js', async (route) => {
      const body = (await (await route.fetch()).text()).replace('firstChance: 0.5', 'firstChance: 1').replace('father: 0.7', 'father: 1');
      await route.fulfill({ body, contentType: 'text/javascript' });
    });
    const interior = enterInterior(createLocationState((await saved(page)).worldSeed), HOUSE, 0, 0, 0, ranchHouse());
    const link = interior.floors[0].links.find((l) => l.to === 2);
    await loadModified(page, (s) => {
      s.weather.gameHours = 33;
      s.mode = 'interior';
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
      placeFamily(s, link.x + link.w / 2, link.y + link.h + 6);
      s.survivalState.meals.wokeAt = 30;
      Object.assign(s.inventory, { water: 3, food: 3, wood: 2, parts: 0 });
    });
    // Po wczytaniu, bo przesunięty zegar losuje nową pogodę, a w ulewę nikt nie wyrusza
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:clear"]').click());
    const card = page.locator('#micro-event-card');
    await page.keyboard.press('e');
    await card.waitFor();
    assert.match(await card.innerText(), /Zgniły stopień[\s\S]*brak Części/);
    await shot(page, 'noga-stopien');
    await card.getByText('Ojciec sprawdza').tap();
    assert.match(await card.innerText(), /Po zapasy będzie chodzić Matka/);
    await shot(page, 'noga-upadek');
    await card.getByText('Zostajemy tutaj').tap();
    let state = await saved(page);
    const stay = state.survivalState.members.father.injury.stay;
    assert.ok(stay > 40 && state.location.floor === 0);
    for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }

    await openPanel(page, 'rest');
    await shot(page, 'noga-postoj');
    await page.locator('[data-key="leg-care"]').tap();
    assert.ok(await page.locator('[data-key="leg-care"]').isDisabled());
    await page.locator('[data-key="leg-trip"]').tap();
    await card.waitFor();
    await shot(page, 'noga-wyprawa');
    await card.getByText('Po okolicy').tap();
    await shot(page, 'noga-wyprawa-zdarzenie');
    await card.locator('button').nth(1).tap();
    await page.locator('#rest-scene').waitFor();
    await page.waitForTimeout(5000);
    await shot(page, 'noga-scena');
    await card.getByText('Dobrze, że już w domu').waitFor({ timeout: 20000 });
    await shot(page, 'noga-powrot');
    await card.getByText('Dobrze, że już w domu').tap();
    state = await saved(page);
    assert.ok(state.survivalState.members.father.injury.stay < stay - 6);
    assert.equal(state.survivalState.leg.tripDay, 1);
    assert.ok(state.inventory.food >= 3 && state.inventory.wood >= 2, 'Wyprawa przynosi zapasy');

    // Wyjście: ostrzeżenie, ale nie zakaz
    const exit = interior.floors[0].exitZone;
    await loadModified(page, (s) => placeFamily(s, exit.x + exit.w / 2, exit.y + exit.h / 2));
    await page.keyboard.press('e');
    await card.waitFor();
    await shot(page, 'noga-wyjscie');
    await card.getByText('mimo to').tap();
    await page.waitForTimeout(1800);
    assert.equal((await saved(page)).mode, 'exterior');
    await shot(page, 'noga-na-dworze');
    return page;
  },

  /** Nocą w domu: latarka i pochodnia świecą tylko do ścian. */
  async light(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:clear"]').click());
    await loadModified(page, (s) => { s.weather.gameHours = 23; s.inventory.wood = 3; placeFamily(s, ...houseEntrance()); });
    await page.keyboard.press('e');
    await page.waitForTimeout(1800);
    await page.keyboard.press('f');
    await page.waitForTimeout(400);
    await shot(page, 'swiatlo-drzwi');
    await loadModified(page, (s) => placeFamily(s, ...furnitureSpot(s.worldSeed)));
    await page.waitForTimeout(600);
    await shot(page, 'swiatlo-latarka');
    await loadModified(page, (s) => { s.survivalState.flashlight.active = false; s.survivalState.torch = { active: true, burnHoursLeft: 1.5, wetTimer: 0 }; });
    await page.waitForTimeout(600);
    await shot(page, 'swiatlo-pochodnia');
    await loadModified(page, (s) => { s.survivalState.torch.active = false; Object.assign(s.inventory, { wood: 5, parts: 3 }); });
    const house = page.locator('#house-light-btn');
    await house.waitFor();
    const tops = [];
    for (const id of ['#mobile-light-btn', '#torch-btn', '#house-light-btn']) tops.push((await page.locator(id).boundingBox()).y);
    assert.ok(tops[1] - tops[0] >= 44 && tops[2] - tops[1] >= 44, `Przyciski nie nachodzą: ${tops}`);
    await shot(page, 'pochodnie-przed');
    await openPanel(page, 'rest');
    await page.locator('[data-key="light-house"]').waitFor();
    await shot(page, 'pochodnie-panel');
    await page.locator('[data-key="light-house"]').tap();
    await shot(page, 'pochodnie-panel-po');
    await page.keyboard.press('Escape');
    await house.waitFor({ state: 'hidden' });
    const { inventory } = await saved(page);
    assert.deepEqual([inventory.wood, inventory.parts], [3, 1]);
    await page.waitForTimeout(500);
    await shot(page, 'pochodnie-po');
    assert.equal((await saved(page)).mode, 'interior');
    return page;
  },

  /** Światło w pokoju: cienie mebli uciekają od latarki i ognia, kurz w smugach, dom odsłaniany po wejściu. */
  async indoor(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:clear"]').click());
    const worldSeed = 'q2';
    setActiveWorldSeed(worldSeed);
    const location = createLocationState(worldSeed);
    enterInterior(location, HOUSE, 0, 0, 0, ranchHouse());
    const floor = getActiveFloor(location.activeInterior);
    const salon = floor.rooms.find((r) => r.id === 'salon');
    const stand = async (part, hour, change) => {
      await loadModified(page, (s) => {
        Object.assign(s, { worldSeed, mode: 'interior' });
        s.weather.gameHours = hour;
        s.location.activeBuildingId = HOUSE;
        s.location.returnPos = { x: houseEntrance()[0], y: houseEntrance()[1] };
        placeFamily(s, Math.round(salon.x + salon.w * part), Math.round(salon.y + salon.h * 0.55));
        s.survivalState.flashlight.active = false;
        s.survivalState.torch.active = false;
        change(s.survivalState);
      });
      await page.addStyleTag({ content: '#family-line, #search-toast { opacity: 0 !important }' });
    };
    await stand(0.5, 10, () => {});
    await page.waitForTimeout(900);
    await shot(page, 'pokoj-slonce');
    await stand(0.2, 23, (s) => { s.torch = { active: true, burnHoursLeft: 1.4, wetTimer: 0 }; });
    await shot(page, 'pokoj-ogien-1');
    await holdKey(page, 'd', 1300);
    await shot(page, 'pokoj-ogien-2');
    await stand(0.2, 23, (s) => Object.assign(s.flashlight, { owned: true, active: true, charge: 90 }));
    await holdKey(page, 'd', 350);
    await shot(page, 'pokoj-latarka-1');
    await holdKey(page, 'w', 350);
    await shot(page, 'pokoj-latarka-2');
    for (const [name, hour] of [['dzien', 11], ['noc', 23]]) {
      await loadModified(page, (s) => { s.mode = 'exterior'; s.location.activeBuildingId = null; s.weather.gameHours = hour; placeFamily(s, ...houseEntrance()); });
      await page.keyboard.press('e');
      for (let i = 1; i <= 3; i++) {
        await page.waitForTimeout(180);
        await shot(page, `pokoj-wejscie-${name}-${i}`);
      }
      await page.waitForTimeout(900);
      assert.equal((await saved(page)).mode, 'interior');
    }
    return page;
  },

  /** Jasność pokoju idzie za pogodą i porą dnia: w burzy i gradzie jest w nim wyraźnie ciemniej niż w pogodny dzień. */
  async roomweather(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const look = async (name, preset, hour, floor = 0, change = () => {}) => {
      await loadModified(page, (s) => {
        Object.assign(s, { worldSeed: 'q2', mode: 'interior' });
        s.weather.gameHours = hour;
        Object.assign(s.location, { activeBuildingId: HOUSE, floor, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
        s.survivalState.flashlight.active = false;
        s.survivalState.torch.active = false;
        s.prologFlags.firstDark = true;
        change(s);
      });
      await page.addStyleTag({ content: '#family-line, #search-toast { opacity: 0 !important }' });
      await page.evaluate((w) => document.querySelector(`[data-dev-action="weather:${w}"]`).click(), preset);
      await page.waitForTimeout(700);
      await shot(page, `pogoda-w-domu-${name}`);
      // Średnia jasność środka kadru, czyli samego domu
      return page.evaluate(() => {
        const game = document.querySelector('canvas');
        const c = Object.assign(document.createElement('canvas'), { width: 60, height: 30 }).getContext('2d');
        c.drawImage(game, game.width * 0.3, game.height * 0.3, game.width * 0.4, game.height * 0.4, 0, 0, 60, 30);
        const { data } = c.getImageData(0, 0, 60, 30);
        let sum = 0;
        for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
        return sum / (data.length / 4) / 3;
      });
    };
    const light = {};
    for (const [name, ...rest] of [
      ['pogodnie', 'clear', 11], ['mzawka', 'drizzle', 11], ['grad', 'hail', 11], ['ulewa', 'downpour', 11], ['mgla', 'fog_milk', 11],
      ['wieczor', 'clear', 20], ['noc', 'clear', 23], ['strych-grad', 'hail', 11, 2], ['piwnica', 'clear', 11, -1]
    ]) light[name] = await look(name, ...rest);
    if (process.env.SHOW) console.log(light);
    assert.ok(light.mzawka < light.pogodnie * 0.9 && light.mgla < light.pogodnie * 0.95, JSON.stringify(light));
    for (const name of ['grad', 'ulewa']) assert.ok(light[name] < light.pogodnie * 0.62 && light[name] > light.noc * 1.3, JSON.stringify(light));
    return page;
  },

  /** Trudność na ekranie startowym i w menu; w upał słońce i cień widać od razu w statusach. */
  async heat(browser) {
    const context = await browser.newContext({ viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const first = await context.newPage();
    await first.goto(`${ORIGIN}/index.html`);
    await first.locator('#start-difficulty button').first().waitFor();
    await first.locator('#intro').waitFor({ state: 'hidden', timeout: 20000 });
    await shot(first, 'trudnosc-start');
    await first.locator('#start-difficulty button', { hasText: 'ostra' }).tap();
    assert.equal(await first.evaluate(() => localStorage['postapo.difficulty.v1']), 'harsh');
    await context.close();

    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.tap('#menu-btn');
    await page.locator('#difficulty-btn').waitFor();
    assert.match(await page.locator('#difficulty-btn').innerText(), /właściwa/);
    await shot(page, 'trudnosc-menu');
    await page.locator('#difficulty-btn').tap();
    assert.match(await page.locator('#difficulty-btn').innerText(), /ostra/);
    const card = await page.locator('#game-menu-card').boundingBox();
    assert.ok(card.y >= 0 && card.y + card.height <= 423, `Menu mieści się na ekranie: ${card.y} ${card.height}`);
    await page.keyboard.press('Escape');

    await loadModified(page, (s) => { s.weather.gameHours = 12; placeFamily(s, 380, 290); });
    await page.evaluate(() => { document.querySelector('[data-dev-action="weather:heat"]').click(); });
    const statuses = page.locator('#clock-hud-statuses');
    await page.waitForFunction(() => /Pełne słońce/.test(document.getElementById('clock-hud-statuses').textContent));
    await shot(page, 'upal-slonce');
    // Rodzina staje pod ścianą domu
    await loadModified(page, (s) => placeFamily(s, ...houseEntrance()));
    await page.evaluate(() => { document.querySelector('[data-dev-action="weather:heat"]').click(); });
    await page.waitForFunction(() => /W cieniu/.test(document.getElementById('clock-hud-statuses').textContent));
    await shot(page, 'upal-cien');
    assert.ok(await statuses.isVisible());
    return page;
  },

  /** Przeczucie Matki przed frontem: zbliżenie, jej zdanie i powrót kadru. */
  async storm(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    const click = (action) => page.evaluate((a) => document.querySelector(`[data-dev-action="${a}"]`).click(), action);
    const isScene = (on) => page.waitForFunction((want) => document.body.classList.contains('is-cinematic') === want, on, { timeout: 30000 });
    await loadModified(page, (s) => {
      s.worldSeed = 'q2';
      s.weather.gameHours = 11;
      placeFamily(s, Math.round(getGlobalMainRoadX(330)) - 150, 330);
    });
    await click('weather:clear');
    await page.waitForTimeout(1500);
    await shot(page, 'burza-cisza');
    await click('weather:front');
    await isScene(true);
    await page.waitForTimeout(1200);
    await shot(page, 'burza-scena-1');
    await page.waitForTimeout(3000);
    await shot(page, 'burza-scena-2');
    // Zdanie czeka na ×, a zegar stoi
    const clock = (await saved(page)).weather.gameHours;
    await page.waitForTimeout(4000);
    await page.touchscreen.tap(200, 320);
    await page.waitForTimeout(300);
    assert.equal((await saved(page)).weather.gameHours, clock, 'Przy zapowiedzi gra stoi');
    await page.locator('#family-line.is-held .note-x').tap();
    await isScene(false);
    for (const [i, wait] of [4000, 6000].entries()) {
      await page.waitForTimeout(wait);
      await shot(page, `burza-front-${i + 1}`);
    }
    await click('weather:hail');
    await page.waitForTimeout(9000);
    await shot(page, 'burza-grad');
    await expectMove(page, 'S w gradzie', () => holdKey(page, 's'), 0, 1);
    return page;
  },

  /** Duży grad: cienie na ziemi, „Skulcie się”, trafienie, bieg i ślady po wszystkim. */
  async hailstrike(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await loadModified(page, (s) => {
      s.worldSeed = 'q2';
      s.weather.gameHours = 11;
      placeFamily(s, Math.round(getGlobalMainRoadX(330)) - 150, 330);
    });
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:hail"]').click());
    await page.waitForTimeout(4600);
    await shot(page, 'grad-cienie');
    await page.keyboard.press('e');
    await page.waitForTimeout(900);
    await shot(page, 'grad-skuleni');
    await page.waitForTimeout(7000);
    await shot(page, 'grad-trafienie');
    await expectMove(page, 'A w dużym gradzie', () => holdKey(page, 'a'), -1, 0);
    await shot(page, 'grad-bieg');
    const hail = await page.evaluate(() => document.querySelector('#family-line')?.textContent ?? '');
    assert.ok(hail.length > 0, 'Rodzina coś mówi w gradzie');
    await page.waitForTimeout(24000);
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:clear"]').click());
    await page.waitForTimeout(1500);
    await shot(page, 'grad-slady');
    return page;
  },

  /** Po opał: panel, kto i dokąd, czasem zdarzenie, scena czekania i powrót z drewnem. */
  async woodtrip(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    setActiveWorldSeed('q2');
    const location = createLocationState('q2');
    enterInterior(location, HOUSE, 0, 0, 0, ranchHouse());
    const salon = getActiveFloor(location.activeInterior).rooms.find((r) => r.id === 'salon');
    await loadModified(page, (s) => {
      Object.assign(s, { worldSeed: 'q2', mode: 'interior' });
      s.weather.gameHours = 11;
      s.inventory.wood = 0;
      s.survivalState.members.father.injury = { id: 'hail', t: 20, age: 2, infected: false };
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
      placeFamily(s, salon.x + salon.w / 2, salon.y + salon.h * 0.6);
    });
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:clear"]').click());
    await page.keyboard.press('Tab');
    await page.getByText('stłuczony bark, świeży uraz').click();
    await shot(page, 'uraz-opis');
    await page.getByText('Bark boli przy każdym ruchu').waitFor();
    await page.keyboard.press('Tab');
    await openPanel(page, 'rest');
    await shot(page, 'opal-panel');
    await page.locator('[data-key="wood-trip"]').last().click();
    const card = page.locator('#micro-event-card');
    await shot(page, 'opal-kto');
    await card.getByText('Idzie Matka').click();
    await shot(page, 'opal-dokad');
    await card.getByText('Dalej, po grubsze').click();
    await page.waitForTimeout(400);
    if (await card.isVisible()) {
      await shot(page, 'opal-zdarzenie');
      await page.locator('#micro-event-options button:not(:disabled)').last().click();
    }
    await page.waitForTimeout(4000);
    await shot(page, 'opal-scena');
    await card.getByText('Będzie czym palić').waitFor({ timeout: 30000 });
    await shot(page, 'opal-powrot');
    await card.getByText('Będzie czym palić').click();
    const after = await saved(page);
    assert.ok(after.inventory.wood >= 1 && after.weather.gameHours >= 13 && after.survivalState.woodTrips.count === 1);
    return page;
  },

  async paper(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    // Świat, w którym w domu na ranczu leży gazeta
    let worldSeed = '';
    let spot = null;
    for (let i = 0; !spot; i++) {
      worldSeed = `gazeta${i}`;
      setActiveWorldSeed(worldSeed);
      const location = createLocationState(worldSeed);
      spot = getPaper(createClippingState(), enterInterior(location, HOUSE, 0, 0, 0, ranchHouse()), worldSeed);
    }
    const stand = (hour, change = () => {}) => loadModified(page, (s) => {
      Object.assign(s, { worldSeed, mode: 'interior' });
      s.weather.gameHours = hour;
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
      placeFamily(s, spot.x, spot.y + 4);
      change(s.survivalState);
    });
    const isOpen = () => page.locator('#clipping').isVisible();
    await stand(11);
    await page.waitForTimeout(800);
    await shot(page, 'gazeta-w-pokoju');
    await page.keyboard.press('e');
    await page.waitForTimeout(1500);
    assert.ok(await isOpen(), 'Gazeta otwiera się z bliska');
    assert.match(await page.locator('#clipping h2').textContent(), /Bociany/);
    await shot(page, 'gazeta-1');
    await page.locator('#clipping').tap();
    assert.ok(!(await isOpen()));
    await page.waitForTimeout(700);
    assert.match(await page.locator('#family-line').textContent(), /bociany/);
    await shot(page, 'gazeta-rozmowa');
    for (let i = 1; i <= 8; i++) {
      await page.evaluate(() => document.querySelector('[data-dev-action="paper:next"]').click());
      await page.waitForTimeout(500);
      const fits = await page.evaluate(() => {
        const sheet = document.querySelector('#clipping article');
        return sheet.scrollHeight <= sheet.clientHeight + 1;
      });
      assert.ok(fits, `Wycinek ${i} mieści się na kartce`);
      if (i > 1) await shot(page, `gazeta-${i}`);
      await page.locator('#clipping .note-x').tap();
    }
    await stand(23);
    await page.waitForTimeout(500);
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
    assert.ok(!(await isOpen()), 'Po ciemku nikt nie czyta');
    await stand(23, (s) => Object.assign(s.flashlight, { owned: true, active: true, charge: 90 }));
    await page.waitForTimeout(500);
    await page.keyboard.press('e');
    await page.waitForTimeout(900);
    assert.ok(await isOpen());
    await shot(page, 'gazeta-noc');
    return page;
  },

  async omen(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    const { worldSeed } = await saved(page);
    const hour = await page.evaluate(async (seed) => {
      const m = await import('./js/weather.js');
      const world = await import('./js/world.js');
      const st = m.createWeatherState(world.seedToUint32(seed));
      let prev = st.phase;
      for (let i = 0; i < 9000; i++) {
        m.advanceWeather(st, 6);
        if (st.phase === 'FRONT_APPROACH' && prev === 'WINDOW' && st.gameHours % 24 > 9 && st.gameHours % 24 < 17) return st.gameHours - 0.15;
        prev = st.phase;
      }
      return null;
    }, worldSeed);
    await loadModified(page, (s) => { s.weather.gameHours = hour; placeFamily(s, 380, 290); });
    await page.waitForFunction(() => document.body.classList.contains('is-cinematic'), null, { timeout: 30000 });
    await page.waitForTimeout(1500);
    await shot(page, 'przeczucie');
    assert.ok(await page.locator('#family-line:not([hidden])').isVisible(), 'Matka mówi o zmianie pogody');
    await page.waitForFunction(() => !document.body.classList.contains('is-cinematic'), null, { timeout: 15000 });
    return page;
  },

  async desktop(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    // Otwarta szosa na południe od rancza: brak przeszkód w każdą stronę
    await loadModified(page, (s) => placeFamily(s, 340 + 0.4 * 270, 270));
    await expectMove(page, 'S', () => holdKey(page, 's'), 0, 1);
    await expectMove(page, 'W', () => holdKey(page, 'w'), 0, -1);
    await expectMove(page, 'D', () => holdKey(page, 'd', 500), 1, 0);
    await expectMove(page, 'A', () => holdKey(page, 'a', 500), -1, 0);
    await expectMove(page, 'Klik w teren', async () => {
      await page.mouse.click(...(await canvasPoint(page, 40, 90)));
      await page.waitForTimeout(1500);
    }, 0, 1);
    await shot(page, 'desktop');
    return page;
  },

  async paths(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    const [ox, oy] = RANCH_ORIGIN;
    // [opis, start, cel]: płot od szosy (zgłoszenie Arka), przez całe podwórko, za silos, na zewnątrz
    const trips = [
      ['płot od szosy', [323, 312], [440, 285]],
      ['przy samym płocie', [464, 249], [523, 311]],
      ['z podwórka za płot', [440, 285], [420, 340]],
      ['dookoła stodoły', [440, 285], [390, 150]],
      ['z pola na podwórko', [ox + 520, oy + 60], [420, 245]]
    ];
    for (const [label, from, to] of trips) {
      await loadModified(page, (s) => placeFamily(s, ...from));
      const start = father(await saved(page));
      const cam = [Math.round(start.x - 480), Math.round(start.y - 270)];
      const box = await page.locator('canvas').first().boundingBox();
      const k = box.width / 960;
      await page.evaluate(() => (window.__t = performance.now()));
      await page.mouse.click(box.x + (to[0] - cam[0]) * k, box.y + (to[1] - cam[1]) * k);
      let end;
      for (let i = 0; i < 30; i++) {
        await page.waitForTimeout(500);
        end = father(await saved(page));
        if (Math.hypot(end.x - to[0], end.y - to[1]) < 10) break;
      }
      const off = Math.hypot(end.x - to[0], end.y - to[1]);
      assert.ok(off < 10, `${label}: stanęli ${off.toFixed(0)} px od celu (${end.x.toFixed(0)}, ${end.y.toFixed(0)})`);
    }
    return page;
  },

  async home(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    await loadModified(page, (s) => {
      placeFamily(s, ...houseEntrance());
      Object.assign(s.inventory, { food: 5, water: 5, wood: 5 });
    });
    assert.match(await promptText(page), /Wejdź do domu/);
    await page.keyboard.press('e');
    await page.waitForTimeout(1200);
    assert.equal((await saved(page)).mode, 'interior', 'Klawisz E powinien wprowadzić do domu');

    await loadModified(page, (s) => placeFamily(s, ...furnitureSpot(s.worldSeed)));
    await shot(page, 'mebel-przed');
    assert.match(await promptText(page), /Przeszukaj/);
    await page.keyboard.press('e');
    await page.waitForTimeout(400);
    const searched = (s) => s.location.visited[`interior:${HOUSE}`].searched;
    assert.equal(searched(await saved(page)).length, 1);
    assert.ok(!(await saved(page)).survivalState.hunting.hasBow, 'W meblach mieszkalnych nie ma łuku');
    await shot(page, 'mebel-po');

    const before = await saved(page);
    await openPanel(page, 'cook');
    // Wspólne śniadanie, potem rosół: 2,5 h przy ogniu, posiłek i zapis
    await page.click('[data-key="eat-together"]');
    await shot(page, 'posilek');
    assert.match(await page.locator('.cp-side').innerText(), /Śniadanie\s+już jedliście[\s\S]*Obfite śniadanie\s+już jedliście[\s\S]*Kolacja/);
    await page.click('[data-key="pot-toggle"]');
    await page.click('[data-key="cook-broth"]');
    const cooked = await stored(page);
    assert.ok(cooked.weather.gameHours - before.weather.gameHours >= 2.5, 'Gotowanie zabiera czas');
    assert.equal(cooked.inventory.food, before.inventory.food - 3, 'Śniadanie i rosół');
    await openPanel(page, 'rest');
    await page.locator('[data-key="rest-night"]').click();
    await page.waitForTimeout(3000);
    const after = await saved(page);
    assert.ok(after.weather.gameHours - before.weather.gameHours >= 6, 'Nocleg trwa 6 h');
    assert.equal(after.inventory.wood, before.inventory.wood - 3);
    assert.equal(after.inventory.water, before.inventory.water - 2, 'Nocleg nie zabiera Wody');
    assert.ok((await stored(page, CHECKPOINT)).weather.gameHours > before.weather.gameHours, 'Nocleg tworzy punkt powrotu');

    await reload(page);
    await page.waitForTimeout(900);
    const reloaded = await saved(page);
    assert.equal(reloaded.mode, 'interior');
    assert.deepEqual(searched(reloaded), searched(after), 'Przeszukany mebel przetrwał F5');

    // Dziennik w schowku: stan przed posiłkiem i po nim, także po ponownym otwarciu gry
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await loadModified(page, (s) => {
      s.survivalState.meals = null;
      Object.assign(s.inventory, { food: 8, water: 8 });
      s.weather.gameHours = 31;
      for (const m of Object.values(s.survivalState.members)) Object.assign(m, { food: 30, water: 30 });
    });
    await openPanel(page, 'cook');
    await shot(page, 'sniadanie-glodni');
    await page.click('[data-key="eat-together"]');
    await reload(page);
    await page.click('#menu-btn');
    await page.click('#copy-log-btn');
    await page.getByText('Skopiowano').waitFor();
    await shot(page, 'menu-dziennik');
    const log = await page.evaluate(() => navigator.clipboard.readText());
    if (process.env.SHOTS) console.log(log);
    assert.match(log, /przed: EatTogether breakfast \| O w30 j30/);
    assert.match(log, /cała rodzina zjadła razem/);
    return page;
  },

  async power(browser) {
    const page = await openGame(browser, { ...devices['Pixel 7 landscape'] });
    await loadModified(page, (s) => {
      placeFamily(s, 524, 205);
      Object.assign(s.inventory, { food: 5, water: 5, wood: 0, fuel: 1, parts: 1 });
      s.weather.gameHours = 23;
    });
    const action = page.locator('#mobile-action-btn');
    assert.equal(await action.textContent(), 'Sprawdź');
    await action.tap();
    await page.waitForTimeout(300);
    await shot(page, 'agregat-usterka');
    assert.match(await page.locator('#micro-event-options button').first().textContent(), /naprawia/, 'Dotknięcie przycisku akcji nie wybiera od razu opcji karty');
    await page.locator('#micro-event-options button').first().tap(); // naprawa
    await page.locator('#micro-event-options button').first().tap(); // paliwo
    await page.locator('#mobile-light-btn').tap();
    await page.waitForTimeout(400);
    const fueled = await saved(page);
    await shot(page, 'latarka');
    const family = (await page.locator('#family-btn').boundingBox());
    const light = (await page.locator('#mobile-light-btn').boundingBox());
    assert.ok(light.y >= family.y + family.height && Math.abs(light.x + light.width - family.x - family.width) < 2, 'Latarka stoi pod „rodzina”');
    assert.deepEqual([fueled.inventory.fuel, fueled.inventory.parts, fueled.survivalState.flashlight.active], [0, 0, true]);
    await shot(page, 'agregat');

    // Zapomniane światło w dzień: podpowiedź przy rodzinie, po zgaszeniu nic nie zostaje
    await loadModified(page, (s) => {
      placeFamily(s, 524, 205);
      s.weather.gameHours = 12;
      s.survivalState.flashlight.active = true;
      Object.assign(s.survivalState.torch, { active: true, burnHoursLeft: 1 });
    });
    await page.locator('#torch-btn.is-forgotten').waitFor();
    await shot(page, 'swiatlo-zapomniane');
    await page.locator('#torch-btn').tap();
    await page.locator('#mobile-light-btn').tap();
    await page.waitForTimeout(200);
    assert.ok(await page.locator('#mobile-light-btn').isHidden() && await page.locator('#torch-btn').isHidden());

    await loadModified(page, (s) => placeFamily(s, ...houseEntrance()));
    await action.tap();
    await page.waitForTimeout(1300);
    await shot(page, 'dom-z-pradem');
    await openPanel(page, 'rest');
    await shot(page, 'panel-z-pradem');
    await page.tap('[data-key="rest-night"]');
    const slept = await stored(page);
    assert.equal(slept.inventory.wood, 0, 'Przy prądzie nocleg nie wymaga Opału');
    assert.ok(slept.survivalState.flashlight.charge > fueled.survivalState.flashlight.charge);
    return page;
  },

  async nightfall(browser) {
    const page = await openGame(browser, { isEvening: true, isTutored: true, viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const line = page.locator('#family-line:not([hidden])');
    const waitLine = (re) => page.waitForFunction((src) => {
      const el = document.querySelector('#family-line');
      return !el.hidden && new RegExp(src).test(el.textContent);
    }, re.source, { timeout: 25000 }).catch(async () => { await shot(page, 'zmierzch-blad'); throw new Error(`Brak kwestii ${re}`); });
    await waitLine(/przenocujmy/);
    await page.waitForTimeout(900);
    await shot(page, 'zmierzch-start');
    const [x, y] = houseEntrance();
    const first = await saved(page);
    assert.deepEqual([first.weather.startHour, first.prologFlags.firstPower], [20.25, false]);
    await page.keyboard.down('w');
    await waitLine(/zupełnie ciemno/);
    await page.keyboard.up('w');
    await page.waitForTimeout(900);
    await shot(page, 'zmierzch-prog');
    await page.touchscreen.tap(300, 380);
    await waitLine(/stoi chyba agregat/);
    await page.touchscreen.tap(300, 380);
    await waitLine(/Jeśli ruszy/);
    await page.waitForTimeout(900);
    await shot(page, 'zmierzch-agregat');
    await page.touchscreen.tap(300, 380);
    await page.locator('#lesson-hint.is-shown').waitFor();
    await page.waitForTimeout(1500);
    await shot(page, 'zmierzch-podpowiedz');
    assert.match(await page.locator('#lesson-hint').innerText(), /agregat/);

    // Dalszy ciąg przy agregacie, z tego samego zapisu
    const state = await saved(page);
    placeFamily(state, 524, 205);
    await page.evaluate(([save, key]) => {
      localStorage[key] = save;
      Storage.prototype.setItem = () => {};
    }, [JSON.stringify(state), SAVE]);
    await reload(page);
    await waitLine(/zupełnie ciemno/);
    await page.waitForFunction(() => !document.body.classList.contains('is-cinematic'), null, { timeout: 25000 });
    await page.locator('#mobile-action-btn').tap();
    await page.waitForTimeout(300);
    await shot(page, 'zmierzch-karta-naprawa');
    const option = page.locator('#micro-event-options button').first();
    await option.tap();
    await page.waitForTimeout(300);
    await shot(page, 'zmierzch-karta-bak');
    assert.match(await page.locator('#micro-event-card').innerText(), /8 h prądu/);
    await option.tap();
    await waitLine(/Świeci się/);
    await page.waitForTimeout(900);
    await shot(page, 'zmierzch-okna');
    await page.touchscreen.tap(300, 380);
    await waitLine(/na całą noc warto/);
    await page.touchscreen.tap(300, 380);
    await page.waitForTimeout(600);
    assert.match(await line.textContent(), /na całą noc warto/, 'Zdanie Matki czeka na ×');
    await shot(page, 'zmierzch-matka');
    await page.locator('#family-line .note-x').tap();
    await page.waitForFunction(() => /wejdźcie do domu/.test(document.querySelector('#lesson-hint.is-shown')?.textContent ?? ''));
    await shot(page, 'zmierzch-do-domu');

    const lit = await saved(page);
    placeFamily(lit, x, y);
    await page.evaluate(([save, key]) => {
      localStorage[key] = save;
      Storage.prototype.setItem = () => {};
    }, [JSON.stringify(lit), SAVE]);
    await reload(page);
    await page.waitForTimeout(900);
    await page.locator('#mobile-action-btn').tap();
    await waitLine(/Grzejnik działa/);
    await shot(page, 'zmierzch-dom');
    await openPanel(page, 'rest');
    await shot(page, 'zmierzch-postoj');
    await page.tap('[data-key="rest-night"]');
    const slept = await stored(page);
    assert.deepEqual([slept.inventory.wood, slept.inventory.fuel, slept.weather.phase], [2, 0, 'WINDOW'], 'Noc przy prądzie nie zużywa Opału, a poranek jest spokojny');
    assert.ok(slept.weather.gameHours >= 29.5 && slept.weather.gameHours < 30);
    return page;
  },

  async floors(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    const interior = enterInterior(createLocationState((await saved(page)).worldSeed), HOUSE, 0, 0, 0, ranchHouse());
    /** Punkt ekranu nad danym miejscem piętra. */
    const floorPoint = async (floor, x, y) => {
      const box = await page.locator('canvas').first().boundingBox();
      const k = (box.width / 960) * getAdaptiveInteriorZoom(1280);
      const dx = x - floor.w / 2;
      const dy = y - (floor.h - floor.backWallH + floor.foundationH) / 2;
      const [ca, sa] = [Math.cos(INTERIOR_TARGET_ANGLE), Math.sin(INTERIOR_TARGET_ANGLE)];
      return [box.x + box.width / 2 + (dx * ca - dy * sa) * k, box.y + box.height / 2 + (dx * sa + dy * ca) * k];
    };
    for (const [level, name] of [[2, 'poddasze'], [-1, 'piwnica']]) {
      const link = interior.floors[0].links.find((l) => l.to === level);
      await loadModified(page, (s) => {
        s.mode = 'interior';
        s.location.activeBuildingId = HOUSE;
        s.location.floor = 0;
        s.location.returnPos = { x: houseEntrance()[0], y: houseEntrance()[1] };
        placeFamily(s, link.x + link.w / 2, link.y + link.h + 6);
      });
      await page.keyboard.press('e');
      await page.waitForTimeout(600);
      assert.equal((await saved(page)).location.floor, level, `Wejście: ${name}`);
      await reload(page);
      await page.waitForTimeout(900);
      assert.equal((await saved(page)).location.floor, level, `${name} po F5`);
      await shot(page, name);
      await page.keyboard.press('e');
      await page.waitForTimeout(600);
      assert.equal((await saved(page)).location.floor, 0, `Powrót: ${name}`);

      // Jedno stuknięcie od progu domu: rodzina dochodzi i od razu przechodzi
      const floor = interior.floors[0];
      await loadModified(page, (s) => placeFamily(s, floor.spawn.x, floor.spawn.y));
      await shot(page, `stukniecie-${name}`);
      await page.mouse.click(...(await floorPoint(floor, link.x + link.w / 2, link.y + link.h / 2)));
      let level2 = 0;
      for (let i = 0; i < 24 && level2 !== level; i++) {
        await page.waitForTimeout(500);
        level2 = (await saved(page)).location.floor;
      }
      assert.equal(level2, level, `Stuknięcie w przejście: ${name}`);
    }

    // Mebel: jedno kliknięcie tylko prowadzi, przeszukuje podwójne, także tuż przy rodzinie
    const floor = interior.floors[0];
    const item = floor.furniture.find((f) => f.searchable && Math.hypot(f.x - floor.spawn.x, f.y - floor.spawn.y) > 60);
    const searched = async () => Object.values((await saved(page)).location.visited).some((v) => JSON.stringify(v.searched).includes(item.id));
    await loadModified(page, (s) => { s.location.floor = 0; placeFamily(s, floor.spawn.x, floor.spawn.y); });
    const spot = await floorPoint(floor, item.x + item.w / 2, item.y + item.h - 2);
    await page.mouse.click(...spot);
    let last = null;
    for (let i = 0; i < 24; i++) {
      await page.waitForTimeout(700);
      const now = father(await saved(page));
      if (last && Math.hypot(now.x - last.x, now.y - last.y) < 0.5 && Math.hypot(now.x - floor.spawn.x, now.y - floor.spawn.y) > 20) break;
      last = now;
    }
    assert.equal(await searched(), false, 'Po dojściu mebel czeka na decyzję');
    await page.mouse.dblclick(...spot);
    await page.waitForTimeout(300);
    assert.equal(await searched(), true, 'Podwójne kliknięcie przeszukuje mebel, a nie otwiera panelu rodziny');
    assert.equal(await page.locator('#camp-panel-backdrop.is-open').count(), 0);
    return page;
  },

  /** Telefon: joystick nie wchodzi sam na schody, przycisk akcji drugim palcem, napis o znalezisku nad ciemnością piwnicy. */
  async stairs(browser) {
    const page = await openGame(browser, devices['Pixel 7 landscape']);
    const interior = enterInterior(createLocationState((await saved(page)).worldSeed), HOUSE, 0, 0, 0, ranchHouse());
    const link = interior.floors[0].links.find((l) => l.to === -1);
    await loadModified(page, (s) => {
      s.mode = 'interior';
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
      placeFamily(s, link.x + link.w / 2, link.y + link.h + 10);
    });
    if (!(await page.locator('#joystick-base').isVisible())) {
      await page.tap('#menu-btn');
      await page.tap('#mobile-mode-btn');
      await page.tap('#menu-resume-btn');
    }
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const middle = async (id) => {
      const b = await page.locator(id).boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const stick = { ...(await middle('#joystick-base')), id: 1 };
    const up = { ...stick, y: stick.y - 45 };
    const floor = async () => (await saved(page)).location.floor;
    await touch('touchStart', [stick]);
    await touch('touchMove', [up]);
    await page.waitForTimeout(1600);
    assert.equal(await floor(), 0, 'Sam marsz nie zmienia kondygnacji');
    await touch('touchEnd', []);
    await page.waitForTimeout(150);
    // Drugi palec na przycisku, gdy pierwszy trzyma joystick
    const button = { ...(await middle('#pad-action-btn')), id: 2 };
    for (const level of [-1, 0]) {
      await touch('touchStart', [stick]);
      await touch('touchStart', [stick, button]);
      await touch('touchEnd', [stick]);
      await page.waitForTimeout(400);
      assert.equal(await floor(), level, 'Przycisk pod prawym kciukiem przy trzymanym joysticku');
      await touch('touchEnd', []);
    }
    const item = interior.floors[-1].furniture.find((f) => f.searchable);
    await loadModified(page, (s) => {
      s.location.floor = -1;
      placeFamily(s, item.x + item.w / 2, item.y + item.h + 5);
    });
    assert.equal(await page.locator('#mobile-action-btn').textContent(), 'Przeszukaj');
    await shot(page, 'pad-przeszukaj');
    await page.tap('#pad-action-btn');
    await page.waitForTimeout(250);
    assert.ok(!(await saved(page)).survivalState.hunting.hasBow, 'Łuku nie ma na ranczu');
    return page;
  },

  async scenario(browser) {
    const page = await openGame(browser, devices['Pixel 7 landscape']);
    const card = page.locator('#micro-event-card');
    await page.tap('#menu-btn');
    await page.tap('#dev-panel-toggle-btn');
    await page.tap('#scenario-random-btn');
    await page.tap('#scenario-random-btn');
    await card.waitFor();
    const first = await saved(page);
    const number = Number(first.worldSeed.split('-')[1]);
    assert.ok((await card.innerText()).includes(`Test ${number}`));
    await shot(page, 'scenariusz');
    // Odświeżenie wraca do gry, a „Powtórz” daje dokładnie ten sam start
    await reload(page);
    await page.waitForTimeout(500);
    assert.equal((await saved(page)).worldSeed, first.worldSeed);
    await page.tap('#menu-btn');
    await page.tap('#dev-panel-toggle-btn');
    await page.tap('#scenario-repeat-btn');
    await card.waitFor();
    const again = await saved(page);
    for (const key of ['family', 'inventory', 'survivalState']) assert.deepEqual(again[key], first[key], key);
    return page;
  },

  async risk(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    const enterAt = (seed, house, door, level, spot) => loadModified(page, (s) => {
      s.worldSeed = seed;
      s.worldMemory = null;
      s.mode = 'interior';
      Object.assign(s.location, { activeBuildingId: house.id, floor: level, returnPos: door, visited: {} });
      Object.assign(s.inventory, { meds: 2, parts: 2 });
      placeFamily(s, ...spot);
    });
    const cardText = () => page.locator('#micro-event-card').innerText();
    /** Szczelina z dala od schodów, bo tuż przy nich przycisk akcji wybiera zejście. */
    const gapOf = (seed, level) => {
      const { gap, links } = enterInterior(createLocationState(seed), HOUSE, 0, 0, 0, ranchHouse()).floors[level];
      return gap && links.every((l) => Math.abs(l.x + l.w / 2 - gap.x - 7) > 50) ? gap : null;
    };
    /** Pierwszy numer świata z pasującą szczeliną, więc zmiany generatora nie psują scenariusza. */
    const findGap = (level, fits) => {
      for (let i = 0; i < 400; i++) {
        const gap = gapOf(`ryzyko-${i}`, level);
        if (gap && fits(gap)) return [`ryzyko-${i}`, gap];
      }
      throw new Error(`Brak szczeliny na poziomie ${level}`);
    };
    const ranchDoor = { x: houseEntrance()[0], y: houseEntrance()[1] };

    // Zablokowane wejście w domu przy szosie: łom, koszt czasu, przejście otwarte
    setActiveWorldSeed('lom-7');
    let farm = null;
    for (let cy = -9; cy < 10 && !farm; cy++) {
      for (let cx = -3; cx < 4 && !farm; cx++) farm = buildChunkData(cx, cy).buildings.find((b) => b.levels?.cellar === 'blocked');
    }
    const link = enterInterior(createLocationState('lom-7'), farm.id, 0, 0, 0, farm).floors[0].links.find((l) => l.to === -1);
    await enterAt('lom-7', farm, { x: farm.x, y: farm.y + 24 }, 0, [link.x + link.w / 2, link.y + link.h + 6]);
    const start = await saved(page);
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
    await shot(page, 'wlaz-karta');
    for (let i = 0; i < 6 && /Zamknięty właz/.test(await cardText()); i++) {
      await page.keyboard.press('1');
      await page.waitForTimeout(400);
      if ((await saved(page)).location.visited[`interior:${farm.id}`].opened.length) break;
      await page.keyboard.press('e');
      await page.waitForTimeout(300);
    }
    const opened = await saved(page);
    assert.deepEqual(opened.location.visited[`interior:${farm.id}`].opened, [-1]);
    assert.ok(opened.weather.gameHours - start.weather.gameHours > 0.4 && opened.inventory.parts < 2);
    await page.keyboard.press('e');
    await page.waitForTimeout(600);
    assert.equal((await saved(page)).location.floor, -1, 'Otwartym włazem da się zejść');

    // Zadrapania i leki
    let [seed, gap] = findGap(-1, (g) => g.kind === 'scratch' && !g.worry);
    await enterAt(seed, { id: HOUSE }, ranchDoor, -1, [gap.x + 7, gap.y + 7]);
    await shot(page, 'szczelina');
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
    await page.keyboard.press('1');
    await page.waitForTimeout(300);
    assert.match(await cardText(), /Zadrapania/);
    await page.keyboard.press('1');
    await page.waitForTimeout(300);
    assert.ok((await saved(page)).survivalState.members.child.health > 90);

    // Przestroga Matki, śmierć, „Zły sen”
    [seed, gap] = findGap(2, (g) => g.kind === 'deadly' && g.fate < 0.5);
    await enterAt(seed, { id: HOUSE }, ranchDoor, 2, [gap.x + 7, gap.y + 7]);
    const rested = await saved(page); // odpoczynek, do którego wróci „Zły sen”
    assert.ok(rested.worldMemory.known.length > 0, 'Zapis pamięta poznane miejsca');
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
    await page.keyboard.press('1');
    await page.waitForTimeout(300);
    assert.match(await cardText(), /złe przeczucie/);
    await shot(page, 'przeczucie');
    await page.keyboard.press('2');
    await page.waitForTimeout(4000);
    const woke = await saved(page);
    assert.ok(woke.survivalState.members.child.health > 0 && woke.worldMemory.epoch > 0, 'Pobudka ze zmienionym światem');
    assert.equal(woke.worldSeed, seed);
    return page;
  },

  async stop(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    // Stały świat: nie w każdym jest woda blisko szosy
    await loadModified(page, (s) => { s.worldSeed = 'q2'; });
    // Postój w drodze: czas i woda, bez zapisu
    const before = await saved(page);
    await openPanel(page, 'rest');
    await shot(page, 'postoj-panel');
    const timer = page.locator('.cp-stepper');
    await page.locator('[data-key="stop-more"]').click();
    assert.match(await timer.innerText(), /1,5 h/);
    await page.locator('[data-key="stop-less"]').click();
    assert.match(await timer.innerText(), /1 h/);
    await page.locator('[data-key="rest-short"]').click();
    const stored = await page.evaluate((k) => JSON.parse(localStorage[k]).weather.gameHours, SAVE);
    assert.ok(stored < before.weather.gameHours + 0.5, 'Postój w drodze nie zapisuje gry');
    // Czasem po postoju wyskakuje zdarzenie i zamyka panel
    const eventCard = page.locator('#micro-event-card');
    if (await eventCard.isVisible()) {
      await page.keyboard.press('Escape');
      while (await eventCard.isVisible()) await page.locator('#micro-event-options button:not(:disabled)').last().click();
    } else await page.keyboard.press('Tab');
    const after = await saved(page);
    assert.ok(after.weather.gameHours - before.weather.gameHours >= 1);
    assert.equal(after.inventory.water, before.inventory.water);

    // Zdarzenie na postoju: po kilku próbach musi się trafić, pokazuje wybór i skutek
    await loadModified(page, (s) => Object.assign(s.inventory, { food: 5, water: 12, wood: 3, parts: 2 }));
    for (let i = 0; i < 12 && !(await eventCard.isVisible()); i++) {
      if (!(await page.locator('[data-key="rest-short"]').isVisible())) await openPanel(page, 'rest');
      await page.locator('[data-key="rest-short"]').click();
    }
    assert.ok(await eventCard.isVisible(), 'Na postoju trafia się zdarzenie');
    await shot(page, 'zdarzenie-wybor');
    await page.locator('#micro-event-options button:not(:disabled)').first().click();
    await shot(page, 'zdarzenie-skutek');
    await eventCard.getByText('Idziemy dalej').click();
    assert.ok(!(await eventCard.isVisible()));

    // Brzeg rzeki albo stawu: przegotowana woda, a w ulewie tylko surowa
    const seed = after.worldSeed;
    let bank = null;
    for (let y = 700; y < 6000 && !bank; y += 20) {
      for (let dx = 120; dx < 420 && !bank; dx += 10) {
        const x = getGlobalMainRoadX(y) + dx;
        if (!getWaterAt(seed, x, y).isWater && getWaterAt(seed, x + 14, y).depth > 0.05) bank = [x, y];
      }
    }
    assert.ok(bank, 'Przy szosie jest woda');
    await loadModified(page, (s) => {
      placeFamily(s, ...bank);
      Object.assign(s.inventory, { water: 0, wood: 2 });
    });
    const choice = page.locator('#micro-event-card');
    await page.keyboard.press('e');
    await shot(page, 'woda-z-brzegu');
    await choice.getByText('Przegotuj i nabierz').click();
    assert.deepEqual((({ water, wood }) => [water, wood])((await saved(page)).inventory), [3, 1]);
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:downpour"]').click());
    await page.waitForTimeout(300);
    await page.keyboard.press('e');
    assert.ok(await choice.getByText('Przegotuj i nabierz').isDisabled(), 'W ulewie nie ma ognia');
    await choice.getByText('Napij się i nabierz').click();
    const drunk = await saved(page);
    assert.ok(drunk.inventory.water === 6 && drunk.survivalState.members.child.water > 85);

    // Szopa: zbliżenie i menu, czas płynie, odpoczynek z zapisem, przeszukanie, wyjście
    const dev = (action) => page.evaluate((a) => document.querySelector(`[data-dev-action="${a}"]`).click(), action);
    const shed = createRanchBuildings(...RANCH_ORIGIN, Math.atan2(-0.27, 1)).find((b) => b.id === 'ranch_tool_shed');
    const [ex, ey] = [shed.door.offsetX, shed.d / 2 + 7];
    await loadModified(page, (s) => {
      placeFamily(s, shed.x + ex * Math.cos(shed.angle) - ey * Math.sin(shed.angle), shed.y + ex * Math.sin(shed.angle) + ey * Math.cos(shed.angle));
      s.inventory.water = 4;
    });
    await dev('weather:downpour');
    await page.keyboard.press('e');
    await page.waitForTimeout(1200);
    const card = page.locator('#micro-event-card');
    assert.match(await card.innerText(), /Szopa narzędziowa/);
    await shot(page, 'szopa-menu');
    const t0 = (await saved(page)).weather.gameHours;
    await page.waitForTimeout(1500);
    assert.ok((await saved(page)).weather.gameHours > t0, 'W szopie czas płynie');
    await shot(page, 'szopa-menu');
    await card.getByText('Schronienie').click();
    await page.locator('[data-key="act-cook"]').click();
    await page.locator('[data-key="pot-toggle"]').click();
    await page.locator('[data-key="cook-broth"]').waitFor();
    await page.locator('[data-key="close"]').click();
    await page.locator('[data-key="close"]').click();
    await page.waitForTimeout(200);
    await card.getByText('Schronienie').click();
    await shot(page, 'szopa-schronienie');
    await page.locator('[data-key="act-rest"]').click();
    await shot(page, 'szopa-postoj');
    await page.locator('[data-key="wait-go"]').click();
    const rested = await page.evaluate((k) => JSON.parse(localStorage[k]), SAVE);
    assert.ok(rested.mode === 'interior' && rested.location.activeBuildingId === 'ranch_tool_shed' && rested.weather.gameHours > t0 + 0.9);
    await page.waitForTimeout(200);
    await reload(page);
    await page.waitForTimeout(900);
    assert.match(await card.innerText(), /Szopa narzędziowa/, 'Zapis wraca do szopy');
    await card.getByText('Schronienie').click();
    await page.locator('[data-key="act-rest"]').click();
    assert.ok(await page.locator('[data-key="rest-night"]').isVisible());
    await page.locator('[data-key="close"]').click();
    await page.locator('[data-key="close"]').click();
    await page.waitForTimeout(200);
    await card.getByText('Przeszukujemy').click();
    await page.waitForTimeout(300);
    if (!/Wychodzimy/.test(await card.innerText())) await page.keyboard.press('1');
    await page.waitForTimeout(300);
    assert.ok(!/Przeszukujemy/.test(await card.innerText()), 'Szopę przeszukuje się raz');
    await card.getByText('Wychodzimy').click();
    await page.waitForTimeout(1200);
    const out = await saved(page);
    assert.ok(out.mode === 'exterior' && Math.hypot(father(out).x - shed.x, father(out).y - shed.y) < 40);

    // Pogoda i pora dnia widoczne wokół domu
    await loadModified(page, (s) => {
      s.mode = 'interior';
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
      placeFamily(s, 148, 150);
    });
    for (const action of ['weather:clear', 'weather:downpour', 'weather:fog_milk', 'time:23']) {
      if (action === 'time:23') await dev('weather:clear');
      await dev(action);
      await page.waitForTimeout(250);
      await shot(page, `dom-${action.replace(':', '-')}`);
    }
    return page;
  },

  /** Ciepła noc bez Opału i noc, w której pogoda się załamuje. */
  async nights(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, hasTouch: true, isMobile: true });
    const HOUR = 45; // drugi wieczór: pierwsze okno pogody zawsze kończy się przed 21:00
    /** Szuka świata, w którym wieczorem zapowiada się taka noc. */
    const findNight = (wanted) => {
      for (let seed = 1; seed < 4000; seed++) {
        const weather = createWeatherState(seed);
        advanceWeather(weather, 60 * (HOUR - weather.gameHours));
        const sign = getNightSign(weather, false);
        if (sign.mood === 'mild' && Boolean(sign.breaksIn) === wanted) return seed;
      }
      throw new Error('Brak takiej nocy');
    };
    const goToBed = async (seed, wood) => {
      await loadModified(page, (s) => {
        s.worldSeed = seed;
        s.weather = { gameHours: HOUR };
        s.survivalState.worldCondition = null;
        s.mode = 'interior';
        Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
        placeFamily(s, 148, 150);
        Object.assign(s.inventory, { wood });
      });
      await openPanel(page, 'rest');
    };
    await goToBed(findNight(false), 3);
    await shot(page, 'noc-ciepla');
    assert.match(await page.locator('.cp-side').innerText(), /(Matka|Ojciec|Dziecko): [\s\S]*Noc bez ognia/);
    await page.locator('[data-key="rest-cold"]').click();
    await page.waitForTimeout(300);
    const calm = await stored(page, CHECKPOINT);
    assert.equal(calm.inventory.wood, 3);
    assert.ok(calm.weather.gameHours >= HOUR + 6 && calm.survivalState.members.child.warmth > 50);

    const card = page.locator('#micro-event-card');
    for (const [choice, left] of [['rozpala ogień', 1], ['czekają do rana', 3]]) {
      await goToBed(findNight(true), 3);
      await page.locator('[data-key="rest-cold"]').click();
      await card.getByText(choice).waitFor();
      await shot(page, `noc-zalamanie-${left}`);
      await card.getByText(choice).click();
      await page.waitForTimeout(300);
      const morning = await stored(page, CHECKPOINT);
      assert.equal(morning.inventory.wood, left);
      assert.ok(Math.abs(morning.weather.gameHours - HOUR - 6) < 0.3, 'Noc trwa 6 h razem z przebudzeniem');
      assert.equal(morning.survivalState.members.child.warmth < 50, left === 3);
    }
    return page;
  },

  async scene(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
    const scene = page.locator('#rest-scene');
    const sentence = page.locator('#rest-text');
    /** Ogląda scenę do końca i zwraca zdania, które się pokazały. */
    const watch = async (name) => {
      await scene.waitFor();
      const talk = page.locator('#family-line.is-talk:not([hidden])');
      const spoken = [];
      assert.ok(!(await page.locator('#camp-panel-backdrop').isVisible()), 'Scena zasłania panel');
      const seen = [];
      while (await scene.isVisible()) {
        const text = await sentence.textContent();
        const line = await talk.evaluateAll((list) => list[0]?.textContent ?? ''); // kwestia może zniknąć w każdej chwili
        if (line && spoken.at(-1) !== line) {
          spoken.push(line);
          await page.waitForTimeout(700);
          await shot(page, `scena-${name}-rozmowa-${spoken.length}`);
        } else if (text && seen.at(-1) !== text) {
          seen.push(text);
          await page.waitForTimeout(1300);
          await shot(page, `scena-${name}-${seen.length}`);
        } else await page.waitForTimeout(100);
      }
      assert.equal(seen.length, spoken.length ? 2 : 3, `${name}: ${seen}`);
      return { text: seen.join(' '), spoken };
    };
    const prepare = (hour, change) => loadModified(page, (s) => {
      s.weather.gameHours = hour;
      Object.assign(s.inventory, { food: 9, water: 9, wood: 9 });
      change?.(s);
    });
    const indoors = (s) => {
      s.mode = 'interior';
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
      placeFamily(s, 148, 150);
    };

    // Obiad przy ognisku, a potem panel wraca
    await prepare(13);
    await openPanel(page, 'cook');
    assert.equal(await page.locator('[data-key^="cook-"]').count(), 0, 'W terenie nie ma dań z garnka');
    assert.ok(await page.locator('[data-key="eat-quick"]').isVisible());
    await shot(page, 'posilki-teren');
    await page.locator('[data-key="eat-quick"]').click();
    await watch('lunch');
    await page.locator('[data-key="eat-quick"]').waitFor({ state: 'detached' });
    await page.locator('[data-key="eat-together"]').click();
    assert.match((await watch('obiad')).text, /ogień/);
    assert.ok(await page.locator('#camp-panel-backdrop.is-open').isVisible(), 'Po scenie wraca panel');
    assert.ok((await saved(page)).weather.gameHours > 14.4);

    // Postój: dotknięcie pomija resztę sceny
    await openPanel(page, 'rest');
    await page.locator('[data-key="rest-short"]').click();
    await scene.waitFor();
    await page.waitForTimeout(900);
    await shot(page, 'scena-postoj');
    const from = Date.now();
    await scene.tap();
    await scene.waitFor({ state: 'hidden' });
    assert.ok(Date.now() - from < 2500, 'Dotknięcie pomija scenę');

    await prepare(12, (s) => { indoors(s); s.survivalState.meals = null; });
    await openPanel(page, 'cook');
    assert.equal(await page.locator('[data-key="meal-lunch"]').count(), 0, 'Pod dachem zamiast obiadu są skromne dania');
    assert.match(await page.locator('.cp-side').innerText(), /jedną premię[\s\S]*Ciepły posiłek[\s\S]*Mniejsze posiłki[\s\S]*Kolacja/i);
    assert.equal(await page.locator('[data-key^="cook-"]').count(), 0, 'Dania są zwinięte');
    await shot(page, 'posilki-zwiniete');
    await page.locator('[data-key="pot-toggle"]').click();
    await shot(page, 'posilki-rozwiniete');
    await prepare(17, indoors);
    await openPanel(page, 'cook');
    await page.locator('[data-key="pot"]').click();
    await page.locator('[data-key^="cook-"]:not(:disabled)').first().click();
    assert.equal((await watch('gotowanie')).spoken[0], 'Co się właściwie stało?', 'Pierwszy wieczór: pierwsza odsłona tajemnicy');
    await prepare(23, indoors);
    await openPanel(page, 'rest');
    await page.locator('[data-key="rest-night"]').click();
    assert.match((await watch('sen')).text, /szaro/);
    return page;
  },

  async flood(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    const flooded = (s) => { s.survivalState.worldCondition = { type: 'flooded', endsAt: s.weather.gameHours + 48 }; };
    const worldSeed = 'q2'; // stały świat, w którym blisko rancza jest dom na zalewanym terenie
    await loadModified(page, (s) => { s.worldSeed = worldSeed; });
    assert.equal((await saved(page)).worldSeed, worldSeed);
    const seedU32 = seedToUint32(worldSeed);
    setActiveWorldSeed(worldSeed);

    // Szosa pod wodą po kolana: ten sam odcinek przechodzi się wyraźnie wolniej, ale przechodzi
    let spot = null;
    for (let y = -400; y > -20000 && !spot; y -= 20) {
      const depths = [0, 20, 40].map((d) => sampleFloodDepth(seedU32, getGlobalMainRoadX(y - d), y - d, 3));
      const bases = [0, 20, 40].map((d) => sampleWaterSignedDepth(seedU32, getGlobalMainRoadX(y - d), y - d));
      if (depths.every((d) => d > 0.55) && bases.every((b) => b < -0.6)) spot = [getGlobalMainRoadX(y), y];
    }
    assert.ok(spot, 'Jest zalany odcinek szosy');
    const walk = async (change) => {
      await loadModified(page, (s) => { placeFamily(s, ...spot); s.weather.gameHours = 35; change(s); });
      const a = father(await saved(page));
      await holdKey(page, 'w', 1000);
      const b = father(await saved(page));
      return Math.hypot(b.x - a.x, b.y - a.y);
    };
    const dry = await walk((s) => { s.survivalState.worldCondition = null; });
    await shot(page, 'podtopienia-przed');
    const wet = await walk(flooded);
    await shot(page, 'podtopienia-po');
    assert.ok(wet > 5 && wet < dry * 0.75, `W wodzie wolniej: ${wet.toFixed(1)} i ${dry.toFixed(1)}`);
    assert.match(await promptText(page), /Nabierz wody/);

    // Zalany dom: przeszukać można, spać i gotować nie; po opadnięciu wody znowu można
    let house = null;
    for (let cy = -1; cy > -40 && !house; cy--) {
      for (const cx of [-1, 0, 1]) {
        house = house || buildChunkData(cx, cy, WORLD_CONFIG).buildings.find((b) => !b.shelterOnly && sampleFloodDepth(seedU32, b.x, b.y, 3) > 0.15) || null;
      }
    }
    assert.ok(house, 'Jest zalany dom');
    const inside = (s) => {
      s.mode = 'interior';
      s.location.activeBuildingId = house.id;
      s.location.returnPos = { x: house.x, y: house.y + 40 };
      s.weather.gameHours = 35;
      Object.assign(s.inventory, { food: 3, water: 5, wood: 3 });
    };
    const rest = async () => {
      const before = await saved(page);
      assert.equal(before.mode, 'interior');
      await openPanel(page, 'rest');
      await page.locator('[data-key="wait-go"]').click();
      await page.keyboard.press('Tab');
      return (await saved(page)).weather.gameHours - before.weather.gameHours;
    };
    await loadModified(page, (s) => { inside(s); flooded(s); });
    await shot(page, 'podtopienia-dom');
    assert.ok((await rest()) < 0.5, 'W zalanym domu nie da się odpocząć');
    await loadModified(page, (s) => { inside(s); s.survivalState.worldCondition = null; });
    assert.ok((await rest()) >= 0.9, 'W suchym domu da się odpocząć');

    // Woda opada podczas odpoczynku i Matka o tym mówi
    await loadModified(page, (s) => {
      inside(s);
      s.location.activeBuildingId = HOUSE;
      s.location.returnPos = { x: houseEntrance()[0], y: houseEntrance()[1] };
      s.survivalState.worldCondition = { type: 'flooded', endsAt: 36 };
    });
    await rest();
    assert.ok((await saved(page)).chronicle.some((e) => /Woda zeszła/.test(e.text)), 'Wiadomość o opadnięciu wody');
    return page;
  },

  async snow(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    const worldSeed = 'q2';
    const seedU32 = seedToUint32(worldSeed);
    setActiveWorldSeed(worldSeed);
    const snowy = (hoursLeft) => (s) => {
      s.worldSeed = worldSeed;
      s.weather.gameHours = 35;
      s.survivalState.worldCondition = { type: 'snow', endsAt: 35 + hoursLeft };
    };
    // Środek rzeki na północ od rancza, z dala od mostu
    let ice = null;
    for (let y = -200; y > -4000 && !ice; y -= 6) {
      const x = getGlobalMainRoadX(y) + 170;
      if ([-8, 0, 8].every((d) => sampleWaterSignedDepth(seedU32, x, y + d) > 0.6)) ice = [x, y];
    }
    assert.ok(ice, 'Jest rzeka');

    // Po zamarzniętej rzece da się przejść, a woda jest w przerębli
    await loadModified(page, (s) => { snowy(48)(s); placeFamily(s, ...ice); s.inventory.wood = 3; });
    const start = father(await saved(page));
    assert.ok(Math.hypot(start.x - ice[0], start.y - ice[1]) < 6, 'Rodzina stoi na lodzie');
    await expectMove(page, 'Marsz po lodzie', () => holdKey(page, 's', 900), 0, 1);
    await shot(page, 'snieg-rzeka');
    await page.keyboard.press('e');
    await page.locator('#micro-event-card').getByText('Przerębel', { exact: true }).waitFor();
    await page.locator('#micro-event-options button').last().click();

    // Topienie śniegu w panelu rodziny
    const before = (await saved(page)).inventory;
    await openPanel(page, 'cook');
    await page.locator('[data-key="melt-snow"]').click();
    await shot(page, 'snieg-panel');
    await page.keyboard.press('Tab');
    const after = (await saved(page)).inventory;
    assert.deepEqual([after.water, after.wood], [before.water + 2, before.wood - 1]);

    // Nocleg przy śniegu z jednym Opałem: zostaje zimna noc z zapisem; z pięcioma schodzą cztery
    for (const wood of [1, 5]) {
      await loadModified(page, (s) => {
        snowy(48)(s);
        s.mode = 'interior';
        Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
        placeFamily(s, 148, 150);
        Object.assign(s.inventory, { food: 4, water: 4, wood });
      });
      await openPanel(page, 'rest');
      await shot(page, `snieg-nocleg-${wood}`);
      await page.locator(`[data-key="${wood === 1 ? 'rest-cold' : 'rest-night'}"]`).click();
      await page.waitForTimeout(500);
      const slept = await stored(page, CHECKPOINT);
      assert.equal(slept.inventory.wood, 1);
      assert.equal(slept.survivalState.members.child.warmth < 50, wood === 1);
    }

    // Odwilż podczas postoju na lodzie: rodzina schodzi na brzeg
    await loadModified(page, (s) => { snowy(3.5)(s); s.mode = 'exterior'; placeFamily(s, ...ice); });
    await openPanel(page, 'rest');
    await page.locator('[data-key="rest-short"]').click();
    const thawed = father(await saved(page));
    assert.ok(sampleWaterSignedDepth(seedU32, thawed.x, thawed.y) <= 0.15, 'Po odwilży stoją na brzegu');
    await loadModified(page, (s) => { snowy(48)(s); placeFamily(s, 340 + 0.4 * 270, 270); });
    await holdKey(page, 'd', 900);
    await shot(page, 'snieg-ranczo');
    return page;
  },

  async hills(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    const jump = async () => {
      await page.click('#menu-btn');
      if (!(await page.locator('[data-dev-action="jump:hill"]').isVisible())) await page.click('#dev-panel-toggle-btn');
      await page.locator('[data-dev-action="jump:hill"]').click();
      await page.waitForTimeout(1500);
    };
    await loadModified(page, (s) => { s.worldSeed = 'q2'; placeFamily(s, 2538, 4000); }); // wzniesienie w otwartym polu
    await shot(page, 'wzniesienie');
    await page.setViewportSize({ width: 412, height: 839 });
    await shot(page, 'wzniesienie-telefon');
    await page.setViewportSize({ width: 1280, height: 720 });
    await jump();
    const { worldSeed } = await saved(page);
    const seedU32 = seedToUint32(worldSeed);
    const at = father(await saved(page));
    assert.ok(getReliefHeight(seedU32, at.x, at.y) > 0, 'Rodzina stoi na stoku');
    await expectMove(page, 'Marsz pod górę', () => holdKey(page, 'w', 1200), 0, -1);
    await loadModified(page, (s) => { s.survivalState.worldCondition = { type: 'snow', endsAt: s.weather.gameHours + 48 }; placeFamily(s, 2538, 4000); });
    await shot(page, 'wzniesienie-snieg');
    return page;
  },

  async scarps(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    setActiveWorldSeed('q2');
    const run = getScarpsInBounds(2000, -3000, 3500, -2000)[0];
    const mid = run[Math.floor(run.length / 2)];
    const at = (d) => [mid.x + mid.nx * d, mid.y + mid.ny * d];
    await loadModified(page, (s) => { s.worldSeed = 'q2'; placeFamily(s, ...at(26)); });
    await shot(page, 'skarpa');

    // Wprost nie przejdą, choć idą prosto na ścianę
    const above = (p) => (p.x - mid.x) * mid.nx + (p.y - mid.y) * mid.ny < 0;
    await holdKey(page, Math.abs(mid.nx) > Math.abs(mid.ny) ? 'd' : 'w', 2500);
    assert.ok(!above(father(await saved(page))), 'Ściana zatrzymuje');

    // Stuknięcie na górę: idą dookoła i dochodzą
    await loadModified(page, (s) => placeFamily(s, ...at(26)));
    const box = await page.locator('canvas').first().boundingBox();
    const scale = box.width / 960;
    const [tx, ty] = at(-60);
    const me = father(await saved(page));
    await page.mouse.click(box.x + box.width / 2 + (tx - me.x) * scale, box.y + box.height / 2 + (ty - me.y) * scale);
    await page.waitForTimeout(1500);
    await shot(page, 'skarpa-obejscie');
    let end = null;
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(1000);
      end = father(await saved(page));
      if (Math.hypot(end.x - tx, end.y - ty) < 12) break;
    }
    assert.ok(Math.hypot(end.x - tx, end.y - ty) < 12, `Doszli na górę: ${Math.round(end.x - tx)}, ${Math.round(end.y - ty)}`);
    await loadModified(page, (s) => { s.survivalState.worldCondition = { type: 'snow', endsAt: s.weather.gameHours + 48 }; placeFamily(s, ...at(26)); });
    await shot(page, 'skarpa-snieg');
    await page.setViewportSize({ width: 412, height: 839 });
    await loadModified(page, (s) => { s.survivalState.worldCondition = null; });
    await shot(page, 'skarpa-telefon');
    return page;
  },

  async forest(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    setActiveWorldSeed('q2');
    const seedU32 = seedToUint32('q2');
    // Po jednym głębokim miejscu w każdym typie lasu, jedno na ścieżce i jedno na brzegu
    const spots = {};
    for (let y = -9000; y < 9000; y += 30) {
      for (let x = -6000; x < 6000; x += 60) {
        const depth = getForestDepth(seedU32, x, y);
        if (depth > 170) spots[getForestType(seedU32, x, y)] ??= [x, y];
        if (depth > 170 && getForestTrailDistance(seedU32, x, y) < 2) spots.trail ??= [x, y];
        if (depth > 0 && depth < 8 && x > 1000 && getForestDepth(seedU32, x, y - 250) > 180) spots.edge ??= [x, y];
      }
    }
    for (const [name, spot] of Object.entries(spots)) {
      await loadModified(page, (s) => { s.worldSeed = 'q2'; placeFamily(s, ...spot); });
      await shot(page, `las-${name}`);
    }
    // Z brzegu 200 px w głąb lasu: dochodzą po stuknięciu
    await loadModified(page, (s) => placeFamily(s, ...spots.edge));
    const box = await page.locator('canvas').first().boundingBox();
    const scale = box.width / 960;
    const from = father(await saved(page));
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 - 200 * scale);
    await page.waitForTimeout(14000);
    const to = father(await saved(page));
    assert.ok(from.y - to.y > 150, `W głąb lasu: ${Math.round(from.y - to.y)} px`);
    const frame = await page.evaluate(() => new Promise((done) => {
      const times = [];
      const tick = (t) => (times.push(t) < 40 ? requestAnimationFrame(tick) : done((times.at(-1) - times[0]) / 39));
      requestAnimationFrame(tick);
    }));
    console.log(`        klatka w lesie: ${frame.toFixed(1)} ms`);
    await loadModified(page, (s) => { s.survivalState.worldCondition = { type: 'snow', endsAt: s.weather.gameHours + 48 }; });
    await shot(page, 'las-snieg');
    await page.setViewportSize({ width: 412, height: 839 });
    await loadModified(page, (s) => { s.survivalState.worldCondition = null; placeFamily(s, ...spots.trail); });
    await shot(page, 'las-telefon');
    return page;
  },

  async hazards(browser) {
    const page = await openGame(browser, devices['Pixel 7 landscape']);
    const dev = () => page.evaluate(() => document.querySelector('[data-dev-action="hazard:next"]').click());
    const card = page.locator('#micro-event-card');
    // Skręcenie: ostrzeżenie, a kto przystanie, temu nic się nie dzieje
    await dev();
    await page.waitForTimeout(700);
    await shot(page, 'uraz-ostrzezenie');
    await page.waitForTimeout(1500);
    let { members } = (await saved(page)).survivalState;
    assert.ok(Object.values(members).every((m) => !m.injury), 'Postój chroni przed urazem');
    // Skaleczenie: marsz mimo ostrzeżenia kończy się kartą
    await dev();
    for (let i = 0; i < 12 && !(await card.isVisible()); i++) {
      const key = i % 2 ? 'a' : 'd';
      await page.keyboard.down(key);
      await page.waitForTimeout(500);
      await page.keyboard.up(key);
    }
    assert.ok(await card.isVisible(), 'Zlekceważone ostrzeżenie kończy się urazem');
    await shot(page, 'uraz-karta');
    await page.locator('#micro-event-options button').first().click();
    await page.locator('#micro-event-options button').first().click();
    ({ members } = (await saved(page)).survivalState);
    const hurt = Object.values(members).find((m) => m.injury);
    assert.equal(hurt.injury.id, 'cut');
    assert.equal(hurt.injury.infected, false, 'Przemyta rana się nie zakazi');
    await openPanel(page);
    assert.ok(await page.getByText('skaleczona ręka').first().isVisible());
    await shot(page, 'uraz-panel');
    return page;
  },

  /** Telefon kasuje obrazki gry w tle: po powrocie teren rysuje się od nowa. */
  async comeback(browser) {
    const page = await openGame(browser, devices['Pixel 7 landscape']);
    await page.addInitScript(() => {
      const create = document.createElement.bind(document);
      window.canvases = [];
      document.createElement = (tag, ...rest) => {
        const el = create(tag, ...rest);
        if (tag === 'canvas') window.canvases.push(el);
        return el;
      };
      window.lose = () => window.canvases.forEach((c) => { c.width = c.width; }); // czyści tak jak utrata pamięci grafiki
      window.setVisibility = (value) => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
        document.dispatchEvent(new Event('visibilitychange'));
      };
    });
    await loadModified(page, (s) => placeFamily(s, 340 + 0.4 * 270, 270));
    const isGroundDark = () => page.evaluate(() => {
      const copy = Object.assign(document.createElement('canvas'), { width: 64, height: 36 });
      const c = copy.getContext('2d');
      c.drawImage(document.querySelector('#gameCanvas'), 0, 0, 64, 36);
      const { data } = c.getImageData(0, 0, 64, 36);
      let black = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] < 24) black++;
      return black > 64 * 36 * 0.5;
    });
    assert.equal(await isGroundDark(), false);
    await page.evaluate(() => { window.setVisibility('hidden'); window.lose(); });
    await page.waitForTimeout(1200);
    assert.ok(await isGroundDark(), 'Utrata obrazków daje czarny teren');
    await shot(page, 'powrot-przed');
    await page.evaluate(() => window.setVisibility('visible'));
    await page.waitForTimeout(600);
    assert.equal(await isGroundDark(), false, 'Po powrocie teren jest narysowany');
    await shot(page, 'powrot-po');
    // Utrata dopiero po powrocie, bez zgłoszenia od przeglądarki
    await page.evaluate(() => window.lose());
    await page.waitForTimeout(2600);
    assert.equal(await isGroundDark(), false, 'Późna utrata też się naprawia');
    return page;
  },

  /** Joystick: przycisk czynności pod prawym kciukiem, także do polowania. */
  /** Pierwszy wieczór: scena na dworze, a pod dachem zdanie Matki; pogoda i noc wprost w panelu. */
  async together(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    await loadModified(page, (s) => { s.weather.gameHours = 14; s.prologFlags.firstNight = true; placeFamily(s, ...houseEntrance()); });
    await page.locator('#mobile-action-btn').waitFor();
    await page.keyboard.press('e');
    await page.waitForTimeout(2500);
    await openPanel(page, 'rest');
    const panel = page.locator('.cp-side');
    assert.match(await panel.innerText(), /Przeczekaj[\s\S]*Wspólny czas[\s\S]*Piosenka[\s\S]*Karty[\s\S]*nie macie jeszcze książki[\s\S]*Opowieść/);
    await page.locator('[data-key="do-cards"]').scrollIntoViewIfNeeded();
    await shot(page, 'razem-panel');
    await page.locator('[data-key="do-cards"]').tap();
    await page.waitForTimeout(3500);
    assert.ok(await page.locator('#rest-scene').isVisible(), 'Wspólny czas ma scenę');
    await shot(page, 'razem-karty');
    await page.waitForTimeout(7000);
    const after = (await saved(page)).survivalState.together;
    assert.deepEqual([after.done, after.calm], [['cards'], 5]);
    return page;
  },

  /** Gitara w salonie i granie w Postoju: scena, dymek Dziecka, dźwięk; muzyka gry wtedy milczy. */
  async guitar(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    const songs = [];
    page.on('response', (r) => { if (r.url().includes('guitar-song')) songs.push(r.status()); });
    setActiveWorldSeed('demo-204');
    const location = createLocationState('demo-204');
    enterInterior(location, HOUSE, 0, 0, 0, ranchHouse());
    const spot = getGuitarSpot(createTogetherState(), location.activeInterior, getPaper(createClippingState(), location.activeInterior, 'demo-204'));
    await loadModified(page, (s) => {
      Object.assign(s, { worldSeed: 'demo-204', worldMemory: null, mode: 'interior' });
      s.weather.gameHours = 20.5;
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
      Object.assign(s.inventory, { wood: 5, parts: 4 });
      placeFamily(s, spot.x - 4, spot.y + 9);
      s.survivalState.flashlight.active = false;
    });
    await page.locator('#house-light-btn').tap();
    await page.waitForTimeout(500);
    await shot(page, 'gitara-przed');
    await page.keyboard.press('e');
    await page.waitForTimeout(1200);
    await shot(page, 'gitara-zblizenie');
    await page.waitForFunction(() => /nie grałeś/.test(document.querySelector('#family-line').textContent));
    await page.waitForTimeout(500);
    await shot(page, 'gitara-matka');
    await page.waitForFunction(() => /z tego żyłem/.test(document.querySelector('#family-line').textContent));
    await page.waitForTimeout(500);
    await shot(page, 'gitara-ojciec');
    await page.waitForFunction(() => /Macie gitarę/.test(document.querySelector('#search-toast').textContent), null, { timeout: 15000 });
    await page.waitForFunction(() => /Zagrasz\?/.test(document.querySelector('#family-line').textContent), null, { timeout: 40000 });
    await shot(page, 'gitara-wzieta');
    await openPanel(page, 'rest');
    await page.locator('[data-key="do-guitar"]').scrollIntoViewIfNeeded();
    await shot(page, 'gitara-panel');
    await page.locator('[data-key="do-guitar"]').tap();
    for (const [i, wait] of [3500, 2500, 6000].entries()) {
      await page.waitForTimeout(wait);
      await shot(page, `gitara-scena-${i + 1}`);
    }
    assert.ok(await page.locator('#rest-scene').isVisible());
    assert.deepEqual(songs, [200]);
    const { hasGuitar, done } = (await saved(page)).survivalState.together;
    assert.ok(hasGuitar && done.includes('guitar'));
    return page;
  },

  /** Wersja demo: bez panelu testowego, koniec po nocy, zapis znika, odświeżenie zaczyna nową drogę. */
  async demo(browser) {
    const context = await browser.newContext({ viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.problems = [];
    page.on('pageerror', (e) => page.problems.push(e.message));
    await page.route('**/index.html', async (route) => {
      const body = (await (await route.fetch()).text()).replace('<meta charset="UTF-8" />', '$&<meta name="game-mode" content="demo" />');
      await route.fulfill({ body, contentType: 'text/html' });
    });
    // Jak na itch.io: gra siedzi w ramce z innego adresu i sama prosi o pełny ekran
    const hostContext = await browser.newContext({ viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const host = await hostContext.newPage();
    await host.route('https://ramka.test/', (route) => route.fulfill({ contentType: 'text/html', body: `<iframe src="${ORIGIN}/index.html" allow="fullscreen *" allowfullscreen style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>` }));
    await host.route('**/index.html', async (route) => route.fulfill({ body: (await (await route.fetch()).text()).replace('<meta charset="UTF-8" />', '$&<meta name="game-mode" content="demo" />'), contentType: 'text/html' }));
    await host.goto('https://ramka.test/');
    const game = host.frameLocator('iframe');
    await game.locator('#intro').waitFor({ state: 'hidden', timeout: 25000 });
    await shot(host, 'demo-start');
    await game.locator('#screen-btn').tap();
    await game.locator('#screen-btn').waitFor({ state: 'hidden' });
    assert.ok(await game.locator('html').evaluate(() => Boolean(document.fullscreenElement)), 'Pełny ekran z ramki');
    await hostContext.close();
    await page.goto(`${ORIGIN}/index.html`);
    await start(page);
    assert.ok(await page.locator('#screen-btn').isVisible(), 'Ikona pełnego ekranu w grze');
    await shot(page, 'demo-gra');
    await page.locator('#menu-btn').tap();
    assert.equal(await page.locator('#dev-panel-toggle-btn, #copy-log-btn, [data-dev-action]').count(), 0);
    await shot(page, 'demo-menu');
    await page.locator('#menu-resume-btn').tap();
    const state = await stored(page);
    assert.match(state.worldSeed, /^demo-/);
    state.weather.gameHours = 21.5;
    state.prologFlags.firstNight = true;
    Object.assign(state, { mode: 'interior' });
    Object.assign(state.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
    setActiveWorldSeed(state.worldSeed);
    const location = createLocationState(state.worldSeed);
    enterInterior(location, HOUSE, 0, 0, 0, ranchHouse());
    const room = getActiveFloor(location.activeInterior).rooms.find((r) => r.id === 'salon') ?? getActiveFloor(location.activeInterior).rooms[0];
    placeFamily(state, room.x + room.w / 2, room.y + room.h * 0.6);
    await page.evaluate(([save, key]) => {
      localStorage[key] = save;
      window.addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true);
      Storage.prototype.setItem = () => {};
    }, [JSON.stringify(state), SAVE]);
    await page.reload();
    await start(page);
    await openPanel(page, 'rest');
    await page.locator('.cp-side button:not([disabled])', { hasText: /przespać|śpij|śpijcie|noc|zimn/i }).last().tap();
    await page.locator('#demo-end').waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    await shot(page, 'demo-koniec');
    assert.equal(await stored(page), null, 'Po demo nie ma zapisu');
    await page.locator('#demo-end button').tap();
    await page.locator('#start-go').waitFor({ timeout: 25000 });
    assert.equal(await page.locator('#demo-end').count(), 0);
    return page;
  },

  async evening(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:clear"]').click());
    const atDusk = (s) => { s.weather.gameHours = 18.5; s.prologFlags.firstNight = false; };
    await loadModified(page, (s) => { atDusk(s); placeFamily(s, 380, 290); });
    const line = page.locator('#family-line:not([hidden])');
    await page.waitForFunction(() => document.body.classList.contains('is-cinematic'), null, { timeout: 25000 });
    await line.waitFor();
    await shot(page, 'wieczor-rozmowa');
    while (!/dach\./.test(await line.textContent({ timeout: 9000 }))) {
      await page.touchscreen.tap(300, 200);
      await page.waitForTimeout(1300);
    }
    await page.waitForTimeout(900);
    await shot(page, 'wieczor-dach');
    await page.touchscreen.tap(300, 200);
    await page.locator('#lesson-hint.is-shown').waitFor();
    await page.waitForTimeout(1500);
    await shot(page, 'wieczor-podpowiedz');
    // Żółte zdanie nie gaśnie samo, choć wieczór minął; zamyka je ×
    await page.evaluate(() => document.querySelector('[data-dev-action="time:11"]').click());
    await page.waitForTimeout(1500);
    assert.ok(await page.locator('#lesson-hint.is-shown').isVisible(), 'Podpowiedź czeka na ×');
    await shot(page, 'wieczor-czeka');
    await page.tap('#lesson-hint .note-x');
    await page.waitForTimeout(700);
    assert.equal(await page.locator('#lesson-hint.is-shown').count(), 0);
    await loadModified(page, (s) => { atDusk(s); placeFamily(s, ...houseEntrance()); });
    await page.locator('#mobile-action-btn').waitFor();
    await page.keyboard.press('e');
    await page.waitForFunction(() => /zostać na noc/.test(document.querySelector('#family-line').textContent), null, { timeout: 25000 });
    await shot(page, 'wieczor-dom');
    assert.equal((await saved(page)).prologFlags.firstNight, true);
    await openPanel(page, 'rest');
    assert.match(await page.locator('.cp-side').innerText(), /Pogoda[\s\S]*Noc/);
    for (const module of ['rest', 'cook', 'tools', 'chronicle', null]) {
      if (module) await openPanel(page, module);
      else await page.tap('[data-key="close"]');
      await page.tap('[data-key="info"]');
      await shot(page, `poradnik-${module ?? 'rodzina'}`);
      assert.ok(await page.locator('.cp-guide').isVisible(), `„i” w widoku ${module}`);
      await page.tap('[data-key="info"]');
      assert.equal(await page.locator('.cp-guide').count(), 0);
    }
    await openPanel(page, 'resources');
    assert.equal(await page.locator('[data-key="info"]').count(), 0);
    await page.tap('[data-key="res-wood"]');
    assert.match(await page.locator('.cp-side').innerText(), /ciężkie szczapy[\s\S]*Jedna szczapa waży 5 kg/);
    await shot(page, 'zasoby-opal');
    await loadModified(page, (s) => { s.inventory.wood = 14; });
    await openPanel(page, 'resources');
    const rowHeight = (key) => page.locator(`[data-key="res-${key}"]`).evaluate((el) => el.getBoundingClientRect().height);
    assert.equal(await rowHeight('wood'), await rowHeight('food'), 'Dużo Opału mieści się w jednym wierszu');
    await shot(page, 'zasoby-duzo-opalu');
    await openPanel(page, 'rest');
    await shot(page, 'wieczor-panel');
    return page;
  },

  /** Scenka przy zdarzeniu: każda osoba sięga, Matka komentuje, gra czeka na ×, a w menu da się to wyłączyć. */
  async searchscene(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    let seed = '';
    let found = null;
    for (let r = 0; r < 1200 && !found; r++) {
      seed = `karty-${Math.floor(r / 100)}`;
      if (r % 100 === 0) setActiveWorldSeed(seed);
      const { props, buildings } = buildChunkData((r % 10) - 5, Math.floor((r % 100) / 10) - 5, WORLD_CONFIG);
      for (const p of props) {
        if (getSearchPlace(p) !== 'car' || !p.searchKind || sampleFloodDepth(seedToUint32(seed), p.x, p.y, 3) > 0) continue;
        if (rollExteriorSearch(p.searchKind, p.id, hashLocationSeed(`ext:${p.id}`, seed)).outcome !== 'event') continue;
        const others = [...props.filter((o) => o !== p && (o.searchKind || o.searchableWood || o.kind === 'generator')), ...buildings];
        const spot = [2, 1, 3, 0, 4].map((k) => [p.x + Math.cos(k * 0.785) * 20, p.y + Math.sin(k * 0.785) * 20]).find(([x, y]) => others.every((o) => Math.hypot(o.x - x, o.y - y) > 32));
        if (spot) found = { id: p.id, spot };
      }
    }
    const prepare = () => loadModified(page, (s) => {
      Object.assign(s, { worldSeed: seed, worldMemory: null });
      s.weather.gameHours = 11;
      s.survivalState.hunting = { hasBow: true, tries: 1, lastAt: null, lesson: 'done' };
      Object.assign(s.exteriorSearch, { lastWasEvent: false, dryStreak: 0, searchedIds: [] });
      s.survivalState.crawls.car = true;
      placeFamily(s, ...found.spot);
    });
    const line = page.locator('#family-line.is-held');
    const total = (s) => Object.values(s.inventory).reduce((a, b) => a + b, 0);
    for (const [i, role] of ['child', 'father', 'mother'].entries()) {
      await prepare();
      const before = total(await saved(page));
      await page.keyboard.press('e');
      const options = page.locator('#micro-event-options button');
      await options.nth(i).tap();
      await page.waitForTimeout(role === 'father' ? 2050 : 1500);
      await shot(page, `szukanie-${role}-1`);
      await line.waitFor();
      const at = (await saved(page)).weather.gameHours;
      await page.waitForTimeout(i ? 500 : 5000);
      await shot(page, `szukanie-${role}-2`);
      await page.touchscreen.tap(150, 330);
      await page.waitForTimeout(200);
      assert.ok(await line.isVisible(), 'Komentarz czeka na ×');
      assert.equal((await saved(page)).weather.gameHours, at, 'Gra stoi');
      await line.locator('.note-x').tap();
      await page.locator('#search-toast', { hasText: /\(\+\d/ }).waitFor();
      await page.waitForFunction(() => !document.body.classList.contains('is-cinematic'));
      const end = await saved(page);
      assert.ok(total(end) > before && end.weather.gameHours >= at, role);
      assert.ok(Math.hypot(end.family[0].x - found.spot[0], end.family[0].y - found.spot[1]) < 6, 'Ojciec wraca na miejsce');
    }
    // Wyłączone w menu: od razu wynik
    await prepare();
    await page.locator('#menu-btn').tap();
    await shot(page, 'szukanie-menu');
    await page.locator('#scenes-btn').tap();
    assert.match(await page.locator('#scenes-btn').innerText(), /wyłączone/);
    await page.locator('#menu-resume-btn').tap();
    await page.keyboard.press('e');
    await page.locator('#micro-event-options button').first().tap();
    await page.locator('#search-toast', { hasText: /\(\+\d/ }).waitFor();
    assert.ok(!(await page.evaluate(() => document.body.classList.contains('is-cinematic'))));
    return page;
  },

  /** Premie z posiłków: danie pełne i skromne, obfite śniadanie i dwa wiersze premii w stanie rodziny. */
  async meals(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await loadModified(page, (s) => {
      s.weather.gameHours = 31;
      s.mode = 'interior';
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
      placeFamily(s, 148, 150);
      s.survivalState.meals = null;
      Object.assign(s.inventory, { food: 12, water: 12, wood: 6 });
    });
    const side = page.locator('.cp-side');
    const child = async () => (await stored(page)).survivalState.members.child;
    await openPanel(page, 'cook');
    await shot(page, 'premie-panel');
    await page.locator('[data-key="pot-toggle"]').tap();
    await shot(page, 'premie-dania');
    const sizes = await page.locator('.cp-pair .cp-btn').evaluateAll((list) => list.map((b) => [b.scrollWidth - b.clientWidth, b.getBoundingClientRect().height]));
    assert.ok(sizes.length === 6 && sizes.every(([over, height]) => over <= 0 && height >= 44), JSON.stringify(sizes));
    await page.locator('[data-key="cook-stew_small"]').tap();
    await page.waitForTimeout(400);
    assert.equal((await child()).buff.id, 'march_small');
    await page.locator('[data-key="eat-hearty"]').tap();
    await page.waitForTimeout(400);
    assert.match(await side.innerText(), /Działa premia: na marsz, skromna[\s\S]*Obfite śniadanie\s+już jedliście/);
    await page.locator('[data-key="meal-hearty"]').tap();
    await shot(page, 'premie-po-sniadaniu');
    await reload(page);
    await openPanel(page);
    assert.match(await side.innerText(), /Premia\s*na marsz, skromna[\s\S]*Dodatek\s*zahartowani/);
    await page.locator('[data-key="bonus-hearty"]').tap();
    await side.getByText('mróz, upał').waitFor();
    await shot(page, 'premie-rodzina');
    return page;
  },

  /** Noc na dworze: Dziecko robi się senne, panel mówi o zimnie, a marsz jest wolniejszy niż po dniu snu. */
  async night(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:clear"]').click());
    const walk = async (wokeAt) => {
      await loadModified(page, (s) => { s.weather.gameHours = 22; s.survivalState.meals.wokeAt = wokeAt; placeFamily(s, 380, 290); for (const m of Object.values(s.survivalState.members)) m.buff = { id: 'stew', label: 'Solidny posiłek', hours: 9, fatigueRate: 0.5, warmthLoss: 0.7, sleepHealing: 2 }; });
      if (wokeAt === null) {
        await page.waitForFunction(() => /zasypia|zamykają|ledwo idzie/.test(document.querySelector('#family-line').textContent), null, { timeout: 15000 });
        await shot(page, 'noc-senne');
      }
      const from = father(await saved(page));
      await page.keyboard.down('d');
      await page.waitForTimeout(1500);
      await page.keyboard.up('d');
      const to = father(await saved(page));
      return Math.hypot(to.x - from.x, to.y - from.y);
    };
    const rested = await walk(20);
    const sleepy = await walk(null);
    assert.ok(sleepy > 10 && sleepy < rested * 0.95, `Senne ${sleepy}, wyspane ${rested}`);
    await openPanel(page);
    await page.locator('.cp-label.is-child', { hasText: 'senne' }).waitFor();
    assert.match(await page.locator('.cp-side').innerText(), /zimno/);
    await shot(page, 'noc-panel');
    const side = page.locator('.cp-side');
    assert.match(await side.innerText(), /Pogoda[\s\S]*Marsz\s*(bardzo )?spowolnieni[\s\S]*Premia\s*solidny posiłek/);
    await page.locator('[data-key="march"]').tap();
    await side.getByText('Dziecko jest senne').waitFor();
    await shot(page, 'panel-marsz');
    await page.locator('[data-key="bonus-stew"]').tap();
    await side.getByText('marsz męczy dużo mniej').or(side.getByText('Marsz męczy dużo mniej')).waitFor();
    await shot(page, 'panel-premia');
    return page;
  },

  /** Siekiera: przy drzewie tylko przycisk po prawej, „porąb” dopiero z siekierą w ręku. */
  async axe(browser) {
    const exposeTrees = (page) => page.route('**/js/game.js*', async (route) => {
      const body = (await (await route.fetch()).text()).replace('TREES.sort(', 'globalThis.__trees = TREES; $&');
      await route.fulfill({ body, contentType: 'text/javascript' });
    });
    const goToTree = async (page, change = () => {}) => {
      await exposeTrees(page);
      await reload(page);
      // Las jest losowy, więc pień po porąbanym drzewie trzeba pominąć razem z sąsiadami
      const chopped = (await saved(page)).choppedTreeKeys.map((key) => key.split(',').map(Number));
      const tree = await page.evaluate((cut) => globalThis.__trees.map(({ x, y }) => ({ x, y }))
        .find((t) => t.x < 300 && t.y > 150 && t.y < 400 && cut.every(([x, y]) => Math.hypot(t.x - x, t.y - y) > 40)), chopped);
      await loadModified(page, (s) => {
        placeFamily(s, tree.x, tree.y + 13);
        change(s);
      });
    };
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await goToTree(page);
    const button = page.locator('#axe-btn');
    const action = page.locator('#pad-action-btn');
    for (const id of ['#menu-btn', '#mobile-mode-btn', '#menu-resume-btn']) await page.tap(id);
    await button.waitFor();
    assert.equal(await button.textContent(), 'siekiera');
    assert.ok(await action.isHidden(), 'Bez siekiery nie ma „porąb”');
    await shot(page, 'siekiera');
    const family = await page.locator('#family-btn').boundingBox();
    const box = await button.boundingBox();
    assert.ok(box.y >= family.y + family.height && box.x > 919 / 2, 'Pod „rodzina”');
    await button.tap();
    await action.waitFor();
    assert.equal(await action.textContent(), 'Porąb');
    await shot(page, 'siekiera-w-reku');
    await button.tap();
    await action.waitFor({ state: 'hidden' });
    await button.tap();
    const before = (await saved(page)).inventory.wood;
    await action.tap();
    await page.waitForTimeout(400);
    assert.ok((await saved(page)).inventory.wood > before, 'Drewno z drzewa');

    // Noc: trzy słowa jedno pod drugim, a złamanej siekiery Ojciec nie weźmie
    await goToTree(page, (s) => {
      s.weather.gameHours = 23;
      s.survivalState.axe = { ...s.survivalState.axe, state: 'broken', usesLeft: 0 };
      s.inventory.wood = 3;
    });
    await button.waitFor();
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:clear"]').click()); // w ulewie pochodni nie ma
    await page.locator('#torch-btn').waitFor();
    const tops = [];
    for (const id of ['#mobile-light-btn', '#torch-btn', '#axe-btn']) tops.push((await page.locator(id).boundingBox()).y);
    assert.ok(tops[1] - tops[0] >= 44 && tops[2] - tops[1] >= 44, `Przyciski nie nachodzą: ${tops}`);
    await shot(page, 'siekiera-noc');
    await button.tap();
    await page.waitForTimeout(200);
    assert.equal(await button.getAttribute('aria-pressed'), 'false');
    await page.context().close();

    const desktop = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    await goToTree(desktop);
    await desktop.locator('#axe-btn').waitFor();
    assert.ok(await desktop.locator('#entry-prompt').isHidden());
    await desktop.keyboard.press('q');
    await desktop.locator('#entry-prompt').waitFor();
    assert.match(await promptText(desktop), /Porąb/);
    await shot(desktop, 'siekiera-komputer');
    // Z dala od drzew chowa ją sam
    for (const key of ['d', 's', 'd']) {
      await holdKey(desktop, key, 3000); // po drodze może rosnąć następne drzewo
      await desktop.waitForTimeout(7000);
      if (await desktop.locator('#axe-btn').isHidden()) break;
    }
    await shot(desktop, 'siekiera-dalej');
    assert.ok(await desktop.locator('#axe-btn').isHidden(), 'Z dala od drzew siekiera znika');
    return desktop;
  },

  async pad(browser) {
    const size = { width: 919, height: 423 };
    const page = await openGame(browser, { viewport: size, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.route('**/js/wildlife.js', async (route) => {
      const body = (await (await route.fetch()).text()).replace('function updateDeers(state, dt, leaderX, leaderY, weather, isBlockedFn) {', '$& globalThis.__deers = { list: state.deers, x: leaderX, y: leaderY };');
      await route.fulfill({ body, contentType: 'text/javascript' });
    });
    await loadModified(page, (s) => {
      placeFamily(s, 524, 205);
      s.survivalState.hunting = { hasBow: true, tries: 1, lastAt: null };
    });
    const button = page.locator('#pad-action-btn');
    assert.ok(await button.isHidden(), 'W trybie Dotyk bez przycisku');
    for (const id of ['#menu-btn', '#mobile-mode-btn', '#menu-resume-btn']) await page.tap(id);
    await page.waitForTimeout(400);
    const box = await button.boundingBox();
    assert.ok(box.x > size.width / 2 && box.x + box.width <= size.width && box.y + box.height <= size.height, 'Przycisk po prawej');
    await shot(page, 'pad-poziom');
    assert.equal(await button.textContent(), 'Sprawdź');
    await button.tap();
    await page.locator('#micro-event-options button').first().waitFor();
    assert.ok(await button.isHidden(), 'Karta zasłania przycisk');

    await loadModified(page, (s) => placeFamily(s, 340 + 0.4 * 270, 270));
    await page.evaluate(() => {
      const { list, x, y } = globalThis.__deers;
      list.length = 0;
      list.push({ id: 1, x: x - 135, y: y + 40, state: 'graze', facing: 1, headDown: true, grazeTimer: 99, walkTimer: 0, animPhase: 0, alertTimer: 0, fleeAngle: 0, fleeBias: 0, fleeSpeed: 40 });
    });
    await button.waitFor();
    assert.equal(await button.textContent(), 'Poluj');
    await shot(page, 'pad-poluj');
    await button.tap();
    await page.waitForTimeout(2400);
    assert.equal((await saved(page)).survivalState.hunting.tries, 2);
    return page;
  },

  /** Ta sama lekcja z przycisku w panelu testowym: klawiatura z myszą i joystick z przyciskiem. */
  async lessonkeys(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    await startLessonFromPanel(page, 'click');
    await page.keyboard.press('e');
    await page.waitForFunction(() => /kropkowanej/.test(document.querySelector('#lesson-hint').textContent), null, { timeout: 20000 });
    const dir = await page.evaluate(() => globalThis.__deers.list.find((d) => d.isStaged).x > globalThis.__deers.x ? 'd' : 'a');
    await page.keyboard.down(dir);
    await page.waitForFunction(() => /kliknij sarnę/.test(document.querySelector('#lesson-hint').textContent), null, { timeout: 15000 });
    await page.keyboard.up(dir);
    const k = (await page.locator('#gameCanvas').boundingBox()).width / 960;
    const [dx, dy] = await page.evaluate(() => {
      const { list, x, y } = globalThis.__deers;
      const deer = list.find((d) => d.isStaged);
      return [deer.x - x, deer.y - y];
    });
    await page.mouse.click(...(await canvasPoint(page, dx * k, (dy - 2) * k)));
    await page.waitForFunction(() => /albo E/.test(document.querySelector('#lesson-hint').textContent));
    await shot(page, 'lekcja-klawisze');
    await page.keyboard.press('e');
    await page.waitForFunction(() => /Dziękujemy/.test(document.querySelector('#family-line').textContent), null, { timeout: 15000 });
    assert.equal((await saved(page)).survivalState.hunting.lesson, 'done');
    return page;
  },

  async lessonpad(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await startLessonFromPanel(page, 'tap', true);
    const stick = await page.locator('#joystick-base').boundingBox();
    const from = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2, id: 1 };
    await page.waitForFunction(() => /kropkowanej/.test(document.querySelector('#lesson-hint').textContent), null, { timeout: 25000 });
    await shot(page, 'lekcja-pad-podejscie');
    const side = await page.evaluate(() => Math.sign(globalThis.__deers.list.find((d) => d.isStaged).x - globalThis.__deers.x));
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [from]);
    await touch('touchMove', [{ ...from, x: from.x + side * 40 }]);
    await page.waitForFunction(() => /kciukiem/.test(document.querySelector('#lesson-hint').textContent), null, { timeout: 15000 });
    await touch('touchEnd', []);
    const button = page.locator('#pad-action-btn');
    assert.equal(await button.textContent(), 'Poluj');
    await shot(page, 'lekcja-pad-cel');
    await button.tap();
    await page.waitForTimeout(800);
    assert.ok(await button.isHidden(), 'W ujęciu filmowym bez przycisków');
    await page.waitForFunction(() => /Dziękujemy/.test(document.querySelector('#family-line').textContent), null, { timeout: 15000 });
    assert.equal((await saved(page)).survivalState.hunting.lesson, 'done');
    return page;
  },

  /** Od znalezienia łuku w aucie po rozmowę po strzale, dotykiem. */
  async lesson(browser) {
    const size = { width: 919, height: 423 };
    const page = await openGame(browser, { viewport: size, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: process.env.MOTION ? 'no-preference' : 'reduce' });
    await page.route('**/js/wildlife.js', async (route) => {
      const body = (await (await route.fetch()).text()).replace('function updateDeers(state, dt, leaderX, leaderY, weather, isBlockedFn) {', '$& globalThis.__deers = { list: state.deers, x: leaderX, y: leaderY };');
      await route.fulfill({ body, contentType: 'text/javascript' });
    });
    setActiveWorldSeed(LESSON_SEED);
    const wrecks = [];
    for (let cx = -14; cx <= 14; cx++) for (let cy = -14; cy <= 14; cy++) wrecks.push(...buildChunkData(cx, cy, WORLD_CONFIG).props.filter((p) => p.kind === 'wreck' && isBowPlace(p)));
    const line = page.locator('#family-line');
    const hint = page.locator('#lesson-hint');
    const isFilm = () => page.evaluate(() => document.body.classList.contains('is-cinematic'), null, { timeout: 25000 });
    const deerNow = () => page.evaluate(() => {
      const { list, x, y } = globalThis.__deers;
      const deer = list.find((d) => d.isStaged);
      return deer && { dx: deer.x - x, dy: deer.y - y, distance: Math.hypot(deer.x - x, deer.y - y) };
    });
    const k = (await page.locator('#gameCanvas').boundingBox()).width / 960;
    const tapDeer = async () => {
      const { dx, dy } = await deerNow();
      await page.touchscreen.tap(...(await canvasPoint(page, dx * k, (dy - 2) * k)));
    };

    await loadModified(page, (s) => {
      Object.assign(s, { worldSeed: LESSON_SEED, worldMemory: null });
      placeFamily(s, wrecks[0].x, wrecks[0].y + 24);
    });
    await page.tap('#mobile-action-btn');
    await page.waitForTimeout(300);
    await shot(page, 'lekcja-0-znalezisko');
    assert.ok((await saved(page)).survivalState.hunting.hasBow, 'Łuk leży w pierwszym aucie');
    const choice = page.locator('#micro-event-options button');
    if (await choice.count() && await choice.first().isVisible()) await choice.last().tap();
    await page.waitForFunction(() => document.body.classList.contains('is-cinematic'), null, { timeout: 20000 });
    assert.ok(Math.abs((await deerNow()).distance - 235) < 25);
    await page.waitForTimeout(1300);
    await shot(page, 'lekcja-1-sarna');
    assert.match(await line.textContent(), /Cicho/);
    await page.waitForTimeout(3200);
    await shot(page, 'lekcja-1b-z-bliska');
    
    await hint.and(page.locator('.is-shown')).waitFor({ timeout: 12000 });
    await page.waitForTimeout(900);
    await shot(page, 'lekcja-2-podejscie');
    assert.ok(!(await isFilm()) && /kropkowanej/.test(await hint.textContent()));

    // Spłoszona staje dalej, a lekcja trwa
    await page.evaluate(() => {
      const deer = globalThis.__deers.list.find((d) => d.isStaged);
      deer.state = 'flee';
      deer.fleeAngle = Math.atan2(deer.y - globalThis.__deers.y, deer.x - globalThis.__deers.x);
    });
    await page.waitForTimeout(700);
    assert.match(await line.textContent(), /Uciekła/);
    await page.waitForTimeout(1800);
    await tapDeer();
    await page.waitForFunction(() => /dotknij/.test(document.querySelector('#lesson-hint').textContent), null, { timeout: 15000 });
    await page.waitForTimeout(500);
    const { distance } = await deerNow();
    assert.ok(distance > 115 && distance <= 151, `Rodzina staje w porę: ${distance}`);
    await shot(page, 'lekcja-3-cel');
    const before = await saved(page);
    await tapDeer();
    await page.locator('#hunt-btn').waitFor();
    await page.waitForTimeout(150);
    await shot(page, 'lekcja-4-poluj');
    await page.tap('#hunt-btn');
    await page.waitForTimeout(1100);
    await shot(page, 'lekcja-5-luk');
    assert.ok(await isFilm());
    await page.waitForTimeout(900);
    await shot(page, 'lekcja-6-strzala');
    await page.waitForFunction(() => /Dziękujemy/.test(document.querySelector('#family-line').textContent), null, { timeout: 15000 });
    await page.waitForTimeout(900);
    await shot(page, 'lekcja-7-po');
    const after = await saved(page);
    assert.deepEqual([after.survivalState.hunting.lesson, after.survivalState.hunting.tries], ['done', 1]);
    assert.equal(after.survivalState.hunting.carcasses.length, 1, 'Pierwszy strzał z bliska trafia');
    for (let i = 0; i < 6 && await isFilm(); i++) {
      await page.touchscreen.tap(size.width / 2, size.height / 2);
      await page.waitForTimeout(250);
    }
    assert.ok(!(await isFilm()), 'Dotknięcie przewija rozmowę');
    await page.waitForTimeout(700);
    await shot(page, 'lekcja-8-koniec');
    assert.match(await hint.textContent(), /zbierz/);
    const [{ x, y }] = after.survivalState.hunting.carcasses;
    await page.touchscreen.tap(...(await canvasPoint(page, (x - father(after).x) * k, (y - father(after).y) * k)));
    await page.waitForFunction(() => document.querySelector('#mobile-action-btn').textContent === 'Zbierz', null, { timeout: 20000 });
    await page.tap('#mobile-action-btn');
    await page.waitForTimeout(1500);
    assert.ok((await saved(page)).inventory.food > before.inventory.food, 'Zebrana sarna to Jedzenie');
    return page;
  },

  /** Dziecko w aucie (bez ryzyka), potem w zawalonej szopie (Matka ostrzega), dotykiem. */
  async crawl(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const options = page.locator('#micro-event-options button');
    const card = page.locator('#micro-event-card');
    const waitFilm = (on) => page.waitForFunction((v) => document.body.classList.contains('is-cinematic') === v, on, { timeout: 20000 });
    const wreck = createRanchYard(...RANCH_ORIGIN, 'dowolny').props.find((p) => p.id === 'ranch_wreck_1');
    await loadModified(page, (s) => placeFamily(s, wreck.x, wreck.y + 20));
    await page.tap('#mobile-action-btn');
    await options.first().waitFor();
    await shot(page, 'dziecko-1-karta-auto');
    await options.last().tap();
    assert.ok(!(await saved(page)).survivalState.crawls.car, 'Rezygnacja nic nie zamyka');
    await page.tap('#mobile-action-btn');
    const before = await saved(page);
    await options.first().tap();
    await waitFilm(true);
    await page.waitForTimeout(2600);
    await shot(page, 'dziecko-2-w-aucie');
    await page.waitForFunction(() => /Patrzcie/.test(document.querySelector('#family-line').textContent), null, { timeout: 20000 });
    await shot(page, 'dziecko-3-wraca');
    await waitFilm(false);
    await page.waitForTimeout(700);
    await shot(page, 'dziecko-4-po-aucie');
    const after = await saved(page);
    assert.ok(after.survivalState.crawls.car);
    assert.deepEqual([after.inventory.food - before.inventory.food, after.survivalState.members.child.health], [2, before.survivalState.members.child.health]);

    setActiveWorldSeed(after.worldSeed);
    let shed = null;
    for (let c = 0; !shed; c++) shed = buildChunkData(c % 20, Math.floor(c / 20), WORLD_CONFIG).buildings.find((b) => b.shelterOnly && sampleFloodDepth(seedToUint32(after.worldSeed), b.x, b.y, 3) <= 0);
    const spots = [];
    for (let y = shed.y - 60; y < shed.y + 60; y += 2) for (let x = shed.x - 60; x < shed.x + 60; x += 2) if (getActiveEntryTrigger([shed], x, y)) spots.push([x, y]);
    // Pierwsza szopa z ostrzeżeniem wybiera się poza ekranem
    await loadModified(page, (s) => placeFamily(s, shed.x + 560, shed.y));
    await page.waitForTimeout(1500);
    assert.ok((await saved(page)).survivalState.crawls.shedId, 'Szopa na lekcję czeka za krawędzią ekranu');

    await loadModified(page, (s) => {
      s.inventory.meds = 1;
      s.survivalState.crawls.shedId = shed.id;
      placeFamily(s, ...[0, 1].map((i) => spots.reduce((sum, p) => sum + p[i], 0) / spots.length));
    });
    await page.tap('#mobile-action-btn');
    await options.first().waitFor();
    assert.match(await card.innerText(), /Zawalone wejście/);
    await shot(page, 'dziecko-5-karta-szopa');
    await options.first().tap();
    assert.match(await card.innerText(), /Matka łapie Dziecko/);
    await shot(page, 'dziecko-6-matka');
    const start = await saved(page);
    await options.last().tap();
    await waitFilm(true);
    await page.waitForFunction(() => /trzeszczy/.test(document.querySelector('#family-line').textContent), null, { timeout: 20000 });
    await shot(page, 'dziecko-7-w-szopie');
    await page.touchscreen.tap(460, 300);
    await page.waitForTimeout(350);
    await shot(page, 'dziecko-8-trzask');
    await card.waitFor({ timeout: 20000 });
    await shot(page, 'dziecko-9-zadrapania');
    assert.match(await card.innerText(), /Zadrapania/);
    await options.first().tap();
    await page.waitForTimeout(700);
    await shot(page, 'dziecko-10-koniec');
    const end = await saved(page);
    assert.equal(end.survivalState.crawls.shedId, shed.id);
    assert.equal(end.inventory.parts - start.inventory.parts, 3);
    assert.equal(end.survivalState.missions.active, 'sleeve', 'Pierwsze zadrapania drą rękaw');
    assert.equal(await page.locator('#mobile-action-btn').getAttribute('aria-disabled'), 'true', 'Do pustej zawalonej szopy nie ma po co wracać');

    // Ta sama szopa odgruzowana przez rodziców: bez ryzyka, lekcja czeka przy następnej
    await loadModified(page, (s) => {
      s.exteriorSearch.searchedIds = s.exteriorSearch.searchedIds.filter((id) => !id.startsWith(shed.id));
      s.survivalState.members.father.fatigue = s.survivalState.members.mother.fatigue = 10;
    });
    await page.tap('#mobile-action-btn');
    const tired = await saved(page);
    await options.nth(1).tap();
    const cleared = await saved(page);
    assert.ok(cleared.weather.gameHours - tired.weather.gameHours > 1.9 && cleared.survivalState.members.father.fatigue > 24);
    assert.equal(cleared.inventory.parts - tired.inventory.parts, 3);
    assert.deepEqual([cleared.survivalState.crowbar.usesLeft, cleared.survivalState.crawls.shedId === shed.id], [7, false]);
    return page;
  },

  /** „Znam już drogę”: nowa gra bez lekcji, gdy ktoś je już tu widział; podwórze układa się inaczej. */
  async known(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await shot(page, 'farma-1');
    await loadModified(page, (s) => { s.prologFlags.firstNight = true; });
    const before = await saved(page);
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    await page.locator('#start-new').waitFor({ timeout: 30000 });
    assert.ok(!(await page.locator('#start-known').isVisible()), 'Najpierw „nowa droga”');
    await page.tap('#start-new');
    await shot(page, 'znam-droge');
    await page.tap('#start-known');
    await page.waitForFunction(() => !document.body.classList.contains('is-starting') && /Cicho/.test(document.querySelector('#family-line')?.textContent ?? ''), null, { timeout: 40000 });
    await page.waitForTimeout(2500);
    await shot(page, 'farma-2');
    assert.ok(!(await page.locator('#lesson-hint.is-shown').isVisible()), 'Bez podpowiedzi sterowania');
    const after = await saved(page);
    assert.notEqual(after.worldSeed, before.worldSeed);
    assert.deepEqual([after.prologFlags.firstNight, after.survivalState.hunting.lesson], [true, 'done']);
    return page;
  },

  /** Małe misje: podarty rękaw i materiał z szafy lub komody, potem but naprawiany w domu. */
  async clothes(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    // Pierwszy świat, w którym na parterze jest nieprzeszukana szafa albo komoda
    const kinds = new Set(['wardrobe', 'dresser']);
    const findSpot = (i = 0) => {
      try { return [`ubrania-${i}`, furnitureSpot(`ubrania-${i}`, kinds)]; } catch { return findSpot(i + 1); }
    };
    const [seed, spot] = findSpot();
    const [x, y] = houseEntrance();
    await loadModified(page, (s) => {
      s.worldSeed = seed;
      s.worldMemory = null;
      s.mode = 'interior';
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x, y }, visited: {} });
      s.weather.gameHours = 34;
      s.survivalState.meals.wokeAt = 30;
      placeFamily(s, ...spot);
    });
    const stock = (await saved(page)).inventory;
    await page.keyboard.press('e');
    await page.waitForFunction(() => /rękaw/.test(document.querySelector('#family-line').textContent), null, { timeout: 15000 });
    await shot(page, 'ubrania-start');
    const found = await saved(page);
    assert.deepEqual([found.survivalState.missions.active, found.survivalState.missions.spots.length], ['sleeve', 1]);
    assert.deepEqual(Object.keys(found.inventory), Object.keys(stock), 'Materiał nie jest zasobem');
    await openPanel(page);
    assert.match(await page.locator('.cp-side').innerText(), /Kurtka\s+podarty rękaw, Dziecko marznie/);
    assert.equal(await page.locator('[data-key="mend"]').count(), 0);

    await loadModified(page, (s) => { Object.assign(s.survivalState.missions, { active: 'shoes', spots: ['a', 'b'] }); });
    await openPanel(page);
    await page.tap('[data-key="mission"]');
    await shot(page, 'ubrania-panel');
    assert.match(await page.locator('.cp-side').innerText(), /Buty Dziecka\s+odpada podeszwa[\s\S]*jego tempem/);
    await page.tap('[data-key="mend"]');
    await page.waitForTimeout(3300);
    await shot(page, 'ubrania-szycie');
    await page.locator('#rest-scene').waitFor({ state: 'hidden', timeout: 15000 });
    assert.equal(await page.locator('[data-key="mission"]').count(), 0, 'Wiersz znika po naprawie');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(700);
    await shot(page, 'ubrania-lata');
    const mended = (await saved(page)).survivalState.missions;
    assert.deepEqual([mended.active, mended.patches], [null, ['shoes']]);

    // Misja domowa: dach, naprawia Ojciec za dwie Części
    await loadModified(page, (s) => {
      Object.assign(s.survivalState.missions, { active: 'roof', spots: ['a', 'b'], house: `interior:${HOUSE}` });
      s.inventory.parts = 2;
    });
    await openPanel(page);
    await page.tap('[data-key="mission"]');
    await shot(page, 'dach-panel');
    assert.match(await page.locator('.cp-side').innerText(), /Dach[\s\S]*dwie Części/);
    await page.tap('[data-key="mend"]');
    await page.waitForTimeout(3300);
    await shot(page, 'dach-naprawa');
    await page.locator('#rest-scene').waitFor({ state: 'hidden', timeout: 15000 });
    assert.equal((await saved(page)).inventory.parts, 0);
    return page;
  },

  /** Teksty na ekranie czekają na krzyżyk, a kreska rozmowy kończy się nad głową mówiącej osoby. */
  async notes(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const isShown = (id) => page.locator(id).isVisible();
    await saved(page);
    await page.waitForTimeout(9000);
    await shot(page, 'teksty-z-krzyzykiem');
    assert.ok(await isShown('#search-toast') && await isShown('#family-line'), 'Nic nie gaśnie samo');
    await page.tap('#search-toast .note-x');
    await page.tap('#family-line .note-x');
    await page.waitForTimeout(700);
    assert.deepEqual([await isShown('#search-toast'), await isShown('#family-line')], [false, false]);
    await shot(page, 'teksty-zamkniete');
    return page;
  },

  /** Podpowiedzi sterowania: ciche zdanie na dole ekranu, inne na komputerze i na telefonie. */
  async tutorial(browser) {
    const { tip, gone, tutored } = tutorialTools;
    const page = await openGame(browser, { isTutored: true, viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    await tip(page, /Dotknijcie ziemi/);
    await page.waitForTimeout(350);
    await shot(page, 'samouczek-ruch');
    const clock = async () => (await saved(page)).weather.gameHours;
    const before = await clock();
    await page.waitForTimeout(1500);
    assert.equal(await clock(), before, 'Gra stoi, gdy podpowiedź czeka');
    await page.touchscreen.tap(300, 330);
    await gone(page);
    assert.ok((await saved(page)).survivalState.tutorial.known.includes('walk'), 'Zrobione znaczy poznane');
    await tutored(page, (s) => {
      setActiveWorldSeed(s.worldSeed);
      const near = [];
      for (let cx = -8; cx <= 8; cx++) for (let cy = -8; cy <= 8; cy++) {
        const { props, buildings } = buildChunkData(cx, cy, WORLD_CONFIG);
        for (const p of props.filter((o) => o.searchKind && sampleFloodDepth(seedToUint32(s.worldSeed), o.x, o.y, 3) <= 0)) {
          if ([...props, ...buildings].every((o) => o === p || Math.hypot(o.x - p.x, o.y - p.y - 20) > 36)) near.push(p);
        }
      }
      placeFamily(s, near[0].x, near[0].y + 20);
      s.weather.startHour = 9;
      s.prologFlags.firstPower = true;
    });
    await tip(page, /przeszukaj/);
    await page.waitForTimeout(400);
    await shot(page, 'samouczek-szukanie');
    const [band, act] = [await page.locator('#tutorial').boundingBox(), await page.locator('#mobile-action-btn').boundingBox()];
    assert.ok(band.y >= act.y + act.height || band.y + band.height <= act.y, 'Pas nie zasłania przycisku, o którym mówi');

    // Dom wieczorem: światło, panel, postój, sen
    await page.evaluate((key) => { localStorage[key] = 'pad'; }, 'ui.mobileControlMode');
    await tutored(page, (s) => { s.weather.gameHours = 22; s.inventory.wood = 3; placeFamily(s, ...houseEntrance()); });
    await tip(page, /zapal latarkę/);
    await page.waitForTimeout(350);
    await shot(page, 'samouczek-swiatlo');
    const box = (id) => page.locator(id).boundingBox();
    const [words, stick, x] = [await box('#tutorial'), await box('#joystick-base'), await box('#tutorial .note-x')];
    assert.ok(words.y + words.height <= stick.y && Math.abs(words.y + words.height / 2 - 211) < 30 && x.width >= 48, 'Pas na środku, nad joystickiem, krzyżyk pod palec');
    await page.locator('#tutorial .note-x').tap();
    await gone(page);
    assert.equal((await saved(page)).survivalState.tutorial.closes.light, 1);
    await page.locator('#mobile-light-btn').tap();
    await page.locator('#mobile-action-btn').dispatchEvent('click');
    await tip(page, /napisu „rodzina”/);
    await page.waitForTimeout(350);
    await shot(page, 'samouczek-panel');
    await page.locator('#family-btn').tap();
    await tip(page, /Otwórzcie „postój”/);
    await page.waitForTimeout(350);
    await shot(page, 'samouczek-w-panelu');
    await page.tap('[data-key="act-rest"]');
    await tip(page, /zapisuje grę/);
    await page.waitForTimeout(350);
    await shot(page, 'samouczek-sen');
    await page.tap('[data-key="rest-night"]');
    await gone(page);

    return page;
  },

  /** Samouczek rano: śniadanie i „Pomoc” na telefonie, potem klawisze na komputerze. */
  async tutorialday(browser) {
    const { tip, gone, tutored } = tutorialTools;
    const page = await openGame(browser, { isTutored: true, viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    await tutored(page, (s) => { s.weather.gameHours = 30.5; s.survivalState.meals.wokeAt = 29.5; s.survivalState.tutorial.known = ['walk', 'light', 'panel', 'search']; s.mode = 'exterior'; s.location.activeBuildingId = null; placeFamily(s, 380, 290); });
    await tip(page, /śniadanie/);
    await page.waitForTimeout(400);
    await shot(page, 'samouczek-sniadanie');
    await page.locator('#tutorial .note-x').tap();
    await page.locator('#menu-btn').tap();
    await shot(page, 'samouczek-menu');
    await page.locator('#help-btn').tap();
    await shot(page, 'samouczek-pomoc');
    assert.ok(await page.locator('#help dt').count() >= 11);
    await page.locator('#help .note-x').tap();
    assert.deepEqual(page.problems, []);
    await page.context().close();

    const pc = await openGame(browser, { isTutored: true, viewport: { width: 1280, height: 720 } });
    await tip(pc, /WSAD/);
    await shot(pc, 'samouczek-komputer');
    await pc.keyboard.down('d');
    await gone(pc);
    await pc.keyboard.up('d');
    await tutored(pc, (s) => { s.weather.gameHours = 23; s.survivalState.flashlight.active = true; placeFamily(s, ...houseEntrance()); });
    await pc.keyboard.press('e');
    await tip(pc, /Klawisz Tab/);
    await pc.keyboard.press('Tab');
    await tip(pc, /postój/);
    await shot(pc, 'samouczek-komputer-panel');
    return pc;
  },

  /** Karty wyboru przy aucie, ciężarówce, skrzyniach i kontenerze: każda mówi o tym, co stoi na mapie. */
  async searchcards(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2 });
    const places = ['car', 'truck', 'crates', 'container'];
    const found = {};
    for (let n = 0; n < 60 && Object.keys(found).length < places.length; n++) {
      const seed = `karty-${n}`;
      setActiveWorldSeed(seed);
      for (let r = 0; r < 100; r++) {
        const { props, buildings } = buildChunkData((r % 10) - 5, Math.floor(r / 10) - 5, WORLD_CONFIG);
        for (const p of props) {
          const place = getSearchPlace(p);
          if (!p.searchKind || found[place] || sampleFloodDepth(seedToUint32(seed), p.x, p.y, 3) > 0) continue;
          if (rollExteriorSearch(p.searchKind, p.id, hashLocationSeed(`ext:${p.id}`, seed)).outcome !== 'event') continue;
          // Miejsce, z którego ten obiekt jest najbliższy
          const others = [...props.filter((o) => o !== p && (o.searchKind || o.searchableWood || o.kind === 'generator')), ...buildings];
          const spot = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [p.x + Math.cos(k * 0.785) * 20, p.y + Math.sin(k * 0.785) * 20])
            .find(([x, y]) => others.every((o) => Math.hypot(o.x - x, o.y - y) > 32));
          if (spot) found[place] = { seed, spot };
        }
      }
    }
    assert.deepEqual(Object.keys(found).sort(), [...places].sort());
    for (const [place, { seed, spot }] of Object.entries(found)) {
      await loadModified(page, (s) => {
        Object.assign(s, { worldSeed: seed, worldMemory: null });
        s.survivalState.hunting = { hasBow: true, tries: 1, lastAt: null, lesson: 'done' };
        Object.assign(s.exteriorSearch, { lastWasEvent: false, dryStreak: 0 }); // dwa wybory z rzędu się nie zdarzają
        s.survivalState.crawls.car = true;
        placeFamily(s, ...spot);
      });
      await page.keyboard.press('e');
      const card = page.locator('#micro-event-card');
      await card.waitFor();
      assert.ok((await card.innerText()).includes(SEARCH_EVENTS[place].title), place);
      await shot(page, `karta-${place}`);
      await page.keyboard.press('2');
      await page.locator('#family-line.is-held').waitFor();
      await shot(page, `karta-${place}-scena`);
      await page.keyboard.press('e');
      await page.locator('#search-toast', { hasText: /część.*\(\+\d/ }).waitFor();
      await shot(page, `karta-${place}-wynik`);
    }
    return page;
  },

  /** Szopa, której połowa leży: łom męczy i się wygina, w środku schronienie, czasem przejście pod gruzem. */
  async halfshed(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2 });
    const seed = (await saved(page)).worldSeed;
    setActiveWorldSeed(seed);
    const roll = (kind, b) => hashLocationSeed(`${kind}:${b.id}`, seed);
    let shed = null;
    for (let r = 0; r < 3600 && !shed; r++) {
      shed = buildChunkData((r % 60) - 30, Math.floor(r / 60) - 30, WORLD_CONFIG).buildings.find((b) => isShedLocked(b, roll('lock', b)) && !isShedJammed(b, roll('jam', b)) && isShedHalf(roll('half', b)) && hasRubblePassage(roll('passage', b)) && sampleFloodDepth(seedToUint32(seed), b.x, b.y, 3) <= 0);
    }
    const spots = [];
    for (let y = shed.y - 60; y < shed.y + 60; y += 2) for (let x = shed.x - 60; x < shed.x + 60; x += 2) if (getActiveEntryTrigger([shed], x, y)) spots.push([x, y]);
    await loadModified(page, (s) => {
      s.survivalState.hunting.lesson = 'done';
      s.survivalState.crowbar.usesLeft = 1;
      placeFamily(s, ...[0, 1].map((i) => spots.reduce((sum, p) => sum + p[i], 0) / spots.length));
    });
    await shot(page, 'pol-szopy');
    const before = await saved(page);
    await page.keyboard.press('e');
    const card = page.locator('#micro-event-card');
    assert.match(await card.innerText(), /Połowa szopy leży/);
    await page.keyboard.press('1');
    await page.waitForTimeout(700);
    const after = await saved(page);
    assert.equal(after.survivalState.crowbar.usesLeft, 0);
    assert.ok(after.survivalState.members.father.fatigue - before.survivalState.members.father.fatigue > 5);
    assert.match(await card.innerText(), /Przeszukujemy[^]*Przejście pod gruzem/);
    await shot(page, 'pol-szopy-menu');
    await page.locator('#micro-event-options button', { hasText: 'Przejście' }).click();
    assert.match(await card.innerText(), /Dziecko spróbuje/);
    await page.locator('#micro-event-options button').last().click();
    await page.waitForTimeout(300);
    await page.locator('#micro-event-options button', { hasText: 'Wychodzimy' }).click();
    await page.waitForTimeout(900);
    await shot(page, 'pol-szopy-otwarte');
    await openPanel(page, 'tools');
    await page.waitForTimeout(300);
    await shot(page, 'lom-wygiety');
    await page.locator('#camp-panel-backdrop button', { hasText: 'Wyprostuj' }).click();
    assert.equal((await saved(page)).survivalState.crowbar.usesLeft, 8);
    return page;
  },

  async shop(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2 });
    const seed = (await saved(page)).worldSeed;
    setActiveWorldSeed(seed);
    let shop = null;
    for (let r = 0; r < 14400 && !shop; r++) {
      shop = buildChunkData((r % 120) - 60, Math.floor(r / 120) - 60, WORLD_CONFIG).buildings.find((b) => b.use === 'shop' && sampleFloodDepth(seedToUint32(seed), b.x, b.y, 3) <= 0);
    }
    const spots = [];
    for (let y = shop.y - 60; y < shop.y + 60; y += 2) for (let x = shop.x - 60; x < shop.x + 60; x += 2) if (getActiveEntryTrigger([shop], x, y)) spots.push([x, y]);
    await loadModified(page, (s) => {
      s.survivalState.hunting.lesson = 'done';
      placeFamily(s, ...[0, 1].map((i) => spots.reduce((sum, p) => sum + p[i], 0) / spots.length));
    });
    await shot(page, 'sklep-z-zewnatrz');
    await page.keyboard.press('e');
    await page.waitForTimeout(1600);
    await shot(page, 'sklep');
    const inside = await saved(page);
    assert.ok(Object.keys(inside.location.visited).some((id) => id.includes(shop.id)), 'Rodzina jest w sklepie');
    await page.keyboard.down('w');
    await page.waitForTimeout(900);
    await page.keyboard.up('w');
    await shot(page, 'sklep-w-srodku');
    return page;
  },

  async hunt(browser) {
    const page = await openGame(browser, { viewport: { width: 919, height: 423 }, deviceScaleFactor: 2 });
    // Podgląd stanu zwierząt: gra go nie zapisuje
    await page.route('**/js/wildlife.js', async (route) => {
      const body = (await (await route.fetch()).text()).replace('function updateDeers(state, dt, leaderX, leaderY, weather, isBlockedFn) {', '$& globalThis.__deers = { list: state.deers, x: leaderX, y: leaderY };');
      await route.fulfill({ body, contentType: 'text/javascript' });
    });
    let tries = 6;
    await loadModified(page, (s) => {
      placeFamily(s, 340 + 0.4 * 270, 270);
      // Próba, która trafia nawet w najgorszych warunkach
      while (!resolveHunt({ seed: seedToUint32(s.worldSeed), tries, distance: 999, weather: { isMurky: true } }).isHit) tries++;
      s.survivalState.hunting = { hasBow: true, tries, lesson: 'done' };
      s.survivalState.members.father.fatigue = 57;
    });
    const putDeer = () => page.evaluate(() => {
      const { list, x, y } = globalThis.__deers;
      list.length = 0;
      list.push({ id: 1, x: x - 135, y: y + 40, state: 'graze', facing: 1, headDown: true, grazeTimer: 99, walkTimer: 0, animPhase: 0, alertTimer: 0, fleeAngle: 0, fleeBias: 0, fleeSpeed: 40 });
    });
    const k = (await page.locator('#gameCanvas').boundingBox()).width / 960;
    await putDeer();
    const before = await saved(page);
    await page.mouse.click(...(await canvasPoint(page, -135 * k, 38 * k)));
    await page.locator('#hunt-btn').waitFor();
    assert.match(await page.locator('#hunt-btn').innerText(), /poluj · blisko/);
    await shot(page, 'poluj');
    await page.click('#hunt-btn');
    await page.waitForTimeout(250);
    await shot(page, 'strzala');
    await page.waitForTimeout(2200);
    const after = await saved(page);
    const hours = after.weather.gameHours - before.weather.gameHours;
    assert.ok(Math.abs(father(after).x - father(before).x) < 2, 'Dotknięcie sarny nie prowadzi do niej');
    assert.equal(after.survivalState.hunting.tries, tries + 1);
    assert.equal(after.inventory.food, before.inventory.food, 'Sarna leży, dopóki nikt po nią nie podejdzie');
    assert.ok(hours > 0.45 && hours < 0.7, `Polowanie trwało ${hours.toFixed(2)} h`);
    await shot(page, 'sarna-lezy');
    await putDeer();
    await page.mouse.click(...(await canvasPoint(page, -135 * k, 38 * k)));
    await page.click('#hunt-btn');
    await page.waitForTimeout(700);
    assert.equal((await saved(page)).survivalState.hunting.tries, tries + 1, 'Zmęczony Ojciec nie strzela');
    await page.evaluate(() => { globalThis.__deers.list.length = 0; });
    await page.mouse.click(...(await canvasPoint(page, -135 * k, 40 * k)));
    await page.waitForFunction(() => /Zbierz/.test(document.querySelector('#entry-prompt').textContent), null, { timeout: 20000 });
    await page.waitForTimeout(600);
    await shot(page, 'zbierz');
    await page.keyboard.press('e');
    await page.waitForTimeout(1500);
    const collected = await saved(page);
    assert.equal(collected.inventory.food - before.inventory.food, 3);
    assert.equal(collected.survivalState.hunting.carcasses.length, 0);
    await shot(page, 'po-zebraniu');
    await openPanel(page, 'tools');
    await shot(page, 'sprzet');
    assert.match(await page.locator('#camp-panel-backdrop').innerText(), new RegExp(`Łom[^]*Nóż[^]*Łuk[^]*${getHuntingSkill(tries + 1).label} · ${tries + 1}`));
    await page.keyboard.press('Tab');

    // Najbliższa zaryglowana szopa: łom, wejście, przeszukanie bez pustego wyniku
    const seedU32 = seedToUint32(after.worldSeed);
    setActiveWorldSeed(after.worldSeed);
    let shed = null;
    for (let r = 1; r < 12 && !shed; r++) {
      for (let cx = -r; cx <= r && !shed; cx++) {
        for (const cy of [-r, r]) {
          shed = shed || buildChunkData(cx, cy, WORLD_CONFIG).buildings.find((b) => isShedLocked(b, hashLocationSeed(`lock:${b.id}`, after.worldSeed)) && sampleFloodDepth(seedU32, b.x, b.y, 3) <= 0) || null;
        }
      }
    }
    const spots = [];
    for (let y = shed.y - 60; y < shed.y + 60; y += 2) for (let x = shed.x - 60; x < shed.x + 60; x += 2) if (getActiveEntryTrigger([shed], x, y)) spots.push([x, y]);
    await loadModified(page, (s) => {
      s.survivalState.hunting.hasBow = false;
      placeFamily(s, ...[0, 1].map((i) => spots.reduce((sum, p) => sum + p[i], 0) / spots.length));
    });
    await shot(page, 'szopa');
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
    assert.match(await page.locator('#micro-event-backdrop').innerText(), /Zaryglowane drzwi[\s\S]*łomem \(15 min/);
    await shot(page, 'rygiel');
    await page.click('#micro-event-options button');
    await page.locator('#micro-event-options button', { hasText: 'Przeszukujemy' }).click();
    await page.waitForTimeout(500);
    const opened = await saved(page);
    assert.equal(opened.mode, 'interior');
    assert.ok(opened.exteriorSearch.searchedIds.includes(`${shed.id}:open`));
    assert.ok(opened.survivalState.hunting.hasBow, 'Łuk wisi w pierwszej szopie w drodze');
    await shot(page, 'luk-szopa');
    return page;
  },

  async sound(browser) {
    const context = await browser.newContext({ viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.problems = [];
    page.on('pageerror', (e) => page.problems.push(e.message));
    await page.addInitScript(() => {
      globalThis.__audio = [];
      globalThis.__steps = 0;
      globalThis.__drawers = 0;
      const { start } = AudioBufferSourceNode.prototype;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (!this.loop) globalThis.__steps++;
        if (this.buffer.duration > 0.6 && this.buffer.duration < 1.2) globalThis.__drawers++; // kroki to dłuższe pliki, drzwi też
        return start.apply(this, args);
      };
      globalThis.AudioContext = class extends AudioContext {
        constructor(options) {
          super(options);
          globalThis.__audio.push(this);
          this.meter = new AnalyserNode(this, { fftSize: 2048 });
        }
        get destination() {
          const real = super.destination;
          this.meter.connect(real);
          return this.meter;
        }
      };
    });
    const states = () => page.evaluate(() => globalThis.__audio.map((a) => a.state));
    const level = () => page.evaluate(() => {
      const data = new Float32Array(2048);
      globalThis.__audio[0].meter.getFloatTimeDomainData(data);
      return Math.hypot(...data) / Math.sqrt(data.length);
    });
    await page.goto(`${ORIGIN}/index.html`);
    await page.waitForTimeout(500);
    assert.deepEqual(await states(), [], 'Przed dotknięciem nic nie gra');
    await page.tap('#start-go');
    await page.waitForFunction(() => globalThis.__audio[0]?.state === 'running');
    let peak = 0;
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(200);
      peak = Math.max(peak, await level());
    }
    assert.ok(peak > 0.0005, `Wiatr słychać: ${peak}`);

    // Kroki: każdy to jeden odtworzony kawałek nagrania
    const steps = () => page.evaluate(() => globalThis.__steps);
    assert.equal(await steps(), 0, 'Stojąca rodzina nie stuka');
    await holdKey(page, 'd', 1500);
    const walked = await steps();
    assert.ok(walked >= 3 && walked <= 16, `Kroki w marszu: ${walked}`);

    await page.tap('#menu-btn');
    await page.locator('#sound-row').waitFor();
    await shot(page, 'menu-dzwiek');
    const card = await page.locator('#game-menu-card').boundingBox();
    assert.ok(card.y >= 0 && card.y + card.height <= 423, `Menu mieści się na ekranie: ${card.y} ${card.height}`);
    await page.tap('#sound-btn');
    await page.waitForFunction(() => globalThis.__audio[0].state === 'suspended');
    await page.reload();
    await page.tap('#start-go');
    await page.waitForTimeout(300);
    assert.deepEqual(await states(), [], 'Wyciszenie zostaje po odświeżeniu');
    await page.tap('#menu-btn');
    const slider = await page.locator('#sound-volume').boundingBox();
    await page.touchscreen.tap(slider.x + slider.width * 0.3, slider.y + slider.height / 2);
    await page.waitForFunction(() => globalThis.__audio[0]?.state === 'running');
    const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('postapo.audio.v1')));
    assert.ok(!settings.isMuted && settings.volume >= 15 && settings.volume <= 45, JSON.stringify(settings));
    assert.equal(await page.locator('#sound-btn').textContent(), 'Dźwięk: tak');
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#game-menu-card').isHidden(), 'Po suwaku Esc zamyka menu');
    assert.equal((await states()).length, 1, 'Jeden AudioContext');

    // Drzwi i deszcz: zapis pod drzwiami domu, w trakcie ulewy
    await page.evaluate(() => { localStorage['postapo.audio.v1'] = JSON.stringify({ volume: 70, isMuted: false }); });
    await loadModified(page, (s) => placeFamily(s, ...houseEntrance()));
    await page.evaluate(() => document.querySelector('[data-dev-action="weather:downpour"]').click());
    await page.keyboard.press('Shift'); // dotknięcie odprowadziłoby rodzinę od drzwi
    await page.waitForFunction(() => globalThis.__audio[0]?.state === 'running');
    await page.waitForTimeout(1500);
    const wet = await level();
    assert.ok(wet > 0.02, `Ulewę słychać: ${wet}`);
    const played = await steps();
    await page.keyboard.press('e');
    await page.waitForTimeout(700);
    assert.ok(await steps() > played, 'Drzwi skrzypią');
    await page.waitForTimeout(700);
    assert.equal((await saved(page)).mode, 'interior', 'Rodzina weszła do domu');
    const inside = await steps();
    await holdKey(page, 'w', 900);
    assert.ok(await steps() >= inside + 2, 'Kroki w domu');
    await loadModified(page, (s) => placeFamily(s, ...furnitureSpot(s.worldSeed, DRAWER_KINDS)));
    await page.keyboard.press('Shift');
    await page.waitForFunction(() => globalThis.__audio[0]?.state === 'running');
    await page.waitForTimeout(1000);
    assert.equal(await page.evaluate(() => globalThis.__drawers), 0);
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => globalThis.__drawers), 1, 'Szuflada wysuwa się raz');
    return page;
  },

  async music(browser) {
    const context = await browser.newContext({ viewport: { width: 919, height: 423 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.problems = [];
    page.on('pageerror', (e) => page.problems.push(e.message));
    await page.addInitScript(() => {
      globalThis.Audio = class extends Audio {
        constructor() {
          super();
          globalThis.__player = this;
        }
      };
    });
    const requested = [];
    page.on('request', (r) => { if (r.url().includes('/assets/music/')) requested.push(r.url()); });
    await page.route('**/js/music.js', async (route) => {
      const body = (await (await route.fetch()).text()).replace('first: [12, 20]', 'first: [1, 1]');
      await route.fulfill({ body, contentType: 'text/javascript' });
    });
    const isPlaying = () => page.evaluate(() => Boolean(globalThis.__player?.src) && !globalThis.__player.paused && globalThis.__player.currentTime > 0);
    await page.goto(`${ORIGIN}/index.html`);
    await page.tap('#start-go');
    await page.waitForTimeout(300);
    assert.deepEqual(requested, [], 'Plik pobiera się dopiero, gdy ma zagrać');
    await page.tap('#family-line'); // muzyka czeka, aż rodzina skończy mówić
    await page.waitForTimeout(1500);
    assert.deepEqual(requested, [], 'Rodzina stoi, więc jest cisza');
    await page.keyboard.down('d');
    await page.waitForFunction(() => globalThis.__player?.currentTime > 0.5, null, { timeout: 25000 });
    await page.keyboard.up('d');
    await page.tap('#menu-btn');
    await page.tap('#sound-btn');
    await page.waitForTimeout(200);
    assert.ok(!await isPlaying(), 'Wyciszenie zatrzymuje utwór');
    await page.tap('#sound-btn');
    await page.waitForTimeout(400);
    assert.ok(await isPlaying(), 'Po włączeniu gra dalej od tego samego miejsca');
    assert.equal(new Set(requested).size, 1);
    const first = await page.evaluate(() => globalThis.__player.src);
    await page.evaluate(() => document.querySelector('[data-dev-action="music:next"]').click());
    await page.waitForFunction((src) => globalThis.__player.src !== src && globalThis.__player.currentTime > 0, first);
    // W domu utwór wchodzi sam, kilka sekund po wejściu, bez chodzenia
    await page.evaluate(() => { globalThis.__player = null; });
    await loadModified(page, (s) => { s.mode = 'interior'; Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } }); placeFamily(s, 148, 150); });
    await page.touchscreen.tap(5, 418);
    await page.waitForFunction(() => globalThis.__player?.currentTime > 0.2, null, { timeout: 25000 });
    return page;
  },

  async searched(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    // Stos najdalej na południe stoi z dala od innych obiektów
    const pile = createRanchYard(...RANCH_ORIGIN, (await saved(page)).worldSeed).props.filter((p) => p.searchableWood).sort((a, b) => b.y - a.y)[0];
    await loadModified(page, (s) => placeFamily(s, pile.x - 17, pile.y));
    await shot(page, 'drewno-przed');
    await page.keyboard.press('e');
    await page.waitForTimeout(400);
    assert.ok((await saved(page)).exteriorSearch.searchedIds.includes(pile.id), 'Drewno zebrane klawiszem E');
    await reload(page);
    await page.waitForTimeout(900);
    assert.ok((await saved(page)).exteriorSearch.searchedIds.includes(pile.id), 'Zebrane drewno przetrwało F5');
    await shot(page, 'drewno-po');
    await holdKey(page, 'd', 900);
    const end = father(await saved(page));
    // Prosto przez środek: obejście stosu przesunęłoby Ojca w pionie
    assert.ok(end.x > pile.x + 6 && Math.abs(end.y - pile.y) < 4, `Ślad po drewnie blokuje: dx ${(end.x - pile.x).toFixed(1)}, dy ${(end.y - pile.y).toFixed(1)}`);
    return page;
  },

  async dream(browser) {
    const page = await openGame(browser, { viewport: { width: 1280, height: 720 } });
    const first = await saved(page);
    // Zamknięta karta: marsz wraca w to samo miejsce, a zapis z odpoczynku zostaje nietknięty
    await holdKey(page, 's', 900);
    await reload(page);
    await page.waitForTimeout(900);
    assert.equal(father(await stored(page)).y, father(first).y, 'Zamknięcie karty nie jest zapisem');
    assert.ok(father(await saved(page)).y - father(first).y > 20, 'Gra wraca do przerwanego marszu');
    const checkpoint = structuredClone(first);
    checkpoint.mode = 'interior';
    checkpoint.location.activeBuildingId = HOUSE;
    checkpoint.location.returnPos = { x: 560, y: 240 };
    checkpoint.weather.gameHours = 30;
    await loadModified(page, (s) => {
      s.weather.gameHours = 50;
      Object.assign(s.survivalState.members.child, { health: 0.0001, water: 0 });
    }, checkpoint);
    await page.waitForTimeout(1500);
    await reload(page); // ucieczka przez zamknięcie karty nie cofa śmierci
    await page.waitForTimeout(7500);
    const woke = await saved(page);
    assert.equal(woke.mode, 'interior', 'Zły sen cofa do ostatniego noclegu');
    assert.ok(woke.weather.gameHours < 40);
    assert.ok(woke.survivalState.members.child.health > 0);
    assert.equal(woke.worldSeed, first.worldSeed);

    await page.click('#menu-btn');
    await page.click('#reset-save-btn');
    await page.click('#reset-save-btn');
    await page.waitForTimeout(1500);
    assert.notEqual((await saved(page)).worldSeed, first.worldSeed, 'Nowa gra losuje nową mapę');
    return page;
  },

  /** Okno komputera inne niż 16:9: gra wypełnia je całe, na dworze, w domu i po zmianie rozmiaru, a mysz trafia tam, gdzie pokazuje. */
  async window(browser) {
    const page = await openGame(browser, { viewport: { width: 1920, height: 945 } });
    const bars = () => page.evaluate(() => {
      const r = document.querySelector('#gameCanvas').getBoundingClientRect();
      return Math.max(r.left, r.top, innerWidth - r.right, innerHeight - r.bottom);
    });
    await loadModified(page, (s) => { s.worldSeed = 'telefon'; s.weather.gameHours = 10; placeFamily(s, 340 + 0.4 * 270, 270); });
    assert.ok(await bars() <= 0, 'Szerokie okno');
    await shot(page, 'okno-szerokie');
    const from = father(await saved(page));
    const scale = 945 / 540;
    await page.mouse.click(960 + 18 * scale, 945 / 2 + 45 * scale);
    await page.waitForTimeout(3500);
    const to = father(await saved(page));
    assert.ok(Math.hypot(to.x - from.x - 18, to.y - from.y - 45) < 14, `Kliknięcie prowadzi w złe miejsce: ${to.x - from.x}, ${to.y - from.y}`);
    for (const [width, height] of [[1100, 800], [2560, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(400);
      assert.ok(await bars() <= 0, `Okno ${width}x${height}`);
    }
    await page.setViewportSize({ width: 1920, height: 945 });
    await loadModified(page, (s) => {
      s.weather.gameHours = 21;
      s.mode = 'interior';
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
    });
    await page.waitForTimeout(800);
    assert.ok(await bars() <= 0, 'W domu');
    await shot(page, 'okno-dom');
    return page;
  },

  async phone(browser) {
    const page = await openGame(browser, devices['Pixel 7 landscape']);
    const fills = () => page.evaluate(() => {
      const r = document.querySelector('#gameCanvas').getBoundingClientRect();
      return r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight;
    });
    assert.ok(await fills(), 'Pełny ekran');
    const { width, height } = page.viewportSize();
    await page.reload();
    const canvasWidth = () => page.evaluate(() => document.querySelector('#gameCanvas').width);
    const farWidth = await canvasWidth();
    await start(page);
    assert.ok(Math.abs(farWidth / (await canvasWidth()) - 1.25) < 0.01, 'Na ekranie startowym widać o 25% szerszy świat');

    // W pionie gra stoi pod prośbą o obrót
    const rotate = page.locator('#rotate-screen');
    assert.ok(await rotate.isHidden());
    await page.setViewportSize({ width: height, height: width });
    await rotate.waitFor();
    await shot(page, 'telefon-obroc');
    const clock = (await saved(page)).weather.gameHours;
    await page.waitForTimeout(700);
    assert.equal((await saved(page)).weather.gameHours, clock, 'W pionie czas stoi');
    await page.setViewportSize({ width, height });
    await rotate.waitFor({ state: 'hidden' });

    // Stały świat: w losowym przy rodzinie stoi czasem wrak i przejmuje dotknięcia oraz przycisk akcji
    await loadModified(page, (s) => { s.worldSeed = 'telefon'; placeFamily(s, 340 + 0.4 * 270, 270); });
    await expectMove(page, 'Dotknięcie terenu', async () => {
      await page.touchscreen.tap(...(await canvasPoint(page, 10, 60)));
      await page.waitForTimeout(1500);
    }, 0, 1);
    await shot(page, 'telefon-dotyk');

    // Cały dom mieści się w szerokości telefonu
    await loadModified(page, (state) => {
      state.mode = 'interior';
      state.location.activeBuildingId = HOUSE;
      state.location.returnPos = { x: houseEntrance()[0], y: houseEntrance()[1] };
      placeFamily(state, 148, 165);
    });
    assert.equal((await saved(page)).mode, 'interior');
    await shot(page, 'telefon-dom');
    await loadModified(page, (state) => {
      state.mode = 'exterior';
      placeFamily(state, 340 + 0.4 * 270, 270);
    });

    // Panel rodziny: dotknięcie postaci, stan rodziny z boku, moduły z menu i powrót przez ×
    const tapOnce = async () => page.touchscreen.tap(...(await canvasPoint(page, 0, -4)));
    const tapFamily = async () => { await tapOnce(); await tapOnce(); };
    const isOpen = async () => (await page.locator('#camp-panel-backdrop.is-open').count()) > 0;
    const side = page.locator('.cp-side');
    /** Podpisy, menu i zapasy przy rodzinie nie mogą wchodzić na panel boczny ani za brzeg ekranu. */
    const assertApart = async (label) => {
      const hits = await page.evaluate(() => {
        const box = document.querySelector('.cp-side').getBoundingClientRect();
        const crosses = (a, b) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
        // Same słowa i przyciski, bo ramki mogą być szersze niż napis
        const nodes = [...document.querySelectorAll('.cp-label :is(.cp-name, .cp-detail > span, .cp-btn), .cp-act, .cp-foot')];
        const group = (node) => node.closest('.cp-label, .cp-acts, .cp-foot');
        return nodes.filter((node) => {
          const r = node.getBoundingClientRect();
          const isCovered = nodes.some((other) => group(other) !== group(node) && crosses(r, other.getBoundingClientRect()));
          return crosses(r, box) || isCovered || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight;
        }).map((node) => node.textContent);
      });
      assert.deepEqual(hits, [], label);
    };
    const weaken = (s) => {
      s.mode = 'exterior';
      placeFamily(s, 340 + 0.4 * 270, 270);
      for (const m of Object.values(s.survivalState.members)) Object.assign(m, { water: 20, food: 20, warmth: 30, fatigue: 90 });
    };
    await loadModified(page, weaken);
    await tapOnce();
    await page.waitForTimeout(600);
    assert.equal(await isOpen(), false, 'Jedno dotknięcie rodziny nie otwiera panelu');
    await shot(page, 'telefon-przycisk');
    await page.tap('#family-btn');
    assert.ok(await isOpen(), 'Przycisk „rodzina” otwiera panel');
    await page.locator('[data-key="close"]').tap();
    await tapFamily();
    assert.match(await side.innerText(), /Jedzenie\s+bardzo głodni/);
    assert.equal(await page.locator('.cp-label .cp-btn').count(), 0, 'Przy postaciach są same statusy');
    await page.waitForTimeout(250);
    await shot(page, 'telefon-rodzina');
    await assertApart('stan rodziny');
    await page.locator('[data-key="father"]').tap();
    assert.equal(await page.locator('.cp-label .cp-btn').count(), 3, 'Dotknięcie osoby rozwija opcje');
    await shot(page, 'telefon-opcje');
    await assertApart('rozwinięta osoba');
    await page.locator('[data-key="act-resources"]').tap();
    await page.locator('[data-key="res-water"]').tap();
    await shot(page, 'telefon-zasoby');
    const water = (await saved(page)).inventory.water;
    await page.locator('[data-key="drop-water"]').tap();
    assert.equal((await saved(page)).inventory.water, water - 1);
    assert.equal((await saved(page)).survivalState.drops[0].items.water, 1, 'Wyrzucona woda leży na ziemi');
    await page.locator('[data-key="close"]').tap();
    await page.locator('[data-key="close"]').tap();
    await page.waitForFunction(() => document.querySelector('#mobile-action-btn').textContent === 'Podnieś');
    await page.waitForTimeout(400);
    await shot(page, 'telefon-tobolek');
    await page.tap('#mobile-action-btn');
    await page.waitForTimeout(300);
    assert.equal((await saved(page)).inventory.water, water, 'Podniesiona woda wraca do bagażu');
    assert.equal((await saved(page)).survivalState.drops.length, 0);
    await openPanel(page, 'resources');
    await page.locator('[data-key="close"]').tap();
    assert.ok(await isOpen(), '× w module wraca do stanu rodziny');
    assert.match(await side.innerText(), /Nastrój/);
    for (const module of ['rest', 'cook', 'tools', 'chronicle']) {
      await page.locator(`[data-key="act-${module}"]`).tap();
      await assertApart(`poziom, ${module}`);
      await shot(page, `telefon-${module}`);
    }
    await page.locator('[data-key="close"]').tap();
    await page.locator('[data-key="mother"]').tap();
    await assertApart('poziom, rozwinięta Matka');
    await page.locator('[data-key="child"]').tap();
    await shot(page, 'telefon-poziom');
    await assertApart('poziom, rozwinięte Dziecko');
    await page.locator('[data-key="close"]').tap();
    assert.equal(await isOpen(), false);

    // Rodzina przy prawej ścianie domu: podpisy odsuwają się od panelu
    await loadModified(page, (s) => {
      weaken(s);
      s.mode = 'interior';
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: { x: houseEntrance()[0], y: houseEntrance()[1] } });
      placeFamily(s, 262, 150);
    });
    await openPanel(page, 'rest');
    await assertApart('w domu');
    await shot(page, 'telefon-dom-panel');
    await page.keyboard.press('Tab');
    await loadModified(page, (s) => { s.mode = 'exterior'; placeFamily(s, 340 + 0.4 * 270, 270); });

    await page.tap('#menu-btn');
    if (!(await page.locator('#joystick-base').isVisible())) await page.tap('#mobile-mode-btn');
    await page.tap('#menu-resume-btn');
    const box = await page.locator('#joystick-base').boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    // Złapany z dala od środka nie szarpie rodziną: ustawia się pod palcem
    const zone = await page.locator('#joystick-wrap').boundingBox();
    const [gx, gy] = [zone.x + zone.width * 0.8, zone.y + zone.height * 0.75];
    const still = father(await saved(page));
    await touch('touchStart', [{ x: gx, y: gy }]);
    await page.waitForTimeout(300);
    const held = father(await saved(page));
    assert.ok(Math.hypot(held.x - still.x, held.y - still.y) < 1, 'Samo złapanie joysticka nie rusza rodziny');
    const moved = await page.locator('#joystick-base').boundingBox();
    assert.ok(Math.hypot(moved.x + moved.width / 2 - gx, moved.y + moved.height / 2 - gy) < 2, 'Joystick pod palcem');
    await touch('touchEnd', []);
    await expectMove(page, 'Joystick w górę', async () => {
      await touch('touchStart', [{ x, y }]);
      await touch('touchMove', [{ x, y: y - 35 }]);
      await page.waitForTimeout(900);
      await touch('touchEnd', []);
    }, 0, -1);
    await shot(page, 'telefon-pad');
    return page;
  }
};

const wanted = process.argv.slice(2);
const unknown = wanted.filter((n) => !scenarios[n]);
if (unknown.length) throw new Error(`Nieznany scenariusz: ${unknown.join(', ')}. Dostępne: ${Object.keys(scenarios).join(', ')}`);

const browser = await chromium.launch();
let failed = 0;
for (const name of wanted.length ? wanted : Object.keys(scenarios)) {
  const t0 = Date.now();
  try {
    const page = await scenarios[name](browser);
    assert.deepEqual(page.problems, [], 'Błędy w konsoli lub żądania na zewnątrz');
    await page.context().close();
    console.log(`  OK    ${name} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  } catch (e) {
    failed++;
    console.log(`  FAIL  ${name}: ${e.message}`);
  }
}
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
