// trees.js — kategoryzacja zieleni: krzaki (r < 6, płaskie na terenie, bez kolizji)
// oraz drzewa (r >= 6, pień w (x, y) z kolizją r=2 px, uniesiona korona i Y-sorting po t.y).

export const TREE_MIN_RADIUS = 6;       // próg rozróżnienia: r < 6 krzak, r >= 6 drzewo
export const TREE_MAX_RADIUS = 10;      // maks. losowany promień korony (4 + 0..6)
export const TREE_TRUNK_RADIUS = 2;     // promień kolizji pnia w punkcie (x, y) (px)
export const TREE_TRUNK_H_MIN = 5;      // min. wysokość uniesienia korony (px)
export const TREE_TRUNK_H_MAX = 7;      // maks. wysokość uniesienia korony (px)
export const TREE_CULL_MARGIN = 18;     // zapas poza ekranem przy odrzucaniu niewidocznych drzew (px)

const BUSH_SHADOW_COLOR = 'rgba(0,0,0,0.22)';
const BUSH_DARK = '#2e3722';
const BUSH_MID = '#424f2f';
const BUSH_LIGHT = '#59693f';
const BUSH_SHADOW_DX = 2;
const BUSH_SHADOW_DY = 1.5;
const BUSH_RY_SCALE = 0.78;

const TREE_SHADOW_COLOR = 'rgba(0,0,0,0.34)';
const TRUNK_DARK = '#3b2d22';
const TRUNK_MID = '#544030';
const TRUNK_LIGHT = '#69523e';
const TRUNK_SHADOW_WIDTH = 2;
const TRUNK_WIDE_THRESHOLD = 8;

const CROWN_DARK = '#272f1d';
const CROWN_MID = '#3b492a';
const CROWN_LIGHT = '#52663a';
const CROWN_MID_SCALE = 0.76;
const CROWN_RY_SCALE = 0.68;

const SHADOW_TRUNK_DX = 1.0;
const SHADOW_TRUNK_DY = 0.45;
const SHADOW_CROWN_DX = 0.45;
const SHADOW_CROWN_DY = 0.2;
const SHADOW_RX = 1.05;
const SHADOW_RY = 0.65;
const SHADOW_ANGLE = -0.25;

/** Tworzy obiekt drzewa z deterministyczną wysokością pnia (5..7 px) zależną od promienia r. */
export function createTree(x, y, r) {
  const span = Math.max(1, TREE_MAX_RADIUS - TREE_MIN_RADIUS);
  const t = Math.max(0, Math.min(1, (r - TREE_MIN_RADIUS) / span));
  const trunkH = TREE_TRUNK_H_MIN + Math.round(t * (TREE_TRUNK_H_MAX - TREE_TRUNK_H_MIN));
  return { x, y, r, trunkH };
}

/** Krzak (r < 6) — rysowany raz na warstwie terenu, płaski cień, zero kolizji. */
export function drawBush(c, x, y, r) {
  c.fillStyle = BUSH_SHADOW_COLOR;
  c.beginPath();
  c.ellipse(x - BUSH_SHADOW_DX, y + BUSH_SHADOW_DY, r * 1.05, r * 0.62, SHADOW_ANGLE, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = BUSH_DARK;
  c.beginPath();
  c.ellipse(x, y, r, r * BUSH_RY_SCALE, 0, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = BUSH_MID;
  c.beginPath();
  c.ellipse(x + 1, y - 1, r * 0.72, r * BUSH_RY_SCALE * 0.72, 0, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = BUSH_LIGHT;
  c.fillRect(x, y - Math.max(1, Math.floor(r * 0.45)), Math.max(2, Math.floor(r * 0.4)), 1);
}

/** Cień drzewa (r >= 6) — smuga pnia z (x, y) + elipsa korony rzucona w lewo-dół. */
export function drawTreeShadow(c, t) {
  const { x, y, r, trunkH } = t;
  const dx = trunkH * SHADOW_TRUNK_DX + r * SHADOW_CROWN_DX;
  const dy = trunkH * SHADOW_TRUNK_DY + r * SHADOW_CROWN_DY;
  const sx = x - dx;
  const sy = y + dy;
  const dist = Math.hypot(dx, dy);

  c.fillStyle = TREE_SHADOW_COLOR;
  c.beginPath();
  c.ellipse(sx, sy, r * SHADOW_RX, r * SHADOW_RY, SHADOW_ANGLE, 0, Math.PI * 2);
  c.fill();

  const streakLen = Math.max(0, dist - r * 0.85);
  if (streakLen > 0.5) {
    const ex = x - (dx / dist) * streakLen;
    const ey = y + (dy / dist) * streakLen;
    c.strokeStyle = TREE_SHADOW_COLOR;
    c.lineWidth = TRUNK_SHADOW_WIDTH;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(ex, ey);
    c.stroke();
    c.lineWidth = 1;
  }
}

const CHAR_BODY_MID_OFFSET_Y = 4;

/** Pień drzewa łączący podstawę (x, y) z uniesioną koroną (x, y - trunkH). */
export function drawTreeTrunk(c, t) {
  const { x, y, r, trunkH } = t;
  const cy = y - trunkH;
  const wide = r >= TRUNK_WIDE_THRESHOLD;
  const tw = wide ? 3 : 2;
  const tx = x - Math.floor(tw / 2);

  c.fillStyle = TRUNK_DARK;
  c.fillRect(tx, cy, tw, trunkH + 1);
  c.fillStyle = TRUNK_MID;
  c.fillRect(tx + (wide ? 1 : 0), cy, wide ? 2 : 1, trunkH + 1);
  c.fillStyle = TRUNK_LIGHT;
  c.fillRect(tx + tw - 1, cy + 1, 1, Math.max(1, trunkH - 1));
}

/** Uniesiona korona drzewa w (x, y - trunkH); obsługuje prześwitywanie (alpha < 1). */
export function drawTreeCrown(c, t, alpha = 1) {
  const { x, y, r, trunkH } = t;
  const cy = y - trunkH;
  const ry = r * CROWN_RY_SCALE;
  const translucent = alpha < 1;

  if (translucent) {
    c.save();
    c.globalAlpha = alpha;
  }

  c.fillStyle = CROWN_DARK;
  c.beginPath();
  c.ellipse(x, cy, r, ry, 0, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = CROWN_MID;
  c.beginPath();
  c.ellipse(x + 1, cy - 1, r * CROWN_MID_SCALE, ry * CROWN_MID_SCALE, 0, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = CROWN_LIGHT;
  c.fillRect(x + 1, cy - Math.floor(ry * 0.55), Math.max(2, Math.floor(r * 0.4)), 2);

  if (translucent) {
    c.restore();
  }
}

/** Drzewo (pień + uniesiona korona) — zachowane dla kompatybilności wstecznej. */
export function drawTree(c, t) {
  drawTreeTrunk(c, t);
  drawTreeCrown(c, t, 1);
}

/** Sprawdza, czy punkt (px, py) lub tułów/głowa postaci (px, py - 4) znajduje się pod elipsą korony drzewa. */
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
