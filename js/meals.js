// meals.js — wspólne posiłki rodziny (śniadanie, obiad, kolacja) i premie z jedzenia.
// Czysta logika bez DOM; liczby i uzasadnienie: docs/GAME_RULES.md §2, raport docs/MEALS_SPEC.md.

/** Premia po posiłku pod gołym niebem i pod dachem (decyzja Arka: dach daje więcej). Dania z garnka są zawsze pod dachem. */
const BUFF_HOURS = 6;
export const ROOF_BUFF_HOURS = 10;
const MAX_BUFF_HOURS = 2 * ROOF_BUFF_HOURS;
export const getBuffHours = (isUnderRoof) => (isUnderRoof ? ROOF_BUFF_HOURS : BUFF_HOURS);
/** Ten sam posiłek najwcześniej po tylu godzinach; działa też, gdy rodzina śpi w dzień. */
const MEAL_GAP_HOURS = 12;
/** Po noclegu śniadanie jest możliwe o każdej porze, przez tyle godzin od pobudki. */
const WAKE_GRACE_HOURS = 2;
const RHYTHM_HOURS = 20;
export const RHYTHM_MORALE = 5;

/** Efekt dla każdej osoby. Woda jest dzielona na troje tak jak przy postoju w drodze. */
/* W opisach `{h}` to długość premii. Pory celowo się zazębiają (Arek); `to` powyżej 24 to godziny po północy. */
export const MEALS = Object.freeze([
  Object.freeze({
    id: 'breakfast', name: 'Śniadanie', accusative: 'śniadanie', hours: 0.75, from: 6, to: 12,
    cost: Object.freeze({ food: 1, water: 1 }), food: 10, water: 20, warmth: 2,
    desc: 'Marsz jest szybszy i mniej męczy przez {h} h. Następny wspólny posiłek w tym czasie przedłuży premię i zmieni ją na swoją.',
    buff: Object.freeze({ id: 'breakfast', label: 'Rozbudzeni', moveSpeed: 1.1, fatigueRate: 0.9 })
  }),
  Object.freeze({
    id: 'lunch', name: 'Obiad', accusative: 'obiad', hours: 1.5, from: 11, to: 17,
    cost: Object.freeze({ food: 1, water: 1, wood: 1 }), food: 18, water: 20, warmth: 7,
    desc: 'Prosty obiad przy ogniu, także w drodze. Tańszy niż danie z garnka, ale słabszy. Z prądem nie trzeba Opału. Przez {h} h marsz mniej męczy i wolniej marzniecie.',
    buff: Object.freeze({ id: 'lunch', label: 'Ciepły obiad', fatigueRate: 0.8, warmthLoss: 0.8 })
  }),
  Object.freeze({
    id: 'dinner', name: 'Kolacja', accusative: 'kolację', hours: 0.75, from: 16, to: 26,
    cost: Object.freeze({ food: 1, water: 1 }), food: 15, water: 20, warmth: 4,
    desc: 'Nocleg w ciągu {h} h daje więcej sił. Śniadanie i kolacja przed noclegiem poprawiają też morale.',
    buff: Object.freeze({ id: 'dinner', label: 'Ciepły wieczór', restEfficiency: 1.15, warmthLoss: 0.9 })
  })
]);

/**
 * W terenie jest też szybki lunch (pomysł Arka): bez ognia i bez premii, za to krótko. To dodatek, obiad dalej czeka.
 */
export const QUICK_LUNCH = Object.freeze({
  id: 'quickLunch', name: 'Szybki lunch', hours: 0.5, from: MEALS[1].from, to: MEALS[1].to,
  cost: Object.freeze({ food: 1, water: 1 }), food: 12, water: 20, warmth: 0, buff: null,
  desc: 'Na zimno i bez ogniska. Syci i gasi pragnienie, premii nie ma. Obiad możecie zjeść osobno.'
});

/** Ile daje jedna porcja, tak samo jak przy „jedz” i „pij”. */
export const PORTION = Object.freeze({ food: 30, water: 60 });
/** Po posiłku nikt nie powinien mieć mniej: status „głodny” i „spragniony” zaczyna się poniżej 50. */
const FULL_FROM = 55;
const FILL_TO = 60;

/**
 * Posiłek dla rodziny w jej obecnym stanie. Głodna rodzina zjada dodatkowe porcje z zapasów, po zwykłym przeliczniku,
 * a gdy ich brakuje, więcej dostaje najbardziej głodna osoba.
 * @returns {{ cost: object, gains: object, isEnough: boolean }} `gains[rola]` to przyrost jedzenia i wody
 */
export function planMeal(meal, baseCost, members, inventory) {
  const cost = { ...baseCost };
  const gains = Object.fromEntries(Object.keys(members).map((role) => [role, {}]));
  let isEnough = true;
  for (const [need, portion] of Object.entries(PORTION)) {
    const after = Object.entries(members).map(([role, m]) => ({ role, value: m[need] + meal[need] }));
    const isHungry = after.some((p) => p.value < FULL_FROM);
    const missing = isHungry ? after.reduce((sum, p) => sum + Math.max(0, FILL_TO - p.value), 0) : 0;
    const wanted = Math.ceil(missing / portion);
    const extra = Math.max(0, Math.min(wanted, (inventory[need] ?? 0) - baseCost[need]));
    if (extra < wanted) isEnough = false;
    for (let points = extra * portion; points > 0; points--) after.reduce((low, p) => (p.value < low.value ? p : low)).value++;
    for (const p of after) gains[p.role][need] = p.value - members[p.role][need];
    cost[need] += extra;
  }
  return { cost, gains, isEnough };
}

const SMALL_MEALS = new Set(MEALS.map((meal) => meal.id));

/** Godziny gry (od początku rozgrywki), w których rodzina ostatnio jadła, wstała i dostała nagrodę za rytm dnia. */
export function createMealState() {
  return { breakfast: null, lunch: null, quickLunch: null, dinner: null, wokeAt: null, rhythmAt: null };
}

/** Posiłek, na który jest teraz pora, albo `null`. Gdy pora jest na dwa, pierwszy jest obiad, bo syci najmocniej. */
export function getOpenMeal(mealState, gameHours) {
  const open = MEALS.filter((meal) => !getMealWait(meal, mealState, gameHours));
  return open.find((meal) => meal.id === 'lunch') ?? open[0] ?? null;
}

/** Powód, dla którego tego posiłku nie da się teraz zjeść, albo pusty tekst, gdy jest na niego pora. */
export function getMealWait(meal, mealState, gameHours) {
  const last = mealState[meal.id];
  if (last !== null && gameHours - last < MEAL_GAP_HOURS) return 'już jedliście';
  const hour = gameHours % 24;
  const justWoke = mealState.wokeAt !== null && gameHours - mealState.wokeAt <= WAKE_GRACE_HOURS;
  const isTime = (hour >= meal.from && hour < meal.to) || hour + 24 < meal.to || (meal.id === 'breakfast' && justWoke);
  return isTime ? '' : `w godz. ${meal.from}–${meal.to % 24}`;
}

/**
 * Jedna premia naraz. Śniadanie przedłuża się raz o następny posiłek i przechodzi w jego premię,
 * a obiad i kolacja nie kasują mocniejszej premii gotowanego dania.
 */
export function applyMealBuff(member, buff, isUnderRoof) {
  const current = member.buff;
  if (current && SMALL_MEALS.has(buff.id) && !SMALL_MEALS.has(current.id)) return;
  let hours = getBuffHours(isUnderRoof);
  if (current?.id === 'breakfast' && buff.id !== 'breakfast') hours = Math.min(MAX_BUFF_HOURS, current.hours + hours);
  else if (current?.id === buff.id) hours = Math.max(hours, current.hours);
  member.buff = { ...buff, hours };
}

const BONUS_WORDS = [
  ['moveSpeed', () => 'idziecie raźniej'],
  ['fatigueRate', (v) => `marsz męczy ${v <= 0.7 ? 'dużo' : v <= 0.85 ? 'wyraźnie' : 'trochę'} mniej`],
  ['warmthLoss', () => 'wolniej marzniecie'],
  ['fatigueRecovery', () => 'sen daje dużo więcej sił'],
  ['restEfficiency', () => 'sen daje więcej sił'],
  ['sleepHealing', () => 'sen leczy'],
  ['sleepHealth', () => 'sen leczy lepiej'],
  ['healthRegen', () => 'zdrowie powoli wraca'],
  ['illnessRecovery', () => 'choroba szybciej mija']
];

/** Premie, które teraz działają: nazwa i wyjaśnienie, bez liczb. Wywar jest osobno, bo działa obok premii z posiłku. */
export function listBonuses({ members: { father } }) {
  return [father.buff, father.brew].filter(Boolean).map((bonus) => {
    const words = BONUS_WORDS.filter(([key]) => bonus[key]).map(([key, say]) => say(bonus[key])).join(', ');
    const left = bonus.hours < 1.5 ? 'Zaraz minie.' : bonus.hours < 4 ? 'Potrwa jeszcze trochę.' : 'Potrwa jeszcze długo.';
    return { id: bonus.id, name: bonus.label.toLowerCase(), text: `${words[0].toUpperCase()}${words.slice(1)}. ${left}` };
  });
}

/** Zapisuje pobudkę. Zwraca `true`, gdy tej doby było śniadanie i kolacja, najwyżej raz za te same posiłki. */
export function finishNight(mealState, sleptAt, hours) {
  const since = Math.max(sleptAt - RHYTHM_HOURS, mealState.rhythmAt ?? 0);
  const inRhythm = [mealState.breakfast, mealState.dinner].every((at) => at !== null && at > since);
  mealState.wokeAt = sleptAt + hours;
  if (inRhythm) mealState.rhythmAt = sleptAt;
  return inRhythm;
}

export function sanitizeMealState(raw) {
  const out = createMealState();
  for (const key of Object.keys(out)) if (Number.isFinite(raw?.[key])) out[key] = Math.max(0, raw[key]);
  return out;
}
