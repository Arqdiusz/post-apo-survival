// natureSigns.js — drobne znaki, że czas płynie: rosa i opar o świcie, świetliki po zmierzchu.
// Wszystko wynika z miejsca i czasu, bez stanu i losowania, więc przy chodzeniu zostaje tam, gdzie było.

const DEW_CELL = 26;
const FIREFLY_CELL = 74;
const MIST_CELL_W = 210;
const MIST_CELL_H = 96;
const MIST_ROWS = 13;
const MIST_COLOR = '205,214,212';

/** Trapez: 0 przed `from`, 1 w środku, 0 po `to`; brzegi trwają `edge` godzin. */
function getWindow(gameHours, from, to, edge) {
  const hour = ((gameHours % 24) + 24) % 24;
  return Math.max(0, Math.min(1, (hour - from) / edge, (to - hour) / edge));
}

/** Siła znaków (0..1) o danej godzinie i pogodzie. */
export function getNatureSigns({ gameHours, clarity, rain = 0, snow = 0, windSpeed = 0, isSnowy = false }) {
  const isDry = rain < 0.05 && snow < 0.05 && !isSnowy;
  return {
    dew: isDry ? getWindow(gameHours, 5.2, 8.5, 0.8) * clarity : 0,
    mist: isDry ? getWindow(gameHours, 4.6, 7.6, 1) * Math.max(0, 1 - windSpeed / 60) : 0,
    fireflies: isDry && clarity > 0.5 ? getWindow(gameHours, 20.4, 23.6, 0.5) * Math.max(0, 1 - windSpeed / 45) : 0
  };
}

function hash(x, y, salt) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(salt, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return ((Math.imul(h, 0xc2b2ae35) ^ (h >>> 16)) >>> 0) / 4294967296;
}

function eachCell({ x, y, w, h }, cellW, cellH, visit) {
  for (let cy = Math.floor(y / cellH) - 1; cy <= Math.floor((y + h) / cellH); cy++) {
    for (let cx = Math.floor(x / cellW) - 1; cx <= Math.floor((x + w) / cellW); cx++) visit(cx, cy);
  }
}

/**
 * Rosa na trawie, pod postaciami. Kontekst we współrzędnych świata.
 * @param {{ x: number, y: number, w: number, h: number }} view widoczny kawałek świata
 * @param {(x: number, y: number) => boolean} isGrass czy w tym miejscu rośnie trawa (nie droga i nie woda)
 */
export function renderDew(c, signs, view, seconds, isGrass) {
  if (signs.dew <= 0.02) return;
  c.fillStyle = `rgba(226,236,226,${(0.75 * signs.dew).toFixed(3)})`;
  eachCell(view, DEW_CELL, DEW_CELL, (cx, cy) => {
    const glint = Math.sin(seconds * (0.7 + hash(cx, cy, 1)) + hash(cx, cy, 2) * 6.28);
    if (glint < 0.72) return;
    const x = Math.floor((cx + hash(cx, cy, 3)) * DEW_CELL);
    const y = Math.floor((cy + hash(cx, cy, 4)) * DEW_CELL);
    if (isGrass(x, y)) c.fillRect(x, y, glint > 0.96 ? 2 : 1, 1);
  });
}

/** Niskie pasma oparu nad polami o świcie, nad postaciami. Kontekst we współrzędnych świata. */
export function renderGroundMist(c, signs, view, seconds) {
  if (signs.mist <= 0.02) return;
  eachCell({ ...view, x: view.x - MIST_CELL_W, w: view.w + MIST_CELL_W }, MIST_CELL_W, MIST_CELL_H, (cx, cy) => {
    if (hash(cx, cy, 11) > 0.55) return;
    const length = 90 + hash(cx, cy, 12) * 130;
    const x = (cx + hash(cx, cy, 13)) * MIST_CELL_W + Math.sin(seconds * 0.05 + cx) * 14;
    const y = (cy + hash(cx, cy, 14)) * MIST_CELL_H;
    const middle = (MIST_ROWS - 1) / 2;
    for (let i = 0; i < MIST_ROWS; i++) {
      const off = Math.abs(i - middle) / middle;
      const inset = off * (26 + hash(cx, i, cy) * 22);
      c.fillStyle = `rgba(${MIST_COLOR},${(0.06 * signs.mist * (1.1 - off)).toFixed(3)})`;
      // Dwa nałożone pasy: środek gęstszy niż końce
      for (const end of [inset, inset + 18]) c.fillRect(Math.round(x + end), Math.round(y + i * 2), Math.max(0, Math.round(length - 2 * end)), 2);
    }
  });
}

/** Świetliki: rysowane nad ciemnością, bo świecą same. Kontekst we współrzędnych świata. */
export function renderFireflies(c, signs, view, seconds, isGrass) {
  if (signs.fireflies <= 0.02) return;
  eachCell(view, FIREFLY_CELL, FIREFLY_CELL, (cx, cy) => {
    if (hash(cx, cy, 21) > 0.55) return;
    const pulse = Math.sin(seconds * (0.9 + hash(cx, cy, 22) * 0.8) + hash(cx, cy, 23) * 6.28);
    if (pulse < 0.35) return;
    const x = (cx + hash(cx, cy, 24)) * FIREFLY_CELL;
    const y = (cy + hash(cx, cy, 25)) * FIREFLY_CELL;
    if (!isGrass(x, y)) return;
    const px = Math.round(x + Math.sin(seconds * 0.31 + cx) * 7);
    const py = Math.round(y + Math.sin(seconds * 0.43 + cy) * 5);
    const alpha = signs.fireflies * ((pulse - 0.35) / 0.65);
    c.fillStyle = `rgba(150,170,80,${(0.2 * alpha).toFixed(3)})`;
    c.fillRect(px - 1, py - 1, 3, 3);
    c.fillStyle = `rgba(196,206,116,${(0.85 * alpha).toFixed(3)})`;
    c.fillRect(px, py, 1, 1);
  });
}
