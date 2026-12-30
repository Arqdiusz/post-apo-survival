// ranchProps.js — obiekty 3D podwórza i poboczy Rancza (wraki, traktor, maszyna, skrzynie)
// wydzielone do Y-sortingu (osobny cień i bryła + kolidery OBB) oraz ogrodzenie Rancza
// z otwartą bramą wjazdową od szosy i tylną bramą na pola.
// Separacja odpowiedzialności:
// - State/Data + Logic: createRanchProps(), createRanchFence()
// - View:               prop.drawShadow(ctx), prop.draw(ctx), fence.draw(ctx) (wyłącznie odczyt danych)

const PROP_SOUTH_FOOT_BUFFER = 1; // bufor stóp (px) na południowej krawędzi OBB, by postać nie wchodziła na bryłę
const ROTATED_PROP_SORT_Y_OFFSET = 3;

const SHADOW_WRECK = 'rgba(0,0,0,0.48)';
const SHADOW_TRACTOR = 'rgba(0,0,0,0.45)';
const SHADOW_PROP = 'rgba(0,0,0,0.42)';
const SHADOW_FENCE = 'rgba(0,0,0,0.32)';

const WRECK_FRAME = '#29201b';
const WRECK_GLASS = '#1f2529';
const TRACTOR_TIRE = '#24221e';
const TRACTOR_BODY = '#8a3c29';
const TRACTOR_HOOD = '#b0563f';
const MACHINERY_BASE = '#5c4b3c';
const MACHINERY_RUST = '#753f2c';
const CRATE_HIGHLIGHT = 'rgba(255,240,200,0.16)';

const FENCE_RAIL_COLOR = '#63503b';
const FENCE_POST_BODY = '#3d3023';
const FENCE_POST_CAP = '#876d53';
const GATE_POST_BODY = '#33271c';
const GATE_POST_CAP = '#967b5e';
const FENCE_POST_STEP = 11;
const FENCE_COLLIDER_HALF = 1.2;

// Margines ogrodzenia od osi szosy (połowa asfaltu 20 px + pobocze >= 28 px; 29 px daje bezpieczny zapas)
const FENCE_ROAD_CLEARANCE = 29;
const WEST_GATE_WIDTH = 30;
const EAST_GATE_WIDTH = 26;

/** Tworzy kolider OBB w układzie świata z prostokąta lokalnego obiektu. */
function makeObb(x, y, angle, l0x, l0y, l1x, l1y) {
  const hw = (l1x - l0x) / 2;
  const hh = (l1y - l0y) / 2;
  const ox = (l0x + l1x) / 2;
  const oy = (l0y + l1y) / 2;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const cx = x + ox * ca - oy * sa;
  const cy = y + ox * sa + oy * ca;
  const ex = Math.abs(hw * ca) + Math.abs(hh * sa);
  const ey = Math.abs(hw * sa) + Math.abs(hh * ca);
  return { t: 'o', cx, cy, hw, hh, ca, sa, x0: cx - ex, y0: cy - ey, x1: cx + ex, y1: cy + ey };
}

/** Tworzy kolider odcinkowy dla przęsła płotu. */
function makeSegmentCollider(x1, y1, x2, y2, half) {
  return {
    t: 's',
    x1,
    y1,
    x2,
    y2,
    half,
    x0: Math.min(x1, x2) - half,
    y0: Math.min(y1, y2) - half,
    x1b: Math.max(x1, x2) + half,
    y1b: Math.max(y1, y2) + half
  };
}

/** Tworzy obiekt wraku samochodu gotowy do Y-sortingu. */
function createWreckProp(id, x, y, angle, color) {
  return {
    id,
    kind: 'wreck',
    x,
    y,
    sortY: y + ROTATED_PROP_SORT_Y_OFFSET,
    collider: makeObb(x, y, angle, -9, -5, 9, 4 + PROP_SOUTH_FOOT_BUFFER),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = SHADOW_WRECK;
      c.fillRect(-9, -3, 19, 10);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = WRECK_FRAME;
      c.fillRect(-9, -5, 18, 9);
      c.fillStyle = color;
      c.fillRect(-8, -4, 16, 7);
      c.fillStyle = WRECK_GLASS;
      c.fillRect(-3, -3, 4, 5);
      c.fillRect(3, -3, 2, 5);
      c.restore();
    }
  };
}

/** Tworzy obiekt traktora gotowy do Y-sortingu. */
function createTractorProp(id, x, y, angle) {
  return {
    id,
    kind: 'tractor',
    x,
    y,
    sortY: y + ROTATED_PROP_SORT_Y_OFFSET,
    collider: makeObb(x, y, angle, -6, -5, 6, 5 + PROP_SOUTH_FOOT_BUFFER),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = SHADOW_TRACTOR;
      c.fillRect(-7, -3, 14, 9);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = TRACTOR_TIRE;
      c.fillRect(-6, -5, 5, 3);
      c.fillRect(-6, 2, 5, 3);
      c.fillRect(3, -4, 3, 2);
      c.fillRect(3, 2, 3, 2);
      c.fillStyle = TRACTOR_BODY;
      c.fillRect(-5, -3, 10, 6);
      c.fillStyle = TRACTOR_HOOD;
      c.fillRect(-3, -2, 6, 4);
      c.restore();
    }
  };
}

/** Tworzy obiekt maszyny rolniczej gotowy do Y-sortingu. */
function createMachineryProp(id, x, y, angle) {
  return {
    id,
    kind: 'machinery',
    x,
    y,
    sortY: y + ROTATED_PROP_SORT_Y_OFFSET,
    collider: makeObb(x, y, angle, -7, -4, 7, 3 + PROP_SOUTH_FOOT_BUFFER),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = SHADOW_PROP;
      c.fillRect(-8, -3, 16, 8);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = MACHINERY_BASE;
      c.fillRect(-7, -4, 14, 7);
      c.fillStyle = MACHINERY_RUST;
      c.fillRect(-5, -3, 8, 5);
      c.restore();
    }
  };
}

/** Tworzy obiekt skrzyni / sterty na podwórzu gotowy do Y-sortingu. */
function createCrateProp(id, x, y, w, h, color) {
  return {
    id,
    kind: 'crate',
    x,
    y,
    sortY: y + h,
    collider: makeObb(x, y, 0, 0, 0, w, h + PROP_SOUTH_FOOT_BUFFER),
    drawShadow(c) {
      c.fillStyle = SHADOW_PROP;
      c.fillRect(x - 1, y + 2, w, h);
    },
    draw(c) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
      c.fillStyle = CRATE_HIGHLIGHT;
      c.fillRect(x, y, w, 1);
    }
  };
}

/**
 * Tworzy deterministyczną listę obiektów 3D podwórza i poboczy Rancza:
 * 5 wraków samochodów, traktor, maszynę rolniczą oraz 6 skrzyń/stert.
 */
export function createRanchProps(ox, oy) {
  const wrecks = [
    createWreckProp('ranch_wreck_1', ox + 200, oy + 156, -0.25, '#6e3d2b'),
    createWreckProp('ranch_wreck_2', ox + 244, oy + 108, 0.42, '#5a615d'),
    createWreckProp('ranch_wreck_3', ox + 274, oy + 214, 0.36, '#7a4430'),
    createWreckProp('ranch_wreck_4', ox + 326, oy + 266, 0.45, '#59544e'),
    createWreckProp('ranch_wreck_5', ox + 344, oy + 294, -0.15, '#6b3b29')
  ];

  const tractor = createTractorProp('ranch_tractor', ox + 398, oy + 92, 0.35);
  const machinery = createMachineryProp('ranch_machinery', ox + 456, oy + 86, -0.2);

  const crateSpecs = [
    [ox + 344, oy + 156, 7, 5, '#5c4632'],
    [ox + 352, oy + 158, 5, 4, '#7a5d42'],
    [ox + 402, oy + 146, 8, 5, '#6b4130'],
    [ox + 414, oy + 150, 6, 4, '#4f4032'],
    [ox + 388, oy + 76, 6, 6, '#5c5448'],
    [ox + 442, oy + 152, 8, 6, '#6e523a']
  ];
  const crates = crateSpecs.map(([dx, dy, dw, dh, dc], idx) =>
    createCrateProp(`ranch_crate_${idx + 1}`, dx, dy, dw, dh, dc)
  );

  return [...wrecks, tractor, machinery, ...crates];
}

/** Wyznacza punkt przecięcia odcinka AB z linią drogi gruntowej y = getDirtRoadY(x). */
function intersectSegmentWithDirtRoad(a, b, getDirtRoadY) {
  const f0 = a.y - getDirtRoadY(a.x);
  const f1 = b.y - getDirtRoadY(b.x);
  const denom = f1 - f0;
  const t = Math.abs(denom) > 1e-6 ? Math.max(0.1, Math.min(0.9, -f0 / denom)) : 0.5;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t
  };
}

/** Dzieli linię AB na dwa przęsła z otwartą bramą o szerokości `gapWidth` wyśrodkowaną w `center`. */
function splitEdgeWithGate(a, b, center, gapWidth) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const halfGap = gapWidth / 2;
  const gateA = { x: center.x - ux * halfGap, y: center.y - uy * halfGap };
  const gateB = { x: center.x + ux * halfGap, y: center.y + uy * halfGap };
  return [
    { x1: a.x, y1: a.y, x2: gateA.x, y2: gateA.y, gateStart: false, gateEnd: true },
    { x1: gateB.x, y1: gateB.y, x2: b.x, y2: b.y, gateStart: true, gateEnd: false }
  ];
}

/** Rysuje pojedynczy, masywniejszy słupek bramowy. */
function drawGatePost(c, x, y) {
  const px = Math.round(x);
  const py = Math.round(y);
  c.fillStyle = SHADOW_FENCE;
  c.fillRect(px - 2, py + 2, 4, 2);
  c.fillStyle = GATE_POST_BODY;
  c.fillRect(px - 1, py - 3, 3, 6);
  c.fillStyle = GATE_POST_CAP;
  c.fillRect(px - 1, py - 3, 3, 1);
}

/** Rysuje pojedyncze przęsło drewnianego ogrodzenia (cień, żerdź, słupki + słupki bramowe). */
function drawFenceSegment(c, seg) {
  const { x1, y1, x2, y2, gateStart, gateEnd } = seg;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const steps = Math.max(1, Math.floor(Math.hypot(dx, dy) / FENCE_POST_STEP));

  c.lineWidth = 1;
  c.strokeStyle = SHADOW_FENCE;
  c.beginPath();
  c.moveTo(x1, y1 + 2);
  c.lineTo(x2, y2 + 2);
  c.stroke();

  c.strokeStyle = FENCE_RAIL_COLOR;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();

  for (let i = 0; i <= steps; i++) {
    if ((i === 0 && gateStart) || (i === steps && gateEnd)) continue;
    const px = Math.round(x1 + (dx * i) / steps);
    const py = Math.round(y1 + (dy * i) / steps);
    c.fillStyle = FENCE_POST_BODY;
    c.fillRect(px, py - 2, 2, 4);
    c.fillStyle = FENCE_POST_CAP;
    c.fillRect(px, py - 2, 2, 1);
  }

  if (gateStart) drawGatePost(c, x1, y1);
  if (gateEnd) drawGatePost(c, x2, y2);
}

/**
 * Tworzy ogrodzenie Rancza dopasowane do osi szosy i drogi gruntowej:
 * - Zachodnia linia biegnie równolegle do szosy w odległości >= 29 px od jej osi (poza asfaltem i poboczem).
 * - Od zachodu posiada szeroką otwartą bramę wjazdową (30 px) dokładnie na osi drogi gruntowej.
 * - Od wschodu posiada szeroką otwartą tylną bramę (26 px) na przedłużeniu drogi gruntowej na pola.
 * - Otacza wszystkie 5 zabudowań z wygodnym marginesem na obejście wokół budynków.
 */
export function createRanchFence(ox, oy, getMainRoadX, getDirtRoadY) {
  const nwY = oy + 60;
  const swY = oy + 206;
  const nw = { x: getMainRoadX(nwY) + FENCE_ROAD_CLEARANCE, y: nwY };
  const sw = { x: getMainRoadX(swY) + FENCE_ROAD_CLEARANCE, y: swY };
  const ne = { x: ox + 474, y: oy + 8 };
  const se = { x: ox + 504, y: oy + 162 };

  const westGateCenter = intersectSegmentWithDirtRoad(nw, sw, getDirtRoadY);
  const eastGateCenter = intersectSegmentWithDirtRoad(ne, se, getDirtRoadY);

  const [westNorthSeg, westSouthSeg] = splitEdgeWithGate(nw, sw, westGateCenter, WEST_GATE_WIDTH);
  const [eastNorthSeg, eastSouthSeg] = splitEdgeWithGate(ne, se, eastGateCenter, EAST_GATE_WIDTH);

  const segments = [
    westNorthSeg,
    { x1: nw.x, y1: nw.y, x2: ne.x, y2: ne.y, gateStart: false, gateEnd: false },
    eastNorthSeg,
    eastSouthSeg,
    { x1: se.x, y1: se.y, x2: sw.x, y2: sw.y, gateStart: false, gateEnd: false },
    westSouthSeg
  ];

  const colliders = segments.map((s) =>
    makeSegmentCollider(s.x1, s.y1, s.x2, s.y2, FENCE_COLLIDER_HALF)
  );

  return {
    segments,
    colliders,
    draw(c) {
      for (const seg of segments) drawFenceSegment(c, seg);
    }
  };
}
