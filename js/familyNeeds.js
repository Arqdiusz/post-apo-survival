// familyNeeds.js — model potrzeb rodziny 0–100, 4-etapowa ukryta choroba, jakościowe tagi bez pasków,
// wbudowana siekiera Ojca, gotowanie Matki oraz akcje przetrwania zgodne z docs/FAMILY_MODEL_SPEC.md
// i docs/RESOURCE_ECONOMY_SPEC.md.
// Separacja warstw: wyłącznie State + Logic (zero DOM, zero Canvas, zero Math.random()).

import { createWoodTripState } from './woodTrip.js';
import { HAIL_STRIKE, createHailState } from './hailStrike.js';
import { getInjuryEffect, isLaidUp, tickInjury, treatInjury, injuryNeedsMeds, getInjuryTag, getInjurySpeed } from './injuries.js';
import { GENERATOR, withoutWood } from './generator.js';
import {
  findRecipe,
  addResource,
  spendResource,
  pickFlavor
} from './inventory.js';

import { createHuntingState } from './hunting.js';
import { createMissionState, getMissionFactor, getMissionMarch, getMissionTag, getMissionWood } from './missions.js';
import { getSleepySpeed } from './nightMarch.js';
import { describeWeatherSlowdown } from './weather.js';
import { getDifficulty } from './difficulty.js';
import { HEAT, coolByDrink, createHeatState, isOverheated, tickHeat } from './heat.js';
import { addStrain, getNeedFactor } from './bodyLuck.js';
import { createCrawlState } from './childCrawl.js';
import { createCrowbar, isCrowbarBent } from './verticalAccess.js';
import { createLegState } from './badLeg.js';
import { createWolfState } from './wolf.js';
import { LEGS, MOOD, createSpirits, getGloom, getLegsLevel, getMoodFatigue, getMoodIllness, getMoodLevel, tickSpirits } from './spirits.js';
import { ROAD_STOP, getStopForecast, recoverOnRoad } from './roadStop.js';
import { WALL_TORCHES } from './wallTorches.js';
import { createClippingState } from './clippings.js';
import { TOGETHER, createTogetherState, needsFire } from './together.js';
import { createTutorialState } from './tutorial.js';
import { PREMIUM_SLOTS, ROOF_BUFF_HOURS, MEALS, QUICK_LUNCH, RHYTHM_MORALE, applyDishBuff, applySmallMeal, createMealState, finishNight, getMealWait, getOpenMeal, getPremium, getPremiumSum, getSlot, planMeal } from './meals.js';

/** Poniżej tych wartości przy osobie pojawia się status. */
const THIRSTY_BELOW = 50;
const HUNGRY_BELOW = 50;
const WEAK_BELOW = 75;

export const AXE_STATE = Object.freeze({
  SHARP: 'sharp',
  DULL: 'dull',
  BROKEN: 'broken'
});

export const AXE_STATE_LABELS = Object.freeze({
  sharp: 'ostra',
  dull: 'stępiona',
  broken: 'zniszczona'
});

export const FAMILY_ROLES = Object.freeze(['father', 'mother', 'child']);

export const ROLE_LABELS = Object.freeze({
  father: 'Ojciec',
  mother: 'Matka',
  child: 'Dziecko'
});

export const FAMILY_RATES = Object.freeze({
  father: Object.freeze({
    water: 3.4,
    food: 2.3,
    warmth: 1.0,
    fatigue: 2.2,
    morale: 0.3,
    coldResist: 1.25,
    illnessRisk: 0.85,
    hiddenIllness: 1.25,
    sleepFatigue: 11
  }),
  mother: Object.freeze({
    water: 2.8,
    food: 1.8,
    warmth: 1.4,
    fatigue: 2.8,
    morale: 0.4,
    coldResist: 1.00,
    illnessRisk: 1.00,
    detectIllness: 1.30,
    sleepFatigue: 11
  }),
  child: Object.freeze({
    water: 2.3,
    food: 1.5,
    warmth: 2.1,
    fatigue: 3.5,
    morale: 0.6,
    coldResist: 0.80,
    illnessRisk: 1.25,
    detectIllness: 0.55,
    sleepFatigue: 13
  })
});

const ILLNESS_DURATIONS = Object.freeze({
  incubation: Object.freeze([12, 36]),
  prodrome: Object.freeze([6, 18]),
  acute: Object.freeze([
    Object.freeze([24, 48]),
    Object.freeze([48, 96]),
    Object.freeze([96, 120])
  ]),
  recovery: Object.freeze([12, 48])
});

const AXE_MAX_USES_SHARP = 4;
const AXE_MAX_USES_DULL = 3;
const INTERIOR_COMFORT_WARMTH = 86;
const INTERIOR_WARMTH_RECOVERY_PER_H = 7.5;
const FIRE_WARMTH_RECOVERY_PER_H = 15.0;
const SIGNAL_COOLDOWN_HOURS = 0.5;

// Ostrzeżenia przed załamaniem zdrowia (przy 0 rodzina budzi się ze „Złego snu”)
const CRITICAL_HEALTH = 25;
const CRITICAL_HEALTH_LINES = Object.freeze({
  father: 'Ojciec ledwo trzyma się na nogach. Musimy natychmiast stanąć i o niego zadbać.',
  mother: 'Matka słabnie z każdym krokiem. Bez odpoczynku i pomocy nie da rady.',
  child: 'Dziecko leci mi przez ręce. Ani kroku dalej, trzeba je ratować.'
});

export const BAD_DREAM_CONFIG = Object.freeze({
  dreamerMoraleLoss: 4,
  othersMoraleLoss: 2,
  // Minimum po przebudzeniu, żeby nie obudzić się w sytuacji bez wyjścia
  minHealth: 40,
  minWater: 35,
  minFood: 35,
  minWarmth: 50
});

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

/** Deterministyczny odczyt liczby z zakresu [0, 1) z przekazanej funkcji/obiektu PRNG. */
function sampleRng(rngFn, fallback = 0.5) {
  let raw = fallback;
  if (typeof rngFn === 'function') {
    raw = Number(rngFn());
  } else if (rngFn && typeof rngFn.next === 'function') {
    raw = Number(rngFn.next());
  }
  if (!Number.isFinite(raw)) return fallback;
  return clamp(raw - Math.floor(raw), 0, 0.999999);
}

function randRange(min, max, rngFn) {
  return min + sampleRng(rngFn, 0.5) * (max - min);
}

function createMemberState(role) {
  return {
    id: role,
    water: 82,
    food: 80,
    warmth: 84,
    fatigue: 16,
    morale: 78,
    health: 100,
    illness: {
      stage: 'healthy',
      t: 0,
      severity: 0
    },
    /** Premia główna z ciepłego dania, mała premia z mniejszego posiłku i wywar: js/meals.js. */
    buff: null,
    boost: null,
    brew: null,
    injury: null
  };
}

export const MEMBER_CARRY_KG = Object.freeze({
  father: 32,
  mother: 18,
  child: 7
});

export const LOAD_TIERS = Object.freeze({
  comfort: Object.freeze({ max: 0.70, speed: 1.00, fatigue: 1.00 }),
  heavy: Object.freeze({ max: 1.00, speed: 0.82, fatigue: 1.35 }),
  overloaded: Object.freeze({ max: Infinity, speed: 0.58, fatigue: 1.90 })
});

export const LIGHT_CONFIG = Object.freeze({
  flashlight: Object.freeze({
    startCharge: 65,
    maxCharge: 100,
    drainPerHour: 12.5,
    chargePerPart: 30,
    flickerBelow: 15
  }),
  torch: Object.freeze({
    woodCost: 1,
    burnHours: 1.5,
    warmthPerHour: 0.35,
    rainOutAfterSec: 8
  })
});

function ensureLightState(survivalState) {
  if (!survivalState || typeof survivalState !== 'object') return;
  if (!survivalState.flashlight || typeof survivalState.flashlight !== 'object') {
    survivalState.flashlight = {
      active: false,
      charge: LIGHT_CONFIG.flashlight.startCharge
    };
  } else {
    survivalState.flashlight.active = Boolean(survivalState.flashlight.active);
    survivalState.flashlight.charge = Number.isFinite(survivalState.flashlight.charge)
      ? clamp(survivalState.flashlight.charge, 0, LIGHT_CONFIG.flashlight.maxCharge)
      : LIGHT_CONFIG.flashlight.startCharge;
  }

  if (!survivalState.torch || typeof survivalState.torch !== 'object') {
    survivalState.torch = {
      active: false,
      burnHoursLeft: 0,
      wetTimer: 0
    };
  } else {
    survivalState.torch.active = Boolean(survivalState.torch.active);
    survivalState.torch.burnHoursLeft = Number.isFinite(survivalState.torch.burnHoursLeft)
      ? Math.max(0, survivalState.torch.burnHoursLeft)
      : 0;
    survivalState.torch.wetTimer = Number.isFinite(survivalState.torch.wetTimer)
      ? Math.max(0, survivalState.torch.wetTimer)
      : 0;
  }
}

/** Tworzy początkowy stan przetrwania 3-osobowej rodziny, wbudowanej siekiery Ojca oraz światła. */
export function createSurvivalState() {
  return {
    members: {
      father: createMemberState('father'),
      mother: createMemberState('mother'),
      child: createMemberState('child')
    },
    axe: {
      state: AXE_STATE.SHARP,
      usesLeft: AXE_MAX_USES_SHARP
    },
    flashlight: {
      active: false,
      charge: LIGHT_CONFIG.flashlight.startCharge
    },
    torch: {
      active: false,
      burnHoursLeft: 0,
      wetTimer: 0
    },
    /** Naprawione i zatankowane agregaty: id -> { fixed, until } (patrz js/generator.js). */
    generators: {},
    wallTorches: {},
    dayNumber: 1,
    signalCooldownHours: 0,
    lastSignalKey: null,
    /** Zdarzenia z postojów, które już były (patrz js/roadEvents.js). */
    roadEventsSeen: [],
    /** Kiedy rodzina ostatnio jadła razem i wstała (patrz js/meals.js). */
    meals: createMealState(),
    /** Łuk i wprawa (patrz js/hunting.js). */
    hunting: createHuntingState(),
    /** Małe misje rodziny (patrz js/missions.js). */
    missions: createMissionState(),
    drops: [],
    /** Przegrzanie i udar (patrz js/heat.js). */
    heat: createHeatState(),
    /** Nogi Dziecka i to, co rodzina już powiedziała o nastroju (patrz js/spirits.js). */
    spirits: createSpirits(),
    /** Zgniłe stopnie, opieka i wyprawy przy ciężko skręconej nodze (patrz js/badLeg.js). */
    leg: createLegState(),
    /** Spotkania z wilkiem (patrz js/wolf.js). */
    wolf: createWolfState(),
    together: createTogetherState(),
    /** Czego gracz już się nauczył (patrz js/tutorial.js). */
    tutorial: createTutorialState(),
    clippings: createClippingState(),
    woodTrips: createWoodTripState(),
    /** Trafienia dużym gradem i ślady po nim (patrz js/hailStrike.js). */
    hail: createHailState(),
    /** Pierwsze wejścia Dziecka w ciasne miejsca (patrz js/childCrawl.js). */
    crawls: createCrawlState(),
    crowbar: createCrowbar(),
    /** Licznik zagrożeń w lesie (patrz js/forestHazards.js) i świeże wieści o urazach do wypowiedzenia. */
    forestHazards: { day: -1, injuries: 0, severe: 0, calmUntil: 0, lostUntil: 0 },
    injuryNews: [],
    worldCondition: null
  };
}

/** Zwraca jakościowy opis stanu naładowania latarki Ojca (bez procentów). */
export function getFlashlightQualitativeLabel(survivalState) {
  if (!survivalState || typeof survivalState !== 'object') return 'rozładowana';
  const charge =
    survivalState.flashlight && Number.isFinite(survivalState.flashlight.charge)
      ? survivalState.flashlight.charge
      : LIGHT_CONFIG.flashlight.startCharge;

  if (charge >= 45) return 'sprawna';
  if (charge >= 15) return 'słaba';
  if (charge > 0) return 'miga';
  return 'rozładowana';
}

/** Włącza lub wyłącza wbudowaną latarkę Ojca ([F]). */
export function toggleFlashlight(survivalState) {
  if (!survivalState || typeof survivalState !== 'object') {
    return { ok: false, active: false, charge: 0, message: 'Brak danych latarki.' };
  }
  ensureLightState(survivalState);
  const fl = survivalState.flashlight;

  if (fl.active) {
    fl.active = false;
    return {
      ok: true,
      active: false,
      charge: fl.charge,
      message: 'Ojciec wyłączył latarkę.'
    };
  }

  if (fl.charge <= 0) {
    return {
      ok: false,
      active: false,
      charge: 0,
      message: 'Latarka rozładowana — doładuj w Postoju (1 Część).'
    };
  }

  fl.active = true;
  return {
    ok: true,
    active: true,
    charge: fl.charge,
    message: 'Ojciec włączył latarkę.'
  };
}

/** Doładowuje latarkę Ojca kosztem 1 Części (+30 do charge, max 100). */
export function rechargeFlashlight(survivalState, inventory) {
  if (!survivalState || typeof survivalState !== 'object' || !inventory) {
    return { ok: false, message: 'Nie można doładować latarki.' };
  }
  ensureLightState(survivalState);
  const fl = survivalState.flashlight;

  if (fl.charge >= LIGHT_CONFIG.flashlight.maxCharge) {
    return { ok: false, charge: fl.charge, message: 'Latarka jest już w pełni naładowana.' };
  }

  if (!spendResource(inventory, 'parts', 1)) {
    return { ok: false, charge: fl.charge, message: 'Potrzeba 1 Części do doładowania latarki.' };
  }

  fl.charge = clamp(
    fl.charge + LIGHT_CONFIG.flashlight.chargePerPart,
    0,
    LIGHT_CONFIG.flashlight.maxCharge
  );

  return {
    ok: true,
    charge: fl.charge,
    label: getFlashlightQualitativeLabel(survivalState),
    message: 'Ojciec doładował latarkę (-1 Część).'
  };
}

/** Gasi pochodnię. Niedopalona czeka: następne rozpalenie nic nie kosztuje i trwa tyle, ile zostało. */
export function putOutTorch(survivalState) {
  const { torch } = survivalState;
  if (!torch.active) return { ok: false, active: false, message: 'Pochodnia już zgaszona.' };
  torch.active = false;
  torch.wetTimer = 0;
  return { ok: true, active: false, message: 'Matka zgasiła pochodnię. Jeszcze się przyda.' };
}

/** Rozpala pochodnię awaryjną kosztem 1 Opału, a niedopaloną za darmo (pali się 1,5 h; nie odpala w ulewie na zewnątrz). */
export function igniteTorch(survivalState, inventory, isDownpour = false, isInterior = false) {
  if (!survivalState || typeof survivalState !== 'object' || !inventory) {
    return { ok: false, active: false, message: 'Nie można rozpalić pochodni.' };
  }
  ensureLightState(survivalState);
  const torch = survivalState.torch;

  if (torch.active) {
    return {
      ok: false,
      active: true,
      burnHoursLeft: torch.burnHoursLeft,
      message: 'Pochodnia już płonie.'
    };
  }

  if (!isInterior && isDownpour) {
    return {
      ok: false,
      active: false,
      burnHoursLeft: 0,
      message: 'W tej ulewie nie rozpalisz pochodni na zewnątrz.'
    };
  }

  const isStub = torch.burnHoursLeft > 0;
  if (!isStub && !spendResource(inventory, 'wood', LIGHT_CONFIG.torch.woodCost)) {
    return {
      ok: false,
      active: false,
      burnHoursLeft: 0,
      message: 'Brak opału do rozpalenia pochodni (wymagany 1 Opał).'
    };
  }

  torch.active = true;
  if (!isStub) torch.burnHoursLeft = LIGHT_CONFIG.torch.burnHours;
  torch.wetTimer = 0;

  return {
    ok: true,
    active: true,
    burnHoursLeft: torch.burnHoursLeft,
    message: isStub ? 'Matka rozpaliła niedopaloną pochodnię.' : 'Matka rozpaliła pochodnię (-1 Opał).'
  };
}

/** Aktualizuje 4-etapową maszynę stanów choroby jednego członka rodziny. */
function tickMemberIllness(member, role, dtHours, env, rngFn) {
  const rates = FAMILY_RATES[role];
  const il = member.illness;
  if (!il || typeof il !== 'object') return;

  if (il.stage === 'healthy') {
    let risk = 0;
    if (member.warmth < 35) risk += (35 - member.warmth) / 35;
    if (!env.isInterior && env.isDownpour) risk += 0.35;
    if (member.food < 25) risk += 0.20;
    if (member.fatigue > 80) risk += 0.20;

    if (risk > 0) {
      const chance = clamp(dtHours * risk * rates.illnessRisk * getMoodIllness(member) * 0.08, 0, 0.85);
      if (sampleRng(rngFn, 0.99) < chance) {
        il.stage = 'incubation';
        il.t = randRange(ILLNESS_DURATIONS.incubation[0], ILLNESS_DURATIONS.incubation[1], rngFn);
        il.severity = 0;
      }
    }
    return;
  }

  const buffRecoveryMult = getPremium(member, 'illnessRecovery');
  const shelterMult = env.isInterior ? 1.15 : 1.0;
  const recoverySpeed = il.stage === 'recovery' ? buffRecoveryMult * shelterMult : buffRecoveryMult;

  il.t -= dtHours * recoverySpeed;
  if (il.t > 0) return;

  if (il.stage === 'incubation') {
    il.stage = 'prodrome';
    const base = randRange(ILLNESS_DURATIONS.prodrome[0], ILLNESS_DURATIONS.prodrome[1], rngFn);
    il.t = role === 'father' ? base * (rates.hiddenIllness || 1.25) : base;
  } else if (il.stage === 'prodrome') {
    il.stage = 'acute';
    const neglected = member.warmth < 40 || member.fatigue > 75;
    il.severity = role === 'father' && neglected ? 2 : 1;
    const range = ILLNESS_DURATIONS.acute[clamp(il.severity - 1, 0, 2)];
    let dur = randRange(range[0], range[1], rngFn);
    if (role === 'child' && env.isInterior) {
      dur *= 0.8;
    }
    il.t = dur;
  } else if (il.stage === 'acute') {
    il.stage = 'recovery';
    il.t = randRange(ILLNESS_DURATIONS.recovery[0], ILLNESS_DURATIONS.recovery[1], rngFn);
  } else {
    il.stage = 'healthy';
    il.t = 0;
    il.severity = 0;
  }
}

/** Wybiera opcjonalny, dyskretny sygnał dialogowy (z cooldownem, aby nie spamować). */
function pickDiscreetSignal(survivalState, env) {
  if ((survivalState.signalCooldownHours || 0) > 0) return null;

  const { father, mother, child } = survivalState.members;
  const candidates = [];

  for (let i = 0; i < FAMILY_ROLES.length; i++) {
    const role = FAMILY_ROLES[i];
    if (survivalState.members[role].health >= CRITICAL_HEALTH) continue;
    candidates.push({
      key: `critical_${role}`,
      speakerRole: role === 'mother' ? 'father' : 'mother',
      text: CRITICAL_HEALTH_LINES[role]
    });
  }
  if (child.warmth < 42 && !env.isInterior) {
    candidates.push({
      key: 'child_cold',
      speakerRole: 'child',
      text: 'Tato, ręce mi marzną... Wejdźmy gdzieś pod dach.'
    });
  }
  if (child.illness.stage === 'acute') {
    candidates.push({
      key: 'child_fever',
      speakerRole: 'mother',
      text: 'Małe ma rozpalone czoło. Musimy się zatrzymać i je ogrzać.'
    });
  }
  if (father.fatigue > 72) {
    candidates.push({
      key: 'father_tired',
      speakerRole: 'father',
      text: 'Nogi mi już ciągną. Przydałby się krótki postój.'
    });
  }
  if (
    father.illness.stage === 'prodrome' ||
    mother.illness.stage === 'prodrome' ||
    child.illness.stage === 'prodrome'
  ) {
    candidates.push({
      key: 'mother_prodrome',
      speakerRole: 'mother',
      text: 'Ktoś z nas łapie przeziębienie. Nie przeciągajmy tej drogi.'
    });
  }
  if (child.food < 34 || mother.food < 30 || father.food < 30) {
    candidates.push({
      key: 'family_hungry',
      speakerRole: 'child',
      text: 'Burczy mi w brzuchu... Zostało jeszcze coś do zjedzenia?'
    });
  }
  if (child.water < 34 || mother.water < 30 || father.water < 30) {
    candidates.push({
      key: 'family_thirsty',
      speakerRole: 'mother',
      text: 'Zasycha w gardle. Pora podzielić się wodą.'
    });
  }

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (c.key !== survivalState.lastSignalKey) {
      survivalState.signalCooldownHours = SIGNAL_COOLDOWN_HOURS;
      survivalState.lastSignalKey = c.key;
      return { speakerRole: c.speakerRole, text: c.text };
    }
  }
  return null;
}

/**
 * Aktualizuje potrzeby całej rodziny (0–100), buffy i 4-etapową chorobę za `dtHours`.
 * Zwraca opcjonalny dyskretny sygnał dialogowy `{ speakerRole, text }` lub `null`.
 */
export function tickSurvivalNeeds(survivalState, dtHours, env = {}, rngFn = null) {
  if (!survivalState || !survivalState.members || !Number.isFinite(dtHours) || dtHours <= 0) {
    return null;
  }

  ensureLightState(survivalState);

  const safeEnv = {
    isInterior: Boolean(env && env.isInterior),
    coldMultiplier: Number.isFinite(env && env.coldMultiplier) ? env.coldMultiplier : 1.0,
    hungerMultiplier: Number.isFinite(env && env.hungerMultiplier) && !(env && env.isInterior) ? env.hungerMultiplier : 1.0,
    isDownpour: Boolean(env && env.isDownpour),
    moraleMultiplier: Number.isFinite(env && env.moraleMultiplier) ? env.moraleMultiplier : 1.0,
    sleeping: Boolean(env && env.sleeping),
    isDark: Boolean(env && env.isDark),
    hasFire: Boolean(env && env.hasFire)
  };

  let carryFatigueMult = 1.0;
  if (Number.isFinite(env && env.fatigueMultiplier) && env.fatigueMultiplier > 0) {
    carryFatigueMult = env.fatigueMultiplier;
  } else if (env && env.inventory) {
    carryFatigueMult = getCarryStatus(survivalState, env.inventory).fatigueMultiplier;
  }

  if (survivalState.signalCooldownHours > 0) {
    survivalState.signalCooldownHours = Math.max(0, survivalState.signalCooldownHours - dtHours);
  }

  let lightSignal = null;

  // Latarka Ojca: zużycie 12.5/h podczas świecenia
  const fl = survivalState.flashlight;
  const plugged = env && env.powerHours > 0 ? Math.min(dtHours, env.powerHours) : 0;
  if (plugged > 0) fl.charge = Math.min(LIGHT_CONFIG.flashlight.maxCharge, fl.charge + GENERATOR.chargePerHour * plugged);
  if (fl.active && plugged < dtHours) {
    fl.charge = Math.max(0, fl.charge - LIGHT_CONFIG.flashlight.drainPerHour * getMissionFactor(survivalState.missions, 'light') * (dtHours - plugged));
    if (fl.charge <= 0) {
      fl.charge = 0;
      fl.active = false;
      lightSignal = {
        speakerRole: 'father',
        text: 'Latarka padła. Potrzebuję Części, żeby ją podładować.'
      };
    }
  }

  // Pochodnia awaryjna: czas palenia, ciepło dla rodziny i gaszenie w ulewie (8 s)
  const torch = survivalState.torch;
  const torchWarmthBonus = torch.active ? LIGHT_CONFIG.torch.warmthPerHour * dtHours : 0;
  if (torch.active) {
    torch.burnHoursLeft = Math.max(0, torch.burnHoursLeft - dtHours);

    if (!safeEnv.isInterior && safeEnv.isDownpour) {
      const dtSec =
        Number.isFinite(env && env.dtSec) && env.dtSec >= 0 ? env.dtSec : dtHours * 60;
      torch.wetTimer = (torch.wetTimer || 0) + dtSec;
      if (torch.wetTimer >= LIGHT_CONFIG.torch.rainOutAfterSec) {
        torch.active = false;
        torch.burnHoursLeft = 0;
        torch.wetTimer = 0;
        if (!lightSignal) {
          lightSignal = {
            speakerRole: 'father',
            text: 'Ulewa zgasiła pochodnię.'
          };
        }
      }
    } else {
      torch.wetTimer = 0;
    }

    if (torch.active && torch.burnHoursLeft <= 0) {
      torch.active = false;
      torch.burnHoursLeft = 0;
      torch.wetTimer = 0;
    }
  }

  const childMember = survivalState.members.child;
  const childCalmFactor =
    childMember && childMember.morale >= 50 && childMember.illness?.stage !== 'acute'
      ? 0.8
      : 1.0;

  const { missions } = survivalState;
  const difficulty = getDifficulty(survivalState);
  const heatMode = safeEnv.isInterior ? null : env.heat ?? null;
  const heatEffect = HEAT[heatMode] ?? { water: 1, fatigue: 1 };

  const sleepFactor = safeEnv.sleeping ? 0.5 : 1.0;

  for (let i = 0; i < FAMILY_ROLES.length; i++) {
    const role = FAMILY_ROLES[i];
    const member = survivalState.members[role];
    const rates = FAMILY_RATES[role];
    if (!member || !rates) continue;

    // Buffy posiłkowe
    const mealRest = getMealRest(member);
    // Obfite śniadanie zmniejsza to, co ponad zwykły wysiłek dokłada pogoda
    const hardened = getPremium(member, 'weather');
    const heatWater = 1 + (heatEffect.water - 1) * hardened;
    const heatFatigue = 1 + (heatEffect.fatigue - 1) * hardened;

    member.water = clamp(member.water - rates.water * dtHours * sleepFactor * heatWater * difficulty.water * getNeedFactor(member, role, 'water'), 0, 100);
    member.food = clamp(member.food - rates.food * dtHours * sleepFactor * difficulty.food * safeEnv.hungerMultiplier * getNeedFactor(member, role, 'food'), 0, 100);

    // Ciepło: we wnętrzu powoli wraca do komfortu, na zewnątrz spada (znacznie szybciej w ulewie)
    if (safeEnv.isInterior) {
      const targetWarmth = safeEnv.hasFire ? 95 : INTERIOR_COMFORT_WARMTH;
      const gainRate = safeEnv.hasFire ? FIRE_WARMTH_RECOVERY_PER_H : INTERIOR_WARMTH_RECOVERY_PER_H;
      if (member.warmth < targetWarmth) {
        member.warmth = clamp(member.warmth + gainRate * dtHours, 0, targetWarmth);
      }
    } else {
      const downpourBoost = safeEnv.isDownpour ? 1.8 : 1.0;
      const effectiveCold = Math.max(0.25, safeEnv.coldMultiplier) * downpourBoost;
      member.warmth = clamp(
        member.warmth - (rates.warmth * dtHours * effectiveCold * getPremium(member, 'warmthLoss') * hardened * getMissionFactor(missions, 'warmth', role) * getNeedFactor(member, role, 'warmth')) / rates.coldResist,
        0,
        100
      );
    }

    if (torchWarmthBonus > 0) {
      member.warmth = clamp(member.warmth + torchWarmthBonus, 0, 100);
    }

    // Zmęczenie (uwzględnia próg obciążenia plecaka)
    if (safeEnv.sleeping) {
      // Gorszy dzień to także gorszy sen
      const totalRestMult = mealRest * (2 - getNeedFactor(member, role, 'fatigue'));
      member.fatigue = clamp(member.fatigue - rates.sleepFatigue * dtHours * totalRestMult * getMissionFactor(missions, 'sleep', role), 0, 100);
    } else {
      member.fatigue = clamp(
        member.fatigue + rates.fatigue * dtHours * carryFatigueMult * heatFatigue * difficulty.fatigue * getMoodFatigue(member) * (env.nightFatigue ?? 1) * getPremium(member, 'fatigueRate') * getMissionFactor(missions, 'fatigue', role) * getNeedFactor(member, role, 'fatigue'),
        0,
        100
      );
    }

    // Morale
    member.morale = clamp(
      member.morale - rates.morale * dtHours * safeEnv.moraleMultiplier * difficulty.morale * getGloom(member, safeEnv) * childCalmFactor * getMissionFactor(missions, 'morale', role),
      0,
      100
    );

    // Zdrowie (spada tylko przy krytycznych potrzebach lub ostrej chorobie)
    let healthDelta = 0;
    if (member.water < 20) healthDelta -= 1.5 * dtHours;
    if (member.food < 20) healthDelta -= 0.8 * dtHours;
    if (member.warmth < 20) healthDelta -= (role === 'child' ? 1.8 : 1.0) * dtHours;
    if (member.fatigue > 85) healthDelta -= 0.4 * dtHours;
    if (member.illness && member.illness.stage === 'acute') {
      healthDelta -= 0.45 * Math.max(1, member.illness.severity || 1) * dtHours;
    }

    if (
      member.water > 55 &&
      member.food > 55 &&
      member.warmth > 55 &&
      member.morale > 40 &&
      (!member.illness || member.illness.stage !== 'acute')
    ) {
      healthDelta += 0.35 * dtHours;
    }

    healthDelta += getPremiumSum(member, 'healthRegen') * dtHours;

    // Kto spadł do zera, ten się już nie leczy sam: czeka go „Zły sen”
    member.health = member.health <= 0 ? 0 : clamp(member.health + healthDelta, 0, 100);

    // Choroba 4-etapowa
    tickMemberIllness(member, role, dtHours, safeEnv, rngFn);

    const injuryId = member.injury?.id;
    const change = tickInjury(member, dtHours, safeEnv.sleeping, safeEnv.isInterior);
    if (change === 'infected' && member.illness.stage === 'healthy') {
      // Od razu widoczne objawy, bo rana i rumień są na wierzchu; na tym etapie wystarczy 1 Leki
      member.illness = { stage: 'prodrome', t: randRange(...ILLNESS_DURATIONS.prodrome, rngFn), severity: 0 };
    }
    if (change) survivalState.injuryNews.push({ role, change, injuryId });

    // Odliczanie czasu premii
    for (const slot of PREMIUM_SLOTS) {
      if (!member[slot]) continue;
      member[slot].hours -= dtHours;
      if (member[slot].hours <= 0) member[slot] = null;
    }
  }

  const { heat } = survivalState;
  tickHeat(heat, survivalState.members, dtHours, heatMode, difficulty.heat * getPremium(survivalState.members.child, 'weather'));
  const { spirits } = survivalState;
  const load = (env.groundLoad ?? 1) * heatEffect.fatigue * (env.nightFatigue ?? 1);
  tickSpirits(spirits, survivalState.members, dtHours, { ...safeEnv, isMarching: Boolean(env.isMarching), load }, difficulty.march);
  // Przy przeskoku czasu (postój, przeszukiwanie) nowina czeka, aż rodzina znowu może mówić
  if (!lightSignal && heat.news && Number.isFinite(env?.dtSec)) {
    const line = heat.news;
    heat.news = null;
    return line;
  }
  if (!lightSignal && spirits.news && Number.isFinite(env?.dtSec)) {
    const line = spirits.news;
    spirits.news = null;
    return line;
  }

  return lightSignal || pickDiscreetSignal(survivalState, safeEnv);
}

/** Zwraca krótkie, jakościowe polskie tagi stanu członka rodziny (BEZ liczb i pasków). */
export function getMemberQualitativeStatus(survivalState, role) {
  const member = survivalState && survivalState.members ? survivalState.members[role] : null;
  if (!member) return [];

  const isFem = role === 'mother';
  const isNeut = role === 'child';
  const form = (m, f, n) => (isFem ? f : (isNeut ? n : m));

  const tags = [];

  // Choroba
  const stage = member.illness ? member.illness.stage : 'healthy';
  if (stage === 'acute') {
    tags.push(isNeut ? 'ma gorączkę' : form('chory', 'chora', 'chore'));
  } else if (stage === 'prodrome') {
    tags.push(form('podziębiony', 'podziębiona', 'zakatarzone'));
  } else if (stage === 'recovery') {
    tags.push('wraca do sił');
  }

  const injuryTag = getInjuryTag(member, role);
  if (injuryTag) tags.push(injuryTag);
  if (survivalState.heat?.stroke?.role === role) tags.push('ma udar');
  if (isNeut && getLegsLevel(survivalState.spirits?.legs ?? 0)) tags.push(getLegsLevel(survivalState.spirits.legs) === 2 ? 'nie nadąża' : 'bolą je nogi');
  const missionTag = getMissionTag(survivalState.missions, role);
  if (missionTag) tags.push(missionTag);

  // Ciepło
  if (member.warmth < 25) {
    tags.push(form('wyziębiony', 'wyziębiona', 'wyziębione'));
  } else if (member.warmth < 50) {
    tags.push('marznie');
  }

  // Woda
  if (member.water < 25) {
    tags.push(form('odwodniony', 'odwodniona', 'odwodnione'));
  } else if (member.water < THIRSTY_BELOW) {
    tags.push(form('spragniony', 'spragniona', 'spragnione'));
  }

  // Jedzenie
  if (member.food < 25) {
    tags.push(form('bardzo głodny', 'bardzo głodna', 'bardzo głodne'));
  } else if (member.food < HUNGRY_BELOW) {
    tags.push(form('głodny', 'głodna', 'głodne'));
  }

  // Zmęczenie
  if (member.fatigue >= 85) {
    tags.push(form('wyczerpany', 'wyczerpana', 'wyczerpane'));
  } else if (member.fatigue >= 65) {
    tags.push(form('bardzo zmęczony', 'bardzo zmęczona', 'bardzo zmęczone'));
  } else if (member.fatigue >= 40) {
    tags.push(form('zmęczony', 'zmęczona', 'zmęczone'));
  }

  if (isNeut && survivalState.isChildSleepy) tags.push('senne');

  // Morale / Zdrowie
  if (member.health < 40) {
    tags.push(form('poważnie osłabiony', 'poważnie osłabiona', 'poważnie osłabione'));
  } else if (member.health < WEAK_BELOW && tags.length < 3) {
    tags.push(form('osłabiony', 'osłabiona', 'osłabione'));
  }

  if (member.morale < 35) {
    tags.push(isNeut ? 'przestraszone' : form('przygnębiony', 'przygnębiona', 'przygnębione'));
  }

  if (!tags.length) {
    tags.push('w formie');
  }

  // Dla Ojca pokazujemy stan siekiery wyłącznie gdy jest stępiona lub zniszczona
  if (
    role === 'father' &&
    survivalState.axe &&
    (survivalState.axe.state === AXE_STATE.DULL || survivalState.axe.state === AXE_STATE.BROKEN)
  ) {
    const axeLabel = AXE_STATE_LABELS[survivalState.axe.state];
    tags.push(`siekiera ${axeLabel}`);
  }

  return tags;
}

export const RESOURCE_WEIGHTS = Object.freeze({
  food: 0.40,
  water: 0.75,
  wood: 5,   // Opał ma ciążyć (Arek): bierze się tyle, ile na noc, a resztę zbiera na miejscu
  meds: 0.10,
  fuel: 1.50,
  parts: 0.50
});

/** Oblicza aktualną nośność jednego członka rodziny wg VISIBILITY_CARRY_SPEC.md. */
function memberCapacity(member, baseKg) {
  if (!member || typeof member !== 'object') return baseKg;
  const health = clamp((Number.isFinite(member.health) ? member.health : 100) / 100, 0, 1);
  const fatigue = clamp((Number.isFinite(member.fatigue) ? member.fatigue : 0) / 100, 0, 1);
  const condition = clamp(0.55 + health * 0.30 + (1 - fatigue) * 0.15, 0.45, 1.0);
  return baseKg * condition * (member.injury ? getInjuryEffect(member.injury).carry : 1);
}

/**
 * Oblicza miękki udźwig 3-osobowej rodziny (baza 57 kg: Ojciec 32, Matka 18, Dziecko 7)
 * oraz 3 progi obciążenia: comfort (<=0.70), heavy (0.70..1.00), overloaded (>1.00).
 * @param {object} survivalState
 * @param {object} inventory
 * @returns {{ weight: number, capacity: number, ratio: number, tier: 'comfort'|'heavy'|'overloaded', overencumbered: boolean, speedMultiplier: number, fatigueMultiplier: number }}
 */
export function getCarryStatus(survivalState, inventory) {
  let rawWeight = 0;
  if (inventory && typeof inventory === 'object') {
    const entries = Object.entries(RESOURCE_WEIGHTS);
    for (let i = 0; i < entries.length; i++) {
      const [key, unitWeight] = entries[i];
      const count = Math.max(0, Number(inventory[key]) || 0);
      rawWeight += count * unitWeight;
    }
  }
  const weight = Math.round(rawWeight * 10) / 10;

  const members = survivalState?.members || {};
  let rawCapacity = 0;
  const carryEntries = Object.entries(MEMBER_CARRY_KG);
  for (let i = 0; i < carryEntries.length; i++) {
    const [role, baseKg] = carryEntries[i];
    rawCapacity += memberCapacity(members[role], baseKg);
  }
  const capacity = Math.round(Math.max(1, rawCapacity) * 10) / 10;

  const ratio = rawWeight / Math.max(rawCapacity, 1);
  const tier =
    ratio <= LOAD_TIERS.comfort.max
      ? 'comfort'
      : (ratio <= LOAD_TIERS.heavy.max ? 'heavy' : 'overloaded');

  const tierCfg = LOAD_TIERS[tier];

  return {
    weight,
    capacity,
    ratio,
    tier,
    overencumbered: tier === 'overloaded',
    speedMultiplier: tierCfg.speed,
    fatigueMultiplier: tierCfg.fatigue
  };
}

/**
 * Wszystko, co teraz zmienia tempo rodziny: mnożnik i zdanie dla gracza. Z tej jednej listy liczy się marsz
 * i powstaje wyjaśnienie w panelu, więc status „spowolnieni” zawsze ma podaną przyczynę.
 * @returns {{ speed: number, text: string }[]}
 */
export function getMarchFactors(survivalState, inventory, weatherSeverity = null, isInterior = false) {
  const factors = [];
  const add = (speed, text) => {
    if (speed !== 1) factors.push({ speed, text });
  };
  const weather = weatherSeverity?.moveSpeedMultiplier;
  if (!isInterior && Number.isFinite(weather)) add(1 - (1 - clamp(weather, 0.5, 1)) * getPremium(survivalState?.members?.father ?? {}, 'weather'), describeWeatherSlowdown(weatherSeverity));
  const carry = getCarryStatus(survivalState, inventory);
  const isWoodHeavy = (inventory?.wood ?? 0) * RESOURCE_WEIGHTS.wood > carry.weight / 2;
  const isOver = carry.tier === 'overloaded';
  add(carry.speedMultiplier, isWoodHeavy
    ? `${isOver ? 'Niesiecie za dużo, a' : 'Bagaż jest ciężki,'} najwięcej waży Opał. Część można zostawić, a pod dachem pójść po świeży.`
    : isOver ? 'Niesiecie za dużo. Zostawcie coś, a pójdzie lżej.' : 'Bagaż jest ciężki.');
  const members = survivalState?.members;
  if (!members) return factors;

  const { father } = members;
  if (father && (father.food < 50 || father.fatigue >= 75 || father.water < 35)) {
    const causes = [father.food < 50 && 'głodny', father.water < 35 && 'spragniony', father.fatigue >= 75 && 'bardzo zmęczony'].filter(Boolean);
    add(0.88, `Ojciec jest ${causes.join(' i ')}, więc prowadzi wolniej.`);
  }
  const some = (test) => FAMILY_ROLES.filter((role) => members[role] && test(members[role]));
  const names = (roles) => roles.map((role) => ROLE_LABELS[role]).join(', ');
  const weak = some((m) => m.illness?.stage === 'acute' || m.health < 45);
  if (weak.length) add(0.85, `Brakuje zdrowia: ${names(weak)}. Reszta dopasowuje krok.`);
  const freezing = some((m) => m.warmth < 30);
  if (freezing.length) add(0.92, `Zimno odbiera siły: ${names(freezing)}.`);
  const { heat } = survivalState;
  if (heat?.stroke) add(HEAT.strokeSpeed, `${ROLE_LABELS[heat.stroke.role]} ma udar. Potrzebny jest odpoczynek w cieniu albo pod dachem.`);
  else if (heat && isOverheated(heat)) add(HEAT.weakSpeed, 'Upał odbiera siły. Pomoże cień i woda.');
  const hurt = some((m) => m.injury && getInjuryEffect(m.injury).speed < 1).sort((a, b) => getInjuryEffect(members[a].injury).speed - getInjuryEffect(members[b].injury).speed)[0];
  if (hurt) add(getInjurySpeed(members), `${ROLE_LABELS[hurt]}: ${getInjuryTag(members[hurt], hurt)}. Idziecie tempem tej osoby.`);
  add(getMissionFactor(survivalState.missions, 'speed'), getMissionMarch(survivalState.missions));
  if (survivalState.hail?.isSore) add(HAIL_STRIKE.soreSpeed, 'Grad was poobijał. Przejdzie za godzinę albo dwie.');
  const mood = getMoodLevel(members);
  if (mood) add(mood === 2 ? MOOD.awfulSpeed : MOOD.lowSpeed, 'Nastrój jest ciężki i nikomu się nie spieszy. Pomoże wspólny czas, światło w domu i dobry sen.');
  if (!isInterior) {
    const legs = getLegsLevel(survivalState.spirits?.legs ?? 0);
    if (legs) add(legs === 2 ? LEGS.wornSpeed : LEGS.tiredSpeed, legs === 2 ? 'Dziecko nie nadąża, więc idziecie jego krokiem. Potrzebny jest dłuższy postój.' : 'Dziecko bolą nogi. Przyda się postój.');
    if (survivalState.isChildSleepy) add(getSleepySpeed(true), 'Dziecko jest senne i ledwo idzie. Potrzebny jest dach i sen.');
    add(father ? getPremium(father, 'moveSpeed') : 1, 'Po wspólnym śniadaniu idzie się raźniej.');
  }
  return factors;
}

/** Tempo rodziny, od 0,48 do 1,15; ponad 1 tylko po śniadaniu. */
export function getFamilyMoveSpeedMultiplier(survivalState, inventory, weatherSeverity = null, isInterior = false) {
  const mult = getMarchFactors(survivalState, inventory, weatherSeverity, isInterior).reduce((product, { speed }) => product * speed, 1);
  return clamp(Math.round(mult * 1000) / 1000, 0.48, 1.15);
}

/** Poniżej tego tempa na ekranie pojawia się „spowolnieni”. */
const SLOWED_BELOW = 0.88;

/**
 * Tempo marszu słowem i z przyczynami, do panelu rodziny.
 * @param {string} groundNote zdanie o podłożu z js/game.js albo pusty tekst
 */
export function describeMarch(survivalState, inventory, weatherSeverity, isInterior, groundNote = '') {
  const speed = getFamilyMoveSpeedMultiplier(survivalState, inventory, weatherSeverity, isInterior);
  const word = speed < 0.7 ? 'bardzo spowolnieni' : speed < SLOWED_BELOW ? 'spowolnieni' : speed < 0.98 ? 'trochę wolniej' : speed > 1 ? 'raźnym krokiem' : 'zwykłym krokiem';
  const reasons = getMarchFactors(survivalState, inventory, weatherSeverity, isInterior).map(({ text }) => text);
  return { word, isLow: speed < SLOWED_BELOW, text: [...reasons, groundNote].filter(Boolean).join(' ') || 'Nic was nie spowalnia.' };
}

/**
 * Zwraca zwięzłą tablicę aktywnych statusów grupowych (max 4) do wyświetlenia na ekranie gry.
 */
export function getGroupActiveStatuses(
  survivalState,
  inventory,
  weatherSeverity = null,
  isInterior = false
) {
  const statuses = [];
  const carry = getCarryStatus(survivalState, inventory);
  if (carry.tier === 'overloaded') {
    statuses.push('Przeciążeni');
  } else if (carry.tier === 'heavy') {
    statuses.push('Ciężki plecak');
  }

  const heat = survivalState?.heat;
  if (heat?.stroke) statuses.push('Udar');
  else if (heat && isOverheated(heat)) statuses.push('Przegrzani');
  if (!isInterior && heat?.mode) statuses.push(heat.mode === 'shade' ? 'W cieniu' : 'Pełne słońce');

  if (survivalState?.hail?.isSore) statuses.push('Obici gradem');
  if (!isInterior && getLegsLevel(survivalState?.spirits?.legs ?? 0) === 2) statuses.push('Dziecko nie nadąża');

  const members = survivalState?.members;
  if (members) {
    if (getMoodLevel(members)) statuses.push('Ciężki nastrój');
    let anyCold = false;
    for (let i = 0; i < FAMILY_ROLES.length; i++) {
      const m = members[FAMILY_ROLES[i]];
      if (m && m.warmth < 40) {
        anyCold = true;
        break;
      }
    }
    if (anyCold) {
      statuses.push('Wychłodzeni');
    }
  }

  if (!isInterior && weatherSeverity) {
    if (weatherSeverity.isWet) {
      statuses.push('Zmoknięci');
    }
    if (weatherSeverity.isLowVisibility) {
      statuses.push('Słaba widoczność');
    }
  }

  const moveMult = getFamilyMoveSpeedMultiplier(survivalState, inventory, weatherSeverity, isInterior);
  if (moveMult < SLOWED_BELOW) {
    statuses.push('Spowolnieni');
  }

  return statuses.slice(0, 4);
}

/** Zwraca rolę osoby, której zdrowie spadło do zera, albo `null`. */
export function getCollapsedRole(survivalState) {
  const members = survivalState && survivalState.members;
  if (!members) return null;
  return FAMILY_ROLES.find((role) => members[role] && members[role].health <= 0) || null;
}

/**
 * Stosuje skutki „Złego snu” do stanu odtworzonego z ostatniego noclegu.
 * Traci się tylko morale; zdrowie i potrzeby dostają bezpieczne minimum.
 */
export function applyBadDreamWake(survivalState, dreamerRole = 'father') {
  for (const role of FAMILY_ROLES) {
    const m = survivalState.members[role];
    const loss = role === dreamerRole ? BAD_DREAM_CONFIG.dreamerMoraleLoss : BAD_DREAM_CONFIG.othersMoraleLoss;
    m.morale = clamp(m.morale - loss, 0, 100);
    m.health = Math.max(m.health, BAD_DREAM_CONFIG.minHealth);
    m.water = Math.max(m.water, BAD_DREAM_CONFIG.minWater);
    m.food = Math.max(m.food, BAD_DREAM_CONFIG.minFood);
    m.warmth = Math.max(m.warmth, BAD_DREAM_CONFIG.minWarmth);
  }
}

export const FAMILY_STATUS_WORDS = Object.freeze(['Spokój', 'Niepokój', 'Napięcie', 'Kryzys', 'Załamanie']);

/** Od tej wartości najsłabszej potrzeby (0–100) zaczyna się kolejny, gorszy poziom. */
const STATUS_LIMITS = [50, 35, 20, 8];

/** Przyczyna słowami: [Ojciec, Matka, Dziecko]. */
const STATUS_CAUSES = Object.freeze({
  water: ['spragniony', 'spragniona', 'spragnione'],
  food: ['głodny', 'głodna', 'głodne'],
  warmth: ['marznie', 'marznie', 'marznie'],
  rest: ['zmęczony', 'zmęczona', 'zmęczone'],
  health: ['osłabiony', 'osłabiona', 'osłabione'],
  morale: ['przygnębiony', 'przygnębiona', 'przestraszone'],
  illness: ['chory', 'chora', 'chore'],
  injury: ['ranny', 'ranna', 'ranne']
});

/**
 * Ogólny stan rodziny: tak dobry jak najsłabsza potrzeba najsłabszej osoby. Tylko podsumowuje, nie dodaje kar.
 * @returns {{ level: number, word: string, cause: string }} poziom 0–4
 */
export function getFamilyStatus(survivalState) {
  let worst = { level: 0, value: Infinity, cause: '' };
  FAMILY_ROLES.forEach((role, who) => {
    const m = survivalState.members[role];
    const values = { water: m.water, food: m.food, warmth: m.warmth, rest: 100 - m.fatigue, health: m.health, morale: m.morale };
    const found = Object.entries(values).map(([need, value]) => ({ need, value, level: STATUS_LIMITS.filter((limit) => value < limit).length }));
    if (m.illness.stage === 'acute') found.push({ need: 'illness', value: 0, level: m.illness.severity >= 2 ? 3 : 2 });
    if (m.injury) found.push({ need: 'injury', value: 50, level: getInjuryEffect(m.injury).level });
    for (const f of found) {
      if (f.level > worst.level || (f.level === worst.level && f.level > 0 && f.value < worst.value)) {
        worst = { level: f.level, value: f.value, cause: `${ROLE_LABELS[role]} ${STATUS_CAUSES[f.need][who]}` };
      }
    }
  });
  return { level: worst.level, word: FAMILY_STATUS_WORDS[worst.level], cause: worst.cause };
}

/** Słowa dla średniej całej rodziny, od najlepszego; progi jak w statusach osób. */
const OVERVIEW = Object.freeze([
  Object.freeze({ need: 'water', name: 'Woda', words: ['napojeni', 'przydałby się łyk', 'spragnieni', 'odwodnieni'] }),
  Object.freeze({ need: 'food', name: 'Jedzenie', words: ['najedzeni', 'coś by zjedli', 'głodni', 'bardzo głodni'] }),
  Object.freeze({ need: 'warmth', name: 'Ciepło', words: ['jest im ciepło', 'trochę chłodno', 'marzną', 'wyziębieni'] }),
  Object.freeze({ need: 'rest', name: 'Siły', words: ['wypoczęci', 'trochę zmęczeni', 'zmęczeni', 'wyczerpani'] }),
  Object.freeze({ need: 'health', name: 'Zdrowie', words: ['dobre', 'mogło być lepiej', 'słabe', 'bardzo słabe'] }),
  Object.freeze({ need: 'morale', name: 'Nastrój', words: ['dobry', 'trzymają się', 'ciężki', 'bardzo zły'] })
]);
const OVERVIEW_LIMITS = [75, 50, 25];

/** Potrzeby całej rodziny słowami, bez liczb; `isLow` to wartości poniżej progu statusu. */
export function getFamilyOverview(survivalState) {
  const members = FAMILY_ROLES.map((role) => survivalState.members[role]);
  return OVERVIEW.map(({ need, name, words }) => {
    const average = members.reduce((sum, m) => sum + (need === 'rest' ? 100 - m.fatigue : m[need]), 0) / members.length;
    const level = OVERVIEW_LIMITS.filter((limit) => average < limit).length;
    return { name, word: words[level], isLow: level >= 2 };
  });
}

/** Sprawdza, czy ekwipunek pokrywa koszt danego przepisu. */
export function canAffordRecipe(inventory, recipe) {
  if (!inventory || !recipe || !recipe.cost) return false;
  const entries = Object.entries(recipe.cost);
  for (let i = 0; i < entries.length; i++) {
    const [key, amount] = entries[i];
    if ((inventory[key] ?? 0) < amount) return false;
  }
  return true;
}

/** Szybkie podanie 1 porcji Jedzenia wybranemu lub najgłodniejszemu członkowi rodziny. */
export function quickFeedFamily(survivalState, inventory, rngFn = null, targetRole = null) {
  if (!survivalState || !survivalState.members || !inventory) {
    return { ok: false, message: 'Nie można podać jedzenia.' };
  }
  if (!spendResource(inventory, 'food', 1)) {
    return { ok: false, message: 'Brak jedzenia w zapasach.' };
  }

  let chosenRole =
    typeof targetRole === 'string' && FAMILY_ROLES.includes(targetRole) && survivalState.members[targetRole]
      ? targetRole
      : null;

  if (!chosenRole) {
    chosenRole = FAMILY_ROLES[0];
    let lowest = Infinity;
    for (let i = 0; i < FAMILY_ROLES.length; i++) {
      const role = FAMILY_ROLES[i];
      const m = survivalState.members[role];
      if (m && m.food < lowest) {
        lowest = m.food;
        chosenRole = role;
      }
    }
  }

  const target = survivalState.members[chosenRole];
  target.food = clamp(target.food + 30, 0, 100);
  target.morale = clamp(target.morale + 1, 0, 100);

  const flavor = pickFlavor('food', 'quick', rngFn) || 'suchy baton i krakersy';
  return {
    ok: true,
    role: chosenRole,
    flavor,
    message: `-1 Jedzenie (${ROLE_LABELS[chosenRole]}): ${flavor}.`
  };
}

/** Szybkie podanie 1 porcji Wody wybranemu lub najbardziej spragnionemu członkowi rodziny. */
export function quickDrinkFamily(survivalState, inventory, rngFn = null, targetRole = null) {
  if (!survivalState || !survivalState.members || !inventory) {
    return { ok: false, message: 'Nie można podać wody.' };
  }
  if (!spendResource(inventory, 'water', 1)) {
    return { ok: false, message: 'Brak wody w zapasach.' };
  }

  let chosenRole =
    typeof targetRole === 'string' && FAMILY_ROLES.includes(targetRole) && survivalState.members[targetRole]
      ? targetRole
      : null;

  if (!chosenRole) {
    chosenRole = FAMILY_ROLES[0];
    let lowest = Infinity;
    for (let i = 0; i < FAMILY_ROLES.length; i++) {
      const role = FAMILY_ROLES[i];
      const m = survivalState.members[role];
      if (m && m.water < lowest) {
        lowest = m.water;
        chosenRole = role;
      }
    }
  }

  const target = survivalState.members[chosenRole];
  target.water = clamp(target.water + 60, 0, 100);
  coolByDrink(survivalState.heat);

  const flavor = pickFlavor('water', 'quick', rngFn) || 'letnia woda z metalowym posmakiem';
  return {
    ok: true,
    role: chosenRole,
    flavor,
    message: `-1 Woda (${ROLE_LABELS[chosenRole]}): ${flavor}.`
  };
}

/** Podanie 1 dawki Leków wybranemu lub najbardziej potrzebującemu członkowi rodziny. */
export function useMedsOnFamily(survivalState, inventory, targetRole = null, rngFn = null) {
  if (!survivalState || !survivalState.members || !inventory) {
    return { ok: false, message: 'Nie można użyć leków.' };
  }
  if ((inventory.meds ?? 0) < 1) {
    return { ok: false, message: 'Brak leków w zapasach.' };
  }

  let chosenRole = null;
  let resolvedRng = rngFn;
  if (typeof targetRole === 'string' && FAMILY_ROLES.includes(targetRole) && survivalState.members[targetRole]) {
    chosenRole = targetRole;
  } else if (typeof targetRole === 'function' || (targetRole && typeof targetRole.next === 'function')) {
    resolvedRng = targetRole;
  }

  let target = null;
  if (chosenRole) {
    target = survivalState.members[chosenRole];
    const isHealthyFull =
      target.health >= 99 && !injuryNeedsMeds(target) && (!target.illness || target.illness.stage === 'healthy');
    if (isHealthyFull) {
      return { ok: false, message: `${ROLE_LABELS[chosenRole]} nie potrzebuje teraz leków.` };
    }
  } else {
    const stagePriority = { acute: 3, prodrome: 2, recovery: 1, incubation: 0, healthy: 0 };
    let bestScore = -1;

    for (let i = 0; i < FAMILY_ROLES.length; i++) {
      const role = FAMILY_ROLES[i];
      const m = survivalState.members[role];
      if (!m) continue;
      const sp = stagePriority[m.illness?.stage || 'healthy'] || 0;
      const healthNeed = Math.max(0, 100 - m.health);
      const score = sp * 100 + healthNeed;
      if (score > bestScore) {
        bestScore = score;
        chosenRole = role;
      }
    }

    target = chosenRole ? survivalState.members[chosenRole] : null;
    if (!target || bestScore < 5) {
      return { ok: false, message: 'Nikt nie potrzebuje teraz leków.' };
    }
  }

  spendResource(inventory, 'meds', 1);
  treatInjury(target);

  const il = target.illness;
  if (il && il.stage === 'acute') {
    il.t -= 18;
    if (il.t <= 0) {
      il.stage = 'recovery';
      il.t = 12;
    }
    target.health = clamp(target.health + 14, 0, 100);
    target.morale = clamp(target.morale + 4, 0, 100);
  } else if (il && (il.stage === 'prodrome' || il.stage === 'recovery')) {
    il.stage = 'healthy';
    il.t = 0;
    il.severity = 0;
    target.health = clamp(target.health + 10, 0, 100);
    target.morale = clamp(target.morale + 3, 0, 100);
  } else {
    target.health = clamp(target.health + 22, 0, 100);
    target.morale = clamp(target.morale + 2, 0, 100);
  }

  const flavor = pickFlavor('meds', 'quick', resolvedRng) || 'gorzka tabletka popita resztką wody';
  return {
    ok: true,
    role: chosenRole,
    flavor,
    message: `-1 Leki (${ROLE_LABELS[chosenRole]}): ${flavor}.`
  };
}

/** Woda z garnka trafia do misek, tak jak przy zwykłym obiedzie. */
const DISH_WATER = 20;

/** Powód, dla którego Matka nie może teraz gotować w garnku, albo pusty tekst. */
export function getPotObstacle(survivalState, isFlooded) {
  const { mother } = survivalState.members;
  if (isFlooded) return 'W zalanym domu nie da się gotować w garnku.';
  return mother.health < 25 || mother.illness?.stage === 'acute' ? 'Matka jest zbyt słaba, żeby gotować w garnku.' : '';
}

/** Koszt i porcje dania dla rodziny w jej obecnym stanie, tak jak `getMealPlan`. */
export const getDishPlan = (recipe, survivalState, inventory, powerHours) =>
  getMealPlan({ food: recipe.effects.food, water: DISH_WATER, cost: recipe.cost }, survivalState, inventory, powerHours);

/**
 * Gotowanie Matki w schronieniu dla całej rodziny. Danie zjedzone w porze posiłku (`gameHours`) liczy się do rytmu dnia, ale mniejszy posiłek można dojeść.
 */
export function cookMealByMother(survivalState, inventory, recipeId, isSheltered, powerHours = 0, gameHours = null) {
  if (!survivalState || !survivalState.members || !inventory) {
    return { ok: false, reason: 'invalid_state', message: 'Nie można teraz gotować.' };
  }

  const recipe = findRecipe(recipeId);
  if (!recipe) {
    return { ok: false, reason: 'unknown_recipe', message: 'Nieznany przepis.' };
  }

  if (!isSheltered) {
    return { ok: false, reason: 'not_sheltered', message: 'Wejdź pod dach, aby gotować.' };
  }

  if (getPotObstacle(survivalState)) {
    return { ok: false, reason: 'mother_unwell', message: 'Matka jest zbyt słaba, by teraz gotować.' };
  }

  const { cost, gains, isEnough } = getDishPlan(recipe, survivalState, inventory, powerHours);
  const meal = gameHours === null || recipe.effects.brew ? null : getOpenMeal(survivalState.meals, gameHours);
  if (!canAffordRecipe(inventory, { cost })) {
    return { ok: false, reason: 'missing_resources', message: 'Brakuje składników lub opału.' };
  }

  const costEntries = Object.entries(cost);
  for (let i = 0; i < costEntries.length; i++) {
    spendResource(inventory, costEntries[i][0], costEntries[i][1]);
  }

  // Gdy garnek stoi na ogniu, rodzina odpoczywa; bonus z dania liczy się dopiero od posiłku
  tickSurvivalNeeds(
    survivalState,
    getCookHours(recipe, survivalState),
    { isInterior: true, coldMultiplier: 0.4, isDownpour: false, moraleMultiplier: 0.5, sleeping: true, hasFire: true, powerHours },
    null
  );

  const fx = recipe.effects || {};

  for (let i = 0; i < FAMILY_ROLES.length; i++) {
    const m = survivalState.members[FAMILY_ROLES[i]];
    if (!m) continue;
    m.food = clamp(m.food + gains[FAMILY_ROLES[i]].food, 0, 100);
    m.water = clamp(m.water + gains[FAMILY_ROLES[i]].water, 0, 100);
    if (Number.isFinite(fx.warmth)) m.warmth = clamp(m.warmth + fx.warmth, 0, 100);
    if (Number.isFinite(fx.fatigue)) m.fatigue = clamp(m.fatigue + fx.fatigue, 0, 100);
    if (Number.isFinite(fx.morale)) m.morale = clamp(m.morale + fx.morale, 0, 100);

    if (Number.isFinite(fx.illnessRecoveryHours) && m.illness) {
      if (m.illness.stage === 'recovery') {
        m.illness.t -= fx.illnessRecoveryHours;
        if (m.illness.t <= 0) {
          m.illness.stage = 'healthy';
          m.illness.t = 0;
          m.illness.severity = 0;
        }
      }
    }

    if (fx.buff) applyDishBuff(m, fx.buff);
    if (fx.brew) m.brew = { ...fx.brew, hours: ROOF_BUFF_HOURS };
  }
  if (meal) survivalState.meals[`pot_${getSlot(meal)}`] = gameHours;

  return {
    ok: true,
    recipe,
    hours: getCookHours(recipe, survivalState),
    message: `Matka ugotowała${meal ? ` ${meal.accusative}` : ''}: ${recipe.name}.${isEnough ? '' : ' Zapasów nie starczyło, żeby wszyscy się najedli.'} Rodzina odpoczęła ${powerHours > 0 ? 'w cieple' : 'przy ogniu'}. Zapisano stan.`
  };
}

/** Naprawa wbudowanej siekiery Ojca (koszt: 1 Części, podnosi stan o 1 poziom). */
export function repairFatherAxe(survivalState, inventory) {
  if (!survivalState || !survivalState.axe || !inventory) {
    return { ok: false, message: 'Brak danych siekiery.' };
  }

  const axe = survivalState.axe;
  if (axe.state === AXE_STATE.SHARP && axe.usesLeft >= AXE_MAX_USES_SHARP) {
    return { ok: false, message: 'Siekiera Ojca jest już ostra.' };
  }

  if (!spendResource(inventory, 'parts', 1)) {
    return { ok: false, message: 'Potrzeba 1 Części do naprawy siekiery.' };
  }

  if (axe.state === AXE_STATE.BROKEN) {
    axe.state = AXE_STATE.DULL;
    axe.usesLeft = AXE_MAX_USES_DULL;
  } else {
    axe.state = AXE_STATE.SHARP;
    axe.usesLeft = AXE_MAX_USES_SHARP;
  }

  return {
    ok: true,
    axeState: axe.state,
    usesLeft: axe.usesLeft,
    message: `Ojciec naprawił siekierę (${AXE_STATE_LABELS[axe.state]}).`
  };
}

/** Prostowanie łomu: 1 Część i znów jest jak nowy. */
export function straightenCrowbar(survivalState, inventory) {
  if (!isCrowbarBent(survivalState.crowbar)) return { ok: false, message: 'Łom jest prosty.' };
  if (!spendResource(inventory, 'parts', 1)) return { ok: false, message: 'Potrzeba 1 Części, żeby wyprostować łom.' };
  survivalState.crowbar = createCrowbar();
  return { ok: true, message: 'Ojciec wyprostował łom.' };
}

export const CHOPPING = Object.freeze({ minutes: 20, fatigue: 14 });

/**
 * Rąbanie drewna w ostateczności przez Ojca.
 * Wymaga siekiery !== 'broken', daje +2 Opał (ostra) lub +1 Opał (stępiona),
 * męczy Ojca (`CHOPPING`) i zużywa siekierę (sharp → dull → broken).
 */
export function chopWoodByFather(survivalState, inventory, rngFn = null) {
  if (!survivalState || !survivalState.axe || !survivalState.members?.father || !inventory) {
    return { ok: false, message: 'Nie można teraz rąbać drewna.' };
  }

  const axe = survivalState.axe;
  const father = survivalState.members.father;

  if (axe.state === AXE_STATE.BROKEN) {
    return { ok: false, message: 'Siekiera jest zniszczona — trzeba ją naprawić Częściami.' };
  }

  if (isLaidUp(father)) return { ok: false, message: 'Ojciec nie utrzyma się na tej nodze. Siekiera musi poczekać.' };
  if (father.fatigue >= 92) {
    return { ok: false, message: 'Ojciec jest zbyt wyczerpany, by rąbać drewno.' };
  }

  const gained = axe.state === AXE_STATE.SHARP ? 2 : 1;
  addResource(inventory, 'wood', gained);
  const strained = addStrain(father, 'father', CHOPPING.fatigue, `drzewo:${axe.state}:${axe.usesLeft}`);
  axe.usesLeft = Math.max(0, (axe.usesLeft || 0) - 1);

  let axeNotice = '';
  if (axe.usesLeft <= 0) {
    if (axe.state === AXE_STATE.SHARP) {
      axe.state = AXE_STATE.DULL;
      axe.usesLeft = AXE_MAX_USES_DULL;
      axeNotice = 'Siekiera Ojca stępiła się.';
    } else if (axe.state === AXE_STATE.DULL) {
      axe.state = AXE_STATE.BROKEN;
      axe.usesLeft = 0;
      axeNotice = 'Trzonek pękł — siekiera jest zniszczona.';
    }
  }

  const flavor = pickFlavor('wood', 'find', rngFn);
  const baseMsg = `Ojciec narąbał opału: +${gained} Opał.${strained && ` ${strained}`}`;
  return {
    ok: true,
    gained,
    axeState: axe.state,
    usesLeft: axe.usesLeft,
    axeNotice,
    flavor,
    message: axeNotice ? `${baseMsg} ${axeNotice}` : baseMsg
  };
}

/** Powód, dla którego nie da się teraz zrobić postoju pod gołym niebem, albo `null`. */
export function getRoadStopObstacle(isDownpour) {
  return isDownpour ? 'W takiej ulewie nie odpoczniecie. Poszukajcie domu albo szopy.' : null;
}

/**
 * Postój w drodze (js/roadStop.js): płaci się tylko czasem, gry nie zapisuje. Chłód działa tak jak w marszu.
 * `hoursToRain` przerywa postój, zanim lunie.
 */
export function restOnRoad(survivalState, inventory, env = {}, wanted = 1, { hoursToRain = null, rng = null } = {}) {
  const { isDownpour = false, coldMultiplier = 1, hungerMultiplier = 1, heat = null } = env;
  const obstacle = getRoadStopObstacle(isDownpour);
  if (obstacle) return { ok: false, mode: 'road', hours: 0, savedCheckpoint: false, message: obstacle };
  const { members } = survivalState;
  const isCut = hoursToRain !== null && hoursToRain < wanted;
  const hours = isCut ? Math.max(0.25, hoursToRain) : Math.min(ROAD_STOP.maxHours, wanted);
  const before = { fatigue: Object.fromEntries(FAMILY_ROLES.map((role) => [role, members[role].fatigue])), legs: survivalState.spirits.legs };
  tickSurvivalNeeds(survivalState, hours, { isInterior: false, isDownpour, coldMultiplier, hungerMultiplier, heat, sleeping: true, inventory }, null);
  const report = recoverOnRoad(survivalState, before, hours, env, rng);
  for (const role of FAMILY_ROLES) members[role].morale = clamp(members[role].morale + ROAD_STOP.moralePerHour * hours, 0, 100);
  const note = isCut ? ' Przerwał wam deszcz.' : heat === 'sun' ? ' W cieniu odpoczęlibyście szybciej.' : '';
  return { ok: true, mode: 'road', hours, savedCheckpoint: false, message: report + note };
}

/** O ile więcej sił daje odpoczynek po posiłku; `fatigueRecovery` jest już tylko w starszych zapisach. */
const getMealRest = (member) => getPremium(member, 'restEfficiency') * getPremium(member, 'fatigueRecovery');

/** Przeczucie przy liczniku postoju, słowami. */
export const describeRoadStop = (survivalState, hours, env) =>
  getStopForecast(survivalState, Object.fromEntries(FAMILY_ROLES.map((role) => [role, FAMILY_RATES[role].sleepFatigue * getMealRest(survivalState.members[role])])), hours, env);

/** „Przeczekaj” pod dachem: sam upływ czasu, bez odpoczynku i premii. */
export function waitUnderRoof(survivalState, inventory, hours, powerHours = 0) {
  const { members } = survivalState;
  const tired = FAMILY_ROLES.map((role) => members[role].fatigue);
  tickSurvivalNeeds(survivalState, hours, { isInterior: true, coldMultiplier: 0.4, moraleMultiplier: 0.5, sleeping: true, hasFire: powerHours > 0, powerHours, inventory }, null);
  FAMILY_ROLES.forEach((role, i) => { members[role].fatigue = tired[i]; });
  return { ok: true, hours, message: 'Przeczekaliście pod dachem. Zapisano stan.' };
}

/**
 * Woda z rzeki albo stawu. Przegotowana jest bezpieczna, ale wymaga opału i ogniska bez ulewy.
 * Surowa od razu gasi pragnienie całej rodziny, za to każdy może po niej zachorować (`illnessChance` × podatność osoby).
 */
export const SHORE_WATER = Object.freeze({
  boil: Object.freeze({ minutes: 20, wood: 1, water: 3 }),
  raw: Object.freeze({ minutes: 5, water: 3, thirstTo: 90, illnessChance: 0.12 })
});

export const SNOW_WATER = Object.freeze({ minutes: 15, wood: 1, water: 2 });

/** Topienie śniegu w garnku; w domu z prądem bez Opału. */
export function meltSnow(survivalState, inventory, powerHours = 0) {
  const wood = powerHours > 0 ? 0 : SNOW_WATER.wood;
  if (!spendResource(inventory, 'wood', wood)) return { ok: false, minutes: 0, message: 'Brak opału, nie ma na czym stopić śniegu.' };
  addResource(inventory, 'water', SNOW_WATER.water);
  return {
    ok: true,
    minutes: SNOW_WATER.minutes,
    message: `Pełen garnek śniegu, a wody tylko na dnie (+${SNOW_WATER.water} Woda${wood ? `, -${wood} Opał` : ''}).`
  };
}

/** Powód, dla którego nie da się teraz przegotować wody na brzegu, albo `null`. */
export function getBoilObstacle(inventory, isDownpour) {
  if (isDownpour) return 'ulewa zgasi ogień';
  if ((inventory.wood ?? 0) < SHORE_WATER.boil.wood) return 'brak opału';
  return null;
}

export function takeShoreWater(survivalState, inventory, { boil, isDownpour = false }, rngFn = null) {
  const rule = boil ? SHORE_WATER.boil : SHORE_WATER.raw;
  if (boil) {
    if (getBoilObstacle(inventory, isDownpour)) return { ok: false };
    spendResource(inventory, 'wood', rule.wood);
  } else {
    for (const role of FAMILY_ROLES) {
      const m = survivalState.members[role];
      m.water = Math.max(m.water, rule.thirstTo);
      if (m.illness.stage === 'healthy' && sampleRng(rngFn, 0.99) < rule.illnessChance * FAMILY_RATES[role].illnessRisk) {
        m.illness = { stage: 'incubation', t: randRange(...ILLNESS_DURATIONS.incubation, rngFn), severity: 0 };
      }
    }
  }
  addResource(inventory, 'water', rule.water);
  return {
    ok: true,
    minutes: rule.minutes,
    gained: rule.water,
    message: boil
      ? `Przegotowana woda jest bezpieczna (+${rule.water} Woda, -${rule.wood} Opał).`
      : `Napiliście się prosto z brzegu i nabraliście wody (+${rule.water} Woda). Oby nikomu nie zaszkodziła.`
  };
}

/** Opał na ciepłą noc zależnie od pogody na zewnątrz i skutki zimnej nocy, która nic nie kosztuje. */
const FIRST_DAWN_HOUR = 29.5; // 5:30 drugiego dnia
export const NIGHT_REST = Object.freeze({
  hours: 6,
  wood: Object.freeze({ usual: 2, cold: 3, snowy: 4 }),
  /** Zdrowie z ciepłej nocy; w gorączce połowa. Resztę dają dania z garnka i wywar. */
  health: 6,
  healthAcute: 3,
  coldWeatherFrom: 1.35,
  coldFatigueRecovery: 0.5,
  coldWarmth: Object.freeze([15, 35])
});

/** `cold` to deszcz, ulewa i wichura; `snowy`, gdy leży śnieg. */
export function getNightKind(isSnowy, coldMultiplier) {
  if (isSnowy) return 'snowy';
  return coldMultiplier >= NIGHT_REST.coldWeatherFrom ? 'cold' : 'usual';
}

/** Opał na ciepłą noc; zero, gdy prądu z agregatu starczy na cały sen. */
/** Przy dymiącym kominie to samo danie stoi na ogniu dłużej. */
export const getCookHours = (recipe, survivalState) => Math.round(recipe.hours * getMissionFactor(survivalState.missions, 'cook') * 2) / 2;

/** Opał ponad zwykłą noc: nieszczelne okno (misja) i ostra trudność. */
export const getExtraWood = (survivalState) => getMissionWood(survivalState.missions) + getDifficulty(survivalState).nightWood;

export function getNightWood(kind, powerHours = 0) {
  return powerHours >= NIGHT_REST.hours ? 0 : NIGHT_REST.wood[kind];
}

/** Koszt i porcje posiłku. Obiad wymaga ognia, chyba że dom ma prąd. */
export const getMealPlan = (meal, survivalState, inventory, powerHours = 0) =>
  planMeal(meal, powerHours > 0 ? withoutWood(meal.cost) : meal.cost, survivalState.members, inventory);

/** Pierwszej nocy rodzina śpi po całym dniu drogi aż do świtu, każdej następnej zwykłe 6 h. */
export const getNightHours = (isFirstNight, gameHours) =>
  isFirstNight ? Math.max(NIGHT_REST.hours, FIRST_DAWN_HOUR - gameHours) : NIGHT_REST.hours;

/** Powód, dla którego rodzina nie może teraz zjeść razem, albo `null`. */
export function getMealObstacle(inventory, cost, isInterior, isDownpour) {
  if (!isInterior && isDownpour) return 'nie w takiej ulewie';
  if (!canAffordRecipe(inventory, { cost })) return 'brakuje zapasów';
  return null;
}

/** Wspólny posiłek, pod dachem albo w drodze. Nie zapisuje gry. */
export function eatSharedMeal(survivalState, inventory, gameHours, env, mealId = null) {
  const meal = mealId ? [...MEALS, QUICK_LUNCH].find((m) => m.id === mealId) : getOpenMeal(survivalState.meals, gameHours);
  if (!meal || getMealWait(meal, survivalState.meals, gameHours)) return { ok: false, message: 'To nie pora na wspólny posiłek.' };
  const { cost, gains, isEnough } = getMealPlan(meal, survivalState, inventory, env.powerHours);
  if (getMealObstacle(inventory, cost, env.isInterior, env.isDownpour)) return { ok: false, message: 'Nie da się teraz zjeść razem.' };
  for (const [key, n] of Object.entries(cost)) spendResource(inventory, key, n);
  const hasFire = Boolean(env.hasFire || cost.wood);
  tickSurvivalNeeds(survivalState, meal.hours, { ...env, hasFire, sleeping: true, inventory }, null);
  for (const role of FAMILY_ROLES) {
    const m = survivalState.members[role];
    m.food = clamp(m.food + gains[role].food, 0, 100);
    m.water = clamp(m.water + gains[role].water, 0, 100);
    if (hasFire) m.warmth = clamp(m.warmth + meal.warmth, 0, 100);
    applySmallMeal(m, meal.buff, env.isInterior);
  }
  survivalState.meals[getSlot(meal)] = gameHours;
  return { ok: true, meal: meal.id, hasFire, hours: meal.hours, message: `${meal.name}: ${isEnough ? 'cała rodzina zjadła razem' : 'zapasów nie starczyło, żeby wszyscy się najedli'} (-${cost.food} Jedz, -${cost.water} Woda${cost.wood ? `, -${cost.wood} Opał` : ''}).` };
}

/**
 * Sen pod dachem, 6 h i zapis. Kosztuje tylko Opał; zimna noc (`isCold`) jest za darmo,
 * ale daje połowę sił, nie leczy i rodzina wstaje zmarznięta. Łagodna noc (`mild`) też jest za darmo,
 * a odpoczywa się w niej jak przy ogniu. `wakeWood`: ogień rozpalony dopiero po przebudzeniu (js/nightWeather.js).
 */
function sleepNight(survivalState, inventory, mode, powerHours, kind, gameHours, wakeWood, hours) {
  const isCold = mode === 'cold';
  const isMild = mode === 'mild';
  const { coldFatigueRecovery, coldWarmth } = NIGHT_REST;
  const needed = wakeWood ?? getNightWood(kind, powerHours);
  const wood = isCold || isMild || !needed ? 0 : needed + (wakeWood === null ? getExtraWood(survivalState) : getMissionWood(survivalState.missions));
  if (!spendResource(inventory, 'wood', wood)) {
    return { ok: false, mode: 'night', hours: 0, timeMin: 0, savedCheckpoint: false, message: `Na ciepłą noc potrzeba ${wood} Opału.` };
  }
  const evening = FAMILY_ROLES.map((role) => {
    const m = survivalState.members[role];
    return { fatigue: m.fatigue, warmth: m.warmth, health: m.health, healing: getPremium(m, 'sleepHealing'), extra: getPremiumSum(m, 'sleepHealth'), cheer: getPremiumSum(m, 'restMorale') };
  });
  tickSurvivalNeeds(
    survivalState,
    hours,
    { isInterior: true, coldMultiplier: 0.3, moraleMultiplier: 0.35, sleeping: true, hasFire: !isCold, powerHours },
    null
  );
  const inRhythm = finishNight(survivalState.meals, gameHours, hours);
  FAMILY_ROLES.forEach((role, i) => {
    const m = survivalState.members[role];
    const before = evening[i];
    if (isCold) {
      m.fatigue = before.fatigue - (before.fatigue - m.fatigue) * coldFatigueRecovery;
      m.warmth = clamp(before.warmth, ...coldWarmth);
      // Sama zimna noc nikogo nie dobije
      m.health = Math.max(m.health, Math.min(before.health, 20));
    } else {
      m.fatigue = clamp(m.fatigue - 10, 0, 100);
      m.warmth = clamp(m.warmth + (isMild || wakeWood ? 0 : 15), 0, 95);
      m.health = clamp(m.health + (m.illness?.stage === 'acute' ? NIGHT_REST.healthAcute : NIGHT_REST.health) * before.healing + before.extra, 0, 100);
      m.morale = clamp(m.morale + 10 + before.cheer, 0, 100);
    }
    if (inRhythm) m.morale = clamp(m.morale + RHYTHM_MORALE, 0, 100);
  });
  // Po wspólnym czasie śpi się spokojniej; nowy dzień to znowu wszystkie zajęcia
  const { calm: togetherCalm, isLit } = survivalState.together;
  const calm = togetherCalm + (isLit ? WALL_TORCHES.calm : 0);
  for (const role of FAMILY_ROLES) survivalState.members[role].fatigue = clamp(survivalState.members[role].fatigue - calm, 0, 100);
  Object.assign(survivalState.together, { done: [], calm: 0, isLit: false });
  let message = `Rodzina przespała noc w cieple (${Math.round(hours)} h, -${wood} Opał).`;
  if (isCold) message = `Rodzina przespała noc bez ognia i zmarzła (${Math.round(hours)} h).`;
  else if (isMild) message = `Noc była ciepła. Rodzina wyspała się bez ognia (${Math.round(hours)} h).`;
  else if (wakeWood) message = `Ojciec rozpalił ogień i do rana było ciepło (-${wood} Opał).`;
  else if (!wood) message = `Rodzina przespała noc przy cieple z agregatu (${Math.round(hours)} h).`;
  return {
    ok: true,
    mode: 'night',
    wood,
    hours,
    timeMin: hours * 60,
    savedCheckpoint: true,
    message: `${message}${inRhythm ? ' To był spokojny dzień.' : ''}${calm ? ' Spaliście spokojniej.' : ''} Zapisano stan.`
  };
}

/** Powód, dla którego tego zajęcia teraz nie da się zacząć, albo `''`. */
export function getTogetherObstacle(together, inventory, activity, powerHours = 0, isWarm = false) {
  if (activity.needsBook && !together.hasBook) return 'nie macie jeszcze książki';
  if (activity.needsGuitar && !together.hasGuitar) return 'nie macie gitary';
  if (together.done.includes(activity.id)) return 'dziś już było';
  if (needsFire(activity, powerHours, isWarm) && (inventory.wood ?? 0) < activity.wood) return 'brak Opału';
  return '';
}

/** Wspólne zajęcie pod dachem (js/together.js). Czas płynie jak na siedząco; gry nie zapisuje. */
export function spendTimeTogether(survivalState, inventory, id, powerHours = 0, isWarm = false) {
  const activity = TOGETHER.find((a) => a.id === id);
  const { together, members } = survivalState;
  const obstacle = activity && getTogetherObstacle(together, inventory, activity, powerHours, isWarm);
  if (!activity || obstacle) return { ok: false, hours: 0, message: 'Nie teraz.' };
  const isLit = needsFire(activity, powerHours, isWarm);
  if (isLit) spendResource(inventory, 'wood', activity.wood);
  tickSurvivalNeeds(survivalState, activity.hours, { isInterior: true, coldMultiplier: 0.4, sleeping: true, hasFire: isLit || powerHours > 0, powerHours, inventory }, null);
  for (const role of FAMILY_ROLES) members[role].morale = clamp(members[role].morale + activity.morale, 0, 100);
  together.done.push(id);
  if (activity.needsGuitar) together.songs++;
  together.calm = Math.max(together.calm, activity.calm);
  return { ok: true, hours: activity.hours, isLit, message: (!isLit && activity.warm?.message) || activity.message };
}

/** Nocleg pod dachem, zawsze z zapisem: 'night', 'cold' albo 'mild', patrz `sleepNight`. */
export function restInShelter(survivalState, inventory, mode = 'night', powerHours = 0, nightKind = 'usual', gameHours = 0, wakeWood = null, hours = NIGHT_REST.hours) {
  if (!survivalState || !survivalState.members || !inventory) {
    return { ok: false, hours: 0, timeMin: 0, savedCheckpoint: false, message: 'Nie można teraz odpocząć.' };
  }
  return sleepNight(survivalState, inventory, mode, powerHours, nightKind, gameHours, wakeWood, hours);
}
