// interiors.js — stan lokacji (exterior ↔ interior), deterministyczny seed domu
// oraz wielokondygnacyjne wnętrze 5-pokojowego domu z lat 90. (Wariant C2: -3.5°, głębia 3D ~60°, pixel art 1:1).
// Separacja odpowiedzialności:
// - State/Data: createLocationState(), hashLocationSeed(), mulberry32(), buildFloor0()
// - Logic:      enterInterior(), exitInterior(), getInteriorExitTrigger(), getActiveFloor(), getFloorDimAlpha()
// - Renderer:   renderInterior() (wyłącznie odczyt stanu)

import { makeObb } from './engine.js';

export const INTERIOR_VIEW_W = 960;
export const INTERIOR_VIEW_H = 540;
export const INTERIOR_W = 328;
export const INTERIOR_H = 212;
export const INTERIOR_ZOOM = 1.68;
export const INTERIOR_TARGET_ANGLE = -3.5 * Math.PI / 180;
export const INTERIOR_TRANSITION_SEC = 0.45;

export const WALL_THICKNESS = 4;
export const INNER_WALL_THICKNESS = 4;
export const NORTH_WALL_FACE_H = 20;
export const INNER_NORTH_FACE_H = 18;
export const SOUTH_WALL_FACE_H = 6;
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

// Paleta wnętrz z lat 90. zgodna z STYLE_GUIDE.md §5 (zgaszony realizm post-apo)
const PALETTE = {
  outsideShadow: 'rgba(0,0,0,0.54)',
  wallOutline: '#221e18',
  wallCap: '#342e27',
  wallCapHi: '#494136',
  wallCapShade: '#26211b',
  wallSouthFace: '#6e6656',
  wallSouthBase: '#453e34',
  wallNorthPlaster: '#807764',
  wallNorthPlasterStripe: '#756d5b',
  wallNorthPlasterHi: '#8f8672',
  wallNorthTopShade: 'rgba(0,0,0,0.22)',
  wallNorthBath: '#6c7b7d',
  wallNorthBathTileB: '#647375',
  wallNorthBathSeam: '#566466',
  wallNorthBathTrim: '#4c595b',
  wallNorthKitchenTop: '#7d7664',
  wallNorthKitchenWainscot: '#6b7265',
  wallNorthKitchenSeam: '#5d6358',
  wallNorthKitchenRail: '#514536',
  baseboard: '#3a2f24',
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

  wallAOStrong: 'rgba(0,0,0,0.26)',
  wallAOSoft: 'rgba(0,0,0,0.12)',
  wallCastShadow: 'rgba(0,0,0,0.20)',
  furnitureShadow: 'rgba(0,0,0,0.34)',
  sunlightBeam: 'rgba(232,216,172,0.14)',
  sunlightCore: 'rgba(244,230,188,0.10)',

  doorFrame: '#362b21',
  doorFrameHi: '#524132',
  doorThreshold: '#4e3f31',
  doorThresholdHi: '#62503e',
  doorShadow: 'rgba(0,0,0,0.36)',

  windowFrame: '#3b3126',
  windowFrameHi: '#544636',
  windowGlass: '#8ba09e',
  windowGlassDeep: '#768b8a',
  windowGlint: '#c4d4cc',
  windowSill: '#a69b84',
  windowSillShade: '#5d5547',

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

/** Buduje parter (`floor: 0`) 5-pokojowego domu wiejskiego z lat 90. + centralny Hall (głębia 3D ~60°). */
function buildFloor0(record) {
  const w = INTERIOR_W;
  const h = INTERIOR_H;
  const t = WALL_THICKNESS;
  const innerX = t;
  const innerY = t;
  const innerW = w - t * 2;
  const innerH = h - t * 2;

  const doorX = Math.floor((w - ENTRY_DOOR_W) / 2); // 152
  const doorY = h - t;                              // 208
  const searchedSet = new Set(record.searched || []);

  // 5 pokoi + centralny Hall (wszystkie pokoje otwierają się bezpośrednio na Hall)
  // Kolumny: lewa 4..128 (124), środek 132..196 (64), prawa 200..324 (124)
  const rooms = [
    { id: 'salon',          name: 'Salon',              x: 4,   y: 4,   w: 124, h: 104, floorType: 'wood',     wallStyle: 'plaster', northFaceH: NORTH_WALL_FACE_H },
    { id: 'kitchen',        name: 'Kuchnia',            x: 4,   y: 112, w: 124, h: 96,  floorType: 'linoleum', wallStyle: 'kitchen', northFaceH: INNER_NORTH_FACE_H },
    { id: 'bathroom',       name: 'Łazienka',           x: 132, y: 4,   w: 64,  h: 58,  floorType: 'tile',     wallStyle: 'bath',    northFaceH: NORTH_WALL_FACE_H },
    { id: 'hall',           name: 'Hall',               x: 132, y: 66,  w: 64,  h: 142, floorType: 'wood',     wallStyle: 'plaster', northFaceH: INNER_NORTH_FACE_H },
    { id: 'master_bedroom', name: 'Sypialnia rodziców', x: 200, y: 4,   w: 124, h: 104, floorType: 'wood',     wallStyle: 'plaster', northFaceH: NORTH_WALL_FACE_H },
    { id: 'child_room',     name: 'Pokój dziecka',      x: 200, y: 112, w: 124, h: 96,  floorType: 'wood',     wallStyle: 'plaster', northFaceH: INNER_NORTH_FACE_H }
  ];

  // Otwory drzwiowe (wewnętrzne 20 px, zewnętrzne 24 px)
  const doors = [
    { id: 'D1', orientation: 'vertical',   x: 128, y: 85,  w: 4,  h: 20, rooms: ['salon', 'hall'] },
    { id: 'D2', orientation: 'vertical',   x: 128, y: 152, w: 4,  h: 20, rooms: ['kitchen', 'hall'] },
    { id: 'D3', orientation: 'vertical',   x: 196, y: 85,  w: 4,  h: 20, rooms: ['hall', 'master_bedroom'] },
    { id: 'D4', orientation: 'vertical',   x: 196, y: 152, w: 4,  h: 20, rooms: ['hall', 'child_room'] },
    { id: 'D5', orientation: 'horizontal', x: 154, y: 62,  w: 20, h: 4,  rooms: ['bathroom', 'hall'] }
  ];

  // Okna na północnej ścianie zewnętrznej (rama, podział szyb, parapet, skośna smuga światła)
  const windows = [
    { x: 46,  y: 7, w: 32, h: 12, beamLen: 46, floorY: 24, roomYMax: 106 },
    { x: 136, y: 8, w: 14, h: 10, beamLen: 22, floorY: 24, roomYMax: 60 },
    { x: 224, y: 7, w: 32, h: 12, beamLen: 46, floorY: 24, roomYMax: 106 }
  ];

  // Detale na wysokich ścianach północnych (klimat lat 90. i głębia 3D)
  const wallDecors = [
    { kind: 'picture',         x: 92,  y: 7,   w: 18, h: 12 }, // ramka ze zdjęciem/obrazkiem w salonie
    { kind: 'kitchen_cabinet', x: 32,  y: 114, w: 26, h: 11 }, // wisząca szafka kuchenna (lewa)
    { kind: 'kitchen_cabinet', x: 62,  y: 114, w: 28, h: 11 }, // wisząca szafka kuchenna (prawa)
    { kind: 'mirror',          x: 155, y: 7,   w: 14, h: 12 }, // lustro z ramą nad umywalką w łazience
    { kind: 'coat_rack',       x: 136, y: 72,  w: 14, h: 6  }, // wieszak ścienny w hallu
    { kind: 'barometer',       x: 179, y: 69,  w: 11, h: 11 }, // okrągły barometr / zegar ścienny w hallu
    { kind: 'poster',          x: 236, y: 114, w: 22, h: 12 }  // plakat w pokoju dziecka
  ];

  // Płaskie elementy podłogowe bez kolizji (dywany, chodnik, wycieraczka, właz do piwnicy)
  const floorProps = [
    { kind: 'rug_salon',    x: 32,  y: 48,  w: 56, h: 36 },
    { kind: 'rug_master',   x: 214, y: 58,  w: 48, h: 30 },
    { kind: 'rug_child',    x: 224, y: 162, w: 42, h: 22 },
    { kind: 'hall_runner',  x: 155, y: 96,  w: 18, h: 90 },
    { kind: 'doormat',      x: 152, y: 198, w: 24, h: 8  },
    { kind: 'cellar_hatch', x: 92,  y: 182, w: 24, h: 18 } // wizualny właz do piwnicy (pod przyszły floor: -1)
  ];

  // Katalog mebli z lat 90. (pełniejsze bryły 3D: większa przednia ścianka 6–9 px + detale + kolizje)
  const furniture = [
    // SALON
    makeFurniture('salon_wall_unit', 'salon', 'wall_unit',    'Meblościanka',  10, 24, 66, 19, 9, true,  searchedSet),
    makeFurniture('salon_tv_crt',    'salon', 'tv_crt',       'Telewizor CRT', 84, 24, 24, 18, 8, false, searchedSet),
    makeFurniture('salon_armchair',  'salon', 'armchair',     'Fotel',         10, 52, 20, 20, 6, false, searchedSet),
    makeFurniture('salon_table',     'salon', 'coffee_table', 'Ława',          42, 56, 32, 16, 5, false, searchedSet),
    makeFurniture('salon_sofa',      'salon', 'sofa',         'Sofa',          34, 80, 50, 22, 7, true,  searchedSet),

    // KUCHNIA
    makeFurniture('kitchen_fridge',   'kitchen', 'fridge',         'Lodówka',       10, 128, 17, 20, 9, true,  searchedSet),
    makeFurniture('kitchen_stove',    'kitchen', 'stove',          'Kuchenka',      31, 130, 22, 18, 7, true,  searchedSet),
    makeFurniture('kitchen_sink',     'kitchen', 'sink',           'Zlew',          55, 130, 22, 17, 6, true,  searchedSet),
    makeFurniture('kitchen_cupboard', 'kitchen', 'cupboard',       'Kredens',       80, 129, 32, 18, 8, true,  searchedSet),
    makeFurniture('kitchen_table',    'kitchen', 'oilcloth_table', 'Stół z ceratą', 26, 168, 38, 24, 7, true,  searchedSet),
    makeFurniture('kitchen_chair_l',  'kitchen', 'chair',          'Krzesło',       14, 174, 10, 12, 4, false, searchedSet),
    makeFurniture('kitchen_chair_r',  'kitchen', 'chair',          'Krzesło',       66, 174, 10, 12, 4, false, searchedSet),

    // ŁAZIENKA
    makeFurniture('bath_tub',    'bathroom', 'bathtub',     'Wanna',    133, 26, 17, 33, 6, true,  searchedSet),
    makeFurniture('bath_sink',   'bathroom', 'bath_sink',   'Umywalka', 155, 24, 14, 13, 5, true,  searchedSet),
    makeFurniture('bath_toilet', 'bathroom', 'toilet',      'Toaleta',  179, 24, 13, 15, 5, false, searchedSet),
    makeFurniture('bath_shelf',  'bathroom', 'towel_shelf', 'Półka',    183, 44, 11, 15, 5, true,  searchedSet),

    // SYPIALNIA RODZICÓW
    makeFurniture('master_wardrobe',   'master_bedroom', 'wardrobe',   'Szafa',            205, 22, 42, 20, 9, true, searchedSet),
    makeFurniture('master_nightstand', 'master_bedroom', 'nightstand', 'Stolik nocny',     253, 24, 16, 16, 6, true, searchedSet),
    makeFurniture('master_bed',        'master_bedroom', 'double_bed', 'Łóżko małżeńskie', 273, 23, 44, 52, 8, true, searchedSet),
    makeFurniture('master_dresser',    'master_bedroom', 'dresser',    'Komoda',           276, 86, 40, 18, 8, true, searchedSet),

    // POKÓJ DZIECKA
    makeFurniture('child_shelf',     'child_room', 'bookshelf', 'Półka',                204, 129, 26, 16, 7, true,  searchedSet),
    makeFurniture('child_desk',      'child_room', 'desk',      'Biurko',               234, 130, 34, 18, 7, true,  searchedSet),
    makeFurniture('child_chair',     'child_room', 'chair',     'Krzesło',              246, 150, 10, 11, 4, false, searchedSet),
    makeFurniture('child_bed',       'child_room', 'child_bed', 'Łóżko dziecka',        288, 130, 28, 52, 7, true,  searchedSet),
    makeFurniture('child_toy_chest', 'child_room', 'toy_chest', 'Skrzynia z zabawkami', 232, 188, 26, 16, 7, true,  searchedSet)
  ];

  // Szczelne kolidery ścian zewnętrznych, działowych (z otworami drzwiowymi) oraz mebli
  const guard = 12;
  const colliders = [
    // Ściany zewnętrzne (północna obejmuje korona 4 px + lico 20 px do y=23, 1 px bufor przy listwie)
    makeWallCollider(-guard, -guard, w + guard, 23),
    makeWallCollider(-guard, -guard, innerX, h + guard),
    makeWallCollider(w - t, -guard, w + guard, h + guard),
    makeWallCollider(-guard, doorY, doorX, h + guard),
    makeWallCollider(doorX + ENTRY_DOOR_W, doorY, w + guard, h + guard),
    makeWallCollider(doorX, h - 3, doorX + ENTRY_DOOR_W, h + guard),

    // Lewa ściana działowa (x = 128..132) z drzwiami D1 (85..105) i D2 (152..172)
    makeWallCollider(128, 4,   132, 85),
    makeWallCollider(128, 105, 132, 152),
    makeWallCollider(128, 172, 132, 208),

    // Prawa ściana działowa (x = 196..200) z drzwiami D3 (85..105) i D4 (152..172)
    makeWallCollider(196, 4,   200, 85),
    makeWallCollider(196, 105, 200, 152),
    makeWallCollider(196, 172, 200, 208),

    // Poziome ściany działowe (korona 4 px + widoczna ściana północna 18 px, do y=129)
    makeWallCollider(4,   108, 128, 129),
    makeWallCollider(200, 108, 324, 129),

    // Ściana Łazienka / Hall (y = 62..83) z drzwiami D5 (x = 154..174)
    makeWallCollider(132, 62, 154, 83),
    makeWallCollider(174, 62, 196, 83)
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
function buildActiveInterior(record, buildingId, angle = INTERIOR_TARGET_ANGLE) {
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
export function enterInterior(locationState, buildingId, returnX, returnY, angle = INTERIOR_TARGET_ANGLE) {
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
// RENDERER WNĘTRZA (wyłącznie odczyt stanu, pixel art 1:1, głębia 3D ~60°)
// ============================================================================

/** Rysuje zewnętrzny cień rzucany przez bryłę domu i jej ciemny obrys. */
function drawExteriorFrame(ctx, floor) {
  const { w, h, southWallFaceH } = floor;
  ctx.fillStyle = PALETTE.outsideShadow;
  ctx.fillRect(-6, 6, w + 7, h + southWallFaceH + 3);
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

    // Cień kontaktowy (ambient occlusion) przy listwie przypodłogowej i prawej ścianie
    ctx.fillStyle = PALETTE.wallAOStrong;
    ctx.fillRect(r.x, fy, r.w, 2);
    ctx.fillStyle = PALETTE.wallAOSoft;
    ctx.fillRect(r.x, fy + 2, r.w, 3);
    ctx.fillStyle = PALETTE.wallCastShadow;
    ctx.fillRect(r.x + r.w - 3, fy + 2, 3, fh - 2);
  }

  // Deterministyczne łączenia desek
  ctx.fillStyle = PALETTE.woodSeam;
  for (let i = 0; i < woodJoints.length; i++) {
    const j = woodJoints[i];
    ctx.fillRect(j.x, j.y, 1, j.h);
  }

  // Progi otworów drzwiowych między pokojami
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
      ctx.fillRect(d.x, d.y + d.h + INNER_NORTH_FACE_H, d.w, 3);
    }
  }
}

/** Rysuje wysokie wewnętrzne ściany północne (18–20 px), tapetę/lamperię, okna i dekoracje lat 90. */
function drawNorthInnerWalls(ctx, floor) {
  const { rooms, windows, wallDecors, doors } = floor;

  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    const nh = r.northFaceH;

    if (r.wallStyle === 'bath') {
      // Łazienka: płytki ścienne 6×5 + pas dekoracyjny
      ctx.fillStyle = PALETTE.wallNorthBath;
      ctx.fillRect(r.x, r.y, r.w, nh);
      for (let py = r.y; py < r.y + nh - 2; py += 5) {
        for (let px = r.x; px < r.x + r.w; px += 6) {
          const odd = ((Math.floor((px - r.x) / 6) + Math.floor((py - r.y) / 5)) & 1) === 1;
          if (odd) {
            ctx.fillStyle = PALETTE.wallNorthBathTileB;
            ctx.fillRect(px, py, Math.min(6, r.x + r.w - px), Math.min(5, r.y + nh - 2 - py));
          }
        }
      }
      ctx.fillStyle = PALETTE.wallNorthBathSeam;
      for (let px = r.x + 6; px < r.x + r.w; px += 6) ctx.fillRect(px, r.y, 1, nh - 2);
      for (let py = r.y + 5; py < r.y + nh - 2; py += 5) ctx.fillRect(r.x, py, r.w, 1);
      ctx.fillStyle = PALETTE.wallNorthBathTrim;
      ctx.fillRect(r.x, r.y + 5, r.w, 1);
    } else if (r.wallStyle === 'kitchen') {
      // Kuchnia: górny tynk + dolna lamperia/płytki kuchenne z listwą dzielącą
      const wainscotH = 8;
      const splitY = r.y + nh - 2 - wainscotH;
      ctx.fillStyle = PALETTE.wallNorthKitchenTop;
      ctx.fillRect(r.x, r.y, r.w, splitY - r.y);
      ctx.fillStyle = PALETTE.wallNorthKitchenWainscot;
      ctx.fillRect(r.x, splitY, r.w, wainscotH);
      ctx.fillStyle = PALETTE.wallNorthKitchenSeam;
      for (let px = r.x + 6; px < r.x + r.w; px += 6) ctx.fillRect(px, splitY, 1, wainscotH);
      ctx.fillRect(r.x, splitY + 4, r.w, 1);
      ctx.fillStyle = PALETTE.wallNorthKitchenRail;
      ctx.fillRect(r.x, splitY, r.w, 1);
    } else {
      // Salon, Sypialnie, Hall: wyblakła tapeta z pionowym deseniem z lat 90.
      ctx.fillStyle = PALETTE.wallNorthPlaster;
      ctx.fillRect(r.x, r.y, r.w, nh);
      ctx.fillStyle = PALETTE.wallNorthPlasterStripe;
      for (let px = r.x + 3; px < r.x + r.w; px += 6) {
        ctx.fillRect(px, r.y + 2, 2, nh - 4);
      }
      ctx.fillStyle = PALETTE.wallNorthPlasterHi;
      ctx.fillRect(r.x, r.y + 2, r.w, 1);
    }

    // Cień pod górną krawędzią muru (depth under wall cap)
    ctx.fillStyle = PALETTE.wallNorthTopShade;
    ctx.fillRect(r.x, r.y, r.w, 2);

    // Listwa przypodłogowa (2 px)
    ctx.fillStyle = PALETTE.baseboardHi;
    ctx.fillRect(r.x, r.y + nh - 2, r.w, 1);
    ctx.fillStyle = PALETTE.baseboard;
    ctx.fillRect(r.x, r.y + nh - 1, r.w, 1);
  }

  // Wycięcie i drewniana futryna z nadprożem dla drzwi poziomych D5 (Łazienka ↔ Hall)
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (d.orientation !== 'horizontal') continue;
    const faceTop = d.y + d.h;
    // Prześwit podłogi i progu w otworze drzwiowym
    ctx.fillStyle = PALETTE.woodFloorA;
    ctx.fillRect(d.x + 1, faceTop, d.w - 2, INNER_NORTH_FACE_H);
    ctx.fillStyle = PALETTE.doorThreshold;
    ctx.fillRect(d.x + 1, faceTop, d.w - 2, 5);
    ctx.fillStyle = PALETTE.doorThresholdHi;
    ctx.fillRect(d.x + 2, faceTop + 1, d.w - 4, 3);
    // Pionowe futryny po bokach otworu
    ctx.fillStyle = PALETTE.doorFrame;
    ctx.fillRect(d.x - 1, faceTop, 3, INNER_NORTH_FACE_H);
    ctx.fillRect(d.x + d.w - 2, faceTop, 3, INNER_NORTH_FACE_H);
    ctx.fillStyle = PALETTE.doorFrameHi;
    ctx.fillRect(d.x, faceTop + 2, 1, INNER_NORTH_FACE_H - 3);
    ctx.fillRect(d.x + d.w - 1, faceTop + 2, 1, INNER_NORTH_FACE_H - 3);
    // Drewniane nadproże na górze przejścia (3D otwór w ścianie)
    ctx.fillStyle = PALETTE.doorFrame;
    ctx.fillRect(d.x - 1, faceTop, d.w + 2, 3);
    ctx.fillStyle = PALETTE.doorFrameHi;
    ctx.fillRect(d.x, faceTop + 1, d.w, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(d.x + 2, faceTop + 3, d.w - 4, 2);
  }

  // Okna na północnej ścianie zewnętrznej (rama, podział szyb, blik, jasny parapet)
  for (let i = 0; i < windows.length; i++) {
    const win = windows[i];
    // Cień wnęki okiennej
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(win.x - 1, win.y + 1, win.w + 2, win.h + 2);
    // Drewniana rama zewnętrzna
    ctx.fillStyle = PALETTE.windowFrame;
    ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.fillStyle = PALETTE.windowFrameHi;
    ctx.fillRect(win.x + 1, win.y, win.w - 2, 1);
    // Szyba
    ctx.fillStyle = PALETTE.windowGlass;
    ctx.fillRect(win.x + 2, win.y + 2, win.w - 4, win.h - 4);
    ctx.fillStyle = PALETTE.windowGlassDeep;
    ctx.fillRect(win.x + 2, win.y + 2, win.w - 4, 2);
    // Podział szyb (szpros pionowy i poziomy)
    ctx.fillStyle = PALETTE.windowFrame;
    const midX = win.x + Math.floor(win.w / 2);
    const midY = win.y + Math.floor(win.h / 2);
    ctx.fillRect(midX, win.y + 1, 1, win.h - 2);
    if (win.w >= 20) {
      ctx.fillRect(win.x + 2, midY, win.w - 4, 1);
    }
    // Skośne bliki na szybach
    ctx.fillStyle = PALETTE.windowGlint;
    ctx.fillRect(win.x + 3, win.y + 3, 4, 1);
    ctx.fillRect(win.x + 4, win.y + 4, 3, 1);
    if (win.w >= 20) {
      ctx.fillRect(midX + 2, win.y + 3, 4, 1);
      ctx.fillRect(midX + 3, win.y + 4, 3, 1);
    }
    // Jasny parapet wystający pod oknem
    ctx.fillStyle = PALETTE.windowSill;
    ctx.fillRect(win.x - 1, win.y + win.h, win.w + 2, 2);
    ctx.fillStyle = PALETTE.windowSillShade;
    ctx.fillRect(win.x - 1, win.y + win.h + 2, win.w + 2, 1);
  }

  // Dekoracje na wysokich ścianach północnych
  for (let i = 0; i < wallDecors.length; i++) {
    const d = wallDecors[i];
    if (d.kind === 'picture') {
      // Salon: drewniana ramka ze zdjęciem/obrazkiem (krajobraz lat 90.)
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(d.x - 1, d.y + 1, d.w + 1, d.h);
      ctx.fillStyle = '#473626';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = '#634c35';
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
      // Płótno: wyblakłe niebo, wzgórze i dom
      ctx.fillStyle = '#9aa8a0';
      ctx.fillRect(d.x + 2, d.y + 2, d.w - 4, 4);
      ctx.fillStyle = '#6f7858';
      ctx.fillRect(d.x + 2, d.y + 6, d.w - 4, d.h - 8);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(d.x + 6, d.y + 5, 4, 3);
      ctx.fillStyle = '#d4c8a8';
      ctx.fillRect(d.x + 12, d.y + 3, 2, 2);
    } else if (d.kind === 'kitchen_cabinet') {
      // Kuchnia: wisząca szafka kuchenna z 2 drzwiczkami i uchwytami
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(d.x - 1, d.y + 2, d.w + 1, d.h);
      ctx.fillStyle = '#5c4b39';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = '#705c47';
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 3);
      ctx.fillStyle = '#3d3124';
      ctx.fillRect(d.x, d.y + d.h - 2, d.w, 2);
      // Podział drzwiczek + uchwyty
      const mid = d.x + Math.floor(d.w / 2);
      ctx.fillStyle = '#3a2e22';
      ctx.fillRect(mid, d.y + 1, 1, d.h - 3);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(mid - 3, d.y + d.h - 5, 1, 2);
      ctx.fillRect(mid + 2, d.y + d.h - 5, 1, 2);
    } else if (d.kind === 'mirror') {
      // Łazienka: wyraźne lustro z ramą i małą półeczką nad umywalką
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(d.x - 1, d.y + 1, d.w + 1, d.h + 1);
      ctx.fillStyle = '#394345';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = '#8fa6a8';
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
      ctx.fillStyle = '#c7d8d5';
      ctx.fillRect(d.x + 2, d.y + 2, 3, 2);
      ctx.fillRect(d.x + 4, d.y + 4, 2, 3);
      ctx.fillRect(d.x + 8, d.y + 2, 2, 2);
      // Półeczka pod lustrem
      ctx.fillStyle = '#b7b09c';
      ctx.fillRect(d.x, d.y + d.h, d.w, 1);
    } else if (d.kind === 'barometer') {
      // Hall: okrągły barometr / zegar ścienny (gotowy wizualnie pod system pogody)
      const cx = d.x + Math.floor(d.w / 2);
      const cy = d.y + Math.floor(d.h / 2);
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.fillRect(d.x, d.y + 2, d.w, d.h - 2);
      // Mosiężno-drewniana okrągła obudowa (pixel-art circle)
      ctx.fillStyle = '#473626';
      ctx.fillRect(d.x + 2, d.y, d.w - 4, d.h);
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
      ctx.fillRect(d.x, d.y + 2, d.w, d.h - 4);
      // Złotawy pierścień
      ctx.fillStyle = '#9c8354';
      ctx.fillRect(d.x + 2, d.y + 1, d.w - 4, d.h - 2);
      ctx.fillRect(d.x + 1, d.y + 2, d.w - 2, d.h - 4);
      // Kremowa tarcza
      ctx.fillStyle = '#d4cab0';
      ctx.fillRect(d.x + 2, d.y + 2, d.w - 4, d.h - 4);
      // Podziałka (12, 3, 6, 9) i wskazówka barometru
      ctx.fillStyle = '#5c5244';
      ctx.fillRect(cx, d.y + 2, 1, 1);
      ctx.fillRect(cx, d.y + d.h - 3, 1, 1);
      ctx.fillRect(d.x + 2, cy, 1, 1);
      ctx.fillRect(d.x + d.w - 3, cy, 1, 1);
      // Wskazówka
      ctx.fillStyle = '#24201a';
      ctx.fillRect(cx, cy - 2, 1, 3);
      ctx.fillRect(cx + 1, cy - 1, 2, 1);
      ctx.fillStyle = '#8a3e30';
      ctx.fillRect(cx, cy, 1, 1);
    } else if (d.kind === 'coat_rack') {
      // Hall: mały drewniany wieszak ścienny z haczykami
      ctx.fillStyle = '#473626';
      ctx.fillRect(d.x, d.y, d.w, 3);
      ctx.fillStyle = '#5e4935';
      ctx.fillRect(d.x + 1, d.y, d.w - 2, 1);
      ctx.fillStyle = '#8c8374';
      ctx.fillRect(d.x + 2, d.y + 2, 1, 2);
      ctx.fillRect(d.x + 6, d.y + 2, 1, 2);
      ctx.fillRect(d.x + 11, d.y + 2, 1, 2);
    } else if (d.kind === 'poster') {
      // Pokój dziecka: wyraźny plakat z lat 90. (góry / niebo / rakieta)
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(d.x - 1, d.y + 1, d.w + 1, d.h);
      ctx.fillStyle = '#2e3638';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = '#4f6266';
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
      // Grafika na plakacie
      ctx.fillStyle = '#c9a66b';
      ctx.fillRect(d.x + 3, d.y + 2, 4, 4);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(d.x + 9, d.y + 4, 8, 5);
      ctx.fillStyle = '#d4cab0';
      ctx.fillRect(d.x + 11, d.y + 2, 4, 3);
      ctx.fillStyle = '#6f7d69';
      ctx.fillRect(d.x + 2, d.y + 8, d.w - 4, 2);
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
      ctx.fillRect(p.x + Math.floor(p.w / 2) - 6, p.y + Math.floor(p.h / 2) - 4, 12, 8);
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
      ctx.fillStyle = '#33281e';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#524030';
      ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      ctx.fillStyle = '#3d2f23';
      for (let py = p.y + 4; py < p.y + p.h - 1; py += 4) ctx.fillRect(p.x + 1, py, p.w - 2, 1);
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

/** Rysuje dłuższe, skośne smugi bladego światła dziennego wpadające z północnych okien na podłogę. */
function drawWindowLightBeams(ctx, floor) {
  const { windows } = floor;
  for (let i = 0; i < windows.length; i++) {
    const win = windows[i];
    const topY = win.floorY !== undefined ? win.floorY : (win.y + win.h + 3);
    const botY = Math.min(win.roomYMax, topY + win.beamLen);
    const slant = -Math.round((botY - topY) * 0.36);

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
    ctx.lineTo(win.x + win.w - 3 + Math.round(slant * 0.72), topY + Math.round((botY - topY) * 0.72));
    ctx.lineTo(win.x + 3 + Math.round(slant * 0.72), topY + Math.round((botY - topY) * 0.72));
    ctx.closePath();
    ctx.fill();
  }
}

/** Rysuje pojedynczy mebel w rzucie 3/4 (~60°): cień, blat górny, pełna przednia ścianka 3D (6–9 px) i detale lat 90. */
function drawFurnitureItem(ctx, f) {
  const { x, y, w, h, faceH, kind } = f;
  const topH = Math.max(5, h - faceH);
  const fy = y + topH;

  // Spójny cień rzucany w lewo-dół
  ctx.fillStyle = PALETTE.furnitureShadow;
  ctx.fillRect(x - 2, y + 3, w + 1, h - 1);

  switch (kind) {
    case 'wall_unit': {
      // Meblościanka z lat 90.: wysoki regał, szuflady z uchwytami i jasna witryna z szybkami
      ctx.fillStyle = '#5c4a39';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#705b46';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      // Przednia ścianka 3D
      ctx.fillStyle = '#423426';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#2d231a';
      ctx.fillRect(x, y + h - 1, w, 1);
      // Podziały 4 segmentów
      const segW = Math.floor(w / 4);
      for (let s = 1; s < 4; s++) {
        ctx.fillStyle = '#292018';
        ctx.fillRect(x + s * segW, y, 1, h);
      }
      // Segment 0 i 3: fronty szuflad z uchwytami
      ctx.fillStyle = '#33281d';
      ctx.fillRect(x + 2, fy + 4, segW - 4, 1);
      ctx.fillRect(x + 3 * segW + 2, fy + 4, w - 3 * segW - 4, 1);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + 6, fy + 2, 3, 1);
      ctx.fillRect(x + 6, fy + 6, 3, 1);
      ctx.fillRect(x + 3 * segW + 6, fy + 2, 3, 1);
      ctx.fillRect(x + 3 * segW + 6, fy + 6, 3, 1);
      // Segment 1 i 2: jasna witryna z szybkami i półką w środku
      for (let s = 1; s <= 2; s++) {
        const sx = x + s * segW + 2;
        const sw = segW - 4;
        ctx.fillStyle = '#8b9996';
        ctx.fillRect(sx, fy + 1, sw, faceH - 3);
        ctx.fillStyle = '#b4c2be';
        ctx.fillRect(sx + 1, fy + 1, 3, 1);
        ctx.fillStyle = '#4a3b2c';
        ctx.fillRect(sx, fy + 4, sw, 1);
      }
      break;
    }
    case 'tv_crt': {
      // Szafka RTV + obudowa TV CRT z ciemnym wypukłym kineskopem i czerwoną diodą
      ctx.fillStyle = '#47392b';
      ctx.fillRect(x, y + 3, w, h - 3);
      ctx.fillStyle = '#362b20';
      ctx.fillRect(x, fy + 4, w, faceH - 4);
      // Obudowa CRT
      ctx.fillStyle = '#b8ac8d';
      ctx.fillRect(x + 2, y, w - 4, topH);
      ctx.fillStyle = '#cbc0a1';
      ctx.fillRect(x + 3, y + 1, w - 6, 2);
      ctx.fillStyle = '#998e72';
      ctx.fillRect(x + 2, fy, w - 4, faceH - 2);
      // Ciemny wypukły kineskop
      ctx.fillStyle = '#2d312e';
      ctx.fillRect(x + 4, fy + 1, w - 11, faceH - 4);
      ctx.fillStyle = '#495450';
      ctx.fillRect(x + 5, fy + 1, w - 13, 1);
      ctx.fillRect(x + 5, fy + 2, 3, 1);
      // Panel przycisków i czerwona dioda zasilania
      ctx.fillStyle = '#38342e';
      ctx.fillRect(x + w - 6, fy + 1, 3, faceH - 4);
      ctx.fillStyle = '#b84234';
      ctx.fillRect(x + w - 5, fy + faceH - 4, 1, 1);
      // Antenka na górze
      ctx.fillStyle = '#2b2824';
      ctx.fillRect(x + Math.floor(w / 2) - 3, y + 3, 6, 1);
      ctx.fillRect(x + Math.floor(w / 2) - 4, y + 2, 2, 1);
      ctx.fillRect(x + Math.floor(w / 2) + 2, y + 2, 2, 1);
      break;
    }
    case 'sofa': {
      // Oliwkowa sofa z oparciem, siedziskiem, 3 poduszkami, podłokietnikami i frontem
      ctx.fillStyle = '#4b4e38';
      ctx.fillRect(x, y, w, h);
      // Oparcie tylne
      ctx.fillStyle = '#5e6247';
      ctx.fillRect(x + 3, y, w - 6, 5);
      ctx.fillStyle = '#6f7355';
      ctx.fillRect(x + 4, y + 1, w - 8, 2);
      // Poduszki siedziska
      ctx.fillStyle = '#787d5d';
      const cushionW = Math.floor((w - 10) / 3);
      for (let i = 0; i < 3; i++) {
        const cx = x + 5 + i * cushionW;
        ctx.fillRect(cx, y + 5, cushionW - 1, topH - 5);
        ctx.fillStyle = '#878c6a';
        ctx.fillRect(cx + 1, y + 6, cushionW - 3, 2);
        ctx.fillStyle = '#787d5d';
      }
      // Front siedziska i cokołu
      ctx.fillStyle = '#565940';
      ctx.fillRect(x + 4, fy, w - 8, faceH - 2);
      ctx.fillStyle = '#3f422f';
      ctx.fillRect(x, fy + faceH - 2, w, 2);
      // Podłokietniki
      ctx.fillStyle = '#62664a';
      ctx.fillRect(x, y + 1, 4, h - 3);
      ctx.fillRect(x + w - 4, y + 1, 4, h - 3);
      ctx.fillStyle = '#4d503a';
      ctx.fillRect(x, fy, 4, faceH - 1);
      ctx.fillRect(x + w - 4, fy, 4, faceH - 1);
      // Nóżki drewniane
      ctx.fillStyle = '#33281d';
      ctx.fillRect(x + 2, y + h - 1, 2, 1);
      ctx.fillRect(x + w - 4, y + h - 1, 2, 1);
      break;
    }
    case 'armchair': {
      // Fotel: oparcie, poduszka, podłokietniki, przednia ścianka
      ctx.fillStyle = '#544838';
      ctx.fillRect(x, y, w, h);
      // Oparcie
      ctx.fillStyle = '#6b5c46';
      ctx.fillRect(x + 3, y, w - 6, 5);
      // Siedzisko + poduszka
      ctx.fillStyle = '#7d6c54';
      ctx.fillRect(x + 4, y + 5, w - 8, topH - 5);
      ctx.fillStyle = '#8c7a60';
      ctx.fillRect(x + 5, y + 6, w - 10, 3);
      // Front
      ctx.fillStyle = '#594c3a';
      ctx.fillRect(x + 3, fy, w - 6, faceH - 1);
      ctx.fillStyle = '#3f3528';
      ctx.fillRect(x, fy + faceH - 2, w, 2);
      // Podłokietniki
      ctx.fillStyle = '#665843';
      ctx.fillRect(x, y + 1, 3, h - 3);
      ctx.fillRect(x + w - 3, y + 1, 3, h - 3);
      break;
    }
    case 'coffee_table': {
      // Ława z blatem, gazetą, kubkiem i widocznymi nogami + cieniem pod spodem
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 2);
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#7d6a50';
      ctx.fillRect(x + 1, y + 1, w - 2, topH - 2);
      // Listwa pod blatem i 2 przednie nogi
      ctx.fillStyle = '#4a3d2d';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = '#3b2f23';
      ctx.fillRect(x + 1, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 3, fy + 2, 2, faceH - 2);
      // Gazeta i kubek
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 5, y + 3, 8, 5);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x + 20, y + 4, 3, 3);
      break;
    }
    case 'fridge': {
      // Wysoka lodówka z podziałem na zamrażalnik i chłodziarkę + uchwyty
      ctx.fillStyle = '#d8d2bf';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#eae5d4';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      // Przedni front (zamrażalnik góra + chłodziarka dół)
      ctx.fillStyle = '#beb8a5';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#9c9685';
      ctx.fillRect(x, y + h - 1, w, 1);
      // Linia podziału drzwi zamrażalnika
      ctx.fillStyle = '#787366';
      ctx.fillRect(x, fy + 3, w, 1);
      // Uchwyty
      ctx.fillStyle = '#635f54';
      ctx.fillRect(x + w - 3, fy + 1, 1, 2);
      ctx.fillRect(x + w - 3, fy + 5, 1, 3);
      break;
    }
    case 'stove': {
      // Kuchenka: 4 palniki na górze + panel pokręteł + ciemna szyba piekarnika na froncie
      ctx.fillStyle = '#a89f8b';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#bab19d';
      ctx.fillRect(x + 1, y + 1, w - 2, 1);
      // 4 palniki
      ctx.fillStyle = '#2d2a26';
      ctx.fillRect(x + 3, y + 2, 5, 3);
      ctx.fillRect(x + 13, y + 2, 5, 3);
      ctx.fillRect(x + 3, y + 7, 5, 3);
      ctx.fillRect(x + 13, y + 7, 5, 3);
      // Przednia ścianka
      ctx.fillStyle = '#827a68';
      ctx.fillRect(x, fy, w, faceH);
      // Panel pokręteł
      ctx.fillStyle = '#3b3730';
      ctx.fillRect(x + 3, fy + 1, 2, 1);
      ctx.fillRect(x + 7, fy + 1, 2, 1);
      ctx.fillRect(x + 12, fy + 1, 2, 1);
      ctx.fillRect(x + 16, fy + 1, 2, 1);
      // Szyba piekarnika + uchwyt
      ctx.fillStyle = '#2b2824';
      ctx.fillRect(x + 3, fy + 3, w - 6, faceH - 4);
      ctx.fillStyle = '#484d4b';
      ctx.fillRect(x + 4, fy + 4, 4, 1);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + 4, fy + 2, w - 8, 1);
      break;
    }
    case 'sink': {
      // Zlew z komorą, kranem i szafką pod spodem
      ctx.fillStyle = '#b7ab8b';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#6f7778';
      ctx.fillRect(x + 3, y + 2, w - 6, topH - 4);
      ctx.fillStyle = '#535a5b';
      ctx.fillRect(x + 4, y + 3, w - 8, 2);
      ctx.fillStyle = '#a8b2b3';
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 1, 2, 3);
      // Szafka z drzwiczkami
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#3b2f23';
      ctx.fillRect(x + Math.floor(w / 2), fy, 1, faceH);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + Math.floor(w / 2) - 3, fy + 2, 1, 2);
      ctx.fillRect(x + Math.floor(w / 2) + 2, fy + 2, 1, 2);
      break;
    }
    case 'cupboard': {
      // Kredens kuchenny: blat + szuflady + drzwiczki z uchwytami
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#7d694f';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#4d3e2d';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#362b1f';
      ctx.fillRect(x, fy + 3, w, 1);
      ctx.fillRect(x + Math.floor(w / 2), fy, 1, faceH);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + 6, fy + 1, 3, 1);
      ctx.fillRect(x + w - 9, fy + 1, 3, 1);
      ctx.fillRect(x + Math.floor(w / 2) - 3, fy + 5, 1, 2);
      ctx.fillRect(x + Math.floor(w / 2) + 2, fy + 5, 1, 2);
      break;
    }
    case 'oilcloth_table': {
      // Stół kuchenny z zielonkawą ceratą w kratkę + drewniane nogi i cień pod spodem
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 2);
      // Blat z ceratą
      ctx.fillStyle = '#7e8b76';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#6b7864';
      for (let tx = x + 4; tx < x + w; tx += 6) ctx.fillRect(tx, y, 1, topH);
      for (let ty = y + 4; ty < y + topH; ty += 6) ctx.fillRect(x, ty, w, 1);
      // Zwisający brzeg ceraty + drewniana oskrzynia
      ctx.fillStyle = '#66735f';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x + 1, fy + 2, w - 2, 1);
      // Widoczne nogi stołu
      ctx.fillStyle = '#3d3024';
      ctx.fillRect(x + 2, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 4, fy + 2, 2, faceH - 2);
      ctx.fillStyle = '#2e241b';
      ctx.fillRect(x + 5, fy + 3, 2, faceH - 4);
      ctx.fillRect(x + w - 7, fy + 3, 2, faceH - 4);
      break;
    }
    case 'chair': {
      // Drewniane krzesło z oparciem, siedziskiem i nogami
      ctx.fillStyle = '#4a3c2d';
      ctx.fillRect(x, y, w, 2);
      ctx.fillStyle = '#6e5b47';
      ctx.fillRect(x + 1, y + 2, w - 2, topH - 2);
      ctx.fillStyle = '#524334';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = '#3b2f24';
      ctx.fillRect(x + 1, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 3, fy + 2, 2, faceH - 2);
      break;
    }
    case 'bathtub': {
      // Wanna: gruby rant, cieniowane wnętrze, kran i przednia obudowa
      ctx.fillStyle = '#ded8c5';
      ctx.fillRect(x, y, w, h - faceH + 2);
      ctx.fillStyle = '#b5af9d';
      ctx.fillRect(x, y + h - faceH, w, faceH);
      ctx.fillStyle = '#948e7e';
      ctx.fillRect(x, y + h - 1, w, 1);
      // Wnętrze wanny
      ctx.fillStyle = '#8fa0a3';
      ctx.fillRect(x + 3, y + 3, w - 6, h - faceH - 4);
      ctx.fillStyle = '#7c8d90';
      ctx.fillRect(x + 3, y + 3, w - 6, 3);
      ctx.fillStyle = '#a8b8ba';
      ctx.fillRect(x + 4, y + 7, w - 8, 4);
      // Kran na północnym rancie
      ctx.fillStyle = '#9aa6a8';
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 1, 3, 3);
      break;
    }
    case 'bath_sink': {
      // Umywalka z niecką, kranem i ceramiczną przednią ścianką / postumentem
      ctx.fillStyle = '#d4cab0';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#738285';
      ctx.fillRect(x + 3, y + 2, w - 6, topH - 3);
      ctx.fillStyle = '#a8b2b3';
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 1, 2, 2);
      ctx.fillStyle = '#a8a08a';
      ctx.fillRect(x + 1, fy, w - 2, 2);
      ctx.fillStyle = '#968f7b';
      ctx.fillRect(x + 4, fy + 2, w - 8, faceH - 2);
      break;
    }
    case 'toilet': {
      ctx.fillStyle = '#ded8c5';
      ctx.fillRect(x + 1, y, w - 2, 4);
      ctx.fillStyle = '#cfc5ab';
      ctx.fillRect(x + 2, y + 4, w - 4, topH - 4);
      ctx.fillStyle = '#788487';
      ctx.fillRect(x + 4, y + 5, w - 8, 3);
      ctx.fillStyle = '#ada590';
      ctx.fillRect(x + 2, fy, w - 4, 2);
      ctx.fillStyle = '#99927e';
      ctx.fillRect(x + 4, fy + 2, w - 8, faceH - 2);
      break;
    }
    case 'towel_shelf': {
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#4c3f2e';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#362c1f';
      ctx.fillRect(x + 1, fy + 2, w - 2, 1);
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 2, y + 2, w - 4, 4);
      ctx.fillStyle = '#5f6f72';
      ctx.fillRect(x + 2, y + 7, w - 4, 3);
      break;
    }
    case 'wardrobe': {
      // Wysoka szafa dwudrzwiowa z pionowym podziałem, uchwytami i cokołem
      ctx.fillStyle = '#4c3d2f';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#5e4c3b';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#382c21';
      ctx.fillRect(x, fy, w, faceH);
      // Panele drzwi i podział
      ctx.fillStyle = '#45372a';
      const half = Math.floor(w / 2);
      ctx.fillRect(x + 2, fy + 1, half - 3, faceH - 3);
      ctx.fillRect(x + half + 1, fy + 1, w - half - 3, faceH - 3);
      ctx.fillStyle = '#241c15';
      ctx.fillRect(x + half, fy, 1, faceH);
      ctx.fillRect(x, y + h - 2, w, 2);
      // Uchwyty
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + half - 3, fy + 3, 1, 3);
      ctx.fillRect(x + half + 2, fy + 3, 1, 3);
      break;
    }
    case 'nightstand': {
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#403327';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#2e241b';
      ctx.fillRect(x + 2, fy + 3, w - 4, 1);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + Math.floor(w / 2) - 1, fy + 1, 2, 1);
      ctx.fillRect(x + Math.floor(w / 2) - 1, fy + 4, 2, 1);
      // Lampka nocna
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 5, y + 2, 6, 5);
      ctx.fillStyle = '#e3d9bc';
      ctx.fillRect(x + 6, y + 3, 4, 3);
      break;
    }
    case 'double_bed': {
      // Łóżko małżeńskie: wyraźny drewniany zagłówek, 2 poduszki, wywinięta kołdra i przednia rama
      ctx.fillStyle = '#4a3b2e';
      ctx.fillRect(x, y, w, h);
      // Wyraźny zagłówek
      ctx.fillStyle = '#5e4c3b';
      ctx.fillRect(x + 1, y + 1, w - 2, 4);
      ctx.fillStyle = '#362b21';
      ctx.fillRect(x + 1, y + 5, w - 2, 1);
      // Prześcieradło i 2 poduszki
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 2, y + 6, w - 4, topH - 7);
      ctx.fillStyle = '#ded6c1';
      ctx.fillRect(x + 4, y + 7, 16, 9);
      ctx.fillRect(x + w - 20, y + 7, 16, 9);
      ctx.fillStyle = '#ebe4d1';
      ctx.fillRect(x + 5, y + 8, 14, 2);
      ctx.fillRect(x + w - 19, y + 8, 14, 2);
      // Wywinięty brzeg kołdry + oliwkowa kołdra
      ctx.fillStyle = '#d4cab0';
      ctx.fillRect(x + 2, y + 18, w - 4, 3);
      ctx.fillStyle = '#6f7355';
      ctx.fillRect(x + 2, y + 21, w - 4, topH - 21);
      ctx.fillStyle = '#5e6247';
      ctx.fillRect(x + 2, y + 21, w - 4, 2);
      // Przednia rama łóżka (8 px) + nóżki
      ctx.fillStyle = '#524132';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = '#3b2e23';
      ctx.fillRect(x, fy + 2, w, faceH - 3);
      ctx.fillStyle = '#292018';
      ctx.fillRect(x + 2, y + h - 1, 3, 1);
      ctx.fillRect(x + w - 5, y + h - 1, 3, 1);
      break;
    }
    case 'dresser': {
      // Komoda z 3 rzędami szuflad i drobnymi uchwytami
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#7d6a50';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#4d402f';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#362c20';
      ctx.fillRect(x + 2, fy + 2, w - 4, 1);
      ctx.fillRect(x + 2, fy + 5, w - 4, 1);
      ctx.fillStyle = '#c4b89b';
      for (const dy of [1, 3, 6]) {
        ctx.fillRect(x + 10, fy + dy, 3, 1);
        ctx.fillRect(x + w - 13, fy + dy, 3, 1);
      }
      break;
    }
    case 'bookshelf': {
      ctx.fillStyle = '#4a3b2e';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#362b21';
      ctx.fillRect(x, fy, w, faceH);
      // 2 półki z kolorowymi grzbietami książek na przedniej ściance
      ctx.fillStyle = '#261e17';
      ctx.fillRect(x + 2, fy + 1, w - 4, 2);
      ctx.fillRect(x + 2, fy + 4, w - 4, 2);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x + 3, fy + 1, 4, 2);
      ctx.fillRect(x + 14, fy + 4, 5, 2);
      ctx.fillStyle = '#5f6f72';
      ctx.fillRect(x + 8, fy + 1, 5, 2);
      ctx.fillRect(x + 3, fy + 4, 4, 2);
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 15, fy + 1, 6, 2);
      ctx.fillRect(x + 8, fy + 4, 5, 2);
      break;
    }
    case 'desk': {
      // Biurko z szufladami po prawej i wolną wnęką na nogi po lewej
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 2, fy + 2, w - 14, faceH - 2);
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#7d6a50';
      ctx.fillRect(x + 1, y + 1, w - 2, topH - 2);
      // Przedni pas pod blatem + lewa noga + prawa szafka z szufladami
      ctx.fillStyle = '#4a3d2d';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillRect(x + 1, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 12, fy, 12, faceH);
      ctx.fillStyle = '#33291e';
      ctx.fillRect(x + w - 11, fy + 3, 10, 1);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + w - 7, fy + 1, 2, 1);
      ctx.fillRect(x + w - 7, fy + 5, 2, 1);
      // Zeszyt i piórnik na blacie
      ctx.fillStyle = '#d8d2bf';
      ctx.fillRect(x + 6, y + 3, 9, 6);
      ctx.fillStyle = '#5f6f72';
      ctx.fillRect(x + 18, y + 4, 5, 2);
      break;
    }
    case 'child_bed': {
      // Łóżko dziecka: zagłówek, poduszka, wywinięta kołdra w pasy, przednia rama
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#6e5a45';
      ctx.fillRect(x + 1, y + 1, w - 2, 4);
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 2, y + 5, w - 4, topH - 6);
      ctx.fillStyle = '#ded6c1';
      ctx.fillRect(x + 4, y + 6, w - 8, 9);
      ctx.fillStyle = '#d4cab0';
      ctx.fillRect(x + 2, y + 16, w - 4, 2);
      ctx.fillStyle = '#6f7d69';
      ctx.fillRect(x + 2, y + 18, w - 4, topH - 18);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x + 2, y + 26, w - 4, 3);
      ctx.fillStyle = '#47392b';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = '#382c21';
      ctx.fillRect(x, fy + 2, w, faceH - 2);
      break;
    }
    case 'toy_chest': {
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#9e6a4f';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#66412f';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#4f3223';
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 4);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + Math.floor(w / 2) - 2, fy + 1, 4, 2);
      break;
    }
    default: {
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#4a3d2d';
      ctx.fillRect(x, fy, w, faceH);
      break;
    }
  }
}

/** Rysuje górne krawędzie murów (wall cap 4 px #342e27), ściany działowe, futryny oraz front południowy. */
function drawWallCapsAndEntry(ctx, floor) {
  const { w, h, wallThickness: t, southWallFaceH, door } = floor;
  const southRightX = door.x + door.w;
  const southRightW = w - southRightX;

  // Górne powierzchnie murów zewnętrznych (4 px #342e27)
  ctx.fillStyle = PALETTE.wallCap;
  ctx.fillRect(0, 0, w, t);                          // północna
  ctx.fillRect(0, 0, t, h);                          // zachodnia
  ctx.fillRect(w - t, 0, t, h);                      // wschodnia
  ctx.fillRect(0, door.y, door.x, t);                // południowa (lewa)
  ctx.fillRect(southRightX, door.y, southRightW, t); // południowa (prawa)

  // Górne powierzchnie murów działowych (4 px, z przerwami na drzwi D1..D5)
  ctx.fillRect(128, 4,   4, 81);   // lewa działowa góra (4..85)
  ctx.fillRect(128, 105, 4, 47);   // lewa działowa środek (105..152)
  ctx.fillRect(128, 172, 4, 36);   // lewa działowa dół (172..208)

  ctx.fillRect(196, 4,   4, 81);   // prawa działowa góra
  ctx.fillRect(196, 105, 4, 47);   // prawa działowa środek
  ctx.fillRect(196, 172, 4, 36);   // prawa działowa dół

  ctx.fillRect(4,   108, 124, 4);  // Salon / Kuchnia
  ctx.fillRect(200, 108, 124, 4);  // Sypialnia / Pokój dziecka
  ctx.fillRect(132, 62,  22,  4);  // Łazienka / Hall (lewa)
  ctx.fillRect(174, 62,  22,  4);  // Łazienka / Hall (prawa)

  // Subtelny highlight na górnych krawędziach murów
  ctx.fillStyle = PALETTE.wallCapHi;
  ctx.fillRect(1, 1, w - 2, 1);
  ctx.fillRect(1, 1, 1, h - 2);
  ctx.fillRect(w - t + 1, 1, 1, h - 2);
  ctx.fillRect(4,   109, 124, 1);
  ctx.fillRect(200, 109, 124, 1);
  ctx.fillRect(132, 63,  22,  1);
  ctx.fillRect(174, 63,  22,  1);

  // Futryny drzwi wewnętrznych D1..D4 (pionowych)
  ctx.fillStyle = PALETTE.doorFrame;
  const vDoors = [
    [128, 85, 20], [128, 152, 20],
    [196, 85, 20], [196, 152, 20]
  ];
  for (let i = 0; i < vDoors.length; i++) {
    const [dx, dy, dh] = vDoors[i];
    ctx.fillRect(dx, dy - 1, 4, 2);
    ctx.fillRect(dx, dy + dh - 1, 4, 2);
  }
  // Futryny D5 na koronie muru
  ctx.fillRect(153, 62, 2, 4);
  ctx.fillRect(173, 62, 2, 4);

  // Południowa ścianka frontowa zewnętrzna (6 px)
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
    ctx.fillRect(wx, faceY + 1, 22, 4);
    ctx.fillStyle = '#252c2e';
    ctx.fillRect(wx + 1, faceY + 1, 20, 3);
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
 * Renderuje wnętrze budynku (Wariant C2: -3.5° + głębia 3D ~60° na przyciemnionym tle podwórza).
 * Funkcja wyłącznie odczytuje stan (nie modyfikuje obiektów `interior` ani `family`).
 */
export function renderInterior(ctx, interior, family, variant, drawCharacter, options = null) {
  const floor = getActiveFloor(interior);
  if (!floor) return;

  const opts = options || {};
  const centerX = opts.centerX !== undefined ? opts.centerX : INTERIOR_VIEW_W / 2;
  const centerY = opts.centerY !== undefined ? opts.centerY : INTERIOR_VIEW_H / 2;
  const angle = opts.angle !== undefined ? opts.angle : (interior.angle !== undefined ? interior.angle : INTERIOR_TARGET_ANGLE);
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
