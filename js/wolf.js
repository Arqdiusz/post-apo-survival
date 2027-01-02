// wolf.js — zasady spotkania z wilkiem (docs/WOLF_FIGHT_SPEC.md, decyzje Arka z 2027-01-02).
// - Starcie to ostateczność: najpierw ślady i obejście, potem odstraszanie, na końcu nóż.
// - Jedno dotknięcie na turę wybiera wspólny plan: Dziecko, Matka i Ojciec działają razem.
// - Wilk pokazuje zamiar przed ruchem i rusza na tego, kto zwrócił jego uwagę. Wycofać można się zawsze.
// Czysta logika bez DOM i rysunku. Scena: js/wolfScene.js, rysunek: js/wolfArt.js.

import { createInjury, isLaidUp } from './injuries.js';
import { addStrain } from './bodyLuck.js';
import { getHuntingSkill } from './hunting.js';

export const WOLF = Object.freeze({
  maxTurns: 5,
  maxMeetings: 3,
  firstAfterHours: 5, // od pierwszej pobudki
  gapHours: 72,
  avoidedGapHours: 24, // wilk, którego rodzina obeszła, wraca szybciej
  fedGapHours: 48, // kto dostał jedzenie, ten go szuka
  minuteChance: 0.012, // na minutę gry marszu skrajem lasu
  edge: Object.freeze({ from: -130, to: 70 }), // px od brzegu lasu
  minutes: 12,
  deepChance: Object.freeze({ mild: 0.15, fair: 0.3, harsh: 0.45 }),
  ease: Object.freeze({ mild: 0.1, fair: 0, harsh: -0.08 }),
  childHealthFloor: 25
});

/** Dlaczego ten wilk podchodzi. `nerve` to odwaga, której rodzina nie widzi; przy zerze odchodzi. */
export const WOLF_KINDS = Object.freeze({
  curious: Object.freeze({ nerve: 2, intents: { watch: 5, waver: 3 }, isHarmless: true }),
  hungry: Object.freeze({ nerve: 4, intents: { watch: 3, circle: 4, crouch: 2 }, childFocus: 0.6 }),
  guard: Object.freeze({ nerve: 5, intents: { watch: 5, circle: 1, crouch: 2 }, childFocus: 0.2 }),
  hurt: Object.freeze({ nerve: 3, intents: { watch: 2, crouch: 3, waver: 3 }, childFocus: 0.33 })
});

/** Szansa planu przeciw zamiarowi. Żaden plan nie jest najlepszy na wszystko. */
const CHANCES = Object.freeze({
  noise: { watch: 0.85, circle: 0.6, crouch: 0.4, waver: 0.95 },
  shield: { watch: 0.7, circle: 0.9, crouch: 0.8, waver: 0.7 },
  retreat: { watch: 0.8, circle: 0.4, crouch: 0.3, waver: 0.95 },
  shot: { watch: 0.5, circle: 0.35, crouch: 0.25, waver: 0.45 }, // do tego wprawa Ojca
  strike: { watch: 0.6, circle: 0.5, crouch: 0.7, waver: 0.75 }
});
const KILL_CHANCE = 0.25;
const STRIKE_BITE_CHANCE = 0.75;

export const PLANS = Object.freeze({
  noise: { title: 'Przepłoszyć', text: 'Dziecko rzuca kamykiem, Matka krzyczy, Ojciec tupie' },
  shield: { title: 'Stanąć murem', text: 'Matka zasłania Dziecko, Ojciec staje przed nimi' },
  retreat: { title: 'Cofać się powoli', text: 'nikt nie biegnie, nikt się nie odwraca' },
  shot: { title: 'Strzelić z łuku', text: 'kamyk i krzyk odwracają uwagę, jest czas na jedną strzałę' },
  strike: { title: 'Nóż z bliska', text: 'kamyk i krzyk, Ojciec atakuje i może zostać ranny' },
  food: { title: 'Rzucić jedzenie', text: '-1 Jedzenie, a wilk zapamięta' }
});

const ACC = Object.freeze({ father: 'Ojca', mother: 'Matkę', child: 'Dziecko' });
const GEN = Object.freeze({ father: 'Ojca', mother: 'Matki', child: 'Dziecka' });
/** Zamiar słowami: jedyna podpowiedź, jaką dostaje gracz. */
export const getIntentText = ({ intent, target }) => ({
  watch: `Wilk stoi i patrzy na ${ACC[target]}.`,
  circle: `Wilk zachodzi z boku, od strony ${GEN[target]}.`,
  crouch: `Wilk przywarował. Zaraz skoczy na ${ACC[target]}.`,
  waver: 'Wilk ogląda się na las.'
})[intent];

export const createWolfState = () => ({ met: 0, nextAt: null, isHurt: false });
export const sanitizeWolfState = (raw) => ({
  met: Number.isFinite(raw?.met) ? Math.max(0, Math.floor(raw.met)) : 0,
  nextAt: Number.isFinite(raw?.nextAt) ? raw.nextAt : null,
  isHurt: raw?.isHurt === true
});

/** Kolejny wilk: pierwszy uczy, drugi jest głodny, trzeci pilnuje miejsca. Postrzelony wraca jako ranny. */
export function getNextKind({ met, isHurt }) {
  if (met === 0) return 'curious';
  if (isHurt) return 'hurt';
  return met === 1 ? 'hungry' : 'guard';
}

/** Czy wilk może się teraz pojawić na tej minucie marszu. */
export function canWolfAppear({ wolf, meals, members }, { gameHours, forestDepth }) {
  if (wolf.met >= WOLF.maxMeetings || !Number.isFinite(meals.wokeAt)) return false;
  if (isLaidUp(members.father) || isLaidUp(members.mother)) return false;
  if (gameHours < (wolf.nextAt ?? meals.wokeAt + WOLF.firstAfterHours)) return false;
  return forestDepth > WOLF.edge.from && forestDepth < WOLF.edge.to;
}

/** Rodzina obeszła wilka z daleka. */
export function avoidWolf(survivalState, gameHours) {
  survivalState.wolf.nextAt = gameHours + WOLF.avoidedGapHours;
  for (const m of Object.values(survivalState.members)) m.morale = Math.min(100, m.morale + 1);
}

function pickWeighted(weights, rng) {
  const list = Object.entries(weights).filter(([, w]) => w > 0);
  let roll = rng() * list.reduce((sum, [, w]) => sum + w, 0);
  return (list.find(([, w]) => (roll -= w) < 0) ?? list.at(-1))[0];
}

function chooseIntent(fight, rng) {
  const { intents, childFocus = 0.34 } = WOLF_KINDS[fight.kind];
  const weights = { ...intents };
  if (fight.distance === 2) weights.crouch = 0; // z daleka nie skacze
  if (fight.distance === 0 && weights.crouch) weights.crouch *= 2;
  if (fight.nerve === 1) weights.waver = (weights.waver ?? 0) + 4;
  fight.intent = pickWeighted(weights, rng);
  fight.target = rng() < childFocus ? 'child' : rng() < 0.5 ? 'mother' : 'father';
}

/** `distance`: 2 daleko, 1 blisko, 0 w zwarciu. */
export function createWolfFight(kind, rng) {
  const fight = { kind, nerve: WOLF_KINDS[kind].nerve, distance: 2, intent: 'watch', target: 'child', turn: 0, hasShot: false, bites: 0, lastPlan: null, outcome: null };
  chooseIntent(fight, rng);
  return fight;
}

const isArmed = ({ members }) => !isLaidUp(members.father) && members.father.illness?.stage !== 'acute';

/** Plany do wyboru, najwyżej cztery. Trzy pierwsze są zawsze, więc wyjście nigdy nie znika. */
export function getPlans(fight, survivalState, inventory) {
  const plans = ['noise', 'shield', 'retreat'];
  if (WOLF_KINDS[fight.kind].isHarmless) return plans;
  if (fight.distance === 0) {
    if (isArmed(survivalState)) plans.push('strike');
  } else if (survivalState.hunting.hasBow && !fight.hasShot && isArmed(survivalState)) plans.push('shot');
  else if (fight.kind === 'hungry' && inventory.food > 0) plans.push('food');
  return plans;
}

/** @param {{ isTorchLit: boolean, isDark: boolean, isRough: boolean }} env ogień, noc, ulewa albo wichura */
export function getPlanChance(fight, plan, survivalState, env) {
  const { father } = survivalState.members;
  let p = CHANCES[plan][fight.intent] + (WOLF.ease[survivalState.difficulty] ?? 0);
  if (plan === fight.lastPlan && plan !== 'retreat') p -= 0.2; // do tego samego wilk już przywykł
  if (plan === 'noise') p += (env.isTorchLit ? 0.15 : 0) - (env.isRough ? 0.1 : 0) - (env.isDark && !env.isTorchLit ? 0.1 : 0);
  if (plan === 'shot') p += getHuntingSkill(survivalState.hunting.tries).accuracy * 0.5 - (env.isDark ? 0.2 : 0) - (env.isRough ? 0.1 : 0);
  if (['shot', 'strike', 'shield'].includes(plan)) p -= (father.fatigue > 70 ? 0.1 : 0) + (father.injury ? 0.1 : 0);
  return Math.max(0.1, Math.min(0.95, p));
}

/** Kogo dosięgnie, gdy plan zawiedzie: kto stoi najbliżej albo odwrócił uwagę. */
function getVictim(fight, plan) {
  if (plan === 'shield' || plan === 'strike') return 'father';
  return fight.target;
}

/**
 * Jedna tura. Zmienia `fight` i zwraca, co widać: `{ plan, isOk, bite: {role, isDeep} | null, outcome }`.
 * Wyniki: 'scared', 'escaped', 'bored', 'fed', 'wounded', 'killed', 'mauled'.
 */
export function playTurn(fight, plan, survivalState, env, rng) {
  const { isHarmless } = WOLF_KINDS[fight.kind];
  const isOk = plan === 'food' || rng() < getPlanChance(fight, plan, survivalState, env);
  const turn = { plan, isOk, intent: fight.intent, target: fight.target, bite: null, outcome: null };
  const bite = (role) => {
    if (isHarmless) return;
    const isDeep = role !== 'child' && rng() < (WOLF.deepChance[survivalState.difficulty] ?? WOLF.deepChance.fair);
    turn.bite = { role, isDeep };
    fight.bites++;
  };
  fight.turn++;
  if (plan === 'shot') fight.hasShot = true;

  if (isOk) {
    if (plan === 'noise') fight.nerve -= fight.kind === 'hungry' && fight.turn === 1 ? 1 : 2;
    if (plan === 'shield') fight.nerve -= 1;
    if (plan === 'food') turn.outcome = 'fed';
    if (plan === 'shot') turn.outcome = 'wounded';
    if (plan === 'strike') {
      turn.outcome = rng() < KILL_CHANCE ? 'killed' : 'wounded';
      if (rng() < STRIKE_BITE_CHANCE) bite('father');
    }
    if (plan === 'retreat') {
      if (isHarmless || fight.kind === 'guard' || fight.distance === 2) turn.outcome = 'escaped';
      else fight.distance++;
    }
  } else if (!isHarmless && (fight.intent === 'crouch' || fight.distance === 0)) {
    bite(getVictim(fight, plan));
    fight.distance = 1;
    fight.nerve -= 1;
    if (fight.bites >= 2) turn.outcome = 'mauled';
  } else {
    fight.distance = Math.max(isHarmless ? 1 : 0, fight.distance - 1);
  }
  if (!turn.outcome && fight.nerve <= 0) turn.outcome = 'scared';
  if (!turn.outcome && fight.turn >= WOLF.maxTurns) turn.outcome = 'bored';
  fight.lastPlan = plan;
  fight.outcome = turn.outcome;
  if (!turn.outcome) {
    chooseIntent(fight, rng);
    // Chybiona strzała: wilk od razu szykuje się na tego, kto rzucił kamykiem
    if (plan === 'shot') Object.assign(fight, { intent: fight.distance === 2 ? 'circle' : 'crouch', target: 'child' });
  }
  return turn;
}

/** Ugryzienie. Dziecko dostaje tylko lekką ranę i nigdy od niej nie ginie; dorosły może, a wtedy jest „Zły sen”. */
export function applyBite({ members }, { role, isDeep }, rng) {
  const m = members[role];
  const loss = isDeep ? 24 : 10;
  m.health = role === 'child' ? Math.max(Math.min(m.health, WOLF.childHealthFloor), m.health - loss) : Math.max(0, m.health - loss);
  m.morale = Math.max(0, m.morale - 5);
  if (isDeep && !isLaidUp(m)) m.injury = createInjury('wolfLeg', rng);
  else if (!m.injury) m.injury = createInjury('wolfBite', rng);
}

const MORALE = Object.freeze({ escaped: 1, scared: 2, bored: 0, fed: -1, wounded: -2, killed: -5, mauled: -5 });

/** Rozlicza całe spotkanie: nastrój, zmęczenie, pamięć o wilku. */
export function settleWolf(survivalState, inventory, { kind, outcome }, gameHours) {
  const { members, wolf } = survivalState;
  for (const [role, m] of Object.entries(members)) {
    m.morale = Math.max(0, Math.min(100, m.morale + MORALE[outcome]));
    addStrain(m, role, role === 'father' ? 8 : 5, `wilk:${wolf.met}`);
  }
  if (outcome === 'fed') inventory.food = Math.max(0, inventory.food - 1);
  Object.assign(wolf, {
    met: wolf.met + 1,
    isHurt: outcome === 'wounded' ? true : kind === 'hurt' ? outcome !== 'killed' : false,
    nextAt: gameHours + (outcome === 'fed' ? WOLF.fedGapHours : WOLF.gapHours)
  });
}
