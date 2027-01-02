// restScene.js — krótka scena upływu czasu: postój, wspólny posiłek, gotowanie i sen.
// Kamera zbliża się do rodziny, pod spodem idzie pasek czasu ze zdaniem, a pora dnia zmienia się na oczach gracza.
// Zasady i koszty policzyła już czynność (js/hud.js); scena tylko ją pokazuje. Style: css/ui.css (#rest-scene).

import { drawCharacter } from './family.js';
import { CHAR_INTERIOR_SCALE } from './interiors.js';
import { MISSION_LIST } from './missions.js';
import { TOGETHER } from './together.js';
import { createTalkPlayer, getLineSec } from './childTalk.js';

const SCENE_SEC = { stop: 8.5, meal: 10, cook: 10, mend: 10, together: 10.5, sleep: 10.5, trip: 11 };
const ZOOM = { stop: 3.3, meal: 3.3, cook: 2.6, mend: 3.3, together: 3.3, sleep: 3.3, trip: 3.3 };
/** Kadr ciemnieje w tych chwilach (ułamek sceny); wtedy rodzina siada albo wraca na swoje miejsce. */
const SIT_AT = 0.05;
const LEAVE_AT = 0.95;
const SENTENCES_AT = [0, 0.34, 0.67];
/** Ile potrzebuje scena bez rozmowy, żeby spokojnie przeczytać najdłuższe z trzech zdań. */
const getReadingSec = (sentences) => 3 * Math.max(...sentences.map((text) => 1.5 + text.length * 0.05));
/** Gdy Dziecko o coś pyta, rozmowa zastępuje środkowe zdanie, a scena trwa tyle, żeby zdążyć przeczytać. */
const TALK_FROM = 0.2;
const TALK_TO = 0.77;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t, a, b) => {
  const q = clamp01((t - a) / (b - a));
  return q * q * (3 - 2 * q);
};

const isDarkAt = (hours) => hours % 24 < 5.5 || hours % 24 >= 20.5;
const DISHES = { broth: 'rosół', stew: 'zacierkę', groats: 'kaszę z warzywami', herbal: 'wywar z ziół' };
const MEAL_WORDS = { breakfast: 'śniadanie', lunch: 'obiad', quickLunch: 'szybki lunch', dinner: 'kolację', hearty: 'obfite śniadanie' };
const WARM_MEAL_WORDS = { breakfast: 'ciepłe śniadanie', lunch: 'ciepły obiad', quickLunch: 'szybki lunch', dinner: 'ciepłą kolację', hearty: 'obfite, ciepłe śniadanie' };

/**
 * Trzy zdania na scenę. Wybór zależy od godziny, więc ta sama pora nie zawsze brzmi tak samo.
 * `place`: szopa nie ma okien ani kuchni; `isPowered`: grzeje prąd z agregatu, więc nikt nie pali ognia.
 */
export function getSentences({ kind, place, meal, dish, isPowered = false, isWarm, isMild, isBroken, isWoken, isSnowy, garment, activity, isFireless, away, isErrand, from, to }) {
  const pick = (...list) => list[Math.floor(from * 4) % list.length];
  const isInside = place !== 'exterior';
  const isHouse = place === 'interior';
  const wakeHour = to % 24;
  const morning = wakeHour >= 4 && wakeHour < 8 ? 'Na dworze robi się szaro. Pora wstawać.'
    : isDarkAt(to) ? 'Budzą się. Na dworze ciągle ciemno.' : 'Budzą się. Na dworze jest już jasno.';
  if (isWoken && isWarm) {
    return ['Ojciec klęczy przy ogniu. Pierwszy płomień, potem drugi.', 'Robi się ciepło. Dziecko zasypia z powrotem.', morning];
  }
  if (isMild) {
    return [
      pick('Kładą się bez ognia. Jest ciepło.', isHouse ? 'Matka zostawia uchylone okno.' : 'Matka zostawia uchylone drzwi.'),
      pick('Śpią spokojnie. Gdzieś daleko szczeka lis.', 'Dziecko odkopuje koc. Nikt się nie budzi.'),
      isBroken ? 'Ojciec otwiera oczy. Coś się zmieniło.' : morning
    ];
  }
  if (kind === 'sleep' && isWarm) {
    return [
      isPowered ? pick('Ojciec sprawdza drzwi. Dwa razy.', 'Grzejnik cicho trzeszczy. Matka przykrywa Dziecko.', 'Matka gasi światło jednym pstryknięciem.')
        : pick('Ojciec sprawdza drzwi. Dwa razy.', 'Matka dokłada do ognia i przykrywa Dziecko.', 'Buty schną przy ogniu, a rodzina kładzie się spać.'),
      pick('Śpią razem. Słychać tylko wiatr.', 'Dziecko zasypia pierwsze. Ojciec jeszcze nasłuchuje.', 'Jest ciepło. Nikt się nie budzi.'),
      morning
    ];
  }
  if (kind === 'sleep') {
    return [
      pick('Nie ma ognia. Kładą się blisko siebie.', 'Matka okrywa Dziecko swoją kurtką.'),
      pick('Zimno budzi ich co godzinę.', 'Ojciec rozciera Dziecku dłonie. Do rana daleko.'),
      pick('Wstają zmarznięci, ale razem.', 'Wstają bez słowa. W ruchu będzie cieplej.')
    ];
  }
  if (kind === 'cook') {
    return [
      pick(isPowered ? 'Matka stawia garnek na kuchence.' : 'Matka stawia garnek na ogniu.', 'Matka odmierza wszystko po trochu, żeby starczyło.'),
      `Matka gotuje ${DISHES[dish]}. Pachnie w ${isHouse ? 'całym domu' : 'całej szopie'}.`,
      pick('Siadają razem, jak kiedyś.', dish === 'herbal' ? 'Kubki parzą w palce. Nikt się nie spieszy.' : 'Miski są gorące. Nikt się nie spieszy.')
    ];
  }
  if (kind === 'mend') return MISSION_LIST[garment].scene;
  if (kind === 'together') {
    const { scene, warm } = TOGETHER.find((a) => a.id === activity);
    return (isFireless && warm?.scene) || scene;
  }
  if (kind === 'trip') {
    const isMotherAway = away === 'mother';
    if (isErrand) {
      return [
        pick('Zostaje dwoje. Robi się cicho.', 'Dziecko nasłuchuje kroków. Jeszcze ich nie ma.'),
        isMotherAway ? pick('Ojciec robi pod ścianą miejsce na drewno.', 'Ojciec co chwilę podchodzi do drzwi.')
          : pick('Matka robi pod ścianą miejsce na drewno.', 'Matka co chwilę podchodzi do drzwi.'),
        pick('Trzask gałęzi za progiem. Znajome kroki.', 'Ktoś strzepuje buty przed drzwiami.')
      ];
    }
    return [
      pick('W domu zostaje dwoje. Robi się bardzo cicho.', 'Na podłodze leży wszystko, co było w plecaku.'),
      isMotherAway ? pick('Dziecko siada przy Ojcu i liczy jego oddechy.', 'Ojciec opowiada coś po cichu. Dziecko patrzy na drzwi.')
        : pick('Dziecko siada przy Matce i podaje jej wodę.', 'Matka opowiada coś po cichu. Dziecko patrzy na drzwi.'),
      pick('Kroki przed domem. Te właściwe.', 'Dziecko słyszy pierwsze. Biegnie otworzyć.')
    ];
  }
  if (kind === 'meal') {
    const word = MEAL_WORDS[meal];
    return [
      isWarm && !isInside ? 'Ojciec rozpala ogień, a Dziecko znosi patyki.' : pick('Matka dzieli jedzenie na trzy równe części.', 'Dziecko rozkłada wszystko na trzy kupki.'),
      isWarm ? `Matka szykuje dla wszystkich ${WARM_MEAL_WORDS[meal]}.` : pick(`Jedzą ${word} na zimno. I tak smakuje.`, `Matka szykuje ${word}. Ogień musi poczekać.`),
      pick('Jedzą powoli. Przez chwilę nikt nie patrzy na drogę.', 'Dziecko wylizuje łyżkę. Ojciec udaje, że nie widzi.', 'Matka oddaje Dziecku kawałek swojej porcji.')
    ];
  }
  return [
    isInside ? pick('Zdejmują plecaki i siadają.', isHouse ? 'Ojciec wygląda przez okno i w końcu siada.' : 'Ojciec uchyla drzwi, wygląda i w końcu siada.')
      : isSnowy ? 'Odgarniają śnieg i siadają na plecakach.' : pick('Zdejmują plecaki i siadają blisko siebie.', 'Ojciec wybiera miejsce osłonięte od wiatru.'),
    pick('Butelka krąży z rąk do rąk.', 'Matka podaje każdemu trochę wody.'),
    pick('Nogi bolą mniej. Można iść dalej.', 'Jeszcze chwila ciszy i ruszają.')
  ];
}

const rect = (g, x, y, w, h, color) => {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
};

/** Gitara na kolanach osoby patrzącej w prawo; dłoń chodzi po strunach. */
function drawGuitar(g, ch, frame) {
  rect(g, 0, -6, 5, 4, '#a8672c');
  rect(g, -1, -5, 7, 3, '#a8672c');
  rect(g, -1, -2, 6, 1, '#5f3617');
  rect(g, 0, -6, 4, 1, '#c98a45');
  rect(g, 2, -5, 2, 2, '#2b1a0e');
  for (let i = 0; i < 5; i++) rect(g, 5 + i, -6 - (i >> 1), 1, 1, '#4a2f1c');
  rect(g, 9, -9, 2, 2, '#6d4526');
  rect(g, 6, -6, 1, 2, ch.skin);
  rect(g, 0, -6 + [0, 1, 2, 1][frame % 4], 2, 1, ch.skin);
}

/** Postać siedząca bokiem. `dir` 1 patrzy w prawo, -1 w lewo. */
function drawSitting(g, ch, dir, holds, frame = 0) {
  const h = ch.scale === 'child' ? 5 : 7;
  rect(g, -5, -1, 10, 2, 'rgba(0,0,0,.3)');
  rect(g, -2, -h, 5, h, ch.jacket);
  rect(g, dir > 0 ? -2 : 2, -h, 1, h, ch.jacketShade);
  const { sleeve, trousers, shoes } = ch.marks ?? {};
  if (sleeve && dir < 0) rect(g, 0, -h + 2, 2, 2, sleeve);
  rect(g, dir > 0 ? 0 : -4, -2, 5, 2, ch.pants);
  if (trousers) rect(g, dir > 0 ? 2 : -2, -2, 1, 1, trousers);
  rect(g, dir > 0 ? 4 : -4, -2, 1, 2, shoes ?? ch.boots);
  rect(g, -1, -h - 4, 4, 4, ch.skin);
  rect(g, dir > 0 ? -2 : -1, -h - 5, 5, 2, ch.cap ?? ch.hair);
  rect(g, dir > 0 ? -2 : 2, -h - 4, 1, 3, ch.hair);
  if (!holds) return;
  if (holds === 'guitar') {
    drawGuitar(g, ch, frame);
    return;
  }
  rect(g, dir > 0 ? 2 : -4, -h + 2, 3, 1, ch.jacket);
  if (MISSION_LIST[holds]) {
    const isShoe = holds === 'shoes' || holds === 'boots';
    rect(g, dir > 0 ? 4 : -7, -h + (isShoe ? 3 : 2), 4, isShoe ? 2 : 3, MISSION_LIST[holds].patch);
    return;
  }
  rect(g, dir > 0 ? 4 : -5, -h + (holds === 'bottle' ? 0 : 1), holds === 'bottle' ? 1 : 3, holds === 'bottle' ? 3 : 2, holds === 'bottle' ? '#8ba0a4' : '#c2b593');
}

/** Śpiąca osoba widziana z góry, głowa u góry. `breath` unosi koc o piksel. */
function drawSleeping(g, ch, isOnFloor, breath) {
  const length = ch.scale === 'child' ? 9 : 13;
  if (isOnFloor) {
    rect(g, -4, -length - 5, 9, length + 6, 'rgba(0,0,0,.28)');
    rect(g, -3, -length - 5, 7, 5, '#8d8265');
    rect(g, -3, -length, 7, length, ch.jacketShade);
    rect(g, -3, -length + breath, 7, 2, ch.jacket);
  }
  rect(g, -2, -length - 4, 5, 4, ch.skin);
  rect(g, -3, -length - 5, 7, 2, ch.hair);
}

/** Postać stojąca, w tej samej skali co siedząca. `step` to klatka chodu albo `null`. */
function drawStanding(g, ch, facing, step) {
  const isChild = ch.scale === 'child';
  const body = isChild ? 5 : 7;
  const leg = isChild ? 3 : 5;
  const top = -leg - body;
  const stride = step === null ? 0 : step % 2;
  const isSide = facing === 'left' || facing === 'right';
  const back = facing === 'left' ? 2 : -2;
  rect(g, -4, -1, 9, 2, 'rgba(0,0,0,.3)');
  rect(g, -2, -leg, 2, leg - stride, ch.pants);
  rect(g, 1, -leg, 2, leg - (step === null ? 0 : 1 - stride), ch.pants);
  rect(g, -2, top, 5, body, ch.jacket);
  rect(g, isSide ? back : 2, top, 1, body, ch.jacketShade);
  rect(g, -1, top - 4, 4, 4, facing === 'up' ? ch.hair : ch.skin);
  rect(g, facing === 'left' ? -1 : -2, top - 5, 5, 2, ch.cap ?? ch.hair);
  if (isSide) {
    rect(g, back, top - 4, 1, 3, ch.hair);
    rect(g, facing === 'left' ? -5 : 3, top + 2, 3, 2, ch.jacket);
  }
  // Łata jest na lewym rękawie
  const { sleeve, trousers } = ch.marks ?? {};
  if (sleeve && facing !== 'right') rect(g, { left: -4, up: -2, down: 2 }[facing], top + 2, facing === 'left' ? 2 : 1, 2, sleeve);
  if (trousers) rect(g, 1, -leg, 2, 1, trousers);
}

function drawLog(g) {
  rect(g, -6, -2, 12, 3, '#4f3825');
  rect(g, -6, -2, 12, 1, '#6b4e34');
}

function drawPack(g) {
  rect(g, -3, -6, 6, 7, '#5d5236');
  rect(g, -2, -8, 4, 2, '#736745');
}

function drawFire(g, frame, isLit) {
  rect(g, -5, -1, 11, 2, '#2a1d14');
  rect(g, -4, -2, 9, 1, '#4a3020');
  if (!isLit) return;
  const sway = [0, 1, -1, 0][frame % 4];
  for (const [w, h, color] of [[7, 7, '#b8481f'], [5, 9, '#d97f2a'], [3, 6, '#f0c560']]) {
    for (let j = 0; j < h; j++) {
      const q = Math.max(1, Math.round(w * (1 - j / h)));
      rect(g, Math.round(-q / 2) + (j > h / 2 ? sway : 0), -2 - j, q, 1, color);
    }
  }
  for (let i = 0; i < 4; i++) {
    const k = (frame * 2 + i * 9) % 34;
    rect(g, Math.round(Math.sin(i * 5 + frame * 0.4) * 4), -10 - k, 1, 1, k < 20 ? '#e0953f' : '#7d4a2c');
  }
}

function drawSteam(g, frame, count, strength) {
  for (let i = 0; i < count; i++) {
    const k = (frame + i * 7) % 42;
    const size = 2 + Math.round(k / 9);
    rect(g, Math.round(k * 0.4 + Math.sin(k * 0.3 + i) * 2), Math.round(-k * 0.9), size, Math.ceil(size * 0.7), `rgba(190,184,166,${(strength * (1 - k / 42)).toFixed(3)})`);
  }
}

function drawPotOverFire(g) {
  rect(g, -7, -15, 1, 16, '#332619');
  rect(g, 7, -15, 1, 16, '#332619');
  rect(g, -7, -15, 15, 1, '#332619');
  rect(g, -3, -13, 7, 5, '#565b5e');
  rect(g, -3, -13, 7, 1, '#7c8284');
}

/** Ditherowany krąg światła, rysowany raz. */
function createGlow(radius, [r, green, b]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = radius * 2;
  const c = canvas.getContext('2d');
  const image = c.createImageData(radius * 2, radius * 2);
  for (let y = 0; y < radius * 2; y++) {
    for (let x = 0; x < radius * 2; x++) {
      const q = clamp01(1 - Math.hypot(x - radius, (y - radius) / 0.78) / radius);
      const level = Math.floor(q * q * 10 + BAYER[(y % 4) * 4 + (x % 4)] / 16) / 10;
      image.data.set([r, green, b, Math.round(level * 150)], (y * radius * 2 + x) * 4);
    }
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

/** Miękki cień chmury o nierównym brzegu, rysowany raz. */
function createCloudShadow() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: 420, height: 420 });
  const c = canvas.getContext('2d');
  const image = c.createImageData(420, 420);
  for (let y = 0; y < 420; y++) {
    const middle = 130 + y * 0.35 + Math.sin(y * 0.03) * 26 + Math.sin(y * 0.083) * 11;
    for (let x = 0; x < 420; x++) {
      const k = Math.min(1, clamp01(1 - Math.abs(x - middle) / 100) * 2.4);
      image.data[(y * 420 + x) * 4 + 3] = Math.round((Math.floor(k * 5 + BAYER[(y % 4) * 4 + (x % 4)] / 16) / 5) * 62);
    }
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

/** Miejsce na ognisko obok rodziny, w którym zmieszczą się trzy osoby. */
function findCampSpot({ x, y, isFree }) {
  const seats = [[0, 0], [-17, 0], [-26, -2], [17, 0], [29, 4]];
  const around = [[0, 0], [0, 12], [-14, 4], [14, 4], [0, -12], [-28, 0], [28, 0], [0, 26], [0, -26]];
  // Na szosie nikt nie siada, jeśli obok jest pobocze
  for (const [dx, dy] of [...around, [-48, 0], [48, 0], [-64, 8], [64, 8], [-80, 0], [80, 0]]) {
    if (seats.every(([sx, sy]) => isFree(x + dx + sx, y + dy + sy))) return { x: x + dx, y: y + dy };
  }
  return { x, y };
}

/**
 * @param {{ family: object[], getPlace: () => { space: 'exterior'|'interior'|'shed', x: number, y: number, furniture: object[], isFree: (x: number, y: number) => boolean } }} options
 */
export function createRestScene({ family, getPlace }) {
  const root = document.getElementById('rest-scene');
  const byId = (id) => document.getElementById(id);
  const els = { start: byId('rest-start'), end: byId('rest-end'), now: byId('rest-now'), bar: byId('rest-bar'), text: byId('rest-text') };
  const [father, mother, child] = family;
  const talkPlayer = createTalkPlayer();
  let scene = null;
  let glow = null;
  let cloud = null;

  const isEnabled = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timeLabel = (hours) => {
    const minutes = (Math.round((hours * 60) / 5) * 5) % 1440;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  };

  /** Układ sceny: `focus` to środek kadru, `light` źródło ciepła, `cast(t, frame)` to postacie i rzeczy. */
  function createStage(options, place) {
    const { kind, isWarm } = options;
    if (place.space === 'shed') return { focus: place, light: isWarm && kind !== 'stop' ? place : null, cast: () => [] };
    const find = (...kinds) => kinds.map((k) => place.furniture.find((f) => f.kind === k)).find(Boolean);
    // W domu wnętrze powiększa postacie, a te są już narysowane w skali mebli
    const scale = place.space === 'interior' ? 1 / CHAR_INTERIOR_SCALE : 1;
    const at = (x, y, draw, who = null, top = 0) => ({ x, y, scale, draw, who, top });
    const stand = (ch, x, y, facing, step = null) => at(x, y, (g) => drawStanding(g, ch, facing, step), ch.role, ch.scale === 'child' ? 13 : 18);
    const sit = (ch, x, y, dir, holds, frame) => at(x, y, (g) => drawSitting(g, ch, dir, holds, frame), ch.role, ch.scale === 'child' ? 11 : 13);

    if (kind === 'sleep') {
      const bed = find('double_bed');
      const x = bed ? bed.x + bed.w / 2 : place.x;
      const y = bed ? bed.y + bed.h + 0.1 : place.y + 8;
      const people = [[father, -8], [child, 0], [mother, 8]];
      return {
        focus: { x, y: y - 10 },
        light: isWarm ? { x, y: y - 8 } : null,
        cast: (t, frame) => people.map(([ch, dx], i) => {
          if (ch === father && t < 0.28) return stand(ch, x + 2 + ease(t, 0.05, 0.2) * 14, y + 14, 'right', t < 0.2 ? frame : null);
          const breath = Math.sin(frame * 0.45 + i) > 0 ? 1 : 0;
          return bed
            ? at(x + dx, y + i * 0.01, (g) => { g.translate(0, -(bed.h - 11) + (ch === child ? 9 : 13)); drawSleeping(g, ch, false, breath); }, ch.role, bed.h - 4)
            : at(x + dx * 1.4, y, (g) => drawSleeping(g, ch, true, breath), ch.role, ch === child ? 15 : 19);
        })
      };
    }

    if (kind === 'trip' && options.isErrand) {
      const stays = options.away === 'mother' ? father : mother;
      const { x, y } = findCampSpot(place);
      return {
        focus: { x, y: y - 6 },
        light: null,
        cast: (t, frame) => [
          // Kto został, wstaje i nasłuchuje
          t > 0.4 && t < 0.72 ? stand(stays, x - 9 - ease(t, 0.4, 0.5) * 12, y, 'left', t < 0.5 ? frame : null) : sit(stays, x - 9, y, 1),
          sit(child, x + 7, y + 1, -1)
        ]
      };
    }

    if (kind === 'trip') {
      const hurt = options.away === 'mother' ? father : mother;
      const bed = find('double_bed');
      const spot = bed ? { x: bed.x + bed.w / 2, y: bed.y + bed.h + 0.1 } : findCampSpot(place);
      const { x, y } = spot;
      return {
        focus: { x, y: y - 8 },
        light: null,
        cast: (t, frame) => {
          const breath = Math.sin(frame * 0.35) > 0 ? 1 : 0;
          return [
            bed
              ? at(x - 6, y, (g) => { g.translate(0, -(bed.h - 11) + 13); drawSleeping(g, hurt, false, breath); }, hurt.role, bed.h - 4)
              : at(x - 8, y, (g) => drawSleeping(g, hurt, true, breath), hurt.role, 19),
            sit(child, bed ? x + bed.w / 2 + 8 : x + 8, bed ? y - 4 : y + 2, -1, t > 0.35 && t < 0.6 && 'bottle')
          ];
        }
      };
    }

    if (kind === 'mend') {
      const { x, y } = findCampSpot(place);
      const isFathers = MISSION_LIST[options.garment].mender === 'father';
      const [mender, other] = isFathers ? [father, mother] : [mother, father];
      return {
        focus: { x, y: y - 4 },
        light: null,
        cast: () => [sit(other, x - 19, y - 2, 1), sit(child, x - 1, y, -1), sit(mender, x + 9, y + 0.5, -1, options.garment)]
      };
    }

    if (kind === 'together') {
      const spot = findCampSpot(place);
      const { x, y } = spot;
      const { activity } = options;
      return {
        focus: { x, y: y - 4 },
        light: isWarm ? spot : null,
        cast: (t, frame) => {
          const list = [
            sit(father, x - 14, y, 1, activity === 'guitar' && 'guitar', frame),
            sit(child, x + (activity === 'guitar' ? 4 : 1), y + 7, -1),
            sit(mother, x + 15, y - 1, -1, activity === 'book' && 'book')
          ];
          if (activity === 'cards') list.push(at(x, y + 0.2, (g) => {
            rect(g, -5, -1, 3, 2, '#c2b593');
            rect(g, -1, 0, 3, 2, '#a99a74');
            rect(g, 3, -2, 3, 2, '#c2b593');
          }));
          if (isWarm) list.push(at(x, y + 0.3, (g) => drawFire(g, frame, t > 0.1)));
          return list;
        }
      };
    }

    const stove = kind === 'cook' ? find('stove') : null;
    const isNear = (f) => f && (!stove || f.roomId === stove.roomId);
    // Gdy w kuchni nie ma stołu, siadają na podłodze przed kuchenką
    const table = [find('oilcloth_table'), find('coffee_table')].find(isNear)
      ?? (stove && { isFloor: true, x: stove.x + stove.w / 2 - 14, y: stove.y + stove.h + 12, w: 16, h: 6 });
    if (table && (stove || kind !== 'cook')) {
      const x = table.x + table.w / 2;
      const y = table.y + table.h;
      const isCooking = (t) => kind === 'cook' && t < 0.66;
      const holds = kind === 'stop' ? 'bottle' : 'bowl';
      const stoveX = stove ? stove.x + stove.w / 2 : 0;
      return {
        focus: stove ? { x: (x + stoveX) / 2, y: (y + stove.y + stove.h) / 2 + 6 } : { x, y: y - 6 },
        light: stove ? { x: stoveX, y: stove.y + stove.h } : null,
        cast: (t, frame) => {
          const isEating = !isCooking(t) && t > 0.3;
          const list = [
            sit(father, table.x - 5, y - 3, 1, isEating && holds),
            table.isFloor ? sit(child, table.x - 19, y - 1, 1, isEating && holds) : sit(child, x + 2, y + 8, -1, isEating && holds),
            isCooking(t) ? stand(mother, stoveX, stove.y + stove.h + 4, 'up') : sit(mother, table.x + table.w + 5, y - 4, -1, isEating && holds)
          ];
          if (stove) {
            list.push(at(stoveX, stove.y + stove.h + 0.1, (g) => {
              rect(g, -4, -stove.h + 3, 9, 5, '#63696c');
              rect(g, -5, -stove.h + 3, 11, 1, '#878d8f');
              g.translate(0, -stove.h + 1);
              if (isCooking(t)) drawSteam(g, frame, 7, 0.34);
            }));
          }
          if (kind !== 'stop' && !isCooking(t)) {
            list.push(at(x, y + 0.1, (g) => {
              rect(g, -3, -table.h + 4, 7, 4, options.isWarm ? '#63696c' : '#a98f5c');
              g.translate(0, -table.h + 2);
              if (options.isWarm) drawSteam(g, frame, 5, 0.3);
            }));
          }
          return list;
        }
      };
    }

    // Ognisko w drodze albo miejsce na podłodze tam, gdzie nie ma stołu
    const spot = place.space === 'exterior' ? findCampSpot(place) : place;
    const { x, y } = spot;
    const hasFire = isWarm && kind !== 'stop';
    const hasPot = (t) => hasFire && t > 0.3 && t < 0.68;
    return {
      focus: { x: x + 4, y: y - 4 },
      light: hasFire ? spot : null,
      lightFrom: 0.16,
      cast: (t, frame) => {
        const isBusy = hasFire && t < 0.3;
        const holds = t > 0.68 && kind !== 'stop' ? 'bowl' : null;
        const drinks = (from) => (kind === 'stop' && t >= from && t < from + 0.2 ? 'bottle' : holds);
        const walk = ease(t, 0.05, 0.28);
        const list = [
          at(x - 26, y - 2, drawPack),
          sit(father, x - (isBusy ? 10 : 16), y, 1, drinks(0.3)),
          hasPot(t) ? stand(mother, x + 11, y - 2, 'left') : sit(mother, x + 16, y - 1, -1, drinks(0.5)),
          isBusy ? stand(child, x + 54 - walk * 26, y + 4, 'left', walk < 1 ? frame : null) : sit(child, x + 27, y + 4, -1, drinks(0.7))
        ];
        if (isBusy) list.push(at(x + 48 - walk * 26, y + 4.1, (g) => { rect(g, -3, -7, 8, 1, '#6b4a2e'); rect(g, -2, -8, 6, 1, '#7d5936'); }));
        if (place.space === 'exterior') list.push(at(x - 16, y - 0.1, drawLog), at(x + 16, y - 1.1, drawLog));
        if (hasFire) list.push(at(x, y + 0.2, (g) => {
          if (hasPot(t)) drawPotOverFire(g);
          drawFire(g, frame, t > 0.16);
          g.translate(0, -14);
          if (t > 0.16) drawSteam(g, frame, 7, 0.2);
        }));
        return list;
      }
    };
  }

  function finish() {
    const { onEnd } = scene;
    talkPlayer.stop();
    scene = null;
    root.hidden = true;
    document.body.classList.remove('is-resting');
    onEnd?.();
  }

  /** Dotknięcie albo klawisz: od razu do końca sceny. */
  function skip() {
    if (!scene || scene.t <= 0.06) return;
    talkPlayer.stop();
    scene.hasTalked = true;
    scene.t = Math.max(scene.t, 0.9);
  }

  root.addEventListener('click', skip);
  // Skróty gry (Tab, P, F) nie mogą działać pod sceną
  window.addEventListener('keydown', (e) => {
    if (!scene) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (!e.repeat) skip();
  }, true);

  return {
    isActive: () => Boolean(scene),
    /** Przy systemowym ograniczeniu ruchu sceny się nie pokazują. */
    isEnabled,
    /**
     * Pokazuje czynność, która już się udała. Gdy system prosi o ograniczenie ruchu, od razu woła `onEnd`.
     * @param {{ kind: 'stop'|'meal'|'cook'|'mend'|'sleep'|'trip', from: number, to: number, isWarm: boolean, isSnowy: boolean, garment?: string, meal?: string, dish?: string, talk?: object, onEnd?: () => void }} options
     */
    play(options) {
      if (!isEnabled()) {
        queueMicrotask(() => options.onEnd?.()); // dopiero po komunikacie o wyniku czynności
        return;
      }
      const place = getPlace();
      const talkSec = (options.talk?.lines ?? []).reduce((sum, line) => sum + getLineSec(line.text), 0);
      const sentences = getSentences({ ...options, place: place.space });
      const duration = Math.max(TOGETHER.find((a) => a.id === options.activity)?.sec ?? SCENE_SEC[options.kind], getReadingSec(sentences), talkSec / (TALK_TO - TALK_FROM - 0.02));
      scene = { ...options, duration, hasTalked: !options.talk, view: null, t: 0, sec: 0, space: place.space, stage: createStage(options, place), sentences };
      els.start.textContent = timeLabel(options.from);
      els.end.textContent = timeLabel(options.to);
      root.hidden = false;
      document.body.classList.add('is-resting');
      this.advance(0);
    },
    advance(dt) {
      if (!scene) return;
      scene.sec += dt;
      scene.t += dt / scene.duration;
      if (!scene.hasTalked && scene.t >= (scene.talk.from ?? TALK_FROM)) {
        scene.hasTalked = true;
        talkPlayer.play(scene.talk);
      }
      talkPlayer.update(dt);
      const { t, from, to, sentences } = scene;
      if (t >= 1) {
        finish();
        return;
      }
      // Przy rozmowie środkowe zdanie jest puste, żeby gracz nie czytał dwóch rzeczy naraz
      const starts = scene.talk ? [0, (scene.talk.from ?? TALK_FROM) - 0.02, TALK_TO] : SENTENCES_AT;
      const index = starts.filter((start) => t >= start).length - 1;
      const untilNext = (starts[index + 1] ?? 2) - t;
      const hours = this.getHours();
      const shown = ease(t, 0.06, 0.12) * (1 - ease(t, 0.9, 0.96));
      root.style.setProperty('--shown', shown.toFixed(3));
      root.style.setProperty('--part', ((hours - from) / (to - from)).toFixed(4));
      root.classList.toggle('is-night', isDarkAt(hours));
      els.now.textContent = timeLabel(hours);
      els.text.textContent = scene.talk && index === 1 ? '' : sentences[index];
      els.text.style.opacity = (shown * Math.min(1, index ? (t - starts[index]) / 0.04 : 1, untilNext / 0.03)).toFixed(2);
    },
    /** Godzina gry pokazywana w tej chwili sceny. */
    getHours: () => scene.from + (scene.to - scene.from) * ease(scene.t, 0.1, 0.92),
    /** Kto i co stoi w kadrze zamiast zwykłej rodziny; `null`, gdy widać ją normalnie. */
    getCast() {
      if (!scene || scene.t < SIT_AT || scene.t >= LEAVE_AT) return null;
      return scene.stage.cast(scene.t, Math.floor(scene.sec * 8));
    },
    drawPerson(g, ch, variant) {
      if (!ch.draw) {
        drawCharacter(g, ch, variant);
        return;
      }
      g.save();
      g.translate(Math.round(ch.x), Math.round(ch.y));
      if (ch.scale !== 1) g.scale(ch.scale, ch.scale);
      ch.draw(g);
      g.restore();
    },
    /** Trwająca rozmowa: kwestia dla js/dialogueView.js i punkt kadru nad głową mówiącej osoby. */
    getTalk(toScreen) {
      if (!scene?.view || !talkPlayer.isActive()) return null;
      const who = this.getCast()?.find((item) => item.who === talkPlayer.view.active.speakerRole);
      const { x, y, zoom } = scene.view;
      const p = who && toScreen({ x: who.x, y: who.y - who.top });
      return { state: talkPlayer.view, point: p ? { x: (p.x - x) * zoom, y: (p.y - y) * zoom } : null };
    },
    /** Łuna i cień chmury narysują się od nowa przy następnym użyciu. */
    forgetSprites() {
      glow = null;
      cloud = null;
    },
    /** Ognisko, które ma rozjaśnić noc, albo `null`. */
    getFire: () => (scene?.stage.light && scene.t >= Math.max(SIT_AT, scene.stage.lightFrom ?? 0) && scene.t < LEAVE_AT ? scene.stage.light : null),
    /** Blask ognia i cienie chmur na gotowym kadrze, potem zbliżenie na rodzinę. */
    present(ctx, buffer, toScreen, daylight) {
      const { t, sec, space, stage } = scene;
      const { width: w, height: h } = buffer;
      const c = buffer.getContext('2d');
      if (space === 'exterior' && daylight > 0.3) {
        cloud ??= createCloudShadow();
        c.globalAlpha = daylight;
        for (const offset of [0, 430]) c.drawImage(cloud, Math.round(w / 2 - 560 - offset + t * 1000), Math.round(h / 2 - 210));
        c.globalAlpha = 1;
      }
      const fire = this.getFire();
      if (fire) {
        glow ??= createGlow(80, [255, 150, 66]);
        // Z szopy światło wychodzi tylko szparami przy drzwiach
        const p = space === 'shed' ? { x: w / 2, y: h / 2 + 40 } : toScreen(fire);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = (space === 'shed' ? 0.34 : space === 'interior' ? 0.3 : 0.5 + 0.35 * (1 - daylight)) * (1 + 0.07 * Math.sin(sec * 11));
        c.drawImage(glow, Math.round(p.x - 80), Math.round(p.y - 84));
        c.restore();
      }
      const near = ease(t, 0.03, 0.3) * (1 - ease(t, 0.88, 1));
      const zoom = 1 + (ZOOM[scene.kind] - 1) * near;
      const focus = toScreen(stage.focus);
      const viewW = w / zoom;
      const viewH = h / zoom;
      const x = w / 2 + (focus.x - w / 2 - 14 + 28 * ease(t, 0, 1)) * near;
      const y = h / 2 + (focus.y + 12 - h / 2) * near;
      ctx.imageSmoothingEnabled = false;
      const left = Math.max(0, Math.min(w - viewW, x - viewW / 2));
      const top = Math.max(0, Math.min(h - viewH, y - viewH / 2));
      scene.view = { x: left, y: top, zoom };
      ctx.drawImage(buffer, left, top, viewW, viewH, 0, 0, w, h);
      const dark = Math.max(1 - Math.abs(t - SIT_AT) / 0.05, 1 - Math.abs(t - LEAVE_AT) / 0.04, 0);
      if (dark > 0) {
        ctx.fillStyle = `rgba(8,8,6,${Math.min(1, dark * 1.15).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
    }
  };
}
