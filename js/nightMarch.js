// nightMarch.js — noc na dworze (wybór Arka: „Zimno i senność”): zimniej, marsz bardziej męczy, a Dziecko zasypia.
// Działa tylko pod gołym niebem, więc nocą opłaca się szukać dachu. Nikt od tego nagle nie umiera i zawsze można iść dalej.
// Czysta logika bez DOM; ciemność 0..1 (`nightFactor`) liczy js/weather.js: pełna noc trwa od 21 do 5.

/** `cold`: ile razy szybciej ucieka ciepło; w deszczu i śniegu noc dokłada najwyżej `maxExtraCold`. Pochodnia zostawia z tego `torchShare`. */
const NIGHT = Object.freeze({ cold: 2, maxExtraCold: 1, torchShare: 0.4, fatigue: 1.25, sleepySpeed: 0.85, awakeHours: 12 });

/** Chłód na dworze (pogoda razem ze śniegiem albo wodą pod nogami) o tej porze. */
export function getNightCold(cold, nightFactor, hasTorch) {
  const extra = Math.min(cold * (NIGHT.cold - 1), NIGHT.maxExtraCold) * nightFactor;
  return cold + extra * (hasTorch ? NIGHT.torchShare : 1);
}

/** O ile bardziej męczy nocny marsz. */
export const getNightFatigue = (nightFactor) => 1 + (NIGHT.fatigue - 1) * nightFactor;

/** Dziecko zasypia w pełną noc, chyba że rodzina wstała niedawno, na przykład spała w dzień. */
export const isChildSleepy = (nightFactor, gameHours, wokeAt) =>
  nightFactor >= 1 && (wokeAt === null || gameHours - wokeAt >= NIGHT.awakeHours);

export const getSleepySpeed = (isSleepy) => (isSleepy ? NIGHT.sleepySpeed : 1);

const SLEEPY_LINES = [
  ['mother', 'Małe zasypia na stojąco. Poszukajmy jakiegoś dachu.'],
  ['child', 'Oczy mi się same zamykają…'],
  ['father', 'Dziecko ledwo idzie. Wystarczy szopa, byle się położyć.']
];

/** Jedno zdanie na noc, gdy Dziecko robi się senne. */
export function getSleepyLine(night) {
  const [speakerRole, text] = SLEEPY_LINES[night % SLEEPY_LINES.length];
  return { speakerRole, text };
}
