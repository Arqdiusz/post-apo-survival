// world.js — deterministyczny, bezszwowy generator świata 2D i zarządzanie chunkami.
// Zapewnia jednolity generator terenu (fBm + Bayer 4x4) dla całego świata włącznie z chunkiem (0,0),
// ciągłą sieć dróg (główna szosa C2 + ciągła droga gruntowa rancza C2 + drogi boczne),
// organiczne pola i miedze dopasowane do osi szosy, klastry leśne (js/trees.js + js/engine.js)
// oraz LRU cache rekordów chunków z pełną kompatybilnością wsteczną.

import { getPropCollider } from './searchedLook.js';
import {
  TREE_MIN_RADIUS,
  TREE_TRUNK_RADIUS,
  TREE_VARIANT,
  createForestTree,
  drawForestCrown,
  drawTreeTrunk,
  drawBush,
  drawTreeContact,
} from './trees.js';
import { makeCircle, makeObb, makeSegment } from './engine.js';
import {
  GEO_CONFIG,
  getOutsideRanchFactor,
  RELIEF,
  traceScarp,
  getHillInCell,
  getReliefHeight,
  isOnSlope,
  isSnowDrift,
  sampleFloodDepth,
  FOREST_LAYOUT,
  getForestDepth,
  isForestGlade,
  getForestTrailDistance,
  getForestType,
  setForestRoadAxis,
  sampleForestStrength,
  sampleWaterSignedDepth,
} from './worldGeo.js';
import { generateChunkCausalPois } from './poiPrefabs.js';
import {
  WALL_H_TOP_DOWN,
  drawBuildingContact,
  getBuildingColliders,
  isBuildingVisible,
} from './buildings.js';

const WATER_PALETTE = Object.freeze([
  [32, 46, 50],
  [42, 60, 64],
  [54, 74, 76],
  [72, 92, 90],
]);

// Rozlana woda: mętna, przebija spod niej droga i pole
const FLOOD_PALETTE = Object.freeze([
  [92, 98, 82],
  [74, 84, 74],
  [56, 70, 66],
  [44, 58, 58],
]);
const FLOOD_WET_TINT = Object.freeze([34, 42, 38, 46]);
// Śnieg: od zagłębień po grzbiety, na końcu cień pod zaspą
const SNOW_PALETTE = Object.freeze([
  [184, 193, 197],
  [198, 205, 207],
  [210, 215, 216],
  [223, 226, 225],
]);
const SNOW_DRIFT_SHADE = Object.freeze([158, 170, 178]);
const ICE_PALETTE = Object.freeze([
  [104, 124, 132],
  [124, 143, 149],
  [146, 162, 166],
]);
const SNOW_COVER = Object.freeze([0, 0.36, 0.62, 2]); // przy topnieniu śnieg zostaje płatami
const SCARP_COLORS = Object.freeze({ edge: '#b5a070', lip: '#8c764f', wall: '#725d40', deep: '#594731', crack: '#43351f', foot: '#2f2619', clod: '#8b7550', tuft: '#8f8449', shadow: 'rgba(0,0,0,0.34)' });
const SCARP_SNOW_COLORS = Object.freeze({ edge: '#eef2f3', lip: '#77706a', wall: '#625c57', deep: '#504b49', crack: '#3f3c3d', foot: '#33343a', clod: '#d3dadd', tuft: '#8b8468', shadow: 'rgba(40,52,72,0.34)' });
const RELIEF_COLORS = Object.freeze({ light: [232, 222, 184], shade: [22, 24, 18] });
const RELIEF_SNOW_COLORS = Object.freeze({ light: [236, 240, 240], shade: [92, 106, 126] });
const LAYER_GRID = 6; // co ile pikseli liczona jest głębokość, reszta to interpolacja
let floodLevel = 0;
let snowLevel = 0;

/** Poziom podtopień 0–3. Zwraca `true`, gdy trzeba przemalować gotowy teren. */
export function setFloodLevel(level) {
  if (level === floodLevel) return false;
  floodLevel = level;
  return true;
}

export const getActiveFloodLevel = () => floodLevel;

/** Poziom śniegu 0–3. Zwraca `true`, gdy trzeba przemalować gotowy teren. */
export function setSnowLevel(level) {
  if (level === snowLevel) return false;
  snowLevel = level;
  return true;
}

export const getActiveSnowLevel = () => snowLevel;

const WATER_BANK_PALETTE = Object.freeze([
  [60, 62, 44],
  [74, 74, 50],
  [88, 84, 56],
  [64, 72, 46],
]);

export const DEFAULT_WORLD_SEED = 'post-apo-road-trip';

// Aktywna konfiguracja świata. Seed zmienia wyłącznie setActiveWorldSeed() (żywe wiązanie ES6).
export let WORLD_CONFIG = Object.freeze({
  viewW: 960,
  viewH: 540,
  chunkW: 960,
  chunkH: 540,
  seed: DEFAULT_WORLD_SEED,
  cacheLimit: 16,
  // Wyprzedzające przygotowanie terenu: zasięg (px) poza kadrem i budżet czasu na klatkę (ms)
  prefetchMargin: 300,
  prefetchBudgetMs: 4,
  prefetchRows: 6,
});

// Ile chunków szosy (~95 s marszu) od rancza sprawdzamy przy wyborze nowej mapy
const START_SHELTER_CHUNKS = 5;

const ZERO_ROAD_PHASES = Object.freeze({ s1: 0, s2: 0, n1: 0, n2: 0, n3: 0, e1: 0, e2: 0, w1: 0, w2: 0 });
let roadPhases = ZERO_ROAD_PHASES;

// Pamięć świata: „Zły sen” zmienia zawartość miejsc, których rodzina nie znała w chwili odpoczynku.
// Drogi, rzeki i lasy zostają; nowe są domy, wraki i łup. Epoka 0 = świat sprzed pierwszego snu.
let worldEpoch = 0;
let knownChunks = new Map(); // "cx,cy" -> epoka, w której rodzina poznała to miejsce

function getChunkEpoch(cx, cy) {
  return knownChunks.get(`${cx},${cy}`) ?? worldEpoch;
}

/** Zapamiętuje chunki widoczne w kadrze jako znane. */
export function rememberVisibleChunks(camX, camY, { viewW, viewH, chunkW, chunkH } = WORLD_CONFIG) {
  for (let cy = Math.floor(camY / chunkH); cy <= Math.floor((camY + viewH) / chunkH); cy++) {
    for (let cx = Math.floor(camX / chunkW); cx <= Math.floor((camX + viewW) / chunkW); cx++) {
      const key = `${cx},${cy}`;
      if (!knownChunks.has(key)) knownChunks.set(key, worldEpoch);
    }
  }
}

export function getWorldMemory() {
  return { epoch: worldEpoch, known: [...knownChunks] };
}

/** Odtwarza pamięć świata z zapisu; brak danych = nic jeszcze nie poznano. */
export function setWorldMemory(memory) {
  worldEpoch = Number.isInteger(memory?.epoch) && memory.epoch >= 0 ? memory.epoch : 0;
  const valid = ([key, epoch]) => /^-?\d+,-?\d+$/.test(key) && Number.isInteger(epoch);
  knownChunks = new Map((Array.isArray(memory?.known) ? memory.known : []).filter((e) => Array.isArray(e) && valid(e)));
}

/** „Zły sen”: zostaje to, co znano przy odpoczynku (`memory`), a reszta świata dostaje nową zawartość. */
export function dreamWorldAnew(memory, maxAttempts = 24) {
  const dreamt = worldEpoch;
  setWorldMemory(memory);
  worldEpoch = Math.max(dreamt, worldEpoch);
  for (let i = 0; i < maxAttempts; i++) {
    worldEpoch++;
    if (hasRoadShelter(-1) && hasRoadShelter(1)) break;
  }
}

/**
 * Ustawia seed bieżącej rozgrywki. Wywołaj raz, przed zbudowaniem świata.
 * Domyślny seed zachowuje dawny przebieg dróg, dzięki czemu stare zapisy trafiają na tę samą mapę.
 */
export function setActiveWorldSeed(seed) {
  WORLD_CONFIG = Object.freeze({ ...WORLD_CONFIG, seed });
  if (seed === DEFAULT_WORLD_SEED) {
    roadPhases = ZERO_ROAD_PHASES;
    return;
  }
  const phases = {};
  Object.keys(ZERO_ROAD_PHASES).forEach((key, i) => {
    phases[key] = rand2D(seed, i, 0, 0x70ad) * Math.PI * 2;
  });
  roadPhases = Object.freeze(phases);
}

/** Ile świata widać naraz: w poziomie 960×540, w pionie na telefonie wąski i wysoki kadr. */
export function setViewSize(viewW, viewH) {
  WORLD_CONFIG = Object.freeze({ ...WORLD_CONFIG, viewW, viewH });
  return WORLD_CONFIG;
}

// Parametry głównej szosy, drogi gruntowej rancza i infrastruktury
export const ROAD_CONFIG = Object.freeze({
  ranchStartY: 0,
  ranchEndY: 540,
  ranchRoadX0: 340, // getMainRoadX(0) = 160 + 216 - 90 * 0.4 = 340
  ranchSlope: 0.4,  // dx/dy = 144 / 360 = 0.4
  blendLen: 700,
  halfWidth: 20,
  asphaltHalfWidth: 17.5,
  ditchOffset: -28,
  ditchHalfWidth: 3.6,
  poleOffset: 34,
  poleBaseY: 20,
  poleSpacing: 64,
  poleColliderR: 3,
  // Globalna droga gruntowa rancza (ciągła C2 przez x=0 i x=960)
  ranchDirtX0: 376,       // OX + 216 = 160 + 216
  ranchDirtY0: 252,       // OY + 162 = 90 + 162
  ranchDirtSlope: -0.27,  // dy/dx na odcinku rancza
  ranchDirtStartX: 0,
  ranchDirtEndX: 960,
  ranchDirtBlendLen: 640,
  ranchDirtHalfWidth: 9.5,
  sideRoadSpacing: 560,
  sideRoadHalfWidth: 9.5,
});

// Parametry parcelacji pól w układzie lokalnym względem drogi (u, v)
// Oś v pochylona o vSlope = -ranchDirtSlope (+0.27), dzięki czemu miedze i bruzdy
// biegną pod naturalnym skosem zgodnym z drogą gruntową i zabudową rancza (CROSS_ANGLE).
// Tempo marszu względem podwórka (1): drogą idzie się szybciej niż na przełaj, najwolniej przez las
export const TERRAIN_SPEED = Object.freeze({ asphalt: 1.15, dirt: 1.08, field: 0.88, forest: 0.76, slope: 0.8, edge: 4 });

/** Czy punkt leży na szosie albo drodze gruntowej. `sideRoadDist` to odległość od najbliższej drogi bocznej. */
export function isOnRoad(wx, wy, sideRoadDist = Infinity) {
  const { halfWidth, sideRoadHalfWidth, ranchDirtHalfWidth } = ROAD_CONFIG;
  const { edge } = TERRAIN_SPEED;
  return Math.abs(wx - getGlobalMainRoadX(wy)) <= halfWidth + edge ||
    sideRoadDist <= sideRoadHalfWidth + edge ||
    Math.abs(wy - getRanchDirtRoadY(wx)) <= ranchDirtHalfWidth + edge;
}

/** Mnożnik tempa marszu w punkcie świata. */
export function getTerrainSpeed(wx, wy, sideRoadDist = Infinity, seed = WORLD_CONFIG.seed) {
  if (Math.abs(wx - getGlobalMainRoadX(wy)) <= ROAD_CONFIG.halfWidth + TERRAIN_SPEED.edge) return TERRAIN_SPEED.asphalt;
  if (isOnRoad(wx, wy, sideRoadDist)) return TERRAIN_SPEED.dirt;
  if (getOutsideRanchFactor(wx, wy) === 0) return 1;
  const seedU32 = seedToUint32(seed);
  const ground = sampleForestStrength(seedU32, wx, wy) >= GEO_CONFIG.forestEdgeStart ? TERRAIN_SPEED.forest : TERRAIN_SPEED.field;
  return isOnSlope(seedU32, wx, wy) ? ground * TERRAIN_SPEED.slope : ground;
}

export const FIELD_CONFIG = Object.freeze({
  widthU: 320,
  depthV: 220,
  vSlope: -ROAD_CONFIG.ranchDirtSlope, // +0.27 -> linie v = const mają nachylenie dy/dx ≈ -0.27
  vOffset: 73,      // przesunięcie fazy rzędów, by miedza nie pokrywała się z krawędzią y=0
  miedzaHalfW: 3.8, // łączna szerokość miedzy ~7.6 px (organicznie postrzępiona ditheringiem)
  miedzaBushStep: 28,
  roadClearanceWest: 42,
  roadClearanceEast: 46,
});

// Parametry globalnych klastrów leśnych
export const FOREST_CONFIG = Object.freeze({
  treeSpacing: 18,
  treeJitter: 0.52,       // pień stoi losowo w środkowych 52% oczka, więc między pniami zawsze da się przejść
  shadowMargin: 34,
  roadExclusionWest: 44,
  roadExclusionEast: 48,
  sideRoadExclusion: 22,
  loneTreeChance: 0.004,  // samotne drzewa na łąkach i ugorach
});

// Skład lasów (`docs/FORESTS_SPEC.md` §2): szansa na drzewo w oczku siatki, promień korony, udział iglastych i podsuszonych
const FOREST_TYPES = Object.freeze({
  pine: { chance: 0.92, r: [10, 14], conifer: 0.86, dried: 0.04, floor: [56, 54, 38] },
  leaf: { chance: 0.74, r: [12, 17], conifer: 0.03, dried: 0.17, floor: [62, 58, 38] },
  young: { chance: 0.9, r: [7, 10], conifer: 0.24, dried: 0.12, floor: [62, 68, 42] },
  dry: { chance: 0.42, r: [6, 10], conifer: 0.2, dried: 0.72, floor: [88, 80, 60] },
  wet: { chance: 0.76, r: [10, 14], conifer: 0.2, dried: 0.12, floor: [44, 50, 38] }
});
const FOREST_TRAIL_COLOR = Object.freeze([92, 82, 57]);
const GLADE_COLOR = Object.freeze([88, 92, 54]);

export const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

// Palety 4 typów pól (zgaszona, filmowa paleta post-apo zgodna z STYLE_GUIDE.md i ranczem)
const FIELD_PALETTES = Object.freeze({
  plowed: [
    [58, 52, 35],
    [74, 66, 44],
    [92, 82, 54],
    [108, 95, 64],
    [118, 108, 68],
  ],
  stubble: [
    [78, 74, 46],
    [102, 95, 58],
    [124, 114, 70],
    [146, 130, 80],
  ],
  fallow: [
    [56, 60, 36],
    [74, 78, 47],
    [96, 94, 58],
    [118, 110, 66],
  ],
  meadow: [
    [60, 64, 38],
    [84, 86, 52],
    [114, 108, 66],
    [142, 128, 78],
  ],
});

// Zgaszona, ziemisto-oliwkowa paleta miedz (ciepłe, przykurzone tony spójne z STYLE_GUIDE.md)
const MIEDZA_PALETTE = [
  [64, 60, 39],
  [78, 73, 47],
  [93, 86, 55],
  [109, 99, 64],
];

// Palety wydeptanego podłoża POI (klepisko, żwir, spalenizna/gruz)
const POI_GROUND_PALETTES = Object.freeze({
  dirt: [
    [94, 80, 56],
    [112, 97, 70],
    [128, 112, 82],
  ],
  gravel: [
    [86, 82, 72],
    [104, 98, 86],
    [122, 115, 100],
  ],
  ash: [
    [62, 58, 52],
    [78, 73, 64],
    [95, 88, 76],
  ],
});

const STONE_COLORS = ['#6d695e', '#555248', '#837d6f'];

// Parametry generatora przydrożnych POI (domy-schronienia + obiekty do przeszukania i opał)
const POI_CONFIG = Object.freeze({
  houseChance: 0.45,
  houseEdgeMargin: 88,
  houseRoadDistMin: 68,
  houseRoadDistMax: 105,
  propEdgeMargin: 44,
  minPropsPerChunk: 2,
  maxPropsPerChunk: 4,
});

// Wyblakłe palety domów POI zgodne z STYLE_GUIDE.md
const POI_HOUSE_PALETTES = Object.freeze([
  {
    wall: '#8c8778',
    wallShade: '#6e6a5e',
    roofTop: '#5b666e',
    roofBot: '#40494f',
    ridge: '#869199',
  },
  {
    wall: '#7d6e5e',
    wallShade: '#615447',
    roofTop: '#6e4535',
    roofBot: '#503125',
    ridge: '#8f5d49',
  },
  {
    wall: '#858273',
    wallShade: '#666357',
    roofTop: '#5e6357',
    roofBot: '#44483f',
    ridge: '#7f8577',
  },
  {
    wall: '#75685b',
    wallShade: '#594f45',
    roofTop: '#575450',
    roofBot: '#3d3b38',
    ridge: '#78746e',
  },
]);

const POI_WRECK_COLORS = Object.freeze([
  '#6e3d2b',
  '#5a615d',
  '#7a4430',
  '#59544e',
  '#61594d',
  '#4d575c',
]);

const POI_CONTAINER_PALETTES = Object.freeze([
  { top: '#6b4233', wall: '#4d2e23', trim: '#825442' },
  { top: '#4f5d63', wall: '#384347', trim: '#697980' },
  { top: '#595e49', wall: '#3f4233', trim: '#70755d' },
]);

/** Konwertuje seed (string lub liczba) do 32-bitowego uint (FNV-1a). */
export function seedToUint32(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (seed >>> 0) || 0x9e3779b9;
  }
  const str = String(seed ?? WORLD_CONFIG.seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministyczny hash 2D (32-bit uint) na globalnych współrzędnych. */
export function hash2D(seed, x, y, salt = 0) {
  const s = seedToUint32(seed);
  let h = (s ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(salt | 0, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Deterministyczny generator PRNG Mulberry32 zwracający liczby z [0, 1). */
export function mulberry32(seed) {
  let a = seedToUint32(seed);
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministyczna liczba z [0, 1) dla globalnego klucza (x, y, salt). */
export function rand2D(seed, x, y, salt = 0) {
  let t = (hash2D(seed, x, y, salt) + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Zachowane dla kompatybilności wstecznej — PRNG dla pary współrzędnych chunka. */
export function hashCoords(seed, cx, cy) {
  return mulberry32(hash2D(seed, cx, cy, 0x51f15e));
}

function smoothstep01(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function smoothstep01Deriv(t) {
  if (t <= 0 || t >= 1) return 0;
  return 6 * t * (1 - t);
}

function posMod(n, m) {
  return ((n % m) + m) % m;
}

/** Szybki deterministyczny hash 2D -> [0, 1) dla siatki value noise. */
function gridHash01(seedU32, ix, iy, salt) {
  let h = (seedU32 ^ Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ salt) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) * 2.3283064365386963e-10;
}

/** Ciągły 2D value noise na dowolnych globalnych współrzędnych (również ujemnych). */
function valueNoise2D(seedU32, x, y, salt) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const y0h = Math.imul(iy, 668265263) ^ salt ^ seedU32;
  const y1h = Math.imul(iy + 1, 668265263) ^ salt ^ seedU32;
  const x0h = Math.imul(ix, 374761393);
  const x1h = Math.imul(ix + 1, 374761393);

  let h00 = (y0h ^ x0h) >>> 0;
  h00 = Math.imul(h00 ^ (h00 >>> 13), 1274126177) >>> 0;
  const v00 = ((h00 ^ (h00 >>> 16)) >>> 0) * 2.3283064365386963e-10;

  let h10 = (y0h ^ x1h) >>> 0;
  h10 = Math.imul(h10 ^ (h10 >>> 13), 1274126177) >>> 0;
  const v10 = ((h10 ^ (h10 >>> 16)) >>> 0) * 2.3283064365386963e-10;

  let h01 = (y1h ^ x0h) >>> 0;
  h01 = Math.imul(h01 ^ (h01 >>> 13), 1274126177) >>> 0;
  const v01 = ((h01 ^ (h01 >>> 16)) >>> 0) * 2.3283064365386963e-10;

  let h11 = (y1h ^ x1h) >>> 0;
  h11 = Math.imul(h11 ^ (h11 >>> 13), 1274126177) >>> 0;
  const v11 = ((h11 ^ (h11 >>> 16)) >>> 0) * 2.3283064365386963e-10;

  const a = v00 + (v10 - v00) * ux;
  const b = v01 + (v11 - v01) * ux;
  return a + (b - a) * uy;
}

/** Wielowarstwowy 3-oktawowy fBm dla naturalnej, chropowatej faktury terenu. */
export function fbmTerrain(seedU32, wx, wy) {
  const n1 = valueNoise2D(seedU32, wx * 0.015625, wy * 0.015625, 0x11a3); // ~64 px
  const n2 = valueNoise2D(seedU32, wx * 0.041667, wy * 0.041667, 0x22b5); // ~24 px
  const n3 = valueNoise2D(seedU32, wx * 0.111111, wy * 0.111111, 0x33c7); // ~9 px
  return n1 * 0.52 + n2 * 0.31 + n3 * 0.17;
}

/** Globalne, ciągłe zaburzenie granic pól (organiczne, nie-liniowe miedze). */
function fieldWarp(seedU32, wx, wy, salt, midNoise) {
  const w1 = valueNoise2D(seedU32, wx * 0.014, wy * 0.014, salt);
  const w2 = midNoise !== undefined ? midNoise : valueNoise2D(seedU32, wx * 0.041667, wy * 0.041667, 0x22b5);
  return (w1 * 0.72 + w2 * 0.28 - 0.5) * 20; // [-10, +10] px
}

/**
 * Globalna, ciągła (klasy C2) funkcja osi głównej szosy asfaltowej.
 * Dla 0 <= worldY <= 540 zwraca dokładnie 340 + 0.4 * worldY (idealne spasowanie z ranczem).
 * Poza [0, 540] płynnie (ciągła pozycja i pochodna dx/dy = 0.4) przechodzi w łagodny meander.
 */
export function getGlobalMainRoadX(worldY) {
  const { ranchStartY, ranchEndY, ranchRoadX0, ranchSlope, blendLen } = ROAD_CONFIG;
  if (worldY >= ranchStartY && worldY <= ranchEndY) {
    return ranchRoadX0 + ranchSlope * worldY;
  }

  if (worldY > ranchEndY) {
    const s = worldY - ranchEndY;
    const base = ranchRoadX0 + ranchSlope * ranchEndY + ranchSlope * s;
    const w = smoothstep01(s / blendLen);
    const meander = 88 * Math.sin(s / 960 + roadPhases.s1) + 34 * Math.sin(s / 380 + roadPhases.s2);
    return base + w * meander;
  }

  // worldY < ranchStartY (północ — lekko inne częstotliwości, brak lustrzanego odbicia)
  const s = ranchStartY - worldY;
  const base = ranchRoadX0 - ranchSlope * s;
  const w = smoothstep01(s / blendLen);
  const meander = -84 * Math.sin(s / 910 + roadPhases.n1) - 32 * Math.sin(s / 365 + roadPhases.n2) + 22 * Math.sin(s / 620 + roadPhases.n3);
  return base + w * meander;
}

setForestRoadAxis(getGlobalMainRoadX);

/** Analityczna pochodna dx/dy głównej szosy w punkcie worldY (ciągła wszędzie, w [0, 540] równa 0.4). */
export function getGlobalMainRoadSlope(worldY) {
  const { ranchStartY, ranchEndY, ranchSlope, blendLen } = ROAD_CONFIG;
  if (worldY >= ranchStartY && worldY <= ranchEndY) {
    return ranchSlope;
  }

  if (worldY > ranchEndY) {
    const s = worldY - ranchEndY;
    const t = s / blendLen;
    const w = smoothstep01(t);
    const dw = smoothstep01Deriv(t) / blendLen;
    const m = 88 * Math.sin(s / 960 + roadPhases.s1) + 34 * Math.sin(s / 380 + roadPhases.s2);
    const dm = (88 / 960) * Math.cos(s / 960 + roadPhases.s1) + (34 / 380) * Math.cos(s / 380 + roadPhases.s2);
    return ranchSlope + dw * m + w * dm;
  }

  const s = ranchStartY - worldY;
  const t = s / blendLen;
  const w = smoothstep01(t);
  const dw = smoothstep01Deriv(t) / blendLen;
  const m = -84 * Math.sin(s / 910 + roadPhases.n1) - 32 * Math.sin(s / 365 + roadPhases.n2) + 22 * Math.sin(s / 620 + roadPhases.n3);
  const dm = (-84 / 910) * Math.cos(s / 910 + roadPhases.n1) - (32 / 365) * Math.cos(s / 365 + roadPhases.n2) + (22 / 620) * Math.cos(s / 620 + roadPhases.n3);
  return ranchSlope - (dw * m + w * dm);
}

/**
 * Globalna, ciągła (klasy C2) funkcja osi drogi gruntowej przechodzącej przez ranczo.
 * Dla 0 <= worldX <= 960 zwraca dokładnie 252 - (worldX - 376) * 0.27 (zgodne z bramami rancza).
 * Poza [0, 960] płynnie ciągnie się dalej na zachód i wschód z łagodnym meandrem (zero urwań!).
 */
export function getRanchDirtRoadY(worldX) {
  const {
    ranchDirtX0,
    ranchDirtY0,
    ranchDirtSlope,
    ranchDirtStartX,
    ranchDirtEndX,
    ranchDirtBlendLen,
  } = ROAD_CONFIG;

  if (worldX >= ranchDirtStartX && worldX <= ranchDirtEndX) {
    return ranchDirtY0 + (worldX - ranchDirtX0) * ranchDirtSlope;
  }

  if (worldX > ranchDirtEndX) {
    const s = worldX - ranchDirtEndX;
    const base = ranchDirtY0 + (ranchDirtEndX - ranchDirtX0) * ranchDirtSlope + s * ranchDirtSlope;
    const w = smoothstep01(s / ranchDirtBlendLen);
    const meander = 58 * Math.sin(s / 780 + roadPhases.e1) + 22 * Math.sin(s / 310 + roadPhases.e2);
    return base + w * meander;
  }

  const s = ranchDirtStartX - worldX;
  const base = ranchDirtY0 + (ranchDirtStartX - ranchDirtX0) * ranchDirtSlope - s * ranchDirtSlope;
  const w = smoothstep01(s / ranchDirtBlendLen);
  const meander = -54 * Math.sin(s / 740 + roadPhases.w1) + 24 * Math.sin(s / 330 + roadPhases.w2);
  return base + w * meander;
}

/** Analityczna pochodna dy/dx drogi gruntowej rancza (ciągła wszędzie, w [0, 960] równa -0.27). */
export function getRanchDirtRoadSlope(worldX) {
  const { ranchDirtSlope, ranchDirtStartX, ranchDirtEndX, ranchDirtBlendLen } = ROAD_CONFIG;
  if (worldX >= ranchDirtStartX && worldX <= ranchDirtEndX) {
    return ranchDirtSlope;
  }

  if (worldX > ranchDirtEndX) {
    const s = worldX - ranchDirtEndX;
    const t = s / ranchDirtBlendLen;
    const w = smoothstep01(t);
    const dw = smoothstep01Deriv(t) / ranchDirtBlendLen;
    const m = 58 * Math.sin(s / 780 + roadPhases.e1) + 22 * Math.sin(s / 310 + roadPhases.e2);
    const dm = (58 / 780) * Math.cos(s / 780 + roadPhases.e1) + (22 / 310) * Math.cos(s / 310 + roadPhases.e2);
    return ranchDirtSlope + dw * m + w * dm;
  }

  const s = ranchDirtStartX - worldX;
  const t = s / ranchDirtBlendLen;
  const w = smoothstep01(t);
  const dw = smoothstep01Deriv(t) / ranchDirtBlendLen;
  const m = -54 * Math.sin(s / 740 + roadPhases.w1) + 24 * Math.sin(s / 330 + roadPhases.w2);
  const dm = (-54 / 740) * Math.cos(s / 740 + roadPhases.w1) + (24 / 330) * Math.cos(s / 330 + roadPhases.w2);
  return ranchDirtSlope - (dw * m + w * dm);
}

/** Zwraca listę deterministycznych dróg bocznych (gruntowych + odnóg leśnych) przecinających dany zakres świata. */
export function getSideRoadsInBounds(seed, x0, y0, x1, y1, margin = 32) {
  const { sideRoadSpacing, sideRoadHalfWidth } = ROAD_CONFIG;
  const padY = 1100;
  const firstK = Math.floor((y0 - padY) / sideRoadSpacing) - 1;
  const lastK = Math.ceil((y1 + padY) / sideRoadSpacing) + 1;
  const out = [];
  const pad = sideRoadHalfWidth + margin;

  function pushCurveRoad(id, anchorX, anchorY, dir, length, halfWidth, points) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
    if (maxX + pad < x0 || minX - pad > x1 || maxY + pad < y0 || minY - pad > y1) {
      return;
    }
    const segments = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      segments.push({
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        dx,
        dy,
        lenSq: dx * dx + dy * dy,
        minX: Math.min(a.x, b.x) - pad,
        minY: Math.min(a.y, b.y) - pad,
        maxX: Math.max(a.x, b.x) + pad,
        maxY: Math.max(a.y, b.y) + pad,
      });
    }
    out.push({
      id,
      anchorX,
      anchorY,
      dir,
      length,
      halfWidth,
      minX: minX - pad,
      minY: minY - pad,
      maxX: maxX + pad,
      maxY: maxY + pad,
      segments,
    });
  }

  for (let k = firstK; k <= lastK; k++) {
    // Pomijamy k === 0, aby drogi boczne nie nakładały się na drogę gruntową rancza
    if (k === 0) continue;

    const anchorY = k * sideRoadSpacing + 110 + rand2D(seed, k, 11, 71) * 340;
    if (anchorY > -150 && anchorY < 690) continue;

    const anchorX = getGlobalMainRoadX(anchorY);
    const slope = getGlobalMainRoadSlope(anchorY);
    const invLen = 1 / Math.hypot(slope, 1);
    const tx = slope * invLen;
    const ty = invLen;

    const dir = (k & 1) === 0 ? -1 : 1;
    const nx = dir * ty;
    const ny = -dir * tx;

    const length = 560 + rand2D(seed, k, 12, 73) * 520;
    const curveAmp = (rand2D(seed, k, 13, 79) - 0.5) * 120;
    const segCount = 12;
    const points = [];

    for (let i = 0; i <= segCount; i++) {
      const t = i / segCount;
      const along = t * length;
      const bend = Math.sin(t * Math.PI) * curveAmp;
      points.push({
        x: anchorX + nx * along + tx * bend,
        y: anchorY + ny * along + ty * bend,
      });
    }

    pushCurveRoad(`side:${k}`, anchorX, anchorY, dir, length, sideRoadHalfWidth, points);

    // Ok. 55% dróg bocznych rozwidla się w drugorzędny dukt polny/leśny
    if (rand2D(seed, k, 14, 83) < 0.55) {
      const branchIdx = 5 + Math.floor(rand2D(seed, k, 15, 89) * 4);
      const startPt = points[branchIdx];
      const bSign = rand2D(seed, k, 16, 97) < 0.5 ? -1 : 1;
      const bnx = tx * bSign * 0.92 + nx * 0.39;
      const bny = ty * bSign * 0.92 + ny * 0.39;
      const bLen = 280 + rand2D(seed, k, 17, 101) * 260;
      const bCurve = (rand2D(seed, k, 18, 103) - 0.5) * 70;
      const bPts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const along = t * bLen;
        const bend = Math.sin(t * Math.PI) * bCurve;
        bPts.push({
          x: startPt.x + bnx * along - bny * bend,
          y: startPt.y + bny * along + bnx * bend,
        });
      }
      pushCurveRoad(`side:${k}:branch`, startPt.x, startPt.y, bSign, bLen, sideRoadHalfWidth * 0.85, bPts);
    }
  }

  return out;
}

/** Najkrótsza odległość punktu (wx, wy) do listy dróg bocznych. */
export function distToSideRoads(wx, wy, sideRoads) {
  let bestSq = Infinity;
  for (let i = 0; i < sideRoads.length; i++) {
    const sr = sideRoads[i];
    if (wx < sr.minX || wx > sr.maxX || wy < sr.minY || wy > sr.maxY) continue;
    const segs = sr.segments;
    for (let j = 0; j < segs.length; j++) {
      const s = segs[j];
      if (wx < s.minX || wx > s.maxX || wy < s.minY || wy > s.maxY) continue;
      let t = ((wx - s.x1) * s.dx + (wy - s.y1) * s.dy) / (s.lenSq || 1);
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const px = s.x1 + s.dx * t;
      const py = s.y1 + s.dy * t;
      const dSq = (wx - px) * (wx - px) + (wy - py) * (wy - py);
      if (dSq < bestSq) bestSq = dSq;
    }
  }
  return bestSq === Infinity ? Infinity : Math.sqrt(bestSq);
}

/** Określa deterministyczny typ działki (0: plowed, 1: stubble, 2: fallow, 3: meadow) dla (col, row). */
function getFieldTypeIndex(seedU32, col, row, rowUShift) {
  const { widthU } = FIELD_CONFIG;
  const colCenterU = (col + 0.5) * widthU - rowUShift;
  const nearRoad = Math.abs(colCenterU) < 480;
  const roll = rand2D(seedU32, col, row, 223);
  if (nearRoad) {
    if (roll < 0.32) return 0; // plowed
    if (roll < 0.58) return 1; // stubble
    if (roll < 0.80) return 2; // fallow
    return 3;                  // meadow
  }
  if (roll < 0.22) return 0;
  if (roll < 0.44) return 1;
  if (roll < 0.72) return 2;
  return 3;
}

const FIELD_TYPE_NAMES = ['plowed', 'stubble', 'fallow', 'meadow'];

/** Zwraca deterministyczne metadane działki dla współrzędnych lokalnych względem drogi (u, v) z organicznym zaburzeniem. */
export function getFieldInfo(seed, u, v, wx = null, wy = null) {
  const seedU32 = seedToUint32(seed);
  const { widthU, depthV, vOffset, miedzaHalfW } = FIELD_CONFIG;
  const sampleX = wx === null ? u : wx;
  const sampleY = wy === null ? v : wy;
  const wu = u + fieldWarp(seedU32, sampleX, sampleY, 0x41d1);
  const wv = v + vOffset + fieldWarp(seedU32, sampleX + 173, sampleY - 97, 0x62e3);

  const row = Math.floor(wv / depthV);
  const uShift = (rand2D(seedU32, row, 1, 211) - 0.5) * 140;
  const shiftedU = wu + uShift;
  const col = Math.floor(shiftedU / widthU);

  const localU = shiftedU - col * widthU;
  const localV = wv - row * depthV;
  const isMiedza =
    localU < miedzaHalfW ||
    localU > widthU - miedzaHalfW ||
    localV < miedzaHalfW ||
    localV > depthV - miedzaHalfW;

  const typeIdx = getFieldTypeIndex(seedU32, col, row, uShift);
  const type = FIELD_TYPE_NAMES[typeIdx];
  const furrowAxis = rand2D(seedU32, col, row, 229) < 0.6 ? 0 : 1;
  const furrowPeriod = 6 + Math.floor(rand2D(seedU32, col, row, 233) * 3);

  return { row, col, localU, localV, isMiedza, type, furrowAxis, furrowPeriod };
}

/** Zwraca słupy energetyczne na odcinku [y0 - margin, y1 + margin]. */
function getPowerPolesInRange(y0, y1, margin = 80) {
  const { poleBaseY, poleSpacing, poleOffset } = ROAD_CONFIG;
  const firstK = Math.floor((y0 - margin - poleBaseY) / poleSpacing);
  const lastK = Math.ceil((y1 + margin - poleBaseY) / poleSpacing);
  const poles = [];
  for (let k = firstK; k <= lastK; k++) {
    const py = poleBaseY + k * poleSpacing;
    const px = getGlobalMainRoadX(py) + poleOffset;
    poles.push({ k, x: px, y: py });
  }
  return poles;
}

/**
 * Strefa podwórza i zabudowań rancza (w środku chunku (0,0), z dużym zapasem od wszystkich 4 krawędzi).
 * Wyklucza jedynie globalne drzewa leśne i krzaki na miedzach z terenu podwórza oraz punktu startu rodziny,
 * zachowując 100% bezszwową ciągłość na wszystkich granicach chunku (0,0).
 */
function isInsideRanchYard(wx, wy) {
  if (wx > 410 && wx < 685 && wy > 100 && wy < 340) return true;
  // Strefa spawnu rodziny (OX + 312 = 472, OY + 298 = 388)
  const dx = wx - 472;
  const dy = wy - 388;
  return dx * dx + dy * dy < 36 * 36;
}

/** Normalizuje kąt orientacji budynku/propa do zakresu [-0.42, 0.42] rad (spójny rzut ~80°). */
function normalizePoiAngle(angle) {
  let a = angle;
  while (a > Math.PI * 0.5) a -= Math.PI;
  while (a < -Math.PI * 0.5) a += Math.PI;
  return Math.max(-0.42, Math.min(0.42, a));
}

/** Sprawdza, czy punkt (wx, wy) leży wewnątrz którejś strefy elipsy POI (np. podwórza domu). */
function isInsidePoiZones(wx, wy, poiZones) {
  if (!poiZones || poiZones.length === 0) return false;
  for (let i = 0; i < poiZones.length; i++) {
    const z = poiZones[i];
    const dx = wx - z.cx;
    const dy = wy - z.cy;
    const ca = Math.cos(-z.angle);
    const sa = Math.sin(-z.angle);
    const lx = (dx * ca - dy * sa) / z.rx;
    const ly = (dx * sa + dy * ca) / z.ry;
    if (lx * lx + ly * ly < 1) return true;
  }
  return false;
}

/** Sprawdza, czy punkt (wx, wy) znajduje się w promieniu `radius` od któregokolwiek propa POI. */
function isNearPoiProps(wx, wy, props, radius) {
  if (!props || props.length === 0) return false;
  const rSq = radius * radius;
  for (let i = 0; i < props.length; i++) {
    const dx = wx - props[i].x;
    const dy = wy - props[i].y;
    if (dx * dx + dy * dy < rSq) return true;
  }
  return false;
}

/** Sprawdza, czy punkt (wx, wy) koliduje z bryłą lub strefą wejścia któregoś budynku POI. */
function isBlockedByPoiBuildings(wx, wy, buildings) {
  if (!buildings || buildings.length === 0) return false;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const dx = wx - b.x;
    const dy = wy - b.y;
    const ca = Math.cos(b.angle);
    const sa = Math.sin(b.angle);
    const lx = dx * ca + dy * sa;
    const ly = -dx * sa + dy * ca;
    const hw = b.w * 0.5 + 18;
    const hdTop = b.d * 0.5 + 16;
    const hdBot = b.d * 0.5 + 24;
    if (lx >= -hw && lx <= hw && ly >= -hdTop && ly <= hdBot) return true;
  }
  return false;
}

/** Tworzy prop POI: wrak auta (pixel art 1:1 + cień + OBB). */
function createPoiWreckProp(id, x, y, angle, color) {
  return {
    id,
    kind: 'wreck',
    searchKind: 'wreck',
    label: 'Wrak auta',
    cueKind: 'glint',
    cueLabel: 'błysk',
    x,
    y,
    angle,
    sortY: y + 4,
    collider: makeObb(x, y, angle, -9, -5, 9, 5),
    drawShadow(c, color = 'rgba(0,0,0,0.48)') {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = color;
      c.fillRect(-9, -3, 19, 10);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = '#29201b';
      c.fillRect(-9, -5, 18, 9);
      c.fillStyle = color;
      c.fillRect(-8, -4, 16, 7);
      // Łata rdzy na masce / dachu
      c.fillStyle = '#754632';
      c.fillRect(-7, -3, 3, 3);
      c.fillRect(5, 0, 2, 2);
      // Szyby + subtelny błysk
      c.fillStyle = '#1f2529';
      c.fillRect(-3, -3, 4, 5);
      c.fillRect(3, -3, 2, 5);
      c.fillStyle = '#4d585c';
      c.fillRect(-2, -2, 1, 2);
      c.restore();
    },
  };
}

/** Tworzy prop POI: kontener blaszany 26×11 px (pixel art 1:1 + cień + OBB). */
function createPoiContainerProp(id, x, y, angle, pal) {
  return {
    id,
    kind: 'container',
    searchKind: 'shed',
    label: 'Kontener',
    cueKind: 'sound',
    cueLabel: 'blacha',
    x,
    y,
    angle,
    sortY: y + 4,
    collider: makeObb(x, y, angle, -13, -6, 13, 6),
    drawShadow(c, color = 'rgba(0,0,0,0.44)') {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = color;
      c.fillRect(-14, -4, 28, 12);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      // Ciemny obrys kontenera 26×11 px
      c.fillStyle = '#26211d';
      c.fillRect(-13, -6, 26, 11);
      // Górna płaszczyzna (dach) + wąska ścianka południowa
      c.fillStyle = pal.top;
      c.fillRect(-12, -5, 24, 7);
      c.fillStyle = pal.wall;
      c.fillRect(-12, 2, 24, 2);
      // Górna krawędź i żebrowanie blachy
      c.fillStyle = pal.trim;
      c.fillRect(-12, -5, 24, 1);
      c.fillStyle = 'rgba(0,0,0,0.22)';
      for (let rx = -10; rx <= 8; rx += 3) {
        c.fillRect(rx, -4, 1, 8);
      }
      // Łata rdzy
      c.fillStyle = '#754632';
      c.fillRect(-6, -3, 5, 3);
      c.fillRect(2, 0, 4, 2);
      // Drzwi kontenera na prawym końcu
      c.fillStyle = '#2b2622';
      c.fillRect(10, -5, 2, 9);
      c.fillStyle = '#5c554c';
      c.fillRect(11, -4, 1, 3);
      c.fillRect(11, 0, 1, 3);
      c.restore();
    },
  };
}

/** Tworzy prop POI: sterta skrzyń / śmieci (3–4 niepoukładane skrzynie i beczka, pixel art 1:1 + cień + OBB). */
function createPoiJunkProp(id, x, y, angle, variant) {
  return {
    id,
    kind: 'junk',
    searchKind: 'shed',
    label: 'Sterta skrzyń',
    cueKind: 'sound',
    cueLabel: 'szelest',
    x,
    y,
    angle,
    sortY: y + 4,
    collider: makeObb(x, y, angle, -8, -5, 8, 6),
    drawShadow(c, color = 'rgba(0,0,0,0.42)') {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = color;
      c.fillRect(-9, -3, 18, 10);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      // Skrzynia 1 (większa, lewa)
      c.fillStyle = '#33271e';
      c.fillRect(-8, -4, 8, 7);
      c.fillStyle = '#5c4632';
      c.fillRect(-7, -3, 6, 5);
      c.fillStyle = 'rgba(255,240,200,0.16)';
      c.fillRect(-7, -3, 6, 1);
      // Skrzynia 2 (mniejsza, prawa góra)
      c.fillStyle = '#30251d';
      c.fillRect(1, -5, 7, 5);
      c.fillStyle = '#75593f';
      c.fillRect(2, -4, 5, 3);
      c.fillStyle = 'rgba(255,240,200,0.16)';
      c.fillRect(2, -4, 5, 1);
      // Skrzynia 3 (dolny środek)
      c.fillStyle = '#2e241c';
      c.fillRect(-3, 0, 7, 5);
      c.fillStyle = '#4f4032';
      c.fillRect(-2, 1, 5, 3);
      c.fillStyle = 'rgba(255,240,200,0.14)';
      c.fillRect(-2, 1, 5, 1);
      // Beczka / rdzawy pojemnik (wariantowo przesunięty)
      const bx = variant === 0 ? 4 : -6;
      const by = variant === 0 ? 1 : -5;
      c.fillStyle = '#2b2019';
      c.fillRect(bx, by, 4, 4);
      c.fillStyle = '#703f2c';
      c.fillRect(bx + 1, by + 1, 2, 2);
      c.restore();
    },
  };
}

/** Tworzy prop POI: sterta drewna opałowego (pixel art 1:1 + cień + OBB). */
function createPoiWoodpileProp(id, x, y, angle) {
  return {
    id,
    kind: 'woodpile',
    searchableWood: true,
    label: 'Sterta drewna',
    cueKind: 'sound',
    cueLabel: 'trzask',
    x,
    y,
    angle,
    sortY: y + 4,
    collider: makeObb(x, y, angle, -7, -4, 7, 4),
    drawShadow(c, color = 'rgba(0,0,0,0.42)') {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = color;
      c.fillRect(-8, -2, 16, 7);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = '#33261b';
      c.fillRect(-7, -4, 14, 7);
      c.fillStyle = '#4d3927';
      c.fillRect(-6, -3, 12, 2);
      c.fillRect(-6, 0, 12, 2);
      c.fillStyle = '#664c35';
      c.fillRect(-5, -3, 10, 1);
      c.fillRect(-6, -1, 12, 2);
      c.fillStyle = '#7a5d42';
      c.fillRect(-4, -2, 8, 1);
      c.fillRect(-3, 0, 7, 1);
      // Ścięte czoła kłód
      c.fillStyle = '#b09164';
      c.fillRect(-7, -3, 1, 2);
      c.fillRect(-7, 0, 1, 2);
      c.fillRect(6, -3, 1, 2);
      c.fillRect(6, 0, 1, 2);
      c.fillStyle = '#8c7049';
      c.fillRect(-7, -1, 1, 1);
      c.fillRect(6, -1, 1, 1);
      // Paliki oporowe
      c.fillStyle = '#3d2e20';
      c.fillRect(-7, -4, 1, 1);
      c.fillRect(6, -4, 1, 1);
      c.fillRect(-7, 2, 1, 1);
      c.fillRect(6, 2, 1, 1);
      c.restore();
    },
  };
}

/**
 * Generuje deterministyczny przydrożny dom-schronienie (klasa A) dla chunku poza (0,0).
 * Zwraca `{ building, pad, zone }` lub `null`, jeśli chunk nie losuje domu albo nie ma bezpiecznego miejsca.
 */
function generateChunkPoiHouse(cx, cy, x0, y0, x1, y1, sideRoads, seed) {
  if (rand2D(seed, cx, cy, 801) >= POI_CONFIG.houseChance) return null;

  const margin = POI_CONFIG.houseEdgeMargin;
  const minX = x0 + margin;
  const maxX = x1 - margin;
  const minY = y0 + margin;
  const maxY = y1 - margin;
  if (minX > maxX || minY > maxY) return null;

  let chosen = null;

  // 1. Preferencja: przy głównej szosie asfaltowej (68..105 px od osi)
  for (let attempt = 0; attempt < 6 && !chosen; attempt++) {
    const hy = Math.round(minY + rand2D(seed, cx, cy, 802 + attempt * 7) * (maxY - minY));
    const roadX = getGlobalMainRoadX(hy);
    const prefSide = rand2D(seed, cx, cy, 803 + attempt * 7) < 0.5 ? 1 : -1;
    const dist =
      POI_CONFIG.houseRoadDistMin +
      rand2D(seed, cx, cy, 804 + attempt * 7) * (POI_CONFIG.houseRoadDistMax - POI_CONFIG.houseRoadDistMin);

    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? prefSide : -prefSide;
      const hx = Math.round(roadX + side * dist);
      if (hx < minX || hx > maxX) continue;
      if (Math.abs(hy - getRanchDirtRoadY(hx)) < 48) continue;
      if (sideRoads.length > 0 && distToSideRoads(hx, hy, sideRoads) < 48) continue;
      const slope = getGlobalMainRoadSlope(hy);
      const angle = normalizePoiAngle(Math.atan2(-slope * 0.68, 1));
      chosen = { hx, hy, angle };
      break;
    }
  }

  // 2. Fallback: przy ciągłej drodze gruntowej rancza (np. chunki na zachód/wschód od (0,0))
  for (let attempt = 0; attempt < 5 && !chosen; attempt++) {
    const hx = Math.round(minX + rand2D(seed, cx, cy, 851 + attempt * 7) * (maxX - minX));
    const dirtY = getRanchDirtRoadY(hx);
    if (dirtY < y0 - 80 || dirtY > y1 + 80) continue;
    const prefSide = rand2D(seed, cx, cy, 852 + attempt * 7) < 0.5 ? -1 : 1;
    const dist = 56 + rand2D(seed, cx, cy, 853 + attempt * 7) * 24;

    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? prefSide : -prefSide;
      const hy = Math.round(dirtY + side * dist);
      if (hy < minY || hy > maxY) continue;
      if (Math.abs(hx - getGlobalMainRoadX(hy)) < 68) continue;
      if (sideRoads.length > 0 && distToSideRoads(hx, hy, sideRoads) < 48) continue;
      const slope = getRanchDirtRoadSlope(hx);
      const angle = normalizePoiAngle(Math.atan2(slope, 1));
      chosen = { hx, hy, angle };
      break;
    }
  }

  // 3. Fallback: przy drodze bocznej przecinającej chunk
  if (!chosen && sideRoads.length > 0) {
    for (let rIdx = 0; rIdx < sideRoads.length && !chosen; rIdx++) {
      const sr = sideRoads[rIdx];
      const segs = sr.segments;
      for (let i = 1; i < segs.length - 1 && !chosen; i++) {
        const seg = segs[i];
        const mx = (seg.x1 + seg.x2) * 0.5;
        const my = (seg.y1 + seg.y2) * 0.5;
        if (mx < x0 || mx > x1 || my < y0 || my > y1) continue;
        const len = Math.sqrt(seg.lenSq) || 1;
        const nx = -seg.dy / len;
        const ny = seg.dx / len;
        const prefSide = rand2D(seed, cx, cy, 881 + i) < 0.5 ? 1 : -1;
        const dist = 58 + rand2D(seed, cx, cy, 882 + i) * 22;

        for (let s = 0; s < 2; s++) {
          const side = s === 0 ? prefSide : -prefSide;
          const hx = Math.round(mx + nx * side * dist);
          const hy = Math.round(my + ny * side * dist);
          if (hx < minX || hx > maxX || hy < minY || hy > maxY) continue;
          if (Math.abs(hx - getGlobalMainRoadX(hy)) < 68) continue;
          if (Math.abs(hy - getRanchDirtRoadY(hx)) < 48) continue;
          if (distToSideRoads(hx, hy, sideRoads) < 44) continue;
          const angle = normalizePoiAngle(Math.atan2(seg.dy, seg.dx));
          chosen = { hx, hy, angle };
          break;
        }
      }
    }
  }

  if (!chosen) return null;

  const { hx, hy, angle } = chosen;
  const palIdx = Math.floor(rand2D(seed, cx, cy, 811) * POI_HOUSE_PALETTES.length);
  const pal = POI_HOUSE_PALETTES[palIdx];
  const w = 54 + Math.floor(rand2D(seed, cx, cy, 812) * 3) * 2; // 54, 56 lub 58
  const d = rand2D(seed, cx, cy, 813) < 0.5 ? 26 : 28;
  const holeX = 10 + Math.floor(rand2D(seed, cx, cy, 814) * (w - 26));
  const holeY = 5 + Math.floor(rand2D(seed, cx, cy, 815) * (d - 14));

  const building = {
    id: `poi_house_${cx}_${cy}`,
    kind: 'rect',
    name: 'Opuszczony dom',
    x: hx,
    y: hy,
    w,
    d,
    angle,
    wallH: WALL_H_TOP_DOWN,
    wall: pal.wall,
    wallShade: pal.wallShade,
    roofTop: pal.roofTop,
    roofBot: pal.roofBot,
    ridge: pal.ridge,
    roofStyle: 'gable',
    overhang: 2,
    hasChimney: true,
    porch: { w: 30, d: 6, offsetX: 0 },
    door: { offsetX: 0, w: 6, h: 4, style: 'house' },
    entryZone: { offsetX: 0, w: 14, d: 8, label: '[E] Wejdź do domu' },
    windows: [
      { offsetX: -16, yOff: 1, w: 6, h: 3 },
      { offsetX: 16, yOff: 1, w: 6, h: 3 },
    ],
    holes: [[holeX, holeY, 6, 4]],
  };

  const pad = {
    cx: hx,
    cy: hy + 4,
    rx: 56,
    ry: 42,
    angle,
    style: rand2D(seed, cx, cy, 816) < 0.65 ? 'dirt' : 'gravel',
    feather: 0.45,
    respectRoads: true,
  };

  const zone = {
    cx: hx,
    cy: hy + 4,
    rx: 60,
    ry: 46,
    angle,
  };

  return { building, pad, zone };
}

/** Sprawdza, czy pozycja (px, py) nadaje się na prop POI (z dala od krawędzi, dróg, budynków i innych propsów). */
function isValidPoiPropPosition(px, py, x0, y0, x1, y1, sideRoads, buildings, props) {
  const m = POI_CONFIG.propEdgeMargin;
  if (px < x0 + m || px > x1 - m || py < y0 + m || py > y1 - m) return false;

  const u = px - getGlobalMainRoadX(py);
  if (Math.abs(u) < 34) return false;
  if (Math.abs(u - ROAD_CONFIG.ditchOffset) < 10) return false;
  if (Math.abs(u - ROAD_CONFIG.poleOffset) < 10) return false;

  if (Math.abs(py - getRanchDirtRoadY(px)) < 20) return false;
  if (sideRoads.length > 0 && distToSideRoads(px, py, sideRoads) < 20) return false;
  if (isBlockedByPoiBuildings(px, py, buildings)) return false;
  if (isNearPoiProps(px, py, props, 38)) return false;

  return true;
}

/**
 * Generuje deterministyczne obiekty do przeszukania i opał (klasa B: 2–4 na chunk poza (0,0)).
 * Rozmieszcza wraki aut, kontenery blaszane, sterty skrzyń i sterty drewna wzdłuż dróg, podwórzy i miedz.
 */
function generateChunkPoiProps(cx, cy, x0, y0, x1, y1, sideRoads, buildings, seed) {
  const targetCount =
    POI_CONFIG.minPropsPerChunk +
    Math.floor(rand2D(seed, cx, cy, 901) * (POI_CONFIG.maxPropsPerChunk - POI_CONFIG.minPropsPerChunk + 1));

  const props = [];
  const pads = [];
  const m = POI_CONFIG.propEdgeMargin;
  const minX = x0 + m;
  const maxX = x1 - m;
  const minY = y0 + m;
  const maxY = y1 - m;
  const kindOrder = ['wreck', 'container', 'junk', 'woodpile'];

  for (let idx = 0; idx < targetCount; idx++) {
    const baseSalt = 910 + idx * 37;
    // Zróżnicowany, deterministyczny wybór typu propa
    const startKind = Math.floor(rand2D(seed, cx, cy, baseSalt) * kindOrder.length);
    let kind = kindOrder[(startKind + idx) % kindOrder.length];

    let placed = null;

    // 1. Jeśli chunk ma dom POI i to pierwszy prop, spróbuj postawić opał lub skrzynie na skraju podwórza
    if (idx === 0 && buildings.length > 0) {
      const b = buildings[0];
      kind = rand2D(seed, cx, cy, baseSalt + 1) < 0.55 ? 'woodpile' : 'junk';
      for (let a = 0; a < 6 && !placed; a++) {
        const side = (a & 1) === 0 ? 1 : -1;
        const lx = side * (b.w * 0.5 + 22 + rand2D(seed, cx, cy, baseSalt + 2 + a) * 10);
        const ly = (rand2D(seed, cx, cy, baseSalt + 10 + a) - 0.5) * 16;
        const ca = Math.cos(b.angle);
        const sa = Math.sin(b.angle);
        const px = Math.round(b.x + lx * ca - ly * sa);
        const py = Math.round(b.y + lx * sa + ly * ca);
        if (isValidPoiPropPosition(px, py, x0, y0, x1, y1, sideRoads, buildings, props)) {
          placed = { x: px, y: py, angle: b.angle };
        }
      }
    }

    // 2. Pobocze głównej szosy (szczególnie naturalne dla wraków i kontenerów)
    for (let a = 0; a < 6 && !placed; a++) {
      const py = Math.round(minY + rand2D(seed, cx, cy, baseSalt + 20 + a * 3) * (maxY - minY));
      const roadX = getGlobalMainRoadX(py);
      if (roadX < x0 - 40 || roadX > x1 + 40) break;
      const side = rand2D(seed, cx, cy, baseSalt + 21 + a * 3) < 0.5 ? 1 : -1;
      const dist = side > 0
        ? 46 + rand2D(seed, cx, cy, baseSalt + 22 + a * 3) * 26
        : 40 + rand2D(seed, cx, cy, baseSalt + 22 + a * 3) * 26;
      const px = Math.round(roadX + side * dist);
      if (isValidPoiPropPosition(px, py, x0, y0, x1, y1, sideRoads, buildings, props)) {
        const slope = getGlobalMainRoadSlope(py);
        const jitter = (rand2D(seed, cx, cy, baseSalt + 23 + a) - 0.5) * 0.36;
        const angle = normalizePoiAngle(Math.atan2(-slope * 0.68, 1) + jitter);
        placed = { x: px, y: py, angle };
      }
    }

    // 3. Pobocze drogi gruntowej rancza lub drogi bocznej
    if (!placed) {
      for (let a = 0; a < 4 && !placed; a++) {
        const px = Math.round(minX + rand2D(seed, cx, cy, baseSalt + 40 + a * 3) * (maxX - minX));
        const dirtY = getRanchDirtRoadY(px);
        if (dirtY < y0 - 20 || dirtY > y1 + 20) continue;
        const side = rand2D(seed, cx, cy, baseSalt + 41 + a * 3) < 0.5 ? -1 : 1;
        const py = Math.round(dirtY + side * (24 + rand2D(seed, cx, cy, baseSalt + 42 + a * 3) * 18));
        if (isValidPoiPropPosition(px, py, x0, y0, x1, y1, sideRoads, buildings, props)) {
          const angle = normalizePoiAngle(Math.atan2(getRanchDirtRoadSlope(px), 1));
          placed = { x: px, y: py, angle };
        }
      }
    }

    if (!placed && sideRoads.length > 0) {
      const sr = sideRoads[idx % sideRoads.length];
      for (let a = 0; a < sr.segments.length && !placed; a++) {
        const seg = sr.segments[(a + idx * 3) % sr.segments.length];
        const mx = (seg.x1 + seg.x2) * 0.5;
        const my = (seg.y1 + seg.y2) * 0.5;
        if (mx < x0 || mx > x1 || my < y0 || my > y1) continue;
        const len = Math.sqrt(seg.lenSq) || 1;
        const side = (a & 1) === 0 ? 1 : -1;
        const dist = 24 + rand2D(seed, cx, cy, baseSalt + 55 + a) * 16;
        const px = Math.round(mx + (-seg.dy / len) * side * dist);
        const py = Math.round(my + (seg.dx / len) * side * dist);
        if (isValidPoiPropPosition(px, py, x0, y0, x1, y1, sideRoads, buildings, props)) {
          const angle = normalizePoiAngle(Math.atan2(seg.dy, seg.dx));
          placed = { x: px, y: py, angle };
        }
      }
    }

    // 4. Fallback: na polu / wzdłuż miedz wewnątrz chunku
    for (let a = 0; a < 14 && !placed; a++) {
      const px = Math.round(minX + rand2D(seed, cx, cy, baseSalt + 70 + a * 2) * (maxX - minX));
      const py = Math.round(minY + rand2D(seed, cx, cy, baseSalt + 71 + a * 2) * (maxY - minY));
      if (isValidPoiPropPosition(px, py, x0, y0, x1, y1, sideRoads, buildings, props)) {
        const angle = normalizePoiAngle(
          DEFAULT_POI_ANGLE + (rand2D(seed, cx, cy, baseSalt + 100 + a) - 0.5) * 0.34
        );
        placed = { x: px, y: py, angle };
      }
    }

    if (!placed) continue;

    const id = `poi_prop_${cx}_${cy}_${props.length}`;
    let prop;
    if (kind === 'wreck') {
      const color = POI_WRECK_COLORS[Math.floor(rand2D(seed, cx, cy, baseSalt + 120) * POI_WRECK_COLORS.length)];
      prop = createPoiWreckProp(id, placed.x, placed.y, placed.angle, color);
      pads.push({
        cx: placed.x,
        cy: placed.y + 1,
        rx: 18,
        ry: 12,
        angle: placed.angle,
        style: 'gravel',
        feather: 0.5,
        respectRoads: true,
      });
    } else if (kind === 'container') {
      const pal =
        POI_CONTAINER_PALETTES[Math.floor(rand2D(seed, cx, cy, baseSalt + 121) * POI_CONTAINER_PALETTES.length)];
      prop = createPoiContainerProp(id, placed.x, placed.y, placed.angle, pal);
      pads.push({
        cx: placed.x,
        cy: placed.y + 1,
        rx: 22,
        ry: 14,
        angle: placed.angle,
        style: 'gravel',
        feather: 0.5,
        respectRoads: true,
      });
    } else if (kind === 'junk') {
      const variant = rand2D(seed, cx, cy, baseSalt + 122) < 0.5 ? 0 : 1;
      prop = createPoiJunkProp(id, placed.x, placed.y, placed.angle, variant);
    } else {
      prop = createPoiWoodpileProp(id, placed.x, placed.y, placed.angle);
    }

    props.push(prop);
  }

  return { props, pads };
}

function buildCausalPois(cx, cy, config, sideRoads) {
  const { chunkW, chunkH, seed } = config;
  return generateChunkCausalPois({
    cx,
    cy,
    x0: cx * chunkW,
    y0: cy * chunkH,
    x1: (cx + 1) * chunkW,
    y1: (cy + 1) * chunkH,
    seedU32: getChunkEpoch(cx, cy) ? hash2D(seed, getChunkEpoch(cx, cy), 0, 0xd4ea) : seedToUint32(seed),
    geoSeed: seedToUint32(seed),
    sideRoads,
    getGlobalMainRoadX,
    getGlobalMainRoadSlope,
    getRanchDirtRoadY,
    distToSideRoads
  });
}

/** Czy idąc szosą w stronę `dir` (-1 północ, 1 południe) rodzina trafi na dom w zasięgu `START_SHELTER_CHUNKS`. */
function hasRoadShelter(dir) {
  const { chunkW, chunkH, seed } = WORLD_CONFIG;
  for (let i = 1; i <= START_SHELTER_CHUNKS; i++) {
    const cy = dir * i;
    const y0 = cy * chunkH;
    const cxTop = Math.floor(getGlobalMainRoadX(y0) / chunkW);
    const cxBottom = Math.floor(getGlobalMainRoadX(y0 + chunkH) / chunkW);
    for (let cx = Math.min(cxTop, cxBottom); cx <= Math.max(cxTop, cxBottom); cx++) {
      const sideRoads = getSideRoadsInBounds(seed, cx * chunkW, y0, (cx + 1) * chunkW, y0 + chunkH, 32);
      if (buildCausalPois(cx, cy, WORLD_CONFIG, sideRoads).buildings.some((b) => b.entryZone && !b.shelterOnly)) return true;
    }
  }
  return false;
}

/**
 * Ustawia świat nowej gry: losuje seedy, aż schronienie będzie w rozsądnym zasięgu w obie strony szosy.
 * Bez tego część map zaczyna się kilkoma minutami drogi bez żadnego dachu.
 */
export function activateNewWorld(createSeed, maxAttempts = 24) {
  for (let i = 0; i < maxAttempts; i++) {
    setActiveWorldSeed(createSeed());
    if (hasRoadShelter(-1) && hasRoadShelter(1)) break;
  }
  return WORLD_CONFIG.seed;
}

// Odstępy skarpy: szosa i drogi przechodzą przez nią szerokim wykopem, a przy domach się urywa
const SCARP_CLEARANCE = Object.freeze({ mainRoad: 52, sideRoad: 34, poi: 44, prop: 34, tree: 23, fence: 44, minPoints: 6 });
const SCARP_WALL = 13;
/** Jak wysoka jest ściana w punkcie `along` odcinka (0–1); ku końcom maleje do zera. */
const getScarpTaper = (along, run) => Math.min(1, Math.min(along, run.length - 1 - along) / 3);
const scarpCache = new Map();

/** Odcinki skarpy w komórce wzniesień: tablice punktów `{ x, y, nx, ny }`. Te same dla każdego chunka, przez który idą. */
function getScarpRuns(col, row, config) {
  const { chunkW, chunkH, seed } = config;
  const line = traceScarp(seedToUint32(seed), col, row);
  if (!line.length) return line;
  const chunks = [...new Set(line.map((p) => `${Math.floor(p.x / chunkW)},${Math.floor(p.y / chunkH)}`))];
  const key = `${seed}|${col},${row}|${chunks.map((c) => getChunkEpoch(...c.split(',').map(Number))).join()}`;
  if (scarpCache.has(key)) return scarpCache.get(key);
  const zones = [];
  const props = [];
  const sideRoads = getSideRoadsInBounds(seed, col * RELIEF.cellW, row * RELIEF.cellH, (col + 1) * RELIEF.cellW, (row + 1) * RELIEF.cellH, 32);
  const { poi } = SCARP_CLEARANCE;
  // Wszystkie chunki komórki, bo dom z sąsiedniego też potrzebuje dojścia
  for (let cy = Math.floor((row * RELIEF.cellH) / chunkH); cy < ((row + 1) * RELIEF.cellH) / chunkH; cy++) {
    for (let cx = Math.floor((col * RELIEF.cellW) / chunkW); cx < ((col + 1) * RELIEF.cellW) / chunkW; cx++) {
      if (cx === 0 && cy === 0) continue;
      const roads = getSideRoadsInBounds(seed, cx * chunkW, cy * chunkH, (cx + 1) * chunkW, (cy + 1) * chunkH, 32);
      const causal = buildCausalPois(cx, cy, config, roads);
      zones.push(...causal.zones.map((z) => ({ ...z, rx: z.rx + poi, ry: z.ry + poi })));
      props.push(...causal.props, ...causal.buildings);
    }
  }
  const isFree = (p) =>
    Math.abs(p.x - getGlobalMainRoadX(p.y)) > SCARP_CLEARANCE.mainRoad &&
    distToSideRoads(p.x, p.y, sideRoads) > SCARP_CLEARANCE.sideRoad &&
    !isInsidePoiZones(p.x, p.y, zones) &&
    !isNearPoiProps(p.x, p.y, props, SCARP_CLEARANCE.prop);
  const runs = [];
  let run = [];
  for (const p of [...line, null]) {
    if (p && isFree(p)) {
      run.push(p);
      continue;
    }
    if (run.length >= SCARP_CLEARANCE.minPoints) runs.push(run);
    run = [];
  }
  if (scarpCache.size > 200) scarpCache.clear();
  scarpCache.set(key, runs);
  return runs;
}

/** Skarpy w prostokącie świata, z komórek, które go dotykają. */
export function getScarpsInBounds(x0, y0, x1, y1, config = WORLD_CONFIG) {
  const out = [];
  for (let row = Math.floor(y0 / RELIEF.cellH); row <= Math.floor(y1 / RELIEF.cellH); row++) {
    for (let col = Math.floor(x0 / RELIEF.cellW); col <= Math.floor(x1 / RELIEF.cellW); col++) out.push(...getScarpRuns(col, row, config));
  }
  return out;
}

/** Czy w promieniu `radius` biegnie skarpa. */
export function isNearScarp(x, y, radius, scarps = getScarpsInBounds(x, y, x, y)) {
  return scarps.some((run) => run.some((p) => Math.abs(p.x - x) < radius + 10 && Math.hypot(p.x - x, p.y - y) < radius));
}

/**
 * Buduje deterministyczne dane logiczne chunka (drzewa, cienie brzegowe, słupy, drogi boczne,
 * przydrożne domy POI, obiekty do przeszukania/opał i kolidery).
 * Funkcja nie wymaga DOM i może być testowana bezpośrednio w Node.js.
 */
export function buildChunkData(cx, cy, config = WORLD_CONFIG) {
  const { chunkW, chunkH, seed } = config;
  const x0 = cx * chunkW;
  const y0 = cy * chunkH;
  const x1 = x0 + chunkW;
  const y1 = y0 + chunkH;

  const seedU32 = seedToUint32(seed);
  const sideRoads = getSideRoadsInBounds(seed, x0, y0, x1, y1, 32);
  const poles = getPowerPolesInRange(y0, y1, ROAD_CONFIG.poleSpacing + 16).filter(
    (p) => sampleWaterSignedDepth(seedU32, p.x, p.y, 0, Math.abs(p.x - getGlobalMainRoadX(p.y))) <= -0.05
  );

  const buildings = [];
  const props = [];
  const poiPads = [];
  const poiZones = [];
  const trees = [];
  const shadowTrees = []; // drzewa w chunku + sąsiednie z marginesu, których cień pada na ten chunk
  const forestBushes = [];
  const colliders = [];

  // Generowanie deterministycznych, przyczynowych POI wyłącznie dla chunków poza (0,0) (W2.3a)
  if (cx !== 0 || cy !== 0) {
    const causal = buildCausalPois(cx, cy, config, sideRoads);
    // Po „Złym śnie” to inny dom i inny wrak, więc ma też własny identyfikator (wnętrze, łup, przeszukanie)
    const epoch = getChunkEpoch(cx, cy);
    if (epoch) for (const o of [...causal.buildings, ...causal.props]) o.id += `~${epoch}`;

    for (let i = 0; i < causal.buildings.length; i++) {
      buildings.push(causal.buildings[i]);
    }
    for (let i = 0; i < causal.pads.length; i++) {
      poiPads.push(causal.pads[i]);
    }
    for (let i = 0; i < causal.zones.length; i++) {
      poiZones.push(causal.zones[i]);
    }
    for (let i = 0; i < causal.props.length; i++) {
      const p = causal.props[i];
      props.push(p);
      if (p.collider) colliders.push(getPropCollider(p));
    }

    if (buildings.length > 0) {
      const bColliders = getBuildingColliders(buildings);
      for (let i = 0; i < bColliders.length; i++) {
        colliders.push(bColliders[i]);
      }
    }
  }

  const scarps = getScarpsInBounds(x0 - 1, y0 - 1, x1, y1, config);
  for (const run of scarps) {
    for (let i = 1; i < run.length; i++) {
      const mx = (run[i - 1].x + run[i].x) / 2;
      const my = (run[i - 1].y + run[i].y) / 2;
      if (mx >= x0 && mx < x1 && my >= y0 && my < y1) {
        // Blokada obejmuje całą narysowaną ścianę, nie tylko krawędź
        const reach = (SCARP_WALL / 2) * getScarpTaper(i - 0.5, run);
        const [a, b] = [run[i - 1], run[i]];
        colliders.push(makeSegment(a.x + a.nx * reach * 0.7, a.y + a.ny * reach, b.x + b.nx * reach * 0.7, b.y + b.ny * reach, 2.5 + reach));
      }
    }
  }

  // Kolidery słupów energetycznych wewnątrz chunka (jednolity system w całym świecie, łącznie z (0,0))
  for (let i = 0; i < poles.length; i++) {
    const p = poles[i];
    if (p.x >= x0 && p.x < x1 && p.y >= y0 && p.y < y1) {
      if (sampleWaterSignedDepth(seedU32, p.x, p.y) > -0.05) continue;
      colliders.push(makeCircle(p.x, p.y, ROAD_CONFIG.poleColliderR));
    }
  }

  // Generowanie drzew w prawdziwych makro-lasach oraz lokalnych klastrach leśnych (zero drzew w wodzie)
  if (cx !== 0 || cy !== 0) {
    const {
      treeSpacing,
      treeJitter,
      loneTreeChance,
      shadowMargin,
      roadExclusionWest,
      roadExclusionEast,
      sideRoadExclusion,
    } = FOREST_CONFIG;

    const minGx = Math.floor((x0 - shadowMargin) / treeSpacing);
    const maxGx = Math.ceil((x1 + shadowMargin) / treeSpacing);
    const minGy = Math.floor((y0 - shadowMargin) / treeSpacing);
    const maxGy = Math.ceil((y1 + shadowMargin) / treeSpacing);

    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        const wx = Math.round((gx + 0.5 + (rand2D(seed, gx, gy, 301) - 0.5) * treeJitter) * treeSpacing);
        const wy = Math.round((gy + 0.5 + (rand2D(seed, gx, gy, 302) - 0.5) * treeJitter) * treeSpacing);

        if (wx < x0 - shadowMargin || wx >= x1 + shadowMargin || wy < y0 - shadowMargin || wy >= y1 + shadowMargin) {
          continue;
        }
        if (isInsideRanchYard(wx, wy)) continue;
        if (poiZones.length > 0 && isInsidePoiZones(wx, wy, poiZones)) continue;
        if (props.length > 0 && isNearPoiProps(wx, wy, props, 22)) continue;
        if (scarps.length > 0 && isNearScarp(wx, wy, SCARP_CLEARANCE.tree, scarps)) continue;

        // Nigdy nie sadź drzew w wodzie ani na mokrym wewnętrznym brzegu
        if (sampleWaterSignedDepth(seedU32, wx, wy) > -0.25) continue;

        const depth = getForestDepth(seedU32, wx, wy);
        const spawnRoll = rand2D(seed, gx, gy, 303);
        const isLone = depth <= 0;
        if (isLone && spawnRoll > loneTreeChance) continue;
        const type = FOREST_TYPES[isLone ? 'leaf' : getForestType(seedU32, wx, wy, rand2D(seed, gx, gy, 307) - 0.5)];
        const { edgeDepth, coreDepth, trailHalf } = FOREST_LAYOUT;
        const inEdge = depth < edgeDepth;
        const inCore = depth >= coreDepth;
        // Brzeg to krzewy i młode drzewa, dalej podszyt, w środku pełna gęstość
        if (!isLone && spawnRoll > (inEdge ? 0.62 : inCore ? type.chance : type.chance * 0.82)) continue;
        const sizeRoll = rand2D(seed, gx, gy, 306);
        const growth = isLone ? 0.7 : inEdge ? 0 : inCore ? 1 : (depth - edgeDepth) / (coreDepth - edgeDepth);
        const r = Math.round(TREE_MIN_RADIUS + sizeRoll * 1.4 + (type.r[0] + sizeRoll * (type.r[1] - type.r[0]) - TREE_MIN_RADIUS - sizeRoll * 1.4) * growth);
        if (!isLone && depth > edgeDepth && getForestTrailDistance(seedU32, wx, wy) < trailHalf + r * 0.8) continue;

        // Wykluczenie pasa głównej szosy, rowu i linii słupów
        const roadX = getGlobalMainRoadX(wy);
        const u = wx - roadX;
        if (u > -roadExclusionWest && u < roadExclusionEast) continue;

        // Wykluczenie globalnej drogi gruntowej rancza
        if (Math.abs(wy - getRanchDirtRoadY(wx)) < sideRoadExclusion) continue;

        // Wykluczenie dróg bocznych
        if (sideRoads.length > 0 && distToSideRoads(wx, wy, sideRoads) < sideRoadExclusion) {
          continue;
        }

        // Samotne drzewa nie rosną na zaoranych polach
        if (isLone) {
          const v = wy + u * FIELD_CONFIG.vSlope;
          const field = getFieldInfo(seed, u, v, wx, wy);
          if (field.type === 'plowed' && !field.isMiedza) continue;
        }

        if (inEdge && !isLone && rand2D(seed, gx, gy, 304) < 0.55) {
          forestBushes.push({ x: wx, y: wy, r: 3 + Math.floor(rand2D(seed, gx, gy, 305) * 3) });
          continue;
        }

        const kindRoll = rand2D(seed, gx, gy, 308);
        const variant = kindRoll < type.conifer ? TREE_VARIANT.conifer : kindRoll < type.conifer + type.dried ? TREE_VARIANT.dried : TREE_VARIANT.broadleaf;
        // Odcień zmienia się plamami po kilkanaście drzew, a wnętrze lasu jest ciemniejsze niż brzeg
        const patch = fbmTerrain(seedU32, wx * 0.8, wy * 0.8);
        const shade = isLone ? 0 : Math.max(0, Math.min(2, Math.round((inCore ? 1 : 0.35) + (patch - 0.5) * 2.4 + (rand2D(seed, gx, gy, 309) - 0.5) * 0.7)));
        const tree = createForestTree(wx, wy, r, variant, rand2D(seed, gx, gy, 310), shade);
        tree.inCore = inCore && type.chance > 0.5;
        if (!tree.inCore) shadowTrees.push(tree); // pod zwartymi koronami dno i tak jest ciemne

        if (wx >= x0 && wx < x1 && wy >= y0 && wy < y1) {
          trees.push(tree);
          colliders.push(makeCircle(wx, wy, TREE_TRUNK_RADIUS));
        }
      }
    }
  }

  // Drugie piętro koron bez pni i kolizji: domyka rdzeń lasu, żeby z góry był zwartą masą, a nie rzędami drzew
  const canopyFill = [];
  if (cx !== 0 || cy !== 0) {
    const { treeSpacing, sideRoadExclusion } = FOREST_CONFIG;
    for (let gy = Math.floor(y0 / treeSpacing); gy * treeSpacing < y1; gy++) {
      for (let gx = Math.floor(x0 / treeSpacing); gx * treeSpacing < x1; gx++) {
        const wx = Math.round((gx + rand2D(seed, gx, gy, 321)) * treeSpacing);
        const wy = Math.round((gy + rand2D(seed, gx, gy, 322)) * treeSpacing);
        if (wx < x0 || wx >= x1 || wy < y0 || wy >= y1) continue;
        const depth = getForestDepth(seedU32, wx, wy);
        if (depth < FOREST_LAYOUT.coreDepth * 0.7) continue;
        const type = FOREST_TYPES[getForestType(seedU32, wx, wy, rand2D(seed, gx, gy, 323) - 0.5)];
        if (type.chance < 0.5) continue;
        const r = Math.round(type.r[0] + rand2D(seed, gx, gy, 324) * (type.r[1] - type.r[0]));
        if (getForestTrailDistance(seedU32, wx, wy) < FOREST_LAYOUT.trailHalf + r) continue;
        if (sampleWaterSignedDepth(seedU32, wx, wy) > -0.4) continue;
        if (sideRoads.length > 0 && distToSideRoads(wx, wy, sideRoads) < sideRoadExclusion + r * 0.6) continue;
        if (Math.abs(wy - getRanchDirtRoadY(wx)) < sideRoadExclusion + r) continue;
        if (isInsidePoiZones(wx, wy, poiZones) || isNearPoiProps(wx, wy, props, 20 + r)) continue;
        if (scarps.length > 0 && isNearScarp(wx, wy, SCARP_CLEARANCE.tree + r * 0.5, scarps)) continue;
        const variant = rand2D(seed, gx, gy, 325) < type.conifer ? TREE_VARIANT.conifer : TREE_VARIANT.broadleaf;
        canopyFill.push(createForestTree(wx, wy, r, variant, rand2D(seed, gx, gy, 326), 2));
      }
    }
    canopyFill.sort((a, b) => a.y - b.y);
  }

  trees.sort((a, b) => a.y - b.y);

  // Zniszczone ogrodzenia pól uprawnych z celowymi, przechodnimi wyrwami (W2.2)
  const fieldFences = [];
  if (cx !== 0 || cy !== 0) {
    const { depthV, vSlope, vOffset } = FIELD_CONFIG;
    const spanLen = 34;
    const padF = 24;
    // Zakres rzędów v przecinających chunk (uwzględniając skos vSlope)
    const roadMid = getGlobalMainRoadX((y0 + y1) * 0.5);
    const uMin = (x0 - roadMid) - 180;
    const uMax = (x1 - roadMid) + 180;
    const vMin = y0 + Math.min(uMin * vSlope, uMax * vSlope) + vOffset - depthV;
    const vMax = y1 + Math.max(uMin * vSlope, uMax * vSlope) + vOffset + depthV;
    const rowStart = Math.floor(vMin / depthV);
    const rowEnd = Math.ceil(vMax / depthV);

    for (let row = rowStart; row <= rowEnd; row++) {
      const baseV = row * depthV - vOffset;
      const spanStart = Math.floor(uMin / spanLen);
      const spanEnd = Math.ceil(uMax / spanLen);

      for (let sIdx = spanStart; sIdx <= spanEnd; sIdx++) {
        // Grupujemy przęsła po ~6 szt. (jedna krawędź działki), ogrodzenie pojawia się na ~45% krawędzi
        const parcelIdx = Math.floor(sIdx / 6);
        if (rand2D(seed, row, parcelIdx, 411) >= 0.45) continue;

        const u1 = sIdx * spanLen;
        const u2 = u1 + spanLen;
        // Wyznaczamy pozycję świata (wy = baseV - u * vSlope)
        const wy1 = baseV - u1 * vSlope;
        const wy2 = baseV - u2 * vSlope;
        const wx1 = getGlobalMainRoadX(wy1) + u1;
        const wx2 = getGlobalMainRoadX(wy2) + u2;
        const mx = (wx1 + wx2) * 0.5;
        const my = (wy1 + wy2) * 0.5;

        if (mx < x0 - padF || mx > x1 + padF || my < y0 - padF || my > y1 + padF) continue;
        if (getOutsideRanchFactor(mx, my) < 0.45) continue;
        if (Math.abs(u1) < 40 || Math.abs(u2) < 40) continue;
        if (Math.abs(my - getRanchDirtRoadY(mx)) < 22) continue;
        if (sideRoads.length > 0 && distToSideRoads(mx, my, sideRoads) < 22) continue;
        if (sampleForestStrength(seedU32, mx, my) >= GEO_CONFIG.forestEdgeStart || isForestGlade(seedU32, mx, my)) continue;
        if (sampleWaterSignedDepth(seedU32, mx, my) > -0.35) continue;
        if (poiZones.length > 0 && isInsidePoiZones(mx, my, poiZones)) continue;
        if (props.length > 0 && isNearPoiProps(mx, my, props, 24)) continue;
        if (scarps.length > 0 && isNearScarp(mx, my, SCARP_CLEARANCE.fence, scarps)) continue;

        // Celowe wyrwy (~38% przęseł + gwarantowana wyrwa co 5. przęsło — nigdy nie zamyka gracza)
        const isGap = ((sIdx % 5) + 5) % 5 === 2 || rand2D(seed, row, sIdx, 419) < 0.36;
        const fallenDebris = isGap && rand2D(seed, row, sIdx, 423) < 0.58;
        fieldFences.push({
          x1: wx1,
          y1: wy1,
          x2: wx2,
          y2: wy2,
          broken: isGap,
          fallenDebris,
        });

        if (!isGap && mx >= x0 && mx < x1 && my >= y0 && my < y1) {
          colliders.push(makeSegment(wx1, wy1, wx2, wy2, 2.2));
        }
      }
    }
  }

  return {
    cx,
    cy,
    bounds: { x0, y0, x1, y1 },
    sideRoads,
    poles,
    buildings,
    props,
    poiPads,
    poiZones,
    fieldFences,
    trees,
    canopyFill,
    shadowTrees,
    forestBushes,
    scarps,
    colliders,
  };
}

/** Rysuje łaty smoły i drobne spękania wzdłuż głównej szosy (deterministycznie, globalnie). */
function drawRoadPatches(ctx, seed, x0, y0, chunkW, chunkH) {
  const stepY = 4;
  const startY = Math.floor(y0 / stepY) * stepY;
  const endY = y0 + chunkH;

  for (let wy = startY; wy < endY; wy += stepY) {
    if (rand2D(seed, 0, wy, 501) > 0.36) continue;
    const roadX = getGlobalMainRoadX(wy);
    const wx = Math.floor(roadX + (rand2D(seed, 1, wy, 502) - 0.5) * 30);
    const lx = wx - x0;
    const ly = wy - y0;
    if (lx < -4 || lx >= chunkW + 4 || ly < -2 || ly >= chunkH + 2) continue;

    ctx.fillStyle = rand2D(seed, 2, wy, 503) < 0.72 ? '#42403a' : '#6e6a5c';
    const pw = 2 + Math.floor(rand2D(seed, 3, wy, 504) * 3);
    const ph = rand2D(seed, 4, wy, 505) < 0.5 ? 2 : 1;
    ctx.fillRect(lx, ly, pw, ph);
  }
}

/** Rysuje krzaki (drawBush) i kamienie wzdłuż organicznych, ukośnych miedz między polami. */
function drawMiedzaDetails(ctx, seed, x0, y0, x1, y1, sideRoads, poiZones = null, poiProps = null) {
  const seedU32 = seedToUint32(seed);
  const { widthU, depthV, vSlope, vOffset, miedzaBushStep, roadClearanceWest, roadClearanceEast } = FIELD_CONFIG;
  const pad = 20;

  const roadTop = getGlobalMainRoadX(y0);
  const roadBot = getGlobalMainRoadX(y1);
  const minRoadX = Math.min(roadTop, roadBot);
  const maxRoadX = Math.max(roadTop, roadBot);
  const minU = x0 - maxRoadX - 180;
  const maxU = x1 - minRoadX + 180;

  const vSlopeMin = vSlope >= 0 ? minU * vSlope : maxU * vSlope;
  const vSlopeMax = vSlope >= 0 ? maxU * vSlope : minU * vSlope;
  const minRow = Math.floor((y0 + vSlopeMin + vOffset - pad - 24) / depthV) - 1;
  const maxRow = Math.ceil((y1 + vSlopeMax + vOffset + pad + 24) / depthV) + 1;

  ctx.save();
  ctx.translate(-x0, -y0);

  // 1. Poprzeczne ukośne miedze (wzdłuż stałego wv = row * depthV, tj. y + u * vSlope ≈ const)
  const startStep = Math.floor(minU / miedzaBushStep);
  const endStep = Math.ceil(maxU / miedzaBushStep);
  for (let row = minRow; row <= maxRow; row++) {
    for (let s = startStep; s <= endStep; s++) {
      const u = s * miedzaBushStep + (rand2D(seed, s, row, 601) - 0.5) * 10;
      if (u > -roadClearanceWest && u < roadClearanceEast) continue;

      const baseWy = row * depthV - vOffset - u * vSlope;
      if (baseWy < y0 - pad - 24 || baseWy > y1 + pad + 24) continue;

      const rawWx = getGlobalMainRoadX(baseWy) + u;
      const wv = fieldWarp(seedU32, rawWx + 173, baseWy - 97, 0x62e3);
      const wx = Math.round(rawWx);
      const jy = Math.round(baseWy - wv + (rand2D(seed, s, row, 602) - 0.5) * 4);
      if (wx < x0 - pad || wx > x1 + pad || jy < y0 - pad || jy > y1 + pad) continue;
      if (isInsideRanchYard(wx, jy)) continue;
      if (poiZones && isInsidePoiZones(wx, jy, poiZones)) continue;
      if (poiProps && isNearPoiProps(wx, jy, poiProps, 18)) continue;
      if (Math.abs(jy - getRanchDirtRoadY(wx)) < 14) continue;
      if (sideRoads.length > 0 && distToSideRoads(wx, jy, sideRoads) < 14) continue;
      if (sampleWaterSignedDepth(seedU32, wx, jy, 0, Math.abs(wx - getGlobalMainRoadX(jy))) > -0.22) continue;

      const roll = rand2D(seed, s, row, 603);
      if (roll < 0.28) {
        const br = 3 + Math.floor(rand2D(seed, s, row, 604) * 3);
        drawBush(ctx, wx, jy, br);
      } else if (roll < 0.42) {
        const stCol = STONE_COLORS[Math.floor(rand2D(seed, s, row, 605) * STONE_COLORS.length)];
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(wx - 1, jy + 1, 3, 2);
        ctx.fillStyle = stCol;
        ctx.fillRect(wx, jy, 2, 2);
      }
    }
  }

  // 2. Podłużne miedze (równoległe do szosy: wu + uShift = col * widthU)
  const steps = Math.floor(depthV / miedzaBushStep);
  for (let row = minRow; row <= maxRow; row++) {
    const vStart = row * depthV - vOffset;
    const uShift = (rand2D(seed, row, 1, 211) - 0.5) * 140;
    const minCol = Math.floor((minU + uShift) / widthU) - 1;
    const maxCol = Math.ceil((maxU + uShift) / widthU) + 1;

    for (let col = minCol; col <= maxCol; col++) {
      const u = col * widthU - uShift;
      if (u > -roadClearanceWest && u < roadClearanceEast) continue;

      const segYStart = vStart - u * vSlope;
      const segYEnd = segYStart + depthV;
      if (segYEnd < y0 - pad - 24 || segYStart > y1 + pad + 24) continue;

      for (let k = 1; k < steps; k++) {
        const vSample = vStart + k * miedzaBushStep + (rand2D(seed, col, row * 31 + k, 611) - 0.5) * 10;
        const wy = Math.round(vSample - u * vSlope);
        if (wy < y0 - pad || wy > y1 + pad) continue;

        const rawWx = getGlobalMainRoadX(wy) + u;
        const wu = fieldWarp(seedU32, rawWx, wy, 0x41d1);
        const wx = Math.round(rawWx - wu + (rand2D(seed, col, row * 31 + k, 612) - 0.5) * 4);
        if (wx < x0 - pad || wx > x1 + pad) continue;
        if (isInsideRanchYard(wx, wy)) continue;
        if (poiZones && isInsidePoiZones(wx, wy, poiZones)) continue;
        if (poiProps && isNearPoiProps(wx, wy, poiProps, 18)) continue;
        if (Math.abs(wy - getRanchDirtRoadY(wx)) < 14) continue;
        if (sideRoads.length > 0 && distToSideRoads(wx, wy, sideRoads) < 14) continue;
        if (sampleWaterSignedDepth(seedU32, wx, wy, 0, Math.abs(wx - getGlobalMainRoadX(wy))) > -0.22) continue;

        const roll = rand2D(seed, col, row * 31 + k, 613);
        if (roll < 0.24) {
          const br = 3 + Math.floor(rand2D(seed, col, row * 31 + k, 614) * 3);
          drawBush(ctx, wx, wy, br);
        } else if (roll < 0.35) {
          const stCol = STONE_COLORS[Math.floor(rand2D(seed, col, row * 31 + k, 615) * STONE_COLORS.length)];
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(wx - 1, wy + 1, 3, 2);
          ctx.fillStyle = stCol;
          ctx.fillRect(wx, wy, 2, 2);
        }
      }
    }
  }

  ctx.restore();
}

/** Rysuje słupy energetyczne i zwisające przewody (jednolity styl dla całego świata). */
function drawPowerLinesOnChunk(ctx, poles, x0, y0) {
  if (poles.length === 0) return;

  ctx.save();
  ctx.translate(-x0, -y0);

  ctx.strokeStyle = 'rgba(20,18,16,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i < poles.length - 1; i++) {
    const p1 = poles[i];
    const p2 = poles[i + 1];
    const mx = (p1.x + p2.x) / 2 + 4;
    const my = (p1.y + p2.y) / 2 + 4;

    ctx.beginPath();
    ctx.moveTo(p1.x - 4, p1.y);
    ctx.quadraticCurveTo(mx - 4, my, p2.x - 4, p2.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p1.x + 4, p1.y);
    ctx.quadraticCurveTo(mx + 4, my, p2.x + 4, p2.y);
    ctx.stroke();
  }

  for (let i = 0; i < poles.length; i++) {
    const p = poles[i];
    const px = Math.round(p.x);
    const py = Math.round(p.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px - 2, py + 3, 5, 1);
    ctx.fillStyle = '#473a2d';
    ctx.fillRect(px - 6, py - 1, 12, 2);
    ctx.fillRect(px - 1, py - 2, 2, 5);
  }

  ctx.restore();
}

/**
 * Wypełnia bufor RGBA (chunkW * chunkH * 4) bazowym terenem pixel art (fBm + Bayer 4x4).
 * `rowStart`/`rowEnd` pozwalają liczyć teren porcjami wierszy (wynik identyczny jak w jednym przebiegu).
 * Czysta funkcja bez zależności od DOM — używana przez renderChunkCanvas oraz testy ciągłości w Node.js.
 */
export function fillTerrainPixels(data, chunkData, config = WORLD_CONFIG, rowStart = 0, rowEnd = config.chunkH) {
  const { chunkW, chunkH, seed } = config;
  const { x0, y0 } = chunkData.bounds;
  const { sideRoads } = chunkData;

  // Wstępne próbkowanie osi głównej szosy (540 próbek) i drogi gruntowej rancza (960 próbek)
  const roadXRow = new Float64Array(chunkH);
  for (let ly = 0; ly < chunkH; ly++) {
    roadXRow[ly] = getGlobalMainRoadX(y0 + ly);
  }
  const ranchDirtYCol = new Float64Array(chunkW);
  for (let lx = 0; lx < chunkW; lx++) {
    ranchDirtYCol[lx] = getRanchDirtRoadY(x0 + lx);
  }

  const seedU32 = seedToUint32(seed);
  const hasSideRoads = sideRoads.length > 0;
  const {
    halfWidth,
    asphaltHalfWidth,
    ditchOffset,
    ditchHalfWidth,
    ranchDirtHalfWidth,
    sideRoadHalfWidth,
  } = ROAD_CONFIG;
  const { widthU, depthV, vSlope, vOffset, miedzaHalfW } = FIELD_CONFIG;

  const palPlowed = FIELD_PALETTES.plowed;
  const palStubble = FIELD_PALETTES.stubble;
  const palFallow = FIELD_PALETTES.fallow;
  const palMeadow = FIELD_PALETTES.meadow;

  // Prosty cache metadanych (row, col) w pętli — zero alokacji obiektów
  let cachedRow = NaN;
  let cachedRowUShift = 0;
  let cachedCol = NaN;
  let cachedColRow = NaN;
  let colType = 3;
  let colPal = palMeadow;
  let colPalMax = 3;
  let colFurrowAxis = 0;
  let colFurrowPeriod = 7;

  for (let ly = rowStart; ly < rowEnd; ly++) {
    const wy = y0 + ly;
    const roadX = roadXRow[ly];
    const bayerRow = BAYER4[wy & 3];
    const rowOff = ly * chunkW;

    for (let lx = 0; lx < chunkW; lx++) {
      const wx = x0 + lx;
      const idx = (rowOff + lx) * 4;
      const bayer = bayerRow[wx & 3] * 0.0625; // [0, 15/16]
      const n1 = valueNoise2D(seedU32, wx * 0.015625, wy * 0.015625, 0x11a3);
      const n2 = valueNoise2D(seedU32, wx * 0.041667, wy * 0.041667, 0x22b5);
      const n3 = valueNoise2D(seedU32, wx * 0.111111, wy * 0.111111, 0x33c7);
      const n = n1 * 0.52 + n2 * 0.31 + n3 * 0.17;

      const u = wx - roadX;
      const distMain = Math.abs(u);
      const distRanchDirt = Math.abs(wy - ranchDirtYCol[lx]);
      const distSide = hasSideRoads ? distToSideRoads(wx, wy, sideRoads) : Infinity;
      const distDirt = distRanchDirt < distSide ? distRanchDirt : distSide;
      const dirtLimit = distRanchDirt < distSide ? ranchDirtHalfWidth : sideRoadHalfWidth;

      const waterSigned = sampleWaterSignedDepth(seedU32, wx, wy, 0, distMain);

      let r;
      let g;
      let b;

      if (distMain < halfWidth) {
        if (waterSigned > -0.35) {
          // Most drogowy nad rzeką (solidna nawierzchnia z barierkami)
          if (distMain > halfWidth - 3.2) {
            const post = posMod(wy, 12) < 3;
            r = post ? 58 : 78;
            g = post ? 54 : 72;
            b = post ? 46 : 60;
          } else {
            const plank = posMod(wy, 10) < 1.2 ? -10 : 0;
            const deck = 96 + plank + Math.floor((n - 0.5) * 14 + (bayer - 0.5) * 8);
            r = deck;
            g = deck - 3;
            b = deck - 9;
            const dash = posMod(wy + wx * 0.35, 24) < 12;
            if (distMain < 1.3 && dash) {
              r = 166; g = 146; b = 86;
            }
          }
        } else {
          // Główna szosa asfaltowa + zakurzone pobocze
          const edgeW = (n - 0.5) * 3.0;
          if (distMain + edgeW > asphaltHalfWidth) {
            if (bayer > 0.45) {
              r = 124; g = 112; b = 82;
            } else {
              r = 94; g = 86; b = 62;
            }
          } else {
            const grain = (gridHash01(seedU32, wx, wy, 0x81a1) - 0.5) * 8;
            const asp = 104 + Math.floor((n - 0.5) * 24 + (bayer - 0.5) * 12 + grain);
            r = asp;
            g = asp - 2;
            b = asp - 8;

            const dash = posMod(wy + wx * 0.35, 24) < 12;
            if (distMain < 1.3 && dash) {
              r = 174; g = 152; b = 88;
            }
            if (Math.abs(distMain - 7.5) < 2.2) {
              r -= 8; g -= 8; b -= 7;
            }
          }
        }
      } else if (distDirt < dirtLimit && waterSigned <= 0.28) {
        if (waterSigned > 0) {
          // Zalana, płytka droga gruntowa / kamienisty bród (widoczna pod płytką wodą, przechodnia; głębiej urywa się pod wodą)
          const stone = gridHash01(seedU32, wx, wy, 0x99d1);
          if (stone > 0.64 && bayer > 0.35) {
            r = 88; g = 86; b = 72;
          } else {
            const ripple = Math.sin(wx * 0.22 + wy * 0.35 + n2 * 4) * 0.5 + 0.5;
            const wc = ripple > 0.68 ? WATER_PALETTE[2] : WATER_PALETTE[1];
            r = wc[0] + 10; g = wc[1] + 7; b = wc[2] - 2;
          }
        } else {
          // Ciągła droga gruntowa rancza oraz drogi boczne ze śladami kół
          const edgeW = (n - 0.5) * 2.4;
          if (distDirt + edgeW > 7.8) {
            if (bayer > 0.5) {
              r = 116; g = 104; b = 72;
            } else {
              r = 86; g = 78; b = 54;
            }
          } else {
            const rut = Math.abs(distDirt - 3.2) < 1.1 ? -12 : 0;
            if (bayer > 0.5) {
              r = 136 + rut; g = 118 + rut; b = 86 + rut;
            } else {
              r = 110 + rut; g = 96 + rut; b = 68 + rut;
            }
          }
        }
      } else if (waterSigned > 0) {
        // Rzeka lub staw: zgaszona tafla wody z pikselowymi falkami i płytszym brzegiem
        const ripple = Math.sin(wx * 0.14 + wy * 0.26 + n2 * 5.2) * 0.5 + 0.5;
        const depthNorm = Math.max(0, Math.min(1, waterSigned));
        const shoreGlow = depthNorm < 0.14 ? 0.35 : 0;
        const wt = Math.max(0, Math.min(1, (1 - depthNorm * 0.85) * 0.68 + ripple * 0.26 + shoreGlow - 0.12));
        const wIdx = Math.min(3, Math.floor(wt * 3 + bayer));
        const wc = WATER_PALETTE[wIdx];
        r = wc[0]; g = wc[1]; b = wc[2];
      } else if (waterSigned > -1 && (1 + waterSigned) > (bayer * 0.85 + 0.08)) {
        // Wilgotny brzeg rzeki/stawu: ciemniejsza ziemia, błoto i pas trzcin
        const bankF = 1 + waterSigned;
        const bt = Math.max(0, Math.min(1, (1 - bankF) * 0.65 + n * 0.35));
        const bIdx = Math.min(3, Math.floor(bt * 3 + bayer));
        const bc = WATER_BANK_PALETTE[bIdx];
        r = bc[0]; g = bc[1]; b = bc[2];
      } else {
        // Rów melioracyjny po zachodniej stronie szosy (przerywany przy zjazdach i drodze gruntowej)
        const distDitch = Math.abs(u - ditchOffset);
        const forestStrength = sampleForestStrength(seedU32, wx, wy);
        const inMacroForest = forestStrength >= GEO_CONFIG.forestEdgeStart &&
          ((forestStrength - GEO_CONFIG.forestEdgeStart) / (GEO_CONFIG.forestCoreStart - GEO_CONFIG.forestEdgeStart)) > (bayer * 0.85 + 0.06);

        if (distDitch < ditchHalfWidth && distDirt > dirtLimit + 3) {
          if (distDitch < 1.6) {
            r = 52; g = 54; b = 36;
          } else if (u > ditchOffset && distDitch > 2.4) {
            r = 82; g = 80; b = 52;
          } else {
            r = 68; g = 70; b = 44;
          }
        } else if (!inMacroForest && forestStrength > 0.2 && isForestGlade(seedU32, wx, wy)) {
          const tone = 0.82 + Math.floor((n * 0.9 + gridHash01(seedU32, wx, wy, 0x55a9) * 0.25) * 3 + bayer) * 0.09;
          r = GLADE_COLOR[0] * tone; g = GLADE_COLOR[1] * tone; b = GLADE_COLOR[2] * tone;
        } else if (inMacroForest) {
          // Ściółka w kolorze typu lasu, ciemniejsza pod zwartymi koronami; ścieżki to wydeptana ziemia
          const depth = getForestDepth(seedU32, wx, wy);
          const grain = gridHash01(seedU32, wx, wy, 0x55a9) - 0.5;
          const { floor } = FOREST_TYPES[getForestType(seedU32, wx, wy, bayer - 0.5)];
          const { coreDepth, edgeDepth, trailHalf } = FOREST_LAYOUT;
          const isTrail = depth > edgeDepth * bayer && getForestTrailDistance(seedU32, wx, wy) < trailHalf - 4.5 + (n - 0.5) * 7 + bayer * 2;
          const dark = Math.max(0, Math.min(1, (depth - edgeDepth) / (coreDepth - edgeDepth)));
          const tone = (isTrail ? 0.94 : 1.12 - dark * 0.5) + (Math.floor((n * 0.8 + grain * 0.3) * 3 + bayer) - 1) * 0.09;
          const base = isTrail ? FOREST_TRAIL_COLOR : floor;
          r = base[0] * tone; g = base[1] * tone; b = base[2] * tone;
        } else {
          // Organicznie zniekształcone, ukośne współrzędne parcelacji pól (zgodne z CROSS_ANGLE)
          const v = wy + u * vSlope;
          const warpU = fieldWarp(seedU32, wx, wy, 0x41d1, n2);
          const warpV = fieldWarp(seedU32, wx + 173, wy - 97, 0x62e3, n2);
          const wu = u + warpU;
          const wv = v + vOffset + warpV;

          const row = Math.floor(wv / depthV);
          if (row !== cachedRow) {
            cachedRow = row;
            cachedRowUShift = (rand2D(seedU32, row, 1, 211) - 0.5) * 140;
          }

          const shiftedU = wu + cachedRowUShift;
          const col = Math.floor(shiftedU / widthU);
          const localU = shiftedU - col * widthU;
          const localV = wv - row * depthV;

          const dU = localU < widthU - localU ? localU : widthU - localU;
          const dV = localV < depthV - localV ? localV : depthV - localV;
          const edgeDist = dU < dV ? dU : dV;
          const miedzaThresh = miedzaHalfW + (n - 0.5) * 4.6 + (n3 - 0.5) * 3.0 + (bayer - 0.5) * 3.6;

          const grain = gridHash01(seedU32, wx, wy, 0x77e9) - 0.5;

          if (edgeDist < miedzaThresh) {
            // Przykurzona, ziemisto-oliwkowa miedza z naturalnym Bayer 4x4 ditheringiem
            const mt = Math.max(0, Math.min(1, n * 0.72 + grain * 0.24 + 0.10));
            const mIdx = Math.min(3, Math.floor(mt * 3 + bayer));
            const mc = MIEDZA_PALETTE[mIdx];
            r = mc[0]; g = mc[1]; b = mc[2];
          } else {
            if (col !== cachedCol || row !== cachedColRow) {
              cachedCol = col;
              cachedColRow = row;
              colType = getFieldTypeIndex(seedU32, col, row, cachedRowUShift);
              if (colType === 0) {
                colPal = palPlowed;
                colPalMax = palPlowed.length - 1;
                colFurrowAxis = rand2D(seedU32, col, row, 229) < 0.6 ? 0 : 1;
                colFurrowPeriod = 6 + Math.floor(rand2D(seedU32, col, row, 233) * 3);
              } else if (colType === 1) {
                colPal = palStubble;
                colPalMax = palStubble.length - 1;
              } else if (colType === 2) {
                colPal = palFallow;
                colPalMax = palFallow.length - 1;
              } else {
                colPal = palMeadow;
                colPalMax = palMeadow.length - 1;
              }
            }

            let t;
            if (colType === 0) {
              // Zaorane pole: miękkie, chropowate bruzdy orne zgodne z ukośnym układem pól (u, v)
              const coord = colFurrowAxis === 0 ? u + warpU * 0.22 : v + warpV * 0.22;
              const furrow = Math.sin((coord / colFurrowPeriod) * 6.283185307179586) * 0.5 + 0.5;
              t = n * 0.52 + furrow * 0.36 + grain * 0.18;
            } else if (colType === 1) {
              // Przykurzone ściernisko: kępy suchego siana + prześwity ziemi (zero płaskiego beżu)
              const clump = valueNoise2D(seedU32, wx * 0.21, wy * 0.21, 0x91f3);
              const mow = Math.sin((u + warpU * 0.3) * 0.42) * 0.05;
              t = n * 0.50 + clump * 0.34 + mow + grain * 0.24;
            } else if (colType === 2) {
              // Zarośnięty ugór: bogaty dithering ciemnej i średniej oliwki z kępkami chwastów
              const weeds = valueNoise2D(seedU32, wx * 0.08, wy * 0.08, 0xa3c1);
              t = n * 0.54 + weeds * 0.36 + grain * 0.20 - 0.06;
            } else {
              // Spłowiała łąka: łagodne plamy suchej i wilgotniejszej trawy (zero kratki materaca)
              t = n * 0.80 + grain * 0.20 + 0.04;
            }

            if (t < 0) t = 0;
            else if (t > 1) t = 1;
            const pIdx = Math.min(colPalMax, Math.floor(t * colPalMax + bayer));
            const colRgb = colPal[pIdx];
            r = colRgb[0]; g = colRgb[1]; b = colRgb[2];
          }
        }
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  // Wtopienie wydeptanego podłoża POI (klepisko/żwir) dla domów i wraków/kontenerów poza (0,0)
  if (rowEnd >= chunkH && chunkData.poiPads && chunkData.poiPads.length > 0) {
    blendPoiGround(data, { x0, y0, width: chunkW, height: chunkH }, chunkData.poiPads, config);
  }
}

const DEFAULT_POI_ANGLE = Math.atan2(ROAD_CONFIG.ranchDirtSlope, 1);

/**
 * Miękko wtapia wydeptane klepisko, żwir lub spaleniznę POI w bufor RGBA terenu (ImageData.data).
 * Działa w 100% w globalnych współrzędnych świata (fBm + Bayer 4x4) — zero szwów na granicach chunków
 * i brak zależności od DOM (gotowe do testów w Node.js i użycia w overlay.onImageData).
 *
 * @param {Uint8ClampedArray} data - bufor RGBA o rozmiarze width * height * 4
 * @param {{ x0: number, y0: number, width?: number, height?: number }} bounds - zasięg bufora w świecie
 * @param {object | object[]} pads - konfiguracja pada POI lub tablica padów:
 *   { cx, cy, rx, ry, angle?, style?: 'dirt'|'gravel'|'ash', feather?: number, respectRoads?: boolean }
 * @param {object} [config=WORLD_CONFIG]
 */
export function blendPoiGround(data, bounds, pads, config = WORLD_CONFIG) {
  const list = Array.isArray(pads) ? pads : pads ? [pads] : [];
  if (list.length === 0) return;

  const width = bounds.width ?? config.chunkW;
  const height = bounds.height ?? config.chunkH;
  const x0 = bounds.x0 ?? 0;
  const y0 = bounds.y0 ?? 0;
  const seedU32 = seedToUint32(config.seed);

  for (let p = 0; p < list.length; p++) {
    const pad = list[p];
    if (!pad || !(pad.rx > 0) || !(pad.ry > 0)) continue;

    const { cx, cy, rx, ry } = pad;
    const angle = Number.isFinite(pad.angle) ? pad.angle : DEFAULT_POI_ANGLE;
    const pal = POI_GROUND_PALETTES[pad.style] || POI_GROUND_PALETTES.dirt;
    const feather = Math.max(0.15, Math.min(0.95, Number.isFinite(pad.feather) ? pad.feather : 0.45));
    const respectRoads = pad.respectRoads !== false;

    const cosA = Math.cos(-angle);
    const sinA = Math.sin(-angle);
    const ex = Math.abs(rx * cosA) + Math.abs(ry * sinA) + 4;
    const ey = Math.abs(rx * sinA) + Math.abs(ry * cosA) + 4;

    const lx0 = Math.max(0, Math.floor(cx - ex - x0));
    const lx1 = Math.min(width - 1, Math.ceil(cx + ex - x0));
    const ly0 = Math.max(0, Math.floor(cy - ey - y0));
    const ly1 = Math.min(height - 1, Math.ceil(cy + ey - y0));
    if (lx0 > lx1 || ly0 > ly1) continue;

    const invRx = 1 / rx;
    const invRy = 1 / ry;
    const falloffScale = 1.15 / feather;

    for (let ly = ly0; ly <= ly1; ly++) {
      const wy = y0 + ly;
      const roadX = respectRoads ? getGlobalMainRoadX(wy) : NaN;
      const bayerRow = BAYER4[wy & 3];
      const rowOff = ly * width;

      for (let lx = lx0; lx <= lx1; lx++) {
        const wx = x0 + lx;
        if (respectRoads) {
          if (Math.abs(wx - roadX) < ROAD_CONFIG.halfWidth) continue;
          if (Math.abs(wy - getRanchDirtRoadY(wx)) < ROAD_CONFIG.ranchDirtHalfWidth) continue;
        }

        const relX = wx - cx;
        const relY = wy - cy;
        const ryX = (relX * cosA - relY * sinA) * invRx;
        const ryY = (relX * sinA + relY * cosA) * invRy;
        const ellSq = ryX * ryX + ryY * ryY;
        if (ellSq >= 1.0) continue;

        const bayer = bayerRow[wx & 3] * 0.0625;
        const n = fbmTerrain(seedU32, wx, wy);
        const edgeScore = (1.0 - ellSq) * falloffScale + (n - 0.5) * 0.42 + (bayer - 0.5) * 0.48;
        if (edgeScore <= 0.5) continue;

        const grain = (gridHash01(seedU32, wx, wy, 0x55b7) - 0.5) * 0.22;
        const tone = Math.max(0, Math.min(1, n * 0.7 + (1.0 - ellSq) * 0.22 + grain));
        const pIdx = Math.min(pal.length - 1, Math.floor(tone * (pal.length - 1) + bayer));
        const rgb = pal[pIdx];

        const idx = (rowOff + lx) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      }
    }
  }
}

/**
 * Wygodny wrapper Canvas 2D na `blendPoiGround` — wtapia podłoże POI (klepisko/żwir)
 * w pixel arcie 1:1 bezpośrednio na docelowym kontekście `ctx` (bez rozmytych gradientów).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object | object[]} pads - pad POI lub tablica padów
 * @param {{ x0?: number, y0?: number }} [bounds] - początek canvasa w współrzędnych świata (domyślnie 0,0)
 * @param {object} [config=WORLD_CONFIG]
 */
export function drawPoiGroundPad(ctx, pads, bounds = null, config = WORLD_CONFIG) {
  const list = Array.isArray(pads) ? pads : pads ? [pads] : [];
  if (list.length === 0 || !ctx || !ctx.canvas) return;

  const baseX0 = bounds && Number.isFinite(bounds.x0) ? bounds.x0 : 0;
  const baseY0 = bounds && Number.isFinite(bounds.y0) ? bounds.y0 : 0;
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;

  for (let i = 0; i < list.length; i++) {
    const pad = list[i];
    if (!pad || !(pad.rx > 0) || !(pad.ry > 0)) continue;
    const angle = Number.isFinite(pad.angle) ? pad.angle : DEFAULT_POI_ANGLE;
    const cosA = Math.cos(-angle);
    const sinA = Math.sin(-angle);
    const ex = Math.abs(pad.rx * cosA) + Math.abs(pad.ry * sinA) + 4;
    const ey = Math.abs(pad.rx * sinA) + Math.abs(pad.ry * cosA) + 4;

    const lx0 = Math.max(0, Math.floor(pad.cx - ex - baseX0));
    const ly0 = Math.max(0, Math.floor(pad.cy - ey - baseY0));
    const lx1 = Math.min(cw, Math.ceil(pad.cx + ex - baseX0));
    const ly1 = Math.min(ch, Math.ceil(pad.cy + ey - baseY0));
    const bw = lx1 - lx0;
    const bh = ly1 - ly0;
    if (bw <= 0 || bh <= 0) continue;

    const img = ctx.getImageData(lx0, ly0, bw, bh);
    blendPoiGround(img.data, { x0: baseX0 + lx0, y0: baseY0 + ly0, width: bw, height: bh }, pad, config);
    ctx.putImageData(img, lx0, ly0);
  }
}

/** Tworzy zadanie renderowania chunka, które można dokończyć od razu albo w porcjach na klatkę. */
function createChunkRenderJob(chunkData, config = WORLD_CONFIG, overlay = null) {
  const canvas = document.createElement('canvas');
  canvas.width = config.chunkW;
  canvas.height = config.chunkH;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Nie udało się utworzyć kontekstu 2D dla chunku.');
  ctx.imageSmoothingEnabled = false;
  return { chunkData, config, overlay, canvas, ctx, img: ctx.createImageData(config.chunkW, config.chunkH), nextRow: 0 };
}

/** Liczy kolejne wiersze terenu. Zwraca `true`, gdy wszystkie są gotowe. */
function stepChunkRenderJob(job, rows) {
  const end = Math.min(job.config.chunkH, job.nextRow + rows);
  if (job.nextRow < end) {
    fillTerrainPixels(job.img.data, job.chunkData, job.config, job.nextRow, end);
    job.nextRow = end;
  }
  return job.nextRow >= job.config.chunkH;
}

const CANOPY_MARGIN = 40;

/** Korony wszystkich drzew chunka w jednym obrazku z zapasem na wystające liście; `null`, gdy drzew nie ma. */
function renderCanopy({ trees, canopyFill, bounds }, { chunkW, chunkH }) {
  if (!trees.length) return null;
  const canvas = document.createElement('canvas');
  canvas.width = chunkW + CANOPY_MARGIN * 2;
  canvas.height = chunkH + CANOPY_MARGIN * 2;
  const ctx = canvas.getContext('2d');
  ctx.translate(CANOPY_MARGIN - bounds.x0, CANOPY_MARGIN - bounds.y0);
  for (const t of canopyFill) drawForestCrown(ctx, t);
  for (const t of trees) drawForestCrown(ctx, t);
  return canvas;
}

/** Dokańcza zadanie: brakujące wiersze terenu, detale, cienie i nakładka lokacji. */
function finishChunkRenderJob(job) {
  stepChunkRenderJob(job, job.config.chunkH);
  drawChunkDetails(job);
  return job.canvas;
}

/**
 * Renderuje kompletny canvas chunka na podstawie jego danych logicznych.
 * Opcjonalny parametr `overlay` pozwala domalować specyficzne elementy lokacji (np. podwórze rancza (0,0))
 * bezpośrednio na wspólnym bazowym terenie bez naruszania ciągłości krawędzi chunku.
 */
export function renderChunkCanvas(chunkData, config = WORLD_CONFIG, overlay = null) {
  return finishChunkRenderJob(createChunkRenderJob(chunkData, config, overlay));
}

/**
 * Nakłada na gotowy teren półprzezroczystą warstwę. `sample(wx, wy)` zwraca liczby liczone co `LAYER_GRID` pikseli
 * (między nimi interpolacja), a `shade(out, values, wx, wy, bayer, roadX)` wpisuje kolor RGBA do `out`.
 */
function drawTerrainLayer(ctx, x0, y0, { chunkW, chunkH }, sample, shade) {
  const cols = Math.ceil(chunkW / LAYER_GRID) + 1;
  const rows = Math.ceil(chunkH / LAYER_GRID) + 1;
  const count = sample(x0, y0).length;
  const grid = new Float32Array(cols * rows * count);
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) grid.set(sample(x0 + gx * LAYER_GRID, y0 + gy * LAYER_GRID), (gy * cols + gx) * count);
  }
  const layer = document.createElement('canvas');
  layer.width = chunkW;
  layer.height = chunkH;
  const layerCtx = layer.getContext('2d');
  const img = layerCtx.createImageData(chunkW, chunkH);
  const { data } = img;
  const values = new Float32Array(count);
  const out = [0, 0, 0, 0];
  for (let ly = 0; ly < chunkH; ly++) {
    const wy = y0 + ly;
    const roadX = getGlobalMainRoadX(wy);
    const gy = Math.floor(ly / LAYER_GRID);
    const ty = ly / LAYER_GRID - gy;
    for (let lx = 0; lx < chunkW; lx++) {
      const wx = x0 + lx;
      const gx = Math.floor(lx / LAYER_GRID);
      const tx = lx / LAYER_GRID - gx;
      const i = (gy * cols + gx) * count;
      const below = i + cols * count;
      for (let k = 0; k < count; k++) {
        const top = grid[i + k] * (1 - tx) + grid[i + count + k] * tx;
        const bottom = grid[below + k] * (1 - tx) + grid[below + count + k] * tx;
        values[k] = top * (1 - ty) + bottom * ty;
      }
      shade(out, values, wx, wy, BAYER4[wy & 3][wx & 3] * 0.0625, roadX);
      const p = (ly * chunkW + lx) * 4;
      data[p] = out[0];
      data[p + 1] = out[1];
      data[p + 2] = out[2];
      data[p + 3] = out[3];
    }
  }
  layerCtx.putImageData(img, 0, 0);
  ctx.drawImage(layer, 0, 0);
}

function setPixel(out, color, alpha) {
  out[0] = color[0];
  out[1] = color[1];
  out[2] = color[2];
  out[3] = alpha;
}

const sampleBaseWater = (seedU32, wx, wy) => sampleWaterSignedDepth(seedU32, wx, wy, 0, Math.abs(wx - getGlobalMainRoadX(wy)));

/** Warstwa rozlanej wody. Rzeki, jeziora i most zostają takie, jakie były. */
function drawFloodLayer(ctx, x0, y0, config) {
  const seedU32 = seedToUint32(config.seed);
  const sample = (wx, wy) => [sampleFloodDepth(seedU32, wx, wy, floodLevel), sampleBaseWater(seedU32, wx, wy)];
  drawTerrainLayer(ctx, x0, y0, config, sample, (out, [flood, river], wx, wy, bayer, roadX) => {
    const depth = flood + (bayer - 0.5) * 0.05;
    const isBridge = river > -0.35 && Math.abs(wx - roadX) < ROAD_CONFIG.halfWidth;
    if (depth < 0.06 || river > 0 || isBridge) {
      setPixel(out, FLOOD_WET_TINT, FLOOD_WET_TINT[3]);
      return;
    }
    const isRipple = Math.sin(wx * 0.11 + wy * 0.3 + Math.sin(wx * 0.031 - wy * 0.017) * 4) > 0.9 &&
      bayer > 0.3 && Math.sin(wx * 0.047 + wy * 0.09) + Math.sin(wx * 0.021 - wy * 0.13) > 0.9;
    const tone = isRipple ? 0 : Math.min(3, Math.floor(depth * 2.6 + bayer) + (depth < 0.1 ? 0 : 1));
    setPixel(out, FLOOD_PALETTE[tone], Math.min(225, 128 + depth * 120));
  });
}

/** Warstwa śniegu: drogi prześwitują, rzeki i jeziora zamarzają, w polu leżą zaspy. */
function drawSnowLayer(ctx, x0, y0, config, sideRoads) {
  const seedU32 = seedToUint32(config.seed);
  const cover = SNOW_COVER[snowLevel];
  const isFrozen = snowLevel >= 2;
  const sample = (wx, wy) => {
    const dirt = Math.min(Math.abs(wy - getRanchDirtRoadY(wx)), distToSideRoads(wx, wy, sideRoads), 60);
    return [
      sampleBaseWater(seedU32, wx, wy),
      dirt,
      valueNoise2D(seedU32, wx * 0.013, wy * 0.013, 0xd3a1) * 0.65 + valueNoise2D(seedU32, wx * 0.05, wy * 0.05, 0xd3b7) * 0.35
    ];
  };
  drawTerrainLayer(ctx, x0, y0, config, sample, (out, [river, dirt, n], wx, wy, bayer, roadX) => {
    const road = Math.abs(wx - roadX);
    const isBridge = river > -0.35 && road < ROAD_CONFIG.halfWidth;
    if (river > 0 && !isBridge) {
      if (!isFrozen) {
        out[3] = 0;
        return;
      }
      const crack = Math.abs(Math.sin(wx * 0.045 + Math.sin(wy * 0.06) * 2.2) + Math.sin(wy * 0.05 - wx * 0.017)) < 0.025;
      if (n > 0.6 + bayer * 0.12) setPixel(out, SNOW_PALETTE[1], 235);
      else setPixel(out, crack ? SNOW_PALETTE[2] : ICE_PALETTE[Math.min(2, Math.floor((1 - Math.min(1, river)) * 1.6 + n * 0.8 + bayer * 0.8))], 240);
      return;
    }
    if (n + bayer * 0.12 > cover) {
      out[3] = 0;
      return;
    }
    const isDirt = dirt < ROAD_CONFIG.sideRoadHalfWidth;
    if (road < ROAD_CONFIG.halfWidth || isDirt) {
      // Koleiny i środek jezdni wystają spod śniegu, więc drogę widać z daleka
      const inRut = isDirt ? Math.abs(dirt - 3.2) < 1.3 : Math.abs(road - 7.5) < 2.4;
      setPixel(out, SNOW_PALETTE[bayer > 0.5 ? 1 : 0], inRut ? 70 : isDirt ? 150 : 138);
      return;
    }
    if (isSnowDrift(seedU32, wx, wy)) setPixel(out, SNOW_PALETTE[3], 250);
    else if (isSnowDrift(seedU32, wx, wy - 4)) setPixel(out, SNOW_DRIFT_SHADE, 240);
    else setPixel(out, SNOW_PALETTE[Math.max(0, Math.min(2, Math.floor(n * 3.4 - 0.6 + bayer)))], 226);
  });
}

/**
 * Wzniesienia: jaśniejszy szczyt, stok jasny od słońca (północny wschód) i ciemny po drugiej stronie.
 * Przerywany kontur znaczy „da się przejść”; ciągłą krawędź mają skarpy.
 */
function drawReliefLayer(ctx, x0, y0, config, scarps, colors = RELIEF_COLORS) {
  const seedU32 = seedToUint32(config.seed);
  const colOf = (x) => Math.floor(x / RELIEF.cellW);
  const rowOf = (y) => Math.floor(y / RELIEF.cellH);
  let hasHill = false;
  for (let row = rowOf(y0); row <= rowOf(y0 + config.chunkH - 1); row++) {
    for (let col = colOf(x0); col <= colOf(x0 + config.chunkW - 1); col++) hasHill = hasHill || Boolean(getHillInCell(seedU32, col, row));
  }
  if (!hasHill) return;
  const sample = (wx, wy) => {
    const h = getReliefHeight(seedU32, wx, wy);
    // Przy skarpie cały spadek robi ściana, więc teren nad nią i pod nią jest płaski
    let nearest = Infinity;
    for (const run of scarps) for (const p of run) nearest = Math.min(nearest, (p.x - wx) ** 2 + (p.y - wy) ** 2);
    const slope = Math.min(1, Math.max(0, Math.sqrt(nearest) - 30) / 60);
    return [h, (getReliefHeight(seedU32, wx + 6, wy - 6) - getReliefHeight(seedU32, wx - 6, wy + 6)) * slope, slope];
  };
  drawTerrainLayer(ctx, x0, y0, config, sample, (out, [h, rise, slope], wx, wy, bayer) => {
    if (h === 0 && rise === 0) {
      out[3] = 0;
      return;
    }
    const isContour = slope === 1 && [0.3, 0.75].some((level) => Math.abs(h - level) < 0.007) && posMod(wx + wy * 0.6, 15) < 8;
    if (isContour) {
      setPixel(out, colors.shade, 76);
      return;
    }
    const light = h * 24 - rise * 520 + (bayer - 0.5) * 16 * Math.min(1, h * 8);
    if (light >= 0) setPixel(out, colors.light, Math.min(84, light));
    else setPixel(out, colors.shade, Math.min(104, -light));
  });
}

/** Skarpy: jasna krawędź z kępami trawy, warstwy ziemi coraz ciemniejsze ku dołowi i osypane grudy u stóp. Ku końcom ściana maleje do zera. */
function drawScarps(ctx, x0, y0, seed, scarps, colors) {
  for (const run of scarps) {
    const steps = [];
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1];
      const b = run[i];
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 1.5);
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const along = i - 1 + t;
        const nx = a.nx + (b.nx - a.nx) * t;
        const ny = a.ny + (b.ny - a.ny) * t;
        const taper = getScarpTaper(along, run);
        let x = a.x + (b.x - a.x) * t;
        let y = a.y + (b.y - a.y) * t;
        const jag = Math.round(rand2D(seed, Math.floor(x / 4), Math.floor(y / 4), 0xc11f) * 3);
        const shift = (rand2D(seed, Math.floor(x / 9), Math.floor(y / 9), 0xc12f) - 0.5) * 5 * taper;
        x += nx * shift;
        y += ny * shift;
        steps.push({ x: x - x0, y: y - y0, nx: nx * 0.7, ny, wall: Math.round((SCARP_WALL + jag) * taper), jag });
      }
    }
    const paint = (from, to, color) => {
      ctx.fillStyle = color;
      for (const s of steps) {
        for (let d = from(s); d < to(s); d++) ctx.fillRect(Math.round(s.x + s.nx * d), Math.round(s.y + s.ny * d), 2, 1);
      }
    };
    ctx.save();
    // Cień jednym wypełnieniem, żeby nakładające się piksele nie ciemniały
    ctx.fillStyle = colors.shadow;
    ctx.beginPath();
    steps.forEach((s, i) => ctx[i ? 'lineTo' : 'moveTo'](Math.round(s.x + s.nx * s.wall), Math.round(s.y + s.ny * s.wall)));
    [...steps].reverse().forEach((s) => ctx.lineTo(Math.round(s.x + s.nx * s.wall - s.wall * 0.6), Math.round(s.y + s.ny * s.wall + s.wall * 0.6)));
    ctx.fill();
    ctx.restore();
    paint(() => 0, (s) => s.wall, colors.lip);
    paint((s) => 2 + (s.jag & 1), (s) => s.wall, colors.wall);
    paint((s) => Math.round(s.wall * 0.45) + (s.jag >> 1), (s) => s.wall, colors.deep);
    paint((s) => Math.round(s.wall * 0.74) - (s.jag & 1), (s) => s.wall, colors.crack);
    paint((s) => s.wall - 2, (s) => s.wall, colors.foot);
    // Wyrwy w warstwach i cienka jaśniejsza żyła, przerywana tak samo jak krawędź
    paint((s) => (s.jag === 1 ? 4 : s.wall), (s) => Math.min(s.wall - 2, 8), colors.crack);
    paint((s) => (s.jag === 2 ? Math.round(s.wall * 0.6) : s.wall), (s) => Math.min(s.wall, Math.round(s.wall * 0.6) + 1), colors.lip);
    paint(() => -1, (s) => (s.jag > 1 ? 1 : 0), colors.edge);
    for (let i = 0; i < steps.length; i += 5) {
      const s = steps[i];
      const roll = rand2D(seed, Math.round(s.x + x0), Math.round(s.y + y0), 0xc13f);
      if (s.wall < 5) continue;
      if (roll < 0.17) {
        const d = s.wall + 1 + Math.round(roll * 24);
        const x = Math.round(s.x + s.nx * d);
        const y = Math.round(s.y + s.ny * d);
        ctx.fillStyle = colors.crack;
        ctx.fillRect(x, y + 1, 3, 1);
        ctx.fillStyle = colors.clod;
        ctx.fillRect(x, y, 2, 1);
      } else if (roll > 0.62) {
        ctx.fillStyle = colors.tuft;
        ctx.fillRect(Math.round(s.x), Math.round(s.y) - 3, 1, 3);
        if (roll > 0.8) ctx.fillRect(Math.round(s.x) + 2, Math.round(s.y) - 2, 1, 2);
      }
    }
  }
}

const PROP_CONTACT_COLOR = 'rgba(0,0,0,0.26)';
export const drawPropContact = (ctx, prop) => prop.drawShadow(ctx, PROP_CONTACT_COLOR);

function drawChunkDetails({ chunkData, config, overlay, ctx, img }) {
  const { chunkW, chunkH, seed } = config;
  const { x0, y0, x1, y1 } = chunkData.bounds;
  const {
    sideRoads,
    poles,
    buildings = [],
    props = [],
    poiZones = null,
    fieldFences = [],
    shadowTrees,
    forestBushes,
  } = chunkData;

  if (overlay && typeof overlay.onImageData === 'function') {
    overlay.onImageData(img, chunkData);
  }

  ctx.putImageData(img, 0, 0);
  drawReliefLayer(ctx, x0, y0, config, chunkData.scarps ?? []);

  // Detale na asfalcie (łaty smoły i drobne spękania)
  drawRoadPatches(ctx, seed, x0, y0, chunkW, chunkH);

  // Krzaki i kamienie na organicznych miedzach między polami (z wykluczeniem podwórzy POI)
  drawMiedzaDetails(ctx, seed, x0, y0, x1, y1, sideRoads, poiZones, props);

  // Zniszczone ogrodzenia pól uprawnych z wyrwami (W2.2)
  if (fieldFences.length > 0) {
    ctx.save();
    ctx.translate(-x0, -y0);
    for (let i = 0; i < fieldFences.length; i++) {
      const f = fieldFences[i];
      if (f.broken) {
        if (f.fallenDebris) {
          const mx = Math.round((f.x1 + f.x2) * 0.5);
          const my = Math.round((f.y1 + f.y2) * 0.5);
          // Powalony słupek i złamana żerdź na ziemi (przechodnia wyrwa)
          ctx.strokeStyle = 'rgba(24, 22, 16, 0.32)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(mx - 6, my + 2);
          ctx.lineTo(mx + 6, my + 5);
          ctx.stroke();
          ctx.strokeStyle = '#6c5c46';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(mx - 6, my + 1);
          ctx.lineTo(mx + 5, my + 4);
          ctx.stroke();
          ctx.fillStyle = '#4c3e2e';
          ctx.fillRect(Math.round(f.x1) - 1, Math.round(f.y1) - 1, 2, 2);
        }
        continue;
      }
      // Cień ogrodzenia na ziemi
      ctx.strokeStyle = 'rgba(22, 20, 14, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1 + 2);
      ctx.lineTo(f.x2, f.y2 + 2);
      ctx.stroke();
      // Dwie wyblakłe drewniane żerdzie
      ctx.strokeStyle = '#62523d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1 - 1);
      ctx.lineTo(f.x2, f.y2 - 1);
      ctx.stroke();
      ctx.strokeStyle = '#847156';
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1 - 3);
      ctx.lineTo(f.x2, f.y2 - 3);
      ctx.stroke();
      // Drewniane słupki na końcach przęsła
      ctx.fillStyle = '#483b2b';
      ctx.fillRect(Math.round(f.x1) - 1, Math.round(f.y1) - 4, 2, 5);
      ctx.fillRect(Math.round(f.x2) - 1, Math.round(f.y2) - 4, 2, 5);
    }
    ctx.restore();
  }

  // Specyficzna nakładka lokacji (np. podjazd, płot, cienie wraków i budynków rancza)
  if (typeof overlay === 'function') {
    overlay(ctx, chunkData);
  } else if (overlay && typeof overlay.onCanvas === 'function') {
    overlay.onCanvas(ctx, chunkData);
  }

  // Cienie przy samej ziemi, niezależne od słońca; te długie rysuje co jakiś czas js/sunShadow.js
  ctx.save();
  ctx.translate(-x0, -y0);
  for (let i = 0; i < buildings.length; i++) {
    drawBuildingContact(ctx, buildings[i]);
  }
  for (let i = 0; i < props.length; i++) {
    drawPropContact(ctx, props[i]);
  }
  for (let i = 0; i < forestBushes.length; i++) {
    const fb = forestBushes[i];
    drawBush(ctx, fb.x, fb.y, fb.r);
  }
  for (let i = 0; i < shadowTrees.length; i++) {
    drawTreeContact(ctx, shadowTrees[i]);
  }
  ctx.restore();

  if (floodLevel > 0) drawFloodLayer(ctx, x0, y0, config);
  if (snowLevel > 0) {
    drawSnowLayer(ctx, x0, y0, config, sideRoads);
    drawReliefLayer(ctx, x0, y0, config, chunkData.scarps ?? [], RELIEF_SNOW_COLORS);
  }
  drawScarps(ctx, x0, y0, seed, chunkData.scarps ?? [], snowLevel > 0 ? SCARP_SNOW_COLORS : SCARP_COLORS);

  // Pnie na terenie; przy rodzinie gra rysuje je jeszcze raz, żeby zasłaniały postacie
  ctx.save();
  ctx.translate(-x0, -y0);
  for (const t of chunkData.trees) drawTreeTrunk(ctx, t);
  ctx.restore();

  // Słupy energetyczne i zwisające przewody (na samej górze, ciągłe przez granice chunków)
  drawPowerLinesOnChunk(ctx, poles, x0, y0);
}

let chunkSerial = 0;

export class ChunkManager {
  /**
   * @param {object} config
   * @param {(cx: number, cy: number) => object|null} [getOverlay] nakładka lokacji dla chunka (np. ranczo (0,0))
   */
  constructor(config = WORLD_CONFIG, getOverlay = null) {
    this.config = config;
    this.getOverlay = getOverlay;
    this.cache = new Map(); // key: "cx,cy" -> { canvas, cx, cy, trees, colliders, ... }
    this.pending = new Map(); // key -> zadanie renderowania przygotowywane przed wejściem w kadr
  }

  /** Zapomina zbudowany teren; kolejny odczyt tworzy go od nowa. */
  reset() {
    this.cache.clear();
    this.pending.clear();
  }

  getChunkKey(cx, cy) {
    return `${cx},${cy}`;
  }

  startJob(cx, cy) {
    const data = buildChunkData(cx, cy, this.config);
    return createChunkRenderJob(data, this.config, this.getOverlay ? this.getOverlay(cx, cy) : null);
  }

  storeJob(key, job) {
    const { chunkData: data } = job;
    const record = {
      serial: ++chunkSerial,
      canvas: finishChunkRenderJob(job),
      canopy: renderCanopy(data, this.config),
      cx: data.cx,
      cy: data.cy,
      bounds: data.bounds,
      trees: data.trees,
      buildings: data.buildings,
      props: data.props,
      colliders: data.colliders,
      poles: data.poles,
      sideRoads: data.sideRoads,
      fences: data.fieldFences,
    };
    this.pending.delete(key);
    this.cache.set(key, record);
    while (this.cache.size > this.config.cacheLimit) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    return record;
  }

  getChunkRecord(cx, cy) {
    const key = this.getChunkKey(cx, cy);
    if (this.cache.has(key)) {
      const existing = this.cache.get(key);
      this.cache.delete(key);
      this.cache.set(key, existing);
      return existing;
    }
    return this.storeJob(key, this.pending.get(key) || this.startJob(cx, cy));
  }

  /**
   * Przygotowuje teren tuż za krawędzią kadru w małych porcjach, żeby wejście na niego nie zacinało gry.
   * Wywołuj raz na klatkę; praca kończy się po `prefetchBudgetMs`.
   */
  prefetchAround(camX, camY, now = () => performance.now()) {
    const { viewW, viewH, chunkW, chunkH, prefetchMargin, prefetchBudgetMs, prefetchRows } = this.config;
    const minCx = Math.floor((camX - prefetchMargin) / chunkW);
    const maxCx = Math.floor((camX + viewW + prefetchMargin) / chunkW);
    const minCy = Math.floor((camY - prefetchMargin) / chunkH);
    const maxCy = Math.floor((camY + viewH + prefetchMargin) / chunkH);

    // Najpierw chunk najbliżej krawędzi kadru
    let bestKey = null;
    let bestCx = 0;
    let bestCy = 0;
    let bestGap = Infinity;
    const wanted = new Set();
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = this.getChunkKey(cx, cy);
        wanted.add(key);
        if (this.cache.has(key)) continue;
        const gapX = Math.max(0, cx * chunkW - (camX + viewW), camX - (cx + 1) * chunkW);
        const gapY = Math.max(0, cy * chunkH - (camY + viewH), camY - (cy + 1) * chunkH);
        const gap = Math.max(gapX, gapY);
        if (gap < bestGap) {
          bestGap = gap;
          bestKey = key;
          bestCx = cx;
          bestCy = cy;
        }
      }
    }
    for (const key of this.pending.keys()) {
      if (!wanted.has(key)) this.pending.delete(key);
    }
    if (bestKey === null) return;

    const job = this.pending.get(bestKey);
    if (!job) {
      this.pending.set(bestKey, this.startJob(bestCx, bestCy));
      return;
    }
    if (job.nextRow >= chunkH) {
      this.storeJob(bestKey, job);
      return;
    }
    const deadline = now() + prefetchBudgetMs;
    while (!stepChunkRenderJob(job, prefetchRows) && now() < deadline);
  }

  getChunk(cx, cy) {
    return this.getChunkRecord(cx, cy).canvas;
  }

  renderVisible(ctx, camX, camY) {
    const { viewW, viewH, chunkW, chunkH } = this.config;
    const minCx = Math.floor(camX / chunkW);
    const maxCx = Math.floor((camX + viewW) / chunkW);
    const minCy = Math.floor(camY / chunkH);
    const maxCy = Math.floor((camY + viewH) / chunkH);

    ctx.imageSmoothingEnabled = false;
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const chunk = this.getChunk(cx, cy);
        const drawX = Math.round(cx * chunkW - camX);
        const drawY = Math.round(cy * chunkH - camY);
        ctx.drawImage(chunk, drawX, drawY);
      }
    }
  }

  /** Rysuje korony drzew nad światem (kontekst we współrzędnych świata). */
  drawCanopy(ctx, camX, camY) {
    const { viewW, viewH, chunkW, chunkH } = this.config;
    for (let cy = Math.floor((camY - CANOPY_MARGIN) / chunkH); cy <= Math.floor((camY + viewH + CANOPY_MARGIN) / chunkH); cy++) {
      for (let cx = Math.floor((camX - CANOPY_MARGIN) / chunkW); cx <= Math.floor((camX + viewW + CANOPY_MARGIN) / chunkW); cx++) {
        const { canopy } = this.getChunkRecord(cx, cy);
        if (canopy) ctx.drawImage(canopy, cx * chunkW - CANOPY_MARGIN, cy * chunkH - CANOPY_MARGIN);
      }
    }
  }

  /** Zbiera widoczne drzewa ze wszystkich aktywnych chunków wokół kamery (z zapasem na korony). */
  getVisibleTrees(camX, camY, margin = 32) {
    const { viewW, viewH, chunkW, chunkH } = this.config;
    const minCx = Math.floor((camX - margin) / chunkW);
    const maxCx = Math.floor((camX + viewW + margin) / chunkW);
    const minCy = Math.floor((camY - margin) / chunkH);
    const maxCy = Math.floor((camY + viewH + margin) / chunkH);

    const out = [];
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const rec = this.getChunkRecord(cx, cy);
        const list = rec.trees;
        for (let i = 0; i < list.length; i++) {
          const t = list[i];
          if (
            t.x >= camX - margin &&
            t.x <= camX + viewW + margin &&
            t.y >= camY - margin &&
            t.y - t.trunkH <= camY + viewH + margin
          ) {
            out.push(t);
          }
        }
      }
    }
    return out;
  }

  /** Gotowy teren w prostokącie, dla cieni: niczego nie generuje, a `key` zmienia się, gdy teren dojdzie albo zbuduje się od nowa. */
  getCasters(x, y, w, h) {
    const casters = [...this.cache.values()].filter(({ bounds: b }) => b.x0 < x + w && b.x1 > x && b.y0 < y + h && b.y1 > y);
    return { key: casters.map((rec) => rec.serial).sort().join(), casters };
  }

  /** Zbiera widoczne budynki POI z aktywnych chunków (poza (0,0)). */
  getVisibleBuildings(camX, camY, margin = 64) {
    const { viewW, viewH, chunkW, chunkH } = this.config;
    const minCx = Math.floor((camX - margin) / chunkW);
    const maxCx = Math.floor((camX + viewW + margin) / chunkW);
    const minCy = Math.floor((camY - margin) / chunkH);
    const maxCy = Math.floor((camY + viewH + margin) / chunkH);

    const out = [];
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        if (cx === 0 && cy === 0) continue;
        const rec = this.getChunkRecord(cx, cy);
        const list = rec.buildings;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (isBuildingVisible(b, camX, camY, viewW, viewH)) {
            out.push(b);
          }
        }
      }
    }
    return out;
  }

  /** Zbiera widoczne propsy POI z aktywnych chunków (poza (0,0)). */
  /** Budynki i rekwizyty z już przygotowanych kawałków świata; niczego nie generuje, więc nie zacina gry. */
  getPreparedObjects() {
    return [...this.cache.values()].flatMap((rec) => [...rec.buildings, ...rec.props]);
  }

  getVisibleProps(camX, camY, margin = 48) {
    const { viewW, viewH, chunkW, chunkH } = this.config;
    const minCx = Math.floor((camX - margin) / chunkW);
    const maxCx = Math.floor((camX + viewW + margin) / chunkW);
    const minCy = Math.floor((camY - margin) / chunkH);
    const maxCy = Math.floor((camY + viewH + margin) / chunkH);

    const out = [];
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        if (cx === 0 && cy === 0) continue;
        const rec = this.getChunkRecord(cx, cy);
        const list = rec.props;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (
            p.x >= camX - margin &&
            p.x <= camX + viewW + margin &&
            p.y >= camY - margin &&
            p.y <= camY + viewH + margin
          ) {
            out.push(p);
          }
        }
      }
    }
    return out;
  }

  /** Zbiera kolidery (pnie drzew, słupy, budynki POI, propsy POI) z chunków w promieniu `radius` od punktu (x, y). */
  getCollidersNear(x, y, radius = 48) {
    const { chunkW, chunkH } = this.config;
    const minX = x - radius;
    const maxX = x + radius;
    const minY = y - radius;
    const maxY = y + radius;

    const minCx = Math.floor(minX / chunkW);
    const maxCx = Math.floor(maxX / chunkW);
    const minCy = Math.floor(minY / chunkH);
    const maxCy = Math.floor(maxY / chunkH);

    const out = [];
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const rec = this.getChunkRecord(cx, cy);
        const list = rec.colliders;
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          const cMaxX = c.t === 's' ? c.x1b : c.x1;
          const cMaxY = c.t === 's' ? c.y1b : c.y1;
          if (cMaxX >= minX && c.x0 <= maxX && cMaxY >= minY && c.y0 <= maxY) {
            out.push(c);
          }
        }
      }
    }
    return out;
  }

  /** Zwraca najkrótszą odległość punktu (x, y) od najbliższej drogi bocznej w danym chunku. */
  getSideRoadDistance(x, y) {
    const { chunkW, chunkH } = this.config;
    const cx = Math.floor(x / chunkW);
    const cy = Math.floor(y / chunkH);
    const rec = this.getChunkRecord(cx, cy);
    if (!rec || !rec.sideRoads || rec.sideRoads.length === 0) return Infinity;
    return distToSideRoads(x, y, rec.sideRoads);
  }

  clear() {
    this.cache.clear();
    this.pending.clear();
  }
}

// Kamera śledząca lidera rodziny (wycentrowana na 960x540).
export function updateCamera(leader, config = WORLD_CONFIG) {
  return {
    camX: Math.round(leader.x) - config.viewW / 2,
    camY: Math.round(leader.y) - config.viewH / 2,
  };
}
