// worldCondition.js — odmiana świata po przeczekanej pogodzie (`docs/WORLD_CONDITION_SPEC.md`).
// Na razie jedna: podtopienia. Geografia i numer świata się nie zmieniają, dochodzi tylko warstwa wody.
// Poziom liczy się wprost z godziny gry i zmienia się przy postoju lub odpoczynku, nigdy w trakcie marszu.

export const FLOOD = Object.freeze({
  firstGameHour: 33,  // gra zaczyna się o 9:00, więc pierwsza doba jest zawsze sucha
  cooldownHours: 24,  // przerwa po opadnięciu wody
  minHours: 36,
  extraHours: 24,     // dodatkowy czas przy najsilniejszym froncie
  maxLevel: 3,
  stepHours: 3        // o tyle godzin opada każdy poziom na końcu
});

// Głębokość 0–1 z `sampleFloodDepth`: do kostek albo do kolan. Płycej niż `min` jest tylko mokro.
export const WADING = Object.freeze({ min: 0.06, knee: 0.5, ankleSpeed: 0.85, kneeSpeed: 0.55, coldMultiplier: 1.15 });

export function getFloodLevel(condition, gameHours) {
  if (!condition || condition.type !== 'flooded') return 0;
  return Math.max(0, Math.min(FLOOD.maxLevel, Math.ceil((condition.endsAt - gameHours) / FLOOD.stepHours)));
}

/** Front, który skończył się wylewem. Trwa jeszcze faza „po ulewie” albo skończyła się podczas snu. */
function isFloodingFront(cycle, gameHours) {
  return Boolean(cycle) && cycle.decayFloodLevel > 0 && gameHours >= cycle.frontEndHours;
}

/**
 * Wywołuj po odpoczynku pod dachem. `cycleBefore` to cykl pogody sprzed odpoczynku.
 * Zwraca `true`, gdy właśnie zaczęły się podtopienia.
 */
export function tryStartFlood(survivalState, weatherState, cycleBefore) {
  const hours = weatherState.gameHours;
  const previous = survivalState.worldCondition;
  if (hours < FLOOD.firstGameHour) return false;
  if (previous && hours < previous.endsAt + FLOOD.cooldownHours) return false;
  const cycle = [weatherState._cycle, cycleBefore].find((c) => isFloodingFront(c, hours));
  if (!cycle) return false;
  survivalState.worldCondition = { type: 'flooded', endsAt: hours + FLOOD.minHours + FLOOD.extraHours * cycle.frontIntensity };
  return true;
}

export function sanitizeWorldCondition(raw) {
  return raw && raw.type === 'flooded' && Number.isFinite(raw.endsAt) ? { type: 'flooded', endsAt: raw.endsAt } : null;
}
