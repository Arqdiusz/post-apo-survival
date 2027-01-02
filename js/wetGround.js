// wetGround.js — mokra ziemia: asfalt ciemnieje, w koleinach i zagłębieniach stają kałuże, a światło się w nich odbija.
// Zmienia tylko wygląd. Kałuże wynikają z miejsca i numeru świata, więc po powrocie leżą tam, gdzie leżały.

import { BAYER4, ROAD_CONFIG, getGlobalMainRoadX, getGlobalMainRoadSlope, getRanchDirtRoadY, getRanchDirtRoadSlope, getSideRoadsInBounds, rand2D } from './world.js';

/** Na tyle stopni dzieli się wielkość kałuż; dopiero zmiana stopnia rysuje je od nowa. */
const STAGES = 8;
const BAKES_PER_FRAME = 3;
const MARGIN = 96;
const ASPHALT_STEP = 30;
const DIRT_STEP = 34;
const GROUND_CELL = 118;
const LENGTHEN = 1.15;

const WATER = 'rgba(26,31,34,0.74)';
const MUD_RIM = 'rgba(24,20,15,0.3)';
const SKY = '172,186,198';
const SOAKED_GROUND = [156, 160, 172];

/**
 * Kałuże w prostokącie świata. `need` mówi, jak mokro musi być, żeby kałuża stanęła, a `a` i `b` to jej półosie.
 * @param {(x: number, y: number) => boolean} isWater rzeka i staw nie mają kałuż
 */
export function getPuddles(seed, { x0, y0, x1, y1 }, isWater) {
  const list = [];
  const pad = 30;
  const add = (x, y, a, b, angle, kx, ky, salt) => {
    if (x < x0 - pad || x > x1 + pad || y < y0 - pad || y > y1 + pad || isWater(x, y)) return;
    const h = (i) => rand2D(seed, kx, ky, salt + i);
    list.push({
      x: Math.round(x), y: Math.round(y), a, b, cos: Math.cos(angle), sin: Math.sin(angle),
      need: 0.2 + h(7) * 0.45, p1: h(8) * 6.28, p2: h(9) * 6.28, p3: h(10) * 6.28, seed: Math.floor(h(11) * 1000)
    });
  };

  // Szosa: koleiny i pobocza
  for (let k = Math.floor((y0 - pad) / ASPHALT_STEP); k <= Math.ceil((y1 + pad) / ASPHALT_STEP); k++) {
    for (const side of [-1, 1]) {
      const h = (i) => rand2D(seed, k, side, 300 + i);
      if (h(1) > 0.42) continue;
      const y = (k + h(2)) * ASPHALT_STEP;
      const isEdge = h(3) < 0.4;
      const x = getGlobalMainRoadX(y) + side * (isEdge ? 14.5 : 7.5 + (h(4) - 0.5) * 2);
      add(x, y, 5 + h(5) ** 2 * 11, isEdge ? 2 + h(6) * 1.5 : 1.9 + h(6) * 1.6, Math.atan2(1, getGlobalMainRoadSlope(y)), k, side, 300);
    }
  }
  // Droga gruntowa rancza i drogi boczne: dłuższe kałuże w śladach kół
  for (let k = Math.floor((x0 - pad) / DIRT_STEP); k <= Math.ceil((x1 + pad) / DIRT_STEP); k++) {
    for (const side of [-1, 1]) {
      const h = (i) => rand2D(seed, k, side, 340 + i);
      if (h(1) > 0.44) continue;
      const x = (k + h(2)) * DIRT_STEP;
      add(x, getRanchDirtRoadY(x) + side * 3.4, 4 + h(5) ** 2 * 11, 1.3 + h(6) * 1.2, Math.atan(getRanchDirtRoadSlope(x)), k, side, 340);
    }
  }
  for (const road of getSideRoadsInBounds(seed, x0, y0, x1, y1)) {
    road.segments.forEach((s, i) => {
      const length = Math.sqrt(s.lenSq);
      for (let n = 0; n < length / DIRT_STEP; n++) {
        const kx = Math.round(s.x1) + n;
        const ky = Math.round(s.y1) + i;
        const h = (j) => rand2D(seed, kx, ky, 380 + j);
        if (h(1) > 0.4) continue;
        const t = Math.min(1, ((n + h(2)) * DIRT_STEP) / length);
        const off = (h(3) < 0.5 ? -3.4 : 3.4) / length;
        add(s.x1 + s.dx * t - s.dy * off, s.y1 + s.dy * t + s.dx * off, 4 + h(5) ** 2 * 10, 1.3 + h(6) * 1.2, Math.atan2(s.dy, s.dx), kx, ky, 380);
      }
    });
  }
  // Zagłębienia w polu i na podwórzu
  for (let cy = Math.floor(y0 / GROUND_CELL) - 1; cy <= Math.floor(y1 / GROUND_CELL) + 1; cy++) {
    for (let cx = Math.floor(x0 / GROUND_CELL) - 1; cx <= Math.floor(x1 / GROUND_CELL) + 1; cx++) {
      const h = (i) => rand2D(seed, cx, cy, 420 + i);
      if (h(1) > 0.42) continue;
      const x = (cx + h(2)) * GROUND_CELL;
      const y = (cy + h(3)) * GROUND_CELL;
      if (Math.abs(x - getGlobalMainRoadX(y)) < ROAD_CONFIG.halfWidth + 16) continue;
      add(x, y, 5 + h(5) ** 2 * 12, 2.4 + h(6) * 2.8, -0.27 + (h(4) - 0.5) * 0.4, cx, cy, 420);
    }
  }
  return list;
}

/** Jak duża jest kałuża przy tej wilgotności (0 = nie ma jej). */
const getSize = (p, wetness) => (wetness <= p.need ? 0 : Math.sqrt((wetness - p.need) / (1 - p.need)) * 0.75 + 0.25);

/** Odległość punktu od środka kałuży: poniżej 1 to woda. Brzeg jest nierówny, ale gładki. */
function getReach(p, x, y, size) {
  const dx = x - p.x;
  const dy = y - p.y;
  const u = (dx * p.cos + dy * p.sin) / (p.a * LENGTHEN * size);
  const v = (-dx * p.sin + dy * p.cos) / (p.b * LENGTHEN * size);
  const d = Math.sqrt(u * u + v * v);
  if (d > 1.6) return d;
  const t = Math.atan2(v, u);
  return d / (1 + 0.2 * Math.sin(2 * t + p.p1) + 0.14 * Math.sin(3 * t + p.p2) + 0.09 * Math.sin(5 * t + p.p3));
}

/** Rysuje kolejne piksele wiersza jednym prostokątem, póki mają ten sam kolor. */
function fillRuns(c, x0, x1, y, getColor) {
  let from = x0;
  let color = getColor(x0);
  for (let x = x0 + 1; x <= x1 + 1; x++) {
    const next = x <= x1 ? getColor(x) : null;
    if (next === color) continue;
    if (color) {
      c.fillStyle = color;
      c.fillRect(from, y, x - from, 1);
    }
    from = x;
    color = next;
  }
}

const createCanvas = () => {
  const canvas = document.createElement('canvas');
  return { canvas, c: canvas.getContext('2d') };
};

const SHINE = [0.16, 0.34, 0.62, 0.85].map((a) => `rgba(${SKY},${a})`);

/** Kałuża narysowana raz na dwóch małych obrazkach: woda i to, co odbija światło. */
function bakePuddle(p, size) {
  const scale = LENGTHEN * size * 1.45;
  const rx = Math.ceil(Math.hypot(p.a * p.cos, p.b * p.sin) * scale) + 2;
  const ry = Math.ceil(Math.hypot(p.a * p.sin, p.b * p.cos) * scale) + 2;
  const sprite = { x: p.x - rx, y: p.y - ry, water: createCanvas(), shine: createCanvas() };
  for (const { canvas, c } of [sprite.water, sprite.shine]) {
    Object.assign(canvas, { width: 2 * rx + 1, height: 2 * ry + 1 });
    c.translate(-sprite.x, -sprite.y);
  }
  const row = [];
  const at = (x) => row[x - p.x + rx];
  for (let y = p.y - ry; y <= p.y + ry; y++) {
    for (let i = 0; i <= 2 * rx; i++) row[i] = getReach(p, p.x - rx + i, y, size);
    const rim = 1 + 1.6 / (Math.min(p.a, p.b) * size + 1);
    fillRuns(sprite.water.c, p.x - rx, p.x + rx, y, (x) => (at(x) < 1 ? WATER : at(x) < rim ? MUD_RIM : null));
    // Woda jest ciemna, a niebo odbija się z jednej strony: jaśniej u góry, z ditheringiem na przejściu
    fillRuns(sprite.shine.c, p.x - rx, p.x + rx, y, (x) => {
      const d = at(x);
      if (d >= 1) return null;
      const lean = ((x - p.x) * 0.25 - (y - p.y)) / (Math.max(p.b, 2) * LENGTHEN * size * 1.6 + 1);
      const level = lean * 1.5 + 1.1 + (BAYER4[y & 3][x & 3] / 16 - 0.5) * 1.1 - d * 0.5;
      return SHINE[Math.max(0, Math.min(3, Math.floor(level)))];
    });
  }
  return sprite;
}

/** Mokry asfalt: ciemny pas szosy i krótkie, poziome połyski. */
function bakeAsphalt(base, mask, seed, { x0, y0, x1, y1 }) {
  const half = ROAD_CONFIG.asphaltHalfWidth;
  const glints = { rut: [], flat: [] };
  base.fillStyle = 'rgba(16,21,28,0.34)';
  for (let y = y0; y < y1; y++) {
    const mid = getGlobalMainRoadX(y);
    if (mid < x0 - 40 || mid > x1 + 40) continue;
    const left = Math.round(mid - half + rand2D(seed, 1, y, 31) * 2);
    const right = Math.round(mid + half - rand2D(seed, 2, y, 31) * 2);
    base.fillRect(left, y, right - left, 1);
    for (let i = 0; i < 3; i++) {
      const roll = rand2D(seed, i, y, 33);
      if (roll > 0.42) continue;
      const x = left + Math.floor(rand2D(seed, i, y, 34) * (right - left - 4));
      // Wyjeżdżone koleiny są gładsze, więc błyszczą mocniej
      glints[Math.abs(Math.abs(x + 1 - mid) - 7.5) < 3.5 ? 'rut' : 'flat'].push([x, y, 1 + Math.floor(roll * 9)]);
    }
  }
  for (const [kind, alpha] of [['rut', 0.3], ['flat', 0.14]]) {
    mask.fillStyle = `rgba(${SKY},${alpha})`;
    for (const [x, y, w] of glints[kind]) mask.fillRect(x, y, w, 1);
  }
}

/** Prostokąt kadru, do którego dochodzi jakiekolwiek światło. */
function getLitBox({ flashlight, torch }, focus, lamps, viewW, viewH) {
  const spots = lamps.map(({ x, y, r }) => [x, y, r]);
  if (torch.active) spots.push([focus.x, focus.y, torch.range]);
  if (flashlight.active) {
    const half = flashlight.coneAngleRad * 0.525;
    spots.push([focus.x, focus.y, 2]);
    // Wycinek koła mieści się w kołach opisanych na jego łuku
    for (const k of [-1, -0.5, 0, 0.5, 1]) {
      const angle = flashlight.aimAngle + half * k;
      spots.push([focus.x + Math.cos(angle) * flashlight.range, focus.y + Math.sin(angle) * flashlight.range, 6]);
    }
  }
  return {
    x0: Math.max(0, Math.floor(Math.min(...spots.map(([x, , r]) => x - r)))),
    y0: Math.max(0, Math.floor(Math.min(...spots.map(([, y, r]) => y - r)))),
    x1: Math.min(viewW, Math.ceil(Math.max(...spots.map(([x, , r]) => x + r)))),
    y1: Math.min(viewH, Math.ceil(Math.max(...spots.map(([, y, r]) => y + r))))
  };
}

/**
 * Warstwa mokrej ziemi zakotwiczona w świecie, rysowana od nowa po wyjściu poza zapas albo gdy kałuże urosną lub obeschną.
 * @param {{ isWater: (x: number, y: number) => boolean }} options
 */
export function createWetGround({ isWater }) {
  const base = createCanvas();
  const mask = createCanvas(); // co odbija światło i jak mocno
  const glow = createCanvas(); // światło tej klatki przycięte do `mask`
  let key = '';
  let x0 = 0;
  let y0 = 0;
  let nearby = []; // wszystkie miejsca na kałuże w okolicy
  let puddles = []; // te, w których teraz stoi woda
  let stage = 0;
  let sprites = new Map();

  function prepare(camX, camY, viewW, viewH, wetness, seed) {
    const w = Math.ceil(viewW) + 2 * MARGIN;
    const h = Math.ceil(viewH) + 2 * MARGIN;
    const { canvas } = base;
    if (canvas.width !== w || canvas.height !== h || camX < x0 || camY < y0 || camX > x0 + 2 * MARGIN || camY > y0 + 2 * MARGIN) {
      for (const layer of [base, mask]) if (layer.canvas.width !== w || layer.canvas.height !== h) Object.assign(layer.canvas, { width: w, height: h });
      x0 = Math.floor(camX) - MARGIN;
      y0 = Math.floor(camY) - MARGIN;
      key = '';
    }
    const area = `${seed},${x0},${y0},${w},${h}`;
    const isNewArea = area !== key;
    if (isNewArea) nearby = getPuddles(seed, { x0, y0, x1: x0 + w, y1: y0 + h }, isWater);
    const wanted = Math.ceil(wetness * STAGES) / STAGES;
    // Kałuże rosną i maleją powoli, więc następny rozmiar powstaje po kilka sztuk na klatkę, bez przycięcia gry
    const isReady = wanted !== stage && (isNewArea || Math.abs(wanted - stage) > 1.5 / STAGES || bakeAhead(seed, wanted));
    if (!isNewArea && !isReady) return;
    key = area;
    if (isReady) stage = wanted;
    puddles = nearby.filter((p) => getSize(p, stage) > 0);
    for (const { c } of [base, mask]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, w, h);
      c.translate(-x0, -y0);
    }
    bakeAsphalt(base.c, mask.c, seed, { x0, y0, x1: x0 + w, y1: y0 + h });
    const ready = sprites;
    sprites = new Map(); // zostają tylko te z okolicy
    for (const p of puddles) {
      const id = getId(seed, p, stage);
      const sprite = ready.get(id) ?? bakePuddle(p, getSize(p, stage));
      sprites.set(id, sprite);
      base.c.drawImage(sprite.water.canvas, sprite.x, sprite.y);
      mask.c.drawImage(sprite.shine.canvas, sprite.x, sprite.y);
    }
  }

  const getId = (seed, p, size) => `${seed},${p.x},${p.y},${size}`;
  /** Przygotowuje kilka kałuż w następnym rozmiarze; `true`, gdy gotowe są wszystkie. */
  function bakeAhead(seed, next) {
    let left = BAKES_PER_FRAME;
    for (const p of nearby) {
      const id = getId(seed, p, next);
      const size = getSize(p, next);
      if (size === 0 || sprites.has(id)) continue;
      if (left-- === 0) return false;
      sprites.set(id, bakePuddle(p, size));
    }
    return true;
  }

  const isPuddle = (x, y) => puddles.some((p) => Math.abs(p.x - x) < 36 && Math.abs(p.y - y) < 36 && getReach(p, x, y, getSize(p, stage)) < 1);

  return {
    /** Warstwa narysuje się od nowa w następnej klatce. */
    forget() {
      key = '';
      sprites.clear();
    },

    /** Mokra ziemia pod wszystkim, co na niej stoi. `day` to jasność nieba 0..1. */
    drawGround(ctx, camX, camY, viewW, viewH, { wetness, day, rain, seed, seconds }) {
      if (wetness < 0.02) return;
      prepare(camX, camY, viewW, viewH, wetness, seed);
      const damp = Math.min(1, wetness * 2.2);
      const dx = Math.round(x0 - camX);
      const dy = Math.round(y0 - camY);
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = damp * 0.55;
      ctx.fillStyle = `rgb(${SOAKED_GROUND.join(',')})`;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = damp;
      ctx.drawImage(base.canvas, dx, dy);
      ctx.globalAlpha = damp * (0.1 + 0.48 * day);
      ctx.drawImage(mask.canvas, dx, dy);
      // Kręgi po kroplach
      if (rain > 0.02) {
        ctx.fillStyle = `rgb(${SKY})`;
        for (const p of puddles) {
          const sx = p.x - camX;
          const sy = p.y - camY;
          if (sx < -20 || sy < -20 || sx > viewW + 20 || sy > viewH + 20) continue;
          const size = getSize(p, stage);
          const drops = Math.ceil((p.a * p.b * size * size * (0.3 + rain)) / 14);
          for (let i = 0; i < drops; i++) {
            const time = seconds * 1.7 + rand2D(p.seed, i, 0, 51);
            const turn = Math.floor(time);
            const ring = Math.floor((time - turn) * 4);
            const x = Math.round(p.x + (rand2D(p.seed, i, turn, 52) - 0.5) * 2 * p.a * size);
            const y = Math.round(p.y + (rand2D(p.seed, i, turn, 53) - 0.5) * 2 * p.a * size);
            ctx.globalAlpha = (0.75 - ring * 0.18) * (0.35 + 0.65 * day);
            const dots = ring ? [[-ring, 0], [ring, 0], [0, -Math.ceil(ring / 2)], [0, Math.ceil(ring / 2)]] : [[0, 0]];
            for (const [ox, oy] of dots) if (getReach(p, x + ox, y + oy, size) < 1) ctx.fillRect(Math.round(x + ox - camX), Math.round(y + oy - camY), 1, 1);
          }
        }
      }
      ctx.restore();
    },

    /** Odbicia postaci: ciemna sylwetka do góry nogami, tylko na wodzie. Kontekst we współrzędnych świata. */
    drawReflections(ctx, people, wetness) {
      if (wetness < 0.1 || !puddles.length) return;
      ctx.fillStyle = 'rgba(12,14,17,0.72)';
      for (const { x, y, height } of people) {
        const px = Math.round(x);
        const py = Math.round(y);
        for (let row = 1; row <= height; row++) {
          const half = row > height - 3 || row < 3 ? 1 : 2; // głowa i nogi węższe niż kurtka
          for (let col = -half; col < half; col++) if (isPuddle(px + col, py + row)) ctx.fillRect(px + col, py + row, 1, 1);
        }
      }
    },

    /**
     * Światło odbite od wody i mokrego asfaltu, rysowane nad ciemnością.
     * @param {{ flashlight: object, torch: object }} light wynik `computeVisibilityLightParams`
     * @param {{ x: number, y: number }} focus kto niesie światło
     * @param {{ wetness: number, darkness: number, flash: number, lamps: {x: number, y: number, r: number}[] }} scene
     */
    drawShine(ctx, camX, camY, viewW, viewH, light, focus, { wetness, darkness, flash, lamps }) {
      const { flashlight, torch } = light;
      const isLit = darkness > 0.05 && (flashlight.active || torch.active || lamps.length > 0);
      if (wetness < 0.05 || !key || (!isLit && flash < 0.02)) return;
      const { canvas, c } = glow;
      if (canvas.width !== viewW || canvas.height !== viewH) Object.assign(canvas, { width: viewW, height: viewH });
      // Liczy się tylko prostokąt, do którego dochodzi światło; błyskawica oświetla cały kadr
      const box = flash >= 0.02 ? { x0: 0, y0: 0, x1: viewW, y1: viewH } : getLitBox(light, focus, lamps, viewW, viewH);
      const boxW = box.x1 - box.x0;
      const boxH = box.y1 - box.y0;
      if (boxW <= 0 || boxH <= 0) return;
      c.save();
      c.beginPath();
      c.rect(box.x0, box.y0, boxW, boxH);
      c.clip();
      c.clearRect(box.x0, box.y0, boxW, boxH);
      if (flash >= 0.02) {
        c.fillStyle = `rgba(206,222,244,${(0.9 * flash).toFixed(3)})`;
        c.fillRect(0, 0, viewW, viewH);
      }
      if (isLit) {
        c.globalCompositeOperation = 'lighter';
        const spread = (x, y, r, color, power) => {
          const g = c.createRadialGradient(x, y, 2, x, y, r);
          g.addColorStop(0, `rgba(${color},${(power * darkness).toFixed(3)})`);
          g.addColorStop(0.5, `rgba(${color},${(power * darkness * 0.55).toFixed(3)})`);
          g.addColorStop(1, `rgba(${color},0)`);
          c.fillStyle = g;
        };
        // Płomień odbija się słupem w stronę patrzącego
        const column = (x, y, length, color, power) => {
          const g = c.createLinearGradient(0, y, 0, y + length);
          g.addColorStop(0, `rgba(${color},${(power * darkness).toFixed(3)})`);
          g.addColorStop(1, `rgba(${color},0)`);
          c.fillStyle = g;
          for (let row = 0; row < length; row += 2) {
            const half = 2 + Math.round(1.5 * Math.sin(row * 0.9 + light.time * 5) + row * 0.06);
            c.fillRect(Math.round(x) - half, Math.round(y) + row, half * 2, 1);
          }
        };
        if (flashlight.active) {
          const half = flashlight.coneAngleRad * 0.5;
          for (const [width, power] of [[1.05, 0.5], [0.6, 0.6]]) {
            spread(focus.x, focus.y, flashlight.range, '240,232,206', power * flashlight.flicker);
            c.beginPath();
            c.moveTo(focus.x, focus.y);
            c.arc(focus.x, focus.y, flashlight.range, flashlight.aimAngle - half * width, flashlight.aimAngle + half * width);
            c.closePath();
            c.fill();
          }
        }
        if (torch.active) {
          spread(focus.x, focus.y, torch.range, '255,160,78', 0.8);
          c.fillRect(focus.x - torch.range, focus.y - torch.range, torch.range * 2, torch.range * 2);
          column(focus.x, focus.y + 1, torch.range * 0.55, '255,190,110', 0.95);
        }
        for (const lamp of lamps) {
          spread(lamp.x, lamp.y, lamp.r, '255,186,104', 0.75);
          c.fillRect(lamp.x - lamp.r, lamp.y - lamp.r, lamp.r * 2, lamp.r * 2);
          column(lamp.x, lamp.y, lamp.r * 0.6, '255,200,120', 0.8);
        }
      }
      c.globalCompositeOperation = 'destination-in';
      c.drawImage(mask.canvas, box.x0 - Math.round(x0 - camX), box.y0 - Math.round(y0 - camY), boxW, boxH, box.x0, box.y0, boxW, boxH);
      c.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, wetness * 2.2);
      ctx.drawImage(canvas, box.x0, box.y0, boxW, boxH, box.x0, box.y0, boxW, boxH);
      ctx.restore();
    }
  };
}
