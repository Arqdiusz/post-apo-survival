// heat.js — upał: pragnienie, przegrzanie w słońcu, ulga w cieniu i udar (docs/WEATHER_DIFFICULTY_SPEC.md §2).
// Gdzie jest cień, mówi js/sunShadow.js (`isInShade`); potrzeby rodziny liczy js/familyNeeds.js.

/** Progi i tempa w godzinach gry (1 h to ok. 80 s). Udar przychodzi dopiero po trzech ostrzeżeniach. */
export const HEAT = Object.freeze({
  fromHour: 10,
  toHour: 18,
  minClarity: 0.5,
  sun: Object.freeze({ water: 1.8, fatigue: 1.2 }),
  shade: Object.freeze({ water: 1.3, fatigue: 1 }),
  hintAt: 0.3,
  warnAt: 1.5,
  weakAt: 2.5,
  strokeAt: 4,
  /** Przy tak małej ilości wody w najsłabszej osobie słońce bierze szybciej. */
  thirstyBelow: 45,
  thirstyRate: 1.4,
  coolShade: 1.5,
  coolAway: 3,
  drink: 0.5,
  weakSpeed: 0.85,
  strokeSpeed: 0.8,
  strokeRestHours: 2,
  strokeHealth: 15,
  strokeHealthFloor: 35
});

const LINES = Object.freeze({
  hint: { speakerRole: 'mother', text: 'Ale praży. Idźmy cieniem, pod drzewami.' },
  warn: { speakerRole: 'child', text: 'Głowa mnie boli od tego słońca… Usiądziemy gdzieś w cieniu?' },
  weak: { speakerRole: 'father', text: 'Nogi mam jak z waty. Cień i woda, zanim ktoś nam padnie.' },
  better: { speakerRole: 'mother', text: 'Już lepiej. Ale dalej idziemy cieniem.' }
});
const STROKE_LINES = Object.freeze({
  father: { speakerRole: 'mother', text: 'Ojciec ma udar. Do cienia, natychmiast, i niech odpocznie.' },
  mother: { speakerRole: 'father', text: 'Matka słania się na nogach. To udar. Szybko do cienia!' },
  child: { speakerRole: 'mother', text: 'Dziecko całe płonie, to udar. Do cienia, natychmiast!' }
});
const LEVELS = ['hint', 'warn', 'weak'];

/** `exposure`: ile słońca rodzina ma w sobie; `told`: ile ostrzeżeń już padło; `mode`: gdzie stoi teraz. */
export const createHeatState = () => ({ exposure: 0, told: 0, stroke: null, mode: null, news: null });

export function sanitizeHeat(raw) {
  const role = ['father', 'mother', 'child'].find((r) => r === raw?.stroke?.role);
  return {
    ...createHeatState(),
    exposure: Number.isFinite(raw?.exposure) ? Math.max(0, Math.min(HEAT.strokeAt, raw.exposure)) : 0,
    told: [0, 1, 2, 3].includes(raw?.told) ? raw.told : 0,
    stroke: role ? { role, rest: Number.isFinite(raw.stroke.rest) ? Math.max(0, Math.min(HEAT.strokeRestHours, raw.stroke.rest)) : HEAT.strokeRestHours } : null
  };
}

/** Czy o tej porze i przy tym niebie słońce grozi przegrzaniem. */
export function isScorching({ type, gameHours }, clarity) {
  const hour = gameHours % 24;
  return type === 'heat' && clarity > HEAT.minClarity && hour >= HEAT.fromHour && hour < HEAT.toHour;
}

/** Najbardziej narażona osoba: ta, która najmniej piła; Dziecko znosi upał gorzej. */
const getWeakest = (members) => Object.keys(members).reduce((low, role) => {
  const score = (r) => members[r].water - (r === 'child' ? 10 : 0);
  return score(role) < score(low) ? role : low;
});

/**
 * Przesuwa upał o `dtHours`. `mode`: 'sun', 'shade' albo `null` (pod dachem i gdy nie praży). Nowina czeka w `heat.news`.
 * @param {number} rate tempo z poziomu trudności
 */
export function tickHeat(heat, members, dtHours, mode, rate = 1) {
  heat.mode = mode;
  if (mode === 'sun') {
    const isThirsty = Object.values(members).some((m) => m.water < HEAT.thirstyBelow);
    heat.exposure += dtHours * rate * (isThirsty ? HEAT.thirstyRate : 1);
  } else {
    heat.exposure = Math.max(0, heat.exposure - dtHours * (mode === 'shade' ? HEAT.coolShade : HEAT.coolAway));
  }
  if (heat.stroke) {
    heat.exposure = Math.min(heat.exposure, HEAT.weakAt);
    if (mode === 'sun') return;
    heat.stroke.rest -= dtHours;
    if (heat.stroke.rest > 0) return;
    heat.stroke = null;
    heat.told = 1;
    heat.news = LINES.better;
    return;
  }
  if (heat.exposure >= HEAT.strokeAt) {
    const role = getWeakest(members);
    const m = members[role];
    m.health = m.health <= HEAT.strokeHealthFloor ? m.health : Math.max(HEAT.strokeHealthFloor, m.health - HEAT.strokeHealth);
    m.fatigue = Math.min(100, m.fatigue + 15);
    heat.stroke = { role, rest: HEAT.strokeRestHours };
    heat.exposure = HEAT.weakAt;
    heat.news = STROKE_LINES[role];
    return;
  }
  const level = [HEAT.hintAt, HEAT.warnAt, HEAT.weakAt].filter((from) => heat.exposure >= from).length;
  if (level > heat.told) {
    heat.told = level;
    heat.news = LINES[LEVELS[level - 1]];
  } else if (mode !== 'sun' && level < heat.told) {
    // Ostrzeżenie może wrócić dopiero po prawdziwym ochłonięciu, a pierwsza wzmianka nazajutrz
    const back = [0, HEAT.hintAt, HEAT.warnAt - 0.7, HEAT.weakAt - 0.7][heat.told];
    if (heat.told > 1 && heat.exposure < back) heat.told--;
    else if (heat.told === 1 && mode === null && heat.exposure === 0) heat.told = 0;
  }
}

/** Łyk wody chłodzi całą rodzinę. */
export function coolByDrink(heat) {
  heat.exposure = Math.max(0, heat.exposure - HEAT.drink);
}

export const isOverheated = (heat) => heat.exposure >= HEAT.weakAt || Boolean(heat.stroke);
