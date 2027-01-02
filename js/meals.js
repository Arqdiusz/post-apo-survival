// meals.js — wspólne posiłki rodziny (śniadanie, obiad, kolacja) i premie z jedzenia.
// Czysta logika bez DOM; liczby i uzasadnienie: docs/GAME_RULES.md §2, raport docs/MEALS_SPEC.md.

/** Premia po posiłku pod gołym niebem i pod dachem (decyzja Arka: dach daje więcej). Dania z garnka są zawsze pod dachem. */
const BUFF_HOURS = 6;
export const ROOF_BUFF_HOURS = 10;
/** Skromne danie działa krócej. */
export const MODEST_HOURS = 6;
/** Mniejszy posiłek przedłuża premię z ciepłego dania: pod dachem i w terenie. */
const EXTRA_HOURS = Object.freeze({ roof: 3, field: 2 });
const MAX_BUFF_HOURS = 16;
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
    desc: 'Tanie i szybkie. Przez {h} h idziecie szybciej i trochę mniej się męczycie.',
    buff: Object.freeze({ id: 'breakfast', label: 'Rozbudzeni', moveSpeed: 1.1, fatigueRate: 0.9 })
  }),
  Object.freeze({
    id: 'hearty', slot: 'breakfast', name: 'Obfite śniadanie', accusative: 'śniadanie', hours: 1.5, from: 6, to: 12,
    cost: Object.freeze({ food: 2, water: 1, wood: 1 }), food: 28, water: 20, warmth: 8,
    desc: 'Zamiast zwykłego śniadania, gdy czeka was ciężka droga. Przez {h} h idzie się najszybciej, a mróz, upał, deszcz i wiatr mniej dają się we znaki. Przed uderzeniem gradu nie chroni. Obiad przedłuża tę premię. Z prądem nie trzeba Opału.',
    buff: Object.freeze({ id: 'hearty', label: 'Zahartowani', moveSpeed: 1.15, fatigueRate: 0.85, weather: 0.7 })
  }),
  Object.freeze({
    id: 'lunch', name: 'Obiad', accusative: 'obiad', hours: 1.5, from: 11, to: 17,
    cost: Object.freeze({ food: 1, water: 1, wood: 1 }), food: 18, water: 20, warmth: 7,
    desc: 'Prosty obiad przy ogniu, także w drodze. Z prądem nie trzeba Opału. Przez {h} h marsz mniej męczy i wolniej marzniecie.',
    buff: Object.freeze({ id: 'lunch', label: 'Ciepły obiad', fatigueRate: 0.8, warmthLoss: 0.8 })
  }),
  Object.freeze({
    id: 'dinner', name: 'Kolacja', accusative: 'kolację', hours: 0.75, from: 16, to: 26,
    cost: Object.freeze({ food: 1, water: 1 }), food: 15, water: 20, warmth: 4,
    desc: 'Nocleg w ciągu {h} h daje więcej sił. Śniadanie i kolacja przed noclegiem poprawiają też nastrój.',
    buff: Object.freeze({ id: 'dinner', label: 'Ciepły wieczór', restEfficiency: 1.15, warmthLoss: 0.9 })
  })
]);

const LUNCH = MEALS.find((meal) => meal.id === 'lunch');

/**
 * W terenie jest też szybki lunch (pomysł Arka): bez ognia i bez własnej premii, za to krótko. To dodatek, obiad dalej czeka.
 */
export const QUICK_LUNCH = Object.freeze({
  id: 'quickLunch', name: 'Szybki lunch', hours: 0.5, from: LUNCH.from, to: LUNCH.to,
  cost: Object.freeze({ food: 1, water: 1 }), food: 12, water: 20, warmth: 0, buff: null,
  desc: 'Na zimno i bez ogniska. Syci i gasi pragnienie. Własnej premii nie ma, ale przedłuża tę z ciepłego posiłku. Obiad możecie zjeść osobno.'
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

/** Oba śniadania to ten sam posiłek dnia. */
export const getSlot = (meal) => meal.slot ?? meal.id;

/** Godziny gry (od początku rozgrywki), w których rodzina ostatnio jadła, wstała i dostała nagrodę za rytm dnia. `pot_`: ciepłe danie zjedzone w tej porze. */
export function createMealState() {
  return { breakfast: null, lunch: null, quickLunch: null, dinner: null, pot_breakfast: null, pot_lunch: null, pot_dinner: null, wokeAt: null, rhythmAt: null };
}

/** Posiłek, na który jest teraz pora i którego nie zastąpiło ciepłe danie, albo `null`. Gdy pora jest na dwa, pierwszy jest obiad, bo syci najmocniej. */
export function getOpenMeal(mealState, gameHours) {
  const open = MEALS.filter((meal) => !getMealWait(meal, mealState, gameHours) && !wasRecent(mealState[`pot_${getSlot(meal)}`], gameHours));
  return open.find((meal) => meal.id === 'lunch') ?? open[0] ?? null;
}

const wasRecent = (at, gameHours) => at !== null && gameHours - at < MEAL_GAP_HOURS;

/** Powód, dla którego tego posiłku nie da się teraz zjeść, albo pusty tekst, gdy jest na niego pora. */
export function getMealWait(meal, mealState, gameHours) {
  if (wasRecent(mealState[getSlot(meal)], gameHours)) return 'już jedliście';
  const hour = gameHours % 24;
  const justWoke = mealState.wokeAt !== null && gameHours - mealState.wokeAt <= WAKE_GRACE_HOURS;
  const isTime = (hour >= meal.from && hour < meal.to) || hour + 24 < meal.to || (getSlot(meal) === 'breakfast' && justWoke);
  return isTime ? '' : `w godz. ${meal.from}–${meal.to % 24}`;
}

/*
 * Trzy miejsca na premie (decyzja Arka): `buff` to jedna premia główna z ciepłego dania, `boost` to mała premia
 * z mniejszego posiłku, `brew` to wywar. Działają obok siebie.
 */
export const PREMIUM_SLOTS = Object.freeze(['buff', 'boost', 'brew']);
const SMALL_IDS = new Set(MEALS.map((meal) => meal.id));
const isModest = (buff) => buff.id.endsWith('_small');
const prolong = (buff, hours) => { buff.hours = Math.max(buff.hours, Math.min(MAX_BUFF_HOURS, buff.hours + hours)); };

/** Iloczyn mnożnika (np. `fatigueRate`) ze wszystkich działających premii. */
export const getPremium = (member, key) => PREMIUM_SLOTS.reduce((product, slot) => product * (member[slot]?.[key] ?? 1), 1);
/** Suma dodatku (np. `healthRegen`) ze wszystkich działających premii. */
export const getPremiumSum = (member, key) => PREMIUM_SLOTS.reduce((sum, slot) => sum + (member[slot]?.[key] ?? 0), 0);

/** Nowe ciepłe danie zastępuje poprzednie, ale skromne nigdy nie kasuje pełnego, tylko je przedłuża. */
export function applyDishBuff(member, buff) {
  const { buff: current } = member;
  if (current && isModest(buff) && !isModest(current)) return prolong(current, EXTRA_HOURS.roof);
  const hours = isModest(buff) ? MODEST_HOURS : ROOF_BUFF_HOURS;
  member.buff = { ...buff, hours: current?.id === buff.id ? Math.max(hours, current.hours) : hours };
}

/** Mniejszy posiłek przedłuża premię główną i daje swoją małą; obiad nie kasuje obfitego śniadania, tylko je przedłuża. */
export function applySmallMeal(member, buff, isUnderRoof) {
  const extra = isUnderRoof ? EXTRA_HOURS.roof : EXTRA_HOURS.field;
  if (member.buff) prolong(member.buff, extra);
  if (!buff) return;
  if (buff.id === 'lunch' && member.boost?.id === 'hearty') prolong(member.boost, extra);
  else member.boost = { ...buff, hours: getBuffHours(isUnderRoof) };
}

/** Starszy zapis trzymał premię z mniejszego posiłku w miejscu głównej. */
export function splitPremiums(member) {
  if (!member.buff || !SMALL_IDS.has(member.buff.id)) return member;
  return { ...member, buff: null, boost: member.boost ?? member.buff };
}

const BONUS_WORDS = [
  ['moveSpeed', (v) => (v > 1.1 ? 'idziecie dużo raźniej' : 'idziecie raźniej')],
  ['weather', () => 'mróz, upał, deszcz i wiatr mniej dają się we znaki'],
  ['fatigueRate', (v) => `marsz męczy ${v <= 0.7 ? 'dużo' : v <= 0.8 ? 'wyraźnie' : 'trochę'} mniej`],
  ['warmthLoss', (v) => (v <= 0.75 ? 'dużo wolniej marzniecie' : 'wolniej marzniecie')],
  ['fatigueRecovery', () => 'sen daje dużo więcej sił'],
  ['restEfficiency', (v) => (v >= 1.3 ? 'sen i postój dają dużo więcej sił' : 'sen daje więcej sił')],
  ['restMorale', () => 'po nocy w cieple wraca dobry nastrój'],
  ['sleepHealing', () => 'sen leczy'],
  ['sleepHealth', () => 'sen leczy lepiej'],
  ['healthRegen', () => 'zdrowie powoli wraca'],
  ['illnessRecovery', () => 'choroba szybciej mija'],
  ['injuryRecovery', () => 'urazy szybciej się goją']
];

/** Premie, które teraz działają: nazwa i wyjaśnienie, bez liczb. */
export function listBonuses({ members: { father } }) {
  return PREMIUM_SLOTS.filter((slot) => father[slot]).map((slot) => {
    const bonus = father[slot];
    const words = BONUS_WORDS.filter(([key]) => bonus[key]).map(([key, say]) => say(bonus[key])).join(', ');
    const left = bonus.hours < 1.5 ? 'Zaraz minie.' : bonus.hours < 4 ? 'Potrwa jeszcze trochę.' : 'Potrwa jeszcze długo.';
    return { id: bonus.id, title: slot === 'buff' ? 'Premia' : 'Dodatek', name: bonus.label.toLowerCase(), text: `${words[0].toUpperCase()}${words.slice(1)}. ${left}` };
  });
}

/** Zdanie na górze panelu „Posiłki”: co działa i co się stanie z premią. */
export function describeMainPremium({ members: { father } }, isInterior) {
  const { buff } = father;
  if (!buff) return isInterior ? 'Ciepły posiłek daje jedną premię: na marsz, na odpoczynek albo na leczenie.' : `Pod gołym niebem premia z posiłku trwa ${BUFF_HOURS} h.`;
  const name = `Działa premia: ${buff.label.toLowerCase()}.`;
  if (!isInterior) return `${name} Posiłek ją przedłuży.`;
  return `${name} ${isModest(buff) ? 'Nowe danie ją zastąpi' : 'Nowe pełne danie ją zastąpi, skromne tylko przedłuży'}. Mniejsze posiłki też ją przedłużają.`;
}

/** Zapisuje pobudkę. Zwraca `true`, gdy tej doby było śniadanie i kolacja, najwyżej raz za te same posiłki. */
export function finishNight(mealState, sleptAt, hours) {
  const since = Math.max(sleptAt - RHYTHM_HOURS, mealState.rhythmAt ?? 0);
  const inRhythm = ['breakfast', 'dinner'].every((id) => [mealState[id], mealState[`pot_${id}`]].some((at) => at !== null && at > since));
  mealState.wokeAt = sleptAt + hours;
  if (inRhythm) mealState.rhythmAt = sleptAt;
  return inRhythm;
}

export function sanitizeMealState(raw) {
  const out = createMealState();
  for (const key of Object.keys(out)) if (Number.isFinite(raw?.[key])) out[key] = Math.max(0, raw[key]);
  return out;
}
