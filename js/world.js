// world.js — deterministyczny, bezszwowy generator świata 2D i zarządzanie chunkami.
// Zapewnia ciągłą sieć dróg (C1 z ręcznym chunkiem (0,0)), parcelację pól dopasowaną
// do osi szosy, miedze z krzakami, klastry leśne (drzewa z js/trees.js + kolidery z js/engine.js)
// oraz LRU cache rekordów chunków z pełną kompatybilnością wsteczną.

import {
  TREE_MIN_RADIUS,
  TREE_MAX_RADIUS,
  TREE_TRUNK_RADIUS,
  createTree,
  drawBush,
  drawTreeShadow,
} from './trees.js';
import { makeCircle } from './engine.js';

export const WORLD_CONFIG = Object.freeze({
  viewW: 960,
  viewH: 540,
  chunkW: 960,
  chunkH: 540,
  seed: 'post-apo-road-trip',
  cacheLimit: 10,
});

// Parametry głównej szosy i infrastruktury (zgodne z chunkiem (0,0) w index.html)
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
  sideRoadSpacing: 1080,
  sideRoadHalfWidth: 9.5,
});

// Parametry parcelacji pól w układzie lokalnym względem drogi (u, v)
export const FIELD_CONFIG = Object.freeze({
  widthU: 320,
  depthV: 220,
  miedzaHalfW: 4.5, // łączna szerokość miedzy ~9 px
  miedzaBushStep: 28,
  roadClearanceWest: 42,
  roadClearanceEast: 46,
});

// Parametry globalnych klastrów leśnych
export const FOREST_CONFIG = Object.freeze({
  cellW: 1920,
  cellH: 1080,
  clusterChance: 0.68,
  minClusters: 1,
  maxClusters: 3,
  minRadius: 110,
  maxRadius: 310,
  treeSpacing: 22,
  shadowMargin: 28,
  roadExclusionWest: 44,
  roadExclusionEast: 48,
  sideRoadExclusion: 22,
});

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

// Palety 4 typów pól (zgaszona paleta z STYLE_GUIDE.md — zero jaskrawych zieleni)
const FIELD_PALETTES = Object.freeze({
  plowed: [
    [70, 62, 42],
    [82, 73, 49],
    [95, 84, 56],
    [108, 95, 64],
  ],
  stubble: [
    [109, 101, 65],
    [125, 114, 73],
    [141, 128, 82],
    [152, 138, 88],
  ],
  fallow: [
    [63, 66, 42],
    [77, 79, 50],
    [91, 92, 59],
    [107, 104, 68],
  ],
  meadow: [
    [74, 79, 49],
    [86, 91, 56],
    [100, 104, 66],
    [115, 114, 74],
  ],
});

const MIEDZA_PALETTE = [
  [56, 58, 37],
  [68, 70, 44],
  [82, 82, 53],
];

const STONE_COLORS = ['#6d695e', '#555248', '#837d6f'];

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

/**
 * Globalna, ciągła (klasy C2) funkcja osi głównej szosy asfaltowej.
 * Dla 0 <= worldY <= 540 zwraca dokładnie 340 + 0.4 * worldY (idealne spasowanie z chunkiem (0,0)).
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
    const meander = 88 * Math.sin(s / 960) + 34 * Math.sin(s / 380);
    return base + w * meander;
  }

  // worldY < ranchStartY (północ — lekko inne częstotliwości, brak lustrzanego odbicia)
  const s = ranchStartY - worldY;
  const base = ranchRoadX0 - ranchSlope * s;
  const w = smoothstep01(s / blendLen);
  const meander = -84 * Math.sin(s / 910) - 32 * Math.sin(s / 365) + 22 * Math.sin(s / 620);
  return base + w * meander;
}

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
    const m = 88 * Math.sin(s / 960) + 34 * Math.sin(s / 380);
    const dm = (88 / 960) * Math.cos(s / 960) + (34 / 380) * Math.cos(s / 380);
    return ranchSlope + dw * m + w * dm;
  }

  const s = ranchStartY - worldY;
  const t = s / blendLen;
  const w = smoothstep01(t);
  const dw = smoothstep01Deriv(t) / blendLen;
  const m = -84 * Math.sin(s / 910) - 32 * Math.sin(s / 365) + 22 * Math.sin(s / 620);
  const dm = (-84 / 910) * Math.cos(s / 910) - (32 / 365) * Math.cos(s / 365) + (22 / 620) * Math.cos(s / 620);
  // dx/dy = -dx/ds = -(-ranchSlope + dw*m + w*dm) = ranchSlope - (dw*m + w*dm)
  return ranchSlope - (dw * m + w * dm);
}

/** Zwraca listę deterministycznych dróg bocznych (gruntowych) przecinających dany zakres świata. */
export function getSideRoadsInBounds(seed, x0, y0, x1, y1, margin = 32) {
  const { sideRoadSpacing, sideRoadHalfWidth } = ROAD_CONFIG;
  const padY = 900;
  const firstK = Math.floor((y0 - padY) / sideRoadSpacing) - 1;
  const lastK = Math.ceil((y1 + padY) / sideRoadSpacing) + 1;
  const out = [];

  for (let k = firstK; k <= lastK; k++) {
    // Pomijamy k === 0, aby drogi boczne nie wchodziły w ręczny chunk (0,0)
    if (k === 0) continue;

    const anchorY = k * sideRoadSpacing + 220 + rand2D(seed, k, 11, 71) * 640;
    // Dodatkowe zabezpieczenie strefy buforowej wokół chunku (0,0)
    if (anchorY > -180 && anchorY < 720) continue;

    const anchorX = getGlobalMainRoadX(anchorY);
    const slope = getGlobalMainRoadSlope(anchorY);
    const invLen = 1 / Math.hypot(slope, 1);
    const tx = slope * invLen;
    const ty = invLen;

    const dir = (k & 1) === 0 ? -1 : 1;
    // Wektor prostopadły do osi szosy (w stronę dir: -1 zachód, +1 wschód)
    const nx = dir * ty;
    const ny = -dir * tx;

    const length = 540 + rand2D(seed, k, 12, 73) * 420;
    const curveAmp = (rand2D(seed, k, 13, 79) - 0.5) * 96;
    const segCount = 12;
    const points = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (let i = 0; i <= segCount; i++) {
      const t = i / segCount;
      const along = t * length;
      const bend = Math.sin(t * Math.PI) * curveAmp;
      const px = anchorX + nx * along + tx * bend;
      const py = anchorY + ny * along + ty * bend;
      points.push({ x: px, y: py });
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }

    const pad = sideRoadHalfWidth + margin;
    if (maxX + pad < x0 || minX - pad > x1 || maxY + pad < y0 || minY - pad > y1) {
      continue;
    }

    const segments = [];
    for (let i = 0; i < segCount; i++) {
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
      id: `side:${k}`,
      anchorX,
      anchorY,
      dir,
      length,
      halfWidth: sideRoadHalfWidth,
      minX: minX - pad,
      minY: minY - pad,
      maxX: maxX + pad,
      maxY: maxY + pad,
      segments,
    });
  }

  return out;
}

/** Najkrótsza odległość punktu (wx, wy) do listy dróg bocznych. */
function distToSideRoads(wx, wy, sideRoads) {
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

/** Zwraca deterministyczne metadane działki dla współrzędnych lokalnych względem drogi (u, v). */
export function getFieldInfo(seed, u, v) {
  const { widthU, depthV, miedzaHalfW } = FIELD_CONFIG;
  const row = Math.floor(v / depthV);
  const uShift = (rand2D(seed, row, 1, 211) - 0.5) * 140;
  const shiftedU = u + uShift;
  const col = Math.floor(shiftedU / widthU);

  const localU = shiftedU - col * widthU;
  const localV = v - row * depthV;
  const isMiedza =
    localU < miedzaHalfW ||
    localU > widthU - miedzaHalfW ||
    localV < miedzaHalfW ||
    localV > depthV - miedzaHalfW;

  // Typ działki (lekko preferujemy pola uprawne bliżej szosy, łąki/ugory dalej)
  const roll = rand2D(seed, col, row, 223);
  const nearRoad = Math.abs(u) < 420;
  let type;
  if (nearRoad) {
    if (roll < 0.34) type = 'plowed';
    else if (roll < 0.62) type = 'stubble';
    else if (roll < 0.82) type = 'fallow';
    else type = 'meadow';
  } else {
    if (roll < 0.24) type = 'plowed';
    else if (roll < 0.48) type = 'stubble';
    else if (roll < 0.74) type = 'fallow';
    else type = 'meadow';
  }

  const furrowAxis = rand2D(seed, col, row, 229) < 0.6 ? 0 : 1; // 0: wzdłuż szosy, 1: w poprzek
  const furrowPeriod = 6 + Math.floor(rand2D(seed, col, row, 233) * 3); // 6..8 px

  return { row, col, localU, localV, isMiedza, type, furrowAxis, furrowPeriod };
}

/** Zwraca globalne klastry leśne mogące przecinać podany prostokąt świata. */
export function getForestClustersInBounds(seed, x0, y0, x1, y1) {
  const { cellW, cellH, clusterChance, minClusters, maxClusters, minRadius, maxRadius } = FOREST_CONFIG;
  const pad = maxRadius + 32;
  const minFx = Math.floor((x0 - pad) / cellW);
  const maxFx = Math.floor((x1 + pad) / cellW);
  const minFy = Math.floor((y0 - pad) / cellH);
  const maxFy = Math.floor((y1 + pad) / cellH);
  const clusters = [];

  for (let fy = minFy; fy <= maxFy; fy++) {
    for (let fx = minFx; fx <= maxFx; fx++) {
      if (rand2D(seed, fx, fy, 401) > clusterChance) continue;
      const count = minClusters + Math.floor(rand2D(seed, fx, fy, 403) * (maxClusters - minClusters + 1));

      for (let i = 0; i < count; i++) {
        const salt = 410 + i * 17;
        const cx = (fx + 0.12 + rand2D(seed, fx, fy, salt + 1) * 0.76) * cellW;
        const cy = (fy + 0.12 + rand2D(seed, fx, fy, salt + 2) * 0.76) * cellH;
        const r = minRadius + rand2D(seed, fx, fy, salt + 3) * (maxRadius - minRadius);
        const aspect = 0.75 + rand2D(seed, fx, fy, salt + 4) * 0.5;
        const rx = r * aspect;
        const ry = r / Math.sqrt(aspect);

        if (cx + rx < x0 - 32 || cx - rx > x1 + 32 || cy + ry < y0 - 32 || cy - ry > y1 + 32) {
          continue;
        }
        clusters.push({ cx, cy, rx, ry, r });
      }
    }
  }

  return clusters;
}

/** Zwraca maksymalną intensywność (0..1) lasu w punkcie (wx, wy). */
function sampleForestDensity(wx, wy, clusters) {
  let best = 0;
  for (let i = 0; i < clusters.length; i++) {
    const cl = clusters[i];
    const nx = (wx - cl.cx) / cl.rx;
    const ny = (wy - cl.cy) / cl.ry;
    const dSq = nx * nx + ny * ny;
    if (dSq < 1) {
      const strength = 1 - Math.sqrt(dSq);
      if (strength > best) best = strength;
    }
  }
  return best;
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

function isInsideRanchChunk(wx, wy) {
  return wx >= 0 && wx < WORLD_CONFIG.chunkW && wy >= 0 && wy < WORLD_CONFIG.chunkH;
}

/**
 * Buduje deterministyczne dane logiczne chunka (drzewa, cienie brzegowe, słupy, drogi boczne, kolidery).
 * Funkcja nie wymaga DOM i może być testowana bezpośrednio w Node.js.
 */
export function buildChunkData(cx, cy, config = WORLD_CONFIG) {
  const { chunkW, chunkH, seed } = config;
  const x0 = cx * chunkW;
  const y0 = cy * chunkH;
  const x1 = x0 + chunkW;
  const y1 = y0 + chunkH;

  const sideRoads = getSideRoadsInBounds(seed, x0, y0, x1, y1, 32);
  const poles = getPowerPolesInRange(y0, y1, ROAD_CONFIG.poleSpacing + 16);
  const clusters = getForestClustersInBounds(seed, x0, y0, x1, y1);

  const trees = [];
  const shadowTrees = []; // drzewa w chunku + sąsiednie z marginesu, których cień pada na ten chunk
  const forestBushes = [];
  const colliders = [];

  // Kolidery słupów energetycznych wewnątrz chunka
  for (let i = 0; i < poles.length; i++) {
    const p = poles[i];
    if (p.x >= x0 && p.x < x1 && p.y >= y0 && p.y < y1 && !isInsideRanchChunk(p.x, p.y)) {
      colliders.push(makeCircle(p.x, p.y, ROAD_CONFIG.poleColliderR));
    }
  }

  // Generowanie drzew w klastrach leśnych na globalnej siatce z jitterem
  if (clusters.length > 0) {
    const {
      treeSpacing,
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
        const wx = Math.round((gx + 0.16 + rand2D(seed, gx, gy, 301) * 0.68) * treeSpacing);
        const wy = Math.round((gy + 0.16 + rand2D(seed, gx, gy, 302) * 0.68) * treeSpacing);

        if (wx < x0 - shadowMargin || wx >= x1 + shadowMargin || wy < y0 - shadowMargin || wy >= y1 + shadowMargin) {
          continue;
        }
        if (isInsideRanchChunk(wx, wy)) continue;

        const density = sampleForestDensity(wx, wy, clusters);
        if (density <= 0) continue;

        // Szansa pojawienia się drzewa rośnie ku środkowi klastra (naturalna krawędź lasu)
        const spawnRoll = rand2D(seed, gx, gy, 303);
        const spawnProb = 0.12 + density * 0.44;
        if (spawnRoll > spawnProb) continue;

        // Wykluczenie pasa głównej szosy, rowu i linii słupów
        const roadX = getGlobalMainRoadX(wy);
        const u = wx - roadX;
        if (u > -roadExclusionWest && u < roadExclusionEast) continue;

        // Wykluczenie dróg bocznych
        if (sideRoads.length > 0 && distToSideRoads(wx, wy, sideRoads) < sideRoadExclusion) {
          continue;
        }

        // Wykluczenie wnętrza zaoranych pól uprawnych (plowed)
        const field = getFieldInfo(seed, u, wy);
        if (field.type === 'plowed' && !field.isMiedza) continue;

        // Na samych obrzeżach klastra czasem rysujemy płaski krzak zamiast drzewa
        if (density < 0.18 && rand2D(seed, gx, gy, 304) < 0.38) {
          const br = 3 + Math.floor(rand2D(seed, gx, gy, 305) * 3); // 3..5 (< TREE_MIN_RADIUS)
          forestBushes.push({ x: wx, y: wy, r: br });
          continue;
        }

        const r = TREE_MIN_RADIUS + Math.floor(rand2D(seed, gx, gy, 306) * (TREE_MAX_RADIUS - TREE_MIN_RADIUS + 1));
        const tree = createTree(wx, wy, r);
        shadowTrees.push(tree);

        if (wx >= x0 && wx < x1 && wy >= y0 && wy < y1) {
          trees.push(tree);
          colliders.push(makeCircle(wx, wy, TREE_TRUNK_RADIUS));
        }
      }
    }
  }

  trees.sort((a, b) => a.y - b.y);

  return {
    cx,
    cy,
    bounds: { x0, y0, x1, y1 },
    sideRoads,
    poles,
    trees,
    shadowTrees,
    forestBushes,
    colliders,
  };
}

/** Ciągły, globalny szum powierzchniowy zgodny z chunkiem (0,0) w index.html. */
function surfaceNoise(wx, wy) {
  const n1 = Math.sin(wx * 0.024 + wy * 0.018) * 0.5 + 0.5;
  const n2 = Math.cos(wx * 0.062 - wy * 0.048) * 0.5 + 0.5;
  const n3 = Math.sin((wx + wy) * 0.095) * 0.5 + 0.5;
  return n1 * 0.5 + n2 * 0.32 + n3 * 0.18;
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

/** Rysuje krzaki (drawBush) i kamienie wzdłuż miedz między polami (w globalnym układzie dla bezszwowości). */
function drawMiedzaDetails(ctx, seed, x0, y0, x1, y1, sideRoads) {
  const { widthU, depthV, miedzaBushStep, roadClearanceWest, roadClearanceEast } = FIELD_CONFIG;
  const pad = 16;

  const minRow = Math.floor((y0 - pad) / depthV) - 1;
  const maxRow = Math.ceil((y1 + pad) / depthV) + 1;

  // Zakres u dla chunku (z marginesem)
  const roadTop = getGlobalMainRoadX(y0);
  const roadBot = getGlobalMainRoadX(y1);
  const minRoadX = Math.min(roadTop, roadBot);
  const maxRoadX = Math.max(roadTop, roadBot);
  const minU = x0 - maxRoadX - 180;
  const maxU = x1 - minRoadX + 180;

  ctx.save();
  ctx.translate(-x0, -y0);

  // 1. Poziome miedze (wzdłuż stałego v = row * depthV)
  for (let row = minRow; row <= maxRow; row++) {
    const wy = row * depthV;
    if (wy < y0 - pad || wy > y1 + pad) continue;
    const roadX = getGlobalMainRoadX(wy);
    const startStep = Math.floor(minU / miedzaBushStep);
    const endStep = Math.ceil(maxU / miedzaBushStep);

    for (let s = startStep; s <= endStep; s++) {
      const u = s * miedzaBushStep + (rand2D(seed, s, row, 601) - 0.5) * 10;
      if (u > -roadClearanceWest && u < roadClearanceEast) continue;

      const wx = Math.round(roadX + u);
      const jy = Math.round(wy + (rand2D(seed, s, row, 602) - 0.5) * 5);
      if (wx < x0 - pad || wx > x1 + pad || jy < y0 - pad || jy > y1 + pad) continue;
      if (isInsideRanchChunk(wx, jy)) continue;
      if (sideRoads.length > 0 && distToSideRoads(wx, jy, sideRoads) < 14) continue;

      const roll = rand2D(seed, s, row, 603);
      if (roll < 0.28) {
        const br = 3 + Math.floor(rand2D(seed, s, row, 604) * 3); // 3..5
        drawBush(ctx, wx, jy, br);
      } else if (roll < 0.42) {
        // Drobny kamień polny
        const stCol = STONE_COLORS[Math.floor(rand2D(seed, s, row, 605) * STONE_COLORS.length)];
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(wx - 1, jy + 1, 3, 2);
        ctx.fillStyle = stCol;
        ctx.fillRect(wx, jy, 2, 2);
      }
    }
  }

  // 2. Pionowe miedze (wzdłuż u + uShift = col * widthU dla każdego rzędu)
  for (let row = minRow; row <= maxRow; row++) {
    const vStart = row * depthV;
    const vEnd = vStart + depthV;
    if (vEnd < y0 - pad || vStart > y1 + pad) continue;

    const uShift = (rand2D(seed, row, 1, 211) - 0.5) * 140;
    const minCol = Math.floor((minU + uShift) / widthU) - 1;
    const maxCol = Math.ceil((maxU + uShift) / widthU) + 1;

    for (let col = minCol; col <= maxCol; col++) {
      const u = col * widthU - uShift;
      if (u > -roadClearanceWest && u < roadClearanceEast) continue;

      const steps = Math.floor(depthV / miedzaBushStep);
      for (let k = 1; k < steps; k++) {
        const wy = Math.round(vStart + k * miedzaBushStep + (rand2D(seed, col, row * 31 + k, 611) - 0.5) * 10);
        if (wy < y0 - pad || wy > y1 + pad) continue;

        const wx = Math.round(getGlobalMainRoadX(wy) + u + (rand2D(seed, col, row * 31 + k, 612) - 0.5) * 5);
        if (wx < x0 - pad || wx > x1 + pad) continue;
        if (isInsideRanchChunk(wx, wy)) continue;
        if (sideRoads.length > 0 && distToSideRoads(wx, wy, sideRoads) < 14) continue;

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

/** Rysuje słupy energetyczne i zwisające przewody (identyczny styl jak w index.html). */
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
    ctx.fillRect(px - 8, py + 3, 12, 2);
    ctx.fillStyle = '#473a2d';
    ctx.fillRect(px - 6, py - 1, 12, 2);
    ctx.fillRect(px - 1, py - 2, 2, 5);
  }

  ctx.restore();
}

/** Renderuje kompletny canvas chunka na podstawie jego danych logicznych. */
export function renderChunkCanvas(chunkData, config = WORLD_CONFIG) {
  const { chunkW, chunkH, seed } = config;
  const { x0, y0, x1, y1 } = chunkData.bounds;
  const { sideRoads, poles, shadowTrees, forestBushes } = chunkData;

  const canvas = document.createElement('canvas');
  canvas.width = chunkW;
  canvas.height = chunkH;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Nie udało się utworzyć kontekstu 2D dla chunku.');
  ctx.imageSmoothingEnabled = false;

  const img = ctx.createImageData(chunkW, chunkH);
  const data = img.data;

  // Wstępne próbkowanie osi głównej szosy dla każdej linii y (540 wywołań zamiast 518 400)
  const roadXRow = new Float64Array(chunkH);
  for (let ly = 0; ly < chunkH; ly++) {
    roadXRow[ly] = getGlobalMainRoadX(y0 + ly);
  }

  const seedU32 = seedToUint32(seed);
  const hasSideRoads = sideRoads.length > 0;
  const { halfWidth, asphaltHalfWidth, ditchOffset, ditchHalfWidth } = ROAD_CONFIG;
  const { widthU, depthV, miedzaHalfW } = FIELD_CONFIG;
  const palPlowed = FIELD_PALETTES.plowed;
  const palStubble = FIELD_PALETTES.stubble;
  const palFallow = FIELD_PALETTES.fallow;
  const palMeadow = FIELD_PALETTES.meadow;

  // Wypełnianie terenu 1:1 (z cachowaniem metadanych rzędu i kolumny działki — zero alokacji w pętli)
  let cachedRow = NaN;
  let rowUShift = 0;

  for (let ly = 0; ly < chunkH; ly++) {
    const wy = y0 + ly;
    const roadX = roadXRow[ly];
    const bayerRow = BAYER4[wy & 3];
    const rowOff = ly * chunkW;

    const row = Math.floor(wy / depthV);
    if (row !== cachedRow) {
      cachedRow = row;
      rowUShift = (rand2D(seedU32, row, 1, 211) - 0.5) * 140;
    }
    const localV = wy - row * depthV;
    const isRowMiedza = localV < miedzaHalfW || localV > depthV - miedzaHalfW;

    let cachedCol = NaN;
    let cachedNearRoad = false;
    let colType = 0; // 0: plowed, 1: stubble, 2: fallow, 3: meadow
    let colPal = palMeadow;
    let colFurrowAxis = 0;
    let colFurrowPeriod = 7;

    for (let lx = 0; lx < chunkW; lx++) {
      const wx = x0 + lx;
      const idx = (rowOff + lx) * 4;
      const bayer = bayerRow[wx & 3] * 0.0625;
      const n = surfaceNoise(wx, wy);

      const u = wx - roadX;
      const distMain = Math.abs(u);
      const distSide = hasSideRoads ? distToSideRoads(wx, wy, sideRoads) : Infinity;

      let r;
      let g;
      let b;

      if (distMain < halfWidth) {
        // Główna szosa asfaltowa + zakurzone pobocze (identyczna stylistyka jak chunk (0,0))
        const edgeW = (n - 0.5) * 2.8;
        if (distMain + edgeW > asphaltHalfWidth) {
          if (bayer > 0.45) {
            r = 124; g = 112; b = 82;
          } else {
            r = 94; g = 86; b = 62;
          }
        } else {
          const asp = 104 + Math.floor((n - 0.5) * 24 + (bayer - 0.5) * 12);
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
      } else if (distSide < ROAD_CONFIG.sideRoadHalfWidth) {
        // Droga boczna / gruntowa ze śladami kół
        const edgeW = (n - 0.5) * 2.2;
        if (distSide + edgeW > 7.8) {
          if (bayer > 0.5) {
            r = 116; g = 104; b = 72;
          } else {
            r = 86; g = 78; b = 54;
          }
        } else {
          const rut = Math.abs(distSide - 3.2) < 1.1 ? -12 : 0;
          if (bayer > 0.5) {
            r = 136 + rut; g = 118 + rut; b = 86 + rut;
          } else {
            r = 110 + rut; g = 96 + rut; b = 68 + rut;
          }
        }
      } else {
        // Rów melioracyjny po zachodniej stronie szosy (przerywany przy zjazdach)
        const distDitch = Math.abs(u - ditchOffset);
        if (distDitch < ditchHalfWidth && distSide > ROAD_CONFIG.sideRoadHalfWidth + 4) {
          if (distDitch < 1.6) {
            r = 52; g = 54; b = 36;
          } else if (u > ditchOffset && distDitch > 2.4) {
            // Lekko rozjaśniona krawędź od strony jezdni
            r = 82; g = 80; b = 52;
          } else {
            r = 68; g = 70; b = 44;
          }
        } else {
          // Parcelacja pól uprawnych i miedze w układzie (u, v)
          const shiftedU = u + rowUShift;
          const col = Math.floor(shiftedU / widthU);
          const localU = shiftedU - col * widthU;
          const isMiedza = isRowMiedza || localU < miedzaHalfW || localU > widthU - miedzaHalfW;

          if (isMiedza) {
            const mIdx = Math.min(2, Math.max(0, Math.floor((n * 0.7 + bayer * 0.45) * 3)));
            const mc = MIEDZA_PALETTE[mIdx];
            r = mc[0]; g = mc[1]; b = mc[2];
          } else {
            const nearRoad = distMain < 420;
            if (col !== cachedCol || nearRoad !== cachedNearRoad) {
              cachedCol = col;
              cachedNearRoad = nearRoad;
              const roll = rand2D(seedU32, col, row, 223);
              if (nearRoad) {
                if (roll < 0.34) { colType = 0; colPal = palPlowed; }
                else if (roll < 0.62) { colType = 1; colPal = palStubble; }
                else if (roll < 0.82) { colType = 2; colPal = palFallow; }
                else { colType = 3; colPal = palMeadow; }
              } else {
                if (roll < 0.24) { colType = 0; colPal = palPlowed; }
                else if (roll < 0.48) { colType = 1; colPal = palStubble; }
                else if (roll < 0.74) { colType = 2; colPal = palFallow; }
                else { colType = 3; colPal = palMeadow; }
              }
              if (colType === 0) {
                colFurrowAxis = rand2D(seedU32, col, row, 229) < 0.6 ? 0 : 1;
                colFurrowPeriod = 6 + Math.floor(rand2D(seedU32, col, row, 233) * 3);
              }
            }

            let shade = n * 0.56 + bayer * 0.28;
            if (colType === 0) {
              const coord = colFurrowAxis === 0 ? u : wy;
              const phase = posMod(coord, colFurrowPeriod) / colFurrowPeriod;
              shade += phase < 0.35 ? -0.26 : (phase < 0.65 ? 0.14 : 0.02);
            } else if (colType === 1) {
              const micro = ((wx * 7 + wy * 13) & 7) === 0 ? 0.16 : 0;
              shade += 0.08 + micro;
            } else if (colType === 2) {
              const clump = Math.sin(u * 0.11 + wy * 0.07) * Math.cos(u * 0.06 - wy * 0.13);
              shade += clump * 0.22;
            } else {
              const wave = Math.sin(u * 0.045 + wy * 0.032) * 0.14;
              shade += wave;
            }

            const pIdx = Math.min(3, Math.max(0, Math.floor(shade * 4)));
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

  ctx.putImageData(img, 0, 0);

  // Detale na asfalcie (łaty smoły i drobne spękania)
  drawRoadPatches(ctx, seed, x0, y0, chunkW, chunkH);

  // Krzaki i kamienie na miedzach między polami
  drawMiedzaDetails(ctx, seed, x0, y0, x1, y1, sideRoads);

  // Krzaki na obrzeżach zagajników + cienie drzew (w globalnych współrzędnych dla idealnej bezszwowości)
  ctx.save();
  ctx.translate(-x0, -y0);
  for (let i = 0; i < forestBushes.length; i++) {
    const fb = forestBushes[i];
    drawBush(ctx, fb.x, fb.y, fb.r);
  }
  for (let i = 0; i < shadowTrees.length; i++) {
    drawTreeShadow(ctx, shadowTrees[i]);
  }
  ctx.restore();

  // Słupy energetyczne i zwisające przewody
  drawPowerLinesOnChunk(ctx, poles, x0, y0);

  return canvas;
}

export class ChunkManager {
  constructor(config = WORLD_CONFIG, chunkFactory = null) {
    this.config = config;
    this.chunkFactory = chunkFactory;
    this.cache = new Map(); // key: "cx,cy" -> { canvas, cx, cy, trees, colliders, ... }
  }

  getChunkKey(cx, cy) {
    return `${cx},${cy}`;
  }

  createChunkRecord(cx, cy) {
    if (this.chunkFactory) {
      const custom = this.chunkFactory(cx, cy);
      if (custom) {
        if (custom && typeof custom === 'object' && 'canvas' in custom) {
          return {
            canvas: custom.canvas,
            cx,
            cy,
            trees: Array.isArray(custom.trees) ? custom.trees : [],
            colliders: Array.isArray(custom.colliders) ? custom.colliders : [],
          };
        }
        return {
          canvas: custom,
          cx,
          cy,
          trees: [],
          colliders: [],
        };
      }
    }

    const data = buildChunkData(cx, cy, this.config);
    const canvas = renderChunkCanvas(data, this.config);
    return {
      canvas,
      cx,
      cy,
      bounds: data.bounds,
      trees: data.trees,
      colliders: data.colliders,
      poles: data.poles,
      sideRoads: data.sideRoads,
    };
  }

  getChunkRecord(cx, cy) {
    const key = this.getChunkKey(cx, cy);
    if (this.cache.has(key)) {
      const existing = this.cache.get(key);
      this.cache.delete(key);
      this.cache.set(key, existing);
      return existing;
    }

    const record = this.createChunkRecord(cx, cy);
    this.cache.set(key, record);

    while (this.cache.size > this.config.cacheLimit) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    return record;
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

  /** Zbiera kolidery (pnie drzew, słupy) z chunków w promieniu `radius` od punktu (x, y). */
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

  clear() {
    this.cache.clear();
  }
}

// Kamera śledząca lidera rodziny (wycentrowana na 960x540).
export function updateCamera(leader, config = WORLD_CONFIG) {
  return {
    camX: Math.round(leader.x) - config.viewW / 2,
    camY: Math.round(leader.y) - config.viewH / 2,
  };
}
