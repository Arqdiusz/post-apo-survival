// floatingText.js — krótkie unoszące się napisy nad przeszukiwanymi obiektami (np. +1 Woda, +1 Leki, Pusto).
// Separacja warstw:
// - State:    createFloatingTextState()
// - Logic:    spawnFloatingText(), updateFloatingTexts(), getResourceFloatColor()
// - Renderer: renderFloatingTexts() (wyłącznie odczyt stanu)

const DEFAULT_TEXT_COLOR = '#e8dec4';
const OUTLINE_COLOR = '#0b0b09';
const DEFAULT_SPACE = 'exterior';
const DEFAULT_DURATION_SEC = 2.6;
const FLOAT_SPEED_Y = -7; // px/s w górę
const FADE_OUT_SEC = 0.5;
const ALPHA_EPSILON = 0.005;

const FONT_EXTERIOR = 'bold 15px monospace';
const FONT_INTERIOR = 'bold 11px monospace';
/** Ciemna tabliczka pod napisem, żeby było go widać na każdym tle. */
const PLATE_COLOR = 'rgba(11,11,9,0.72)';

const RESOURCE_FLOAT_COLORS = Object.freeze({
  food: '#d9c179',
  water: '#8cb8c2',
  meds: '#c98878',
  fuel: '#c79a6b',
  parts: '#b5b0a2',
  empty: '#8a8275'
});

const OUTLINE_OFFSETS = Object.freeze([
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1]
]);

/**
 * Zwraca stonowany kolor dla unoszącego się napisu danego typu zasobu (zgodny z paletą gry).
 * @param {string} resourceKey
 * @returns {string}
 */
export function getResourceFloatColor(resourceKey) {
  return RESOURCE_FLOAT_COLORS[resourceKey] || DEFAULT_TEXT_COLOR;
}

/**
 * Tworzy początkowy stan systemu unoszących się napisów.
 * @returns {{ items: Array }}
 */
export function createFloatingTextState() {
  return {
    items: []
  };
}

/**
 * Dodaje nowy unoszący się napis nad wskazanym obiektem.
 * @param {object} state
 * @param {{ x: number, y: number, text: string, color?: string, space?: 'exterior'|'interior', duration?: number }} options
 * @returns {boolean} `true`, jeśli wpis został utworzony.
 */
export function spawnFloatingText(state, options) {
  if (!state || typeof state !== 'object' || !options) return false;
  const text = typeof options.text === 'string' ? options.text.trim() : '';
  if (!text) return false;

  if (!Array.isArray(state.items)) state.items = [];

  const rawDuration = Number(options.duration);
  const duration = Number.isFinite(rawDuration) && rawDuration > 0
    ? rawDuration
    : DEFAULT_DURATION_SEC;

  const space = options.space === 'interior' ? 'interior' : DEFAULT_SPACE;

  state.items.push({
    x: Number.isFinite(Number(options.x)) ? Number(options.x) : 0,
    y: Number.isFinite(Number(options.y)) ? Number(options.y) : 0,
    text,
    color: typeof options.color === 'string' && options.color ? options.color : DEFAULT_TEXT_COLOR,
    space,
    duration,
    elapsed: 0,
    vy: FLOAT_SPEED_Y
  });

  return true;
}

/**
 * Unosi aktywne napisy w górę i usuwa wpisy po zakończeniu czasu trwania.
 * @param {object} state
 * @param {number} dt Czas klatki w sekundach.
 */
export function updateFloatingTexts(state, dt) {
  if (!state || !Array.isArray(state.items) || !state.items.length) return;
  const step = Number.isFinite(dt) && dt > 0 ? dt : 0;

  for (let i = state.items.length - 1; i >= 0; i--) {
    const item = state.items[i];
    item.elapsed += step;
    if (item.elapsed >= item.duration) {
      state.items.splice(i, 1);
      continue;
    }
    item.y += item.vy * step;
  }
}

/**
 * Renderuje unoszące się napisy przypisane do wskazanej przestrzeni (`'exterior'` lub `'interior'`).
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state
 * @param {'exterior'|'interior'} [space='exterior']
 */
export function renderFloatingTexts(ctx, state, space = DEFAULT_SPACE) {
  if (!ctx || !state || !Array.isArray(state.items) || !state.items.length) return;

  const targetSpace = space === 'interior' ? 'interior' : DEFAULT_SPACE;
  const font = targetSpace === 'interior' ? FONT_INTERIOR : FONT_EXTERIOR;

  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  const baseAlpha = ctx.globalAlpha;

  for (let i = 0; i < state.items.length; i++) {
    const item = state.items[i];
    if (item.space !== targetSpace) continue;

    const remaining = item.duration - item.elapsed;
    if (remaining <= 0) continue;

    const fade = remaining < FADE_OUT_SEC ? Math.max(0, remaining / FADE_OUT_SEC) : 1;
    if (fade <= ALPHA_EPSILON) continue;

    const px = Math.round(item.x);
    const py = Math.round(item.y);

    ctx.globalAlpha = baseAlpha * fade;

    const width = Math.ceil(ctx.measureText(item.text).width);
    const height = targetSpace === 'interior' ? 14 : 19;
    ctx.fillStyle = PLATE_COLOR;
    ctx.fillRect(px - Math.ceil(width / 2) - 4, py - height + 2, width + 8, height);

    // 1-pikselowy ciemny obrys dla pełnej czytelności na jasnym i ciemnym tle
    ctx.fillStyle = OUTLINE_COLOR;
    for (let o = 0; o < OUTLINE_OFFSETS.length; o++) {
      ctx.fillText(item.text, px + OUTLINE_OFFSETS[o][0], py + OUTLINE_OFFSETS[o][1]);
    }

    ctx.fillStyle = item.color;
    ctx.fillText(item.text, px, py);
  }

  ctx.restore();
}
