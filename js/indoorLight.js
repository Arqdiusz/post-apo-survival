// indoorLight.js — to, co światło robi w pokoju: cienie mebli i ludzi uciekające od latarki albo ognia, kurz w smugach,
// pokój odsłaniany po wejściu. Tylko widok; dokąd światło dochodzi, liczy js/roomLight.js.

import { rand2D } from './world.js';

/** Wysokość mebla względem światła w ręce: od 1 cień sięga aż do ściany. */
const HEIGHTS = {
  wardrobe: 1.2, fridge: 1.2, wall_unit: 1.2, bookshelf: 1.2, cupboard: 1.1, towel_shelf: 1, shop_rack: 1.2, shop_cooler: 1.2,
  tv_crt: 0.7, dresser: 0.7, stove: 0.65, sink: 0.62, bath_sink: 0.6, desk: 0.6, oilcloth_table: 0.58, chair: 0.6, armchair: 0.58,
  sofa: 0.5, toilet: 0.5, bathtub: 0.45, nightstand: 0.45, double_bed: 0.42, child_bed: 0.4, toy_chest: 0.4, coffee_table: 0.35
};
const DEFAULT_HEIGHT = 0.6;
/** Najdłuższy cień jako wielokrotność odległości od światła. */
const MAX_STRETCH = 9;
const PEOPLE_STRETCH = 2.2;
/** Płomień i żarówka nie są punktem: dwa lekko przesunięte cienie dają miękki brzeg. */
const PENUMBRA = 1.6;
const SHADOW = '5,6,9';

const DUST_PER_BEAM = 24;
const DUST_CELL = 13;

const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Otoczka wypukła, zawsze w tym samym kierunku, więc nakładające się cienie nie robią dziur ani ciemniejszych miejsc. */
function getHull(points) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return half(sorted).concat(half(sorted.reverse()));
}

/**
 * Cień prostokąta na podłodze, rzucany od światła; `null`, gdy światło stoi na tym prostokącie.
 * @param {{ x: number, y: number, w: number, h: number }} box
 * @param {{ x: number, y: number }} light
 * @param {number} stretch o ile dalej niż sam przedmiot sięga cień (1 = drugie tyle odległości)
 */
export function getCastShadow(box, light, stretch) {
  const { x, y, w, h } = box;
  if (light.x > x - 1 && light.x < x + w + 1 && light.y > y - 1 && light.y < y + h + 1) return null;
  const corners = [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  return getHull(corners.concat(corners.map((p) => ({ x: p.x + (p.x - light.x) * stretch, y: p.y + (p.y - light.y) * stretch }))));
}

export function getStretch(kind) {
  const height = HEIGHTS[kind] ?? DEFAULT_HEIGHT;
  return height >= 1 ? MAX_STRETCH : Math.min(MAX_STRETCH, height / (1 - height));
}

function tracePolygon(c, points) {
  points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.closePath();
}

/** Wszystkie cienie od jednego światła jako jedna plama. */
function castFrom(c, light, boxes, alpha) {
  for (const side of [-1, 1]) {
    c.fillStyle = `rgba(${SHADOW},${alpha.toFixed(3)})`;
    c.beginPath();
    for (const box of boxes) {
      // Przesunięcie w poprzek kierunku do przedmiotu
      const dx = box.x + box.w / 2 - light.x;
      const dy = box.y + box.h / 2 - light.y;
      const d = Math.hypot(dx, dy) || 1;
      const shadow = getCastShadow(box, { x: light.x - (dy / d) * PENUMBRA * side, y: light.y + (dx / d) * PENUMBRA * side }, box.stretch);
      if (shadow) tracePolygon(c, shadow);
    }
    c.fill();
  }
}

const boxesByFloor = new WeakMap();
/** Meble stoją na podłodze dolną częścią rysunku; górna to blat widziany z góry. */
function getFurnitureBoxes(floor) {
  if (!boxesByFloor.has(floor)) {
    boxesByFloor.set(floor, floor.furniture.map((f) => ({ x: f.x + 1, y: f.y + 1, w: f.w - 2, h: f.h - 2, roomId: f.roomId, stretch: getStretch(f.kind) })));
  }
  return boxesByFloor.get(floor);
}

/**
 * Cienie w świetle, które rodzina niesie, i w świetle pochodni na ścianach. Rysowane na podłodze, pod meblami. Układ piętra.
 * @param {{ carried: { x: number, y: number, area: object[], range: number } | null, torches: { x: number, y: number, area: object }[], strength: number }} light
 * @param {{ x: number, y: number }[]} others kto oprócz niosącego światło stoi w pokoju
 */
export function drawCastShadows(c, floor, { carried, torches, strength }, others) {
  if (strength < 0.05) return;
  const boxes = getFurnitureBoxes(floor);
  for (const torch of torches) {
    const { area } = torch;
    c.save();
    c.beginPath();
    c.rect(area.x, area.y, area.w, area.h);
    c.clip();
    castFrom(c, torch, boxes.filter((b) => b.x >= area.x - 2 && b.x < area.x + area.w && b.y >= area.y && b.y < area.y + area.h)
      .map((b) => ({ ...b, stretch: Math.min(1.1, b.stretch) })), 0.15 * strength);
    c.restore();
  }
  if (!carried) return;
  const isNear = (b) => Math.hypot(b.x + b.w / 2 - carried.x, b.y + b.h / 2 - carried.y) < carried.range + 30;
  c.save();
  c.beginPath();
  tracePolygon(c, carried.area);
  c.clip();
  castFrom(c, carried, boxes.filter(isNear), 0.4 * strength);
  // Kto stoi tuż przy świetle, zasłaniałby pół pokoju, więc jego cień jest słabszy i krótszy
  castFrom(c, carried, others.map(({ x, y }) => ({ x: x - 2, y: y - 2, w: 4, h: 3, stretch: PEOPLE_STRETCH })), 0.2 * strength);
  c.restore();
}

/** Pyłek wielkości piksela kadru, niezależnie od zbliżenia. */
function drawMote(c, x, y, size, color, alpha) {
  c.fillStyle = `rgba(${color},${alpha.toFixed(3)})`;
  c.fillRect(x, y, size, size);
}

/** Kurz w smugach z okien. `light` to wynik `getWindowLight`, `mote` bok pyłku w układzie piętra. */
export function drawBeamDust(c, floor, light, seconds, mote) {
  const color = light.color.map((v) => Math.min(255, v + 24)).join(',');
  for (const win of floor.windows) {
    const room = floor.rooms.find((r) => r.id === win.roomId);
    const top = win.floorY ?? 4;
    const length = Math.min(win.roomYMax - top, win.beamLen * light.reach);
    for (let i = 0; i < DUST_PER_BEAM; i++) {
      const h = (salt) => rand2D(7, Math.round(win.x) + i * 97, Math.round(top), salt);
      // Pyłki powoli opadają wzdłuż smugi i zataczają małe łuki
      const along = (h(1) + seconds * (0.006 + h(2) * 0.012)) % 1;
      const across = h(3) * win.w + Math.sin(seconds * (0.25 + h(4) * 0.3) + h(5) * 6.28) * 2.5;
      if (across < 0 || across > win.w) continue;
      const y = top + along * length;
      const x = win.x + across + (y - top) * light.slant;
      if (room && (x < room.x || x > room.x + room.w)) continue;
      const glint = 0.5 + 0.5 * Math.sin(seconds * (0.8 + h(6)) + h(7) * 6.28);
      const edge = Math.min(1, along * 6, (1 - along) * 6);
      drawMote(c, x, y, mote, color, Math.min(0.95, light.alpha * 3) * edge * (0.3 + 0.7 * glint * glint));
    }
  }
}

/**
 * Kurz w świetle niesionym przez rodzinę. Wisi w pokoju, więc przy ruchu światło po nim przechodzi.
 * @param {{ x: number, y: number, area: object[], flashlight: object | null, torchRange: number }} carried zasięgi w układzie piętra
 */
export function drawCarriedDust(c, { x, y, area, flashlight, torchRange }, strength, seconds, mote) {
  const reach = Math.max(flashlight ? flashlight.range : 0, torchRange);
  if (strength < 0.05 || reach <= 0) return;
  c.save();
  c.beginPath();
  tracePolygon(c, area);
  c.clip();
  for (let cy = Math.floor((y - reach) / DUST_CELL); cy <= (y + reach) / DUST_CELL; cy++) {
    for (let cx = Math.floor((x - reach) / DUST_CELL); cx <= (x + reach) / DUST_CELL; cx++) {
      const h = (salt) => rand2D(11, cx, cy, salt);
      const px = (cx + h(1)) * DUST_CELL + Math.sin(seconds * (0.2 + h(2) * 0.3) + h(3) * 6.28) * 5;
      const py = (cy + h(4)) * DUST_CELL + Math.cos(seconds * (0.17 + h(5) * 0.25) + h(6) * 6.28) * 4;
      const d = Math.hypot(px - x, py - y);
      let cold = 0;
      if (flashlight && d < flashlight.range && d > 6) {
        const turn = Math.atan2(py - y, px - x) - flashlight.aimAngle;
        const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) / (flashlight.coneAngleRad * 0.5);
        if (off < 1) cold = (1 - d / flashlight.range) * (1 - off * off) * flashlight.flicker;
      }
      const warm = d < torchRange ? (1 - d / torchRange) * 0.7 : 0;
      const power = Math.max(cold, warm);
      if (power < 0.05) continue;
      const glint = 0.5 + 0.5 * Math.sin(seconds * (0.9 + h(7)) + h(8) * 6.28);
      drawMote(c, px, py, mote, cold >= warm ? '240,236,214' : '255,206,148', Math.min(0.8, power * (0.2 + 1.1 * glint * glint) * strength));
    }
  }
  c.restore();
}

/** Po wejściu światło rozchodzi się od drzwi: najpierw widać miejsce, gdzie stoi rodzina, potem resztę domu. `shown` 0..1. */
export function drawReveal(c, floor, { x, y }, shown, darkness) {
  if (shown >= 1) return;
  const full = Math.hypot(floor.w, floor.h + floor.backWallH);
  const inner = 8 + full * shown;
  const g = c.createRadialGradient(x, y, inner * 0.55, x, y, inner + 26);
  g.addColorStop(0, `rgba(8,9,12,0)`);
  g.addColorStop(1, `rgba(8,9,12,${(darkness * Math.min(1, (1 - shown) * 2.5)).toFixed(3)})`);
  c.fillStyle = g;
  c.fillRect(-1, -floor.backWallH - 1, floor.w + 2, floor.h + floor.backWallH + floor.foundationH + 2);
}
