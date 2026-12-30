// interiors.js — stan lokacji (exterior ↔ interior), deterministyczny seed domu
// oraz wielokondygnacyjne wnętrze 5-pokojowego domu z lat 90. (Wariant C, ~80°, pixel art 1:1).
// Separacja odpowiedzialności:
// - State/Data: createLocationState(), hashLocationSeed(), mulberry32(), buildFloor0()
// - Logic:      enterInterior(), exitInterior(), getInteriorExitTrigger(), getActiveFloor(), getFloorDimAlpha()
// - Renderer:   renderInterior() (wyłącznie odczyt stanu)

import { makeObb } from './engine.js';

export const INTERIOR_VIEW_W = 960;
export const INTERIOR_VIEW_H = 540;
export const INTERIOR_W = 320;
export const INTERIOR_H = 184;
export const INTERIOR_ZOOM = 1.72;
export const INTERIOR_TRANSITION_SEC = 0.45;

export const WALL_THICKNESS = 8;
export const INNER_WALL_THICKNESS = 6;
export const NORTH_WALL_FACE_H = 10;
export const INNER_NORTH_FACE_H = 9;
export const SOUTH_WALL_FACE_H = 5;
export const ENTRY_DOOR_W = 24;
export const ENTRY_DOOR_SHADOW_H = 4;
export const INTERIOR_VARIANT_COUNT = 6;

const EXTERIOR_DEFAULT_ID = 'exterior:0,0';
const EXIT_TRIGGER_LABEL = '[E] Wyjdź na zewnątrz';
const PLANK_HEIGHT = 6;
const TILE_SIZE = 8;

// Przyciemnienie podwórza w tle zależnie od kondygnacji (kanon STYLE_GUIDE.md §5)
const FLOOR_DIM_ALPHA = {
  '-1': 1.0,
  '0': 0.70,
  '1': 0.82,
  '2': 0.92
};

// Paleta wnętrz z lat 90. zgodna z INTERIORS_SPEC.md i STYLE_GUIDE.md
const PALETTE = {
  outsideShadow: 'rgba(0,0,0,0.52)',
  wallOutline: '#24201a',
  wallCap: '#363028',
  wallCapHi: '#4a4237',
  wallCapShade: '#28231d',
  wallSouthFace: '#6e6656',
  wallSouthBase: '#453e34',
  wallNorthPlaster: '#7d7563',
  wallNorthPlasterHi: '#8a826e',
  wallNorthBath: '#6b7a7c',
  wallNorthBathSeam: '#5a686a',
  wallNorthKitchen: '#7a7462',
  baseboard: '#44382c',
  baseboardHi: '#564738',

  woodFloorA: '#66553f',
  woodFloorB: '#5d4d3a',
  woodSeam: '#4f4030',
  linoleumA: '#6e6552',
  linoleumB: '#625948',
  linoleumSeam: '#554d3e',
  bathTileA: '#566466',
  bathTileB: '#4d5b5d',
  bathSeam: '#414e50',

  wallCastShadow: 'rgba(0,0,0,0.24)',
  furnitureShadow: 'rgba(0,0,0,0.34)',
  sunlightBeam: 'rgba(232,216,172,0.13)',
  sunlightCore: 'rgba(242,228,186,0.09)',

  doorFrame: '#362b21',
  doorThreshold: '#4e3f31',
  doorThresholdHi: '#62503e',
  doorShadow: 'rgba(0,0,0,0.36)',

  windowFrame: '#3a3127',
  windowGlass: '#8ba09e',
  windowGlint: '#bfd0c8',

  labelBg: 'rgba(18,16,13,0.80)',
  labelBorder: 'rgba(196,178,132,0.38)',
  labelText: '#d4cab0'
};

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

/** Zwraca docelową przezroczystość przyciemnienia podwórza dla danej kondygnacji. */
export function getFloorDimAlpha(floorLevel = 0) {
  const key = String(floorLevel);
  return key in FLOOR_DIM_ALPHA ? FLOOR_DIM_ALPHA[key] : 0.70;
}

/** Zwraca obiekt aktywnego piętra dla podanego wnętrza. */
export function getActiveFloor(interior) {
  if (!interior || !interior.floors) return null;
  return interior.floors[interior.currentFloor] || interior.floors[0] || null;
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

/** Tworzy osiowy kolider OBB w lokalnym układzie wnętrza z wykorzystaniem engine.js. */
function makeWallCollider(x0, y0, x1, y1) {
  return makeObb(0, 0, 0, x0, y0, x1, y1);
}

/** Generuje deterministyczne łączenia desek podłogi dla pokoi drewnianych. */
function buildWoodJoints(rooms, seed) {
  const rnd = mulberry32(seed ^ 0x517CC1B7);
  const joints = [];
  for (let r = 0; r < rooms.length; r++) {
    const room = rooms[r];
    if (room.floorType !== 'wood') continue;
    const startY = room.y + room.northFaceH;
    const endY = room.y + room.h;
    for (let py = startY; py < endY; py += PLANK_HEIGHT) {
      let px = room.x + 10 + Math.floor(rnd() * 24);
      while (px < room.x + room.w - 8) {
        joints.push({ x: px, y: py, h: Math.min(PLANK_HEIGHT, endY - py) });
        px += 22 + Math.floor(rnd() * 30);
      }
    }
  }
  return joints;
}

/** Tworzy wpis mebla w formacie wspólnym pod T3 i przyszłe T5 (przeszukiwanie). */
function makeFurniture(id, roomId, kind, label, x, y, w, h, faceH, searchable, searchedSet) {
  return {
    id,
    roomId,
    kind,
    label,
    x,
    y,
    w,
    h,
    faceH,
    sortY: y + h,
    searchable,
    searched: searchedSet.has(id)
  };
}

/** Buduje parter (`floor: 0`) 5-pokojowego domu wiejskiego z lat 90. + centralny Hall. */
function buildFloor0(record) {
  const w = INTERIOR_W;
  const h = INTERIOR_H;
  const t = WALL_THICKNESS;
  const innerX = t;
  const innerY = t;
  const innerW = w - t * 2;
  const innerH = h - t * 2;

  const doorX = Math.floor((w - ENTRY_DOOR_W) / 2); // 148
  const doorY = h - t;                              // 176
  const searchedSet = new Set(record.searched || []);

  // 5 pokoi + centralny Hall (wszystkie pokoje otwierają się bezpośrednio na Hall)
  const rooms = [
    { id: 'salon',          name: 'Salon',              x: 8,   y: 8,   w: 118, h: 88,  floorType: 'wood',     wallStyle: 'plaster', northFaceH: NORTH_WALL_FACE_H },
    { id: 'kitchen',        name: 'Kuchnia',            x: 8,   y: 102, w: 118, h: 74,  floorType: 'linoleum', wallStyle: 'kitchen', northFaceH: INNER_NORTH_FACE_H },
    { id: 'bathroom',       name: 'Łazienka',           x: 132, y: 8,   w: 56,  h: 46,  floorType: 'tile',     wallStyle: 'bath',    northFaceH: INNER_NORTH_FACE_H },
    { id: 'hall',           name: 'Hall',               x: 132, y: 60,  w: 56,  h: 116, floorType: 'wood',     wallStyle: 'plaster', northFaceH: INNER_NORTH_FACE_H },
    { id: 'master_bedroom', name: 'Sypialnia rodziców', x: 194, y: 8,   w: 118, h: 88,  floorType: 'wood',     wallStyle: 'plaster', northFaceH: NORTH_WALL_FACE_H },
    { id: 'child_room',     name: 'Pokój dziecka',      x: 194, y: 102, w: 118, h: 74,  floorType: 'wood',     wallStyle: 'plaster', northFaceH: INNER_NORTH_FACE_H }
  ];

  // Otwory drzwiowe (wewnętrzne >= 18 px, zewnętrzne 24 px)
  const doors = [
    { id: 'D1', orientation: 'vertical',   x: 126, y: 72,  w: 6,  h: 20, rooms: ['salon', 'hall'] },
    { id: 'D2', orientation: 'vertical',   x: 126, y: 128, w: 6,  h: 20, rooms: ['kitchen', 'hall'] },
    { id: 'D3', orientation: 'vertical',   x: 188, y: 72,  w: 6,  h: 20, rooms: ['hall', 'master_bedroom'] },
    { id: 'D4', orientation: 'vertical',   x: 188, y: 128, w: 6,  h: 20, rooms: ['hall', 'child_room'] },
    { id: 'D5', orientation: 'horizontal', x: 151, y: 54,  w: 18, h: 6,  rooms: ['bathroom', 'hall'] }
  ];

  // Okna na północnej ścianie zewnętrznej + smugi światła dziennego w lewo-dół
  const windows = [
    { x: 46,  y: 9, w: 28, h: 7, beamLen: 34, roomYMax: 95 },
    { x: 136, y: 9, w: 12, h: 6, beamLen: 18, roomYMax: 53 },
    { x: 224, y: 9, w: 28, h: 7, beamLen: 34, roomYMax: 95 }
  ];

  // Dekoracje na wewnętrznych ścianach północnych
  const wallDecors = [
    { kind: 'clock',   x: 108, y: 10, w: 7,  h: 7 },  // zegar w salonie
    { kind: 'mirror',  x: 154, y: 9,  w: 14, h: 7 },  // lustro nad umywalką w łazience
    { kind: 'poster',  x: 236, y: 103, w: 16, h: 7 }  // plakat w pokoju dziecka
  ];

  // Płaskie elementy podłogowe bez kolizji (dywany, chodnik, wycieraczka, właz do piwnicy)
  const floorProps = [
    { kind: 'rug_salon',    x: 34,  y: 40,  w: 52, h: 30 },
    { kind: 'rug_master',   x: 212, y: 54,  w: 44, h: 26 },
    { kind: 'rug_child',    x: 224, y: 138, w: 36, h: 20 },
    { kind: 'hall_runner',  x: 152, y: 82,  w: 16, h: 72 },
    { kind: 'doormat',      x: 148, y: 166, w: 24, h: 8 },
    { kind: 'cellar_hatch', x: 86,  y: 154, w: 22, h: 16 } // wizualny właz do piwnicy (spójny z cellarHatch)
  ];

  // Katalog mebli z lat 90. (blat + przednia ścianka 3D + cień + kolizja)
  const furniture = [
    // SALON
    makeFurniture('salon_wall_unit', 'salon', 'wall_unit', 'Meblościanka', 14, 18, 64, 14, 5, true, searchedSet),
    makeFurniture('salon_tv_crt',    'salon', 'tv_crt',    'Telewizor CRT', 84, 18, 22, 14, 5, false, searchedSet),
    makeFurniture('salon_armchair',  'salon', 'armchair',  'Fotel',         12, 44, 18, 18, 4, false, searchedSet),
    makeFurniture('salon_table',     'salon', 'coffee_table', 'Ława',       44, 46, 30, 14, 3, false, searchedSet),
    makeFurniture('salon_sofa',      'salon', 'sofa',      'Sofa',          34, 70, 48, 18, 5, true, searchedSet),

    // KUCHNIA
    makeFurniture('kitchen_fridge',  'kitchen', 'fridge',   'Lodówka',      12, 111, 16, 16, 5, true, searchedSet),
    makeFurniture('kitchen_stove',   'kitchen', 'stove',    'Kuchenka',     32, 111, 20, 15, 5, true, searchedSet),
    makeFurniture('kitchen_sink',    'kitchen', 'sink',     'Zlew',         54, 111, 20, 14, 4, true, searchedSet),
    makeFurniture('kitchen_cupboard','kitchen', 'cupboard', 'Kredens',      78, 111, 30, 14, 5, true, searchedSet),
    makeFurniture('kitchen_table',   'kitchen', 'oilcloth_table', 'Stół z ceratą', 24, 144, 36, 22, 4, true, searchedSet),
    makeFurniture('kitchen_chair_l', 'kitchen', 'chair',    'Krzesło',      13, 150, 9,  10, 3, false, searchedSet),
    makeFurniture('kitchen_chair_r', 'kitchen', 'chair',    'Krzesło',      62, 150, 9,  10, 3, false, searchedSet),

    // ŁAZIENKA
    makeFurniture('bath_tub',        'bathroom', 'bathtub', 'Wanna',        133, 19, 15, 32, 4, true, searchedSet),
    makeFurniture('bath_sink',       'bathroom', 'bath_sink', 'Umywalka',   154, 18, 14, 10, 4, true, searchedSet),
    makeFurniture('bath_toilet',     'bathroom', 'toilet',  'Toaleta',      174, 18, 12, 13, 4, false, searchedSet),
    makeFurniture('bath_shelf',      'bathroom', 'towel_shelf', 'Półka',    177, 37, 10, 14, 4, true, searchedSet),

    // SYPIALNIA RODZICÓW
    makeFurniture('master_wardrobe',   'master_bedroom', 'wardrobe',   'Szafa',          200, 18, 40, 14, 5, true, searchedSet),
    makeFurniture('master_nightstand', 'master_bedroom', 'nightstand', 'Stolik nocny',   248, 18, 14, 14, 4, true, searchedSet),
    makeFurniture('master_bed',        'master_bedroom', 'double_bed', 'Łóżko małżeńskie', 264, 18, 42, 48, 5, true, searchedSet),
    makeFurniture('master_dresser',    'master_bedroom', 'dresser',    'Komoda',         268, 78, 36, 14, 5, true, searchedSet),

    // POKÓJ DZIECKA
    makeFurniture('child_shelf',     'child_room', 'bookshelf', 'Półka',             198, 111, 24, 11, 4, true, searchedSet),
    makeFurniture('child_desk',      'child_room', 'desk',      'Biurko',            228, 111, 32, 14, 4, true, searchedSet),
    makeFurniture('child_chair',     'child_room', 'chair',     'Krzesło',           240, 127, 9,  9,  3, false, searchedSet),
    makeFurniture('child_bed',       'child_room', 'child_bed', 'Łóżko dziecka',     280, 114, 26, 46, 5, true, searchedSet),
    makeFurniture('child_toy_chest', 'child_room', 'toy_chest', 'Skrzynia z zabawkami', 226, 160, 24, 13, 4, true, searchedSet)
  ];

  // Szczelne kolidery ścian zewnętrznych, działowych (z otworami drzwiowymi) oraz mebli
  const guard = 12;
  const colliders = [
    // Ściany zewnętrzne (północna obejmuje widoczną ścianę wewnętrzną do y=17)
    makeWallCollider(-guard, -guard, w + guard, 17),
    makeWallCollider(-guard, -guard, innerX, h + guard),
    makeWallCollider(w - t, -guard, w + guard, h + guard),
    makeWallCollider(-guard, doorY, doorX, h + guard),
    makeWallCollider(doorX + ENTRY_DOOR_W, doorY, w + guard, h + guard),
    makeWallCollider(doorX, h - 3, doorX + ENTRY_DOOR_W, h + guard),

    // Lewa ściana działowa (x = 126..132) z drzwiami D1 (72..92) i D2 (128..148)
    makeWallCollider(126, 8, 132, 72),
    makeWallCollider(126, 92, 132, 128),
    makeWallCollider(126, 148, 132, 176),

    // Prawa ściana działowa (x = 188..194) z drzwiami D3 (72..92) i D4 (128..148)
    makeWallCollider(188, 8, 194, 72),
    makeWallCollider(188, 92, 194, 128),
    makeWallCollider(188, 148, 194, 176),

    // Poziome ściany działowe (obejmują widoczną północną ściankę wewnętrzną 9 px)
    makeWallCollider(8, 96, 126, 110),
    makeWallCollider(194, 96, 312, 110),

    // Ściana Łazienka / Hall (y = 54..68) z drzwiami D5 (x = 151..169)
    makeWallCollider(132, 54, 151, 68),
    makeWallCollider(169, 54, 188, 68)
  ];

  // Kolidery nieprzechodnich mebli
  for (let i = 0; i < furniture.length; i++) {
    const f = furniture[i];
    colliders.push(makeWallCollider(f.x, f.y + 1, f.x + f.w, f.y + f.h));
  }

  const spawn = { x: doorX + ENTRY_DOOR_W / 2, y: doorY - 18 };
  const exitZone = { x: doorX - 4, y: doorY - 14, w: ENTRY_DOOR_W + 8, h: 14 + t };

  return {
    level: 0,
    dimAlpha: getFloorDimAlpha(0),
    w,
    h,
    wallThickness: t,
    innerWallThickness: INNER_WALL_THICKNESS,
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
    rooms,
    doors,
    windows,
    wallDecors,
    floorProps,
    furniture,
    colliders,
    spawn,
    exitZone,
    woodJoints: buildWoodJoints(rooms, record.seed)
  };
}

/** Buduje obiekt aktywnego wnętrza (struktura wielokondygnacyjna gotowa na -1/0/1/2). */
function buildActiveInterior(record, buildingId, angle = 0) {
  const floor0 = buildFloor0(record);
  return {
    buildingId,
    locationId: record.locationId,
    seed: record.seed,
    variantId: record.variantId,
    label: 'DOM GŁÓWNY',
    angle,
    currentFloor: 0,
    floors: { 0: floor0 },
    // Skróty na aktywne piętro (spójność z T2 i logiką kolizji/spawnu)
    w: floor0.w,
    h: floor0.h,
    innerX: floor0.innerX,
    innerY: floor0.innerY,
    innerW: floor0.innerW,
    innerH: floor0.innerH,
    spawn: floor0.spawn,
    exitZone: floor0.exitZone,
    colliders: floor0.colliders
  };
}

/**
 * Przełącza stan lokacji w tryb `interior`, zapamiętuje pozycję powrotu oraz
 * utrwala wpis o odwiedzonym budynku w pamięci sesji (`visited`).
 */
export function enterInterior(locationState, buildingId, returnX, returnY, angle = 0) {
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
  locationState.activeInterior = buildActiveInterior(record, buildingId, angle);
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
  const floor = getActiveFloor(interior);
  if (!floor || !floor.exitZone) return null;
  const ez = floor.exitZone;
  if (px >= ez.x && px <= ez.x + ez.w && py >= ez.y && py <= ez.y + ez.h) {
    return { action: 'exit', label: EXIT_TRIGGER_LABEL };
  }
  return null;
}

// ============================================================================
// RENDERER WNĘTRZA (wyłącznie odczyt stanu, pixel art 1:1, rzut ~80°)
// ============================================================================

/** Rysuje zewnętrzny cień rzucany przez bryłę domu i jej ciemny obrys. */
function drawExteriorFrame(ctx, floor) {
  const { w, h, southWallFaceH } = floor;
  ctx.fillStyle = PALETTE.outsideShadow;
  ctx.fillRect(-5, 5, w + 6, h + southWallFaceH + 3);
  ctx.fillStyle = PALETTE.wallOutline;
  ctx.fillRect(-1, -1, w + 2, h + southWallFaceH + 2);
}

/** Rysuje podłogi wszystkich 6 pomieszczeń z odrębnymi fakturami (deski, linoleum, kafelki). */
function drawRoomsFloors(ctx, floor) {
  const { rooms, woodJoints } = floor;

  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    const fy = r.y + r.northFaceH;
    const fh = r.h - r.northFaceH;

    if (r.floorType === 'wood') {
      ctx.fillStyle = PALETTE.woodFloorA;
      ctx.fillRect(r.x, fy, r.w, fh);
      let rowIdx = 0;
      for (let py = fy; py < fy + fh; py += PLANK_HEIGHT) {
        const bh = Math.min(PLANK_HEIGHT, fy + fh - py);
        if (rowIdx % 2 === 1) {
          ctx.fillStyle = PALETTE.woodFloorB;
          ctx.fillRect(r.x, py, r.w, bh);
        }
        ctx.fillStyle = PALETTE.woodSeam;
        ctx.fillRect(r.x, py, r.w, 1);
        rowIdx++;
      }
    } else if (r.floorType === 'linoleum') {
      for (let py = fy; py < fy + fh; py += TILE_SIZE) {
        const th = Math.min(TILE_SIZE, fy + fh - py);
        for (let px = r.x; px < r.x + r.w; px += TILE_SIZE) {
          const tw = Math.min(TILE_SIZE, r.x + r.w - px);
          const odd = (((px - r.x) / TILE_SIZE + (py - fy) / TILE_SIZE) & 1) === 1;
          ctx.fillStyle = odd ? PALETTE.linoleumB : PALETTE.linoleumA;
          ctx.fillRect(px, py, tw, th);
        }
      }
      ctx.fillStyle = PALETTE.linoleumSeam;
      for (let py = fy; py < fy + fh; py += TILE_SIZE) ctx.fillRect(r.x, py, r.w, 1);
      for (let px = r.x; px < r.x + r.w; px += TILE_SIZE) ctx.fillRect(px, fy, 1, fh);
    } else {
      // Płytki łazienkowe 6×6
      const step = 6;
      for (let py = fy; py < fy + fh; py += step) {
        const th = Math.min(step, fy + fh - py);
        for (let px = r.x; px < r.x + r.w; px += step) {
          const tw = Math.min(step, r.x + r.w - px);
          const odd = ((Math.floor((px - r.x) / step) + Math.floor((py - fy) / step)) & 1) === 1;
          ctx.fillStyle = odd ? PALETTE.bathTileB : PALETTE.bathTileA;
          ctx.fillRect(px, py, tw, th);
        }
      }
      ctx.fillStyle = PALETTE.bathSeam;
      for (let py = fy; py < fy + fh; py += step) ctx.fillRect(r.x, py, r.w, 1);
      for (let px = r.x; px < r.x + r.w; px += step) ctx.fillRect(px, fy, 1, fh);
    }

    // Cienie ścian na podłodze w spójnym kierunku światła (światło z góry-prawa → cień w dół-lewo)
    ctx.fillStyle = PALETTE.wallCastShadow;
    ctx.fillRect(r.x, fy, r.w, 3);
    ctx.fillRect(r.x + r.w - 3, fy + 3, 3, fh - 3);
  }

  // Deterministyczne łączenia desek
  ctx.fillStyle = PALETTE.woodSeam;
  for (let i = 0; i < woodJoints.length; i++) {
    const j = woodJoints[i];
    ctx.fillRect(j.x, j.y, 1, j.h);
  }

  // Progi otworów drzwiowych między pokojami (wypełnienie podłogą pod drzwiami)
  for (let i = 0; i < floor.doors.length; i++) {
    const d = floor.doors[i];
    ctx.fillStyle = PALETTE.doorThreshold;
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.fillStyle = PALETTE.doorThresholdHi;
    if (d.orientation === 'vertical') {
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
    } else {
      // Drzwi poziome D5 (Łazienka ↔ Hall): próg ciągnie się przez widoczną ściankę północną Hallu
      ctx.fillRect(d.x + 1, d.y, d.w - 2, d.h + INNER_NORTH_FACE_H);
      ctx.fillStyle = PALETTE.doorShadow;
      ctx.fillRect(d.x, d.y + d.h + INNER_NORTH_FACE_H, d.w, 2);
    }
  }
}

/** Rysuje widoczne wewnętrzne ściany północne (~9–10 px wysokości), listwy, okna i dekoracje. */
function drawNorthInnerWalls(ctx, floor) {
  const { rooms, windows, wallDecors, doors } = floor;

  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    const nh = r.northFaceH;
    const baseColor = r.wallStyle === 'bath'
      ? PALETTE.wallNorthBath
      : (r.wallStyle === 'kitchen' ? PALETTE.wallNorthKitchen : PALETTE.wallNorthPlaster);

    ctx.fillStyle = baseColor;
    ctx.fillRect(r.x, r.y, r.w, nh);

    // Subtelny pasek tapety / kafelków na ścianie
    if (r.wallStyle === 'bath') {
      ctx.fillStyle = PALETTE.wallNorthBathSeam;
      for (let px = r.x + 5; px < r.x + r.w; px += 6) ctx.fillRect(px, r.y, 1, nh - 2);
      ctx.fillRect(r.x, r.y + 4, r.w, 1);
    } else {
      ctx.fillStyle = PALETTE.wallNorthPlasterHi;
      ctx.fillRect(r.x, r.y + 1, r.w, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      for (let px = r.x + 4; px < r.x + r.w; px += 8) ctx.fillRect(px, r.y + 2, 2, nh - 4);
    }

    // Listwa przypodłogowa
    ctx.fillStyle = PALETTE.baseboardHi;
    ctx.fillRect(r.x, r.y + nh - 2, r.w, 1);
    ctx.fillStyle = PALETTE.baseboard;
    ctx.fillRect(r.x, r.y + nh - 1, r.w, 1);
  }

  // Wycięcie i futryna drzwi poziomych D5 w północnej ścianie Hallu
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (d.orientation !== 'horizontal') continue;
    ctx.fillStyle = PALETTE.doorThresholdHi;
    ctx.fillRect(d.x, d.y + d.h, d.w, INNER_NORTH_FACE_H);
    ctx.fillStyle = PALETTE.doorFrame;
    ctx.fillRect(d.x - 1, d.y + d.h, 2, INNER_NORTH_FACE_H);
    ctx.fillRect(d.x + d.w - 1, d.y + d.h, 2, INNER_NORTH_FACE_H);
  }

  // Okna na północnej ścianie zewnętrznej
  for (let i = 0; i < windows.length; i++) {
    const win = windows[i];
    ctx.fillStyle = PALETTE.windowFrame;
    ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.fillStyle = PALETTE.windowGlass;
    ctx.fillRect(win.x + 1, win.y + 1, win.w - 2, win.h - 2);
    // Szpros środkowy i blik
    ctx.fillStyle = PALETTE.windowFrame;
    ctx.fillRect(win.x + Math.floor(win.w / 2), win.y + 1, 1, win.h - 2);
    ctx.fillStyle = PALETTE.windowGlint;
    ctx.fillRect(win.x + 2, win.y + 1, 3, 1);
    ctx.fillRect(win.x + Math.floor(win.w / 2) + 2, win.y + 1, 3, 1);
  }

  // Dekoracje na północnych ścianach (lustro, plakat, zegar)
  for (let i = 0; i < wallDecors.length; i++) {
    const d = wallDecors[i];
    if (d.kind === 'mirror') {
      ctx.fillStyle = '#3b4547';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = '#8fa4a6';
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
      ctx.fillStyle = '#c4d4d2';
      ctx.fillRect(d.x + 2, d.y + 1, 2, 2);
      ctx.fillRect(d.x + 5, d.y + 2, 1, 2);
    } else if (d.kind === 'poster') {
      ctx.fillStyle = '#32383a';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = '#5f6f72';
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
      ctx.fillStyle = '#c9a66b';
      ctx.fillRect(d.x + 3, d.y + 3, 5, 2);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(d.x + 9, d.y + 2, 4, 3);
    } else if (d.kind === 'clock') {
      ctx.fillStyle = '#3d3024';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
      ctx.fillStyle = '#24201a';
      ctx.fillRect(d.x + 3, d.y + 2, 1, 2);
      ctx.fillRect(d.x + 3, d.y + 3, 2, 1);
    }
  }
}

/** Rysuje płaskie elementy na podłodze (dywany, chodnik, wycieraczka, właz do piwnicy). */
function drawFloorProps(ctx, floor) {
  const { floorProps } = floor;
  for (let i = 0; i < floorProps.length; i++) {
    const p = floorProps[i];
    if (p.kind === 'rug_salon') {
      ctx.fillStyle = '#754b36';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);
      ctx.fillStyle = '#a88462';
      ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, 1);
      ctx.fillRect(p.x + 4, p.y + p.h - 5, p.w - 8, 1);
      ctx.fillRect(p.x + 4, p.y + 4, 1, p.h - 8);
      ctx.fillRect(p.x + p.w - 5, p.y + 4, 1, p.h - 8);
      ctx.fillStyle = '#6b4230';
      ctx.fillRect(p.x + Math.floor(p.w / 2) - 5, p.y + Math.floor(p.h / 2) - 3, 10, 6);
    } else if (p.kind === 'rug_master') {
      ctx.fillStyle = '#685944';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#7a6a52';
      ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);
      ctx.fillStyle = '#99876b';
      ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, 1);
      ctx.fillRect(p.x + 4, p.y + p.h - 5, p.w - 8, 1);
    } else if (p.kind === 'rug_child') {
      ctx.fillStyle = '#687461';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#7e8b76';
      ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);
      ctx.fillStyle = '#a69e7d';
      ctx.fillRect(p.x + 5, p.y + 5, p.w - 10, p.h - 10);
      ctx.fillStyle = '#7e8b76';
      ctx.fillRect(p.x + 7, p.y + 7, p.w - 14, p.h - 14);
    } else if (p.kind === 'hall_runner') {
      ctx.fillStyle = '#6b4938';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#825a44';
      ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, p.h - 2);
      ctx.fillStyle = '#9e7c5e';
      ctx.fillRect(p.x + 3, p.y + 2, 1, p.h - 4);
      ctx.fillRect(p.x + p.w - 4, p.y + 2, 1, p.h - 4);
    } else if (p.kind === 'doormat') {
      ctx.fillStyle = '#4a3d2d';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#69563f';
      ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      ctx.fillStyle = '#4a3d2d';
      for (let py = p.y + 2; py < p.y + p.h - 1; py += 2) ctx.fillRect(p.x + 2, py, p.w - 4, 1);
    } else if (p.kind === 'cellar_hatch') {
      // Wizualny właz do piwnicy w podłodze kuchni (gotowy pod przyszły floor: -1)
      ctx.fillStyle = '#33281e';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#524030';
      ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      ctx.fillStyle = '#3d2f23';
      for (let py = p.y + 4; py < p.y + p.h - 1; py += 4) ctx.fillRect(p.x + 1, py, p.w - 2, 1);
      // Zawiasy i metalowe kółko do podnoszenia
      ctx.fillStyle = '#252320';
      ctx.fillRect(p.x + 2, p.y + 2, 3, 2);
      ctx.fillRect(p.x + 2, p.y + p.h - 4, 3, 2);
      ctx.fillStyle = '#7c766b';
      ctx.fillRect(p.x + p.w - 6, p.y + Math.floor(p.h / 2) - 1, 3, 3);
      ctx.fillStyle = '#33281e';
      ctx.fillRect(p.x + p.w - 5, p.y + Math.floor(p.h / 2), 1, 1);
    }
  }
}

/** Rysuje miękkie smugi światła dziennego wpadające z północnych okien na podłogę. */
function drawWindowLightBeams(ctx, floor) {
  const { windows } = floor;
  for (let i = 0; i < windows.length; i++) {
    const win = windows[i];
    const topY = win.y + win.h + 2;
    const botY = Math.min(win.roomYMax, topY + win.beamLen);
    const slant = -Math.round((botY - topY) * 0.35);

    ctx.fillStyle = PALETTE.sunlightBeam;
    ctx.beginPath();
    ctx.moveTo(win.x, topY);
    ctx.lineTo(win.x + win.w, topY);
    ctx.lineTo(win.x + win.w + slant, botY);
    ctx.lineTo(win.x + slant, botY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.sunlightCore;
    ctx.beginPath();
    ctx.moveTo(win.x + 3, topY);
    ctx.lineTo(win.x + win.w - 3, topY);
    ctx.lineTo(win.x + win.w - 3 + Math.round(slant * 0.7), topY + Math.round((botY - topY) * 0.7));
    ctx.lineTo(win.x + 3 + Math.round(slant * 0.7), topY + Math.round((botY - topY) * 0.7));
    ctx.closePath();
    ctx.fill();
  }
}

/** Rysuje pojedynczy mebel w rzucie ~80° (cień na podłodze, blat górny, przednia ścianka 3D, detale lat 90.). */
function drawFurnitureItem(ctx, f) {
  const { x, y, w, h, faceH, kind } = f;
  const topH = Math.max(4, h - faceH);

  // Spójny cień rzucany w lewo-dół
  ctx.fillStyle = PALETTE.furnitureShadow;
  ctx.fillRect(x - 2, y + 2, w + 1, h);

  switch (kind) {
    case 'wall_unit': {
      // Meblościanka z lat 90.: ciemny korpus, jasne witryny, szuflady
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#6c5844';
      ctx.fillRect(x + 1, y + 1, w - 2, 1);
      ctx.fillStyle = '#403326';
      ctx.fillRect(x, y + topH, w, faceH);
      // Podziały segmentów + jasne witrynki
      for (let sx = x + 16; sx < x + w - 4; sx += 16) {
        ctx.fillStyle = '#2d241b';
        ctx.fillRect(sx, y, 1, h);
      }
      ctx.fillStyle = '#8a806c';
      ctx.fillRect(x + 18, y + topH + 1, 12, faceH - 2);
      ctx.fillRect(x + 34, y + topH + 1, 12, faceH - 2);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + 6, y + topH + 2, 2, 1);
      ctx.fillRect(x + 54, y + topH + 2, 2, 1);
      break;
    }
    case 'tv_crt': {
      // Szafka RTV + masywny telewizor CRT z kineskopem
      ctx.fillStyle = '#4d3e2f';
      ctx.fillRect(x, y + 2, w, h - 2);
      ctx.fillStyle = '#b7ab8b';
      ctx.fillRect(x + 2, y, w - 4, topH);
      ctx.fillStyle = '#9c9174';
      ctx.fillRect(x + 2, y + topH, w - 4, faceH - 1);
      ctx.fillStyle = '#363834';
      ctx.fillRect(x + 4, y + topH, w - 10, faceH - 2);
      ctx.fillStyle = '#5c6662';
      ctx.fillRect(x + 5, y + topH + 1, 3, 1);
      // Antenka na górze
      ctx.fillStyle = '#2b2824';
      ctx.fillRect(x + 9, y + 2, 4, 1);
      break;
    }
    case 'sofa': {
      // Oliwkowa sofa z poduszkami i podłokietnikami
      ctx.fillStyle = '#5a5e44';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#6f7355';
      ctx.fillRect(x + 4, y + 2, w - 8, topH - 2);
      // Poduszki siedziska
      ctx.fillStyle = '#7e8362';
      const cushionW = Math.floor((w - 10) / 3);
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(x + 5 + i * cushionW, y + 4, cushionW - 1, topH - 5);
      }
      // Podłokietniki i front
      ctx.fillStyle = '#4c4f39';
      ctx.fillRect(x, y + topH, w, faceH);
      ctx.fillStyle = '#62664a';
      ctx.fillRect(x + 1, y + 1, 3, h - 3);
      ctx.fillRect(x + w - 4, y + 1, 3, h - 3);
      break;
    }
    case 'armchair': {
      ctx.fillStyle = '#665843';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#7a6a52';
      ctx.fillRect(x + 3, y + 2, w - 6, topH - 2);
      ctx.fillStyle = '#4f4434';
      ctx.fillRect(x, y + topH, w, faceH);
      ctx.fillStyle = '#87765c';
      ctx.fillRect(x + 4, y + 4, w - 8, topH - 5);
      break;
    }
    case 'coffee_table': {
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#7d6a50';
      ctx.fillRect(x + 1, y + 1, w - 2, topH - 2);
      ctx.fillStyle = '#4a3d2d';
      ctx.fillRect(x, y + topH, w, faceH);
      // Gazeta / kubek na ławie
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 5, y + 3, 7, 5);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x + 18, y + 4, 3, 3);
      break;
    }
    case 'fridge': {
      ctx.fillStyle = '#d8d2bf';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#eae5d4';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#b5af9d';
      ctx.fillRect(x, y + topH, w, faceH);
      ctx.fillStyle = '#7a7568';
      ctx.fillRect(x + w - 3, y + topH + 1, 1, faceH - 2);
      break;
    }
    case 'stove': {
      ctx.fillStyle = '#a39a86';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#7a7262';
      ctx.fillRect(x, y + topH, w, faceH);
      // 4 palniki na płycie
      ctx.fillStyle = '#2d2a26';
      ctx.fillRect(x + 3, y + 2, 4, 3);
      ctx.fillRect(x + 12, y + 2, 4, 3);
      ctx.fillRect(x + 3, y + 6, 4, 3);
      ctx.fillRect(x + 12, y + 6, 4, 3);
      // Drzwiczki piekarnika
      ctx.fillStyle = '#4a453c';
      ctx.fillRect(x + 3, y + topH + 1, w - 6, faceH - 2);
      break;
    }
    case 'sink': {
      ctx.fillStyle = '#b7ab8b';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, y + topH, w, faceH);
      // Komora zlewu + kran
      ctx.fillStyle = '#6f7778';
      ctx.fillRect(x + 3, y + 2, w - 6, topH - 4);
      ctx.fillStyle = '#9aa3a4';
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 1, 2, 2);
      break;
    }
    case 'cupboard': {
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#7d694f';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#4d3e2d';
      ctx.fillRect(x, y + topH, w, faceH);
      ctx.fillStyle = '#362b1f';
      ctx.fillRect(x + Math.floor(w / 2), y + topH, 1, faceH);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + Math.floor(w / 2) - 3, y + topH + 2, 2, 1);
      ctx.fillRect(x + Math.floor(w / 2) + 2, y + topH + 2, 2, 1);
      break;
    }
    case 'oilcloth_table': {
      // Stół kuchenny z zielonkawą ceratą w kratkę
      ctx.fillStyle = '#7e8b76';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#6b7864';
      for (let tx = x + 4; tx < x + w; tx += 6) ctx.fillRect(tx, y, 1, topH);
      for (let ty = y + 4; ty < y + topH; ty += 6) ctx.fillRect(x, ty, w, 1);
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, y + topH, w, faceH);
      ctx.fillStyle = '#3b2f24';
      ctx.fillRect(x + 1, y + topH + 1, 2, faceH - 1);
      ctx.fillRect(x + w - 3, y + topH + 1, 2, faceH - 1);
      break;
    }
    case 'chair': {
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#6e5b47';
      ctx.fillRect(x + 1, y + 1, w - 2, topH - 2);
      ctx.fillStyle = '#3f3327';
      ctx.fillRect(x, y + topH, w, faceH);
      break;
    }
    case 'bathtub': {
      ctx.fillStyle = '#d8d2bf';
      ctx.fillRect(x, y, w, h - 2);
      ctx.fillStyle = '#b0aa98';
      ctx.fillRect(x, y + h - 4, w, 4);
      ctx.fillStyle = '#8fa0a3';
      ctx.fillRect(x + 2, y + 3, w - 4, h - 9);
      ctx.fillStyle = '#a8b8ba';
      ctx.fillRect(x + 3, y + 4, w - 6, 3);
      break;
    }
    case 'bath_sink': {
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#9e9680';
      ctx.fillRect(x, y + topH, w, faceH);
      ctx.fillStyle = '#738285';
      ctx.fillRect(x + 3, y + 2, w - 6, topH - 3);
      break;
    }
    case 'toilet': {
      ctx.fillStyle = '#d8d2bf';
      ctx.fillRect(x + 1, y, w - 2, 4);
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 2, y + 4, w - 4, topH - 4);
      ctx.fillStyle = '#a69e8a';
      ctx.fillRect(x + 2, y + topH, w - 4, faceH);
      ctx.fillStyle = '#788487';
      ctx.fillRect(x + 4, y + 5, w - 8, 3);
      break;
    }
    case 'towel_shelf': {
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#4c3f2e';
      ctx.fillRect(x, y + topH, w, faceH);
      // Złożony ręcznik na półce
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 2, y + 2, w - 4, 4);
      ctx.fillStyle = '#5f6f72';
      ctx.fillRect(x + 2, y + 7, w - 4, 3);
      break;
    }
    case 'wardrobe': {
      ctx.fillStyle = '#4a3b2e';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#5c4a3a';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#362b21';
      ctx.fillRect(x, y + topH, w, faceH);
      ctx.fillStyle = '#241c15';
      ctx.fillRect(x + Math.floor(w / 2), y + topH, 1, faceH);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + Math.floor(w / 2) - 3, y + topH + 2, 1, 2);
      ctx.fillRect(x + Math.floor(w / 2) + 2, y + topH + 2, 1, 2);
      break;
    }
    case 'nightstand': {
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#403327';
      ctx.fillRect(x, y + topH, w, faceH);
      // Lampka nocna z kremowym abażurem
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 4, y + 2, 6, 5);
      ctx.fillStyle = '#e3d9bc';
      ctx.fillRect(x + 5, y + 3, 4, 3);
      break;
    }
    case 'double_bed': {
      // Rama i zagłówek
      ctx.fillStyle = '#4a3b2e';
      ctx.fillRect(x, y, w, h);
      // Pościel i 2 poduszki
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 2, y + 3, w - 4, topH - 4);
      ctx.fillStyle = '#ded6c1';
      ctx.fillRect(x + 4, y + 4, 15, 9);
      ctx.fillRect(x + w - 19, y + 4, 15, 9);
      // Kołdra oliwkowa
      ctx.fillStyle = '#6f7355';
      ctx.fillRect(x + 2, y + 16, w - 4, topH - 16);
      ctx.fillStyle = '#5e6247';
      ctx.fillRect(x + 2, y + 16, w - 4, 2);
      // Przednia ścianka ramy
      ctx.fillStyle = '#382c22';
      ctx.fillRect(x, y + topH, w, faceH);
      break;
    }
    case 'dresser': {
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#4d402f';
      ctx.fillRect(x, y + topH, w, faceH);
      ctx.fillStyle = '#362c20';
      ctx.fillRect(x + 2, y + topH + 2, w - 4, 1);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + 10, y + topH + 1, 2, 1);
      ctx.fillRect(x + w - 12, y + topH + 1, 2, 1);
      break;
    }
    case 'bookshelf': {
      ctx.fillStyle = '#4a3b2e';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#362b21';
      ctx.fillRect(x, y + topH, w, faceH);
      // Grzbiety książek
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x + 3, y + 2, 4, 3);
      ctx.fillStyle = '#5f6f72';
      ctx.fillRect(x + 8, y + 2, 5, 3);
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 14, y + 2, 6, 3);
      break;
    }
    case 'desk': {
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#7d6a50';
      ctx.fillRect(x + 1, y + 1, w - 2, topH - 2);
      ctx.fillStyle = '#4a3d2d';
      ctx.fillRect(x, y + topH, w, faceH);
      // Zeszyt na biurku
      ctx.fillStyle = '#d8d2bf';
      ctx.fillRect(x + 6, y + 3, 8, 5);
      ctx.fillStyle = '#5f6f72';
      ctx.fillRect(x + 16, y + 4, 4, 2);
      break;
    }
    case 'child_bed': {
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 2, y + 3, w - 4, topH - 4);
      ctx.fillStyle = '#ded6c1';
      ctx.fillRect(x + 4, y + 4, w - 8, 8);
      ctx.fillStyle = '#6f7d69';
      ctx.fillRect(x + 2, y + 14, w - 4, topH - 14);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x + 2, y + 22, w - 4, 3);
      ctx.fillStyle = '#3d3126';
      ctx.fillRect(x, y + topH, w, faceH);
      break;
    }
    case 'toy_chest': {
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#9e6a4f';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#66412f';
      ctx.fillRect(x, y + topH, w, faceH);
      ctx.fillStyle = '#3b281e';
      ctx.fillRect(x + Math.floor(w / 2) - 2, y + topH + 1, 4, 2);
      break;
    }
    default: {
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#4a3d2d';
      ctx.fillRect(x, y + topH, w, faceH);
      break;
    }
  }
}

/** Rysuje górne krawędzie murów (wall caps), ściany działowe, futryny oraz front południowy. */
function drawWallCapsAndEntry(ctx, floor) {
  const { w, h, wallThickness: t, southWallFaceH, door } = floor;
  const southRightX = door.x + door.w;
  const southRightW = w - southRightX;

  // Górne powierzchnie murów zewnętrznych (#363028)
  ctx.fillStyle = PALETTE.wallCap;
  ctx.fillRect(0, 0, w, t);                         // północna
  ctx.fillRect(0, 0, t, h);                         // zachodnia
  ctx.fillRect(w - t, 0, t, h);                     // wschodnia
  ctx.fillRect(0, door.y, door.x, t);               // południowa (lewa)
  ctx.fillRect(southRightX, door.y, southRightW, t);// południowa (prawa)

  // Górne powierzchnie murów działowych (z przerwami na drzwi D1..D5)
  ctx.fillRect(126, 8, 6, 64);      // lewa działowa góra (8..72)
  ctx.fillRect(126, 92, 6, 36);     // lewa działowa środek (92..128)
  ctx.fillRect(126, 148, 6, 28);    // lewa działowa dół (148..176)

  ctx.fillRect(188, 8, 6, 64);      // prawa działowa góra
  ctx.fillRect(188, 92, 6, 36);     // prawa działowa środek
  ctx.fillRect(188, 148, 6, 28);    // prawa działowa dół

  ctx.fillRect(8, 96, 118, 6);      // Salon / Kuchnia
  ctx.fillRect(194, 96, 118, 6);    // Sypialnia / Pokój dziecka
  ctx.fillRect(132, 54, 19, 6);     // Łazienka / Hall (lewa)
  ctx.fillRect(169, 54, 19, 6);     // Łazienka / Hall (prawa)

  // Subtelny highlight na górnych krawędziach murów
  ctx.fillStyle = PALETTE.wallCapHi;
  ctx.fillRect(1, 1, w - 2, 1);
  ctx.fillRect(1, 1, 1, h - 2);
  ctx.fillRect(w - t + 1, 1, 1, h - 2);
  ctx.fillRect(8, 97, 118, 1);
  ctx.fillRect(194, 97, 118, 1);
  ctx.fillRect(132, 55, 19, 1);
  ctx.fillRect(169, 55, 19, 1);

  // Futryny drzwi wewnętrznych D1..D4 (pionowych)
  ctx.fillStyle = PALETTE.doorFrame;
  const vDoors = [
    [126, 72, 20], [126, 128, 20],
    [188, 72, 20], [188, 128, 20]
  ];
  for (let i = 0; i < vDoors.length; i++) {
    const [dx, dy, dh] = vDoors[i];
    ctx.fillRect(dx, dy - 1, 6, 2);
    ctx.fillRect(dx, dy + dh - 1, 6, 2);
  }
  // Futryny D5 na koronie muru
  ctx.fillRect(150, 54, 2, 6);
  ctx.fillRect(168, 54, 2, 6);

  // Cienka południowa ścianka frontowa zewnętrzna (~80°, 5 px)
  const faceY = h;
  ctx.fillStyle = PALETTE.wallSouthFace;
  ctx.fillRect(0, faceY, door.x, southWallFaceH);
  ctx.fillRect(southRightX, faceY, southRightW, southWallFaceH);
  ctx.fillStyle = PALETTE.wallSouthBase;
  ctx.fillRect(0, faceY + southWallFaceH - 1, door.x, 1);
  ctx.fillRect(southRightX, faceY + southWallFaceH - 1, southRightW, 1);

  // Dwa okna na południowej elewacji (spójne z fasadą Domu Głównego na zewnątrz)
  const southWinXs = [54, w - 76];
  for (let i = 0; i < southWinXs.length; i++) {
    const wx = southWinXs[i];
    ctx.fillStyle = PALETTE.windowFrame;
    ctx.fillRect(wx, faceY + 1, 22, 3);
    ctx.fillStyle = '#252c2e';
    ctx.fillRect(wx + 1, faceY + 1, 20, 2);
  }

  // Drzwi wejściowe (24 px na dole po środku Hallu) + próg i cień
  ctx.fillStyle = PALETTE.doorFrame;
  ctx.fillRect(door.x - 1, door.y, 2, t + southWallFaceH);
  ctx.fillRect(door.x + door.w - 1, door.y, 2, t + southWallFaceH);

  ctx.fillStyle = PALETTE.doorThreshold;
  ctx.fillRect(door.x + 1, door.y, door.w - 2, t);
  ctx.fillStyle = PALETTE.doorThresholdHi;
  ctx.fillRect(door.x + 2, door.y + 1, door.w - 4, 2);

  ctx.fillStyle = PALETTE.doorFrame;
  ctx.fillRect(door.x + 1, faceY, door.w - 2, southWallFaceH);
  ctx.fillStyle = PALETTE.doorShadow;
  ctx.fillRect(door.x, door.y - door.shadowH, door.w, door.shadowH);
  ctx.fillRect(door.x - 1, faceY + southWallFaceH, door.w + 2, door.shadowH);
}

/** Rysuje dyskretną etykietę aktywnej lokacji w przestrzeni ekranu 960×540. */
function drawInteriorHeader(ctx, interior, alpha) {
  const floorLabel = interior.currentFloor === 0 ? 'PARTER' : `PIĘTRO ${interior.currentFloor}`;
  const title = `${interior.label}  •  ${floorLabel}`;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '10px monospace';
  const textW = Math.ceil(ctx.measureText(title).width);
  const boxW = textW + 16;
  const boxH = 16;
  const boxX = Math.floor((INTERIOR_VIEW_W - boxW) / 2);
  const boxY = 10;

  ctx.fillStyle = PALETTE.labelBg;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = PALETTE.labelBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);

  ctx.fillStyle = PALETTE.labelText;
  ctx.textBaseline = 'middle';
  ctx.fillText(title, boxX + 8, boxY + Math.floor(boxH / 2) + 1);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Renderuje wnętrze budynku (Wariant C: obrócone pod kątem domu i skalowane na tle podwórza).
 * Funkcja wyłącznie odczytuje stan (nie modyfikuje obiektów `interior` ani `family`).
 */
export function renderInterior(ctx, interior, family, variant, drawCharacter, options = null) {
  const floor = getActiveFloor(interior);
  if (!floor) return;

  const opts = options || {};
  const centerX = opts.centerX !== undefined ? opts.centerX : INTERIOR_VIEW_W / 2;
  const centerY = opts.centerY !== undefined ? opts.centerY : INTERIOR_VIEW_H / 2;
  const angle = opts.angle !== undefined ? opts.angle : (interior.angle || 0);
  const zoom = opts.zoom !== undefined ? opts.zoom : INTERIOR_ZOOM;
  const alpha = opts.alpha !== undefined ? opts.alpha : 1;

  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(centerX, centerY);
  if (angle !== 0) ctx.rotate(angle);
  if (zoom !== 1) ctx.scale(zoom, zoom);
  ctx.translate(-floor.w / 2, -floor.h / 2);

  drawExteriorFrame(ctx, floor);
  drawRoomsFloors(ctx, floor);
  drawFloorProps(ctx, floor);
  drawNorthInnerWalls(ctx, floor);
  drawWindowLightBeams(ctx, floor);

  // Y-sorting brył mebli razem z 3 członkami rodziny (bez mutacji stanu)
  const renderList = [];
  for (let i = 0; i < floor.furniture.length; i++) {
    const item = floor.furniture[i];
    renderList.push({ type: 'furniture', item, sortY: item.sortY });
  }
  for (let i = 0; i < family.length; i++) {
    const ch = family[i];
    renderList.push({ type: 'character', ch, sortY: ch.y });
  }
  renderList.sort((a, b) => a.sortY - b.sortY);

  for (let i = 0; i < renderList.length; i++) {
    const entry = renderList[i];
    if (entry.type === 'furniture') {
      drawFurnitureItem(ctx, entry.item);
    } else {
      drawCharacter(ctx, entry.ch, variant);
    }
  }

  drawWallCapsAndEntry(ctx, floor);
  ctx.restore();

  drawInteriorHeader(ctx, interior, alpha);
}
