// worldGeo.js — deterministyczna makro-geografia świata („Gra Drogi” — W2.1).
// Jedno źródło prawdy dla:
//   - makro-biomów (Prawdziwe Lasy / Pola / Łąki),
//   - wody (meandrujące rzeki + stawy/jeziorka + brzegi),
//   - przejść przez wodę (mosty na szosie, płytkie brody na drogach bocznych).
// Czysta matematyka (zero Canvas, zero DOM, zero Math.random(), zero szwów między chunkami).

export const GEO_CONFIG = Object.freeze({
  // Bezpieczna strefa rancza startowego (0,0): wewnątrz 0..960 x 0..540 bez wody i bez gęstego lasu
  ranchMinX: 0,
  ranchMaxX: 960,
  ranchMinY: 0,
  ranchMaxY: 540,
  ranchFadeDist: 260,

  // Rzeki: pasma powtarzające się co 2200 px (pierwsze ok. 850 px na północ i ok. 1350 px na południe od rancza)
  riverPeriod: 2200,
  riverPhaseOffset: 860,
  riverSlope: 0.20,
  riverBaseHalfW: 30,
  riverBankExtra: 20,

  // Stawy / jeziorka w naturalnych obniżeniach terenu
  pondThreshold: 0.775,
  pondBankMargin: 0.045,

  // Podtopienia (najwyższy poziom): o ile woda wychodzi poza brzeg rzeki i jak nisko sięga próg jezior
  floodRiverReach: 120,
  floodPondDrop: 0.12,

  // Progi gęstego lasu
  forestEdgeStart: 0.44,
  forestCoreStart: 0.54
});

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function geoSeedToUint32(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (seed >>> 0) || 1;
  }
  const str = String(seed ?? 'post-apo-road-trip');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function gridHash01(seedU32, gx, gy, salt) {
  let h = (Math.imul(gx | 0, 374761393) + Math.imul(gy | 0, 668265263) + Math.imul(salt | 0, 1442695041) + seedU32) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(seedU32, x, y, salt) {
  const gx = Math.floor(x);
  const gy = Math.floor(y);
  const fx = x - gx;
  const fy = y - gy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const v00 = gridHash01(seedU32, gx, gy, salt);
  const v10 = gridHash01(seedU32, gx + 1, gy, salt);
  const v01 = gridHash01(seedU32, gx, gy + 1, salt);
  const v11 = gridHash01(seedU32, gx + 1, gy + 1, salt);
  const vx0 = v00 + (v10 - v00) * ux;
  const vx1 = v01 + (v11 - v01) * ux;
  return vx0 + (vx1 - vx0) * uy;
}

/**
 * Zwraca współczynnik oddalenia od rancza startowego `(0,0)` w zakresie [0, 1]:
 * `0` wewnątrz prostokąta rancza `0..960 × 0..540`, płynnie rośnie do `1` na dystansie `ranchFadeDist`.
 * Gwarantuje brak zalania rancza i brak szwów na jego 4 granicach.
 */
export function getOutsideRanchFactor(wx, wy) {
  const dx = wx < GEO_CONFIG.ranchMinX
    ? GEO_CONFIG.ranchMinX - wx
    : (wx > GEO_CONFIG.ranchMaxX ? wx - GEO_CONFIG.ranchMaxX : 0);
  const dy = wy < GEO_CONFIG.ranchMinY
    ? GEO_CONFIG.ranchMinY - wy
    : (wy > GEO_CONFIG.ranchMaxY ? wy - GEO_CONFIG.ranchMaxY : 0);
  if (dx === 0 && dy === 0) return 0;
  if (dx >= GEO_CONFIG.ranchFadeDist || dy >= GEO_CONFIG.ranchFadeDist) return 1;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return smoothstep(0, GEO_CONFIG.ranchFadeDist, dist);
}

// Lasy (`docs/FORESTS_SPEC.md`): osobne kompleksy, zagajniki i pasy śródpolne. Każda forma mieści się w swojej komórce.
export const FOREST_LAYOUT = Object.freeze({
  massif: { cellW: 5760, cellH: 3240, chance: 0.7, wobble: 150 },
  grove: { cellW: 1920, cellH: 1080, chance: 0.55 },
  belts: 2,
  edgeDepth: 24,    // tyle px od brzegu to krzewy i młode drzewa
  coreDepth: 72,    // głębiej korony są zwarte
  trailHalf: 7
});
const NO_FOREST = -400;
let roadAxis = null;

/** Oś szosy z `world.js`: las ma przy niej brzeg, a co kilkaset metrów odsuwa się i otwiera widok. */
export function setForestRoadAxis(getRoadX) {
  roadAxis = getRoadX;
}

const massifCache = new Map();
const groveCache = new Map();
let forestCacheSeed = NaN;

function makeForestShape(x, y, rx, ry, angle, salt) {
  return { x, y, rx, ry, cos: Math.cos(angle), sin: Math.sin(angle), salt };
}

function getMassifCell(seedU32, wx, wy) {
  const { cellW, cellH, chance } = FOREST_LAYOUT.massif;
  const col = Math.floor(wx / cellW);
  const row = Math.floor(wy / cellH);
  if (seedU32 !== forestCacheSeed) {
    massifCache.clear();
    groveCache.clear();
    forestCacheSeed = seedU32;
  }
  const key = (col + 32768) * 65536 + row + 32768;
  let cell = massifCache.get(key);
  if (cell) return cell;
  const roll = (salt) => gridHash01(seedU32, col, row, salt);
  const belts = [];
  for (let i = 0; i < FOREST_LAYOUT.belts; i++) {
    const at = (salt) => gridHash01(seedU32, col * 4 + i, row, salt);
    // Wzdłuż miedz albo w poprzek pól, jak prawdziwe pasy wiatrochronne
    const angle = at(0xf101) < 0.6 ? -0.27 : 1.19;
    belts.push(makeForestShape((col + 0.3 + at(0xf201) * 0.4) * cellW, (row + 0.42 + at(0xf301) * 0.16) * cellH, 700 + at(0xf401) * 480, 60 + at(0xf501) * 45, angle, i));
  }
  const massif = roll(0xf601) < chance
    ? makeForestShape((col + 0.49 + roll(0xf701) * 0.02) * cellW, (row + 0.48 + roll(0xf801) * 0.04) * cellH, 1600 + roll(0xf901) * 750, 900 + roll(0xfa01) * 370, (roll(0xfb01) - 0.5) * 0.24, roll(0xfc01) * 6)
    : null;
  cell = { massif, belts };
  massifCache.set(key, cell);
  return cell;
}

function getGrove(seedU32, wx, wy) {
  const { cellW, cellH, chance } = FOREST_LAYOUT.grove;
  const col = Math.floor(wx / cellW);
  const row = Math.floor(wy / cellH);
  const key = (col + 32768) * 65536 + row + 32768;
  if (groveCache.has(key)) return groveCache.get(key);
  const roll = (salt) => gridHash01(seedU32, col, row, salt);
  const grove = roll(0xfd01) < chance
    ? makeForestShape((col + 0.3 + roll(0xfe01) * 0.4) * cellW, (row + 0.35 + roll(0xff01) * 0.3) * cellH, 150 + roll(0x10101) * 210, 100 + roll(0x10201) * 130, roll(0x10301) * 0.8 - 0.4, 0)
    : null;
  groveCache.set(key, grove);
  return grove;
}

/** Przybliżona odległość w px od brzegu elipsy: dodatnia w środku. */
function depthInShape(shape, wx, wy) {
  const dx = wx - shape.x;
  const dy = wy - shape.y;
  const u = (dx * shape.cos + dy * shape.sin) / shape.rx;
  const v = (dy * shape.cos - dx * shape.sin) / shape.ry;
  const k = Math.sqrt(u * u + v * v);
  if (k < 0.05) return shape.ry;
  // Podział przez gradient daje równy pas brzegu także na końcach długich form
  const slope = Math.sqrt((u / shape.rx) ** 2 + (v / shape.ry) ** 2) / k;
  return Math.min(shape.ry, (1 - k) / slope);
}

/** Jak głęboko w lesie leży punkt (px od brzegu); ujemne poza lasem. Polany mają brzeg jak skraj lasu. */
export function getForestDepth(seedU32, wx, wy) {
  const { massif, belts } = getMassifCell(seedU32, wx, wy);
  let depth = NO_FOREST;
  if (massif) {
    let d = depthInShape(massif, wx, wy);
    const { wobble } = FOREST_LAYOUT.massif;
    if (d > -wobble - 60) {
      d += (valueNoise2D(seedU32, wx * 0.0036, wy * 0.0036, 0x51f1) - 0.5) * 2 * wobble;
      if (d > -90) d += (valueNoise2D(seedU32, wx * 0.019, wy * 0.019, 0x62e3) - 0.5) * 56;
      if (d > 0) d = Math.min(d, (0.8 - valueNoise2D(seedU32, wx * 0.0034, wy * 0.0034, 0x73d7)) * 900);
      depth = d;
    }
  }
  const grove = getGrove(seedU32, wx, wy);
  const small = grove ? depthInShape(grove, wx, wy) : NO_FOREST;
  let best = small;
  for (const belt of belts) {
    const d = depthInShape(belt, wx, wy);
    if (d <= best) continue;
    // Pas ma przerwy co ekran lub dwa
    const along = (wx - belt.x) * belt.cos + (wy - belt.y) * belt.sin;
    best = Math.max(best, Math.min(d, 420 - Math.abs((((along + belt.rx) % 960) + 960) % 960 - 440)));
  }
  if (best > -80) best += (valueNoise2D(seedU32, wx * 0.021, wy * 0.021, 0x84a1) - 0.5) * 60;
  depth = Math.max(depth, best);
  if (depth <= NO_FOREST) return NO_FOREST;
  if (roadAxis && depth > 0) {
    const open = smoothstep(0.4, 0.6, valueNoise2D(seedU32, 0.5, wy * 0.0013, 0xa6c5)) * 260;
    depth = Math.min(depth, Math.abs(wx - roadAxis(wy)) - 20 - open);
  }
  const outside = getOutsideRanchFactor(wx, wy);
  return outside < 1 ? depth - (1 - outside) * 500 : depth;
}

/** Czy to polana w środku dużego kompleksu: trawa zamiast pola uprawnego. */
export function isForestGlade(seedU32, wx, wy) {
  const { massif } = getMassifCell(seedU32, wx, wy);
  return Boolean(massif) && depthInShape(massif, wx, wy) > FOREST_LAYOUT.massif.wobble * 0.6 && getForestDepth(seedU32, wx, wy) < FOREST_LAYOUT.coreDepth;
}

/** Odległość od najbliższej zwierzęcej ścieżki; ścieżki przecinają duże kompleksy wzdłuż i w poprzek. */
export function getForestTrailDistance(seedU32, wx, wy) {
  const { massif } = getMassifCell(seedU32, wx, wy);
  if (!massif) return Infinity;
  const dx = wx - massif.x;
  const dy = wy - massif.y;
  const u = dx * massif.cos + dy * massif.sin;
  const v = dy * massif.cos - dx * massif.sin;
  if (Math.abs(u) > massif.rx * 1.2 || Math.abs(v) > massif.ry * 1.3) return Infinity;
  let best = Infinity;
  for (const k of [-0.4, 0.38]) {
    const slope = 0.23 * Math.cos(u * 0.0031 + massif.salt + k * 9) + 0.17 * Math.cos(u * 0.0098 + massif.salt * 2);
    const line = k * massif.ry + 74 * Math.sin(u * 0.0031 + massif.salt + k * 9) + 17 * Math.sin(u * 0.0098 + massif.salt * 2);
    best = Math.min(best, Math.abs(v - line) / Math.sqrt(1 + slope * slope));
  }
  for (const k of [-0.55, 0.02, 0.57]) {
    const slope = 0.25 * Math.cos(v * 0.0042 + massif.salt + k * 7) + 0.17 * Math.cos(v * 0.0113 + massif.salt);
    const line = k * massif.rx + 60 * Math.sin(v * 0.0042 + massif.salt + k * 7) + 15 * Math.sin(v * 0.0113 + massif.salt);
    best = Math.min(best, Math.abs(u - line) / Math.sqrt(1 + slope * slope));
  }
  return best;
}

/** Typ lasu: `pine`, `leaf`, `young`, `dry` albo `wet`. `jitter` (-0.5..0.5) rozmywa granice typów. */
export function getForestType(seedU32, wx, wy, jitter = 0) {
  if (sampleFloodDepth(seedU32, wx, wy, 3) > 0.7) return 'wet';
  const t = valueNoise2D(seedU32, wx * 0.00055, wy * 0.00055, 0x95b3) + jitter * 0.05;
  return t < 0.27 ? 'dry' : t < 0.5 ? 'pine' : t < 0.74 ? 'leaf' : 'young';
}

/**
 * Szybkie próbkowanie siły biomu leśnego w punkcie `(wx, wy)` w zakresie `[0, 1]`:
 * `forestEdgeStart` na brzegu lasu, `forestCoreStart` tam, gdzie korony się zwierają.
 */
export function sampleForestStrength(seedU32, wx, wy) {
  const depth = getForestDepth(seedU32, wx, wy);
  const { forestEdgeStart, forestCoreStart } = GEO_CONFIG;
  const perPx = (forestCoreStart - forestEdgeStart) / FOREST_LAYOUT.coreDepth;
  return clamp(forestEdgeStart + (depth <= FOREST_LAYOUT.coreDepth ? depth * perPx : forestCoreStart - forestEdgeStart + (depth - FOREST_LAYOUT.coreDepth) * 0.0008), 0, 1);
}

/**
 * Zwraca ciągłe wagi makro-biomów w punkcie `(wx, wy)`:
 * `{ forest, meadow, field, dominant }`.
 */
export function getBiomeAt(seed, wx, wy) {
  const seedU32 = typeof seed === 'number' ? (seed >>> 0) : geoSeedToUint32(seed);
  const fRaw = sampleForestStrength(seedU32, wx, wy);
  const forest = smoothstep(GEO_CONFIG.forestEdgeStart, GEO_CONFIG.forestCoreStart, fRaw);
  const meadowNoise = valueNoise2D(seedU32, wx * 0.0009, wy * 0.0009, 0x84c9);
  const meadow = (1 - forest) * smoothstep(0.58, 0.78, meadowNoise);
  const field = Math.max(0, 1 - forest - meadow);
  const dominant = forest >= 0.5 ? 'forest' : (meadow >= 0.5 ? 'meadow' : 'field');
  return { forest, meadow, field, forestRaw: fRaw, dominant };
}

// Kształt rzek zależny od seeda. Domyślny seed zachowuje dawny układ (zgodność ze starymi zapisami).
const DEFAULT_GEO_SEED_U32 = geoSeedToUint32('post-apo-road-trip');
const RIVER_ANCHOR_X = 480; // środek rancza: tu przesunięcie rzeki jest ograniczone do ±RIVER_SHIFT_MAX
const RIVER_SHIFT_MAX = 160;
let riverShapeSeed = NaN;
let riverPhase1 = 0;
let riverPhase2 = 0;
let riverShift = 0;

function riverWave(wx, phase1, phase2) {
  return Math.sin(wx * 0.00135 + 0.7 + phase1) * 190 + Math.sin(wx * 0.0034 + 2.1 + phase2) * 65;
}

function syncRiverShape(seedU32) {
  riverShapeSeed = seedU32;
  if (seedU32 === DEFAULT_GEO_SEED_U32) {
    riverPhase1 = 0;
    riverPhase2 = 0;
    riverShift = 0;
    return;
  }
  riverPhase1 = gridHash01(seedU32, 1, 0, 0xc1e1) * Math.PI * 2;
  riverPhase2 = gridHash01(seedU32, 2, 0, 0xc1e1) * Math.PI * 2;
  riverShift =
    riverWave(RIVER_ANCHOR_X, 0, 0) -
    riverWave(RIVER_ANCHOR_X, riverPhase1, riverPhase2) +
    (gridHash01(seedU32, 3, 0, 0xc1e1) * 2 - 1) * RIVER_SHIFT_MAX;
}

const lastWater = { outside: 0, riverGap: 0, widthWave: 0, pondNoise: 0 }; // składniki ostatniej próbki, dla podtopień

/**
 * Szybkie próbkowanie wody (rzeki + stawy/jeziorka) bez alokacji dla pętli pikselowej.
 * Zwraca wartość `signedDepth`:
 *   - `> 0`: woda (im większa, tym głębsza; `> 0.16` = głęboka woda nieprzechodnia),
 *   - `<= 0` i `> -1`: wilgotny brzeg / trzciny (`bankFactor = 1 + signedDepth`),
 *   - `<= -1`: suchy ląd.
 */
export function sampleWaterSignedDepth(seedU32, wx, wy, waterLevelOffset = 0, distMainRoad = Infinity) {
  const outside = getOutsideRanchFactor(wx, wy);
  lastWater.outside = outside;
  if (outside <= 0.001) return -2;

  // 1. Ciągła, meandrująca rodzina rzek
  if (seedU32 !== riverShapeSeed) syncRiverShape(seedU32);
  const meander =
    riverWave(wx, riverPhase1, riverPhase2) + riverShift +
    (valueNoise2D(seedU32, wx * 0.0009, wy * 0.0009, 0x91a7) - 0.5) * 130;

  const coord = wy + wx * GEO_CONFIG.riverSlope + meander + GEO_CONFIG.riverPhaseOffset;
  const period = GEO_CONFIG.riverPeriod;
  const mod = ((coord % period) + period) % period;
  const distToRiver = mod > period * 0.5 ? period - mod : mod;

  const widthWave = valueNoise2D(seedU32, wx * 0.0018, wy * 0.0018, 0x92b9);
  const riverHalfW = (GEO_CONFIG.riverBaseHalfW + (widthWave - 0.5) * 20 + waterLevelOffset * 14) * outside;
  const bankW = GEO_CONFIG.riverBankExtra;

  let riverVal = -2;
  if (riverHalfW > 1) {
    if (distToRiver < riverHalfW) {
      riverVal = clamp((riverHalfW - distToRiver) / Math.max(12, riverHalfW), 0.02, 1.0);
    } else if (distToRiver < riverHalfW + bankW) {
      riverVal = -((distToRiver - riverHalfW) / bankW);
    }
  }

  // 2. Stawy / jeziorka w naturalnych obniżeniach terenu — NIGDY na pasie głównej szosy (szosa omija jeziora, mosty tylko nad rzekami)
  const pondRoadClearance = Number.isFinite(distMainRoad) ? smoothstep(55, 145, distMainRoad) : 1;
  const pMacro = valueNoise2D(seedU32, wx * 0.00095, wy * 0.00095, 0xa3c5);
  const pDetail = valueNoise2D(seedU32, wx * 0.0029, wy * 0.0029, 0xb4d7);
  const rawPond = (pMacro * 0.76 + pDetail * 0.24) * outside;
  const pondNoise = rawPond * pondRoadClearance;
  lastWater.riverGap = distToRiver - riverHalfW;
  lastWater.widthWave = widthWave;
  lastWater.pondNoise = rawPond;
  const pondThresh = GEO_CONFIG.pondThreshold - waterLevelOffset * 0.07;

  let pondVal = -2;
  if (pondNoise > pondThresh) {
    pondVal = clamp((pondNoise - pondThresh) / 0.11, 0.02, 1.0);
  } else if (pondNoise > pondThresh - GEO_CONFIG.pondBankMargin) {
    pondVal = -((pondThresh - pondNoise) / GEO_CONFIG.pondBankMargin);
  }

  return riverVal > pondVal ? riverVal : pondVal;
}

/**
 * Głębokość podtopienia 0–1 w punkcie świata; `level` 1–3. Rzeki wychodzą z brzegów, jeziora zalewają też szosę.
 * W samej rzece i jeziorze zwraca 1. Teren rancza zostaje suchy.
 */
export function sampleFloodDepth(seedU32, wx, wy, level) {
  if (level <= 0) return 0;
  const base = sampleWaterSignedDepth(seedU32, wx, wy);
  if (base > 0) return 1;
  if (lastWater.outside <= 0.001) return 0;
  const rise = level / 3;
  const reach = GEO_CONFIG.floodRiverReach * rise * lastWater.outside * (0.35 + lastWater.widthWave * 1.3);
  const river = reach > 1 ? 1 - lastWater.riverGap / reach : 0;
  const drop = GEO_CONFIG.floodPondDrop * rise;
  const pond = 1 - (GEO_CONFIG.pondThreshold - lastWater.pondNoise) / drop;
  return clamp(river > pond ? river : pond, 0, 1);
}

// Łagodne wzniesienia (`docs/TERRAIN_BARRIERS_SPEC.md`, etap T1): najwyżej jedno na komórkę, zawsze całe w jej środku
export const RELIEF = Object.freeze({
  cellW: 1920,
  cellH: 1080,
  chance: 0.6,
  tries: 5,
  slopeShare: 0.55,   // część promienia, na której teren się wznosi; dalej jest płaski szczyt
  slopeMin: 0.1,      // stok to wysokość od `slopeMin` do `slopeMax`
  slopeMax: 0.9
});
const RIM_SAMPLES = 28;
const hillCache = new Map();
let hillCacheSeed = NaN;

function isHillSpotFree(seedU32, hill) {
  for (let i = 0; i < RIM_SAMPLES; i++) {
    const a = (i / RIM_SAMPLES) * Math.PI * 2;
    for (const k of [0.5, 1.1]) {
      const lx = Math.cos(a) * hill.rx * k;
      const ly = Math.sin(a) * hill.ry * k;
      const x = hill.x + lx * hill.cos - ly * hill.sin;
      const y = hill.y + lx * hill.sin + ly * hill.cos;
      if (getOutsideRanchFactor(x, y) < 1 || sampleFloodDepth(seedU32, x, y, 3) > 0) return false;
    }
  }
  return true;
}

/** Wzniesienie w komórce `(col, row)` albo `null`. Omija ranczo, wodę i tereny zalewowe. */
export function getHillInCell(seedU32, col, row) {
  if (seedU32 !== hillCacheSeed) {
    hillCache.clear();
    hillCacheSeed = seedU32;
  }
  const key = (col + 32768) * 65536 + row + 32768;
  if (hillCache.has(key)) return hillCache.get(key);
  let found = null;
  for (let i = 0; i < RELIEF.tries && !found && gridHash01(seedU32, col, row, 0xe101) < RELIEF.chance; i++) {
    const roll = (salt) => gridHash01(seedU32, col * 8 + i, row, salt);
    const angle = (roll(0xe201) - 0.5) * 0.8;
    const hill = {
      x: (col + 0.27 + roll(0xe301) * 0.46) * RELIEF.cellW,
      y: (row + 0.33 + roll(0xe401) * 0.34) * RELIEF.cellH,
      rx: 210 + roll(0xe501) * 210,
      ry: 130 + roll(0xe601) * 100,
      cos: Math.cos(angle),
      sin: Math.sin(angle)
    };
    if (isHillSpotFree(seedU32, hill)) found = hill;
  }
  hillCache.set(key, found);
  return found;
}

/** Wysokość terenu 0–1: 0 na równinie, 1 na szczycie wzniesienia. */
export function getReliefHeight(seedU32, wx, wy) {
  const hill = getHillInCell(seedU32, Math.floor(wx / RELIEF.cellW), Math.floor(wy / RELIEF.cellH));
  if (!hill) return 0;
  const dx = wx - hill.x;
  const dy = wy - hill.y;
  const u = (dx * hill.cos + dy * hill.sin) / hill.rx;
  const v = (dy * hill.cos - dx * hill.sin) / hill.ry;
  const dist = Math.sqrt(u * u + v * v);
  if (dist >= 1.1) return 0;
  const wobble = (valueNoise2D(seedU32, wx * 0.011, wy * 0.011, 0xe701) - 0.5) * 0.2; // nierówny brzeg
  return smoothstep(0, RELIEF.slopeShare, 1 - dist + wobble * Math.min(1, dist * 2));
}

// Skarpy (etap T2): urwany bok części wzniesień, zawsze po stronie cienia; reszta stoku zostaje łagodnym obejściem
export const SCARP = Object.freeze({ chance: 0.55, minLength: 320, maxLength: 560, level: 0.5, step: 20 });

/** Krawędź urwiska wzniesienia w komórce: punkty co ok. `step` px z kierunkiem w dół stoku. Bez skarpy pusta tablica. */
export function traceScarp(seedU32, col, row) {
  const hill = getHillInCell(seedU32, col, row);
  if (!hill || gridHash01(seedU32, col, row, 0xe801) >= SCARP.chance) return [];
  const rimAt = (a) => {
    let low = 0.2;
    let high = 1.1;
    for (let i = 0; i < 14; i++) {
      const k = (low + high) / 2;
      const lx = Math.cos(a) * hill.rx * k;
      const ly = Math.sin(a) * hill.ry * k;
      const h = getReliefHeight(seedU32, hill.x + lx * hill.cos - ly * hill.sin, hill.y + lx * hill.sin + ly * hill.cos);
      if (h > SCARP.level) low = k;
      else high = k;
    }
    const lx = Math.cos(a) * hill.rx * low;
    const ly = Math.sin(a) * hill.ry * low;
    return { x: hill.x + lx * hill.cos - ly * hill.sin, y: hill.y + lx * hill.sin + ly * hill.cos };
  };
  // Środek łuku między południem a zachodem, dalej w obie strony do wylosowanej długości
  const middle = Math.PI * (0.55 + gridHash01(seedU32, col, row, 0xe901) * 0.25);
  const half = (SCARP.minLength + gridHash01(seedU32, col, row, 0xea01) * (SCARP.maxLength - SCARP.minLength)) / 2;
  const walk = (dir) => {
    const out = [];
    let last = rimAt(middle);
    let length = 0;
    let gap = 0;
    for (let a = middle + dir * 0.01; length < half && Math.abs(a - middle) < Math.PI * 0.5; a += dir * 0.01) {
      const p = rimAt(a);
      gap = Math.hypot(p.x - last.x, p.y - last.y);
      if (gap < SCARP.step) continue;
      length += gap;
      last = p;
      out.push(p);
    }
    return out;
  };
  const line = [...walk(1).reverse(), rimAt(middle), ...walk(-1)];
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: p.x, y: p.y, nx: -(b.y - a.y) / len, ny: (b.x - a.x) / len };
  });
}

/** Czy to stok; płaski szczyt nie zwalnia. */
export function isOnSlope(seedU32, wx, wy) {
  const h = getReliefHeight(seedU32, wx, wy);
  return h > RELIEF.slopeMin && h < RELIEF.slopeMax;
}

/** Czy w tym miejscu nawiało zaspę (poza drogami, o tym decyduje wywołujący). */
export function isSnowDrift(seedU32, wx, wy) {
  return valueNoise2D(seedU32, wx * 0.011 + wy * 0.004, wy * 0.021, 0xd51f) > 0.72;
}

/**
 * Pełna informacja o wodzie w punkcie świata `(wx, wy)` z opcjonalnym sprawdzeniem mostu/brodu.
 *
 * @param {string|number} seed
 * @param {number} wx
 * @param {number} wy
 * @param {object} [opts]
 * @param {number} [opts.waterLevelOffset=0]
 * @param {number} [opts.distMainRoad=Infinity] odległość od osi głównej szosy (px)
 * @param {number} [opts.mainRoadHalfW=22]
 * @param {number} [opts.distDirtRoad=Infinity] odległość od drogi gruntowej/bocznej (px)
 * @param {number} [opts.dirtRoadHalfW=10]
 */
export function getWaterAt(seed, wx, wy, opts = null) {
  const seedU32 = typeof seed === 'number' ? (seed >>> 0) : geoSeedToUint32(seed);
  const waterLevelOffset = (opts && Number.isFinite(opts.waterLevelOffset)) ? opts.waterLevelOffset : 0;
  const distMain = (opts && Number.isFinite(opts.distMainRoad)) ? opts.distMainRoad : Infinity;
  const mainHalfW = (opts && Number.isFinite(opts.mainRoadHalfW)) ? opts.mainRoadHalfW : 22;
  const distDirt = (opts && Number.isFinite(opts.distDirtRoad)) ? opts.distDirtRoad : Infinity;
  const dirtHalfW = (opts && Number.isFinite(opts.dirtRoadHalfW)) ? opts.dirtRoadHalfW : 10;

  const signed = sampleWaterSignedDepth(seedU32, wx, wy, waterLevelOffset, distMain);

  const isWater = signed > 0;
  const depth = isWater ? signed : 0;
  const isBank = !isWater && signed > -1;
  const bankFactor = isBank ? clamp(1 + signed, 0, 1) : 0;

  const isBridge = (isWater || (isBank && bankFactor > 0.35)) && distMain <= mainHalfW + 3;
  // Zalana droga gruntowa jest przechodnia tylko w płytkiej wodzie (depth <= 0.28); głębiej urywa się pod wodą
  const isFord = isWater && !isBridge && distDirt <= dirtHalfW + 3 && depth <= 0.28;
  const isImpassable = isWater && !isBridge && !isFord && depth > 0.14;

  return {
    isWater,
    depth,
    isBank,
    bankFactor,
    isBridge,
    isFord,
    isImpassable
  };
}
