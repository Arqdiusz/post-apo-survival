// wolfScene.js — przebieg spotkania z wilkiem w świecie gry. Zasady: js/wolf.js, rysunek: js/wolfArt.js, kadr: js/film.js.
// 1. Zapowiedź w marszu: ślady, wrony, sylwetka na skraju lasu. Kto się cofnie albo obejdzie, ten nie walczy.
// 2. Spotkanie: czas gry stoi, kamera jest blisko, co turę jeden wspólny plan rodziny.

import { createTalkPlayer } from './childTalk.js';
import { updateFacing } from './family.js';
import { drawBowShot } from './hunting.js';
import { PLANS, createWolfFight, getIntentText, getPlans, playTurn } from './wolf.js';
import { drawCrows, drawPebble, drawShout, drawSlash, drawWolf, drawWolfEyes, drawWolfTracks } from './wolfArt.js';

/** Wilk czeka tak daleko od rodziny (px), w spotkaniu stoi w odległości zależnej od `fight.distance`. */
const STAGE_DISTANCE = 190;
const STAND = [17, 36, 60];
const AVOIDED_AT = 245;
const MEET_AT = 105;
const STAGE_SEC = 4.5; // ślady, potem wrony, potem wilk
const PATIENCE_SEC = 15; // tyle stoi na skraju, zanim podejdzie
const WALK_SPEED = 30;
const ACT_SEC = 2.5;
const RESULT_SEC = 2.6;
const LEAVE_SEC = 2.4;

const say = (...lines) => ({ lines: lines.map(([speakerRole, text]) => ({ speakerRole, text })) });
const SIGNS = Object.freeze({
  tracks: ['mother', 'Stójcie. Ślady łap, duże i całkiem świeże.'],
  crows: ['child', 'Coś spłoszyło wrony.'],
  wolf: ['father', 'Wilk, tam przy drzewach. Możemy jeszcze zawrócić.'],
  avoided: ['mother', 'Został przy drzewach. Dobrze, że zawróciliśmy.']
});
const INTRO = Object.freeze({
  curious: say(['child', 'On idzie do nas…'], ['mother', 'Nie biegnij. Młody jest, sam nie wie, czego chce. Stójmy blisko siebie.']),
  hungry: say(['mother', 'Widać mu żebra. Ten się tak łatwo nie wystraszy.'], ['father', 'Nie spuszczajcie go z oczu. Najpierw zobaczmy, co zrobi.']),
  guard: say(['father', 'Nie podchodzi, tylko stoi na przejściu. Czegoś tu pilnuje.'], ['mother', 'To oddajmy mu to miejsce.']),
  hurt: say(['child', 'To ten sam. Kuleje.'], ['mother', 'Ranny jest gorszy niż głodny. Ostrożnie.'])
});
const RESULTS = Object.freeze({
  noise: ['Kamyk uderza tuż przy łapach. Wilk odskakuje.', 'Krzyk go nie rusza. Podchodzi bliżej.'],
  shield: ['Stoicie jedno przy drugim. Wilk nie widzi, kogo wybrać.', 'Wilk znajduje lukę i podchodzi bliżej.'],
  retreat: ['Krok za krokiem robi się dalej.', 'Ktoś się potyka. Wilk skraca odległość.'],
  shot: ['Strzała trafia w bok. Wilk skowyczy.', 'Strzała idzie nad grzbietem. Wilk patrzy na Dziecko.'],
  strike: ['Ojciec jest szybszy. Nóż trafia.', 'Nóż przecina powietrze.'],
  food: ['Wilk łapie jedzenie i niesie je między drzewa.', '']
});
const BITE_TEXT = Object.freeze({
  father: ['Zęby zamykają się na przedramieniu Ojca.', 'Wilk szarpie Ojca za nogę. Rana jest głęboka.'],
  mother: ['Wilk łapie Matkę za rękę i puszcza.', 'Wilk szarpie Matkę za nogę. Rana jest głęboka.'],
  child: ['Wilk łapie Dziecko za rękaw i kaleczy rękę. Ojciec wyrywa je z powrotem.', '']
});
const ENDINGS = Object.freeze({
  scared: say(['child', 'Poszedł! Naprawdę się nas bał?'], ['father', 'Nas trojga razem. Jednego by się nie bał.']),
  escaped: say(['mother', 'Nie idzie za nami. Jeszcze kawałek i dopiero się odwrócimy.']),
  bored: say(['father', 'Odchodzi. Chyba mu się znudziło.'], ['mother', 'Mnie też wystarczy.']),
  fed: say(['child', 'Był po prostu głodny.'], ['father', 'Teraz wie, że u nas jest jedzenie. Chodźmy stąd.']),
  wounded: say(['child', 'On płacze…'], ['mother', 'Wiem. Bardziej bałam się o ciebie.']),
  killed: say(['child', 'Już się nie rusza.'], ['father', 'Nie chciałem tego. Nie zostawił mi wyboru.']),
  mauled: say(['mother', 'Poszedł. Trzeba to opatrzyć, szybko.'], ['father', 'Pod dach. Tam się tym zajmiemy.'])
});
/** Po ugryzieniu nikt się nie cieszy, że wilk sam odszedł: najpierw rana. */
export const getEnding = (outcome, bites) => ENDINGS[bites > 0 && ['scared', 'escaped', 'bored'].includes(outcome) ? 'mauled' : outcome];

/**
 * @param {object} options
 * @param {ReturnType<import('./film.js').createFilm>} options.film
 * @param {Record<'father'|'mother'|'child', object>} options.people postacie, które scena ustawia
 * @param {object} options.survivalState
 * @param {object} options.inventory
 * @param {() => number} options.rng
 * @param {() => {isTorchLit: boolean, isDark: boolean, isRough: boolean, isSnowy: boolean}} options.getEnv
 * @param {(x: number, y: number) => boolean} options.isFree czy wilk może tam stać
 * @param {(x: number, y: number) => boolean} options.isWater wilk nie czeka za rzeką
 * @param {(line: [string, string]) => void} options.onSign kwestia w marszu
 * @param {(name: string) => void} options.playSound
 * @param {(angle: number) => void} options.onMeet zatrzymuje rodzinę, kieruje światło
 * @param {(bite: {role: string, isDeep: boolean}) => void} options.onBite
 * @param {() => void} options.onAvoided
 * @param {(result: {kind: string, outcome: string}) => void} options.onDone
 */
export function createWolfScene({ film, people, survivalState, inventory, rng, getEnv, isFree, isWater, onSign, playSound, onMeet, onBite, onAvoided, onDone }) {
  const talk = createTalkPlayer();
  /** 'idle' → 'tracks' → 'crows' → 'wolf' → 'intro' → 'choose' ⇄ 'act' → 'leave' → 'after' → 'idle' */
  let phase = 'idle';
  let sec = 0;
  let clock = 0;
  let kind = 'curious';
  let wolf = null;
  let tracks = null;
  let crowsAt = 0;
  let fight = null;
  let turn = null;
  let base = null; // gdzie stoi rodzina i w którą stronę patrzy
  let spots = null;
  let note = '';
  let bitten = false;

  const isHolding = () => ['intro', 'choose', 'act', 'leave', 'after'].includes(phase);
  const enter = (next) => {
    phase = next;
    sec = 0;
    syncPanel();
  };
  const getFacing = (dx) => (dx < 0 ? -1 : 1);

  // ── Plany na dole ekranu ──
  const panel = document.createElement('div');
  panel.id = 'wolf-panel';
  panel.hidden = true;
  const noteEl = document.createElement('p');
  const grid = document.createElement('div');
  grid.id = 'wolf-plans';
  panel.append(noteEl, grid);
  document.body.appendChild(panel);

  function syncPanel() {
    panel.hidden = phase !== 'choose' && phase !== 'act';
    if (panel.hidden) return;
    panel.classList.toggle('is-acting', phase === 'act');
    if (phase === 'act') return;
    noteEl.textContent = getIntentText(fight);
    grid.dataset.count = String(getPlans(fight, survivalState, inventory).length);
    grid.replaceChildren(...getPlans(fight, survivalState, inventory).map((id, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.plan = id;
      btn.setAttribute('data-ui-hit', 'true');
      const title = document.createElement('b');
      title.textContent = `[${i + 1}] ${PLANS[id].title}`;
      const text = document.createElement('small');
      text.textContent = id === 'noise' && getEnv().isTorchLit ? 'kamyk, krzyk i pochodnia prosto w oczy' : PLANS[id].text;
      btn.append(title, text);
      btn.addEventListener('click', () => choose(id));
      return btn;
    }));
  }

  // ── Ruch ──
  function moveTo(who, target, speed, dt) {
    const dx = target.x - who.x;
    const dy = target.y - who.y;
    const left = Math.hypot(dx, dy);
    const stride = speed * dt;
    if (left <= stride || left < 0.3) {
      Object.assign(who, { x: target.x, y: target.y });
      return true;
    }
    who.x += (dx / left) * stride;
    who.y += (dy / left) * stride;
    return false;
  }

  function walkFamily(dt) {
    for (const [role, ch] of Object.entries(people)) {
      const spot = spots[role];
      const dx = spot.x - ch.x;
      const dy = spot.y - ch.y;
      ch.isMoving = !moveTo(ch, spot, WALK_SPEED, dt);
      if (ch.isMoving) {
        ch.walkPhase += dt * 10;
        // Przy cofaniu nikt nie odwraca się plecami
        if (phase === 'intro') updateFacing(ch, dx, dy);
      }
      if (!ch.isMoving || phase !== 'intro') updateFacing(ch, wolf.x - ch.x, wolf.y - ch.y);
    }
  }

  const getPoint = (along, across = 0) => ({ x: base.x + base.ux * along - base.uy * across, y: base.y + base.uy * along + base.ux * across });
  /** Strona, z której wilk zachodzi: ta, która mieści się w szerokim kadrze. */
  const getSide = () => (base.uy * base.ux > 0 ? -1 : 1);
  function setFormation(isTight) {
    // Ten, do kogo wilk się zbliża, stoi po jego stronie
    const side = getSide() * (fight.target === 'mother' ? -1 : 1);
    spots = {
      father: getPoint(isTight ? 4 : 2, 0),
      mother: getPoint(isTight ? -3 : -4, isTight ? 1 : -7 * side),
      child: getPoint(isTight ? -8 : -6, isTight ? 0 : 6 * side)
    };
  }
  const getWolfStand = () => getPoint(STAND[fight.distance], fight.intent === 'circle' ? getSide() * STAND[fight.distance] * 0.55 : 0);

  function moveWolf(target, speed, dt, pose) {
    wolf.phase += dt * (speed > 60 ? 22 : 11);
    const isThere = moveTo(wolf, target, speed, dt);
    wolf.pose = isThere ? null : pose;
    const face = isThere && base ? base.x - wolf.x : target.x - wolf.x;
    if (Math.abs(face) > 0.5) wolf.facing = getFacing(face);
    return isThere;
  }
  const rest = () => {
    wolf.pose = { crouch: 'crouch', waver: 'waver' }[fight.intent] ?? 'stand';
    wolf.facing = getFacing(base.x - wolf.x);
  };

  // ── Zapowiedź ──
  /** Stawia wilka w stronę lasu `angle`; `false`, gdy nie ma tam miejsca. */
  function start(nextKind, angle) {
    if (phase !== 'idle') return false;
    const { x, y } = people.father;
    const isDry = (a) => {
      for (let d = 10; d <= STAGE_DISTANCE; d += 10) if (isWater(x + Math.cos(a) * d, y + Math.sin(a) * d)) return false;
      return isFree(x + Math.cos(a) * STAGE_DISTANCE, y + Math.sin(a) * STAGE_DISTANCE);
    };
    const turnBy = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6].find((d) => isDry(angle + d));
    if (turnBy === undefined) return false;
    const way = angle + turnBy;
    kind = nextKind;
    wolf = { x: x + Math.cos(way) * STAGE_DISTANCE, y: y + Math.sin(way) * STAGE_DISTANCE, facing: getFacing(-Math.cos(way)), pose: 'stand', phase: 0, lift: 0, isHurt: kind === 'hurt' };
    tracks = { x: x + Math.cos(way) * 26, y: y + Math.sin(way) * 26 + 4, angle: way + Math.PI / 2 - 0.35 };
    enter('tracks');
    onSign(SIGNS.tracks);
    return true;
  }

  function stop() {
    phase = 'idle';
    wolf = null;
    tracks = null;
    fight = null;
    base = null;
    talk.stop();
    syncPanel();
  }

  /** Krok zapowiedzi, liczony razem z marszem. */
  function watch(dt) {
    if (phase === 'idle' || isHolding()) return;
    sec += dt;
    clock += dt;
    crowsAt += dt;
    const { x, y } = people.father;
    const gap = Math.hypot(wolf.x - x, wolf.y - y);
    if (phase === 'tracks' && (sec > STAGE_SEC || gap < 150)) {
      enter('crows');
      crowsAt = 0;
      playSound('caw');
      onSign(SIGNS.crows);
    } else if (phase === 'crows' && (sec > STAGE_SEC || gap < 115)) {
      enter('wolf');
      onSign(SIGNS.wolf);
    } else if (phase === 'wolf') {
      wolf.facing = getFacing(x - wolf.x);
      if (gap > AVOIDED_AT) {
        onSign(SIGNS.avoided);
        onAvoided();
        stop();
      } else if (sec > 2.5 && (gap < MEET_AT || sec > PATIENCE_SEC)) meet();
    }
  }

  function meet() {
    const { father } = people;
    // Wilk wychodzi raczej z boku niż z góry albo z dołu: w szerokim kadrze widać wtedy jego i rodzinę
    const side = wolf.x < father.x ? Math.PI : 0;
    const lean = Math.max(-0.4, Math.min(0.4, Math.sin(Math.atan2(wolf.y - father.y, wolf.x - father.x)))) * (side ? -1 : 1);
    const countBlocked = (a) => [14, 24, 36, 48, 60].filter((d) => !isFree(father.x + Math.cos(a) * d, father.y + Math.sin(a) * d)).length;
    const angle = [side + lean, side, side - lean, side + 0.55, side - 0.55, Math.PI - side].sort((a, b) => countBlocked(a) - countBlocked(b))[0];
    base = { x: father.x, y: father.y, ux: Math.cos(angle), uy: Math.sin(angle), angle };
    fight = createWolfFight(kind, rng);
    setFormation(false);
    onMeet(angle);
    playSound('growl');
    enter('intro');
    talk.play(INTRO[kind]);
  }

  // ── Tura ──
  function choose(plan) {
    if (phase !== 'choose' || sec < 0.35 || !getPlans(fight, survivalState, inventory).includes(plan)) return;
    turn = playTurn(fight, plan, survivalState, getEnv(), rng);
    bitten = false;
    const [good, bad] = RESULTS[plan];
    note = turn.isOk ? good : bad;
    if (plan === 'noise' && turn.isOk && turn.intent === 'crouch') note = 'Krzyk zatrzymuje go w pół skoku.';
    if (turn.bite) note = `${turn.plan === 'strike' && turn.isOk ? `${good} ` : ''}${BITE_TEXT[turn.bite.role][turn.bite.isDeep ? 1 : 0]}`;
    turn.from = { x: wolf.x, y: wolf.y };
    setFormation(plan === 'shield');
    if (plan === 'retreat') {
      // Rodzina naprawdę odchodzi, a nie tylko wilk
      const back = [14, 7, 0].find((d) => isFree(base.x - base.ux * d, base.y - base.uy * d)) ?? 0;
      base.x -= base.ux * back;
      base.y -= base.uy * back;
      setFormation(false);
    }
    enter('act');
    noteEl.textContent = '';
    if (plan === 'noise' || plan === 'shot' || plan === 'strike') playSound('growl');
  }

  function strike() {
    bitten = true;
    onBite(turn.bite);
    playSound('growl');
  }

  /** Ruch wilka po planie rodziny: skok na ofiarę, odskok albo podejście. */
  function actWolf(dt) {
    const t = sec;
    if (t < 0.9) return;
    if (turn.bite) {
      const victim = people[turn.bite.role];
      if (!bitten) {
        const k = Math.min(1, (t - 0.9) / 0.35);
        wolf.pose = 'leap';
        wolf.facing = getFacing(victim.x - turn.from.x);
        wolf.x = turn.from.x + (victim.x - 5 * wolf.facing - turn.from.x) * k;
        wolf.y = turn.from.y + (victim.y + 0.5 - turn.from.y) * k;
        wolf.lift = Math.sin(k * Math.PI) * 7;
        if (k >= 1) strike();
        return;
      }
      wolf.lift = 0;
      if (t < 1.75) {
        wolf.pose = 'crouch';
        return;
      }
    }
    if (turn.outcome === 'killed') {
      wolf.pose = 'lie';
      return;
    }
    if (turn.outcome) return;
    if (moveWolf(getWolfStand(), turn.isOk ? 75 : 34, dt, turn.isOk ? 'run' : 'walk')) rest();
  }

  /** Krok spotkania; czas gry wtedy stoi. */
  function update(dt, choiceIndex = -1) {
    sec += dt;
    clock += dt;
    talk.update(dt);
    if (phase === 'intro') {
      walkFamily(dt);
      if (moveWolf(getWolfStand(), 42, dt, 'walk')) rest();
      if (!talk.isActive() && sec > 1.5 && wolf.pose !== 'walk') enter('choose');
    } else if (phase === 'choose') {
      walkFamily(dt);
      if (moveWolf(getWolfStand(), 24, dt, 'walk')) rest();
      if (choiceIndex >= 0) choose(getPlans(fight, survivalState, inventory)[choiceIndex]);
    } else if (phase === 'act') {
      walkFamily(dt);
      actWolf(dt);
      if (sec > 1.1 && noteEl.textContent !== note) noteEl.textContent = note;
      if (sec > ACT_SEC + RESULT_SEC - 1.1) {
        if (!turn.outcome) setFormation(false);
        enter(turn.outcome ? 'leave' : 'choose');
      }
    } else if (phase === 'leave') {
      if (turn.outcome !== 'killed') {
        wolf.isHurt = wolf.isHurt || turn.outcome === 'wounded';
        const isCalm = turn.outcome === 'escaped' || turn.outcome === 'bored';
        moveWolf(getPoint(220, 30), isCalm ? 30 : 88, dt, isCalm ? 'walk' : 'run');
      }
      if (sec > LEAVE_SEC) {
        enter('after');
        talk.play(getEnding(turn.outcome, fight.bites));
      }
    } else if (phase === 'after' && !talk.isActive()) {
      const result = { kind, outcome: turn.outcome };
      for (const ch of Object.values(people)) ch.isMoving = false;
      stop();
      onDone(result);
    }
  }

  return {
    talk,
    start,
    stop,
    watch,
    update,
    isHolding,
    isActive: isHolding,
    isCinematic: isHolding,
    /** Coś już zapowiada wilka albo wilk stoi przed rodziną. */
    isNear: () => phase !== 'idle',
    skip() {
      if (talk.isActive()) talk.next();
    },
    getView: () => ({
      isCinematic: isHolding(),
      text: '',
      shakeX: phase === 'act' && bitten && sec < 1.7 ? Math.sin(sec * 70) * 2.2 : 0
    }),
    moveCamera(dt) {
      if (!isHolding()) {
        film.aim(null, dt);
        return;
      }
      const isLeaving = phase === 'leave' || phase === 'after';
      const zoom = isLeaving || fight.distance === 2 ? 3 : 4;
      const middle = isLeaving ? 10 : STAND[fight.distance] / 2 - 2;
      const point = getPoint(middle);
      const { x } = point;
      const y = isLeaving ? point.y : (people.father.y + wolf.y) / 2;
      // Plany zajmują dół ekranu, więc kadr patrzy trochę niżej niż rodzina
      film.aim({ x, y: y - 4 + (isLeaving ? 0 : 84 / zoom), zoom, speed: 2.8 }, dt);
    },
    /** Ślady na ziemi, pod postaciami. */
    renderGround(c) {
      if (tracks && !fight) drawWolfTracks(c, tracks, phase === 'tracks' ? Math.min(1, sec / 0.9) : 1, getEnv().isSnowy);
    },
    /** Wilk jako rzecz w świecie, sortowana razem z drzewami i rodziną. */
    getProp() {
      if (!wolf || phase === 'tracks' || phase === 'crows') return null;
      return { id: 'wolf', kind: 'wolf', x: wolf.x, y: wolf.y, draw: (c) => drawWolf(c, { ...wolf, pose: wolf.pose ?? 'stand' }) };
    },
    /** Nad postaciami: wrony, kamyk, krzyk, strzała, nóż. */
    renderEffects(c) {
      if (wolf && (phase === 'crows' || phase === 'wolf') && crowsAt < 6) drawCrows(c, { x: wolf.x, y: wolf.y, angle: Math.atan2(people.father.y - wolf.y, people.father.x - wolf.x) + 0.5 }, crowsAt);
      if (phase !== 'act') return;
      const { plan, from, isOk } = turn;
      const { father, mother, child } = people;
      if (['noise', 'shot', 'strike', 'food'].includes(plan)) {
        drawPebble(c, plan === 'food' ? father : child, { x: from.x - base.ux * 6, y: from.y - base.uy * 6 + 2 }, sec / 0.6);
      }
      if (['noise', 'shot', 'strike'].includes(plan)) drawShout(c, mother, Math.atan2(from.y - mother.y, from.x - mother.x), (sec - 0.25) / 1);
      const miss = isOk ? 0 : 9;
      if (plan === 'shot' && sec < 1.1) drawBowShot(c, { from: father, to: { x: from.x + base.ux * miss * 2, y: from.y - 4 - miss }, sec, drawSec: 0.75, endSec: 1.1 });
      if (plan === 'strike') drawSlash(c, { x: father.x + base.ux * 3, y: father.y + base.uy * 3 }, base.angle, (sec - 0.7) / 0.45);
    },
    /** Oczy nad warstwą mroku. */
    renderEyes(c) {
      if (wolf && phase !== 'tracks' && phase !== 'crows' && phase !== 'leave' && phase !== 'after' && getEnv().isDark) drawWolfEyes(c, { ...wolf, y: wolf.y - wolf.lift, pose: wolf.pose ?? 'stand' }, clock);
    }
  };
}
