#!/usr/bin/env node
// Nagrywa ujęcia zajawki z prawdziwej gry, klatka po klatce, więc film jest płynny także na wolnym komputerze.
//   node tools/record-trailer.mjs <katalog> [pole burza dom gitara tytul dzwiek] [--co N]
// `--co N` zapisuje tylko co N-tą klatkę (podgląd). Montaż i muzyka: tools/cut-trailer.sh. Wymaga Playwright.
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createRanchBuildings, getActiveEntryTrigger } from '../js/buildings.js';
import { getGuitarSpot } from '../js/guitar.js';
import { createLocationState, enterInterior } from '../js/interiors.js';
import { getGlobalMainRoadX, setActiveWorldSeed } from '../js/world.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FPS = 30;
const SAVE = 'post_apo_road_trip_save_v1';
const HOUSE = 'ranch_main_house';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ogg': 'audio/ogg' };

const args = process.argv.slice(2);
const every = args.includes('--co') ? Number(args[args.indexOf('--co') + 1]) : 1;
const [out, ...wanted] = args.filter((a, i) => a !== '--co' && args[i - 1] !== '--co');

const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

const house = createRanchBuildings(160, 90, Math.atan2(-0.27, 1)).find((b) => b.id === HOUSE);
function getDoorstep() {
  const spots = [];
  for (let y = house.y - 40; y < house.y + 60; y++) for (let x = house.x - 40; x < house.x + 40; x++) if (getActiveEntryTrigger([house], x, y)) spots.push([x, y]);
  return [0, 1].map((i) => spots.reduce((sum, s) => sum + s[i], 0) / spots.length);
}

/** Otwiera grę z podstawionym zapisem i zatrzymuje jej zegar; dalej czas płynie tylko przez `step`. */
async function open(browser, scale, change) {
  const context = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: scale, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.addInitScript(() => {
    sessionStorage.setItem('postapo_intro_seen', '1');
    const real = window.requestAnimationFrame.bind(window);
    let isFrozen = false;
    let now = 0;
    let queue = [];
    window.requestAnimationFrame = (fn) => (isFrozen ? queue.push(fn) : real((ts) => { now = ts; if (isFrozen) queue.push(fn); else fn(ts); }));
    window.freeze = () => { isFrozen = true; };
    window.step = (count, ms) => {
      for (let i = 0; i < count; i++) {
        now += ms;
        const run = queue;
        queue = [];
        for (const fn of run) fn(now);
      }
    };
  });
  await page.route('**/js/game.js', async (route) => {
    const body = (await (await route.fetch()).text())
      .replace(/const VERSION_LABEL = [^\n]+/, "const VERSION_LABEL = '';")
      .replace('familyByRole.mother, 250)', 'familyByRole.mother, 620)') // cień dochodzi po zbliżeniu na Matkę, nie w trakcie
      .replace('introStarted.then(startGame);', 'globalThis.game = { weatherState, survivalState, family, frontShadow };\n  $&');
    await route.fulfill({ body, contentType: 'text/javascript' });
  });
  // Dziecko odzywa się, gdy wybrzmi ostatni akord zajawki
  await page.route('**/js/together.js', async (route) => route.fulfill({ body: (await (await route.fetch()).text()).replace('from: 0.55', 'from: 0.33'), contentType: 'text/javascript' }));
  await page.goto(`${ORIGIN}/index.html`);
  await page.waitForFunction((k) => localStorage.getItem(k), SAVE);
  const state = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE);
  Object.assign(state.prologFlags, { intro: true, firstHouse: true, firstNight: true, firstDark: true });
  state.survivalState.flashlight.active = false;
  change(state);
  await page.evaluate(([save, key]) => {
    Storage.prototype.setItem = () => {};
    localStorage[key] = save;
  }, [JSON.stringify(state), SAVE]);
  await page.reload();
  await page.locator('#start-go').click({ timeout: 25000 });
  await page.locator('#start-screen').waitFor({ state: 'hidden' });
  await page.addStyleTag({ content: '#menu-btn, #family-btn, #clock-hud, #entry-prompt, #search-toast, #lesson-hint, #mobile-light-btn, #torch-btn, #house-light-btn, #axe-btn, #rest-scene { opacity: 0 !important } *, ::before, ::after { transition-duration: 0s !important }' });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.freeze());
  await page.waitForTimeout(100);
  return page;
}
const skip = (page, sec) => page.evaluate((n) => window.step(n, 50), Math.round(sec * 20));
const place = (state, x, y) => state.family.forEach((m, i) => Object.assign(m, { x: x + i * 4, y: y + i }));
const press = (page, action) => page.evaluate((a) => document.querySelector(`[data-dev-action="${a}"]`).click(), action);

/** Kadr to wycinek gry szerokości 1920 / `scale`, ze środkiem w ułamku ekranu, który podaje `aim(sekunda)`. */
async function film(page, name, sec, scale, aim, onFrame = async () => {}) {
  const [w, h] = [1920 / scale, 1080 / scale];
  const dir = path.join(out, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; i < sec * FPS; i++) {
    await onFrame(i);
    await page.evaluate((ms) => window.step(1, ms), 1000 / FPS);
    const [cx, cy] = aim(i / FPS);
    const clip = { x: Math.max(0, Math.min(960 - w, cx * 960 - w / 2)), y: Math.max(0, Math.min(540 - h, cy * 540 - h / 2)), width: w, height: h };
    if (i % every === 0) await page.screenshot({ clip, path: path.join(dir, `${String(i / every).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 96 });
  }
}

const inField = (hour) => (s) => {
  s.worldSeed = 'q2';
  s.worldMemory = null;
  s.weather.gameHours = hour;
  setActiveWorldSeed('q2');
  place(s, Math.round(getGlobalMainRoadX(620)) - 330, 620);
};
const atHome = (change) => (s) => {
  const worldSeed = 'demo-204';
  setActiveWorldSeed(worldSeed);
  const [x, y] = getDoorstep();
  Object.assign(s, { worldSeed, worldMemory: null });
  s.weather.gameHours = 20.6;
  Object.assign(s.inventory, { wood: 6, parts: 5 });
  change(s, { x, y });
};

const SHOTS = {
  /** Cień frontu nasuwa się na pole, rodzina idzie. */
  async pole(browser) {
    const page = await open(browser, 4, inField(16));
    await press(page, 'weather:front');
    await page.keyboard.down('d');
    // Przeczucie Matki ma własne zbliżenie; zajawka bierze szeroki kadr zaraz po nim
    const isCinematic = () => page.evaluate(() => document.body.classList.contains('is-cinematic'));
    for (const isOn of [true, false]) for (let i = 0; i < 80 && await isCinematic() !== isOn; i++) await skip(page, 0.25);
    await skip(page, 1.5);
    await page.addStyleTag({ content: '#family-line { opacity: 0 !important }' });
    // Brzeg cienia ma dojść do rodziny w połowie ujęcia
    for (let i = 0; i < 200; i++) {
      const isClose = await page.evaluate(() => {
        const { family: [{ x, y }], weatherState: { nextFront, wind }, frontShadow } = window.game;
        const dir = (nextFront ?? wind).windDir ?? wind.dir;
        return frontShadow.getMode() === 'in' && frontShadow.getCover(x - Math.cos(dir) * 80, y - Math.sin(dir) * 80) > 0.5;
      });
      if (isClose) break;
      await skip(page, 0.25);
    }
    await film(page, 'pole', 2.8, 4, () => [0.5, 0.42]);
  },
  /** To samo pole w burzy, błyskawica w drugiej klatce. */
  async burza(browser) {
    const page = await open(browser, 4, inField(18.2));
    await press(page, 'weather:downpour');
    await page.addStyleTag({ content: '#family-line { opacity: 0 !important }' });
    await page.keyboard.down('d');
    await skip(page, 3);
    await film(page, 'burza', 1.8, 4, () => [0.5, 0.42], (i) => page.evaluate((isFlash) => { if (isFlash) window.game.weatherState.lightningFlash = 1; }, i === 1 || i === 36));
  },
  /** Próg i ciemny dom w świetle latarki. */
  async dom(browser) {
    const page = await open(browser, 4, atHome((s, door) => {
      s.weather.gameHours = 19;
      place(s, door.x, door.y);
      Object.assign(s.survivalState.flashlight, { owned: true, active: true, charge: 90 });
    }));
    await press(page, 'weather:downpour');
    await page.addStyleTag({ content: '#family-line { opacity: 0 !important }' });
    await skip(page, 2);
    await film(page, 'dom', 2.4, 4, () => [0.5, 0.5], async (i) => {
      if (i === 2) await page.evaluate(() => { window.game.weatherState.lightningFlash = 1; });
      if (i === 12) await page.keyboard.press('e');
      if (i === 48) await page.keyboard.down('w');
    });
  },
  /** Ojciec gra, a Dziecko pyta: „Zagrasz jeszcze?”. */
  async gitara(browser) {
    const page = await open(browser, 3, atHome((s, door) => {
      const location = createLocationState(s.worldSeed);
      enterInterior(location, HOUSE, 0, 0, 0, house);
      const spot = getGuitarSpot({}, location.activeInterior, null);
      s.mode = 'interior';
      Object.assign(s.location, { activeBuildingId: HOUSE, floor: 0, returnPos: door });
      place(s, spot.x - 4, spot.y + 9);
      s.survivalState.together.hasGuitar = true;
    }));
    await press(page, 'weather:downpour');
    await page.evaluate(() => document.querySelector('#house-light-btn').click());
    await skip(page, 1);
    await page.keyboard.press('Tab');
    await skip(page, 0.2);
    await page.evaluate(() => document.querySelector('[data-key="act-rest"]').click());
    await skip(page, 0.2);
    await page.evaluate(() => document.querySelector('[data-key="do-guitar"]').click());
    await skip(page, 2.4);
    await film(page, 'gitara', 6.5, 3, (sec) => {
      const t = Math.min(1, sec / 4.4);
      const k = t * t * (3 - 2 * t);
      return [0.66 - 0.14 * k, 0.36 + 0.1 * k];
    });
  },
  async tytul(browser) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
    await page.setContent(`<body style="margin:0;height:100vh;background:#0b0b09;color:#ece3cc;font-family:monospace;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
      <h1 style="margin:0;font-size:44px;font-weight:400;letter-spacing:.34em;text-indent:.34em">POST-APO<small style="display:block;margin-top:8px;font-size:20px;letter-spacing:.5em;text-indent:.5em;color:#b3a98f">survival</small></h1>
      <small style="position:absolute;bottom:44px;font-size:13px;letter-spacing:.4em;text-indent:.4em;color:#8f876f">ARQDIUSZ</small>`);
    fs.mkdirSync(out, { recursive: true });
    await page.screenshot({ path: path.join(out, 'tytul.png') });
  },
  /** Wiatr i deszcz prosto z kodu gry: pole, burza, dom. */
  async dzwiek(browser) {
    const page = await browser.newPage();
    await page.goto(`${ORIGIN}/css/ui.css`);
    const samples = await page.evaluate(async () => {
      const { createNoise, createWind, getWindMix } = await import('/js/audio.js');
      const { createRain, getRainMix } = await import('/js/rainSound.js');
      const ctx = new OfflineAudioContext(2, 48000 * 16, 48000);
      const noise = createNoise(ctx);
      const wind = createWind(ctx, ctx.destination, noise);
      const rain = createRain(ctx, ctx.destination, noise);
      const scenes = [[0, { speed: 46, rain: 0, place: 'open' }], [2.7, { speed: 62, rain: 1, place: 'open' }], [4.9, { speed: 50, rain: 0.9, place: 'house' }]];
      for (const [from, scene] of scenes) {
        const next = scenes.find(([at]) => at > from)?.[0] ?? 16;
        for (let at = from; at < next; at += 0.1) {
          wind.set(getWindMix({ ...scene, sec: at + 9 }), at);
          rain.set(getRainMix(scene), at);
        }
      }
      const buffer = await ctx.startRendering();
      const data = new Float32Array(buffer.length * 2);
      for (let c = 0; c < 2; c++) buffer.getChannelData(c).forEach((v, i) => { data[i * 2 + c] = v; });
      let text = '';
      const bytes = new Uint8Array(data.buffer);
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(text);
    });
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'pogoda.f32'), Buffer.from(samples, 'base64'));
  }
};

const browser = await chromium.launch();
for (const name of wanted.length ? wanted : Object.keys(SHOTS)) {
  const from = Date.now();
  await SHOTS[name](browser);
  console.log(name, `${Math.round((Date.now() - from) / 1000)} s`);
}
await browser.close();
server.close();
