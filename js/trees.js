// trees.js — drzewa: dane, cień (warstwa terenu) i korona (warstwa obiektów z Y-sortingiem).
// Drzewo = { x, y, r }, gdzie (x, y) to punkt styku pnia z ziemią, a r to promień korony.
// Korona jest rysowana wokół (x, y); kolizja blokuje wyłącznie pień.

export const TREE_TRUNK_RADIUS = 2.5;   // promień kolizji pnia (px)
export const TREE_CULL_MARGIN = 14;     // zapas poza ekranem przy odrzucaniu niewidocznych drzew (px)

const SHADOW_COLOR = 'rgba(0,0,0,0.34)';
const CROWN_DARK = '#272f1d';
const CROWN_MID = '#3b492a';
const CROWN_LIGHT = '#52663a';
const SHADOW_OFFSET_X = 0.55;
const SHADOW_OFFSET_Y = 0.45;
const SHADOW_RX = 1.15;
const SHADOW_RY = 0.7;
const SHADOW_ANGLE = -0.25;
const CROWN_MID_SCALE = 0.76;

/** Cień na ziemi — rysowany raz na warstwie terenu (pod postaciami). */
export function drawTreeShadow(c, t) {
  c.fillStyle = SHADOW_COLOR;
  c.beginPath();
  c.ellipse(t.x - t.r * SHADOW_OFFSET_X, t.y + t.r * SHADOW_OFFSET_Y, t.r * SHADOW_RX, t.r * SHADOW_RY, SHADOW_ANGLE, 0, Math.PI * 2);
  c.fill();
}

/** Korona — rysowana co klatkę w kolejności Y razem z postaciami. Tylko odczyt danych. */
export function drawTreeCrown(c, t) {
  const { x, y, r } = t;
  c.fillStyle = CROWN_DARK;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = CROWN_MID;
  c.beginPath(); c.arc(x + 1, y - 1, r * CROWN_MID_SCALE, 0, Math.PI * 2); c.fill();
  c.fillStyle = CROWN_LIGHT;
  c.fillRect(x + 1, y - Math.floor(r * 0.5), Math.max(2, Math.floor(r * 0.4)), 2);
}

/** Czy korona drzewa może być widoczna w oknie kamery. */
export function isTreeVisible(t, camX, camY, viewW, viewH) {
  const m = t.r + TREE_CULL_MARGIN;
  return t.x > camX - m && t.x < camX + viewW + m && t.y > camY - m && t.y < camY + viewH + m;
}
