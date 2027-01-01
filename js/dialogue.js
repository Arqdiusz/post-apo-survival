// dialogue.js — kolejka kwestii rodziny i Kronika.
// Separacja warstw:
// - State:    createDialogueState()
// - Logic:    queueDialogue(), dismissDialogue(), recordChronicle(), updateDialogue()
// - View:  createDialogueView() w js/dialogueView.js

const VALID_ROLES = new Set(['father', 'mother', 'child']);
const RECENT_LINES_LIMIT = 5;
const CHRONICLE_LIMIT = 60;
const DEFAULT_DURATION_SEC = 4.2;
const FADE_IN_SEC = 0.18;
const FADE_OUT_SEC = 0.3;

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
    hint: entry.hint,
    elapsed: 0,
    alpha: 0
  };
}

/** Pobiera następną kwestię ze stosu i inicjalizuje jej stan. */
function activateNextDialogue(state) {
  if (!Array.isArray(state.queue) || !state.queue.length) {
    state.active = null;
    state.stackPeak = 0;
    return;
  }
  const next = state.queue.shift();
  state.active = createActiveDialogue(next);
}

/**
 * Tworzy początkowy stan systemu dialogowego oraz Kroniki.
 * @returns {{ active: object|null, queue: Array, stackPeak: number, recentLines: Array<string>, chronicle: Array }}
 */
export function createDialogueState() {
  return {
    active: null,
    queue: [],
    stackPeak: 0,
    recentLines: [],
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
  if (state.onRecord) state.onRecord(cleanText);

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
 * @param {{ speakerRole?: 'father'|'mother'|'child'|null, text: string, duration?: number, priority?: boolean, autoDismiss?: boolean, hint?: string }} options `hint`: podpis o sterowaniu (js/controlHints.js)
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
    autoDismiss: options.autoDismiss === true,
    hint: typeof options.hint === 'string' ? options.hint : ''
  };

  if (state.active) {
    state.queue.unshift(state.active);
  }
  state.active = createActiveDialogue(entry);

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
  if (Array.isArray(state.queue) && state.queue.length > 0) {
    activateNextDialogue(state);
  } else {
    state.stackPeak = 0;
  }
  return true;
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
      return;
    }
  }

  state.active.elapsed += step;

  if (state.active.autoDismiss && state.active.elapsed >= state.active.duration) {
    state.active = null;
    activateNextDialogue(state);
    if (!state.active) {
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
