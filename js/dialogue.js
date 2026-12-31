// dialogue.js — system dymków dialogowych inspirowany The Adventures of Robin Hood (1991),
// Wariant A (ciemny, filmowy): wyśrodkowany górny pasek + zwężający się ogonek/szpilka nad głową mówcy.
// Separacja warstw:
// - State:    createDialogueState()
// - Logic:    queueDialogue(), dismissDialogue(), hitTestDialogue(), recordChronicle(), updateDialogue()
// - Renderer: renderDialogue() (wyłącznie odczyt stanu poza aktualizacją boxRect dla hit-testu UI)

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;

const VALID_ROLES = new Set(['father', 'mother', 'child']);
const RECENT_LINES_LIMIT = 5;
const CHRONICLE_LIMIT = 60;
const DEFAULT_DURATION_SEC = 4.2;
const FADE_IN_SEC = 0.18;
const FADE_OUT_SEC = 0.3;

// Geometria paska dialogowego, przycisku [×] i ogonka (Wariant A)
const BAR_TOP_Y = 10;
const BAR_MIN_W = 120;
const BAR_MAX_W = 560;
const BAR_PAD_LEFT = 14;
const BAR_H_SINGLE = 24;
const BAR_H_DOUBLE = 36;
const BAR_LINE_HEIGHT = 13;
const BAR_MAX_LINES = 2;

const CLOSE_BTN_SIZE = 13;
const CLOSE_MARGIN_RIGHT = 6;
const QUEUE_GAP = 4;
const TEXT_CONTROLS_GAP = 8;
const HIT_TEST_MARGIN = 6;

const TAIL_BASE_HALF_W = 4;     // szerokość podstawy ogonka przy pasku (~8 px)
const TAIL_EDGE_MARGIN = 10;    // minimalny odstęp osi ogonka od lewego rogu paska
const TAIL_RIGHT_MARGIN = 36;   // minimalny odstęp osi ogonka od prawego rogu (omija licznik i [×])
const TAIL_HEAD_OFFSET_Y = 12;  // punkt docelowy nad głową postaci: (sx, sy - 12)
const TAIL_MIN_LENGTH = 4;      // minimalna wysokość ogonka w px poniżej paska

const VISIBLE_RECT_MARGIN_X = 12;
const VISIBLE_RECT_MIN_MAX_W = 180;
const VISIBLE_RECT_MAX_W = 540;

// Paleta Wariantu A (zgodna ze STYLE_GUIDE.md)
const DIALOGUE_FONT = '11px monospace';
const QUEUE_FONT = '9px monospace';
const BAR_BG_COLOR = 'rgba(22, 20, 16, 0.92)';
const BAR_SHADOW_COLOR = 'rgba(8, 7, 5, 0.45)';
const BAR_BORDER_COLOR = 'rgba(196, 178, 132, 0.60)'; // #c4b284
const CLOSE_BG_COLOR = 'rgba(196, 178, 132, 0.10)';
const CLOSE_BORDER_COLOR = 'rgba(196, 178, 132, 0.55)';
const QUEUE_TEXT_COLOR = '#c4b284';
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

/** Oblicza aktualną przezroczystość kwestii (domyślnie bez auto-znikania). */
function computeDialogueAlpha(elapsed, duration, autoDismiss) {
  const inAlpha = FADE_IN_SEC > 0 ? clamp(elapsed / FADE_IN_SEC, 0, 1) : 1;
  if (!autoDismiss) return inAlpha;
  if (duration <= 0) return 0;
  const remaining = duration - elapsed;
  const outAlpha = FADE_OUT_SEC > 0 ? clamp(remaining / FADE_OUT_SEC, 0, 1) : 1;
  return Math.min(inAlpha, outAlpha);
}

/** Tworzy obiekt aktywnego dymku dialogowego na podstawie wpisu. */
function createActiveDialogue(entry) {
  return {
    speakerRole: entry.speakerRole,
    text: entry.text,
    duration: entry.duration,
    autoDismiss: Boolean(entry.autoDismiss),
    elapsed: 0,
    alpha: 0
  };
}

/** Pobiera następną kwestię ze stosu i inicjalizuje jej stan. */
function activateNextDialogue(state) {
  state.boxRect = null;
  if (!Array.isArray(state.queue) || !state.queue.length) {
    state.active = null;
    state.stackPeak = 0;
    return;
  }
  const next = state.queue.shift();
  state.active = createActiveDialogue(next);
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
 * Tworzy początkowy stan systemu dialogowego oraz Kroniki.
 * @returns {{ active: object|null, queue: Array, stackPeak: number, recentLines: Array<string>, boxRect: object|null, chronicle: Array }}
 */
export function createDialogueState() {
  return {
    active: null,
    queue: [],
    stackPeak: 0,
    recentLines: [],
    boxRect: null,
    chronicle: []
  };
}

/**
 * Dopisuje wpis do Kroniki (`state.chronicle`, maks. 60 wpisów), unikając duplikatu z ostatnim wpisem.
 * @param {object} state
 * @param {{ kind?: string, speakerRole?: 'father'|'mother'|'child'|null, text: string }} entry
 * @returns {boolean}
 */
export function recordChronicle(state, entry) {
  if (!state || typeof state !== 'object' || !entry || typeof entry !== 'object') return false;
  const cleanText = typeof entry.text === 'string' ? entry.text.trim() : '';
  if (!cleanText) return false;

  const cleanKind = typeof entry.kind === 'string' && entry.kind.trim()
    ? entry.kind.trim()
    : 'dialogue';
  const cleanRole = normalizeRole(entry.speakerRole);

  if (!Array.isArray(state.chronicle)) state.chronicle = [];

  const last = state.chronicle[state.chronicle.length - 1];
  if (last && last.kind === cleanKind && last.speakerRole === cleanRole && last.text === cleanText) {
    return false;
  }

  state.chronicle.push({
    kind: cleanKind,
    speakerRole: cleanRole,
    text: cleanText,
    ts: Date.now()
  });

  while (state.chronicle.length > CHRONICLE_LIMIT) {
    state.chronicle.shift();
  }

  return true;
}

/**
 * Dodaje kwestię dialogową na wierzch stosu LIFO (najnowsza kwestia od razu staje się aktywna,
 * poprzednia spada na stos `state.queue`), unikając powtórzeń z ostatnich 5 linii,
 * i automatycznie zapisuje ją w Kronice.
 * @param {object} state
 * @param {{ speakerRole?: 'father'|'mother'|'child'|null, text: string, duration?: number, priority?: boolean, autoDismiss?: boolean }} options
 * @returns {boolean} `true`, jeśli kwestia została przyjęta.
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
    duration,
    autoDismiss: options.autoDismiss === true
  };

  if (state.active) {
    state.queue.unshift(state.active);
  }
  state.active = createActiveDialogue(entry);
  state.boxRect = null;

  const total = 1 + state.queue.length;
  state.stackPeak = Math.max(Number(state.stackPeak) || 0, total);

  state.recentLines.push(rawText);
  if (state.recentLines.length > RECENT_LINES_LIMIT) {
    state.recentLines.shift();
  }

  recordChronicle(state, {
    kind: 'dialogue',
    speakerRole: entry.speakerRole,
    text: entry.text
  });

  return true;
}

/**
 * Zamyka aktywny dymek dialogowy i od razu przechodzi do kolejnego ze stosu (jeśli jest).
 * @param {object} state
 * @returns {boolean} `true`, jeśli aktywny dymek był otwarty i został zamknięty.
 */
export function dismissDialogue(state) {
  if (!state || typeof state !== 'object' || !state.active) return false;
  state.active = null;
  state.boxRect = null;
  if (Array.isArray(state.queue) && state.queue.length > 0) {
    activateNextDialogue(state);
  } else {
    state.stackPeak = 0;
  }
  return true;
}

/**
 * Sprawdza, czy punkt logiczny `(bufX, bufY)` na buforze 960×540 trafia w pasek dialogowy
 * (z marginesem 6 px dla wygody dotyku).
 * @param {object} state
 * @param {number} bufX
 * @param {number} bufY
 * @returns {boolean}
 */
export function hitTestDialogue(state, bufX, bufY) {
  if (!state || typeof state !== 'object' || !state.active || !state.boxRect) return false;
  if (!Number.isFinite(bufX) || !Number.isFinite(bufY)) return false;

  const { x, y, w, h } = state.boxRect;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) {
    return false;
  }
  if (w <= 0 || h <= 0) return false;

  return (
    bufX >= x - HIT_TEST_MARGIN &&
    bufX <= x + w + HIT_TEST_MARGIN &&
    bufY >= y - HIT_TEST_MARGIN &&
    bufY <= y + h + HIT_TEST_MARGIN
  );
}

/**
 * Aktualizuje płynne pojawianie się aktywnej kwestii (oraz opcjonalne auto-znikanie, jeśli włączone).
 * @param {object} state
 * @param {number} dt Czas klatki w sekundach.
 */
export function updateDialogue(state, dt) {
  if (!state || typeof state !== 'object') return;
  const step = Number.isFinite(dt) && dt > 0 ? dt : 0;

  if (!state.active) {
    activateNextDialogue(state);
    if (!state.active) {
      state.boxRect = null;
      return;
    }
  }

  state.active.elapsed += step;

  if (state.active.autoDismiss && state.active.elapsed >= state.active.duration) {
    state.active = null;
    activateNextDialogue(state);
    if (!state.active) {
      state.boxRect = null;
      return;
    }
    state.active.alpha = computeDialogueAlpha(
      state.active.elapsed,
      state.active.duration,
      state.active.autoDismiss
    );
    return;
  }

  state.active.alpha = computeDialogueAlpha(
    state.active.elapsed,
    state.active.duration,
    state.active.autoDismiss
  );
}

/**
 * Renderuje aktywny górny pasek dialogowy, przycisk [×], licznik stosu i ogonek/szpilkę na buforze 960×540.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state
 * @param {number} [viewW=960]
 * @param {(role: string|null) => ({ x: number, y: number }|null)} [getSpeakerScreenPos]
 * @param {{ x: number, y: number, w: number, h: number }|null} [visibleRect=null]
 */
export function renderDialogue(ctx, state, viewW = LOGICAL_WIDTH, getSpeakerScreenPos = null, visibleRect = null) {
  if (!state || typeof state !== 'object') return;
  if (!ctx || !state.active) {
    state.boxRect = null;
    return;
  }

  const active = state.active;
  const alpha = clamp(Number(active.alpha) || 0, 0, 1);
  if (alpha <= ALPHA_EPSILON) {
    state.boxRect = null;
    return;
  }

  const logicalW = Number.isFinite(viewW) && viewW > 0 ? viewW : LOGICAL_WIDTH;
  const logicalH = (ctx.canvas && Number.isFinite(ctx.canvas.height) && ctx.canvas.height > 0)
    ? ctx.canvas.height
    : LOGICAL_HEIGHT;

  const hasVisibleRect = Boolean(
    visibleRect &&
    typeof visibleRect === 'object' &&
    Number.isFinite(visibleRect.x) &&
    Number.isFinite(visibleRect.y) &&
    Number.isFinite(visibleRect.w) &&
    Number.isFinite(visibleRect.h) &&
    visibleRect.w > 0 &&
    visibleRect.h > 0
  );

  const maxBoxW = hasVisibleRect
    ? Math.min(VISIBLE_RECT_MAX_W, Math.max(VISIBLE_RECT_MIN_MAX_W, Math.floor(visibleRect.w - VISIBLE_RECT_MARGIN_X * 2)))
    : BAR_MAX_W;
  const minBoxW = Math.min(BAR_MIN_W, maxBoxW);

  const queueCount = Array.isArray(state.queue) ? state.queue.length : 0;
  const totalCount = 1 + queueCount;
  const stackPeak = Math.max(Number(state.stackPeak) || 0, totalCount);
  const queueLabel = stackPeak > 1 ? `${totalCount}/${stackPeak}` : '';

  ctx.save();
  ctx.globalAlpha *= alpha;

  let queueLabelW = 0;
  if (queueLabel) {
    ctx.font = QUEUE_FONT;
    queueLabelW = Math.ceil(ctx.measureText(queueLabel).width);
  }

  const rightReserve =
    TEXT_CONTROLS_GAP +
    (queueLabel ? queueLabelW + QUEUE_GAP : 0) +
    CLOSE_BTN_SIZE +
    CLOSE_MARGIN_RIGHT;

  ctx.font = DIALOGUE_FONT;
  const maxTextW = Math.max(40, maxBoxW - BAR_PAD_LEFT - rightReserve);
  const lines = wrapDialogueLines(ctx, active.text, maxTextW);
  let widestLine = 0;
  for (let i = 0; i < lines.length; i++) {
    const w = ctx.measureText(lines[i]).width;
    if (w > widestLine) widestLine = w;
  }

  const barW = clamp(Math.ceil(widestLine) + BAR_PAD_LEFT + rightReserve, minBoxW, maxBoxW);
  const barH = lines.length > 1 ? BAR_H_DOUBLE : BAR_H_SINGLE;
  const barX = hasVisibleRect
    ? Math.round(visibleRect.x + (visibleRect.w - barW) * 0.5)
    : Math.round((logicalW - barW) * 0.5);
  const barY = hasVisibleRect
    ? Math.round(visibleRect.y + BAR_TOP_Y)
    : BAR_TOP_Y;
  const barBottom = barY + barH;

  state.boxRect = { x: barX, y: barY, w: barW, h: barH };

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
        const minAttachX = barX + TAIL_EDGE_MARGIN;
        const maxAttachX = Math.max(minAttachX, barX + barW - TAIL_RIGHT_MARGIN);
        const attachX = clamp(tipX, minAttachX, maxAttachX);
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

  const textAreaLeft = barX + BAR_PAD_LEFT;
  const textAreaW = Math.max(1, barW - BAR_PAD_LEFT - rightReserve);
  const textCenterX = Math.round(textAreaLeft + textAreaW * 0.5);
  if (lines.length === 1) {
    ctx.fillText(lines[0], textCenterX, Math.round(barY + barH * 0.5) + 0.5);
  } else {
    const firstLineY = Math.round(barY + (barH - BAR_LINE_HEIGHT) * 0.5) + 0.5;
    ctx.fillText(lines[0], textCenterX, firstLineY);
    ctx.fillText(lines[1], textCenterX, firstLineY + BAR_LINE_HEIGHT);
  }

  // Przycisk zamknięcia [×] na prawym końcu paska (+ opcjonalny licznik kolejki)
  const closeX = barX + barW - CLOSE_MARGIN_RIGHT - CLOSE_BTN_SIZE;
  const closeY = Math.round(barY + (barH - CLOSE_BTN_SIZE) * 0.5);

  if (queueLabel) {
    ctx.font = QUEUE_FONT;
    ctx.fillStyle = QUEUE_TEXT_COLOR;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(queueLabel, closeX - QUEUE_GAP, Math.round(barY + barH * 0.5) + 0.5);
  }

  ctx.fillStyle = CLOSE_BG_COLOR;
  ctx.fillRect(closeX + 1, closeY + 1, CLOSE_BTN_SIZE - 2, CLOSE_BTN_SIZE - 2);

  ctx.fillStyle = CLOSE_BORDER_COLOR;
  ctx.fillRect(closeX, closeY, CLOSE_BTN_SIZE, 1);
  ctx.fillRect(closeX, closeY + CLOSE_BTN_SIZE - 1, CLOSE_BTN_SIZE, 1);
  ctx.fillRect(closeX, closeY + 1, 1, CLOSE_BTN_SIZE - 2);
  ctx.fillRect(closeX + CLOSE_BTN_SIZE - 1, closeY + 1, 1, CLOSE_BTN_SIZE - 2);

  // Ostry pikselowy znak × (5×5 px wycentrowany w przycisku 13×13)
  ctx.fillStyle = TEXT_COLOR;
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(closeX + 4 + i, closeY + 4 + i, 1, 1);
    ctx.fillRect(closeX + 8 - i, closeY + 4 + i, 1, 1);
  }

  ctx.restore();
}
