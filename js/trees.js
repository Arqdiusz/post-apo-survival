// trees.js — kategoryzacja zieleni: krzaki (r < 6, płaskie na terenie, bez kolizji)
// oraz drzewa (r >= 6, pień w (x, y) z kolizją r=2 px, uniesiona korona i Y-sorting po t.y).
// Renderowanie 1:1 pixel art (całkowite piksele, bez gładkich elips, deterministyczne z (x, y, r)).

export const TREE_MIN_RADIUS = 6;       // próg rozróżnienia: r < 6 krzak, r >= 6 drzewo
export const TREE_MAX_RADIUS = 10;      // maks. losowany promień korony (4 + 0..6)
export const TREE_TRUNK_RADIUS = 2;     // promień kolizji pnia w punkcie (x, y) (px)
export const TREE_TRUNK_H_MIN = 5;      // min. wysokość uniesienia korony (px)
export const TREE_TRUNK_H_MAX = 7;      // maks. wysokość uniesienia korony (px)
export const TREE_CULL_MARGIN = 18;     // zapas poza ekranem przy odrzucaniu niewidocznych drzew (px)

const TREE_TYPE_BROADLEAF = 0;          // rozłożyste liściaste (dąb/klon)
const TREE_TYPE_DRIED = 1;              // podsuszone / jesienno-postapo liściaste
const TREE_TYPE_CONIFER = 2;            // iglaste / sosna

const BUSH_SHADOW_COLOR = 'rgba(0,0,0,0.22)';
const BUSH_PALETTES = [
  { dark: '#2b3420', mid: '#3f4d2d', light: '#56663d' }, // wyblakła oliwka
  { dark: '#312e1f', mid: '#47422a', light: '#5f5737' }, // podsuszony krzak
];
const BUSH_SHADOW_DX = -2;
const BUSH_SHADOW_DY = 1;
const BUSH_RY_SCALE = 0.74;

const TREE_SHADOW_COLOR = 'rgba(0,0,0,0.34)';
const TRUNK_SHADE = '#2b2018';
const TRUNK_DARK = '#3b2d22';
const TRUNK_MID = '#544030';
const TRUNK_LIGHT = '#69523e';
const TRUNK_WIDE_THRESHOLD = 8;
const TRUNK_ROOT_THRESHOLD = 7;
const TRUNK_DOUBLE_ROOT_THRESHOLD = 9;

// Palety koron dopasowane do STYLE_GUIDE.md (wyblakłe zielenie, oliwki, przykurzone brązy)
const CROWN_PALETTES = [
  // Typ 0: rozłożyste liściaste (dąb/klon)
  ['#212919', '#2c3621', '#3d4b2c', '#52623a', '#637346'],
  // Typ 1: podsuszone / post-apo liściaste (indeks 5 = ciemne gałęzie w prześwitach)
  ['#2c281c', '#3e3a25', '#554d2f', '#6c603a', '#7e6e44', '#33271d'],
  // Typ 2: iglaste / sosna
  ['#192219', '#243123', '#31422d', '#43563a', '#516546'],
];

// Śnieg na koronie: podmienia dwa najjaśniejsze kolory liści
const SNOWY_CROWN = new Map(CROWN_PALETTES.flatMap((p) => [[p[2], '#87938f'], [p[3], '#b3bdbe'], [p[4], '#dadfdd']]));
let isSnowOnTrees = false;

export function setSnowOnTrees(isOn) {
  isSnowOnTrees = isOn;
}

const CROWN_RY_SCALE = 0.7;
const SHADOW_TRUNK_DX = 1.0;
const SHADOW_TRUNK_DY = 0.45;
const SHADOW_CROWN_DX = 0.45;
const SHADOW_CROWN_DY = 0.2;
const SHADOW_RY_SCALE = 0.64;

const CHAR_BODY_MID_OFFSET_Y = 4;

/** Deterministyczny generator PRNG (Mulberry32) zasilany wyłącznie z (x, y, r). */
function createSeededRng(x, y, r) {
  let s = (Math.imul(Math.round(x) | 0, 374761393)
    ^ Math.imul(Math.round(y) | 0, 668265263)
    ^ Math.imul(Math.round(r * 10) | 0, 2147483647)) >>> 0;
  if (s === 0) s = 0x6d2b79f5;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministyczny szum pikselowy w zakresie [0, 1) dla danej współrzędnej lokalnej. */
function pixelNoise(px, py, seed) {
  let h = (Math.imul(px | 0, 374761393)
    ^ Math.imul(py | 0, 668265263)
    ^ Math.imul(seed | 0, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Najkrótsza różnica kątowa w radianach [0, PI]. */
function angularDiff(a, b) {
  let d = Math.abs(a - b) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return d;
}

/** Generuje 5–7 asymetrycznych kęp liści dla drzew liściastych (Typ 0 i 1). */
function generateBroadleafLobes(r, dried, rng) {
  const count = 5 + Math.floor(rng() * 3); // 5..7 kęp
  const lobes = [];

  // Kępa centralna z lekkim przesunięciem
  const coreScale = dried ? (0.48 + rng() * 0.1) : (0.54 + rng() * 0.1);
  lobes.push({
    dx: (rng() - 0.5) * 1.4,
    dy: (rng() - 0.5) * 1.0,
    rx: Math.max(2.2, r * coreScale),
    ry: Math.max(1.7, r * coreScale * CROWN_RY_SCALE),
  });

  // Kępy obwodowe o nieregularnych kątach i promieniach
  const ringCount = count - 1;
  const baseAngle = rng() * Math.PI * 2;
  for (let i = 0; i < ringCount; i++) {
    const angle = baseAngle + (i / ringCount) * Math.PI * 2 + (rng() - 0.5) * 0.55;
    const dist = r * (dried ? (0.42 + rng() * 0.24) : (0.36 + rng() * 0.22));
    const radScale = dried ? (0.34 + rng() * 0.16) : (0.38 + rng() * 0.17);
    const rx = Math.max(2.0, r * radScale);
    const ry = Math.max(1.5, rx * (CROWN_RY_SCALE + (rng() - 0.5) * 0.12));
    lobes.push({
      dx: Math.cos(angle) * dist,
      dy: Math.sin(angle) * dist * CROWN_RY_SCALE,
      rx,
      ry,
    });
  }

  return lobes;
}

/** Generuje gałęzie/kępy dla drzewa iglastego (Typ 2 — sosna). */
function generateConiferLobes(r, rng) {
  const armCount = 5 + Math.floor(rng() * 3); // 5..7 promienistych gałęzi
  const baseAngle = rng() * Math.PI * 2;
  const arms = [];

  for (let i = 0; i < armCount; i++) {
    const angle = baseAngle + (i / armCount) * Math.PI * 2 + (rng() - 0.5) * 0.34;
    const len = r * (0.82 + rng() * 0.22);
    const halfWidth = (Math.PI / armCount) * (0.88 + rng() * 0.28);
    arms.push({ angle, len, halfWidth });
  }

  // Zestaw kęp pomocniczych dla spójnego cienia
  const lobes = [
    { dx: 0, dy: 0, rx: r * 0.58, ry: r * 0.58 * CROWN_RY_SCALE },
  ];
  for (let i = 0; i < Math.min(3, armCount); i++) {
    const arm = arms[(i * 2) % armCount];
    lobes.push({
      dx: Math.cos(arm.angle) * arm.len * 0.45,
      dy: Math.sin(arm.angle) * arm.len * 0.45 * CROWN_RY_SCALE,
      rx: Math.max(2.0, r * 0.42),
      ry: Math.max(1.5, r * 0.42 * CROWN_RY_SCALE),
    });
  }

  return { arms, lobes };
}

/** Kompresuje 2D siatkę indeksów palety do warstw poziomych odcinków (RLE) — zero nakładania przy alpha < 1. */
function compileGridToLayers(grid, width, height, halfW, halfH, palette) {
  const layers = palette.map((color) => ({ color, runs: [] }));

  for (let gy = 0; gy < height; gy++) {
    const dy = gy - halfH;
    const rowOff = gy * width;
    let gx = 0;
    while (gx < width) {
      const val = grid[rowOff + gx];
      if (val === 0) {
        gx++;
        continue;
      }
      const startX = gx;
      while (gx < width && grid[rowOff + gx] === val) {
        gx++;
      }
      layers[val - 1].runs.push(startX - halfW, dy, gx - startX);
    }
  }

  return layers.filter((layer) => layer.runs.length > 0);
}

/** Rasteryzuje koronę liściastą (Typ 0 lub Typ 1) na pikselową siatkę 1:1. */
function buildBroadleafCrownLayers(r, lobes, dried, noiseSeed, palette) {
  const halfW = Math.ceil(r * 1.25) + 2;
  const halfH = Math.ceil(r * CROWN_RY_SCALE * 1.25) + 2;
  const width = halfW * 2 + 1;
  const height = halfH * 2 + 1;
  const grid = new Uint8Array(width * height);

  // 1. Wypełnienie kęp i wyliczenie cieniowania (światło z prawo-góry, cień w lewo-dół)
  for (let gy = 1; gy < height - 1; gy++) {
    const py = gy - halfH;
    for (let gx = 1; gx < width - 1; gx++) {
      const px = gx - halfW;

      let bestDist = 99;
      let bestLobe = null;
      let coverCount = 0;

      for (let i = 0; i < lobes.length; i++) {
        const l = lobes[i];
        const nx = (px - l.dx) / l.rx;
        const ny = (py - l.dy) / l.ry;
        const d = Math.sqrt(nx * nx + ny * ny);
        if (d <= 1.0) {
          coverCount++;
          if (d < bestDist) {
            bestDist = d;
            bestLobe = l;
          }
        }
      }

      if (!bestLobe) continue;

      const n = pixelNoise(px, py, noiseSeed);
      // Globalne światło z prawo-góry + lokalna wypukłość każdej kępy
      const globalLight = (px * 0.62 - py * 0.92) / Math.max(4, r);
      const localLight = ((px - bestLobe.dx) * 0.55 - (py - bestLobe.dy) * 0.85) / Math.max(2, bestLobe.rx);
      const rimShade = bestDist > 0.84 ? -0.22 : 0;
      const cleftShade = (coverCount === 1 && bestDist > 0.78 && py > 0) ? -0.18 : 0;
      const score = globalLight * 0.62 + localLight * 0.42 + rimShade + cleftShade + (n - 0.5) * 0.34;

      let colorIdx;
      if (score < -0.34) {
        colorIdx = 1; // deep
      } else if (score < -0.02) {
        colorIdx = 2; // dark
      } else if (score < 0.38) {
        colorIdx = 3; // mid
      } else if (score < 0.74) {
        colorIdx = 4; // light
      } else {
        colorIdx = n > 0.38 ? 5 : 4; // drobne plamki światła
      }

      grid[gy * width + gx] = colorIdx;
    }
  }

  // 2. Dla podsuszonych drzew (Typ 1): drobne prześwity ciemnych gałęzi i lekko postrzępione wnętrze
  if (dried) {
    const branchColorIdx = 6; // '#33271d'
    for (let i = 1; i < Math.min(4, lobes.length); i++) {
      const l = lobes[i];
      const steps = Math.max(2, Math.round(Math.hypot(l.dx, l.dy)));
      for (let s = 1; s < steps; s++) {
        const bx = Math.round((l.dx * s) / steps);
        const by = Math.round((l.dy * s) / steps) + 1;
        const gx = bx + halfW;
        const gy = by + halfH;
        if (gx > 1 && gx < width - 2 && gy > 1 && gy < height - 2) {
          const idx = gy * width + gx;
          if (grid[idx] > 0 && pixelNoise(bx + 17, by - 9, noiseSeed) < 0.38) {
            grid[idx] = branchColorIdx;
          }
        }
      }
    }

    // Drobne 1 px prześwity na większych podsuszonych koronach
    if (r >= 7) {
      for (let gy = 2; gy < height - 2; gy++) {
        for (let gx = 2; gx < width - 2; gx++) {
          const idx = gy * width + gx;
          if (grid[idx] === 0 || grid[idx] === branchColorIdx) continue;
          const allNeighborsFilled = grid[idx - 1] > 0 && grid[idx + 1] > 0
            && grid[idx - width] > 0 && grid[idx + width] > 0;
          if (allNeighborsFilled && pixelNoise(gx * 3, gy * 5, noiseSeed + 71) < 0.065) {
            grid[idx] = pixelNoise(gx, gy, noiseSeed + 13) < 0.5 ? branchColorIdx : 0;
          }
        }
      }
    }
  }

  // 3. Rozbicie gładkiego obrysu — pojedyncze odstające piksele listowia na krawędzi (zawsze styczne z koroną)
  const snapshot = new Uint8Array(grid);
  const strayChance = dried ? 0.16 : 0.13;
  for (let gy = 1; gy < height - 1; gy++) {
    const py = gy - halfH;
    for (let gx = 1; gx < width - 1; gx++) {
      const idx = gy * width + gx;
      if (snapshot[idx] !== 0) continue;

      const neighbors = (snapshot[idx - 1] > 0 ? 1 : 0)
        + (snapshot[idx + 1] > 0 ? 1 : 0)
        + (snapshot[idx - width] > 0 ? 1 : 0)
        + (snapshot[idx + width] > 0 ? 1 : 0);

      if (neighbors === 2 || (neighbors === 1 && pixelNoise(gx + 5, gy + 11, noiseSeed) < 0.45)) {
        const n = pixelNoise(gx + 31, gy - 19, noiseSeed + 97);
        if (n < strayChance) {
          const px = gx - halfW;
          const litSide = px * 0.6 - py * 0.9;
          grid[idx] = litSide > 1.2 ? 4 : (litSide > -1.0 ? 3 : 2);
        }
      }
    }
  }

  return compileGridToLayers(grid, width, height, halfW, halfH, palette);
}

/** Rasteryzuje koronę iglastą (Typ 2 — sosna) o ząbkowanym, gwiaździstym zarysie z góry (~80°). */
function buildConiferCrownLayers(r, arms, noiseSeed, palette) {
  const halfW = Math.ceil(r * 1.15) + 2;
  const halfH = Math.ceil(r * CROWN_RY_SCALE * 1.15) + 2;
  const width = halfW * 2 + 1;
  const height = halfH * 2 + 1;
  const grid = new Uint8Array(width * height);

  const apexX = 0.6;
  const apexY = -0.8;

  for (let gy = 1; gy < height - 1; gy++) {
    const py = gy - halfH;
    for (let gx = 1; gx < width - 1; gx++) {
      const px = gx - halfW;
      const ey = py / CROWN_RY_SCALE;
      const rad = Math.sqrt(px * px + ey * ey);
      const ang = Math.atan2(ey, px);

      // Ząbkowany obrys z promienistych gałęzi + zwarty rdzeń
      let boundR = r * 0.48;
      let armTipFactor = 0;
      for (let i = 0; i < arms.length; i++) {
        const arm = arms[i];
        const diff = angularDiff(ang, arm.angle);
        if (diff < arm.halfWidth) {
          const t = 1 - diff / arm.halfWidth;
          const armR = r * 0.38 + (arm.len - r * 0.38) * (t * t * 0.35 + t * 0.65);
          if (armR > boundR) {
            boundR = armR;
            armTipFactor = t;
          }
        }
      }

      // Druga, drobniejsza warstwa gałęzi przesunięta fazowo
      const subWave = Math.cos(ang * arms.length + 1.1) * 0.5 + 0.5;
      boundR = Math.max(boundR, r * (0.58 + subWave * 0.18));

      if (rad > boundR) continue;

      const n = pixelNoise(px, py, noiseSeed);
      const apexDx = px - apexX;
      const apexDy = (py - apexY) / CROWN_RY_SCALE;
      const apexDist = Math.sqrt(apexDx * apexDx + apexDy * apexDy) / Math.max(4, r);
      const sunDir = (px * 0.65 - py * 0.9) / Math.max(4, r);
      // Ciemniejszy spód + rozjaśniony czubek i górno-prawe końcówki gałęzi
      const score = (1 - apexDist) * 0.58 + sunDir * 0.52 + armTipFactor * 0.16 + (n - 0.5) * 0.32;

      let colorIdx;
      if (score < 0.18) {
        colorIdx = 1; // deep
      } else if (score < 0.45) {
        colorIdx = 2; // dark
      } else if (score < 0.76) {
        colorIdx = 3; // mid
      } else if (score < 1.05) {
        colorIdx = 4; // light
      } else {
        colorIdx = 5; // jasny czubek iglaka
      }

      grid[gy * width + gx] = colorIdx;
    }
  }

  // Pojedyncze 1 px iglaste końcówki gałęzi — zawsze styczne z koroną (zero oderwanych pikseli)
  for (let i = 0; i < arms.length; i++) {
    const arm = arms[i];
    const cosA = Math.cos(arm.angle);
    const sinA = Math.sin(arm.angle) * CROWN_RY_SCALE;
    for (let dist = arm.len + 0.3; dist >= r * 0.5; dist -= 0.7) {
      const tipX = Math.round(cosA * dist);
      const tipY = Math.round(sinA * dist);
      const gx = tipX + halfW;
      const gy = tipY + halfH;
      if (gx < 1 || gx >= width - 1 || gy < 1 || gy >= height - 1) continue;
      const idx = gy * width + gx;
      if (grid[idx] !== 0) break;
      const touching = grid[idx - 1] > 0 || grid[idx + 1] > 0
        || grid[idx - width] > 0 || grid[idx + width] > 0;
      if (touching) {
        grid[idx] = (tipX * 0.6 - tipY * 0.9 > 0.5) ? 3 : 2;
        break;
      }
    }
  }

  return compileGridToLayers(grid, width, height, halfW, halfH, palette);
}

/** Tworzy obiekt drzewa z deterministycznym typem korony (0..2), kępami liści i wysokością pnia (5..7 px). */
export function createTree(x, y, r, forcedVariant = null) {
  const span = Math.max(1, TREE_MAX_RADIUS - TREE_MIN_RADIUS);
  const tNorm = Math.max(0, Math.min(1, (r - TREE_MIN_RADIUS) / span));
  const trunkH = TREE_TRUNK_H_MIN + Math.round(tNorm * (TREE_TRUNK_H_MAX - TREE_TRUNK_H_MIN) + Math.max(0, r - TREE_MAX_RADIUS) * 0.5);

  const rng = createSeededRng(x, y, r);
  const noiseSeed = Math.floor(rng() * 0x7fffffff);

  // Deterministyczny wybór typu korony: ~45% liściaste, ~30% podsuszone, ~25% iglaste
  const typeRoll = rng();
  let variant;
  if (typeRoll < 0.45) {
    variant = TREE_TYPE_BROADLEAF;
  } else if (typeRoll < 0.75) {
    variant = TREE_TYPE_DRIED;
  } else {
    variant = TREE_TYPE_CONIFER;
  }

  if (forcedVariant !== null) variant = forcedVariant;

  const palette = CROWN_PALETTES[variant];
  let lobes;
  let crownLayers;

  if (variant === TREE_TYPE_CONIFER) {
    const conifer = generateConiferLobes(r, rng);
    lobes = conifer.lobes;
    crownLayers = buildConiferCrownLayers(r, conifer.arms, noiseSeed, palette);
  } else {
    const dried = variant === TREE_TYPE_DRIED;
    lobes = generateBroadleafLobes(r, dried, rng);
    crownLayers = buildBroadleafCrownLayers(r, lobes, dried, noiseSeed, palette);
  }

  // Deterministyczna strona lekkiego rozszerzenia korzenia u podstawy pnia (-1 lub +1)
  const rootSide = rng() < 0.5 ? -1 : 1;

  return { x, y, r, trunkH, variant, lobes, crownLayers, rootSide };
}

// Drzewa leśne: korony z małego zestawu gotowych sprite'ów, więc gęsty las liczy i rysuje się szybko
const FOREST_CROWN_SHAPES = 7;
export const TREE_VARIANT = Object.freeze({ broadleaf: TREE_TYPE_BROADLEAF, dried: TREE_TYPE_DRIED, conifer: TREE_TYPE_CONIFER });
const crownTemplates = new Map();
const crownSprites = new Map();

function getCrownTemplate(variant, r, shape) {
  const key = variant * 10000 + r * 100 + shape;
  if (!crownTemplates.has(key)) crownTemplates.set(key, createTree(shape * 37 + 5, variant * 91 + 11, r, variant));
  return crownTemplates.get(key);
}

/** Drzewo leśne: `shade` od 0 (na skraju) do 2 (w ciemnym wnętrzu lasu). */
export function createForestTree(x, y, r, variant, shapeRoll, shade) {
  const shape = Math.floor(shapeRoll * FOREST_CROWN_SHAPES);
  const { trunkH, lobes, crownLayers, rootSide } = getCrownTemplate(variant, r, shape);
  return { x, y, r, trunkH, variant, lobes, crownLayers, rootSide, shape, shade, baked: true };
}

const SHADE_FACTOR = [1, 0.86, 0.72];
function shadeColor(hex, shade) {
  const n = parseInt(hex.slice(1), 16);
  const f = SHADE_FACTOR[shade];
  return `rgb(${Math.round((n >> 16) * f)},${Math.round(((n >> 8) & 255) * f)},${Math.round((n & 255) * f)})`;
}

/** Rysuje koronę drzewa leśnego gotowym obrazkiem (do bufora koron chunka). */
export function drawForestCrown(c, t) {
  const key = `${t.variant}|${t.r}|${t.shape}|${t.shade}|${isSnowOnTrees}`;
  let sprite = crownSprites.get(key);
  if (!sprite) {
    const half = Math.ceil(t.r * 1.25) + 4;
    const canvas = document.createElement('canvas');
    canvas.width = half * 2 + 1;
    canvas.height = half * 2 + 1;
    const g = canvas.getContext('2d');
    for (const { color, runs } of t.crownLayers) {
      g.fillStyle = shadeColor((isSnowOnTrees && SNOWY_CROWN.get(color)) || color, t.shade);
      for (let j = 0; j < runs.length; j += 3) g.fillRect(half + runs[j], half + runs[j + 1], runs[j + 2], 1);
    }
    sprite = { canvas, half };
    crownSprites.set(key, sprite);
  }
  c.drawImage(sprite.canvas, Math.round(t.x) - sprite.half, Math.round(t.y - t.trunkH) - sprite.half);
}

/** Krzak (r < 6) — 3–4 deterministyczne pikselowe kępki z cieniem i drobnym rozjaśnieniem, bez elips. */
export function drawBush(c, x, y, r) {
  const ox = Math.round(x);
  const oy = Math.round(y);
  const rng = createSeededRng(ox, oy, r);
  const noiseSeed = Math.floor(rng() * 0x7fffffff);
  const palette = BUSH_PALETTES[rng() < 0.65 ? 0 : 1];

  const clusterCount = r >= 5 ? 4 : 3;
  const clusters = [];
  const baseAngle = rng() * Math.PI * 2;
  for (let i = 0; i < clusterCount; i++) {
    const angle = baseAngle + (i / clusterCount) * Math.PI * 2 + (rng() - 0.5) * 0.65;
    const dist = i === 0 ? r * 0.16 : r * (0.34 + rng() * 0.24);
    const crx = Math.max(1.4, r * (0.44 + rng() * 0.18));
    const cry = Math.max(1.2, crx * BUSH_RY_SCALE);
    clusters.push({
      dx: Math.cos(angle) * dist,
      dy: Math.sin(angle) * dist * BUSH_RY_SCALE,
      rx: crx,
      ry: cry,
    });
  }

  const halfW = Math.ceil(r * 1.2) + 2;
  const halfH = Math.ceil(r * BUSH_RY_SCALE * 1.2) + 2;
  const width = halfW * 2 + 1;
  const height = halfH * 2 + 1;
  const grid = new Uint8Array(width * height);

  // Rasteryzacja kęp krzaka
  for (let gy = 1; gy < height - 1; gy++) {
    const py = gy - halfH;
    for (let gx = 1; gx < width - 1; gx++) {
      const px = gx - halfW;
      let hit = false;
      for (let i = 0; i < clusters.length; i++) {
        const cl = clusters[i];
        const nx = (px - cl.dx) / cl.rx;
        const ny = (py - cl.dy) / cl.ry;
        if (nx * nx + ny * ny <= 1.0) {
          hit = true;
          break;
        }
      }
      if (!hit) continue;

      const n = pixelNoise(px, py, noiseSeed);
      const light = (px * 0.6 - py * 0.9) / Math.max(2, r) + (n - 0.5) * 0.35;
      grid[gy * width + gx] = light < -0.15 ? 1 : 2;
    }
  }

  // 1–2 piksele rozjaśnienia po stronie słońca (prawo-góra)
  let highlightsLeft = r >= 5 ? 2 : 1;
  for (let gy = 1; gy < height - 1 && highlightsLeft > 0; gy++) {
    const py = gy - halfH;
    for (let gx = width - 2; gx >= 1 && highlightsLeft > 0; gx--) {
      const px = gx - halfW;
      const idx = gy * width + gx;
      if (grid[idx] === 2 && px >= 0 && py <= 0) {
        grid[idx] = 3;
        highlightsLeft--;
      }
    }
  }

  // 1. Płaski, rozbity cień krzaka przesunięty w lewo-dół (bez nakładania alfa)
  c.fillStyle = BUSH_SHADOW_COLOR;
  for (let gy = 0; gy < height; gy++) {
    const sy = oy + (gy - halfH) + BUSH_SHADOW_DY;
    const rowOff = gy * width;
    let gx = 0;
    while (gx < width) {
      if (grid[rowOff + gx] === 0) {
        gx++;
        continue;
      }
      const startX = gx;
      while (gx < width && grid[rowOff + gx] > 0) gx++;
      c.fillRect(ox + (startX - halfW) + BUSH_SHADOW_DX, sy, gx - startX, 1);
    }
  }

  // 2. Pikselowe kępki krzaka (dark -> mid -> light)
  const colors = [palette.dark, palette.mid, palette.light];
  for (let ci = 1; ci <= 3; ci++) {
    c.fillStyle = colors[ci - 1];
    for (let gy = 0; gy < height; gy++) {
      const py = oy + (gy - halfH);
      const rowOff = gy * width;
      let gx = 0;
      while (gx < width) {
        if (grid[rowOff + gx] !== ci) {
          gx++;
          continue;
        }
        const startX = gx;
        while (gx < width && grid[rowOff + gx] === ci) gx++;
        c.fillRect(ox + (startX - halfW), py, gx - startX, 1);
      }
    }
  }
}

/** Cień drzewa (r >= 6) — lekko rozbity cień z 2–3 plam dopasowanych do korony + smuga pnia w lewo-dół. */
export function drawTreeShadow(c, t) {
  const { x, y, r, trunkH } = t;
  const ox = Math.round(x);
  const oy = Math.round(y);
  const dx = trunkH * SHADOW_TRUNK_DX + r * SHADOW_CROWN_DX;
  const dy = trunkH * SHADOW_TRUNK_DY + r * SHADOW_CROWN_DY;
  const sx = Math.round(ox - dx);
  const sy = Math.round(oy + dy);

  // Wybierz 3 reprezentatywne plamy cienia z kęp korony (lub fallback jeśli brak lobes)
  const blobs = [];
  if (t.lobes && t.lobes.length > 0) {
    const step = Math.max(1, Math.floor(t.lobes.length / 3));
    for (let i = 0; i < t.lobes.length && blobs.length < 3; i += step) {
      const l = t.lobes[i];
      blobs.push({
        dx: l.dx * 1.02 - l.dy * 0.25,
        dy: l.dy * 0.88 + l.dx * 0.14,
        rx: Math.max(2.5, l.rx * 1.15),
        ry: Math.max(1.8, l.ry * 0.96),
      });
    }
  } else {
    blobs.push({ dx: 0, dy: 0, rx: r * 1.0, ry: r * SHADOW_RY_SCALE });
  }

  // Złóż plamy w jednolitą maskę pikselową (bez brzydkich podwójnych nakładek alfa)
  const halfW = Math.ceil(r * 1.35) + 2;
  const halfH = Math.ceil(r * SHADOW_RY_SCALE * 1.35) + 2;
  const width = halfW * 2 + 1;
  const height = halfH * 2 + 1;
  const mask = new Uint8Array(width * height);

  for (let gy = 0; gy < height; gy++) {
    const py = gy - halfH;
    for (let gx = 0; gx < width; gx++) {
      const px = gx - halfW;
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        const nx = (px - b.dx) / b.rx;
        const ny = (py - b.dy) / b.ry;
        if (nx * nx + ny * ny <= 1.0) {
          mask[gy * width + gx] = 1;
          break;
        }
      }
    }
  }

  c.fillStyle = TREE_SHADOW_COLOR;

  // Rysowanie plam cienia korony w pełnych pikselach
  for (let gy = 0; gy < height; gy++) {
    const py = sy + (gy - halfH);
    const rowOff = gy * width;
    let gx = 0;
    while (gx < width) {
      if (mask[rowOff + gx] === 0) {
        gx++;
        continue;
      }
      const startX = gx;
      while (gx < width && mask[rowOff + gx] === 1) gx++;
      c.fillRect(sx + (startX - halfW), py, gx - startX, 1);
    }
  }

  // Smuga cienia pnia z (ox, oy) w stronę cienia korony (tylko piksele spoza maski korony)
  const steps = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
  for (let s = 0; s <= steps; s++) {
    const px = Math.round(ox - (dx * s) / steps);
    const py = Math.round(oy + (dy * s) / steps);
    const gx = px - sx + halfW;
    const gy = py - sy + halfH;
    const insideCrownShadow = gx >= 0 && gx < width && gy >= 0 && gy < height && mask[gy * width + gx] === 1;
    if (!insideCrownShadow) {
      c.fillRect(px, py, 2, 1);
    }
  }
}

/** Pień drzewa łączący podstawę (x, y) z uniesioną koroną (x, y - trunkH), z delikatnym korzeniem u ziemi. */
export function drawTreeTrunk(c, t) {
  const ox = Math.round(t.x);
  const oy = Math.round(t.y);
  const { r, trunkH } = t;
  const cy = oy - trunkH;
  const wide = r >= TRUNK_WIDE_THRESHOLD;
  const tw = wide ? 3 : 2;
  const tx = ox - Math.floor(tw / 2);

  // Główny korpus pnia (lewa strona ciemniejsza, prawa rozjaśniona słońcem)
  c.fillStyle = TRUNK_DARK;
  c.fillRect(tx, cy, tw, trunkH + 1);

  c.fillStyle = TRUNK_MID;
  c.fillRect(tx + (wide ? 1 : 0), cy + 1, wide ? 2 : 1, trunkH);

  c.fillStyle = TRUNK_LIGHT;
  c.fillRect(tx + tw - 1, cy + 1, 1, Math.max(1, trunkH - 1));

  // Cień pod samą koroną na górze pnia
  c.fillStyle = TRUNK_SHADE;
  c.fillRect(tx, cy, tw, 1);

  // Lekkie 1 px rozszerzenie korzenia przy ziemi dla większych drzew
  if (r >= TRUNK_DOUBLE_ROOT_THRESHOLD) {
    c.fillStyle = TRUNK_DARK;
    c.fillRect(tx - 1, oy, 1, 1);
    c.fillStyle = TRUNK_MID;
    c.fillRect(tx + tw, oy, 1, 1);
  } else if (r >= TRUNK_ROOT_THRESHOLD) {
    const rootSide = t.rootSide ?? -1;
    if (rootSide < 0) {
      c.fillStyle = TRUNK_DARK;
      c.fillRect(tx - 1, oy, 1, 1);
    } else {
      c.fillStyle = TRUNK_MID;
      c.fillRect(tx + tw, oy, 1, 1);
    }
  }
}

/** Uniesiona korona drzewa w (x, y - trunkH); obsługuje prześwitywanie (alpha < 1) bez nakładania warstw. */
export function drawTreeCrown(c, t, alpha = 1) {
  const ox = Math.round(t.x);
  const oy = Math.round(t.y - t.trunkH);
  const layers = t.crownLayers;

  // Fallback gdyby przekazano surowy obiekt drzewa bez createTree()
  if (!layers) {
    const built = createTree(t.x, t.y, t.r);
    t.variant = built.variant;
    t.lobes = built.lobes;
    t.crownLayers = built.crownLayers;
    t.rootSide = built.rootSide;
  }

  const translucent = alpha < 1;
  if (translucent) {
    c.save();
    c.globalAlpha = alpha;
  }

  const activeLayers = t.crownLayers;
  for (let i = 0; i < activeLayers.length; i++) {
    const layer = activeLayers[i];
    c.fillStyle = (isSnowOnTrees && SNOWY_CROWN.get(layer.color)) || layer.color;
    const runs = layer.runs;
    for (let j = 0; j < runs.length; j += 3) {
      c.fillRect(ox + runs[j], oy + runs[j + 1], runs[j + 2], 1);
    }
  }

  if (translucent) {
    c.restore();
  }
}

/** Drzewo (pień + uniesiona korona) — zachowane dla kompatybilności wstecznej. */
export function drawTree(c, t) {
  drawTreeTrunk(c, t);
  drawTreeCrown(c, t, 1);
}

/** Sprawdza, czy punkt (px, py) lub tułów/głowa postaci (px, py - 4) znajduje się pod koroną drzewa. */
export function isUnderTreeCrown(t, px, py) {
  const rx = t.r;
  const ry = t.r * CROWN_RY_SCALE;
  if (rx <= 0 || ry <= 0) return false;
  const cx = t.x;
  const cy = t.y - t.trunkH;
  const nx = (px - cx) / rx;
  const nxSq = nx * nx;
  if (nxSq > 1) return false;

  const nyFoot = (py - cy) / ry;
  if (nxSq + nyFoot * nyFoot <= 1) return true;

  const nyBody = (py - CHAR_BODY_MID_OFFSET_Y - cy) / ry;
  return nxSq + nyBody * nyBody <= 1;
}

/** Czy drzewo (pień + uniesiona korona) może być widoczne w oknie kamery. */
export function isTreeVisible(t, camX, camY, viewW, viewH) {
  const m = t.r + TREE_CULL_MARGIN;
  return t.x > camX - m && t.x < camX + viewW + m && t.y > camY - m && t.y - t.trunkH < camY + viewH + m;
}
