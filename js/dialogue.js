// dialogue.js — system dymków dialogowych inspirowany The Adventures of Robin Hood (1991),
// Wariant A (ciemny, filmowy): wyśrodkowany górny pasek + zwężający się ogonek/szpilka nad głową mówcy.
// Separacja warstw:
// - State:    createDialogueState()
// - Logic:    queueDialogue(), updateDialogue()
// - Renderer: renderDialogue() (wyłącznie odczyt stanu)

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;

const VALID_ROLES = new Set(['father', 'mother', 'child']);
const RECENT_LINES_LIMIT = 5;
const DEFAULT_DURATION_SEC = 4.2;
const FADE_IN_SEC = 0.2;
const FADE_OUT_SEC = 0.3;

// Geometria paska dialogowego i ogonka (Wariant A)
const BAR_TOP_Y = 10;
const BAR_MIN_W = 96;
const BAR_MAX_W = 560;
const BAR_PAD_X = 14;
const BAR_H_SINGLE = 24;
const BAR_H_DOUBLE = 36;
const BAR_LINE_HEIGHT = 13;
const BAR_MAX_LINES = 2;

const TAIL_BASE_HALF_W = 4;     // szerokość podstawy ogonka przy pasku (~8 px)
const TAIL_EDGE_MARGIN = 10;    // minimalny odstęp osi ogonka od lewego/prawego rogu paska
const TAIL_HEAD_OFFSET_Y = 12;  // punkt docelowy nad głową postaci: (sx, sy - 12)
const TAIL_MIN_LENGTH = 4;      // minimalna wysokość ogonka w px poniżej paska

// Paleta Wariantu A (zgodna ze STYLE_GUIDE.md)
const DIALOGUE_FONT = '11px monospace';
const BAR_BG_COLOR = 'rgba(22, 20, 16, 0.92)';
const BAR_SHADOW_COLOR = 'rgba(8, 7, 5, 0.45)';
const BAR_BORDER_COLOR = 'rgba(196, 178, 132, 0.60)'; // #c4b284
const TAIL_BG_COLOR = 'rgba(22, 20, 16, 0.88)';       // #161410
const TAIL_BORDER_COLOR = 'rgba(196, 178, 132, 0.55)';// #c4b284
const TEXT_COLOR = '#e8dec4';
const ALPHA_EPSILON = 0.005;

/** Ogranicza wartość liczbową do przedziału [min, max]. */
function clamp(value, min, max) {
  return value < min ? min : (value > max ? max : value);
}

/** Normalizuje rolę mówcy do dozwolonego zestawu lub `null`. */
function normalizeRole(role) {
  return VALID_ROLES.has(role) ? role : null;
}

/** Oblicza aktualną przezroczystość kwestii z faz fade-in / fade-out. */
function computeDialogueAlpha(elapsed, duration) {
  if (duration <= 0) return 0;
  const inAlpha = FADE_IN_SEC > 0 ? clamp(elapsed / FADE_IN_SEC, 0, 1) : 1;
  const remaining = duration - elapsed;
  const outAlpha = FADE_OUT_SEC > 0 ? clamp(remaining / FADE_OUT_SEC, 0, 1) : 1;
  return Math.min(inAlpha, outAlpha);
}

/** Pobiera następną kwestię z kolejki i inicjalizuje jej licznik czasu. */
function activateNextDialogue(state) {
  if (!state.queue.length) {
    state.active = null;
    return;
  }
  const next = state.queue.shift();
  state.active = {
    speakerRole: next.speakerRole,
    text: next.text,
    duration: next.duration,
    elapsed: 0,
    alpha: 0
  };
}

/** Przycina tekst wielokropkiem, jeśli przekracza maksymalną szerokość linii. */
function truncateToWidth(ctx, text, maxWidth) {
  const ellipsis = '...';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 1 && ctx.measureText(text.slice(0, end) + ellipsis).width > maxWidth) {
    end -= 1;
  }
  return text.slice(0, Math.max(1, end)).trimEnd() + ellipsis;
}

/** Łamie tekst dialogowy do maksymalnie 2 linii mieszczących się w maxWidth. */
function wrapDialogueLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines = [];

  for (let p = 0; p < paragraphs.length; p++) {
    const words = paragraphs[p].trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;

    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = current + ' ' + words[i];
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
        if (lines.length === BAR_MAX_LINES) {
          const rest = [current, ...words.slice(i + 1)].join(' ');
          lines[BAR_MAX_LINES - 1] = truncateToWidth(
            ctx,
            lines[BAR_MAX_LINES - 1] + ' ' + rest,
            maxWidth
          );
          return lines;
        }
      }
    }

    if (lines.length < BAR_MAX_LINES) {
      lines.push(ctx.measureText(current).width <= maxWidth ? current : truncateToWidth(ctx, current, maxWidth));
    } else {
      lines[BAR_MAX_LINES - 1] = truncateToWidth(
        ctx,
        lines[BAR_MAX_LINES - 1] + ' ' + current,
        maxWidth
      );
      return lines;
    }
  }

  return lines.length ? lines : [''];
}

/**
 * Tworzy początkowy stan systemu dialogowego.
 * @returns {{ active: object|null, queue: Array, recentLines: Array<string> }}
 */
export function createDialogueState() {
  return {
    active: null,
    queue: [],
    recentLines: []
  };
}

/**
 * Dodaje kwestię dialogową do kolejki, unikając powtórzeń z ostatnich 5 linii.
 * @param {object} state
 * @param {{ speakerRole?: 'father'|'mother'|'child'|null, text: string, duration?: number, priority?: boolean }} options
 * @returns {boolean} `true`, jeśli kwestia została przyjęta do kolejki.
 */
export function queueDialogue(state, options) {
  if (!state || typeof state !== 'object' || !options) return false;
  const rawText = typeof options.text === 'string' ? options.text.trim() : '';
  if (!rawText) return false;

  if (!Array.isArray(state.queue)) state.queue = [];
  if (!Array.isArray(state.recentLines)) state.recentLines = [];

  // Unikaj powtarzania ostatnich 5 linii
  if (state.recentLines.includes(rawText)) return false;

  const rawDuration = Number(options.duration);
  const duration = Number.isFinite(rawDuration) && rawDuration > 0
    ? rawDuration
    : DEFAULT_DURATION_SEC;

  const entry = {
    speakerRole: normalizeRole(options.speakerRole),
    text: rawText,
    duration
  };

  if (options.priority) {
    state.queue.unshift(entry);
  } else {
    state.queue.push(entry);
  }

  state.recentLines.push(rawText);
  if (state.recentLines.length > RECENT_LINES_LIMIT) {
    state.recentLines.shift();
  }

  return true;
}

/**
 * Aktualizuje czas i płynne przenikanie aktywnej kwestii oraz przełącza na kolejną z kolejki.
 * @param {object} state
 * @param {number} dt Czas klatki w sekundach.
 */
export function updateDialogue(state, dt) {
  if (!state || typeof state !== 'object') return;
  const step = Number.isFinite(dt) && dt > 0 ? dt : 0;

  if (!state.active) {
    activateNextDialogue(state);
    if (!state.active) return;
  }

  state.active.elapsed += step;

  if (state.active.elapsed >= state.active.duration) {
    state.active = null;
    activateNextDialogue(state);
    if (!state.active) return;
    state.active.alpha = computeDialogueAlpha(state.active.elapsed, state.active.duration);
    return;
  }

  state.active.alpha = computeDialogueAlpha(state.active.elapsed, state.active.duration);
}

/**
 * Renderuje aktywny górny pasek dialogowy i ogonek/szpilkę nad głową mówcy na buforze 960×540.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state
 * @param {number} [viewW=960]
 * @param {(role: string|null) => ({ x: number, y: number }|null)} [getSpeakerScreenPos]
 */
export function renderDialogue(ctx, state, viewW = LOGICAL_WIDTH, getSpeakerScreenPos = null) {
  if (!ctx || !state || !state.active) return;
  const active = state.active;
  const alpha = clamp(Number(active.alpha) || 0, 0, 1);
  if (alpha <= ALPHA_EPSILON) return;

  const logicalW = Number.isFinite(viewW) && viewW > 0 ? viewW : LOGICAL_WIDTH;
  const logicalH = (ctx.canvas && Number.isFinite(ctx.canvas.height) && ctx.canvas.height > 0)
    ? ctx.canvas.height
    : LOGICAL_HEIGHT;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = DIALOGUE_FONT;

  const maxTextW = BAR_MAX_W - BAR_PAD_X * 2;
  const lines = wrapDialogueLines(ctx, active.text, maxTextW);
  let widestLine = 0;
  for (let i = 0; i < lines.length; i++) {
    const w = ctx.measureText(lines[i]).width;
    if (w > widestLine) widestLine = w;
  }

  const barW = clamp(Math.ceil(widestLine) + BAR_PAD_X * 2, BAR_MIN_W, BAR_MAX_W);
  const barH = lines.length > 1 ? BAR_H_DOUBLE : BAR_H_SINGLE;
  const barX = Math.round((logicalW - barW) * 0.5);
  const barY = BAR_TOP_Y;
  const barBottom = barY + barH;

  // Wyznacz pozycję mówcy na ekranie, jeśli jest w jego granicach
  let tail = null;
  if (typeof getSpeakerScreenPos === 'function' && active.speakerRole) {
    const pos = getSpeakerScreenPos(active.speakerRole);
    if (
      pos &&
      Number.isFinite(pos.x) &&
      Number.isFinite(pos.y) &&
      pos.x >= 0 &&
      pos.x <= logicalW &&
      pos.y >= 0 &&
      pos.y <= logicalH
    ) {
      const tipX = Math.round(pos.x);
      const tipY = Math.round(pos.y - TAIL_HEAD_OFFSET_Y);
      if (tipY >= barBottom + TAIL_MIN_LENGTH) {
        const attachX = clamp(tipX, barX + TAIL_EDGE_MARGIN, barX + barW - TAIL_EDGE_MARGIN);
        const baseLeft = Math.round(attachX - TAIL_BASE_HALF_W);
        const baseRight = Math.round(attachX + TAIL_BASE_HALF_W);
        tail = { baseLeft, baseRight, tipX, tipY };
      }
    }
  }

  // Subtelny cień pod paskiem
  ctx.fillStyle = BAR_SHADOW_COLOR;
  ctx.fillRect(barX + 1, barY + 2, barW, barH);

  // Tło górnego paska
  ctx.fillStyle = BAR_BG_COLOR;
  ctx.fillRect(barX, barY, barW, barH);

  // Ramka 1 px paska (z przerwą w dolnej krawędzi w miejscu połączenia z ogonkiem)
  ctx.fillStyle = BAR_BORDER_COLOR;
  ctx.fillRect(barX, barY, barW, 1);                              // góra
  ctx.fillRect(barX, barY + 1, 1, barH - 2);                      // lewa
  ctx.fillRect(barX + barW - 1, barY + 1, 1, barH - 2);           // prawa

  if (tail) {
    const leftSegW = Math.max(0, tail.baseLeft - barX);
    const rightSegW = Math.max(0, (barX + barW) - tail.baseRight);
    if (leftSegW > 0) ctx.fillRect(barX, barBottom - 1, leftSegW, 1);
    if (rightSegW > 0) ctx.fillRect(tail.baseRight, barBottom - 1, rightSegW, 1);

    // Wypełnienie zwężającej się szpilki (~8 px u góry -> 1 px nad głową mówcy)
    ctx.fillStyle = TAIL_BG_COLOR;
    ctx.beginPath();
    ctx.moveTo(tail.baseLeft, barBottom);
    ctx.lineTo(tail.baseRight, barBottom);
    ctx.lineTo(tail.tipX + 0.5, tail.tipY);
    ctx.lineTo(tail.tipX - 0.5, tail.tipY);
    ctx.closePath();
    ctx.fill();

    // Cienkie krawędzie ogonka dopasowane do przerwy w dolnej ramce
    ctx.strokeStyle = TAIL_BORDER_COLOR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tail.baseLeft + 0.5, barBottom - 0.5);
    ctx.lineTo(tail.tipX - 0.5, tail.tipY);
    ctx.moveTo(tail.baseRight - 0.5, barBottom - 0.5);
    ctx.lineTo(tail.tipX + 0.5, tail.tipY);
    ctx.stroke();
  } else {
    ctx.fillRect(barX, barBottom - 1, barW, 1);                   // pełna dolna krawędź
  }

  // Tekst dialogu w ciepłym pergaminie
  ctx.fillStyle = TEXT_COLOR;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const textCenterX = Math.round(barX + barW * 0.5);
  if (lines.length === 1) {
    ctx.fillText(lines[0], textCenterX, Math.round(barY + barH * 0.5) + 0.5);
  } else {
    const firstLineY = Math.round(barY + (barH - BAR_LINE_HEIGHT) * 0.5) + 0.5;
    ctx.fillText(lines[0], textCenterX, firstLineY);
    ctx.fillText(lines[1], textCenterX, firstLineY + BAR_LINE_HEIGHT);
  }

  ctx.restore();
}
