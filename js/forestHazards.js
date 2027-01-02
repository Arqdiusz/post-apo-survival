// forestHazards.js — zagrożenia w głębi lasu (docs/FOREST_HAZARDS_SPEC.md).
// Zasada: najpierw ostrzeżenie, potem czas na reakcję, dopiero na końcu skutek. Bez ludzi i bez śmierci od urazu.
// Czysta logika: bez DOM i Canvasa. Losowość wyłącznie z przekazanego `rng`.

import { createInjury } from './injuries.js';
import { ROLE_LABELS } from './familyNeeds.js';
import { addStrain } from './bodyLuck.js';

export const FOREST_HAZARD = Object.freeze({
  // Szansa na minutę gry marszu w głębi lasu, w dzień i na sucho
  coreRate: 0.012,
  path: 0.3,
  dark: 1.5,
  rain: 1.35,
  snow: 1.7,
  maxRate: 0.032,
  injuriesPerDay: 2,
  severePerDay: 1,
  calmHours: 20 / 60,
  lostEveryHours: 6,
  dawnHour: 5,
  // Reakcja: tyle sekund i pikseli marszu od ostrzeżenia do skutku, tyle trzeba postać, żeby go uniknąć
  graceSec: 3,
  gracePx: 45,
  standSec: 1,
  standDarkSec: 3.5,
  strongWind: 19
});

const INJURY_NEEDS = {
  soaked: { warmth: -20, fatigue: 10 },
  branch: { health: -25 }
};

/**
 * `weight` to udział w szansie (suma 100). Zagrożenie, którego `when` nie pasuje, po prostu się nie zdarza,
 * więc w dzień i przy ładnej pogodzie las jest spokojniejszy niż w nocną burzę.
 */
export const FOREST_HAZARDS = Object.freeze([
  {
    id: 'sprain',
    weight: 30,
    roles: ['father', 'mother', 'father', 'mother', 'child'],
    when: () => true,
    warnings: ['Tu jest nierówno. Stańmy na chwilę i popatrzmy pod nogi.', 'Same korzenie. Zatrzymajmy się albo wróćmy na ścieżkę.', 'Uważajcie, grunt ucieka spod nóg. Stańmy.'],
    title: 'Skręcona kostka',
    text: (who) => `${who} źle staje na korzeniu i kostka ucieka w bok. Da się iść, ale wolniej i z mniejszym bagażem. Leki tu nie pomogą, tylko odpoczynek.`
  },
  {
    id: 'cut',
    weight: 24,
    roles: ['child', 'father'],
    when: () => true,
    warnings: ['Gałęzie szarpią za rękawy. Stańmy i poszukajmy przejścia.', 'Gęsto tu. Nie pchajmy się na siłę, zatrzymajmy się.', 'Coś ostrego w tych krzakach. Stójcie.'],
    title: 'Skaleczenie',
    text: (who) => `${who} rozcina rękę o złamaną gałąź. Rana jest płytka, ale brudna.`
  },
  {
    id: 'tick',
    weight: 12,
    roles: ['child', 'mother'],
    when: ({ isSnowy }) => !isSnowy,
    warnings: ['Wysoka trawa, pełno w niej kleszczy. Stańmy i strzepnijmy ubrania.', 'Tu lubią siedzieć kleszcze. Zatrzymajmy się i sprawdźmy nogawki.'],
    title: '',
    text: () => ''
  },
  {
    id: 'branch',
    weight: 6,
    isSevere: true,
    roles: ['father', 'mother', 'child'],
    when: ({ windSpeed }) => windSpeed >= FOREST_HAZARD.strongWind,
    warnings: ['Coś trzeszczy nad nami. Stójcie, nie wchodźcie pod to drzewo!', 'Słyszycie ten trzask? Zatrzymajcie się, konar się urywa!'],
    title: 'Spadający konar',
    text: (who) => `Konar spada z trzaskiem i uderza bokiem. ${who} wstaje, ale musi się na kimś oprzeć. Trzeba dojść pod dach i długo odpocząć.`
  },
  {
    id: 'lost',
    weight: 17,
    roles: ['mother'],
    when: ({ onPath, isDark, isFoggy }) => !onPath && (isDark || isFoggy),
    warnings: [],
    title: 'Zgubiona droga',
    text: () => 'Między drzewami nie ma już żadnego znajomego kształtu. Każdy kierunek wygląda tak samo.'
  },
  {
    id: 'soaked',
    weight: 11,
    roles: ['child', 'father'],
    when: ({ isWetGround }) => isWetGround,
    warnings: ['Ziemia mlaszcze pod butami. Stańmy i poszukajmy suchszego przejścia.', 'Mech i woda. Zatrzymajmy się, zanim ktoś się zapadnie.'],
    title: 'Grząski grunt',
    text: (who) => `${who} zapada się po kolana w zimnym błocie. Udaje się wyjść, ale ubranie jest mokre. Trzeba się ogrzać i wyschnąć.`
  }
]);

/** Co ktoś mówi, gdy uraz się zmienia (`injuryNews` z familyNeeds.js). Kleszcza przy ugryzieniu czuje tylko ofiara. */
const INJURY_LINES = {
  healed: { sprain: 'Kostka już prawie nie boli. Mogę iść normalnie.', cut: 'Rana się zasklepiła.', badLeg: 'Noga jak nowa. Prawie.', wolfBite: 'Zostały tylko ślady zębów. Ręka już działa.', wolfLeg: 'Blizna zostanie, ale noga niesie.', branch: 'Oddycham już bez bólu. Możemy ruszać.', soaked: 'Nareszcie sucho.', hail: 'Bark już nie ciągnie. Mogę nieść swoje.' },
  canWalk: { badLeg: 'Mogę już na niej stanąć. Powoli, ale pójdę.', wolfLeg: 'Rana się trzyma. Spróbuję iść.' },
  infected: { cut: 'Ta rana jest czerwona i gorąca. Przydałyby się leki.', tick: 'Po kleszczu został czerwony ślad. Przydałyby się leki.' },
  tickRemoved: { tick: 'Znalazłam kleszcza i od razu wyjęłam. Dobrze, że stanęliśmy.' },
  bitten: { tick: 'Coś mnie swędzi za uchem. Popatrzymy na postoju?' }
};

export function getInjuryLine({ role, change, injuryId }) {
  const speakerRole = ['healed', 'canWalk'].includes(change) || change === 'bitten' ? role : 'mother';
  return { speakerRole, text: INJURY_LINES[change][injuryId], isBrief: true };
}

/** Pamięć zagrożeń w `survivalState.forestHazards`: licznik dobowy i chwile spokoju (w godzinach gry). */
export function createHazardMemory() {
  return { day: -1, injuries: 0, severe: 0, calmUntil: 0, lostUntil: 0 };
}

export function sanitizeHazardMemory(raw) {
  const memory = createHazardMemory();
  for (const key of Object.keys(memory)) if (Number.isFinite(raw?.[key])) memory[key] = raw[key];
  return memory;
}

/** Szansa zagrożenia na minutę gry marszu w głębi lasu. */
export function hazardChance({ onPath, isDark, isRaining, isSnowy }) {
  let p = FOREST_HAZARD.coreRate;
  if (onPath) p *= FOREST_HAZARD.path;
  if (isDark) p *= FOREST_HAZARD.dark;
  if (isRaining) p *= FOREST_HAZARD.rain;
  if (isSnowy) p *= FOREST_HAZARD.snow;
  return Math.min(p, FOREST_HAZARD.maxRate);
}

/** Losuje zagrożenie za jedną minutę marszu: `{ hazard, role }` albo `null`. */
export function rollForestHazard(ctx, survivalState, gameHours, rng) {
  const memory = survivalState.forestHazards;
  const day = Math.floor((gameHours - FOREST_HAZARD.dawnHour) / 24);
  if (memory.day !== day) Object.assign(memory, { day, injuries: 0, severe: 0 });
  if (gameHours < memory.calmUntil || rng() >= hazardChance(ctx)) return null;
  let pick = rng() * 100;
  const hazard = FOREST_HAZARDS.find((h) => (pick -= h.weight) < 0);
  if (!hazard || !hazard.when(ctx)) return null;
  if (hazard.id === 'lost') {
    if (gameHours < memory.lostUntil) return null;
  } else if (memory.injuries >= FOREST_HAZARD.injuriesPerDay || (hazard.isSevere && memory.severe >= FOREST_HAZARD.severePerDay)) {
    return null;
  }
  return pickVictim(hazard, survivalState, rng);
}

/** Kogo to spotka: tylko ktoś, kto nie jest już ranny. */
export function pickVictim(hazard, survivalState, rng) {
  const free = hazard.roles.filter((role) => hazard.id === 'lost' || !survivalState.members[role].injury);
  return free.length ? { hazard, role: free[Math.floor(rng() * free.length)] } : null;
}

/** Skutek po zlekceważonym ostrzeżeniu. */
export function applyHazard(survivalState, { hazard, role }, gameHours, rng) {
  const memory = survivalState.forestHazards;
  memory.calmUntil = gameHours + FOREST_HAZARD.calmHours;
  if (hazard.id === 'lost') {
    memory.lostUntil = gameHours + FOREST_HAZARD.lostEveryHours;
    return;
  }
  memory.injuries++;
  if (hazard.isSevere) memory.severe++;
  const member = survivalState.members[role];
  member.injury = createInjury(hazard.id, rng);
  if (hazard.id === 'tick') survivalState.injuryNews.push({ role, change: 'bitten', injuryId: 'tick' });
  shift(member, INJURY_NEEDS[hazard.id]);
}

function shift(member, changes = {}) {
  for (const [key, delta] of Object.entries(changes)) {
    if (key === 'fatigue') addStrain(member, 'las', delta);
    else member[key] = Math.min(100, Math.max(key === 'health' ? 1 : 0, member[key] + delta));
  }
}

/** Czeka na reakcję gracza po ostrzeżeniu. `startedOnPath`: na ścieżce sam powrót na ścieżkę nie wystarczy. */
export function createWarning(threat, onPath) {
  return { ...threat, startedOnPath: onPath, sec: 0, px: 0, stand: 0 };
}

/**
 * Jedna klatka po ostrzeżeniu: `'avoided'`, `'hit'` albo `null`.
 * Unika się, stając na chwilę (po ciemku dłużej niż ze światłem), wracając na ścieżkę albo wychodząc z gęstwiny.
 */
export function stepWarning(warning, { dt, movedPx, onPath, inForest, isDark }) {
  warning.sec += dt;
  warning.px += movedPx;
  warning.stand = movedPx > 0.05 ? 0 : warning.stand + dt;
  if (!inForest || (onPath && !warning.startedOnPath)) return 'avoided';
  if (warning.stand >= (isDark ? FOREST_HAZARD.standDarkSec : FOREST_HAZARD.standSec)) return 'avoided';
  return warning.sec >= FOREST_HAZARD.graceSec && warning.px >= FOREST_HAZARD.gracePx ? 'hit' : null;
}

const LOST = Object.freeze({ backMinutes: 30, lightMinutes: 10, lightCharge: 8, luck: 0.5, minutes: [60, 120], needs: { fatigue: 12, warmth: -8, morale: -4 } });
const WASH_WATER = 1;

/** Karta po zdarzeniu w tym samym formacie co zdarzenia z postoju, albo `null` (kleszcza jeszcze nikt nie widzi). */
export function getHazardCard({ hazard, role }) {
  if (hazard.id === 'tick') return null;
  return {
    title: hazard.title,
    text: hazard.text(ROLE_LABELS[role]),
    options: ({ inventory, survivalState }) => {
      const member = survivalState.members[role];
      if (hazard.id === 'lost') return lostOptions(survivalState);
      if (hazard.id === 'cut') {
        return [
          {
            label: `Przemyć ranę (5 min, -${WASH_WATER} Woda)`,
            disabled: inventory.water < WASH_WATER,
            run() {
              inventory.water -= WASH_WATER;
              if (member.injury) member.injury.infected = false;
              return { minutes: 5, message: 'Matka wypłukuje brud i zawiązuje czystą szmatkę. Teraz tylko nie zabrudzić.' };
            }
          },
          { label: 'Zawiązać i iść dalej (może się zakazić)', run: () => ({ minutes: 1, message: 'Szmatka zaraz przesiąka. Jutro trzeba będzie na to popatrzeć.' }) }
        ];
      }
      return [{ label: 'Idziemy dalej, ostrożnie', run: () => null }];
    }
  };
}

function lostOptions(survivalState) {
  const { flashlight, members } = survivalState;
  return [
    { label: `Wracamy po własnych śladach (${LOST.backMinutes} min)`, run: () => ({ minutes: LOST.backMinutes, message: 'Powoli, krok po kroku, wracacie do dębu, który Dziecko zapamiętało.' }) },
    {
      label: `Ojciec szuka drogi z latarką (${LOST.lightMinutes} min, trochę ją rozładuje)`,
      disabled: flashlight.charge < LOST.lightCharge,
      run() {
        flashlight.charge -= LOST.lightCharge;
        return { minutes: LOST.lightMinutes, message: 'Światło wyłapuje przerwę między pniami. Tędy.' };
      }
    },
    {
      label: 'Idziemy na skos (możemy błądzić 1–2 h)',
      run(_, rng) {
        if (rng() < LOST.luck) return { minutes: 0, message: 'Po chwili drzewa rzedną i wszystko znów wygląda znajomo.' };
        for (const m of Object.values(members)) shift(m, LOST.needs);
        const [min, max] = LOST.minutes;
        return { minutes: Math.round(min + rng() * (max - min)), message: 'Drugi raz mijacie ten sam pień. Zanim znajdujecie kierunek, wszyscy są zmęczeni i zmarznięci.' };
      }
    }
  ];
}
