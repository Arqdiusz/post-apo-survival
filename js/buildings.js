// buildings.js — modułowy system budynków Rancza w rzucie ~80° (dominująca połać dachu, wąski pas ściany 5 px),
// szczelne kolizje fundamentów oraz strefa wejścia (Trigger Zone) przed Domem Głównym.
// Separacja odpowiedzialności:
// - State/Data: createRanchBuildings()
// - Logic:      getBuildingColliders(), getActiveEntryTrigger(), getBuildingSortY(), isBuildingVisible()
// - View:       drawBuildingShadow(), drawBuilding(ctx, b, camX, camY) (wyłącznie odczyt danych)

import { drawShedRuin } from './shedRuin.js';

export const WALL_H_TOP_DOWN = 5;        // wysokość rzutu ściany południowej w perspektywie ~80° (px)
export const BUILDING_CULL_MARGIN = 48;  // zapas poza ekranem przy odrzucaniu budynków (px)
export const SOUTH_FOOT_BUFFER = 2;      // bufor stóp (px) przed południową ścianą budynków prostokątnych

const SHADOW_SOFT = 'rgba(0,0,0,0.28)';

const DOOR_FRAME = '#2e241c';
const DOOR_DARK = '#191512';
const DOOR_WOOD = '#4a3829';
const WINDOW_FRAME = '#2b2620';
const WINDOW_GLASS = '#22282b';
const WINDOW_PANE = '#4a5d5d';
const WINDOW_GLINT = '#7b918e';
const WINDOW_SILL = '#a39b80';
const PORCH_DECK = '#6e5842';
const PORCH_PLANK = '#544231';
const PORCH_POST = '#3d2f23';
const CELLAR_WOOD = '#574332';
const CELLAR_DARK = '#36291e';
const CELLAR_IRON = '#292624';
const RUST_COLOR = '#754632';
const HOLE_COLOR = '#1f1a16';
const HOLE_RAFTER = '#4f3c29';
const RUST_LIGHT = '#8a5a3e';
const CHIMNEY_BRICK = '#6b4236';
const CHIMNEY_TOP = '#8a5b49';
const CHIMNEY_FLUE = '#211b18';

/**
 * Losuje bryłę domu mieszkalnego (W2.4b): proporcje, dach, przybudówkę, ganek, okna i komin.
 * `roll(i)` zwraca deterministyczną liczbę 0..1. Z tych samych pól interiorPlan.js wylicza kształt wnętrza.
 */
export function createHouseShape(roll, annexSide = null) {
  const size = roll(0);
  // Chatka / zwykły dom / długi dom
  const [minW, spanW, minD, spanD] = size < 0.28 ? [36, 5, 22, 3] : size < 0.76 ? [46, 7, 24, 3] : [60, 4, 26, 3];
  const w = minW + Math.floor(roll(1) * spanW) * 2;
  const d = minD + Math.floor(roll(2) * spanD) * 2;
  const hw = w / 2;

  const formRoll = roll(3);
  const roofForm = formRoll < 0.42 ? 'gable' : formRoll < 0.68 ? 'hip' : formRoll < 0.86 && w >= 44 ? 'cross' : 'skillion';
  const annex = w <= 54 && roll(4) < 0.42
    ? { side: annexSide || (roll(5) < 0.5 ? 'left' : 'right'), w: 12, d: d - 6 }
    : null;

  const doorX = roll(6) < 0.35 ? 0 : Math.round((roll(7) - 0.5) * (w - 26));
  const porchRoll = roll(8);
  const porchW = porchRoll < 0.3 ? 0 : porchRoll < 0.75 ? 16 + Math.floor(roll(9) * 4) * 2 : w - 6;
  const porch = porchW
    ? { w: porchW, d: 6, offsetX: Math.round(Math.max(-hw + porchW / 2, Math.min(hw - porchW / 2, porchW > w - 10 ? 0 : doorX))), stepX: doorX }
    : null;

  const windows = [];
  const slots = w >= 58 ? 4 : w >= 44 ? 3 : 2;
  for (let i = 0; i < slots; i++) {
    const offsetX = Math.round(-hw + (w * (i + 0.5)) / slots);
    if (Math.abs(offsetX - doorX) >= 9 && roll(10 + i) < 0.85) windows.push({ offsetX, yOff: 1, w: 6, h: 3 });
  }

  // Komin, dziury i rdza nie mogą na siebie zachodzić
  const hasChimney = roll(14) < 0.75;
  const chimneyX = Math.round(-hw + 8 + roll(15) * (w - 22));
  const used = hasChimney ? [[chimneyX + hw - 2, 1, 10, 11]] : [];
  const patches = (list) => list.flatMap(([i, pw, ph]) => {
    const p = [4 + Math.floor(roll(i) * (w - pw - 8)), 3 + Math.floor(roll(i + 1) * (d - ph - 6)), pw, ph];
    if (used.some((u) => p[0] < u[0] + u[2] + 1 && p[0] + pw + 1 > u[0] && p[1] < u[1] + u[3] + 1 && p[1] + ph + 1 > u[1])) return [];
    used.push(p);
    return [p];
  });

  // Kondygnacje: 'open' = da się wejść, 'blocked' = widać je z zewnątrz, ale wejście jest zniszczone
  const access = (i, chance) => (roll(i) < chance ? 'blocked' : 'open');
  const upper = w >= 46 && (roofForm === 'gable' || roofForm === 'hip') && roll(24) < 0.4 ? access(27, 0.2) : null;
  const attic = !upper && (roofForm === 'cross' || (roofForm === 'gable' && roll(25) < 0.55)) ? access(28, 0.3) : null;
  const cellar = roll(26) < 0.4 ? access(29, 0.3) : null;
  const hatchSide = annexSide || (roll(5) < 0.5 ? 'left' : 'right');

  return {
    w,
    d,
    roofForm,
    annex,
    levels: { upper, attic, cellar },
    wallH: upper ? 10 : WALL_H_TOP_DOWN,
    dormerX: attic && roofForm === 'gable' ? Math.round((roll(30) - 0.5) * (w - 24)) : null,
    cellarHatch: cellar && !annex ? { side: hatchSide, offsetY: 2, w: 9, d: 10 } : null,
    door: { offsetX: doorX, w: 6, h: 4, style: 'house' },
    entryZone: { offsetX: doorX, w: 14, d: 8, label: '[E] Wejdź do domu' },
    porch,
    windows,
    hasChimney,
    chimneyX,
    holes: roll(21) < 0.7 ? patches([[22, 6, 4]]) : [],
    rust: patches(roll(16) < 0.8 ? [[17, 8, 4], [19, 9, 5]] : [[17, 5, 3]])
  };
}

/** Prostokąt przybudówki w lokalnym układzie budynku. */
function getAnnexRect(b) {
  const hw = Math.floor(b.w / 2);
  const hd = Math.floor(b.d / 2);
  return { x: b.annex.side === 'right' ? hw : -hw - b.annex.w, y: hd - 2 - b.annex.d, w: b.annex.w, h: b.annex.d };
}

/** Tworzy deterministyczny zestaw budynków Rancza dopasowany do osi dróg, rzutu ~80° i skali A1. */
export function createRanchBuildings(ox, oy, crossAngle) {
  return [
    {
      id: 'ranch_main_house',
      generatorId: 'gen_ranch_main_house',
      kind: 'rect',
      name: 'Dom Główny',
      x: ox + 324,
      y: oy + 106,
      w: 58,
      d: 28,
      angle: crossAngle,
      wallH: WALL_H_TOP_DOWN,
      wall: '#8f8b7d',
      wallShade: '#726e62',
      roofTop: '#5e6b73',
      roofBot: '#434d54',
      ridge: '#8c979e',
      roofStyle: 'gable',
      overhang: 2,
      hasChimney: true,
      porch: { w: 34, d: 6, offsetX: 0 },
      door: { offsetX: 0, w: 6, h: 4, style: 'house' },
      entryZone: { offsetX: 0, w: 14, d: 8, label: '[E] Wejdź do domu' },
      windows: [{ offsetX: -16, yOff: 1, w: 6, h: 3 }, { offsetX: 16, yOff: 1, w: 6, h: 3 }],
      cellarHatch: { side: 'right', offsetY: 2, w: 9, d: 10 },
      levels: { upper: null, attic: 'open', cellar: 'open' },
      dormerX: 0,
      holes: [[12, 6, 6, 4]]
    },
    {
      id: 'ranch_barn',
      kind: 'rect',
      name: 'Stodoła / Warsztat',
      x: ox + 378,
      y: oy + 58,
      w: 60,
      d: 28,
      angle: crossAngle,
      wallH: WALL_H_TOP_DOWN,
      wall: '#78685a',
      wallShade: '#5c4f44',
      roofTop: '#6e655a',
      roofBot: '#4f4840',
      ridge: '#8f8578',
      roofStyle: 'gable',
      overhang: 2,
      hasChimney: false,
      door: { offsetX: 0, w: 14, h: 5, style: 'barn' },
      shelterOnly: true,
      entryZone: { offsetX: 0, w: 14, d: 8, label: '[E] Schroń się w stodole' },
      windows: [
        { offsetX: -20, yOff: 1, w: 5, h: 3 },
        { offsetX: 20, yOff: 1, w: 5, h: 3 }
      ],
      holes: [[38, 15, 7, 5]]
    },
    {
      id: 'ranch_tool_shed',
      kind: 'rect',
      name: 'Szopa narzędziowa',
      x: ox + 422,
      y: oy + 132,
      w: 46,
      d: 22,
      angle: crossAngle,
      wallH: WALL_H_TOP_DOWN,
      wall: '#635347',
      wallShade: '#4a3d34',
      roofTop: '#704230',
      roofBot: '#522e20',
      ridge: '#915b45',
      roofStyle: 'corrugated',
      overhang: 1,
      hasChimney: false,
      door: { offsetX: -6, w: 8, h: 4, style: 'shed' },
      shelterOnly: true,
      entryZone: { offsetX: -6, w: 14, d: 8, label: '[E] Schroń się w szopie' },
      windows: [{ offsetX: 12, yOff: 1, w: 6, h: 3 }],
      holes: [[16, 4, 7, 3]]
    },
    {
      id: 'ranch_silo',
      kind: 'silo',
      name: 'Silos',
      x: ox + 434,
      y: oy + 80,
      r: 11,
      colliderR: 11,
      wallH: 8,
      wall: '#777c80',
      wallShade: '#575b5e',
      roofBase: '#626669',
      roofMid: '#8b9194',
      roofTop: '#b4b9bc'
    },
    {
      id: 'ranch_water_tower',
      kind: 'water_tower',
      name: 'Wieża ciśnień',
      x: ox + 362,
      y: oy + 150,
      r: 7,
      colliderR: 6,
      wallH: 9,
      legColor: '#4f3f30',
      tankBase: '#5e5042',
      tankMid: '#7d6b59',
      tankTop: '#9c8670'
    }
  ];
}

/** Zwraca współrzędną Y podstawy budynku używaną do Y-sortingu z postaciami i drzewami. */
export function getBuildingSortY(b) {
  if (b.kind === 'rect') {
    const hd = Math.floor(b.d / 2);
    return b.y + hd * Math.cos(b.angle) - 1;
  }
  return b.y + (b.colliderR || b.r) * 0.5;
}

/** Czy budynek jest potencjalnie widoczny w oknie kamery. */
export function isBuildingVisible(b, camX, camY, viewW, viewH) {
  const span = b.kind === 'rect' ? Math.max(b.w, b.d) + (b.annex ? b.annex.w : 0) : b.r * 2;
  const m = span + (b.wallH || WALL_H_TOP_DOWN) + BUILDING_CULL_MARGIN;
  return b.x > camX - m && b.x < camX + viewW + m && b.y > camY - m && b.y < camY + viewH + m;
}

/** Tworzy OBB w układzie świata z prostokąta w układzie lokalnym budynku. */
function makeObb(x, y, a, l0x, l0y, l1x, l1y) {
  const hw = (l1x - l0x) / 2;
  const hh = (l1y - l0y) / 2;
  const ox = (l0x + l1x) / 2;
  const oy = (l0y + l1y) / 2;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const cx = x + ox * ca - oy * sa;
  const cy = y + ox * sa + oy * ca;
  const ex = Math.abs(hw * ca) + Math.abs(hh * sa);
  const ey = Math.abs(hw * sa) + Math.abs(hh * ca);
  return { t: 'o', cx, cy, hw, hh, ca, sa, x0: cx - ex, y0: cy - ey, x1: cx + ex, y1: cy + ey };
}

/** Tworzy kolider kołowy w układzie świata. */
function makeCircle(x, y, r) {
  return { t: 'c', x, y, r, x0: x - r, y0: y - r, x1: x + r, y1: y + r };
}

/**
 * Zwraca szczelne kolidery fundamentów: jeden pełny prostokąt OBB na każdy budynek
 * w miejscu styku ścian z ziemią (bez wycięć na wnęki, bez okapu i bez cienia).
 */
export function getBuildingColliders(buildings) {
  const colliders = [];
  for (const b of buildings) {
    if (b.kind !== 'rect') {
      colliders.push(makeCircle(b.x, b.y, b.colliderR || b.r));
      continue;
    }
    const hw = Math.floor(b.w / 2);
    const hd = Math.floor(b.d / 2);
    colliders.push(makeObb(b.x, b.y, b.angle, -hw, -hd, hw, hd + SOUTH_FOOT_BUFFER));

    if (b.annex) {
      const a = getAnnexRect(b);
      colliders.push(makeObb(b.x, b.y, b.angle, a.x, a.y, a.x + a.w, a.y + a.h + SOUTH_FOOT_BUFFER));
    }

    if (b.cellarHatch) {
      const h = b.cellarHatch;
      const hx0 = h.side === 'right' ? hw : -hw - h.w;
      const hx1 = hx0 + h.w;
      const hy0 = h.offsetY - h.d / 2;
      const hy1 = h.offsetY + h.d / 2;
      colliders.push(makeObb(b.x, b.y, b.angle, hx0, hy0, hx1, hy1));
    }
  }
  return colliders;
}

/**
 * Sprawdza, czy punkt (px, py) znajduje się w strefie wejścia (entryZone) któregoś budynku.
 * Zwraca obiekt wyzwalacza { building, label } albo null.
 */
export function getActiveEntryTrigger(buildings, px, py) {
  for (const b of buildings) {
    if (b.kind !== 'rect' || !b.entryZone) continue;
    const hd = Math.floor(b.d / 2);
    const ez = b.entryZone;
    const dx = px - b.x;
    const dy = py - b.y;
    const ca = Math.cos(b.angle);
    const sa = Math.sin(b.angle);
    const lx = dx * ca + dy * sa;
    const ly = -dx * sa + dy * ca;
    const halfW = ez.w / 2;
    const minY = hd + SOUTH_FOOT_BUFFER - 1;
    const maxY = hd + SOUTH_FOOT_BUFFER + ez.d;
    if (lx >= ez.offsetX - halfW && lx <= ez.offsetX + halfW && ly >= minY && ly <= maxY) {
      return { building: b, label: ez.label };
    }
  }
  return null;
}

const ROOF_RISE = 1.5; // dach podnosi cień ponad same ściany

/** Cień budynku w kierunku słońca; `sweep` przesuwa obrys od podstawy po dach (js/sunShadow.js). */
export function drawBuildingShadow(ctx, b, sun, sweep) {
  sweep(ctx, sun, b.wallH * ROOF_RISE + 2, (c) => drawFootprint(c, b, 0));
}

/** Czy punkt leży na budynku, z zapasem `pad` px wokół ścian. */
export function isOverBuilding(b, px, py, pad = 0) {
  const dx = px - b.x;
  const dy = py - b.y;
  if (b.r) return Math.hypot(dx, dy) <= b.r + pad;
  const ca = Math.cos(b.angle);
  const sa = Math.sin(b.angle);
  return Math.abs(dx * ca + dy * sa) <= b.w / 2 + pad && Math.abs(dy * ca - dx * sa) <= b.d / 2 + pad;
}

/** Czy punkt leży w cieniu budynku albo tuż przy jego ścianie (`pad` px), licząc wzdłuż promienia słońca. */
export function isInBuildingShadow(b, px, py, sun, pad = 5) {
  const height = b.wallH * ROOF_RISE + 2;
  const steps = Math.max(1, Math.ceil(Math.hypot(sun.x, sun.y) * height / 4));
  for (let i = 0; i <= steps; i++) {
    if (isOverBuilding(b, px - sun.x * height * (i / steps), py - sun.y * height * (i / steps), pad)) return true;
  }
  return false;
}

/** Stały cień przy samych ścianach, niezależny od słońca. */
export function drawBuildingContact(ctx, b) {
  ctx.fillStyle = SHADOW_SOFT;
  drawFootprint(ctx, b, 2);
}

/** Obrys budynku na ziemi, z każdej strony szerszy o `pad`. */
function drawFootprint(ctx, b, pad) {
  if (b.r) {
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 1, b.r + pad / 2, b.r * (b.kind === 'silo' ? 0.85 : 0.7) + pad / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const hw = Math.floor(b.w / 2);
  const hd = Math.floor(b.d / 2);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.fillRect(-hw - pad / 2, -hd - pad / 2, b.w + pad, b.d + pad * 1.5);
  if (b.annex) {
    const a = getAnnexRect(b);
    ctx.fillRect(a.x - pad / 2, a.y, a.w + pad, a.h + pad);
  }
  if (b.porch) ctx.fillRect(b.porch.offsetX - Math.floor(b.porch.w / 2), hd + 1, b.porch.w, b.porch.d);
  ctx.restore();
}

/** Rysuje drewniany ganek przed południową ścianą domu (chodnik bez kolizji). */
function drawPorch(c, b, hd) {
  const p = b.porch;
  const px = p.offsetX - Math.floor(p.w / 2);
  c.fillStyle = PORCH_DECK;
  c.fillRect(px, hd, p.w, p.d);
  c.fillStyle = PORCH_PLANK;
  for (let py = hd + 1; py < hd + p.d; py += 2) c.fillRect(px, py, p.w, 1);
  // Stopień wejściowy przed drzwiami
  c.fillStyle = PORCH_POST;
  c.fillRect((p.stepX ?? p.offsetX) - 4, hd + p.d, 8, 2);
  // Słupki ganku
  c.fillRect(px + 1, hd + p.d - 2, 2, 2);
  c.fillRect(px + p.w - 3, hd + p.d - 2, 2, 2);
}

/** Rysuje zewnętrzny skośny właz do piwnicy przy ścianie szczytowej. */
function drawCellarHatch(c, b, hw) {
  const h = b.cellarHatch;
  const hx = h.side === 'right' ? hw : -hw - h.w;
  const hy = h.offsetY - Math.floor(h.d / 2);
  c.fillStyle = SHADOW_SOFT;
  c.fillRect(hx - 1, hy + 2, h.w + 2, h.d);
  c.fillStyle = CELLAR_DARK;
  c.fillRect(hx, hy, h.w, h.d);
  c.fillStyle = CELLAR_WOOD;
  c.fillRect(hx + 1, hy + 1, h.w - 2, h.d - 2);
  c.fillStyle = CELLAR_DARK;
  c.fillRect(hx + 1, hy + Math.floor(h.d / 2), h.w - 2, 1);
  c.fillStyle = CELLAR_IRON;
  c.fillRect(hx + 1, hy + 2, 2, 1);
  c.fillRect(hx + 1, hy + h.d - 3, 2, 1);
  c.fillRect(hx + h.w - 3, hy + Math.floor(h.d / 2) - 1, 1, 3);
}

function drawWindow(c, wx, wy, win) {
  c.fillStyle = WINDOW_FRAME;
  c.fillRect(wx, wy, win.w, win.h);
  c.fillStyle = WINDOW_GLASS;
  c.fillRect(wx + 1, wy + 1, Math.max(1, win.w - 2), Math.max(1, win.h - 2));
  c.fillStyle = WINDOW_PANE;
  c.fillRect(wx + 1, wy + 1, Math.max(1, win.w - 2), 1);
  c.fillStyle = WINDOW_GLINT;
  c.fillRect(wx + 1, wy + 1, 1, 1);
  c.fillStyle = WINDOW_FRAME;
  if (win.w >= 7) c.fillRect(wx + (win.w >> 1), wy, 1, win.h);
  c.fillStyle = WINDOW_SILL;
  c.fillRect(wx, wy + win.h - 1, win.w, 1);
}

/** Rysuje lukarnę: znak, że dom ma poddasze. */
function drawDormer(c, b, x, hd, wallH) {
  const top = -wallH + Math.floor(hd * 0.25);
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.fillRect(x - 5, top + 1, 11, 8);
  c.fillStyle = b.roofTop;
  c.fillRect(x - 5, top, 10, 5);
  c.fillStyle = b.ridge;
  c.fillRect(x - 1, top, 2, 5);
  c.fillStyle = b.wall;
  c.fillRect(x - 4, top + 5, 8, 3);
  c.fillStyle = WINDOW_FRAME;
  c.fillRect(x - 3, top + 5, 6, 3);
  c.fillStyle = WINDOW_GLASS;
  c.fillRect(x - 2, top + 6, 4, 1);
}

/** Rysuje niską przybudówkę z dachem jednospadowym przy ścianie szczytowej. */
function drawAnnex(c, b) {
  const a = getAnnexRect(b);
  const top = a.y - 4;
  c.fillStyle = b.wall;
  c.fillRect(a.x, a.y + a.h - 4, a.w, 4);
  c.fillStyle = b.wallShade;
  c.fillRect(a.x, a.y + a.h - 1, a.w, 1);
  c.fillStyle = WINDOW_FRAME;
  c.fillRect(a.x + 4, a.y + a.h - 4, 4, 3);
  c.fillStyle = b.roofBot;
  c.fillRect(a.x - 1, top, a.w + 2, a.h);
  c.fillStyle = 'rgba(0,0,0,0.18)';
  for (let ry = top + 3; ry < top + a.h; ry += 4) c.fillRect(a.x - 1, ry, a.w + 2, 1);
  // Jaśniejszy brzeg okapu i cień przy wyższej ścianie domu
  c.fillStyle = b.ridge;
  c.fillRect(a.x - 1, top, a.w + 2, 1);
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.fillRect(b.annex.side === 'right' ? a.x : a.x + a.w - 3, top + 1, 3, a.h - 1);
}

/** Rysuje dach: dwuspadowy (domyślny), czterospadowy, jednospadowy albo z poprzecznym szczytem nad wejściem. */
function drawRoof(c, b, hw, hd, wallH, ov) {
  const top = -hd - wallH;
  const mid = -wallH;
  const left = -hw - ov;
  const roofW = b.w + ov * 2;
  const form = b.roofForm || 'gable';
  const ribStep = b.roofStyle === 'corrugated' ? 3 : 6;
  const ribs = () => {
    c.fillStyle = 'rgba(0,0,0,0.18)';
    for (let rx = -hw + 2; rx < hw; rx += ribStep) c.fillRect(rx, top, 1, b.d);
    // Jasny grzbiet fali obok rowka i poprzeczny zakład arkuszy na obu połaciach
    c.fillStyle = 'rgba(255,240,205,0.10)';
    for (let rx = -hw + 3; rx < hw; rx += ribStep) c.fillRect(rx, top, 1, b.d);
    for (const [ry, from] of [[top + Math.round(hd * 0.55), 0], [mid + Math.round(hd * 0.55), ribStep]]) {
      c.fillStyle = 'rgba(0,0,0,0.16)';
      for (let rx = -hw + 2 + from; rx < hw - ribStep; rx += ribStep * 3) c.fillRect(rx, ry, ribStep * 2, 1);
    }
  };
  /** Światło na górnej krawędzi i cień pod kalenicą oraz okapem, żeby połacie miały różną wysokość. */
  const edges = () => {
    c.fillStyle = 'rgba(255,240,205,0.28)';
    c.fillRect(left, top, roofW, 1);
    c.fillStyle = 'rgba(0,0,0,0.30)';
    c.fillRect(left, mid + 1, roofW, 1);
    c.fillRect(left, top + hd * 2 - 1, roofW, 1);
  };

  if (form === 'skillion') {
    c.fillStyle = b.roofTop;
    c.fillRect(left, top, roofW, hd * 2);
    c.fillStyle = 'rgba(0,0,0,0.12)';
    c.fillRect(left, mid + Math.floor(hd * 0.3), roofW, hd * 2 - hd - Math.floor(hd * 0.3));
    ribs();
    c.fillStyle = b.ridge;
    c.fillRect(left, top, roofW, 2);
    c.fillStyle = 'rgba(0,0,0,0.30)';
    c.fillRect(left, top + hd * 2 - 1, roofW, 1);
    return;
  }

  c.fillStyle = b.roofTop;
  c.fillRect(left, top, roofW, hd);
  c.fillStyle = b.roofBot;
  c.fillRect(left, mid, roofW, hd);
  ribs();

  if (form === 'hip') {
    // Skośne połacie boczne schodkowane co 1 px, kalenica krótsza od dachu
    const run = Math.min(hd, Math.floor(b.w / 3));
    for (let i = 0; i < hd * 2; i++) {
      const reach = Math.round((1 - Math.abs(i - hd) / hd) * run);
      if (reach <= 0) continue;
      c.fillStyle = b.roofTop;
      c.fillRect(left, top + i, reach, 1);
      c.fillStyle = 'rgba(0,0,0,0.10)';
      c.fillRect(left, top + i, reach, 1);
      c.fillStyle = b.roofBot;
      c.fillRect(left + roofW - reach, top + i, reach, 1);
      c.fillStyle = 'rgba(0,0,0,0.16)';
      c.fillRect(left + roofW - reach, top + i, reach, 1);
      c.fillStyle = b.ridge;
      c.fillRect(left + reach, top + i, 1, 1);
      c.fillRect(left + roofW - reach - 1, top + i, 1, 1);
    }
    c.fillStyle = b.ridge;
    c.fillRect(left + run, mid - 1, roofW - run * 2, 2);
    return;
  }

  edges();
  c.fillStyle = b.ridge;
  c.fillRect(left, mid - 1, roofW, 2);

  if (form === 'cross') {
    // Poprzeczny szczyt nad wejściem: dwie wąskie połacie z kalenicą biegnącą na południe
    const half = 9;
    const cx = Math.max(-hw + half, Math.min(hw - half, b.door ? b.door.offsetX : 0));
    for (let i = 0; i < hd; i++) {
      const reach = Math.min(half, i + 1);
      c.fillStyle = b.roofTop;
      c.fillRect(cx - reach, mid + i, reach, 1);
      c.fillStyle = b.roofBot;
      c.fillRect(cx, mid + i, reach, 1);
      c.fillStyle = 'rgba(0,0,0,0.28)';
      c.fillRect(cx + reach, mid + i, 1, 1);
      c.fillRect(cx - reach - 1, mid + i, 1, 1);
    }
    c.fillStyle = b.ridge;
    c.fillRect(cx - 1, mid, 2, hd);
  }
}

/** Rysuje prostokątny budynek w rzucie ~80° (wąska ściana południowa 5 px + dominująca połać dachu). */
function drawRectBuilding(c, b) {
  const hw = Math.floor(b.w / 2);
  const hd = Math.floor(b.d / 2);
  const wallH = b.wallH || WALL_H_TOP_DOWN;
  const ov = b.overhang || 1;

  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.angle);

  if (b.porch) drawPorch(c, b, hd);
  if (b.cellarHatch) drawCellarHatch(c, b, hw);
  if (b.annex) drawAnnex(c, b);

  // Wąski pas ściany południowej (5 px) tuż pod okapem dachu
  const wallTop = hd - wallH;
  c.fillStyle = b.wall;
  c.fillRect(-hw, wallTop, b.w, wallH);
  c.fillStyle = b.wallShade;
  c.fillRect(-hw, wallTop, b.w, 1);
  c.fillRect(-hw, hd - 1, b.w, 1);
  if (b.roofStyle === 'corrugated') {
    c.fillStyle = 'rgba(0,0,0,0.18)';
    for (let rx = -hw + 2; rx < hw; rx += 3) c.fillRect(rx, wallTop + 1, 1, wallH - 1);
  }

  // Okna w pasie ściany
  if (b.windows) {
    for (const win of b.windows) {
      const wx = Math.round(win.offsetX - win.w / 2);
      const wy = hd - win.yOff - win.h;
      drawWindow(c, wx, wy, win);
      if (b.levels && b.levels.upper) drawWindow(c, wx, wy - 5, win);
    }
  }

  // Drzwi wejściowe / wrota na linii fundamentu
  if (b.door) {
    const dx = Math.round(b.door.offsetX - b.door.w / 2);
    const dy = hd - b.door.h;
    c.fillStyle = DOOR_FRAME;
    c.fillRect(dx - 1, dy - 1, b.door.w + 2, b.door.h + 1);
    if (b.door.style === 'barn') {
      c.fillStyle = DOOR_WOOD;
      c.fillRect(dx, dy, b.door.w, b.door.h);
      c.fillStyle = DOOR_DARK;
      c.fillRect(dx + Math.floor(b.door.w / 2), dy, 1, b.door.h);
    } else {
      c.fillStyle = DOOR_DARK;
      c.fillRect(dx, dy, b.door.w, b.door.h);
      c.fillStyle = DOOR_WOOD;
      c.fillRect(dx + 1, dy + 1, Math.max(2, b.door.w - 2), Math.max(1, b.door.h - 2));
    }
  }

  const roofTopY = -hd - wallH;
  drawRoof(c, b, hw, hd, wallH, ov);

  // Łaty rdzy
  for (const [rx, ry, rw, rh] of b.rust || [[5, 3, 8, 4], [2 * hw - 15, 2 * hd - 8, 9, 5]]) {
    // Rdza schodzi zaciekami po fali blachy, każdy innej długości
    for (let i = 0; i < rw; i++) {
      const drop = Math.min(rh + ((rx * 5 + i * 7) % 4) - 1, 2 * hd - ry - 1);
      c.fillStyle = i % 3 ? RUST_COLOR : RUST_LIGHT;
      c.fillRect(-hw + rx + i, roofTopY + ry + (i % 4 === 1 ? 1 : 0), 1, Math.max(1, drop));
    }
  }

  // Ubytki w poszyciu
  if (b.holes) {
    for (const [hx, hy, hwH, hhH] of b.holes) {
      c.fillStyle = HOLE_COLOR;
      c.fillRect(-hw + hx, roofTopY + hy, hwH, hhH);
      // W środku widać krokwie, a nad dziurą odgięty brzeg blachy
      c.fillStyle = HOLE_RAFTER;
      for (let i = 1; i < hwH; i += 3) c.fillRect(-hw + hx + i, roofTopY + hy, 1, hhH);
      c.fillStyle = b.ridge;
      c.fillRect(-hw + hx - 1, roofTopY + hy - 1, hwH + 2, 1);
    }
  }

  if (Number.isFinite(b.dormerX)) drawDormer(c, b, b.dormerX, hd, wallH);

  // Komin ceglany
  if (b.hasChimney) {
    c.fillStyle = CHIMNEY_BRICK;
    const chimneyX = b.chimneyX ?? hw - 14;
    c.fillRect(chimneyX, roofTopY + 1, 6, 9);
    c.fillStyle = CHIMNEY_TOP;
    c.fillRect(chimneyX, roofTopY + 1, 6, 3);
    c.fillStyle = CHIMNEY_FLUE;
    c.fillRect(chimneyX + 1, roofTopY + 2, 4, 1);
    c.fillStyle = 'rgba(0,0,0,0.30)';
    c.fillRect(chimneyX, roofTopY + 7, 6, 1);
    c.fillRect(chimneyX - 2, roofTopY + 5, 2, 6);
  }

  c.restore();
}

/** Rysuje silos w rzucie ~80° (dominująca okrągła kopuła + krótki walec 8 px). */
function drawSilo(c, b) {
  const { x, y, r, wallH } = b;
  const topY = y - wallH;

  c.fillStyle = b.wallShade;
  c.fillRect(x - r, topY, r * 2, wallH);
  c.fillStyle = b.wall;
  c.fillRect(x - r + 3, topY, Math.floor(r * 1.4), wallH);

  c.fillStyle = b.wallShade;
  c.beginPath();
  c.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI);
  c.fill();

  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.fillRect(x - r, topY + Math.floor(wallH / 2), r * 2, 1);

  // Kopuła dachu silosu (widziana z góry ~80°)
  c.fillStyle = b.roofBase;
  c.beginPath();
  c.ellipse(x, topY, r, r * 0.85, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = b.roofMid;
  c.beginPath();
  c.ellipse(x + 1, topY - 1, r * 0.74, r * 0.64, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = b.roofTop;
  c.fillRect(x, topY - 3, 3, 2);
}

/** Rysuje wieżę ciśnień / pompę wody w rzucie ~80°. */
function drawWaterTower(c, b) {
  const { x, y, r, wallH } = b;
  const tankY = y - wallH;

  c.fillStyle = '#3b3732';
  c.fillRect(x - 2, y - 2, 4, 3);

  c.strokeStyle = b.legColor;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(x - 4, y + 1); c.lineTo(x - 3, tankY + 2);
  c.moveTo(x + 4, y + 1); c.lineTo(x + 3, tankY + 2);
  c.moveTo(x - 3, y - 2); c.lineTo(x + 3, tankY + 3);
  c.moveTo(x + 3, y - 2); c.lineTo(x - 3, tankY + 3);
  c.stroke();
  c.lineWidth = 1;

  c.fillStyle = b.tankBase;
  c.fillRect(x - r, tankY - 2, r * 2, 4);
  c.fillStyle = b.tankMid;
  c.fillRect(x - r + 2, tankY - 2, Math.floor(r * 1.4), 4);
  c.fillStyle = b.tankBase;
  c.beginPath();
  c.ellipse(x, tankY - 2, r, r * 0.78, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = b.tankMid;
  c.beginPath();
  c.ellipse(x + 1, tankY - 3, r * 0.74, r * 0.58, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = b.tankTop;
  c.fillRect(x, tankY - 4, 3, 2);
}

const SNOWY_ROOF = Object.freeze({
  roofTop: '#ccd2d3', roofBot: '#adb7bb', ridge: '#e2e6e5',
  roofBase: '#adb7bb', roofMid: '#ccd2d3', tankTop: '#e2e6e5'
});
const snowyRoofs = new WeakMap();
let isSnowOnRoofs = false;
/** @type {(b: object) => import('./shedRuin.js').ShedRuin | null} */
let getRuin = () => null;

/** Gra podaje, które szopy są zrujnowane (js/childCrawl.js, js/verticalAccess.js). */
export function setShedRuins(lookup) {
  getRuin = lookup;
}

export function setSnowOnRoofs(isOn) {
  isSnowOnRoofs = isOn;
}

/** Ten sam budynek z ośnieżonym dachem; kopia powstaje raz. */
function withSnowyRoof(b) {
  if (!snowyRoofs.has(b)) snowyRoofs.set(b, { ...b, ...SNOWY_ROOF });
  return snowyRoofs.get(b);
}

/**
 * Rysuje budynek na kontekście `ctx` w układzie kamery `(camX, camY)`.
 * Dla kontekstu już przesuniętego o `(-camX, -camY)` przekaż `0, 0`.
 */
export function drawBuilding(ctx, building, camX = 0, camY = 0) {
  const b = isSnowOnRoofs ? withSnowyRoof(building) : building;
  ctx.save();
  if (camX !== 0 || camY !== 0) ctx.translate(-camX, -camY);
  if (b.kind === 'silo') drawSilo(ctx, b);
  else if (b.kind === 'water_tower') drawWaterTower(ctx, b);
  else {
    const ruin = b.shelterOnly ? getRuin(b) : null;
    if (ruin) drawShedRuin(ctx, b, ruin);
    else drawRectBuilding(ctx, b);
  }
  ctx.restore();
}
