// interiors.js — stan lokacji (exterior ↔ interior), deterministyczny seed domu
// oraz bazowe wnętrze domu w skali 960×540 (~80°, pixel art 1:1).
// Separacja odpowiedzialności:
// - State/Data: createLocationState(), hashLocationSeed(), mulberry32()
// - Logic:      enterInterior(), exitInterior(), getInteriorExitTrigger()
// - Renderer:   renderInterior() (wyłącznie odczyt stanu)

import { makeObb } from './engine.js';

export const INTERIOR_VIEW_W = 960;
export const INTERIOR_VIEW_H = 540;
export const INTERIOR_W = 432;
export const INTERIOR_H = 256;
export const INTERIOR_X = (INTERIOR_VIEW_W - INTERIOR_W) / 2; // 264
export const INTERIOR_Y = (INTERIOR_VIEW_H - INTERIOR_H) / 2; // 142

export const WALL_THICKNESS = 8;
export const SOUTH_WALL_FACE_H = 5;
export const ENTRY_DOOR_W = 24;
export const ENTRY_DOOR_SHADOW_H = 4;
export const INTERIOR_VARIANT_COUNT = 6;

const EXTERIOR_DEFAULT_ID = 'exterior:0,0';
const EXIT_TRIGGER_DEPTH = 14;
const EXIT_TRIGGER_PAD_X = 2;
const EXIT_TRIGGER_LABEL = '[E] Wyjdź na zewnątrz';
const SPAWN_OFFSET_FROM_SOUTH_WALL = 12;
const PLANK_HEIGHT = 8;

// Paleta wnętrz z lat 90. zgodna z INTERIORS_SPEC.md i STYLE_GUIDE.md
const COLOR_BG_OUTSIDE = '#0b0b09';
const COLOR_OUTSIDE_SHADOW = 'rgba(0,0,0,0.45)';
const COLOR_FLOOR_BASE = '#6B5A43';
const COLOR_FLOOR_ALT = '#63533E';
const COLOR_FLOOR_SEAM = '#5A4938';
const COLOR_FLOOR_INNER_SHADE = 'rgba(0,0,0,0.22)';
const COLOR_WALL_OUTLINE = '#2E2821';
const COLOR_WALL_TOP = '#8A806C';
const COLOR_WALL_HIGHLIGHT = '#9B917C';
const COLOR_WALL_INNER_EDGE = '#6D6453';
const COLOR_WALL_SOUTH_FACE = '#726958';
const COLOR_WALL_SOUTH_BASE = '#4A4338';
const COLOR_DOOR_FRAME = '#382C22';
const COLOR_DOOR_THRESHOLD = '#4A3B2E';
const COLOR_DOOR_THRESHOLD_HI = '#5E4B3B';
const COLOR_DOOR_SHADOW = 'rgba(0,0,0,0.38)';
const COLOR_LABEL_BG = 'rgba(18,16,13,0.78)';
const COLOR_LABEL_BORDER = 'rgba(196,178,132,0.35)';
const COLOR_LABEL_TEXT = '#C9BFA4';

/** Deterministyczny generator PRNG (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Wyznacza deterministyczny 32-bitowy seed lokacji na podstawie locationId i worldSeed. */
export function hashLocationSeed(locationId, worldSeed) {
  const str = `${worldSeed}:${locationId}`;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Tworzy początkowy stan lokacji dla sesji gry. */
export function createLocationState(worldSeed) {
  return {
    mode: 'exterior',
    locationId: EXTERIOR_DEFAULT_ID,
    worldSeed,
    activeInterior: null,
    returnPos: null,
    visited: {}
  };
}

/** Tworzy osiowy kolider OBB w układzie ekranu wnętrza z wykorzystaniem helpera z engine.js. */
function makeWallCollider(x0, y0, x1, y1) {
  return makeObb(0, 0, 0, x0, y0, x1, y1);
}

/** Generuje deterministyczne łączenia desek podłogi raz przy wejściu do wnętrza. */
function buildFloorJoints(innerX, innerY, innerW, innerH, seed) {
  const rnd = mulberry32(seed ^ 0x517CC1B7);
  const joints = [];
  for (let py = innerY; py < innerY + innerH; py += PLANK_HEIGHT) {
    let px = innerX + 16 + Math.floor(rnd() * 36);
    while (px < innerX + innerW - 12) {
      joints.push({ x: px, y: py });
      px += 32 + Math.floor(rnd() * 44);
    }
  }
  return joints;
}

/** Buduje obiekt aktywnego wnętrza (geometria, kolizje ścian, spawn, strefa wyjścia). */
function buildActiveInterior(record, buildingId) {
  const x = INTERIOR_X;
  const y = INTERIOR_Y;
  const w = INTERIOR_W;
  const h = INTERIOR_H;
  const t = WALL_THICKNESS;

  const innerX = x + t;
  const innerY = y + t;
  const innerW = w - t * 2;
  const innerH = h - t * 2;

  const doorX = Math.floor(x + (w - ENTRY_DOOR_W) / 2);
  const doorY = y + h - t;
  const doorCenterX = doorX + ENTRY_DOOR_W / 2;

  // Szczelne kolizje ścian zewnętrznych (z zewnętrznym zapasem, by zawsze wypychać do środka)
  const guard = 12;
  const colliders = [
    makeWallCollider(x - guard, y - guard, x + w + guard, innerY),            // ściana północna
    makeWallCollider(x - guard, y - guard, innerX, y + h + guard),            // ściana zachodnia
    makeWallCollider(x + w - t, y - guard, x + w + guard, y + h + guard),     // ściana wschodnia
    makeWallCollider(x - guard, doorY, doorX, y + h + guard),                 // ściana południowa (lewa)
    makeWallCollider(doorX + ENTRY_DOOR_W, doorY, x + w + guard, y + h + guard), // ściana południowa (prawa)
    makeWallCollider(doorX, y + h - 2, doorX + ENTRY_DOOR_W, y + h + guard)   // próg drzwi wejściowych
  ];

  const spawn = {
    x: doorCenterX,
    y: doorY - SPAWN_OFFSET_FROM_SOUTH_WALL
  };

  const exitZone = {
    x: doorX - EXIT_TRIGGER_PAD_X,
    y: doorY - EXIT_TRIGGER_DEPTH,
    w: ENTRY_DOOR_W + EXIT_TRIGGER_PAD_X * 2,
    h: EXIT_TRIGGER_DEPTH + t
  };

  const floorJoints = buildFloorJoints(innerX, innerY, innerW, innerH, record.seed);

  return {
    buildingId,
    locationId: record.locationId,
    seed: record.seed,
    variantId: record.variantId,
    label: 'DOM GŁÓWNY',
    x,
    y,
    w,
    h,
    wallThickness: t,
    southWallFaceH: SOUTH_WALL_FACE_H,
    innerX,
    innerY,
    innerW,
    innerH,
    door: {
      x: doorX,
      y: doorY,
      w: ENTRY_DOOR_W,
      h: t,
      shadowH: ENTRY_DOOR_SHADOW_H
    },
    spawn,
    exitZone,
    colliders,
    floorJoints
  };
}

/**
 * Przełącza stan lokacji w tryb `interior`, zapamiętuje pozycję powrotu oraz
 * utrwala wpis o odwiedzonym budynku w pamięci sesji (`visited`).
 */
export function enterInterior(locationState, buildingId, returnX, returnY) {
  const locationId = `interior:${buildingId}`;
  if (!locationState.visited[locationId]) {
    const seed = hashLocationSeed(locationId, locationState.worldSeed);
    locationState.visited[locationId] = {
      locationId,
      seed,
      variantId: seed % INTERIOR_VARIANT_COUNT,
      searched: []
    };
  }

  const record = locationState.visited[locationId];
  locationState.returnPos = { x: returnX, y: returnY };
  locationState.locationId = locationId;
  locationState.activeInterior = buildActiveInterior(record, buildingId);
  locationState.mode = 'interior';

  return locationState.activeInterior;
}

/**
 * Przełącza stan lokacji z powrotem w tryb `exterior`, zeruje `activeInterior`
 * i zwraca zapisaną pozycję powrotu (zachowując pamięć sesji `visited`).
 */
export function exitInterior(locationState) {
  const returnPos = locationState.returnPos
    ? { x: locationState.returnPos.x, y: locationState.returnPos.y }
    : null;

  locationState.mode = 'exterior';
  locationState.locationId = EXTERIOR_DEFAULT_ID;
  locationState.activeInterior = null;

  return returnPos;
}

/** Sprawdza, czy pozycja lidera znajduje się w strefie wyjścia przy drzwiach. */
export function getInteriorExitTrigger(interior, px, py) {
  if (!interior || !interior.exitZone) return null;
  const ez = interior.exitZone;
  if (px >= ez.x && px <= ez.x + ez.w && py >= ez.y && py <= ez.y + ez.h) {
    return { action: 'exit', label: EXIT_TRIGGER_LABEL };
  }
  return null;
}

/** Rysuje podłogę z desek w palecie lat 90. oraz subtelne cienie od ścian. */
function drawFloor(ctx, interior) {
  const { innerX, innerY, innerW, innerH, floorJoints } = interior;

  ctx.fillStyle = COLOR_FLOOR_BASE;
  ctx.fillRect(innerX, innerY, innerW, innerH);

  let rowIdx = 0;
  for (let py = innerY; py < innerY + innerH; py += PLANK_HEIGHT) {
    if (rowIdx % 2 === 1) {
      ctx.fillStyle = COLOR_FLOOR_ALT;
      ctx.fillRect(innerX, py, innerW, Math.min(PLANK_HEIGHT, innerY + innerH - py));
    }
    ctx.fillStyle = COLOR_FLOOR_SEAM;
    ctx.fillRect(innerX, py, innerW, 1);
    rowIdx++;
  }

  ctx.fillStyle = COLOR_FLOOR_SEAM;
  for (let i = 0; i < floorJoints.length; i++) {
    const j = floorJoints[i];
    ctx.fillRect(j.x, j.y, 1, PLANK_HEIGHT);
  }

  // Cień rzucany przez północną i zachodnią ścianę na podłogę (~80°)
  ctx.fillStyle = COLOR_FLOOR_INNER_SHADE;
  ctx.fillRect(innerX, innerY, innerW, 3);
  ctx.fillRect(innerX, innerY + 3, 2, innerH - 3);
}

/** Rysuje zewnętrzny cień i obrys bryły domu pod podłogą i ścianami. */
function drawExteriorFrame(ctx, interior) {
  const { x, y, w, h, southWallFaceH } = interior;
  ctx.fillStyle = COLOR_OUTSIDE_SHADOW;
  ctx.fillRect(x - 3, y + 4, w + 4, h + southWallFaceH + 2);
  ctx.fillStyle = COLOR_WALL_OUTLINE;
  ctx.fillRect(x - 1, y - 1, w + 2, h + southWallFaceH + 2);
}

/** Rysuje ściany zewnętrzne (8 px), cienką ściankę południową (5 px) oraz próg drzwi. */
function drawWallsAndDoor(ctx, interior) {
  const { x, y, w, h, wallThickness: t, southWallFaceH, door } = interior;
  const southRightX = door.x + door.w;
  const southRightW = x + w - southRightX;

  // Górna powierzchnia ścian (8 px)
  ctx.fillStyle = COLOR_WALL_TOP;
  ctx.fillRect(x, y, w, t);                         // północna
  ctx.fillRect(x, y, t, h);                         // zachodnia
  ctx.fillRect(x + w - t, y, t, h);                 // wschodnia
  ctx.fillRect(x, door.y, door.x - x, t);           // południowa (lewa)
  ctx.fillRect(southRightX, door.y, southRightW, t);// południowa (prawa)

  // Delikatny highlight na północnej krawędzi i wewnętrzne cieniowanie ścian
  ctx.fillStyle = COLOR_WALL_HIGHLIGHT;
  ctx.fillRect(x + 1, y + 1, w - 2, 1);
  ctx.fillStyle = COLOR_WALL_INNER_EDGE;
  ctx.fillRect(x + t - 1, y + t - 1, w - t * 2 + 2, 1);
  ctx.fillRect(x + t - 1, y + t, 1, h - t * 2);
  ctx.fillRect(x + w - t, y + t, 1, h - t * 2);

  // Cienka południowa ścianka frontowa (~80°, 5 px)
  const faceY = y + h;
  ctx.fillStyle = COLOR_WALL_SOUTH_FACE;
  ctx.fillRect(x, faceY, door.x - x, southWallFaceH);
  ctx.fillRect(southRightX, faceY, southRightW, southWallFaceH);
  ctx.fillStyle = COLOR_WALL_SOUTH_BASE;
  ctx.fillRect(x, faceY + southWallFaceH - 1, door.x - x, 1);
  ctx.fillRect(southRightX, faceY + southWallFaceH - 1, southRightW, 1);

  // Próg drzwi wejściowych (24 px po środku hallu) + cień 4 px
  ctx.fillStyle = COLOR_DOOR_FRAME;
  ctx.fillRect(door.x - 1, door.y, 2, t + southWallFaceH);
  ctx.fillRect(door.x + door.w - 1, door.y, 2, t + southWallFaceH);

  ctx.fillStyle = COLOR_DOOR_THRESHOLD;
  ctx.fillRect(door.x + 1, door.y, door.w - 2, t);
  ctx.fillStyle = COLOR_DOOR_THRESHOLD_HI;
  ctx.fillRect(door.x + 2, door.y + 1, door.w - 4, 2);

  // Zewnętrzny pas progu + cień 4 px przy wejściu
  ctx.fillStyle = COLOR_DOOR_FRAME;
  ctx.fillRect(door.x + 1, faceY, door.w - 2, southWallFaceH);
  ctx.fillStyle = COLOR_DOOR_SHADOW;
  ctx.fillRect(door.x, door.y - door.shadowH, door.w, door.shadowH);
  ctx.fillRect(door.x - 1, faceY + southWallFaceH, door.w + 2, door.shadowH);
}

/** Rysuje dyskretną etykietę aktywnej lokacji nad północną ścianą domu. */
function drawInteriorHeader(ctx, interior) {
  const title = `${interior.label}  •  WARIANT ${interior.variantId + 1}`;
  ctx.font = '10px monospace';
  const textW = Math.ceil(ctx.measureText(title).width);
  const boxW = textW + 16;
  const boxH = 16;
  const boxX = Math.floor(interior.x + (interior.w - boxW) / 2);
  const boxY = interior.y - boxH - 10;

  ctx.fillStyle = COLOR_LABEL_BG;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = COLOR_LABEL_BORDER;
  ctx.lineWidth = 1;
  ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);

  ctx.fillStyle = COLOR_LABEL_TEXT;
  ctx.textBaseline = 'middle';
  ctx.fillText(title, boxX + 8, boxY + Math.floor(boxH / 2) + 1);
  ctx.textBaseline = 'alphabetic';
}

/**
 * Renderuje wnętrze budynku w rozdzielczości logicznej 960×540.
 * Funkcja wyłącznie odczytuje stan (nie modyfikuje obiektów `interior` ani `family`).
 */
export function renderInterior(ctx, interior, family, variant, drawCharacter) {
  ctx.fillStyle = COLOR_BG_OUTSIDE;
  ctx.fillRect(0, 0, INTERIOR_VIEW_W, INTERIOR_VIEW_H);

  if (!interior) return;

  drawExteriorFrame(ctx, interior);
  drawFloor(ctx, interior);
  drawWallsAndDoor(ctx, interior);
  drawInteriorHeader(ctx, interior);

  // Rysowanie rodziny posortowanej po Y na kopii tablicy (bez mutacji stanu)
  const sortedFamily = family.slice().sort((a, b) => a.y - b.y);
  for (let i = 0; i < sortedFamily.length; i++) {
    drawCharacter(ctx, sortedFamily[i], variant);
  }
}
