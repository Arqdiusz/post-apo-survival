// worldCondition.js — odmiana świata po przeczekanej pogodzie (`docs/WORLD_CONDITION_SPEC.md`).
// Podtopienia albo śnieg. Geografia i numer świata się nie zmieniają, dochodzi tylko warstwa wody lub śniegu.
// Poziom liczy się wprost z godziny gry i zmienia się przy postoju lub odpoczynku, nigdy w trakcie marszu.

export const CONDITION = Object.freeze({
  firstGameHour: 33,  // gra zaczyna się o 9:00, więc pierwsza doba jest zawsze zwykła
  cooldownHours: 24,  // przerwa między odmianami
  maxLevel: 3,
  stepHours: 3        // o tyle godzin ustępuje każdy poziom na końcu
});

// Czas trwania: `minHours` i do `extraHours` więcej przy najsilniejszym froncie
export const FLOOD = Object.freeze({ minHours: 36, extraHours: 24 });
export const SNOW = Object.freeze({ minHours: 48, extraHours: 24, minIntensity: 0.45, minFallHours: 2 });

// Głębokość 0–1 z `sampleFloodDepth`: do kostek albo do kolan. Płycej niż `min` jest tylko mokro.
export const WADING = Object.freeze({ min: 0.06, knee: 0.5, ankleSpeed: 0.85, kneeSpeed: 0.55, coldMultiplier: 1.15 });

// Marsz po śniegu: drogą lżej niż polem, najgorzej w zaspie. Od `iceLevel` rzeki i jeziora są przejściem.
export const SNOW_WALK = Object.freeze({ road: 0.9, field: 0.8, drift: 0.65, coldMultiplier: 1.4, hungerMultiplier: 1.2, iceLevel: 2, iceHoleMinutes: 10, iceHoleFatigue: 8 });

const TYPES = new Set(['flooded', 'snow']);

/** Poziom 0–3 odmiany `type`; 0, gdy trwa inna albo żadna. */
export function getConditionLevel(condition, type, gameHours) {
  if (!condition || condition.type !== type) return 0;
  return Math.max(0, Math.min(CONDITION.maxLevel, Math.ceil((condition.endsAt - gameHours) / CONDITION.stepHours)));
}

/** Front, który skończył się wylewem. Trwa jeszcze faza „po ulewie” albo skończyła się podczas snu. */
const isFloodingFront = (cycle, hours) => cycle.decayFloodLevel > 0 && hours >= cycle.frontEndHours;
/** Śnieżyca, która zdążyła zasypać okolicę. */
const isSnowFront = (cycle, hours) =>
  cycle.frontType === 'snow' && cycle.frontIntensity >= SNOW.minIntensity && hours >= cycle.frontStartHours + SNOW.minFallHours;

/**
 * Wywołuj po odpoczynku pod dachem. `cycleBefore` to cykl pogody sprzed odpoczynku.
 * Zwraca `true`, gdy właśnie zaczęła się nowa odmiana świata.
 */
export function tryStartCondition(survivalState, weatherState, cycleBefore) {
  const hours = weatherState.gameHours;
  const previous = survivalState.worldCondition;
  if (hours < CONDITION.firstGameHour) return false;
  if (previous && hours < previous.endsAt + CONDITION.cooldownHours) return false;
  const cycles = [weatherState._cycle, cycleBefore].filter(Boolean);
  const start = (type, rule, cycle) => {
    survivalState.worldCondition = { type, endsAt: hours + rule.minHours + rule.extraHours * cycle.frontIntensity };
    return true;
  };
  const flood = cycles.find((c) => isFloodingFront(c, hours));
  if (flood) return start('flooded', FLOOD, flood);
  const snow = cycles.find((c) => isSnowFront(c, hours));
  return snow ? start('snow', SNOW, snow) : false;
}

export function sanitizeWorldCondition(raw) {
  return raw && TYPES.has(raw.type) && Number.isFinite(raw.endsAt) ? { type: raw.type, endsAt: raw.endsAt } : null;
}
