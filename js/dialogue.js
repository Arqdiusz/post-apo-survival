// dialogue.js — kolejka kwestii rodziny i Kronika.
// Separacja warstw:
// - State:    createDialogueState()
// - Logic:    queueDialogue(), dismissDialogue(), recordChronicle(), updateDialogue()
// - View:  createDialogueView() w js/dialogueView.js

const VALID_ROLES = new Set(['father', 'mother', 'child']);
const RECENT_LINES_LIMIT = 5;
const CHRONICLE_LIMIT = 60;
const FADE_IN_SEC = 0.18;

/** Ogranicza wartość liczbową do przedziału [min, max]. */
function clamp(value, min, max) {
  return value < min ? min : (value > max ? max : value);
}

/** Normalizuje rolę mówcy do dozwolonego zestawu lub `null`. */
function normalizeRole(role) {
  return VALID_ROLES.has(role) ? role : null;
}

/** Kwestia pojawia się łagodnie i zostaje, aż ktoś ją zamknie. */
const getAlpha = (elapsed) => clamp(elapsed / FADE_IN_SEC, 0, 1);

/** Tworzy obiekt aktywnego dymku dialogowego na podstawie wpisu. */
function createActiveDialogue(entry) {
  return {
    speakerRole: entry.speakerRole,
    text: entry.text,
    isBrief: entry.isBrief,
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
 * @param {{ speakerRole?: 'father'|'mother'|'child'|null, text: string, priority?: boolean, isBrief?: boolean }} options `isBrief`: drobna uwaga, następna kwestia ją zastępuje zamiast odkładać na stos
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

  const entry = {
    speakerRole: normalizeRole(options.speakerRole),
    text: rawText,
    isBrief: options.isBrief === true
  };

  if (state.active && !state.active.isBrief) {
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
 * Aktualizuje płynne pojawianie się aktywnej kwestii.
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
  state.active.alpha = getAlpha(state.active.elapsed);
}
