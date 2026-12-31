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

/**
 * Szybkie próbkowanie siły biomu leśnego w punkcie `(wx, wy)` w zakresie `[0, 1]`.
 * Wersja z `seedU32` (bez konwersji stringa) do użycia w pętli pikselowej.
 */
export function sampleForestStrength(seedU32, wx, wy) {
  const outside = getOutsideRanchFactor(wx, wy);
  if (outside <= 0.001) return 0;

  // Duże kompleksy leśne (skala ~1500 px) + średnie zatoki i polany (~580 px)
  const macro = valueNoise2D(seedU32, wx * 0.00066, wy * 0.00066, 0x51f1);
  const mid = valueNoise2D(seedU32, wx * 0.00175, wy * 0.00175, 0x62e3);
  const clearing = valueNoise2D(seedU32, wx * 0.0042, wy * 0.0042, 0x73d7);

  let raw = macro * 0.68 + mid * 0.32;
  // Naturalne małe polany wewnątrz dużych lasów
  if (clearing > 0.76) {
    raw -= (clearing - 0.76) * 0.85;
  }
  return clamp(raw * outside, 0, 1);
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
