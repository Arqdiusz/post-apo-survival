// difficulty.js — trzy poziomy trudności (docs/WEATHER_DIFFICULTY_SPEC.md §3). Zmienia się tempo zużycia, nie świat ani znaleziska.
// Wybór jest ustawieniem gry, jak głośność: działa od razu i można go zmienić w menu.

const DIFFICULTY_KEY = 'postapo.difficulty.v1';

/** `heat` to tempo przegrzewania w słońcu, `nightWood` dodatkowy Opał na ciepłą noc, `torchParts` i `torchWood` koszt pochodni na ścianach,
 * `morale` tempo psucia się nastroju, `march` jak szybko marsz męczy Dziecko. */
export const DIFFICULTIES = Object.freeze([
  { id: 'mild', name: 'łagodna', hint: 'zapasy starczają na dłużej', water: 0.95, food: 1.1, fatigue: 0.92, heat: 0.85, nightWood: 0, torchParts: 1, torchWood: 1, morale: 1.3, march: 0.8 },
  { id: 'fair', name: 'właściwa', hint: 'głód wraca szybciej', water: 1.05, food: 1.3, fatigue: 1, heat: 1, nightWood: 0, torchParts: 2, torchWood: 2, morale: 1.9, march: 1 },
  { id: 'harsh', name: 'ostra', hint: 'ciągle brakuje jedzenia i sił', water: 1.15, food: 1.5, fatigue: 1.1, heat: 1.15, nightWood: 1, torchParts: 3, torchWood: 3, morale: 2.4, march: 1.25 }
]);
export const DEFAULT_DIFFICULTY = 'fair';

/** Stan bez wybranego poziomu (testy zasad) liczy się bez mnożników. */
const PLAIN = Object.freeze({ water: 1, food: 1, fatigue: 1, heat: 1, nightWood: 0, torchParts: 2, torchWood: 2, morale: 1, march: 1 });
export const getDifficulty = (survivalState) => DIFFICULTIES.find((d) => d.id === survivalState?.difficulty) ?? PLAIN;

export function loadDifficulty() {
  try {
    const id = localStorage.getItem(DIFFICULTY_KEY);
    return DIFFICULTIES.some((d) => d.id === id) ? id : DEFAULT_DIFFICULTY;
  } catch {
    return DEFAULT_DIFFICULTY;
  }
}

export function saveDifficulty(id) {
  try {
    localStorage.setItem(DIFFICULTY_KEY, id);
  } catch {
    // Tryb prywatny: wybór działa do zamknięcia gry
  }
}
