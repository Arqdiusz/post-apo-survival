// spirits.js — nastrój rodziny i krótkie nogi Dziecka jako część trudności (pomysł Arka).
// - Nastrój: kłopoty psują go szybciej, a zły nastrój męczy, zwalnia i otwiera drogę chorobie. Dobry trochę pomaga.
// - Dziecko: marsz bez przerwy jest dla niego za szybki. Najpierw prosi o postój, potem wszyscy idą jego krokiem.
// Czysta logika bez DOM. Gracz widzi tylko słowa, nigdy liczb.

export const MOOD = Object.freeze({
  lowBelow: 45,
  awfulBelow: 25,
  lowSpeed: 0.94,
  awfulSpeed: 0.88,
  perTrouble: 0.5, // każdy kłopot o tyle przyspiesza spadek nastroju
  maxTroubles: 4,
  fatigue: Object.freeze({ good: 0.08, bad: 0.3 }),
  illness: Object.freeze({ good: 0.3, bad: 0.8 })
});

/** Godziny marszu bez przerwy. */
export const LEGS = Object.freeze({
  tiredAt: 2.5,
  wornAt: 4.5,
  max: 6,
  tiredSpeed: 0.9,
  wornSpeed: 0.78,
  idle: 0.6, // tyle godzin marszu schodzi przez godzinę stania na dworze
  roof: 1.5,
  sleep: 4,
  stop: 3.5
});

const LINES = Object.freeze({
  tired: { speakerRole: 'child', text: 'Nie tak szybko… Bolą mnie nogi. Usiądziemy na chwilę?' },
  worn: { speakerRole: 'mother', text: 'Popatrz na te małe nogi, już nie nadążają. Zróbmy porządny postój.' },
  low: { speakerRole: 'mother', text: 'Od dawna nikt się nie odzywa. Przydałby się nam spokojny wieczór przy świetle.' },
  awful: { speakerRole: 'child', text: 'Nie chcę już iść. Chcę do domu…' }
});

export const createSpirits = () => ({ legs: 0, legsTold: 0, moodTold: 0, news: null });

export function sanitizeSpirits(raw) {
  const told = (v) => ([0, 1, 2].includes(v) ? v : 0);
  return {
    ...createSpirits(),
    legs: Number.isFinite(raw?.legs) ? Math.max(0, Math.min(LEGS.max, raw.legs)) : 0,
    legsTold: told(raw?.legsTold),
    moodTold: told(raw?.moodTold)
  };
}

/** 0: idzie razem z resztą, 1: prosi o postój, 2: nie nadąża. */
export const getLegsLevel = (legs) => (legs >= LEGS.wornAt ? 2 : legs >= LEGS.tiredAt ? 1 : 0);

const getAverageMood = (members) => {
  const all = Object.values(members);
  return all.reduce((sum, m) => sum + m.morale, 0) / all.length;
};
/** 0: dobry albo zwykły, 1: ciężki, 2: bardzo zły. */
export function getMoodLevel(members) {
  const mood = getAverageMood(members);
  return mood < MOOD.awfulBelow ? 2 : mood < MOOD.lowBelow ? 1 : 0;
}

/** Mnożnik dla osoby: przy nastroju 50 równy 1, niżej rośnie, wyżej trochę spada. */
const getFactor = (morale, { good, bad }) => (morale < 50 ? 1 + (bad * (50 - morale)) / 50 : 1 - (good * (morale - 50)) / 50);
export const getMoodFatigue = (member) => getFactor(member.morale, MOOD.fatigue);
export const getMoodIllness = (member) => getFactor(member.morale, MOOD.illness);

/** Ile razy szybciej psuje się nastrój osoby, której coś dolega albo która idzie w ulewie czy po ciemku. */
export function getGloom(member, { isDark = false, isDownpour = false, isInterior = false, sleeping = false } = {}) {
  const troubles = [
    member.water < 40,
    member.food < 40,
    member.warmth < 40,
    member.fatigue >= 65,
    member.illness?.stage === 'acute',
    Boolean(member.injury),
    isDark && !sleeping,
    isDownpour && !isInterior
  ].filter(Boolean).length;
  return 1 + MOOD.perTrouble * Math.min(MOOD.maxTroubles, troubles);
}

/**
 * Przesuwa zmęczenie nóg Dziecka i pilnuje, żeby każde zdanie padło raz. Postój w drodze liczy js/roadStop.js.
 * @param {{ isMarching?: boolean, isInterior?: boolean, sleeping?: boolean, load?: number }} env `load`: jak ciężki jest marsz (noc, upał, śnieg)
 */
export function tickSpirits(spirits, members, dtHours, { isMarching = false, isInterior = false, sleeping = false, load = 1 }, rate = 1) {
  if (isMarching && !isInterior) spirits.legs = Math.min(LEGS.max, spirits.legs + dtHours * load * rate);
  else if (isInterior || !sleeping) relieveLegs(spirits, dtHours * (isInterior ? (sleeping ? LEGS.sleep : LEGS.roof) : LEGS.idle));
  const legs = getLegsLevel(spirits.legs);
  if (legs > spirits.legsTold) {
    spirits.legsTold = legs;
    spirits.news = legs === 2 ? LINES.worn : LINES.tired;
  }
  const mood = getMoodLevel(members);
  if (mood > spirits.moodTold) {
    spirits.moodTold = mood;
    spirits.news = mood === 2 ? LINES.awful : LINES.low;
  } else if (spirits.moodTold && getAverageMood(members) > (spirits.moodTold === 2 ? MOOD.awfulBelow : MOOD.lowBelow) + 8) spirits.moodTold--;
}

/** Dokłada nogom Dziecka godzin marszu. */
export function tireLegs(spirits, hours) {
  spirits.legs = Math.min(LEGS.max, spirits.legs + hours);
}

/** Zdejmuje godziny marszu z nóg; prośba o postój wraca dopiero po prawdziwym odpoczynku. */
export function relieveLegs(spirits, hours) {
  spirits.legs = Math.max(0, spirits.legs - hours);
  if (spirits.legs < LEGS.tiredAt * 0.6) spirits.legsTold = 0;
  else if (spirits.legs < LEGS.tiredAt) spirits.legsTold = Math.min(1, spirits.legsTold);
}
