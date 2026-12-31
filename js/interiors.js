// interiors.js — stan lokacji (exterior ↔ interior), deterministyczny seed domu,
// 6 deterministycznych wariantów 5-pokojowego domu z lat 90. w Stylu B:
// - Wysoka tylna ściana 3D (BACK_WALL_H = 22 px) WYŁĄCZNIE nad północną krawędzią domu (zero zasłaniania)
// - Niskie architektoniczne cokoły przekroju ścian działowych (4-5 px) + wyraźny odcięty fundament 3D (6 px)
// - Aktywny Pokój: płynny melancholijny półmrok sąsiednich pokoi
// - Ludzkie proporcje postaci (CHAR_INTERIOR_SCALE = 1.32) i mebli + bogaty pixel art 1:1 lat 90.
// - Przeszukiwanie mebli bez respawnu.
// Separacja odpowiedzialności:
// - State/Data: createLocationState(), hashLocationSeed(), mulberry32(), getVariantConfig(), buildFloor0()
// - Logic:      enterInterior(), exitInterior(), validateInteriorReachability(), getActiveRoomId(),
//               getAdaptiveInteriorZoom(), getInteriorExitTrigger(), getNearestSearchableFurniture(),
//               getInteriorInteractionTrigger(), searchInteriorFurniture()
// - Renderer:   renderInterior()

import { cutWallsByDoors, generateInteriorPlan, getInteriorShape } from './interiorPlan.js';
import { makeObb, resolveCollision } from './engine.js';
import { addResource, rollFurnitureLoot } from './inventory.js';

export const INTERIOR_VIEW_W = 960;
export const INTERIOR_VIEW_H = 540;
export const INTERIOR_W = 296;
export const INTERIOR_H = 188;
export const INTERIOR_ZOOM = 1.35;
export const INTERIOR_MOBILE_ZOOM = 1.58;
export const INTERIOR_TARGET_ANGLE = -3.5 * Math.PI / 180;
export const INTERIOR_TRANSITION_SEC = 0.45;
export const CHAR_INTERIOR_SCALE = 1.32;

export const WALL_THICKNESS = 4;
export const INNER_WALL_THICKNESS = 4;
export const BACK_WALL_H = 22;
export const NORTH_WALL_FACE_H = BACK_WALL_H;
export const INNER_NORTH_FACE_H = 4;
export const PARTITION_CUT_H = 4;
export const SOUTH_WALL_FACE_H = 6;
export const FOUNDATION_H = 6;
export const ENTRY_DOOR_W = 24;
export const ENTRY_DOOR_SHADOW_H = 4;
export const INTERIOR_VARIANT_COUNT = 6; // stałe układy: stare zapisy i wyjście awaryjne
export const GENERATED_VARIANT_ID = 6;   // układ z interiorPlan.js

const EXTERIOR_DEFAULT_ID = 'exterior:0,0';
const EXIT_TRIGGER_LABEL = '[E] Wyjdź na zewnątrz';
const PLANK_HEIGHT = 6;
const TILE_SIZE = 8;
const VALIDATOR_PLAYER_R = 1.5;
const FURNITURE_SEARCH_RANGE = 15;
const ROOM_DIM_ALPHA = 0.48;
const ROOM_LIGHT_LERP = 0.14;

// 6 ręcznie zatwierdzonych wariantów z INTERIORS_SPEC.md §3.2 (seed % 6)
const INTERIOR_VARIANTS = Object.freeze([
  Object.freeze({ id: 0, mirror: false, swapWings: false, furnitureSet: 0 }),
  Object.freeze({ id: 1, mirror: true,  swapWings: false, furnitureSet: 0 }),
  Object.freeze({ id: 2, mirror: false, swapWings: true,  furnitureSet: 1 }),
  Object.freeze({ id: 3, mirror: true,  swapWings: true,  furnitureSet: 1 }),
  Object.freeze({ id: 4, mirror: false, swapWings: false, furnitureSet: 2 }),
  Object.freeze({ id: 5, mirror: true,  swapWings: true,  furnitureSet: 2 })
]);

// Przyciemnienie podwórza w tle zależnie od kondygnacji (kanon STYLE_GUIDE.md §5)
const FLOOR_DIM_ALPHA = {
  '-1': 1.0,
  '0': 0.70,
  '1': 0.82,
  '2': 0.92
};

// Paleta wnętrz z lat 90. zgodna z STYLE_GUIDE.md (zgaszony realizm post-apo)
const PALETTE = {
  outsideShadow: 'rgba(0,0,0,0.56)',
  wallOutline: '#1c1814',
  wallCutLine: '#2a2520',
  wallCap: '#342e27',
  wallCapHi: '#4a4237',
  wallCapShade: '#24201a',
  partitionFront: '#5a5244',
  partitionFrontShade: '#423b31',
  wallSouthFace: '#6e6656',
  wallSouthMid: '#5f5749',
  wallSouthBase: '#453e34',
  foundationTop: '#47423b',
  foundationMid: '#37332e',
  foundationDark: '#26231f',
  foundationSeam: '#2d2925',

  wallNorthPlaster: '#807764',
  wallNorthPlasterStripe: '#746c5a',
  wallNorthPlasterHi: '#918873',
  wallNorthTopShade: 'rgba(0,0,0,0.22)',
  wallNorthBath: '#6c7b7d',
  wallNorthBathTileB: '#637274',
  wallNorthBathSeam: '#546264',
  wallNorthBathTrim: '#495658',
  wallNorthKitchenTop: '#7d7664',
  wallNorthKitchenWainscot: '#6b7265',
  wallNorthKitchenSeam: '#5c6357',
  wallNorthKitchenRail: '#504435',
  baseboard: '#382d22',
  baseboardHi: '#564738',

  woodFloorA: '#66553f',
  woodFloorB: '#5d4d3a',
  woodSeam: '#4e3f2f',
  linoleumA: '#6e6552',
  linoleumB: '#625948',
  linoleumSeam: '#544c3d',
  bathTileA: '#566466',
  bathTileB: '#4d5b5d',
  bathSeam: '#404d4f',

  wallAOStrong: 'rgba(0,0,0,0.24)',
  wallAOSoft: 'rgba(0,0,0,0.11)',
  wallCastShadow: 'rgba(0,0,0,0.18)',
  furnitureShadow: 'rgba(0,0,0,0.34)',
  sunlightBeam: 'rgba(234,218,174,0.15)',
  sunlightCore: 'rgba(246,232,190,0.11)',

  doorFrame: '#362b21',
  doorFrameHi: '#544333',
  doorThreshold: '#4e3f31',
  doorThresholdHi: '#63513f',
  doorShadow: 'rgba(0,0,0,0.34)',

  windowFrame: '#3b3126',
  windowFrameHi: '#564736',
  windowGlass: '#8ba09e',
  windowGlassDeep: '#748988',
  windowGlint: '#c8d8d0',
  windowSill: '#aba088',
  windowSillShade: '#5d5547',

  labelBg: 'rgba(18,16,13,0.82)',
  labelBorder: 'rgba(196,178,132,0.38)',
  labelText: '#d4cab0'
};

/** Zwraca adaptacyjny zoom wnętrza dla szerokości viewportu (desktop ~1.35, mobile <720 px ~1.58). */
export function getAdaptiveInteriorZoom(viewportWidth) {
  if (Number.isFinite(viewportWidth) && viewportWidth > 0 && viewportWidth < 720) {
    return INTERIOR_MOBILE_ZOOM;
  }
  return INTERIOR_ZOOM;
}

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

/** Wyznacza identyfikator aktywnego pokoju, w którym znajduje się punkt `(px, py)`. */
export function getActiveRoomId(floor, px, py) {
  if (!floor || !floor.rooms || !floor.rooms.length) return 'hall';
  for (let i = 0; i < floor.rooms.length; i++) {
    const r = floor.rooms[i];
    if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) {
      return r.id;
    }
  }
  // Jeśli lider stoi dokładnie w progu drzwi, zwróć najbliższy pokój po środku progu
  let bestId = floor.rooms[0].id;
  let bestDist = Infinity;
  for (let i = 0; i < floor.rooms.length; i++) {
    const r = floor.rooms[i];
    const cx = Math.max(r.x, Math.min(px, r.x + r.w));
    const cy = Math.max(r.y, Math.min(py, r.y + r.h));
    const d = Math.hypot(px - cx, py - cy);
    if (d < bestDist) {
      bestDist = d;
      bestId = r.id;
    }
  }
  return bestId;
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
      let px = room.x + 8 + Math.floor(rnd() * 20);
      while (px < room.x + room.w - 6) {
        joints.push({ x: px, y: py, h: Math.min(PLANK_HEIGHT, endY - py) });
        px += 18 + Math.floor(rnd() * 26);
      }
    }
  }
  return joints;
}

/** Zwraca konfigurację jednego z 6 deterministycznych wariantów wnętrza. */
export function getVariantConfig(variantId) {
  const idx = ((Math.floor(variantId) % INTERIOR_VARIANT_COUNT) + INTERIOR_VARIANT_COUNT) % INTERIOR_VARIANT_COUNT;
  return INTERIOR_VARIANTS[idx];
}

/** Odbija współrzędną X prostokąta o szerokości `itemW` względem pionowej osi symetrii domu. */
function mirrorX(x, itemW) {
  return INTERIOR_W - (x + itemW);
}

/** Tworzy wpis mebla z deterministycznym lootem. */
function makeFurniture(id, roomId, kind, label, x, y, w, h, faceH, searchable, searchedSet, locationId, worldSeed, lootRoom = roomId, lootKey = id) {
  const loot = searchable
    ? rollFurnitureLoot(lootRoom, lootKey, hashLocationSeed(`${locationId}:${id}`, worldSeed))
    : null;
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
    searched: searchable ? searchedSet.has(id) : false,
    loot
  };
}

/** Wyznacza subtelną paletę akcentów wnętrza (dywany, obicia, zasłony, narzuty, plakaty). */
function buildInteriorTheme(furnitureSet, seed) {
  const rnd = mulberry32(seed ^ 0x9E3779B9);
  const rugPalettes = [
    ['#754b36', '#8a5a42', '#b08b66', '#5e3a28', '#c7b89c'], // rdzawy klasyczny
    ['#545a45', '#676e54', '#949c7e', '#434837', '#c4bca2'], // wyblakła oliwka
    ['#4b5759', '#5c6b6e', '#88989a', '#3a4547', '#c2c0b2']  // przygaszony błękit/stal
  ];
  const sofaPalettes = [
    { base: '#494c37', back: '#5d6146', backHi: '#727757', cushion: '#787d5d', cushionHi: '#8a906c', cushionShade: '#62664b', front: '#555940', plinth: '#3c3f2d', arm: '#64694c', armFront: '#4c5039', throwMain: '#8c5a40', throwHi: '#a46d50', throwShade: '#6b432f' },
    { base: '#574837', back: '#6b5943', backHi: '#806b52', cushion: '#877256', cushionHi: '#9a8364', cushionShade: '#6e5c45', front: '#61503c', plinth: '#45392a', arm: '#725f49', armFront: '#574736', throwMain: '#5d6b54', throwHi: '#728268', throwShade: '#475240' },
    { base: '#593e32', back: '#6e4d3e', backHi: '#845e4c', cushion: '#8a6350', cushionHi: '#9e745f', cushionShade: '#704f3f', front: '#634638', plinth: '#473127', arm: '#755342', armFront: '#593e32', throwMain: '#9e8762', throwHi: '#b39b74', throwShade: '#7d6a4c' }
  ];
  const curtainPalettes = [
    { main: '#7a6f59', fold: '#5e5544', hi: '#968a70' },
    { main: '#656e5c', fold: '#4d5446', hi: '#7e8873' },
    { main: '#7a5a4a', fold: '#5e4437', hi: '#94705e' }
  ];
  const quiltColors = [
    { main: '#6b7054', hi: '#7f8565', shade: '#545841' },
    { main: '#5b6c70', hi: '#6f8286', shade: '#475559' },
    { main: '#7a5643', hi: '#906853', shade: '#614333' }
  ];
  const posterVariant = (furnitureSet + Math.floor(rnd() * 3)) % 3;
  return {
    rugSalon: rugPalettes[furnitureSet % rugPalettes.length],
    sofa: sofaPalettes[furnitureSet % sofaPalettes.length],
    curtain: curtainPalettes[furnitureSet % curtainPalettes.length],
    quilt: quiltColors[furnitureSet % quiltColors.length],
    posterVariant
  };
}

/**
 * Buduje geometrię, meble, dekoracje i kolidery parteru (`floor: 0`) dla wskazanego wariantu (`0..5`).
 * Styl B: północna ściana 3D (`BACK_WALL_H = 22 px`) wznosi się NAD podłogą (`y < innerY`),
 * a wewnętrzne ściany działowe są ścięte do niskiego cokołu (`4 px`), zapewniając 0% zasłaniania.
 */
function buildFloor0ForVariant(record, worldSeed, variantId) {
  const w = INTERIOR_W; // 296
  const h = INTERIOR_H; // 188
  const t = WALL_THICKNESS; // 4
  const innerX = t;
  const innerY = t;
  const innerW = w - t * 2;
  const innerH = h - t * 2;

  const doorX = Math.floor((w - ENTRY_DOOR_W) / 2); // 136
  const doorY = h - t;                              // 184
  const searchedSet = new Set(record.searched || []);
  const variant = getVariantConfig(variantId);
  const { mirror, swapWings, furnitureSet } = variant;
  const locationId = record.locationId;
  const theme = buildInteriorTheme(furnitureSet, record.seed);

  const addF = (list, id, roomId, kind, label, x, y, fw, fh, faceH, searchable) => {
    list.push(makeFurniture(id, roomId, kind, label, x, y, fw, fh, faceH, searchable, searchedSet, locationId, worldSeed));
  };

  // Przypisanie funkcji pokoi w skrzydłach (przed lustrzanym odbiciem)
  // Północne pokoje mają northFaceH = 0, bo wysoka ściana 3D stoi ponad y = 4 (y = -18..4).
  // Południowe pokoje i Hall mają niski cokół przekroju northFaceH = 4 (zero zasłaniania!).
  const leftTopSlot  = { x: 4,   y: 4,  w: 112, h: 90, northFaceH: 0,                  isTop: true };
  const leftBotSlot  = { x: 4,   y: 98, w: 112, h: 86, northFaceH: INNER_NORTH_FACE_H, isTop: false };
  const rightTopSlot = { x: 180, y: 4,  w: 112, h: 90, northFaceH: 0,                  isTop: true };
  const rightBotSlot = { x: 180, y: 98, w: 112, h: 86, northFaceH: INNER_NORTH_FACE_H, isTop: false };

  const salonSlot   = swapWings ? leftBotSlot  : leftTopSlot;
  const kitchenSlot = swapWings ? leftTopSlot  : leftBotSlot;
  const masterSlot  = swapWings ? rightBotSlot : rightTopSlot;
  const childSlot   = swapWings ? rightTopSlot : rightBotSlot;

  const rooms = [
    { id: 'salon',          name: 'Salon',              ...salonSlot,   floorType: 'wood',     wallStyle: 'plaster' },
    { id: 'kitchen',        name: 'Kuchnia',            ...kitchenSlot, floorType: 'linoleum', wallStyle: 'kitchen' },
    { id: 'bathroom',       name: 'Łazienka',           x: 120, y: 4,   w: 56, h: 50,  floorType: 'tile', wallStyle: 'bath',    northFaceH: 0,                  isTop: true },
    { id: 'hall',           name: 'Hall',               x: 120, y: 58,  w: 56, h: 126, floorType: 'wood', wallStyle: 'plaster', northFaceH: INNER_NORTH_FACE_H, isTop: false },
    { id: 'master_bedroom', name: 'Sypialnia rodziców', ...masterSlot,  floorType: 'wood',     wallStyle: 'plaster' },
    { id: 'child_room',     name: 'Pokój dziecka',      ...childSlot,   floorType: 'wood',     wallStyle: 'plaster' }
  ];

  // Okna WYŁĄCZNIE na wysokiej północnej ścianie zewnętrznej (y = -18 .. 4)
  const windows = [
    { x: 38,  y: -14, w: 32, h: 13, beamLen: 44, floorY: 4, roomYMax: 92, hasCurtains: true,  roomId: swapWings ? 'kitchen' : 'salon' },
    { x: 124, y: -13, w: 14, h: 11, beamLen: 22, floorY: 4, roomYMax: 52, hasCurtains: false, roomId: 'bathroom' },
    { x: 214, y: -14, w: 32, h: 13, beamLen: 44, floorY: 4, roomYMax: 92, hasCurtains: true,  roomId: swapWings ? 'child_room' : 'master_bedroom' }
  ];

  // Dekoracje WYŁĄCZNIE na wysokiej tylnej ścianie północnej (zero zasłaniania niższych pokoi)
  const wallDecors = [
    { kind: 'mirror', x: 144, y: -14, w: 14, h: 12, roomId: 'bathroom' }
  ];

  const floorProps = [
    { kind: 'hall_runner', x: 139, y: 74,  w: 18, h: 92 },
    { kind: 'doormat',     x: 136, y: 174, w: 24, h: 8 }
  ];

  const furniture = [];

  // --- SALON ---
  {
    const s = salonSlot;
    const fy = s.y + s.northFaceH;
    const botY = s.y + s.h;

    if (s.isTop) {
      wallDecors.push({ kind: 'picture', x: s.x + 78, y: -14, w: 18, h: 12, roomId: 'salon' });
    }

    if (furnitureSet === 0) {
      floorProps.push({ kind: 'rug_salon', x: s.x + 22, y: fy + 24, w: 50, h: 32 });
      addF(furniture, 'salon_wall_unit', 'salon', 'wall_unit',    'Meblościanka',  s.x + 6,  fy + 1,   48, 15, 7, true);
      addF(furniture, 'salon_tv_crt',    'salon', 'tv_crt',       'Telewizor CRT', s.x + 62, fy + 1,   18, 14, 7, false);
      addF(furniture, 'salon_armchair',  'salon', 'armchair',     'Fotel',         s.x + 6,  fy + 30,  15, 15, 5, false);
      addF(furniture, 'salon_table',     'salon', 'coffee_table', 'Ława',          s.x + 34, fy + 32,  24, 13, 4, false);
      addF(furniture, 'salon_sofa',      'salon', 'sofa',         'Sofa',          s.x + 28, botY - 20, 38, 16, 6, true);
    } else if (furnitureSet === 1) {
      floorProps.push({ kind: 'rug_salon', x: s.x + 26, y: fy + 24, w: 48, h: 32 });
      addF(furniture, 'salon_tv_crt',    'salon', 'tv_crt',       'Telewizor CRT', s.x + 6,  fy + 1,   18, 14, 7, false);
      addF(furniture, 'salon_wall_unit', 'salon', 'wall_unit',    'Meblościanka',  s.x + 30, fy + 1,   48, 15, 7, true);
      addF(furniture, 'salon_armchair',  'salon', 'armchair',     'Fotel',         s.x + 6,  botY - 20, 15, 15, 5, false);
      addF(furniture, 'salon_table',     'salon', 'coffee_table', 'Ława',          s.x + 38, fy + 32,  24, 13, 4, false);
      addF(furniture, 'salon_sofa',      'salon', 'sofa',         'Sofa',          s.x + 32, botY - 20, 38, 16, 6, true);
    } else {
      floorProps.push({ kind: 'rug_salon', x: s.x + 18, y: fy + 24, w: 48, h: 32 });
      addF(furniture, 'salon_wall_unit', 'salon', 'wall_unit',    'Meblościanka',  s.x + 8,  fy + 1,   48, 15, 7, true);
      addF(furniture, 'salon_tv_crt',    'salon', 'tv_crt',       'Telewizor CRT', s.x + 62, fy + 1,   18, 14, 7, false);
      addF(furniture, 'salon_table',     'salon', 'coffee_table', 'Ława',          s.x + 28, fy + 32,  24, 13, 4, false);
      addF(furniture, 'salon_armchair',  'salon', 'armchair',     'Fotel',         s.x + 64, fy + 30,  15, 15, 5, false);
      addF(furniture, 'salon_sofa',      'salon', 'sofa',         'Sofa',          s.x + 22, botY - 20, 38, 16, 6, true);
    }
  }

  // --- KUCHNIA ---
  {
    const k = kitchenSlot;
    const fy = k.y + k.northFaceH;
    const botY = k.y + k.h;
    const tableY = botY - 34;

    if (k.isTop) {
      wallDecors.push({ kind: 'kitchen_cabinet', x: k.x + 6,  y: -15, w: 22, h: 11, roomId: 'kitchen' });
      wallDecors.push({ kind: 'kitchen_cabinet', x: k.x + 76, y: -15, w: 24, h: 11, roomId: 'kitchen' });
      floorProps.push({ kind: 'cellar_hatch', x: k.x + 76, y: fy + 26, w: 20, h: 15 });
    } else {
      floorProps.push({ kind: 'cellar_hatch', x: k.x + 80, y: botY - 22, w: 20, h: 15 });
    }

    if (furnitureSet === 0) {
      addF(furniture, 'kitchen_fridge',   'kitchen', 'fridge',         'Lodówka',       k.x + 6,  fy + 1,     14, 16, 7, true);
      addF(furniture, 'kitchen_stove',    'kitchen', 'stove',          'Kuchenka',      k.x + 24, fy + 1,     18, 15, 6, true);
      addF(furniture, 'kitchen_sink',     'kitchen', 'sink',           'Zlew',          k.x + 46, fy + 1,     18, 14, 5, true);
      addF(furniture, 'kitchen_cupboard', 'kitchen', 'cupboard',       'Kredens',       k.x + 68, fy + 1,     26, 15, 7, true);
      addF(furniture, 'kitchen_table',    'kitchen', 'oilcloth_table', 'Stół z ceratą', k.x + 24, tableY,     30, 20, 6, true);
      addF(furniture, 'kitchen_chair_l',  'kitchen', 'chair',          'Krzesło',       k.x + 12, tableY + 5,  9, 10, 4, false);
      addF(furniture, 'kitchen_chair_r',  'kitchen', 'chair',          'Krzesło',       k.x + 57, tableY + 5,  9, 10, 4, false);
    } else if (furnitureSet === 1) {
      addF(furniture, 'kitchen_cupboard', 'kitchen', 'cupboard',       'Kredens',       k.x + 6,  fy + 1,     26, 15, 7, true);
      addF(furniture, 'kitchen_sink',     'kitchen', 'sink',           'Zlew',          k.x + 36, fy + 1,     18, 14, 5, true);
      addF(furniture, 'kitchen_stove',    'kitchen', 'stove',          'Kuchenka',      k.x + 58, fy + 1,     18, 15, 6, true);
      addF(furniture, 'kitchen_fridge',   'kitchen', 'fridge',         'Lodówka',       k.x + 80, fy + 1,     14, 16, 7, true);
      addF(furniture, 'kitchen_table',    'kitchen', 'oilcloth_table', 'Stół z ceratą', k.x + 28, tableY,     30, 20, 6, true);
      addF(furniture, 'kitchen_chair_l',  'kitchen', 'chair',          'Krzesło',       k.x + 16, tableY + 5,  9, 10, 4, false);
      addF(furniture, 'kitchen_chair_r',  'kitchen', 'chair',          'Krzesło',       k.x + 61, tableY + 5,  9, 10, 4, false);
    } else {
      addF(furniture, 'kitchen_fridge',   'kitchen', 'fridge',         'Lodówka',       k.x + 6,  fy + 1,      14, 16, 7, true);
      addF(furniture, 'kitchen_sink',     'kitchen', 'sink',           'Zlew',          k.x + 24, fy + 1,      18, 14, 5, true);
      addF(furniture, 'kitchen_stove',    'kitchen', 'stove',          'Kuchenka',      k.x + 46, fy + 1,      18, 15, 6, true);
      addF(furniture, 'kitchen_cupboard', 'kitchen', 'cupboard',       'Kredens',       k.x + 68, fy + 1,      26, 15, 7, true);
      addF(furniture, 'kitchen_table',    'kitchen', 'oilcloth_table', 'Stół z ceratą', k.x + 24, tableY,      30, 20, 6, true);
      addF(furniture, 'kitchen_chair_l',  'kitchen', 'chair',          'Krzesło',       k.x + 12, tableY + 5,   9, 10, 4, false);
      addF(furniture, 'kitchen_chair_r',  'kitchen', 'chair',          'Krzesło',       k.x + 57, tableY + 5,   9, 10, 4, false);
      addF(furniture, 'kitchen_chair_b',  'kitchen', 'chair',          'Krzesło',       k.x + 34, tableY + 22,  9, 10, 4, false);
    }
  }

  // --- ŁAZIENKA ---
  {
    const sinkX = furnitureSet === 1 ? 140 : 141;
    const toiletX = furnitureSet === 1 ? 160 : 161;
    addF(furniture, 'bath_tub',    'bathroom', 'bathtub',     'Wanna',    121,     6,  15, 28, 6, true);
    addF(furniture, 'bath_sink',   'bathroom', 'bath_sink',   'Umywalka', sinkX,   5,  13, 11, 5, true);
    addF(furniture, 'bath_toilet', 'bathroom', 'toilet',      'Toaleta',  toiletX, 5,  12, 13, 5, false);
    addF(furniture, 'bath_shelf',  'bathroom', 'towel_shelf', 'Półka',    163,     28, 11, 14, 5, true);
  }

  // --- SYPIALNIA RODZICÓW ---
  {
    const m = masterSlot;
    const fy = m.y + m.northFaceH;
    const botY = m.y + m.h;

    if (m.isTop) {
      wallDecors.push({ kind: 'picture', x: m.x + 76, y: -14, w: 16, h: 11, roomId: 'master_bedroom' });
    }

    if (furnitureSet === 0) {
      floorProps.push({ kind: 'rug_master', x: m.x + 14, y: fy + 28, w: 38, h: 24 });
      addF(furniture, 'master_wardrobe',   'master_bedroom', 'wardrobe',   'Szafa',            m.x + 6,  fy + 1,    32, 16, 7, true);
      addF(furniture, 'master_nightstand', 'master_bedroom', 'nightstand', 'Stolik nocny',     m.x + 56, fy + 1,    13, 13, 5, true);
      addF(furniture, 'master_bed',        'master_bedroom', 'double_bed', 'Łóżko małżeńskie', m.x + 73, fy + 1,    28, 34, 7, true);
      addF(furniture, 'master_dresser',    'master_bedroom', 'dresser',    'Komoda',           m.x + 72, botY - 19, 28, 15, 7, true);
    } else if (furnitureSet === 1) {
      floorProps.push({ kind: 'rug_master', x: m.x + 16, y: fy + 26, w: 36, h: 24 });
      addF(furniture, 'master_nightstand', 'master_bedroom', 'nightstand', 'Stolik nocny',     m.x + 42, fy + 1,    13, 13, 5, true);
      addF(furniture, 'master_bed',        'master_bedroom', 'double_bed', 'Łóżko małżeńskie', m.x + 59, fy + 1,    28, 34, 7, true);
      addF(furniture, 'master_dresser',    'master_bedroom', 'dresser',    'Komoda',           m.x + 30, botY - 19, 28, 15, 7, true);
      addF(furniture, 'master_wardrobe',   'master_bedroom', 'wardrobe',   'Szafa',            m.x + 72, botY - 20, 32, 16, 7, true);
    } else {
      floorProps.push({ kind: 'rug_master', x: m.x + 16, y: fy + 28, w: 36, h: 24 });
      addF(furniture, 'master_wardrobe',   'master_bedroom', 'wardrobe',   'Szafa',            m.x + 8,  fy + 1,    32, 16, 7, true);
      addF(furniture, 'master_dresser',    'master_bedroom', 'dresser',    'Komoda',           m.x + 48, fy + 1,    28, 15, 7, true);
      addF(furniture, 'master_nightstand', 'master_bedroom', 'nightstand', 'Stolik nocny',     m.x + 86, fy + 1,    13, 13, 5, true);
      addF(furniture, 'master_bed',        'master_bedroom', 'double_bed', 'Łóżko małżeńskie', m.x + 74, botY - 38, 28, 34, 7, true);
    }
  }

  // --- POKÓJ DZIECKA ---
  {
    const c = childSlot;
    const fy = c.y + c.northFaceH;
    const botY = c.y + c.h;

    if (c.isTop) {
      wallDecors.push({ kind: 'poster', x: c.x + 74, y: -14, w: 20, h: 12, roomId: 'child_room' });
    }

    if (furnitureSet === 0) {
      floorProps.push({ kind: 'rug_child', x: c.x + 22, y: fy + 34, w: 38, h: 20 });
      addF(furniture, 'child_shelf',     'child_room', 'bookshelf', 'Półka',                c.x + 6,  fy + 1,    22, 14, 6, true);
      addF(furniture, 'child_desk',      'child_room', 'desk',      'Biurko',               c.x + 34, fy + 1,    26, 15, 6, true);
      addF(furniture, 'child_chair',     'child_room', 'chair',     'Krzesło',              c.x + 42, fy + 18,    9, 10, 4, false);
      addF(furniture, 'child_bed',       'child_room', 'child_bed', 'Łóżko dziecka',        c.x + 82, fy + 1,    20, 32, 6, true);
      addF(furniture, 'child_toy_chest', 'child_room', 'toy_chest', 'Skrzynia z zabawkami', c.x + 36, botY - 17, 20, 13, 6, true);
    } else if (furnitureSet === 1) {
      floorProps.push({ kind: 'rug_child', x: c.x + 26, y: fy + 34, w: 36, h: 20 });
      addF(furniture, 'child_desk',      'child_room', 'desk',      'Biurko',               c.x + 8,  fy + 1,    26, 15, 6, true);
      addF(furniture, 'child_chair',     'child_room', 'chair',     'Krzesło',              c.x + 16, fy + 18,    9, 10, 4, false);
      addF(furniture, 'child_shelf',     'child_room', 'bookshelf', 'Półka',                c.x + 44, fy + 1,    22, 14, 6, true);
      addF(furniture, 'child_bed',       'child_room', 'child_bed', 'Łóżko dziecka',        c.x + 82, fy + 1,    20, 32, 6, true);
      addF(furniture, 'child_toy_chest', 'child_room', 'toy_chest', 'Skrzynia z zabawkami', c.x + 48, botY - 17, 20, 13, 6, true);
    } else {
      floorProps.push({ kind: 'rug_child', x: c.x + 22, y: fy + 34, w: 36, h: 20 });
      addF(furniture, 'child_desk',      'child_room', 'desk',      'Biurko',               c.x + 18, fy + 1,    26, 15, 6, true);
      addF(furniture, 'child_chair',     'child_room', 'chair',     'Krzesło',              c.x + 26, fy + 18,    9, 10, 4, false);
      addF(furniture, 'child_toy_chest', 'child_room', 'toy_chest', 'Skrzynia z zabawkami', c.x + 54, fy + 1,    20, 13, 6, true);
      addF(furniture, 'child_bed',       'child_room', 'child_bed', 'Łóżko dziecka',        c.x + 82, fy + 1,    20, 32, 6, true);
      addF(furniture, 'child_shelf',     'child_room', 'bookshelf', 'Półka',                c.x + 36, botY - 18, 22, 14, 6, true);
    }
  }

  // Lustrzane odbicie względem osi pionowej domu (x = INTERIOR_W / 2 = 148)
  if (mirror) {
    for (let i = 0; i < rooms.length; i++) rooms[i].x = mirrorX(rooms[i].x, rooms[i].w);
    for (let i = 0; i < windows.length; i++) windows[i].x = mirrorX(windows[i].x, windows[i].w);
    for (let i = 0; i < wallDecors.length; i++) wallDecors[i].x = mirrorX(wallDecors[i].x, wallDecors[i].w);
    for (let i = 0; i < floorProps.length; i++) floorProps[i].x = mirrorX(floorProps[i].x, floorProps[i].w);
    for (let i = 0; i < furniture.length; i++) furniture[i].x = mirrorX(furniture[i].x, furniture[i].w);
  }

  // Otwory drzwiowe (stałe symetryczne porty D1..D5 — nazwy połączonych pokoi wyznaczane dynamicznie)
  const roomAt = (px, py) => {
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i];
      if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return r.id;
    }
    return 'hall';
  };
  const doors = [
    { id: 'D1', orientation: 'vertical',   x: 116, y: 66,  w: 4,  h: 20, rooms: [roomAt(108, 76),  'hall'] },
    { id: 'D2', orientation: 'vertical',   x: 116, y: 132, w: 4,  h: 20, rooms: [roomAt(108, 142), 'hall'] },
    { id: 'D3', orientation: 'vertical',   x: 176, y: 66,  w: 4,  h: 20, rooms: ['hall', roomAt(188, 76)] },
    { id: 'D4', orientation: 'vertical',   x: 176, y: 132, w: 4,  h: 20, rooms: ['hall', roomAt(188, 142)] },
    { id: 'D5', orientation: 'horizontal', x: 138, y: 54,  w: 20, h: 4,  rooms: ['bathroom', 'hall'] }
  ];

  const walls = [
    { x: 116, y: 4,  w: 4,   h: 180, vertical: true },
    { x: 176, y: 4,  w: 4,   h: 180, vertical: true },
    { x: 4,   y: 94, w: 112, h: 4,   vertical: false },
    { x: 180, y: 94, w: 112, h: 4,   vertical: false },
    { x: 120, y: 54, w: 56,  h: 4,   vertical: false }
  ];

  return assembleFloor0(record, {
    w, h, doorX, rooms, walls, doors, windows, wallDecors, floorProps, furniture,
    entryRoomId: 'hall',
    southWindows: [44, w - 66]
  }, { variantId: variant.id, variant, theme });
}

/** Składa parter z gotowego planu: kolidery, strefy wejścia i dane dla renderera. */
function assembleFloor0(record, plan, { variantId, variant, theme }) {
  const { w, h, doorX, rooms, walls, doors, windows, wallDecors, floorProps, furniture, entryRoomId, southWindows } = plan;
  const t = WALL_THICKNESS;
  const doorY = h - t;
  const wallSegments = cutWallsByDoors(walls, doors);

  const guard = 12;
  const colliders = [
    // Szczelne ściany zewnętrzne (północna krawędź podłogi to y = 4)
    makeWallCollider(-guard, -guard, w + guard, t),
    makeWallCollider(-guard, -guard, t, h + guard),
    makeWallCollider(w - t, -guard, w + guard, h + guard),
    makeWallCollider(-guard, doorY, doorX, h + guard),
    makeWallCollider(doorX + ENTRY_DOOR_W, doorY, w + guard, h + guard),
    makeWallCollider(doorX, h - 3, doorX + ENTRY_DOOR_W, h + guard)
  ];
  // Ściany działowe; poziome mają dodatkowo niski front 4 px
  for (const s of wallSegments) {
    colliders.push(makeWallCollider(s.x, s.y, s.x + s.w, s.y + s.h + (s.vertical ? 0 : INNER_NORTH_FACE_H)));
  }
  for (const f of furniture) colliders.push(makeWallCollider(f.x, f.y + 1, f.x + f.w, f.y + f.h));

  // Stan płynnego doświetlenia Aktywnego Pokoju (Styl B)
  const roomLight = {};
  for (const room of rooms) roomLight[room.id] = room.id === entryRoomId ? 1 : 0;

  return {
    level: 0,
    variantId,
    variant,
    theme,
    dimAlpha: getFloorDimAlpha(0),
    w,
    h,
    backWallH: BACK_WALL_H,
    wallThickness: t,
    innerWallThickness: INNER_WALL_THICKNESS,
    southWallFaceH: SOUTH_WALL_FACE_H,
    foundationH: FOUNDATION_H,
    innerX: t,
    innerY: t,
    innerW: w - t * 2,
    innerH: h - t * 2,
    door: { x: doorX, y: doorY, w: ENTRY_DOOR_W, h: t, shadowH: ENTRY_DOOR_SHADOW_H },
    rooms,
    roomLight,
    doors,
    walls,
    wallSegments,
    southWindows,
    windows,
    wallDecors,
    floorProps,
    furniture,
    colliders,
    spawn: { x: doorX + ENTRY_DOOR_W / 2, y: doorY - 16 },
    exitZone: { x: doorX - 4, y: doorY - 14, w: ENTRY_DOOR_W + 8, h: 14 + t },
    woodJoints: buildWoodJoints(rooms, record.seed)
  };
}

/** Parter z generatora: kształt wynika z bryły domu na mapie, układ z seeda lokacji. */
function buildGeneratedFloor0(record, worldSeed, building) {
  const searchedSet = new Set(record.searched || []);
  const furnitureSet = record.seed % 3;
  const theme = buildInteriorTheme(furnitureSet, record.seed);
  return generateInteriorPlan(
    getInteriorShape(building),
    (n) => mulberry32(hashLocationSeed(`${record.locationId}:plan:${n}`, worldSeed)),
    (plan) => {
      const furniture = plan.furniture.map((f) =>
        makeFurniture(f.id, f.roomId, f.kind, f.label, f.x, f.y, f.w, f.h, f.faceH, f.searchable, searchedSet, record.locationId, worldSeed, f.role, f.lootKey)
      );
      const floor = assembleFloor0(record, { ...plan, furniture }, { variantId: GENERATED_VARIANT_ID, variant: null, theme });
      return validateInteriorReachability(floor, 4).ok ? floor : null;
    }
  );
}

/**
 * Walidator przechodniości wnętrza (BFS / flood fill na siatce `step` px z promieniem gracza `PLAYER_R = 1.5`).
 * Sprawdza, czy od drzwi wejściowych da się dojść do każdego pokoju i przeszukiwalnego mebla oraz czy ściany są szczelne.
 */
export function validateInteriorReachability(floor, step = 4) {
  if (!floor || !floor.colliders || !floor.rooms || !floor.spawn) {
    return { ok: false, reachableRooms: [], missingRooms: [], leaked: true };
  }

  const cols = Math.floor(floor.w / step) + 1;
  const rows = Math.floor(floor.h / step) + 1;
  const visited = new Uint8Array(cols * rows);

  const isFree = (gx, gy) => {
    const res = resolveCollision(gx, gy, VALIDATOR_PLAYER_R, floor.colliders);
    return Math.abs(res.x - gx) < 0.05 && Math.abs(res.y - gy) < 0.05;
  };

  const startCol = Math.round(floor.spawn.x / step);
  const startRow = Math.round(floor.spawn.y / step);
  if (startCol < 0 || startCol >= cols || startRow < 0 || startRow >= rows) {
    return { ok: false, reachableRooms: [], missingRooms: floor.rooms.map(r => r.id), leaked: true };
  }

  const queue = [];
  if (isFree(startCol * step, startRow * step)) {
    visited[startRow * cols + startCol] = 1;
    queue.push(startCol, startRow);
  }

  const roomHits = new Map();
  const unreached = new Set((floor.furniture || []).filter((f) => f.searchable));
  let leaked = false;
  let head = 0;

  while (head < queue.length) {
    const cx = queue[head++];
    const cy = queue[head++];
    const wx = cx * step;
    const wy = cy * step;

    for (const f of unreached) {
      const dx = wx - Math.max(f.x, Math.min(wx, f.x + f.w));
      const dy = wy - Math.max(f.y, Math.min(wy, f.y + f.h));
      if (dx * dx + dy * dy <= 100) unreached.delete(f);
    }

    const inEntryThreshold = wx >= floor.door.x && wx <= floor.door.x + floor.door.w && wy >= floor.door.y && wy <= floor.h - 3;
    const outsideBounds =
      wx < floor.innerX ||
      wx > floor.w - floor.wallThickness ||
      wy < floor.innerY ||
      (wy > floor.h - floor.wallThickness && !inEntryThreshold);
    if (outsideBounds) {
      leaked = true;
    }

    for (let i = 0; i < floor.rooms.length; i++) {
      const r = floor.rooms[i];
      if (wx >= r.x + 2 && wx <= r.x + r.w - 2 && wy >= r.y + r.northFaceH + 2 && wy <= r.y + r.h - 2) {
        roomHits.set(r.id, (roomHits.get(r.id) || 0) + 1);
        break;
      }
    }

    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let d = 0; d < 4; d++) {
      const nx = cx + dirs[d][0];
      const ny = cy + dirs[d][1];
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) {
        leaked = true;
        continue;
      }
      const idx = ny * cols + nx;
      if (visited[idx]) continue;
      if (isFree(nx * step, ny * step)) {
        visited[idx] = 1;
        queue.push(nx, ny);
      }
    }
  }

  const reachableRooms = [];
  const missingRooms = [];
  for (let i = 0; i < floor.rooms.length; i++) {
    const id = floor.rooms[i].id;
    if ((roomHits.get(id) || 0) > 0) reachableRooms.push(id);
    else missingRooms.push(id);
  }

  return {
    ok: !leaked && missingRooms.length === 0 && unreached.size === 0,
    unreachedFurniture: [...unreached].map((f) => f.id),
    reachableRooms,
    missingRooms,
    leaked
  };
}

/** Buduje parter (`floor: 0`) z gwarancją przechodniości BFS. */
function buildFloor0(record, worldSeed, building) {
  if (record.variantId === GENERATED_VARIANT_ID) {
    const generated = buildGeneratedFloor0(record, worldSeed, building);
    if (generated) return generated;
    return buildFloor0ForVariant(record, worldSeed, record.seed % INTERIOR_VARIANT_COUNT);
  }
  const candidate = buildFloor0ForVariant(record, worldSeed, record.variantId);
  const check = validateInteriorReachability(candidate, 4);
  if (check.ok || record.variantId === 0) {
    return candidate;
  }
  return buildFloor0ForVariant(record, worldSeed, 0);
}

/** Buduje obiekt aktywnego wnętrza (struktura wielokondygnacyjna gotowa na -1/0/1/2). */
function buildActiveInterior(record, buildingId, worldSeed, angle = INTERIOR_TARGET_ANGLE, building = null) {
  const floor0 = buildFloor0(record, worldSeed, building);
  return {
    buildingId,
    locationId: record.locationId,
    seed: record.seed,
    variantId: floor0.variantId,
    label: ((building && building.name) || 'Dom').toUpperCase(),
    angle,
    currentFloor: 0,
    floors: { 0: floor0 },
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

/** Przełącza stan lokacji w tryb `interior`, zapamiętuje pozycję powrotu oraz utrwala odwiedzony budynek. */
export function enterInterior(locationState, buildingId, returnX, returnY, angle = INTERIOR_TARGET_ANGLE, building = null) {
  const locationId = `interior:${buildingId}`;
  if (!locationState.visited[locationId]) {
    const seed = hashLocationSeed(locationId, locationState.worldSeed);
    locationState.visited[locationId] = {
      locationId,
      seed,
      variantId: GENERATED_VARIANT_ID,
      searched: []
    };
  }

  const record = locationState.visited[locationId];
  locationState.returnPos = { x: returnX, y: returnY };
  locationState.locationId = locationId;
  locationState.activeInterior = buildActiveInterior(record, buildingId, locationState.worldSeed, angle, building);
  locationState.mode = 'interior';

  return locationState.activeInterior;
}

/** Przełącza stan lokacji z powrotem w tryb `exterior` i zwraca zapisaną pozycję powrotu. */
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

/** Zwraca najbliższy nieprzeszukany mebel w promieniu `maxDist` px od punktu `(px, py)`. */
export function getNearestSearchableFurniture(floor, px, py, maxDist = FURNITURE_SEARCH_RANGE) {
  if (!floor || !floor.furniture) return null;
  let best = null;
  let bestDist = maxDist;
  for (let i = 0; i < floor.furniture.length; i++) {
    const f = floor.furniture[i];
    if (!f.searchable || f.searched) continue;
    const clampedX = Math.max(f.x, Math.min(px, f.x + f.w));
    const clampedY = Math.max(f.y, Math.min(py, f.y + f.h));
    const dist = Math.hypot(px - clampedX, py - clampedY);
    if (dist <= bestDist) {
      bestDist = dist;
      best = f;
    }
  }
  return best;
}

/** Zwraca aktywną interakcję we wnętrzu (priorytet 1: wyjście, priorytet 2: najbliższy nieprzeszukany mebel). */
export function getInteriorInteractionTrigger(interior, px, py) {
  const exitTrigger = getInteriorExitTrigger(interior, px, py);
  if (exitTrigger) return exitTrigger;

  const floor = getActiveFloor(interior);
  const item = getNearestSearchableFurniture(floor, px, py, FURNITURE_SEARCH_RANGE);
  if (!item) return null;
  return {
    action: 'search',
    furniture: item,
    label: `[E] Przeszukaj: ${item.label}`
  };
}

/** Przeszukuje wskazany mebel, trwale zapisuje jego `id` (zero respawnu) i dodaje znaleziony zasób. */
export function searchInteriorFurniture(locationState, furnitureId, inventory) {
  if (!locationState || locationState.mode !== 'interior' || !locationState.activeInterior) {
    return null;
  }
  const interior = locationState.activeInterior;
  const floor = getActiveFloor(interior);
  if (!floor || !floor.furniture) return null;

  let item = null;
  for (let i = 0; i < floor.furniture.length; i++) {
    if (floor.furniture[i].id === furnitureId) {
      item = floor.furniture[i];
      break;
    }
  }
  if (!item || !item.searchable || item.searched) return null;

  item.searched = true;
  const record = locationState.visited[interior.locationId];
  if (record && Array.isArray(record.searched) && !record.searched.includes(item.id)) {
    record.searched.push(item.id);
  }

  const loot = item.loot || { empty: true, flavor: 'nic przydatnego.' };
  if (!loot.empty && loot.resource && loot.amount > 0 && inventory) {
    addResource(inventory, loot.resource, loot.amount);
  }

  return {
    item,
    loot,
    message: `${item.label}: ${loot.flavor}`
  };
}

// ============================================================================
// RENDERER WNĘTRZA — STYL B (Aktywny Pokój + wysoka tylna ściana 3D + pixel art 1:1)
// ============================================================================

/** Rysuje rzucony cień całej makiety domu na przyciemnione podwórko oraz jej ciemny obrys. */
function drawExteriorFrame(ctx, floor) {
  const { w, h, backWallH, wallThickness: t, southWallFaceH, foundationH } = floor;
  const topY = t - backWallH - t; // -22
  const totalH = (h + southWallFaceH + foundationH) - topY;
  // Miękki, podwójny cień rzucany przez bryłę przekroju na podwórko
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(-10, topY + 10, w + 14, totalH + 6);
  ctx.fillStyle = PALETTE.outsideShadow;
  ctx.fillRect(-6, topY + 6, w + 8, totalH + 3);
  // Ostry obrys makiety
  ctx.fillStyle = PALETTE.wallOutline;
  ctx.fillRect(-1, topY - 1, w + 2, totalH + 2);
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

    // Cień kontaktowy (AO) pod ścianą północną / cokołem oraz wzdłuż prawej ściany
    ctx.fillStyle = PALETTE.wallAOStrong;
    ctx.fillRect(r.x, fy, r.w, 2);
    ctx.fillStyle = PALETTE.wallAOSoft;
    ctx.fillRect(r.x, fy + 2, r.w, 2);
    ctx.fillStyle = PALETTE.wallCastShadow;
    ctx.fillRect(r.x + r.w - 2, fy + 2, 2, fh - 2);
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
      ctx.fillRect(d.x + 1, d.y, d.w - 2, d.h + INNER_NORTH_FACE_H);
      ctx.fillStyle = PALETTE.doorShadow;
      ctx.fillRect(d.x, d.y + d.h + INNER_NORTH_FACE_H, d.w, 2);
    }
  }
}

/** Rysuje wysoką tylną ścianę 3D (`BACK_WALL_H = 22 px`) WYŁĄCZNIE nad północną krawędzią domu,
 *  wielkie okna z zasłonkami, lustro, obrazki, szafki oraz niskie cokoły (4 px) ścian działowych. */
function drawNorthBackWallAndPartitions(ctx, floor) {
  const { rooms, windows, wallDecors, doors, backWallH, innerY, theme } = floor;
  const wallTopY = innerY - backWallH; // -18

  // 1. Wysoka tylna ściana 3D (y = -18 .. 4) — osobne wykończenie dla każdego z 3 północnych pokoi
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    if (!r.isTop) continue;

    if (r.wallStyle === 'bath') {
      ctx.fillStyle = PALETTE.wallNorthBath;
      ctx.fillRect(r.x, wallTopY, r.w, backWallH);
      for (let py = wallTopY; py < innerY - 2; py += 5) {
        for (let px = r.x; px < r.x + r.w; px += 6) {
          const odd = ((Math.floor((px - r.x) / 6) + Math.floor((py - wallTopY) / 5)) & 1) === 1;
          if (odd) {
            ctx.fillStyle = PALETTE.wallNorthBathTileB;
            ctx.fillRect(px, py, Math.min(6, r.x + r.w - px), Math.min(5, innerY - 2 - py));
          }
        }
      }
      ctx.fillStyle = PALETTE.wallNorthBathSeam;
      for (let px = r.x + 6; px < r.x + r.w; px += 6) ctx.fillRect(px, wallTopY, 1, backWallH - 2);
      for (let py = wallTopY + 5; py < innerY - 2; py += 5) ctx.fillRect(r.x, py, r.w, 1);
      ctx.fillStyle = PALETTE.wallNorthBathTrim;
      ctx.fillRect(r.x, wallTopY + 5, r.w, 1);
    } else if (r.wallStyle === 'kitchen') {
      const wainscotH = 9;
      const splitY = innerY - 2 - wainscotH;
      ctx.fillStyle = PALETTE.wallNorthKitchenTop;
      ctx.fillRect(r.x, wallTopY, r.w, splitY - wallTopY);
      ctx.fillStyle = PALETTE.wallNorthKitchenWainscot;
      ctx.fillRect(r.x, splitY, r.w, wainscotH);
      ctx.fillStyle = PALETTE.wallNorthKitchenSeam;
      for (let px = r.x + 6; px < r.x + r.w; px += 6) ctx.fillRect(px, splitY, 1, wainscotH);
      ctx.fillRect(r.x, splitY + 4, r.w, 1);
      ctx.fillStyle = PALETTE.wallNorthKitchenRail;
      ctx.fillRect(r.x, splitY, r.w, 1);
    } else {
      ctx.fillStyle = PALETTE.wallNorthPlaster;
      ctx.fillRect(r.x, wallTopY, r.w, backWallH);
      ctx.fillStyle = PALETTE.wallNorthPlasterStripe;
      for (let px = r.x + 3; px < r.x + r.w; px += 6) {
        ctx.fillRect(px, wallTopY + 2, 2, backWallH - 4);
      }
      ctx.fillStyle = PALETTE.wallNorthPlasterHi;
      ctx.fillRect(r.x, wallTopY + 2, r.w, 1);
    }

    // Cień pod koroną północnego muru
    ctx.fillStyle = PALETTE.wallNorthTopShade;
    ctx.fillRect(r.x, wallTopY, r.w, 2);
    // Listwa przypodłogowa (2 px)
    ctx.fillStyle = PALETTE.baseboardHi;
    ctx.fillRect(r.x, innerY - 2, r.w, 1);
    ctx.fillStyle = PALETTE.baseboard;
    ctx.fillRect(r.x, innerY - 1, r.w, 1);
  }

  // Pionowe przekroje ścian działowych na tylnej ścianie północnej
  for (const wall of floor.walls) {
    if (!wall.vertical || wall.y !== innerY) continue;
    ctx.fillStyle = PALETTE.wallCap;
    ctx.fillRect(wall.x, wallTopY, wall.w, backWallH);
    ctx.fillStyle = PALETTE.wallCutLine;
    ctx.fillRect(wall.x + 1, wallTopY, wall.w - 2, backWallH);
  }

  // 2. Niskie 3D fronty wewnętrznych ścian działowych (4 px — zero zasłaniania pokoi!)
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    if (r.isTop || r.northFaceH <= 0) continue;
    const nh = r.northFaceH;
    ctx.fillStyle = PALETTE.partitionFront;
    ctx.fillRect(r.x, r.y, r.w, nh);
    ctx.fillStyle = PALETTE.partitionFrontShade;
    ctx.fillRect(r.x, r.y + nh - 2, r.w, 1);
    ctx.fillStyle = PALETTE.baseboard;
    ctx.fillRect(r.x, r.y + nh - 1, r.w, 1);
  }

  // Przejście drzwiowe D5 w niskim cokole między Łazienką a Hallem
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (d.orientation !== 'horizontal') continue;
    const faceTop = d.y + d.h;
    ctx.fillStyle = PALETTE.doorThreshold;
    ctx.fillRect(d.x + 1, faceTop, d.w - 2, INNER_NORTH_FACE_H);
    ctx.fillStyle = PALETTE.doorThresholdHi;
    ctx.fillRect(d.x + 2, faceTop, d.w - 4, INNER_NORTH_FACE_H - 1);
    ctx.fillStyle = PALETTE.doorFrame;
    ctx.fillRect(d.x - 1, faceTop, 2, INNER_NORTH_FACE_H);
    ctx.fillRect(d.x + d.w - 1, faceTop, 2, INNER_NORTH_FACE_H);
  }

  // 3. Wielkie okna na północnej tylnej ścianie (z parapetami, blikami i zasłonkami)
  const curt = (theme && theme.curtain) || { main: '#7a6f59', fold: '#5e5544', hi: '#968a70' };
  for (let i = 0; i < windows.length; i++) {
    const win = windows[i];
    // Cień wnęki okiennej
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(win.x - 1, win.y + 1, win.w + 2, win.h + 2);
    // Rama okienna
    ctx.fillStyle = PALETTE.windowFrame;
    ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.fillStyle = PALETTE.windowFrameHi;
    ctx.fillRect(win.x + 1, win.y, win.w - 2, 1);
    // Szyba
    ctx.fillStyle = PALETTE.windowGlass;
    ctx.fillRect(win.x + 2, win.y + 2, win.w - 4, win.h - 4);
    ctx.fillStyle = PALETTE.windowGlassDeep;
    ctx.fillRect(win.x + 2, win.y + 2, win.w - 4, 2);
    // Szprosy
    ctx.fillStyle = PALETTE.windowFrame;
    const midX = win.x + Math.floor(win.w / 2);
    const midY = win.y + Math.floor(win.h / 2);
    ctx.fillRect(midX, win.y + 1, 1, win.h - 2);
    if (win.w >= 20) {
      ctx.fillRect(win.x + 2, midY, win.w - 4, 1);
    }
    // Bliki na szybach
    ctx.fillStyle = PALETTE.windowGlint;
    ctx.fillRect(win.x + 3, win.y + 3, 4, 1);
    ctx.fillRect(win.x + 4, win.y + 4, 3, 1);
    if (win.w >= 20) {
      ctx.fillRect(midX + 2, win.y + 3, 4, 1);
      ctx.fillRect(midX + 3, win.y + 4, 3, 1);
    }
    // Zasłonki po bokach dużych okien + karnisz
    if (win.hasCurtains) {
      ctx.fillStyle = '#3b2f24';
      ctx.fillRect(win.x - 5, win.y - 2, win.w + 10, 1);
      // Lewa zasłonka
      ctx.fillStyle = curt.main;
      ctx.fillRect(win.x - 4, win.y - 1, 6, win.h + 2);
      ctx.fillStyle = curt.fold;
      ctx.fillRect(win.x - 3, win.y, 1, win.h + 1);
      ctx.fillRect(win.x, win.y, 1, win.h + 1);
      ctx.fillStyle = curt.hi;
      ctx.fillRect(win.x - 2, win.y, 1, win.h);
      // Prawa zasłonka
      ctx.fillStyle = curt.main;
      ctx.fillRect(win.x + win.w - 2, win.y - 1, 6, win.h + 2);
      ctx.fillStyle = curt.fold;
      ctx.fillRect(win.x + win.w - 1, win.y, 1, win.h + 1);
      ctx.fillRect(win.x + win.w + 2, win.y, 1, win.h + 1);
      ctx.fillStyle = curt.hi;
      ctx.fillRect(win.x + win.w, win.y, 1, win.h);
    }
    // Jasny parapet 3D
    ctx.fillStyle = PALETTE.windowSill;
    ctx.fillRect(win.x - 1, win.y + win.h, win.w + 2, 2);
    ctx.fillStyle = PALETTE.windowSillShade;
    ctx.fillRect(win.x - 1, win.y + win.h + 2, win.w + 2, 1);
  }

  // 4. Dekoracje na wysokiej tylnej ścianie północnej
  for (let i = 0; i < wallDecors.length; i++) {
    const d = wallDecors[i];
    if (d.kind === 'picture') {
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.fillRect(d.x - 1, d.y + 1, d.w + 1, d.h);
      ctx.fillStyle = '#473626';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = '#685038';
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
      ctx.fillStyle = '#9aa8a0';
      ctx.fillRect(d.x + 2, d.y + 2, d.w - 4, 4);
      ctx.fillStyle = '#6f7858';
      ctx.fillRect(d.x + 2, d.y + 6, d.w - 4, d.h - 8);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(d.x + 5, d.y + 5, 4, 3);
      ctx.fillStyle = '#d4c8a8';
      ctx.fillRect(d.x + d.w - 5, d.y + 3, 2, 2);
    } else if (d.kind === 'kitchen_cabinet') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(d.x - 1, d.y + 2, d.w + 1, d.h);
      ctx.fillStyle = '#5c4b39';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = '#735f49';
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 3);
      ctx.fillStyle = '#3d3124';
      ctx.fillRect(d.x, d.y + d.h - 2, d.w, 2);
      const mid = d.x + Math.floor(d.w / 2);
      ctx.fillStyle = '#3a2e22';
      ctx.fillRect(mid, d.y + 1, 1, d.h - 3);
      ctx.fillStyle = '#c9b892';
      ctx.fillRect(mid - 3, d.y + d.h - 5, 1, 2);
      ctx.fillRect(mid + 2, d.y + d.h - 5, 1, 2);
    } else if (d.kind === 'mirror') {
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.fillRect(d.x - 1, d.y + 1, d.w + 1, d.h + 1);
      ctx.fillStyle = '#394345';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = '#8fa6a8';
      ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
      ctx.fillStyle = '#c7d8d5';
      ctx.fillRect(d.x + 2, d.y + 2, 3, 2);
      ctx.fillRect(d.x + 4, d.y + 4, 2, 3);
      ctx.fillRect(d.x + 8, d.y + 2, 2, 2);
      ctx.fillStyle = '#b7b09c';
      ctx.fillRect(d.x, d.y + d.h, d.w, 1);
    } else if (d.kind === 'poster') {
      const pv = theme ? theme.posterVariant : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(d.x - 1, d.y + 1, d.w + 1, d.h);
      ctx.fillStyle = '#2e3638';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      if (pv === 0) {
        ctx.fillStyle = '#4f6266';
        ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
        ctx.fillStyle = '#c9a66b';
        ctx.fillRect(d.x + 3, d.y + 2, 4, 4);
        ctx.fillStyle = '#8a5a42';
        ctx.fillRect(d.x + 9, d.y + 4, 7, 5);
        ctx.fillStyle = '#d4cab0';
        ctx.fillRect(d.x + 10, d.y + 2, 4, 3);
      } else if (pv === 1) {
        ctx.fillStyle = '#5c5448';
        ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
        ctx.fillStyle = '#8a5a42';
        ctx.fillRect(d.x + 4, d.y + 4, 11, 4);
        ctx.fillStyle = '#2b2824';
        ctx.fillRect(d.x + 5, d.y + 8, 3, 2);
        ctx.fillRect(d.x + 11, d.y + 8, 3, 2);
      } else {
        ctx.fillStyle = '#3d4a4d';
        ctx.fillRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
        ctx.fillStyle = '#d4cab0';
        ctx.fillRect(d.x + 13, d.y + 2, 4, 4);
        ctx.fillStyle = '#4e5c47';
        ctx.fillRect(d.x + 2, d.y + 6, d.w - 4, 4);
      }
    }
  }
}

/** Rysuje ozdobne dywany z bordiurą, wzorem geometrycznym lat 90. i frędzlami po bokach oraz właz do piwnicy. */
function drawFloorProps(ctx, floor) {
  const { floorProps } = floor;
  const rugCol = (floor.theme && floor.theme.rugSalon) || ['#754b36', '#8a5a42', '#b08b66', '#5e3a28', '#c7b89c'];

  const drawFringe = (rx, ry, rw, rh, col) => {
    ctx.fillStyle = col;
    for (let fy = ry + 1; fy < ry + rh - 1; fy += 2) {
      ctx.fillRect(rx - 2, fy, 2, 1);
      ctx.fillRect(rx + rw, fy, 2, 1);
    }
  };

  for (let i = 0; i < floorProps.length; i++) {
    const p = floorProps[i];
    if (p.kind === 'rug_salon') {
      drawFringe(p.x, p.y, p.w, p.h, rugCol[4] || '#c4b89c');
      // Zewnętrzna ciemna ramka i główne tło
      ctx.fillStyle = rugCol[3];
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = rugCol[0];
      ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      ctx.fillStyle = rugCol[1];
      ctx.fillRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);
      // Bordiura geometryczna lat 90.
      ctx.fillStyle = rugCol[2];
      ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, 1);
      ctx.fillRect(p.x + 4, p.y + p.h - 5, p.w - 8, 1);
      ctx.fillRect(p.x + 4, p.y + 4, 1, p.h - 8);
      ctx.fillRect(p.x + p.w - 5, p.y + 4, 1, p.h - 8);
      // Pikselowy ornament w narożnikach i centralny romb/medalion
      const mx = p.x + Math.floor(p.w / 2);
      const my = p.y + Math.floor(p.h / 2);
      ctx.fillStyle = rugCol[3];
      ctx.fillRect(mx - 8, my - 4, 16, 8);
      ctx.fillRect(mx - 5, my - 6, 10, 12);
      ctx.fillStyle = rugCol[2];
      ctx.fillRect(mx - 6, my - 3, 12, 6);
      ctx.fillStyle = rugCol[0];
      ctx.fillRect(mx - 4, my - 2, 8, 4);
      ctx.fillStyle = rugCol[4] || '#c4b89c';
      ctx.fillRect(mx - 1, my - 1, 2, 2);
      // Narożne akcenty
      ctx.fillStyle = rugCol[2];
      ctx.fillRect(p.x + 6, p.y + 6, 2, 2);
      ctx.fillRect(p.x + p.w - 8, p.y + 6, 2, 2);
      ctx.fillRect(p.x + 6, p.y + p.h - 8, 2, 2);
      ctx.fillRect(p.x + p.w - 8, p.y + p.h - 8, 2, 2);
    } else if (p.kind === 'rug_master') {
      drawFringe(p.x, p.y, p.w, p.h, '#bfb397');
      ctx.fillStyle = '#574a38';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#6c5d47';
      ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      ctx.fillStyle = '#7d6c54';
      ctx.fillRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);
      ctx.fillStyle = '#a39173';
      ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, 1);
      ctx.fillRect(p.x + 4, p.y + p.h - 5, p.w - 8, 1);
      ctx.fillRect(p.x + 4, p.y + 4, 1, p.h - 8);
      ctx.fillRect(p.x + p.w - 5, p.y + 4, 1, p.h - 8);
      // Delikatne romby w środku
      const my = p.y + Math.floor(p.h / 2);
      ctx.fillStyle = '#5e503d';
      for (let rx = p.x + 9; rx < p.x + p.w - 9; rx += 8) {
        ctx.fillRect(rx, my - 2, 4, 4);
        ctx.fillStyle = '#a39173';
        ctx.fillRect(rx + 1, my - 1, 2, 2);
        ctx.fillStyle = '#5e503d';
      }
    } else if (p.kind === 'rug_child') {
      drawFringe(p.x, p.y, p.w, p.h, '#c4bca0');
      ctx.fillStyle = '#596653';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#6f7d68';
      ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);
      // Zgaszone pasy / kolorowa ramka lat 90.
      ctx.fillStyle = '#a89a74';
      ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
      ctx.fillStyle = '#7c8a74';
      ctx.fillRect(p.x + 6, p.y + 6, p.w - 12, p.h - 12);
      ctx.fillStyle = '#91634c';
      ctx.fillRect(p.x + 8, p.y + Math.floor(p.h / 2) - 1, p.w - 16, 2);
    } else if (p.kind === 'hall_runner') {
      ctx.fillStyle = '#593c2d';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#754e3a';
      ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      ctx.fillStyle = '#9c7858';
      ctx.fillRect(p.x + 3, p.y + 2, 1, p.h - 4);
      ctx.fillRect(p.x + p.w - 4, p.y + 2, 1, p.h - 4);
      // Frędzle na końcach chodnika
      ctx.fillStyle = '#bfb397';
      for (let fx = p.x + 1; fx < p.x + p.w - 1; fx += 2) {
        ctx.fillRect(fx, p.y - 2, 1, 2);
        ctx.fillRect(fx, p.y + p.h, 1, 2);
      }
      // Delikatny wzorek wzdłuż środka
      ctx.fillStyle = '#5e3d2d';
      for (let ry = p.y + 6; ry < p.y + p.h - 6; ry += 10) {
        ctx.fillRect(p.x + Math.floor(p.w / 2) - 2, ry, 4, 4);
        ctx.fillStyle = '#b08e6b';
        ctx.fillRect(p.x + Math.floor(p.w / 2) - 1, ry + 1, 2, 2);
        ctx.fillStyle = '#5e3d2d';
      }
    } else if (p.kind === 'doormat') {
      ctx.fillStyle = '#423628';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#69563f';
      ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      ctx.fillStyle = '#4d3e2d';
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
      ctx.fillStyle = '#857e72';
      ctx.fillRect(p.x + p.w - 6, p.y + Math.floor(p.h / 2) - 1, 3, 3);
      ctx.fillStyle = '#33281e';
      ctx.fillRect(p.x + p.w - 5, p.y + Math.floor(p.h / 2), 1, 1);
    }
  }
}

/** Rysuje skośne smugi bladego światła dziennego wpadające z północnych okien w dół na podłogę. */
function drawWindowLightBeams(ctx, floor) {
  const { windows } = floor;
  for (let i = 0; i < windows.length; i++) {
    const win = windows[i];
    const topY = win.floorY !== undefined ? win.floorY : 4;
    const botY = Math.min(win.roomYMax, topY + win.beamLen);
    const slant = -Math.round((botY - topY) * 0.34);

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

/**
 * Stan mebla po przeszukaniu (W2.4): bryła przygasa, a szuflady, drzwi i wieka zostają otwarte i puste.
 * Elementy wystają przed front mebla, żeby różnicę było widać z całego pokoju.
 */
function drawSearchedFurnitureMark(ctx, kind, x, y, w, h, fy, faceH) {
  const inside = '#0f0c09';
  const bottom = y + h;
  ctx.fillStyle = 'rgba(16,14,11,0.30)';
  ctx.fillRect(x, y, w, h);

  // Wysunięta pusta szuflada
  const drawer = (dx, dw, out) => {
    ctx.fillStyle = '#5e4b36';
    ctx.fillRect(dx, bottom - 2, dw, out + 2);
    ctx.fillStyle = inside;
    ctx.fillRect(dx + 1, bottom - 2, dw - 2, out);
    ctx.fillStyle = '#a08057';
    ctx.fillRect(dx, bottom + out, dw, 2);
    ctx.fillStyle = '#d6bf85';
    ctx.fillRect(dx + Math.floor(dw / 2) - 1, bottom + out, 2, 1);
  };
  // Pusta wnęka z drzwiami otwartymi na boki
  const doors = (leaf, leafShade) => {
    ctx.fillStyle = inside;
    ctx.fillRect(x + 2, fy + 1, w - 4, faceH - 1);
    ctx.fillStyle = leaf;
    ctx.fillRect(x - 1, fy + 1, 2, faceH + 3);
    ctx.fillRect(x + w - 1, fy + 1, 2, faceH + 3);
    ctx.fillStyle = leafShade;
    ctx.fillRect(x + 1, fy + 1, 1, faceH + 2);
    ctx.fillRect(x + w - 2, fy + 1, 1, faceH + 2);
  };

  switch (kind) {
    case 'wall_unit':
    case 'cupboard':
    case 'dresser':
      drawer(x + 2, Math.floor(w * 0.42), 4);
      drawer(x + w - 2 - Math.floor(w * 0.34), Math.floor(w * 0.34), 2);
      break;
    case 'nightstand':
      drawer(x + 1, w - 2, 3);
      break;
    case 'desk':
      drawer(x + w - 10, 10, 4);
      break;
    case 'wardrobe':
    case 'sink':
      doors('#7a6147', '#2b2118');
      break;
    case 'fridge':
      doors('#d8d2bf', '#6e6a5f');
      break;
    case 'stove':
      // Opuszczone drzwiczki piekarnika
      ctx.fillStyle = inside;
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 2);
      ctx.fillStyle = '#857d6b';
      ctx.fillRect(x + 2, bottom, w - 4, 4);
      ctx.fillStyle = '#c9bda2';
      ctx.fillRect(x + 2, bottom + 3, w - 4, 1);
      break;
    case 'toy_chest':
      // Wieko odchylone do tyłu, skrzynia pusta
      ctx.fillStyle = inside;
      ctx.fillRect(x + 2, y + 1, w - 4, h - faceH - 1);
      ctx.fillStyle = '#9c684d';
      ctx.fillRect(x, y - 3, w, 3);
      ctx.fillStyle = '#6e4733';
      ctx.fillRect(x, y - 1, w, 1);
      break;
    case 'sofa':
      // Poducha zdjęta z siedziska i rzucona na podłogę
      ctx.fillStyle = inside;
      ctx.fillRect(x + 5, y + 5, 9, h - faceH - 6);
      ctx.fillStyle = '#787d5d';
      ctx.fillRect(x + 4, bottom + 1, 9, 5);
      ctx.fillStyle = '#8a906c';
      ctx.fillRect(x + 5, bottom + 1, 7, 2);
      break;
    case 'double_bed':
    case 'child_bed':
      // Ściągnięta narzuta: odsłonięty materac i zwinięty koc w nogach łóżka
      ctx.fillStyle = '#b8ae95';
      ctx.fillRect(x + 2, y + 12, w - 4, h - faceH - 16);
      ctx.fillStyle = '#8f866f';
      ctx.fillRect(x + 4, y + 15, w - 9, 1);
      ctx.fillStyle = '#4f543f';
      ctx.fillRect(x + 1, fy - 5, w - 2, 5);
      ctx.fillStyle = '#7f8565';
      ctx.fillRect(x + 2, fy - 5, w - 6, 2);
      break;
    default:
      ctx.fillStyle = inside;
      ctx.fillRect(x + 2, fy + 1, Math.max(4, w - 4), Math.max(2, faceH - 2));
  }
}

/**
 * Rysuje pojedynczy mebel w rzucie 3/4 (~60°) w bogatym pixel arcie 1:1 lat 90.:
 * 3-tonowe cieniowanie, słoje drewna, witryny, cerata w kratkę, narzucony koc, detale i stan przeszukania.
 */
function drawFurnitureItem(ctx, f, floor, isHighlighted) {
  const { x, y, w, h, faceH, kind } = f;
  const topH = Math.max(4, h - faceH);
  const fy = y + topH;
  const theme = floor ? floor.theme : null;

  // Spójny cień rzucany w lewo-dół
  ctx.fillStyle = PALETTE.furnitureShadow;
  ctx.fillRect(x - 2, y + 2, w + 1, h - 1);

  switch (kind) {
    case 'wall_unit': {
      // Meblościanka z lat 90.: 3-tonowe drewno ze słojami, przeszklona witryna z talerzykami/książkami, mosiężne uchwyty
      ctx.fillStyle = '#5c4937';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#735c46';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#4f3e2e';
      ctx.fillRect(x + 2, y + 4, w - 4, 1);
      // Front 3D
      ctx.fillStyle = '#423325';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#292017';
      ctx.fillRect(x, y + h - 1, w, 1);
      // 4 segmenty
      const segW = Math.floor(w / 4);
      for (let s = 1; s < 4; s++) {
        ctx.fillStyle = '#261d15';
        ctx.fillRect(x + s * segW, y, 1, h);
      }
      // Segment 0 i 3: szuflady/szafki z ramką i mosiężnymi uchwytami
      for (const sIdx of [0, 3]) {
        const sx = x + sIdx * segW + 1;
        const sw = sIdx === 3 ? (w - 3 * segW - 2) : (segW - 2);
        ctx.fillStyle = '#524030';
        ctx.fillRect(sx, fy + 1, sw, faceH - 2);
        ctx.fillStyle = '#2e241a';
        ctx.fillRect(sx, fy + 3, sw, 1);
        ctx.fillStyle = '#c9b27a';
        ctx.fillRect(sx + Math.floor(sw / 2) - 1, fy + 1, 3, 1);
        ctx.fillRect(sx + Math.floor(sw / 2) - 1, fy + 5, 3, 1);
      }
      // Segment 1 i 2: przeszklona witryna z połyskiem i drobniutkimi talerzykami / książkami
      for (let s = 1; s <= 2; s++) {
        const sx = x + s * segW + 2;
        const sw = segW - 3;
        ctx.fillStyle = '#6f7e7c';
        ctx.fillRect(sx, fy + 1, sw, faceH - 2);
        // Drobniutkie talerzyki (seg 1) lub kolorowe książki (seg 2) w witrynie
        if (s === 1) {
          ctx.fillStyle = '#c7bfa8';
          ctx.fillRect(sx + 1, fy + 2, 2, 2);
          ctx.fillRect(sx + 4, fy + 2, 2, 2);
          ctx.fillStyle = '#9aa8a4';
          ctx.fillRect(sx + 7, fy + 2, 2, 2);
        } else {
          ctx.fillStyle = '#8a523c';
          ctx.fillRect(sx + 1, fy + 2, 2, 3);
          ctx.fillStyle = '#55695b';
          ctx.fillRect(sx + 3, fy + 2, 2, 3);
          ctx.fillStyle = '#b59d6b';
          ctx.fillRect(sx + 6, fy + 2, 2, 3);
        }
        // Półka + ukośny blik szyby
        ctx.fillStyle = '#3b2e22';
        ctx.fillRect(sx, fy + 4, sw, 1);
        ctx.fillStyle = 'rgba(210,224,218,0.45)';
        ctx.fillRect(sx + 1, fy + 1, 3, 1);
        ctx.fillRect(sx + 2, fy + 2, 2, 1);
      }
      break;
    }
    case 'tv_crt': {
      // Szafka RTV z magnetowidem + obudowa TV CRT z ciemnozielonkawym wypukłym ekranem i czerwoną diodą
      ctx.fillStyle = '#47382a';
      ctx.fillRect(x, y + 3, w, h - 3);
      ctx.fillStyle = '#33281e';
      ctx.fillRect(x, fy + 3, w, faceH - 3);
      // Magnetowid na dolnej półce (z zielonym punktem zegara)
      ctx.fillStyle = '#232220';
      ctx.fillRect(x + 2, fy + faceH - 3, w - 4, 2);
      ctx.fillStyle = '#5fa36c';
      ctx.fillRect(x + w - 5, fy + faceH - 2, 2, 1);
      // Obudowa CRT
      ctx.fillStyle = '#b8ac8d';
      ctx.fillRect(x + 1, y, w - 2, topH);
      ctx.fillStyle = '#cfc4a5';
      ctx.fillRect(x + 2, y + 1, w - 4, 2);
      ctx.fillStyle = '#94896e';
      ctx.fillRect(x + 1, fy, w - 2, faceH - 2);
      // Wypukły ciemnozielonkawy ekran CRT
      ctx.fillStyle = '#1f2824';
      ctx.fillRect(x + 3, fy + 1, w - 9, faceH - 4);
      ctx.fillStyle = '#2d3b35';
      ctx.fillRect(x + 4, fy + 1, w - 11, faceH - 5);
      ctx.fillStyle = '#4f635a';
      ctx.fillRect(x + 4, fy + 1, 3, 1);
      ctx.fillRect(x + 4, fy + 2, 2, 1);
      // Panel + czerwona dioda standby
      ctx.fillStyle = '#36322c';
      ctx.fillRect(x + w - 5, fy + 1, 3, faceH - 4);
      ctx.fillStyle = '#c44234';
      ctx.fillRect(x + w - 4, fy + faceH - 4, 1, 1);
      // Antenka V na górze
      ctx.fillStyle = '#2b2824';
      ctx.fillRect(x + Math.floor(w / 2) - 2, y + 2, 4, 1);
      ctx.fillRect(x + Math.floor(w / 2) - 3, y + 1, 1, 1);
      ctx.fillRect(x + Math.floor(w / 2) + 2, y + 1, 1, 1);
      break;
    }
    case 'sofa': {
      // Sofa: zaokrąglone pikselowe podłokietniki, 3 poduchy z cieniowaniem fałd, narzucony koc w innym odcieniu
      const sp = (theme && theme.sofa) || {
        base: '#494c37', back: '#5d6146', backHi: '#727757', cushion: '#787d5d', cushionHi: '#8a906c',
        cushionShade: '#62664b', front: '#555940', plinth: '#3c3f2d', arm: '#64694c', armFront: '#4c5039',
        throwMain: '#8c5a40', throwHi: '#a46d50', throwShade: '#6b432f'
      };
      // Główna bryła (zaokrąglone rogi podłokietników)
      ctx.fillStyle = sp.base;
      ctx.fillRect(x + 1, y, w - 2, h);
      ctx.fillRect(x, y + 1, w, h - 2);
      // Oparcie 3-tonowe
      ctx.fillStyle = sp.back;
      ctx.fillRect(x + 3, y, w - 6, 4);
      ctx.fillStyle = sp.backHi;
      ctx.fillRect(x + 4, y + 1, w - 8, 1);
      // 3 wyraźne poduchy siedziska z cieniami szwów i fałd
      const innerW = w - 8;
      const cushionW = Math.floor(innerW / 3);
      for (let i = 0; i < 3; i++) {
        const cx = x + 4 + i * cushionW;
        const cw = i === 2 ? (innerW - 2 * cushionW) : cushionW;
        ctx.fillStyle = sp.cushion;
        ctx.fillRect(cx, y + 4, cw - 1, topH - 4);
        ctx.fillStyle = sp.cushionHi;
        ctx.fillRect(cx + 1, y + 5, cw - 3, 2);
        ctx.fillStyle = sp.cushionShade;
        ctx.fillRect(cx + 1, fy - 1, cw - 3, 1);
      }
      // Narzucony koc przewieszony przez prawą część oparcia i siedziska
      const tx = x + w - 13;
      ctx.fillStyle = sp.throwMain;
      ctx.fillRect(tx, y + 1, 7, topH);
      ctx.fillStyle = sp.throwHi;
      ctx.fillRect(tx + 1, y + 2, 2, topH - 2);
      ctx.fillRect(tx + 4, y + 3, 2, topH - 4);
      ctx.fillStyle = sp.throwShade;
      ctx.fillRect(tx, fy, 7, 2);
      // Front i cokół
      ctx.fillStyle = sp.front;
      ctx.fillRect(x + 4, fy, w - 8, faceH - 2);
      ctx.fillStyle = sp.plinth;
      ctx.fillRect(x + 1, fy + faceH - 2, w - 2, 2);
      // Zaokrąglone podłokietniki
      ctx.fillStyle = sp.arm;
      ctx.fillRect(x, y + 1, 4, h - 4);
      ctx.fillRect(x + w - 4, y + 1, 4, h - 4);
      ctx.fillStyle = sp.backHi;
      ctx.fillRect(x + 1, y + 2, 2, topH - 3);
      ctx.fillRect(x + w - 3, y + 2, 2, topH - 3);
      ctx.fillStyle = sp.armFront;
      ctx.fillRect(x, fy, 4, faceH - 2);
      ctx.fillRect(x + w - 4, fy, 4, faceH - 2);
      // Nóżki drewniane
      ctx.fillStyle = '#2d231a';
      ctx.fillRect(x + 2, y + h - 1, 2, 1);
      ctx.fillRect(x + w - 4, y + h - 1, 2, 1);
      break;
    }
    case 'armchair': {
      // Fotel z zaokrąglonymi podłokietnikami, 3-tonową poduchą i małym jaśkiem
      ctx.fillStyle = '#524636';
      ctx.fillRect(x + 1, y, w - 2, h);
      ctx.fillRect(x, y + 1, w, h - 2);
      ctx.fillStyle = '#6b5c46';
      ctx.fillRect(x + 3, y, w - 6, 4);
      ctx.fillStyle = '#7f6e54';
      ctx.fillRect(x + 4, y + 1, w - 8, 1);
      // Poduszka siedziska
      ctx.fillStyle = '#7d6c54';
      ctx.fillRect(x + 3, y + 4, w - 6, topH - 4);
      ctx.fillStyle = '#917e63';
      ctx.fillRect(x + 4, y + 5, w - 8, 2);
      // Mała poduszka dekoracyjna
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x + 4, y + 4, 4, 3);
      // Front i podłokietniki
      ctx.fillStyle = '#594c3a';
      ctx.fillRect(x + 3, fy, w - 6, faceH - 1);
      ctx.fillStyle = '#3d3326';
      ctx.fillRect(x + 1, fy + faceH - 2, w - 2, 2);
      ctx.fillStyle = '#665843';
      ctx.fillRect(x, y + 1, 3, h - 3);
      ctx.fillRect(x + w - 3, y + 1, 3, h - 3);
      break;
    }
    case 'coffee_table': {
      // Ława ze słojami drewna, dolną półką, gazetą, kubkiem i widocznymi nogami
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 1);
      ctx.fillStyle = '#5e4e3a';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#78644b';
      ctx.fillRect(x + 1, y + 1, w - 2, topH - 2);
      ctx.fillStyle = '#6b5842';
      ctx.fillRect(x + 2, y + 4, w - 4, 1);
      // Listwa i 2 przednie nogi
      ctx.fillStyle = '#473a2b';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = '#362b20';
      ctx.fillRect(x + 1, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 3, fy + 2, 2, faceH - 2);
      // Gazeta + kubek
      ctx.fillStyle = '#cfc5ab';
      ctx.fillRect(x + 3, y + 2, 7, 5);
      ctx.fillStyle = '#7a7364';
      ctx.fillRect(x + 4, y + 3, 5, 1);
      ctx.fillRect(x + 4, y + 5, 4, 1);
      ctx.fillStyle = '#8c553e';
      ctx.fillRect(x + w - 7, y + 3, 3, 3);
      ctx.fillStyle = '#c4b89b';
      ctx.fillRect(x + w - 6, y + 3, 1, 1);
      break;
    }
    case 'fridge': {
      // Lodówka z zaokrągloną górą, ciemną uszczelką, uchwytami i kolorowym magnesem
      ctx.fillStyle = '#d8d2bf';
      ctx.fillRect(x + 1, y, w - 2, topH);
      ctx.fillRect(x, y + 1, w, topH - 1);
      ctx.fillStyle = '#ede8d8';
      ctx.fillRect(x + 2, y + 1, w - 4, 2);
      // Front drzwi
      ctx.fillStyle = '#c2bcab';
      ctx.fillRect(x, fy, w, faceH);
      // Ciemna uszczelka krawędziowa i podział zamrażalnika
      ctx.fillStyle = '#6e6a5f';
      ctx.fillRect(x, fy, w, 1);
      ctx.fillRect(x, fy + 3, w, 1);
      ctx.fillStyle = '#8f897a';
      ctx.fillRect(x, y + h - 1, w, 1);
      // Uchwyty metalowe
      ctx.fillStyle = '#57534a';
      ctx.fillRect(x + w - 3, fy + 1, 1, 2);
      ctx.fillRect(x + w - 3, fy + 4, 1, 3);
      // Mały magnes / karteczka na drzwiach
      ctx.fillStyle = '#a85240';
      ctx.fillRect(x + 3, fy + 4, 2, 2);
      ctx.fillStyle = '#dfd8c3';
      ctx.fillRect(x + 6, fy + 4, 2, 2);
      break;
    }
    case 'stove': {
      // Kuchenka: 4 palniki, garnek z pokrywką + czajnik, pokrętła, szyba piekarnika z uchwytem
      ctx.fillStyle = '#aba28e';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#c2b9a5';
      ctx.fillRect(x + 1, y + 1, w - 2, 1);
      // 4 palniki
      ctx.fillStyle = '#292622';
      ctx.fillRect(x + 2, y + 2, 4, 3);
      ctx.fillRect(x + 11, y + 2, 4, 3);
      ctx.fillRect(x + 2, y + 6, 4, 3);
      ctx.fillRect(x + 11, y + 6, 4, 3);
      // Garnek na lewym górnym palniku
      ctx.fillStyle = '#6e7678';
      ctx.fillRect(x + 2, y + 1, 5, 4);
      ctx.fillStyle = '#9aa3a6';
      ctx.fillRect(x + 3, y + 1, 3, 2);
      ctx.fillStyle = '#2b2824';
      ctx.fillRect(x + 4, y + 2, 1, 1);
      // Czajnik (rdzawy emaliowany) na prawym dolnym palniku
      ctx.fillStyle = '#8f4d3b';
      ctx.fillRect(x + 11, y + 5, 4, 4);
      ctx.fillStyle = '#b0644f';
      ctx.fillRect(x + 12, y + 5, 2, 2);
      // Przednia ścianka piekarnika
      ctx.fillStyle = '#857d6b';
      ctx.fillRect(x, fy, w, faceH);
      // Pokrętła
      ctx.fillStyle = '#2e2b26';
      for (let kx = 3; kx <= 13; kx += 3) ctx.fillRect(x + kx, fy + 1, 2, 1);
      // Szyba piekarnika + uchwyt
      ctx.fillStyle = '#c9bda2';
      ctx.fillRect(x + 3, fy + 2, w - 6, 1);
      ctx.fillStyle = '#24221f';
      ctx.fillRect(x + 3, fy + 3, w - 6, faceH - 4);
      ctx.fillStyle = '#48504e';
      ctx.fillRect(x + 4, fy + 3, 4, 1);
      break;
    }
    case 'sink': {
      // Zlew: stalowa komora z głębią, ociekacz z rowkami, chromowany kran i szafka
      ctx.fillStyle = '#b7ab8b';
      ctx.fillRect(x, y, w, topH);
      // Ociekacz po lewej
      ctx.fillStyle = '#939b9c';
      ctx.fillRect(x + 1, y + 1, 6, topH - 2);
      ctx.fillStyle = '#737b7c';
      ctx.fillRect(x + 2, y + 2, 4, 1);
      ctx.fillRect(x + 2, y + 4, 4, 1);
      ctx.fillRect(x + 2, y + 6, 4, 1);
      // Stalowa komora po prawej
      ctx.fillStyle = '#687173';
      ctx.fillRect(x + 8, y + 2, w - 10, topH - 3);
      ctx.fillStyle = '#4d5557';
      ctx.fillRect(x + 9, y + 2, w - 12, 2);
      ctx.fillStyle = '#2b3031';
      ctx.fillRect(x + 12, y + 5, 2, 1); // odpływ
      // Chromowany kran
      ctx.fillStyle = '#c2cccd';
      ctx.fillRect(x + 11, y + 1, 2, 3);
      // Szafka pod zlewem
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#3b2f23';
      ctx.fillRect(x + Math.floor(w / 2), fy, 1, faceH);
      ctx.fillStyle = '#c9b27a';
      ctx.fillRect(x + Math.floor(w / 2) - 3, fy + 2, 1, 2);
      ctx.fillRect(x + Math.floor(w / 2) + 2, fy + 2, 1, 2);
      break;
    }
    case 'cupboard': {
      // Kredens kuchenny: blat ze słojami, 2 szuflady, 2 drzwiczki z mosiężnymi uchwytami
      ctx.fillStyle = '#6b5942';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#806b50';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#594a36';
      ctx.fillRect(x + 2, y + 4, w - 4, 1);
      ctx.fillStyle = '#4d3e2d';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#33281d';
      ctx.fillRect(x, fy + 3, w, 1);
      ctx.fillRect(x + Math.floor(w / 2), fy, 1, faceH);
      ctx.fillStyle = '#c9b27a';
      ctx.fillRect(x + 5, fy + 1, 3, 1);
      ctx.fillRect(x + w - 8, fy + 1, 3, 1);
      ctx.fillRect(x + Math.floor(w / 2) - 3, fy + 4, 1, 2);
      ctx.fillRect(x + Math.floor(w / 2) + 2, fy + 4, 1, 2);
      break;
    }
    case 'oilcloth_table': {
      // Stół kuchenny z ceratą w drobną kratkę, falującym brzegiem, wyraźnymi nogami i talerzykiem
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 2);
      // Blat z ceratą w drobną kratkę 3×3
      ctx.fillStyle = '#85917a';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#6e7a65';
      for (let tx = x + 3; tx < x + w; tx += 4) ctx.fillRect(tx, y, 1, topH);
      for (let ty = y + 3; ty < y + topH; ty += 4) ctx.fillRect(x, ty, w, 1);
      ctx.fillStyle = '#9ca890';
      for (let ty = y + 1; ty < y + topH - 1; ty += 4) {
        for (let tx = x + 1; tx < x + w - 1; tx += 4) {
          ctx.fillRect(tx, ty, 1, 1);
        }
      }
      // Talerzyk i kubek na stole
      ctx.fillStyle = '#dcd6c4';
      ctx.fillRect(x + 6, y + 4, 5, 4);
      ctx.fillStyle = '#b5af9d';
      ctx.fillRect(x + 7, y + 5, 3, 2);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x + w - 9, y + 6, 3, 3);
      // Zwisający brzeg ceraty + drewniana oskrzynia
      ctx.fillStyle = '#66735e';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x + 1, fy + 2, w - 2, 1);
      // 4 drewniane nogi
      ctx.fillStyle = '#3d3024';
      ctx.fillRect(x + 2, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 4, fy + 2, 2, faceH - 2);
      ctx.fillStyle = '#2b2219';
      ctx.fillRect(x + 5, fy + 3, 2, faceH - 3);
      ctx.fillRect(x + w - 7, fy + 3, 2, faceH - 3);
      break;
    }
    case 'chair': {
      ctx.fillStyle = '#4a3c2d';
      ctx.fillRect(x, y, w, 2);
      ctx.fillStyle = '#735f4a';
      ctx.fillRect(x + 1, y + 2, w - 2, topH - 2);
      ctx.fillStyle = '#524334';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = '#382c21';
      ctx.fillRect(x + 1, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 3, fy + 2, 2, faceH - 2);
      break;
    }
    case 'bathtub': {
      // Wanna z zaokrąglonym wnętrzem, 3-tonowym połyskiem emalii, odpływem i chromowanym kranem
      ctx.fillStyle = '#e0dac7';
      ctx.fillRect(x + 1, y, w - 2, h - faceH + 2);
      ctx.fillRect(x, y + 1, w, h - faceH);
      ctx.fillStyle = '#b8b29f';
      ctx.fillRect(x, y + h - faceH, w, faceH);
      ctx.fillStyle = '#918b7b';
      ctx.fillRect(x, y + h - 1, w, 1);
      // Zaokrąglone wnętrze wanny
      const inH = h - faceH - 4;
      ctx.fillStyle = '#8b9da0';
      ctx.fillRect(x + 3, y + 3, w - 6, inH);
      ctx.fillRect(x + 2, y + 4, w - 4, inH - 2);
      // Cień i połysk emalii
      ctx.fillStyle = '#76878a';
      ctx.fillRect(x + 3, y + 3, w - 6, 3);
      ctx.fillStyle = '#b2c4c7';
      ctx.fillRect(x + 4, y + 7, w - 8, 5);
      ctx.fillStyle = '#d4e2e3';
      ctx.fillRect(x + 5, y + 8, 2, 3);
      // Odpływ i chromowany kran z kurkami
      ctx.fillStyle = '#3c4547';
      ctx.fillRect(x + Math.floor(w / 2), y + inH, 1, 1);
      ctx.fillStyle = '#c2cccd';
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 1, 3, 3);
      ctx.fillStyle = '#7a8688';
      ctx.fillRect(x + Math.floor(w / 2) - 3, y + 1, 1, 1);
      ctx.fillRect(x + Math.floor(w / 2) + 3, y + 1, 1, 1);
      break;
    }
    case 'bath_sink': {
      // Umywalka z niecką, kranem, mydelniczką z mydłem i postumentem
      ctx.fillStyle = '#dcd4bd';
      ctx.fillRect(x + 1, y, w - 2, topH);
      ctx.fillRect(x, y + 1, w, topH - 1);
      ctx.fillStyle = '#738285';
      ctx.fillRect(x + 3, y + 2, w - 6, topH - 3);
      ctx.fillStyle = '#9aaab0';
      ctx.fillRect(x + 4, y + 3, 3, 1);
      // Kran + różowo-beżowe mydło na rogu
      ctx.fillStyle = '#c2cccd';
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 1, 2, 2);
      ctx.fillStyle = '#c29b8a';
      ctx.fillRect(x + w - 4, y + 1, 2, 2);
      // Postument
      ctx.fillStyle = '#ada58e';
      ctx.fillRect(x + 1, fy, w - 2, 2);
      ctx.fillStyle = '#948d79';
      ctx.fillRect(x + 4, fy + 2, w - 8, faceH - 2);
      break;
    }
    case 'toilet': {
      // Toaleta ze spłuczką, przyciskiem i wyprofilowaną deską
      ctx.fillStyle = '#e0dac7';
      ctx.fillRect(x + 1, y, w - 2, 4);
      ctx.fillStyle = '#b5c0c2';
      ctx.fillRect(x + Math.floor(w / 2), y + 1, 2, 1); // przycisk spłuczki
      ctx.fillStyle = '#d4ccb4';
      ctx.fillRect(x + 2, y + 4, w - 4, topH - 4);
      ctx.fillStyle = '#758285';
      ctx.fillRect(x + 4, y + 5, w - 8, 3);
      ctx.fillStyle = '#b0a892';
      ctx.fillRect(x + 2, fy, w - 4, 2);
      ctx.fillStyle = '#968f7b';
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
      // Poskładane ręczniki (kremowy i stalowy)
      ctx.fillStyle = '#cfc5ab';
      ctx.fillRect(x + 2, y + 1, w - 4, 3);
      ctx.fillStyle = '#5c6f73';
      ctx.fillRect(x + 2, y + 5, w - 4, 3);
      break;
    }
    case 'wardrobe': {
      // Szafa dwudrzwiowa z płycinami, słojami, uchwytami i cokołem
      ctx.fillStyle = '#4c3d2f';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#614e3d';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#382c21';
      ctx.fillRect(x, fy, w, faceH);
      const half = Math.floor(w / 2);
      ctx.fillStyle = '#4a3b2d';
      ctx.fillRect(x + 2, fy + 1, half - 3, faceH - 3);
      ctx.fillRect(x + half + 1, fy + 1, w - half - 3, faceH - 3);
      ctx.fillStyle = '#241c15';
      ctx.fillRect(x + half, fy, 1, faceH);
      ctx.fillRect(x, y + h - 2, w, 2);
      ctx.fillStyle = '#c9b27a';
      ctx.fillRect(x + half - 3, fy + 2, 1, 3);
      ctx.fillRect(x + half + 2, fy + 2, 1, 3);
      break;
    }
    case 'nightstand': {
      // Stolik nocny z 2 szufladami i wyraźną lampką z abażurem na blacie
      ctx.fillStyle = '#5e4c3a';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#705b46';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#403327';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#2b2219';
      ctx.fillRect(x + 1, fy + 2, w - 2, 1);
      ctx.fillStyle = '#c9b27a';
      ctx.fillRect(x + Math.floor(w / 2) - 1, fy + 1, 2, 1);
      ctx.fillRect(x + Math.floor(w / 2) - 1, fy + 3, 2, 1);
      // Lampka nocna z jasnym abażurem
      ctx.fillStyle = '#473a2b';
      ctx.fillRect(x + 4, y + 5, 3, 2); // podstawa
      ctx.fillStyle = '#d4c8a6';
      ctx.fillRect(x + 3, y + 1, 5, 4); // abażur
      ctx.fillStyle = '#efe5c7';
      ctx.fillRect(x + 4, y + 2, 3, 2); // rozświetlony środek abażuru
      break;
    }
    case 'double_bed': {
      // Łóżko małżeńskie w ludzkich proporcjach (~28×34): drewniany zagłówek, 2 poduszki, wywinięte prześcieradło, pognieciona kołdra
      const q = (theme && theme.quilt) || { main: '#6b7054', hi: '#7f8565', shade: '#545841' };
      ctx.fillStyle = '#47382b';
      ctx.fillRect(x, y, w, h);
      // Rzeźbiony drewniany zagłówek (3-tonowy)
      ctx.fillStyle = '#634f3d';
      ctx.fillRect(x + 1, y + 1, w - 2, 3);
      ctx.fillStyle = '#755e49';
      ctx.fillRect(x + 2, y + 1, w - 4, 1);
      ctx.fillStyle = '#33281e';
      ctx.fillRect(x + 1, y + 4, w - 2, 1);
      // Prześcieradło
      ctx.fillStyle = '#cfc5ab';
      ctx.fillRect(x + 2, y + 5, w - 4, topH - 6);
      // 2 wyraźne poduszki z wgłębieniem i blikiem
      const pw = Math.floor((w - 8) / 2);
      ctx.fillStyle = '#e0d8c3';
      ctx.fillRect(x + 3, y + 6, pw, 6);
      ctx.fillRect(x + w - 3 - pw, y + 6, pw, 6);
      ctx.fillStyle = '#f0e9d8';
      ctx.fillRect(x + 4, y + 7, pw - 2, 2);
      ctx.fillRect(x + w - 2 - pw, y + 7, pw - 2, 2);
      ctx.fillStyle = '#bfb69e';
      ctx.fillRect(x + 4, y + 10, pw - 2, 1);
      ctx.fillRect(x + w - 2 - pw, y + 10, pw - 2, 1);
      // Wywinięty jasny brzeg prześcieradła
      ctx.fillStyle = '#dcd4bd';
      ctx.fillRect(x + 2, y + 13, w - 4, 2);
      // Kołdra z subtelnymi fałdami/zagnieceniami
      ctx.fillStyle = q.main;
      ctx.fillRect(x + 2, y + 15, w - 4, topH - 15);
      ctx.fillStyle = q.shade;
      ctx.fillRect(x + 2, y + 15, w - 4, 1);
      ctx.fillRect(x + 6, y + 19, w - 12, 1);
      ctx.fillRect(x + 4, y + 23, w - 10, 1);
      ctx.fillStyle = q.hi;
      ctx.fillRect(x + 4, y + 17, Math.floor((w - 8) / 2), 2);
      ctx.fillRect(x + Math.floor(w / 2), y + 20, Math.floor((w - 8) / 2), 2);
      // Przednia rama łóżka + nóżki
      ctx.fillStyle = '#544333';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = '#3b2e23';
      ctx.fillRect(x, fy + 2, w, faceH - 3);
      ctx.fillStyle = '#261e16';
      ctx.fillRect(x + 2, y + h - 1, 3, 1);
      ctx.fillRect(x + w - 5, y + h - 1, 3, 1);
      break;
    }
    case 'dresser': {
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#806b50';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#4d402f';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#33291e';
      ctx.fillRect(x + 2, fy + 2, w - 4, 1);
      ctx.fillRect(x + 2, fy + 4, w - 4, 1);
      ctx.fillStyle = '#c9b27a';
      for (const dy of [1, 3, 5]) {
        ctx.fillRect(x + 7, fy + dy, 3, 1);
        ctx.fillRect(x + w - 10, fy + dy, 3, 1);
      }
      break;
    }
    case 'bookshelf': {
      ctx.fillStyle = '#4d3d2f';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#614e3d';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#362b21';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#241c15';
      ctx.fillRect(x + 2, fy + 1, w - 4, 2);
      ctx.fillRect(x + 2, fy + 4, w - 4, 2);
      // Kolorowe (zgaszone) grzbiety książek
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x + 3, fy + 1, 3, 2);
      ctx.fillRect(x + 11, fy + 4, 4, 2);
      ctx.fillStyle = '#5c6f73';
      ctx.fillRect(x + 7, fy + 1, 4, 2);
      ctx.fillRect(x + 3, fy + 4, 3, 2);
      ctx.fillStyle = '#c9bfa4';
      ctx.fillRect(x + 12, fy + 1, 5, 2);
      ctx.fillRect(x + 7, fy + 4, 3, 2);
      break;
    }
    case 'desk': {
      // Biurko z kartką z rysunkiem, małą lampką biurkową i szufladami
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 2, fy + 2, w - 12, faceH - 2);
      ctx.fillStyle = '#6b5a43';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#7f6b50';
      ctx.fillRect(x + 1, y + 1, w - 2, topH - 2);
      ctx.fillStyle = '#4a3d2d';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillRect(x + 1, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 10, fy, 10, faceH);
      ctx.fillStyle = '#33291e';
      ctx.fillRect(x + w - 9, fy + 3, 8, 1);
      ctx.fillStyle = '#c9b27a';
      ctx.fillRect(x + w - 6, fy + 1, 2, 1);
      ctx.fillRect(x + w - 6, fy + 4, 2, 1);
      // Kartka z rysunkiem + mała lampka biurkowa
      ctx.fillStyle = '#e0d9c5';
      ctx.fillRect(x + 4, y + 2, 7, 5);
      ctx.fillStyle = '#8a5a42';
      ctx.fillRect(x + 5, y + 4, 3, 2);
      ctx.fillStyle = '#5c6f73';
      ctx.fillRect(x + w - 7, y + 2, 4, 3);
      ctx.fillStyle = '#e8dfc2';
      ctx.fillRect(x + w - 6, y + 3, 2, 1);
      break;
    }
    case 'child_bed': {
      // Łóżko dziecka (~20×32): drewniany zagłówek, poduszka, zgaszona kolorowa narzuta w pasy
      ctx.fillStyle = '#5a4938';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#705c47';
      ctx.fillRect(x + 1, y + 1, w - 2, 3);
      ctx.fillStyle = '#cfc5ab';
      ctx.fillRect(x + 2, y + 4, w - 4, topH - 5);
      // Poduszka
      ctx.fillStyle = '#e0d8c3';
      ctx.fillRect(x + 4, y + 5, w - 8, 6);
      ctx.fillStyle = '#f0e9d8';
      ctx.fillRect(x + 5, y + 6, w - 10, 2);
      // Narzuta w zgaszone pasy
      ctx.fillStyle = '#687862';
      ctx.fillRect(x + 2, y + 12, w - 4, topH - 12);
      ctx.fillStyle = '#91604a';
      ctx.fillRect(x + 2, y + 16, w - 4, 3);
      ctx.fillStyle = '#a89668';
      ctx.fillRect(x + 2, y + 21, w - 4, 2);
      ctx.fillStyle = '#47392b';
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = '#382c21';
      ctx.fillRect(x, fy + 2, w, faceH - 2);
      break;
    }
    case 'toy_chest': {
      // Drewniana skrzynia z zabawkami z metalowymi okuciami i deskowaniem
      ctx.fillStyle = '#85573f';
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = '#9c684d';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#6e4733';
      ctx.fillRect(x + 1, y + 4, w - 2, 1);
      ctx.fillStyle = '#613e2c';
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = '#4a2f21';
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 3);
      // Metalowe okucia narożne + mosiężna klamra
      ctx.fillStyle = '#3b3833';
      ctx.fillRect(x, y, 2, h);
      ctx.fillRect(x + w - 2, y, 2, h);
      ctx.fillStyle = '#c9b27a';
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

  // Wyraźny, estetyczny stan po przeszukaniu (szuflady, drzwi i wieka zostają otwarte)
  if (f.searched) drawSearchedFurnitureMark(ctx, kind, x, y, w, h, fy, faceH);

  // Dyskretne podświetlenie aktywnego nieprzeszukany mebla w zasięgu interakcji (ciepła paleta #d4c39a)
  if (isHighlighted && !f.searched) {
    ctx.strokeStyle = 'rgba(212,195,154,0.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    const dotX = x + Math.floor(w / 2) - 1;
    const dotY = y - 3;
    ctx.fillStyle = 'rgba(18,16,12,0.78)';
    ctx.fillRect(dotX - 1, dotY - 1, 4, 4);
    ctx.fillStyle = '#d4c39a';
    ctx.fillRect(dotX, dotY, 2, 2);
  }
}

/**
 * Aktualizuje i rysuje płynny półmrok sąsiednich pokoi (Aktywny Pokój — znak rozpoznawczy Stylu B).
 * Pokój z liderem rodziny jest w pełni rozświetlony, sąsiednie pokoje toną w ciepłym półmroku.
 */
function drawActiveRoomLighting(ctx, floor, family) {
  const lead = family && family[0];
  const activeRoomId = lead ? getActiveRoomId(floor, lead.x, lead.y) : floor.rooms[0].id;

  if (!floor.roomLight) floor.roomLight = {};
  const wallTopY = floor.innerY - floor.backWallH;

  for (let i = 0; i < floor.rooms.length; i++) {
    const r = floor.rooms[i];
    const target = r.id === activeRoomId ? 1 : 0;
    const prev = floor.roomLight[r.id] !== undefined ? floor.roomLight[r.id] : target;
    let next = prev + (target - prev) * ROOM_LIGHT_LERP;
    if (Math.abs(target - next) < 0.005) next = target;
    floor.roomLight[r.id] = next;

    const dim = ROOM_DIM_ALPHA * (1 - next);
    if (dim <= 0.005) continue;

    ctx.fillStyle = `rgba(11,11,9,${dim.toFixed(3)})`;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    // Delikatniejsze przygaszenie tylnej ściany północnej nad nieaktywnym pokojem (okna lekko połyskują)
    if (r.isTop) {
      ctx.fillStyle = `rgba(11,11,9,${(dim * 0.78).toFixed(3)})`;
      ctx.fillRect(r.x, wallTopY, r.w, floor.backWallH);
    }
  }
}

/** Rysuje korony murów zewnętrznych, niskie przekroje ścian działowych (#2a2520), front południowy i odcięty fundament 3D (6 px). */
function drawWallCapsAndEntry(ctx, floor) {
  const { w, h, backWallH, wallThickness: t, southWallFaceH, foundationH, door } = floor;
  const northCapY = t - backWallH - t; // -22
  const southRightX = door.x + door.w;
  const southRightW = w - southRightX;

  // Górna powierzchnia murów zewnętrznych (północna ponad tylną ścianą 3D, zachodnia, wschodnia, południowa)
  ctx.fillStyle = PALETTE.wallCap;
  ctx.fillRect(0, northCapY, w, t);                         // północna korona nad tylną ścianą 3D
  ctx.fillRect(0, northCapY, t, h - northCapY);             // zachodnia
  ctx.fillRect(w - t, northCapY, t, h - northCapY);         // wschodnia
  ctx.fillRect(0, door.y, door.x, t);                       // południowa (lewa)
  ctx.fillRect(southRightX, door.y, southRightW, t);        // południowa (prawa)

  // Niskie cokoły przekroju ścian działowych (4 px z ostrą ciemną linią cięcia #2a2520 na górze)
  ctx.fillStyle = PALETTE.wallCap;
  for (const s of floor.wallSegments) ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.fillStyle = PALETTE.wallCutLine;
  for (const s of floor.wallSegments) {
    if (s.vertical) ctx.fillRect(s.x + 1, s.y, s.w - 2, s.h);
    else ctx.fillRect(s.x, s.y + 1, s.w, s.h - 2);
  }

  // Subtelny highlight na zewnętrznych krawędziach murów
  ctx.fillStyle = PALETTE.wallCapHi;
  ctx.fillRect(1, northCapY + 1, w - 2, 1);
  ctx.fillRect(1, northCapY + 1, 1, h - northCapY - 2);
  ctx.fillRect(w - t + 1, northCapY + 1, 1, h - northCapY - 2);

  // Futryny drzwi wewnętrznych
  ctx.fillStyle = PALETTE.doorFrame;
  for (const d of floor.doors) {
    if (d.orientation === 'vertical') {
      ctx.fillRect(d.x, d.y - 1, d.w, 2);
      ctx.fillRect(d.x, d.y + d.h - 1, d.w, 2);
    } else {
      ctx.fillRect(d.x - 1, d.y, 2, d.h);
      ctx.fillRect(d.x + d.w - 1, d.y, 2, d.h);
    }
  }

  // Południowa ścianka frontowa zewnętrzna (6 px)
  const faceY = h;
  ctx.fillStyle = PALETTE.wallSouthFace;
  ctx.fillRect(0, faceY, door.x, southWallFaceH);
  ctx.fillRect(southRightX, faceY, southRightW, southWallFaceH);
  ctx.fillStyle = PALETTE.wallSouthMid;
  ctx.fillRect(0, faceY + 3, door.x, 2);
  ctx.fillRect(southRightX, faceY + 3, southRightW, 2);
  ctx.fillStyle = PALETTE.wallSouthBase;
  ctx.fillRect(0, faceY + southWallFaceH - 1, door.x, 1);
  ctx.fillRect(southRightX, faceY + southWallFaceH - 1, southRightW, 1);

  // Okna na południowej elewacji
  const southWinXs = floor.southWindows;
  for (let i = 0; i < southWinXs.length; i++) {
    const wx = southWinXs[i];
    ctx.fillStyle = PALETTE.windowFrame;
    ctx.fillRect(wx, faceY + 1, 22, 4);
    ctx.fillStyle = '#252c2e';
    ctx.fillRect(wx + 1, faceY + 1, 20, 3);
  }

  // Wyraźna grubość odciętego fundamentu 3D poniżej południowej ściany (6 px)
  const foundY = faceY + southWallFaceH;
  ctx.fillStyle = PALETTE.foundationTop;
  ctx.fillRect(0, foundY, w, 2);
  ctx.fillStyle = PALETTE.foundationMid;
  ctx.fillRect(0, foundY + 2, w, foundationH - 3);
  ctx.fillStyle = PALETTE.foundationDark;
  ctx.fillRect(0, foundY + foundationH - 1, w, 1);
  // Kamienne/betonowe łączenia bloków fundamentu
  ctx.fillStyle = PALETTE.foundationSeam;
  for (let bx = 14; bx < w - 4; bx += 18) {
    ctx.fillRect(bx, foundY + 1, 1, foundationH - 2);
  }
  ctx.fillRect(0, foundY + 3, w, 1);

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
  // Stopień wejściowy na fundamencie
  ctx.fillStyle = '#5c5448';
  ctx.fillRect(door.x - 2, foundY, door.w + 4, 3);
  ctx.fillStyle = '#403a32';
  ctx.fillRect(door.x - 2, foundY + 3, door.w + 4, 2);

  ctx.fillStyle = PALETTE.doorShadow;
  ctx.fillRect(door.x, door.y - door.shadowH, door.w, door.shadowH);
  ctx.fillRect(door.x - 2, foundY + foundationH, door.w + 4, door.shadowH);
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
 * Renderuje wnętrze budynku w Stylu B (wysoka północna ściana 3D bez zasłaniania,
 * niskie przekroje działowe, płynny półmrok sąsiednich pokoi i ludzkie proporcje postaci `1.32×`).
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
  const highlightedFurnitureId = opts.highlightedFurnitureId || null;

  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(centerX, centerY);
  if (angle !== 0) ctx.rotate(angle);
  if (zoom !== 1) ctx.scale(zoom, zoom);
  // Wycentrowanie makiety z uwzględnieniem wysokiej tylnej ściany północnej i fundamentu
  ctx.translate(-floor.w / 2, -(floor.h - floor.backWallH + floor.foundationH) / 2);

  drawExteriorFrame(ctx, floor);
  drawRoomsFloors(ctx, floor);
  drawFloorProps(ctx, floor);
  drawNorthBackWallAndPartitions(ctx, floor);
  drawWindowLightBeams(ctx, floor);

  // Y-sorting brył mebli razem z 3 członkami rodziny w ludzkiej skali CHAR_INTERIOR_SCALE (1.32×)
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
      drawFurnitureItem(ctx, entry.item, floor, entry.item.id === highlightedFurnitureId);
    } else {
      ctx.save();
      ctx.translate(entry.ch.x, entry.ch.y);
      ctx.scale(CHAR_INTERIOR_SCALE, CHAR_INTERIOR_SCALE);
      drawCharacter(ctx, { ...entry.ch, x: 0, y: 0 }, variant);
      ctx.restore();
    }
  }

  // Aktywny Pokój: ciepły półmrok sąsiednich pokoi przed narysowaniem korony ścian
  drawActiveRoomLighting(ctx, floor, family);
  drawWallCapsAndEntry(ctx, floor);
  ctx.restore();

  drawInteriorHeader(ctx, interior, alpha);
}
