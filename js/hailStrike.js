// hailStrike.js — duży grad: na ziemi rośnie cień, a po chwili spada tam lodowa bryła. Kto zejdzie z cienia, temu nic nie jest.
// Pora opadu: js/hail.js. Skutki są łagodne dla Dziecka i nigdy nie zabijają; zasady dla gracza: docs/GAME_RULES.md.
import { rand2D } from './world.js';
import { getHailWindow, getHailWindows } from './hail.js';
import { createInjury } from './injuries.js';
import { addStrain } from './bodyLuck.js';

/** Czasy `…Sec` i promienie w px to świat gry, `…Hours` to godziny gry. */
export const HAIL_STRIKE = Object.freeze({
  warnHours: 0.3,      // tyle przed gradem ktoś go słyszy
  graceSec: 3.2,       // czas na decyzję, zanim pokaże się pierwszy cień
  denseSec: 14,        // po tylu sekundach jest najgęściej
  everySec: [1.3, 0.6],
  fallSec: [2.3, 1.6], // od pojawienia się cienia do uderzenia
  aimed: 0.6,          // tyle brył leci tam, dokąd rodzina idzie
  radius: 30,
  flat: 0.7,           // cień jest spłaszczony jak wszystko na ziemi
  apart: 54,           // między cieniami zostaje przejście
  reach: [60, 190],
  run: 1.6,
  slowest: 0.8,        // ze strachu biegnie się co najmniej tak szybko, nawet z bagażem
  runFatigue: 0.14,    // na sekundę biegu
  safeSec: 1.8,        // po trafieniu chwila na pozbieranie się
  soreHours: 2,
  soreSpeed: 0.85,
  scarHours: 48,
  craters: 60
});
const BY_DIFFICULTY = { mild: { every: 1.35, fall: 1.2 }, harsh: { every: 0.85, fall: 0.9 } };
const DROP_SEC = 0.36;
const DROP_HEIGHT = 190;
const SHARD_SEC = 0.5;
const SCAR_CELL = 52;
const ROLES = ['father', 'mother', 'child'];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = ([a, b], t) => a + (b - a) * t;

/** `id` ostatniego opadu, który dosięgnął rodzinę, i to, co w nim już się stało. Wczytanie zapisu niczego nie cofa. */
export function createHailState() {
  return { id: -1, hits: 0, isSaved: false, soreUntil: 0, isSore: false, scarAt: -1000, due: 0, craters: [] };
}

export function sanitizeHailState(raw) {
  const state = createHailState();
  if (!raw || typeof raw !== 'object') return state;
  for (const key of ['id', 'hits', 'soreUntil', 'scarAt', 'due']) if (Number.isFinite(raw[key])) state[key] = raw[key];
  state.isSaved = raw.isSaved === true;
  state.isSore = raw.isSore === true;
  if (Array.isArray(raw.craters)) state.craters = raw.craters.filter((c) => c && [c.x, c.y, c.at].every(Number.isFinite)).slice(-HAIL_STRIKE.craters).map(({ x, y, at }) => ({ x, y, at }));
  return state;
}

/** Pamięta, kiedy ostatnio padało, także po śnie i po zmianie frontu. Zwraca opad, który właśnie się skończył. */
export function trackHail(state, weather) {
  const now = weather.gameHours;
  let ended = null;
  if (state.due && state.due <= now) {
    ended = { to: state.due };
    state.scarAt = Math.max(state.scarAt, state.due);
    state.due = 0;
  }
  const spans = getHailWindows(weather);
  const passed = spans.findLast((span) => span.to <= now && span.to > state.scarAt + 1e-6);
  if (passed) {
    state.scarAt = passed.to;
    ended = passed;
  }
  state.due = spans.find((span) => span.to > now)?.to ?? 0;
  state.isSore = now < state.soreUntil;
  state.craters = state.craters.filter((c) => now - c.at < HAIL_STRIKE.scarHours);
  return ended;
}

/**
 * Skutek trafienia. Pierwsze boli wszystkich, drugie rani jedno z rodziców, następne tylko męczą.
 * @returns {{ kind: 'saved'|'sore'|'hurt'|'again', role: 'father'|'mother' }} `role` zasłania Dziecko
 */
export function applyHailHit(survivalState, { isCrouched, gameHours, rng }) {
  const { hail, members } = survivalState;
  const order = rng() < 0.5 ? ['father', 'mother'] : ['mother', 'father'];
  const role = order.find((r) => !members[r].injury) ?? order[0];
  if (isCrouched && !hail.isSaved) {
    hail.isSaved = true;
    return { kind: 'saved', role };
  }
  hail.hits++;
  hail.soreUntil = gameHours + HAIL_STRIKE.soreHours;
  hail.isSore = true;
  for (const r of ROLES) members[r].morale = Math.max(0, members[r].morale - (hail.hits === 1 ? 6 : 2));
  for (const r of order) addStrain(members[r], r, 3, 'hail');
  if (hail.hits === 1) return { kind: 'sore', role };
  if (hail.hits > 2 || members[role].injury) return { kind: 'again', role };
  members[role].injury = createInjury('hail', rng);
  return { kind: 'hurt', role };
}

const inside = (strike, p, pad = 0) => Math.hypot(p.x - strike.x, (p.y - strike.y) / HAIL_STRIKE.flat) < strike.r + pad;

/**
 * @param {{ getState: () => object, isOpen: (x: number, y: number) => boolean, isWater: (x: number, y: number) => boolean }} options
 *   `isOpen`: czy bryła dosięgnie tu ziemi (nie na dachu)
 */
export function createHailStrikes({ getState, isOpen, isWater }) {
  let strikes = [];
  let shards = [];
  let span = null;
  let warnedId = -1;
  let sec = 0;       // ile trwa ten nalot na dworze
  let wait = 0;
  let count = 0;
  let safe = 0;
  let isRunning = false;
  let isCrouched = false;
  let last = null;
  const pace = { x: 0, y: 0 };

  function reset() {
    strikes = [];
    sec = 0;
    wait = HAIL_STRIKE.graceSec;
    isRunning = false;
    isCrouched = false;
  }

  /** Kolejna bryła: w stronę, w którą rodzina biegnie, albo gdzieś obok. Trzy próby, żeby cienie się nie skleiły. */
  function aim(lead, fall, seed) {
    const roll = (i) => rand2D(seed, span.id, count, i + 1200);
    const isAimed = roll(0) < HAIL_STRIKE.aimed;
    for (let i = 0; i < 3; i++) {
      const angle = roll(3 + i) * Math.PI * 2;
      const away = isAimed && i === 0 ? roll(6) * 14 : mix(HAIL_STRIKE.reach, roll(7 + i));
      const ahead = isAimed && i === 0 ? fall * 0.9 : 0;
      const x = Math.round(lead.x + pace.x * ahead + Math.cos(angle) * away);
      const y = Math.round(lead.y + pace.y * ahead + Math.sin(angle) * away * HAIL_STRIKE.flat);
      const isApart = strikes.every((s) => Math.hypot(s.x - x, (s.y - y) / HAIL_STRIKE.flat) > HAIL_STRIKE.apart);
      if (isApart && isOpen(x, y)) return { x, y, r: HAIL_STRIKE.radius + Math.round(roll(11) * 4), sec: 0, fall, turn: roll(12) };
    }
    return null;
  }

  function land(strike, family, now) {
    const isSplash = isWater(strike.x, strike.y);
    shards.push({ x: strike.x, y: strike.y, sec: 0, isSplash, turn: strike.turn });
    if (!isSplash) {
      const { craters } = getState();
      craters.push({ x: strike.x, y: strike.y, at: now });
      if (craters.length > HAIL_STRIKE.craters) craters.shift();
    }
    return family.some((m, i) => inside(strike, m, i ? -5 : -2));
  }

  return {
    /**
     * Jedna klatka. Zwraca zdarzenia: `warn`, `start`, `impact`, `hit`, `end`.
     * @param {{ weather: object, family: {x:number,y:number}[], isOutside: boolean, isHeld: boolean, difficulty?: string, cover?: number, seed: number }} env
     *   `isHeld`: trwa scena, więc nowe cienie czekają; `cover` 0..1 to korony drzew, które część brył zatrzymują
     */
    advance(dt, { weather, family, isOutside, isHeld, difficulty, cover = 0, seed }) {
      const events = [];
      const now = weather.gameHours;
      const lead = family[0];
      shards = shards.filter((s) => (s.sec += dt) < SHARD_SEC);
      const isJump = last && Math.hypot(lead.x - last.x, lead.y - last.y) > 24;
      if (last && dt > 0 && !isJump) {
        const k = Math.min(1, dt * 8);
        pace.x += ((lead.x - last.x) / dt - pace.x) * k;
        pace.y += ((lead.y - last.y) / dt - pace.y) * k;
      }
      last = { x: lead.x, y: lead.y };
      if (isJump) Object.assign(pace, { x: 0, y: 0 });
      safe = Math.max(0, safe - dt);
      if (isCrouched && Math.hypot(pace.x, pace.y) > 3) isCrouched = false;

      const next = getHailWindow(weather);
      if (next && warnedId !== next.id && now >= next.from - HAIL_STRIKE.warnHours && now < next.to && !isHeld) {
        warnedId = next.id;
        if (now < next.from - 0.05) events.push({ type: 'warn' });
      }
      const isFalling = Boolean(next) && now >= next.from && now < next.to;
      if (!isFalling || !isOutside) {
        if (isRunning) events.push({ type: 'end', isInside: !isOutside, hits: getState().hits });
        span = null;
        reset();
        return events;
      }
      if (!isRunning || span?.id !== next.id) {
        reset();
        const state = getState();
        if (state.id !== next.id) Object.assign(state, { id: next.id, hits: 0, isSaved: false });
        isRunning = true;
        count = Math.floor((now - next.from) * 1000);
        events.push({ type: 'start' });
      }
      span = next;
      sec += dt;
      const level = BY_DIFFICULTY[difficulty] ?? { every: 1, fall: 1 };
      const dense = clamp01((sec - HAIL_STRIKE.graceSec) / HAIL_STRIKE.denseSec);
      wait -= isHeld ? 0 : dt;
      const fall = mix(HAIL_STRIKE.fallSec, dense) * level.fall;
      // Ostatnia bryła ląduje, zanim grad ustanie
      if (wait <= 0 && !isHeld && (next.to - now) * 60 > fall) {
        count++;
        wait = mix(HAIL_STRIKE.everySec, dense) * level.every * (1 + cover * 0.9) * (0.8 + rand2D(seed, span.id, count, 1220) * 0.4);
        const strike = aim(lead, fall, seed);
        if (strike) strikes.push(strike);
      }
      const landed = [];
      strikes = strikes.filter((s) => {
        s.sec += dt;
        if (s.sec < s.fall) return true;
        landed.push(s);
        return false;
      });
      for (const s of landed) {
        const isHit = land(s, family, now);
        events.push({ type: 'impact', x: s.x, y: s.y, near: Math.hypot(s.x - lead.x, s.y - lead.y) });
        if (isHit && safe <= 0 && !isHeld) {
          safe = HAIL_STRIKE.safeSec;
          events.push({ type: 'hit', isCrouched });
        }
      }
      return events;
    },
    isActive: () => isRunning,
    isCrouched: () => isCrouched,
    crouch() {
      isCrouched = isRunning;
    },
    getStrikes: () => strikes,
    forget() {
      span = null;
      warnedId = -1;
      last = null;
      shards = [];
      reset();
    },
    /** Cienie i bryły leżą nad nocą i ulewą, bo od nich zależy ucieczka. Rodzina stoi na cieniu, nie pod nim. */
    draw(c, drawFamily) {
      for (const s of strikes) drawShadow(c, s);
      if (strikes.length) drawFamily();
      for (const s of strikes) if (s.fall - s.sec < DROP_SEC) drawLump(c, s);
      for (const s of shards) drawShards(c, s);
    }
  };
}

function fillEllipse(c, cx, cy, rx, ry) {
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + ry))));
    c.fillRect(cx - half, cy + y, half * 2 + 1, 1);
  }
}

function drawShadow(c, s) {
  const t = clamp01(s.sec / s.fall);
  const ry = Math.round(s.r * HAIL_STRIKE.flat);
  const isClose = s.fall - s.sec < 0.55;
  const shown = clamp01(s.sec / 0.25);
  c.fillStyle = `rgba(14,12,14,${(0.2 * shown).toFixed(2)})`;
  fillEllipse(c, s.x, s.y, s.r, ry);
  const grow = 0.2 + 0.8 * t * t;
  c.fillStyle = `rgba(14,12,14,${(0.28 + 0.3 * t).toFixed(2)})`;
  fillEllipse(c, s.x, s.y, Math.round(s.r * grow), Math.round(ry * grow));
  // Brzeg z kości pokazuje od początku, skąd trzeba zejść
  const isLit = !isClose || Math.floor(s.sec * 12) % 2 === 0;
  c.fillStyle = `rgba(${isClose ? '226,150,104' : '216,199,163'},${((isLit ? 0.9 : 0.45) * shown).toFixed(2)})`;
  const dots = 48;
  for (let i = 0; i < dots; i++) {
    if (!isClose && i % 4 === 3) continue;
    const a = (i / dots) * Math.PI * 2;
    c.fillRect(Math.round(s.x + Math.cos(a) * s.r), Math.round(s.y + Math.sin(a) * ry), 2, 1);
  }
}

const LUMP = ['..xxx..', '.xwwxx.', 'xwwxxxs', 'xwxxxss', 'xxxxsss', '.xxsss.', '..sss..'];
const LUMP_COLORS = { x: '#c3d0d6', w: '#eef3f4', s: '#8798a3' };

function drawLump(c, s) {
  const left = (s.fall - s.sec) / DROP_SEC;
  const high = Math.round(DROP_HEIGHT * left);
  const x = s.x - 3 + Math.round(high * 0.16 * (s.turn - 0.5) * 2);
  const y = s.y - 5 - high;
  c.fillStyle = 'rgba(214,226,232,0.35)';
  c.fillRect(x + 2, y - 26, 2, 26);
  c.fillRect(x + 3, y - 40, 1, 14);
  LUMP.forEach((row, j) => [...row].forEach((ch, i) => {
    if (!LUMP_COLORS[ch]) return;
    c.fillStyle = LUMP_COLORS[ch];
    c.fillRect(x + i, y + j, 1, 1);
  }));
}

function drawShards(c, s) {
  const t = s.sec / SHARD_SEC;
  const fade = (1 - t).toFixed(2);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14 + s.turn) * Math.PI * 2;
    const far = (8 + ((i * 7) % 5) * 4) * Math.sqrt(t);
    const lift = (7 + ((i * 5) % 4) * 3) * 4 * t * (1 - t);
    c.fillStyle = s.isSplash ? `rgba(168,190,200,${fade})` : i % 3 ? `rgba(226,236,240,${fade})` : `rgba(92,80,64,${fade})`;
    const size = i % 4 === 0 && t < 0.6 ? 2 : 1;
    c.fillRect(Math.round(s.x + Math.cos(a) * far), Math.round(s.y + Math.sin(a) * far * HAIL_STRIKE.flat - lift), size, size);
  }
}

const DENT = ['...hhhhh...', '.hhddddddh.', 'hdddkkkdddl', 'hddkkkkkddl', '.lddddddll.', '...lllll...'];
const DENT_COLORS = { h: 'rgba(34,28,20,0.5)', d: 'rgba(30,25,20,0.42)', k: 'rgba(16,14,13,0.55)', l: 'rgba(206,190,152,0.34)' };

function drawDent(c, x, y, size) {
  const rows = size > 1 ? DENT : DENT.slice(1, 5).map((row) => row.slice(3, 8));
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (!DENT_COLORS[ch]) return;
    c.fillStyle = DENT_COLORS[ch];
    c.fillRect(x - (row.length >> 1) + i, y - 2 + j, 1, 1);
  }));
}

/** Zboże i trawa położone w jedną stronę, luźną kępą wokół wgniecenia. */
function drawBrokenGrass(c, x, y, roll) {
  const lean = roll(0) * Math.PI * 2;
  for (let i = 0; i < 20; i++) {
    const a = roll(i + 1) * Math.PI * 2;
    const far = 3 + roll(i + 30) * 10;
    const px = x + Math.cos(a) * far * 1.25;
    const py = y + Math.sin(a) * far * HAIL_STRIKE.flat;
    const turn = lean + (roll(i + 60) - 0.5) * 1.3;
    const long = 3 + Math.floor(roll(i + 90) * 4);
    for (let d = 0; d < long; d++) {
      c.fillStyle = i % 2 ? 'rgba(40,36,24,0.34)' : d > long - 2 ? 'rgba(190,174,122,0.42)' : 'rgba(140,126,84,0.4)';
      c.fillRect(Math.round(px + Math.cos(turn) * d), Math.round(py + Math.sin(turn) * d * HAIL_STRIKE.flat), 1, 1);
    }
  }
}

/**
 * Ślady po gradzie, które zostają na dwa dni: wgniecenia tam, gdzie spadły bryły przy rodzinie, i rzadsze w całej okolicy.
 * @param {{ isGrassAt: (x: number, y: number) => boolean, isOpen: (x: number, y: number) => boolean, isWater: (x: number, y: number) => boolean }} options
 */
export function createHailScars({ isGrassAt, isOpen, isWater }) {
  let sprites = new Map();
  let paintedFor = null;
  const SIZE = 44;

  function paint(x, y, size, isGrass, seed) {
    const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
    const c = canvas.getContext('2d');
    if (isGrass) drawBrokenGrass(c, SIZE / 2, SIZE / 2, (i) => rand2D(seed, x, y, i + 1300));
    drawDent(c, SIZE / 2, SIZE / 2, size);
    return canvas;
  }
  function getSprite(key, x, y, size, seed, isWanted) {
    if (!sprites.has(key)) sprites.set(key, isWanted() ? paint(x, y, size, isGrassAt(x, y), seed) : null);
    return sprites.get(key);
  }

  return {
    forget: () => sprites.clear(),
    draw(c, camX, camY, w, h, { state, now, seed, isSnowy }) {
      const age = now - state.scarAt;
      const isScarred = age >= 0 && age < HAIL_STRIKE.scarHours;
      if (paintedFor !== state.scarAt || sprites.size > 900) {
        sprites = new Map();
        paintedFor = state.scarAt;
      }
      if (isSnowy || (!isScarred && !state.craters.length)) return;
      const put = (sprite, x, y, old) => {
        c.globalAlpha = Math.min(1, (1 - old / HAIL_STRIKE.scarHours) * 1.6);
        c.drawImage(sprite, Math.round(x - SIZE / 2 - camX), Math.round(y - SIZE / 2 - camY));
      };
      c.save();
      if (isScarred) {
        for (let cy = Math.floor((camY - SIZE) / SCAR_CELL); cy * SCAR_CELL < camY + h + SIZE; cy++) {
          for (let cx = Math.floor((camX - SIZE) / SCAR_CELL); cx * SCAR_CELL < camX + w + SIZE; cx++) {
            if (rand2D(seed, cx, cy, 1250) > 0.5) continue;
            const x = Math.round((cx + rand2D(seed, cx, cy, 1251)) * SCAR_CELL);
            const y = Math.round((cy + rand2D(seed, cx, cy, 1252)) * SCAR_CELL);
            const sprite = getSprite(`${cx},${cy}`, x, y, rand2D(seed, cx, cy, 1253) < 0.3 ? 2 : 1, seed, () => isOpen(x, y) && !isWater(x, y));
            if (sprite) put(sprite, x, y, age);
          }
        }
      }
      for (const { x, y, at } of state.craters) {
        if (x < camX - SIZE || x > camX + w + SIZE || y < camY - SIZE || y > camY + h + SIZE) continue;
        put(getSprite(`c${x},${y}`, x, y, 2, seed, () => true), x, y, now - at);
      }
      c.restore();
    }
  };
}

/** Kwestie rodziny. `recentLines` w js/dialogue.js pomija zdanie powtórzone chwilę wcześniej. */
const LINES = {
  warn: [
    ['mother', 'Słyszycie? Coś stuka w oddali. To grad. Szukajmy dachu.'],
    ['father', 'Chmura jest zielona od spodu. Zaraz sypnie gradem, schowajmy się.'],
    ['child', 'Coś zimnego spadło mi na rękę. To lód!']
  ],
  start: [
    ['father', 'Grad! Pod dach, biegiem!'],
    ['mother', 'Biegiem, pod dach! Patrzcie na cienie!'],
    ['father', 'Wielki jak pięść! Biegniemy!']
  ],
  saved: [
    ['father', 'Poszło w plecak. Wstajemy, drugi raz się nie uda!'],
    ['mother', 'Plecak to przyjął. Biegniemy!']
  ],
  sore: {
    father: ['Mam cię, schowaj głowę! Mnie tylko obiło.', 'Dostałem w plecy. Nic, biegniemy!'],
    mother: ['Trzymam cię. Nie patrz w górę!', 'Dostałam w plecy. Nic, biegniemy!']
  },
  hurt: {
    father: ['Bark… Nie ruszę ręką. Pod dach, już!'],
    mother: ['Moje ramię… Nie zatrzymujcie się!']
  },
  again: { father: ['Znowu! Dalej, dalej!'], mother: ['Nie stójcie! Biegiem!'] },
  passed: [
    ['mother', 'Przeszło. Pokażcie się, wszyscy cali?'],
    ['father', 'Koniec. Popatrzcie, jak ziemia wygląda.']
  ],
  inside: [
    ['child', 'Ale wali w dach… Tu nas nie dosięgnie?'],
    ['mother', 'Zdążyliśmy. Siedzimy tu, aż przestanie.']
  ],
  caught: [
    ['mother', 'Grad złapał nas na postoju. Plecaki nad głowy i jakoś wytrwaliśmy.']
  ]
};

/** @returns {{ speakerRole: string, text: string }} */
export function getHailLine(kind, turn, role) {
  const list = role ? LINES[kind][role].map((text) => [role, text]) : LINES[kind];
  const [speakerRole, text] = list[Math.abs(turn) % list.length];
  return { speakerRole, text };
}
