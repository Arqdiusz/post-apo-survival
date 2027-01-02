// ui.js — panel „Rodzina” ([Tab] albo podwójne dotknięcie rodziny): podpisy i menu przy postaciach, a obok panel boczny.
// Panel boczny pokazuje ogólny stan rodziny albo moduł wybrany z menu. Style są w css/ui.css.
// Zasada układu: jeden wiersz na osobę, czynność i narzędzie; szczegóły dopiero po dotknięciu wiersza.
// Warstwa View/DOM: brak zależności od fizyki świata i Canvasa; import bezpieczny w Node.js.

import { describeInjury } from './injuries.js';
import { getEveningLine, getNightForecast } from './nightWeather.js';
import { withoutWood } from './generator.js';
import { isCrowbarBent } from './verticalAccess.js';
import {
  RESOURCE_TYPES,
  RESOURCE_META,
  getUnitWord,
  COOK_RECIPES
} from './inventory.js';

import {
  FAMILY_ROLES,
  ROLE_LABELS,
  AXE_STATE,
  AXE_STATE_LABELS,
  RESOURCE_WEIGHTS,
  SNOW_WATER,
  getMemberQualitativeStatus,
  getCarryStatus,
  getFamilyStatus,
  getFamilyOverview,
  getFlashlightQualitativeLabel,
  describeRoadStop,
  getRoadStopObstacle, getTogetherObstacle,
  NIGHT_REST,
  getCookHours,
  getExtraWood,
  getNightWood,
  getMealPlan,
  getDishPlan,
  getPotObstacle,
  getMealObstacle
} from './familyNeeds.js';
import { BAD_LEG, getStayText } from './badLeg.js';
import { ROAD_STOP } from './roadStop.js';
import { describeMission } from './missions.js';
import { TOGETHER, needsFire } from './together.js';
import { PANEL_GUIDE } from './panelGuide.js';
import { getHuntingSkill } from './hunting.js';
import { MEALS, QUICK_LUNCH, describeMainPremium, getBuffHours, getMealWait, getOpenMeal, listBonuses } from './meals.js';

const RESOURCE_SVG_ICONS = Object.freeze({
  // Puszka / konserwa
  food:
    '<svg class="res-hud-svg" width="12" height="12" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">' +
    '<rect x="2" y="2" width="8" height="2" fill="#d6c294"/>' +
    '<rect x="2" y="4" width="8" height="6" fill="#a88a56"/>' +
    '<rect x="3" y="5" width="6" height="3" fill="#c9ae77"/>' +
    '<rect x="2" y="10" width="8" height="1" fill="#705a36"/>' +
    '</svg>',
  // Kropla wody
  water:
    '<svg class="res-hud-svg" width="12" height="12" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">' +
    '<rect x="5" y="1" width="2" height="2" fill="#8cb4cc"/>' +
    '<rect x="4" y="3" width="4" height="2" fill="#7aa3bd"/>' +
    '<rect x="3" y="5" width="6" height="4" fill="#648fa9"/>' +
    '<rect x="4" y="9" width="4" height="2" fill="#4f748c"/>' +
    '<rect x="4" y="5" width="1" height="2" fill="#b7d7ea"/>' +
    '</svg>',
  // Polano opału
  wood:
    '<svg class="res-hud-svg" width="12" height="12" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">' +
    '<rect x="1" y="5" width="8" height="4" fill="#8f633b"/>' +
    '<rect x="2" y="4" width="7" height="1" fill="#a8794d"/>' +
    '<rect x="2" y="9" width="7" height="1" fill="#5e3e22"/>' +
    '<rect x="9" y="5" width="2" height="4" fill="#c9a373"/>' +
    '<rect x="4" y="6" width="3" height="1" fill="#6b4728"/>' +
    '</svg>',
  // Krzyżyk apteczki
  meds:
    '<svg class="res-hud-svg" width="12" height="12" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">' +
    '<rect x="1" y="2" width="10" height="8" fill="#dfd5be"/>' +
    '<rect x="2" y="3" width="8" height="6" fill="#ede4cf"/>' +
    '<rect x="5" y="3" width="2" height="6" fill="#c2594a"/>' +
    '<rect x="3" y="5" width="6" height="2" fill="#c2594a"/>' +
    '</svg>',
  // Kanister paliwa
  fuel:
    '<svg class="res-hud-svg" width="12" height="12" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">' +
    '<rect x="3" y="1" width="4" height="1" fill="#8c552b"/>' +
    '<rect x="7" y="2" width="2" height="2" fill="#d19a5e"/>' +
    '<rect x="2" y="3" width="8" height="8" fill="#b06d38"/>' +
    '<rect x="3" y="4" width="6" height="6" fill="#995b2c"/>' +
    '<rect x="4" y="5" width="4" height="1" fill="#c9884f"/>' +
    '<rect x="4" y="8" width="4" height="1" fill="#c9884f"/>' +
    '</svg>',
  // Klucz / zębatka części
  parts:
    '<svg class="res-hud-svg" width="12" height="12" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">' +
    '<rect x="5" y="1" width="2" height="2" fill="#a8b0b3"/>' +
    '<rect x="5" y="9" width="2" height="2" fill="#7d8588"/>' +
    '<rect x="1" y="5" width="2" height="2" fill="#a8b0b3"/>' +
    '<rect x="9" y="5" width="2" height="2" fill="#7d8588"/>' +
    '<rect x="3" y="3" width="6" height="6" fill="#969ea1"/>' +
    '<rect x="5" y="5" width="2" height="2" fill="#2c2924"/>' +
    '</svg>'
});

/** Zapasy jako ikony z liczbą i nazwą w `title`. */
export function renderResourceHudHTML(inventory) {
  return RESOURCE_TYPES.map((key) => {
    const count = Math.max(0, Math.floor(inventory[key] ?? 0));
    return `<span class="res-hud-item" title="${RESOURCE_META[key].label}: ${count}">${RESOURCE_SVG_ICONS[key]}<span class="res-hud-val">${count}</span></span>`;
  }).join('');
}

const BACKDROP_ID = 'camp-panel-backdrop';

/** Moduły panelu bocznego; `family` to ogólny stan rodziny, pozostałe są słowami pod postaciami. */
const MODULES = Object.freeze({
  family: 'Rodzina',
  rest: 'Postój',
  cook: 'Posiłki',
  tools: 'Sprzęt',
  resources: 'Zasoby',
  chronicle: 'Kronika'
});
const MODULE_IDS = Object.keys(MODULES);
/** Miejsce na podpisy i menu wokół postaci, w pikselach okna. */
/** `edge`: o tyle panel boczny stoi dalej od prawej krawędzi (css .cp-side), więc telefon go nie przycina. */
const AROUND = Object.freeze({ left: 168, right: 212, wide: 30, above: 178, below: 136, gap: 12, edge: 20 });
const SIDE_MIN_PORTRAIT_H = 300;
/** Gdzie kreski dochodzą do podpisów, względem środka rodziny. */
const LABEL_ENDS = Object.freeze({ father: [-50, -32], mother: [0, -72], child: [50, -32] });
const CHRONICLE_LIMIT = 12;

const CARE = Object.freeze([
  Object.freeze({ kind: 'water', label: 'Pij', action: 'onQuickDrink' }),
  Object.freeze({ kind: 'food', label: 'Jedz', action: 'onQuickFeed' }),
  Object.freeze({ kind: 'meds', label: 'Leki', action: 'onUseMeds' })
]);

const { usual, cold, snowy } = NIGHT_REST.wood;
const NIGHT_NOTES = `Zwykła noc to ${usual} Opału, przy deszczu i wichurze ${cold}, na śniegu ${snowy}. Sen nie syci.`;

const CARRY_LABELS = Object.freeze({ comfort: 'komfort', heavy: 'ciężki plecak', overloaded: 'przeciążeni' });

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function isWarnTag(tag) {
  const lower = String(tag || '').toLowerCase();
  return (
    lower.includes('kostka') ||
    lower.includes('skalecz') ||
    lower.includes('podart') ||
    lower.includes('podeszw') ||
    lower.includes('przeciek') ||
    lower.includes('urwan') ||
    lower.includes('zimne ręce') ||
    lower.includes('potłucz') ||
    lower.includes('przemocz') ||
    lower.includes('swędzi') ||
    lower.includes('marzn') ||
    lower.includes('wyzięb') ||
    lower.includes('głod') ||
    lower.includes('spragn') ||
    lower.includes('odwodn') ||
    lower.includes('zmęcz') ||
    lower.includes('wyczerp') ||
    lower.includes('chor') ||
    lower.includes('gorącz') ||
    lower.includes('podzięb') ||
    lower.includes('zakatarz') ||
    lower.includes('osłab') ||
    lower.includes('zniszcz') ||
    lower.includes('stępion')
  );
}

/** Koszt jako ikony z liczbą, np. kropla 1. */
function costNode(cost) {
  const node = el('span', 'cp-detail');
  node.innerHTML = Object.entries(cost)
    .map(([key, n]) => `<span class="res-hud-item" title="${RESOURCE_META[key].label}: ${n}">${RESOURCE_SVG_ICONS[key]}${n}</span>`)
    .join('');
  return node;
}

const canPay = (inv, cost) => Object.entries(cost).every(([key, n]) => (inv[key] ?? 0) >= n);
const formatKg = (kg, digits) => kg.toFixed(digits).replace('.', ',');

/**
 * Tworzy panel „Rodzina”: stan rodziny, postój, posiłki, narzędzia, zapasy i Kronika.
 *
 * @param {object} [callbacks]
 * @returns {{ open, close, toggle, isOpen, render, setFeedback }}
 */
export function createCampPanelUI(callbacks = {}) {
  const cb = callbacks;
  let openState = false;
  let activeModule = 'family';
  /** Widok, od którego panel się zaczął: × i Escape najpierw wracają do niego, potem zamykają. */
  let homeModule = 'family';
  let snapshot = {};
  let previousFocus = null;
  /** Klucz jedynego rozwiniętego wiersza, np. `child`, `broth`, `flashlight`. */
  let expanded = '';
  /** Ile pół godzin ustawiono w „Przeczekaj”. */
  let waitSteps = 2; // po pół godziny
  let stopSteps = 2;
  /** Czy lista dań pod „Ciepły posiłek” jest rozwinięta. */
  let isPotOpen = false;
  /** Czy pod tytułem widać poradnik „i”. */
  let isGuideOpen = false;
  /** Element, do którego dopisują się kolejne wiersze. */
  let host = null;

  const backdrop = el('div');
  backdrop.id = BACKDROP_ID;
  backdrop.setAttribute('data-ui-hit', 'true');
  backdrop.setAttribute('aria-hidden', 'true');
  const panel = el('section');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Rodzina');

  const feedbackEl = el('div', 'cp-feedback');
  feedbackEl.setAttribute('role', 'status');
  backdrop.appendChild(panel);
  document.body.appendChild(backdrop);

  function button(className, label, key, onClick) {
    const btn = el('button', className);
    if (label) btn.appendChild(el('span', className === 'cp-row-main' ? 'cp-name' : '', label));
    btn.type = 'button';
    btn.dataset.key = key;
    btn.setAttribute('data-ui-hit', 'true');
    btn.addEventListener('click', onClick);
    return btn;
  }

  function actionButton(label, key, disabled, fn, ...args) {
    const btn = button('cp-btn', label, key, () => {
      const res = fn(...args);
      if (res && res.message) setFeedback(res.message);
    });
    btn.disabled = Boolean(disabled);
    return btn;
  }

  function setFeedback(msg) {
    const text = String(msg || '').trim();
    feedbackEl.textContent = text;
    feedbackEl.classList.toggle('is-visible', Boolean(text));
  }

  function setModule(id) {
    if (id !== activeModule) {
      activeModule = id;
      expanded = '';
      isGuideOpen = false;
      isPotOpen = false;
      setFeedback('');
      const scroller = getScroller();
      if (scroller) scroller.scrollTop = 0;
    }
    renderBody();
  }

  const getScroller = () => panel.querySelector('.cp-scroll');

  /** Wiersz: nazwa i szczegół po lewej (dotknięcie rozwija `more`), najwyżej jeden przycisk po prawej. */
  function addRow({ parent = host, key, name, details = [], warn = false, action = null, more = null }) {
    const row = el('div', 'cp-row');
    const main = more
      ? button('cp-row-main', name, key, () => {
        expanded = expanded === key ? '' : key;
        renderBody();
        // Wyjaśnienie ostatniego wiersza nie chowa się pod krawędzią
        panel.querySelector('.cp-scroll .cp-more')?.scrollIntoView({ block: 'nearest' });
      })
      : el('div', 'cp-row-main');
    const isOpen = expanded === key;
    if (!more) main.appendChild(el('span', 'cp-name', name));
    if (more) main.setAttribute('aria-expanded', String(isOpen));
    const detail = el('div', warn ? 'cp-detail is-warn' : 'cp-detail');
    for (const d of details) if (d) detail.append(typeof d === 'string' ? el('span', '', d) : d);
    main.appendChild(detail);
    row.appendChild(main);
    if (action) row.appendChild(action);
    parent.appendChild(row);
    if (more && isOpen) parent.appendChild(more());
  }

  function moreBox(text, ...buttons) {
    const box = el('div', 'cp-more');
    if (text) box.appendChild(el('p', '', text));
    box.append(...buttons);
    return box;
  }

  function stockLine(inv) {
    const stock = el('div', 'cp-stock');
    stock.innerHTML = renderResourceHudHTML(inv);
    return stock;
  }

  function describePerson(state, inv, role) {
    const tags = getMemberQualitativeStatus(state, role);
    return {
      key: role,
      name: ROLE_LABELS[role],
      details: [tags.join(', ')],
      warn: tags.some(isWarnTag),
      more: () => moreBox('', ...CARE.map(({ kind, label, action }) => actionButton(label, `${role}-${kind}`, (inv[kind] ?? 0) < 1, cb[action], role)))
    };
  }

  /** Jedna cecha i jej stan słowem, bez przycisku. */
  function addNeed(name, word, isLow) {
    const line = el('div', 'cp-need');
    line.append(el('span', 'cp-name', name), el('span', isLow ? 'cp-detail is-warn' : 'cp-detail', word));
    host.appendChild(line);
  }

  /** Pogoda na dworze teraz, a od popołudnia także to, jaka będzie noc. */
  function addWeather() {
    addRow({ key: 'weather', name: 'Pogoda', details: [snapshot.weather], warn: /zimno/.test(snapshot.weather), more: () => moreBox(snapshot.weatherEffects) });
    const night = getNightForecast(snapshot.nightMood, snapshot.gameHours, snapshot.powerHours >= NIGHT_REST.hours);
    if (night) addNeed('Noc', night.text, night.isLow);
  }

  /** Ogólny stan rodziny: słowo z przyczyną, potrzeby słowami i to, co teraz działa na wszystkich. */
  function renderOverview(state, inv) {
    const { cause } = getFamilyStatus(state);
    addWeather();
    const mission = describeMission(state.missions, snapshot.isInterior, inv);
    if (mission) {
      addRow({
        key: 'mission',
        name: mission.name,
        details: [mission.word, !mission.canMend && mission.count],
        warn: true,
        action: mission.canMend ? actionButton('Napraw', 'mend', false, cb.onMendClothes) : null,
        more: () => moreBox(mission.text)
      });
    }
    const { march } = snapshot;
    addRow({ key: 'march', name: 'Marsz', details: [march.word], warn: march.isLow, more: () => moreBox(march.text) });
    host.appendChild(el('p', cause ? 'cp-lead is-warn' : 'cp-lead', cause || 'Nikomu nic nie dolega.'));
    for (const role of FAMILY_ROLES) {
      const injury = describeInjury(state.members[role], role);
      if (!injury) continue;
      addRow({
        key: `injury-${role}`,
        name: ROLE_LABELS[role],
        details: [[injury.tag, injury.stage].filter(Boolean).join(', ')],
        warn: true,
        more: () => moreBox(injury.text)
      });
    }
    for (const { name, word, isLow } of getFamilyOverview(state)) addNeed(name, word, isLow);
    const { tier } = getCarryStatus(state, inv);
    addNeed('Bagaż', tier === 'comfort' ? 'lekki' : CARRY_LABELS[tier], tier === 'overloaded');
    const meal = getOpenMeal(state.meals, snapshot.gameHours);
    if (meal) host.appendChild(el('p', 'cp-lead', `Pora na ${meal.accusative}, w menu „posiłki”.`));
    for (const { id, title, name, text } of listBonuses(state)) {
      const box = el('div', 'cp-bonus');
      addRow({ parent: box, key: `bonus-${id}`, name: title, details: [name], more: () => moreBox(text) });
      host.appendChild(box);
    }
  }

  /** Podpisy i menu wokół postaci. Gdy rodzina stoi blisko panelu bocznego, odsuwają się razem z kadrem. */
  function renderAround(state, inv) {
    const center = getLabelCenter(snapshot.points);
    // Kadr przesuwa się razem z podpisami, żeby panel boczny nie zasłonił rodziny
    const shift = Math.max(0, Math.round(snapshot.points.mother.x - center.x));
    const points = Object.fromEntries(FAMILY_ROLES.map((role) => [role, { x: snapshot.points[role].x - (center.isBeside ? shift : 0), y: snapshot.points[role].y }]));
    document.body.style.setProperty('--panel-shift', center.isBeside ? `${shift}px` : '0px');
    const middle = points.mother;
    backdrop.style.setProperty('--px', `${Math.round(middle.x)}px`);
    backdrop.style.setProperty('--py', `${Math.round(middle.y)}px`);
    backdrop.style.setProperty('--fx', `${center.x}px`);
    backdrop.style.setProperty('--fy', `${center.y}px`);
    const around = el('div', 'cp-around');
    // Opcje Ojca i Dziecka zajmują miejsce nad nimi, więc podpis Matki robi krok w górę
    const isRaised = expanded === 'father' || expanded === 'child';
    around.classList.toggle('is-raised', isRaised);
    for (const role of FAMILY_ROLES) {
      const [dx, endY] = LABEL_ENDS[role];
      const dy = role === 'mother' && isRaised ? endY - 40 : endY;
      const from = { x: points[role].x - center.x, y: points[role].y - center.y - 8 };
      const line = el('div', 'cp-hair');
      line.style.width = `${Math.hypot(dx - from.x, dy - from.y)}px`;
      line.style.transform = `translate(${from.x}px, ${from.y}px) rotate(${Math.atan2(dy - from.y, dx - from.x)}rad)`;
      const label = el('div', `cp-label is-${role}`);
      addRow({ ...describePerson(state, inv, role), parent: label });
      around.append(line, label);
    }
    const hints = {
      rest: snapshot.isInterior ? 'z zapisem' : 'bez zapisu',
      cook: getOpenMeal(state.meals, snapshot.gameHours)?.name.toLowerCase(),
      resources: `${formatKg(getCarryStatus(state, inv).weight, 0)} kg`
    };
    const acts = el('div', 'cp-acts');
    for (const id of MODULE_IDS.slice(1)) {
      const btn = button('cp-act', MODULES[id], `act-${id}`, () => setModule(activeModule === id ? 'family' : id));
      btn.appendChild(el('small', '', hints[id] || ''));
      btn.setAttribute('aria-pressed', String(activeModule === id));
      acts.appendChild(btn);
    }
    const foot = el('div', 'cp-foot');
    foot.append(stockLine(inv), el('div', '', `${snapshot.clockLabel} · ${snapshot.weather}`));
    around.append(acts, foot);
    panel.appendChild(around);
  }

  /** Środek rodziny, odsunięty od brzegów na tyle, żeby podpisy się zmieściły. */
  function getLabelCenter(points) {
    const list = FAMILY_ROLES.map((role) => points[role]);
    const mid = (axis) => list.reduce((sum, p) => sum + p[axis], 0) / list.length;
    const clampTo = (value, min, max) => Math.round(Math.max(min, Math.min(max, value)));
    const { innerWidth: w, innerHeight: h } = window;
    const extra = w >= 1100 ? AROUND.wide : 0;
    const isPortrait = h > w;
    const sideW = Math.round(Math.max(240, Math.min(340, w * 0.3)));
    backdrop.classList.toggle('is-tall', isPortrait);
    backdrop.style.setProperty('--side-w', `${sideW}px`);
    return isPortrait
      ? { x: clampTo(mid('x'), AROUND.left, w - AROUND.left), y: clampTo(mid('y'), AROUND.above, h - AROUND.below - SIDE_MIN_PORTRAIT_H) }
      : { x: clampTo(mid('x'), AROUND.left + extra, w - sideW - 2 * AROUND.gap - AROUND.edge - AROUND.right - extra), y: clampTo(mid('y'), AROUND.above, h - AROUND.below), isBeside: true };
  }

  /** W domu z prądem nic nie kosztuje Opału. */
  const withPower = (cost) => (snapshot.powerHours > 0 ? withoutWood(cost) : cost);

  /** Wszystkie posiłki dnia są zawsze na liście; przy niedostępnym widać, czy już był, czy to nie ta pora. */
  function renderMeal(meal, state, inv) {
    const more = () => moreBox(meal.desc.replace('{h}', getBuffHours(snapshot.isInterior)));
    const wait = getMealWait(meal, state.meals, snapshot.gameHours);
    if (wait) {
      addRow({ key: `meal-${meal.id}`, name: meal.name, details: [wait], more });
      return;
    }
    const { cost, isEnough } = getMealPlan(meal, state, inv, snapshot.powerHours);
    const obstacle = getMealObstacle(inv, cost, snapshot.isInterior, snapshot.isDownpour);
    addRow({
      key: `meal-${meal.id}`,
      name: meal.name,
      details: [obstacle || (meal.hours > 1 ? `${String(meal.hours).replace('.', ',')} h` : `${meal.hours * 60} min`), costNode(cost), !obstacle && !isEnough && 'nie starczy dla wszystkich'],
      warn: Boolean(obstacle) || !isEnough,
      action: actionButton('Jedzcie', { quickLunch: 'eat-quick', hearty: 'eat-hearty' }[meal.id] ?? 'eat-together', obstacle, cb.onEatTogether, meal.id),
      more
    });
  }

  function renderRest(state, inv) {
    addWeather();
    const omen = snapshot.isInterior && snapshot.powerHours < NIGHT_REST.hours && getEveningLine(snapshot.nightMood, snapshot.gameHours);
    if (omen) host.appendChild(el('p', 'cp-lead cp-omen', omen));
    if (!snapshot.isInterior) {
      const obstacle = getRoadStopObstacle(snapshot.isDownpour);
      const hours = stopSteps * ROAD_STOP.stepHours;
      addRow({
        key: 'road',
        name: 'Postój w drodze',
        details: obstacle
          ? [obstacle]
          : [stepper('stop', stopSteps, ROAD_STOP.maxHours / ROAD_STOP.stepHours, (n) => { stopSteps = n; }), describeRoadStop(state, hours, snapshot.roadWeather)],
        warn: Boolean(obstacle),
        action: actionButton('Odpocznij', 'rest-short', obstacle, cb.onRest, 'short', hours),
        more: () => moreBox('Najpierw trzeba usiąść i złapać oddech, dopiero potem schodzi zmęczenie. Im bardziej jesteście zmęczeni, tym dłużej to trwa. Cień pomaga, słońce i zimno przeszkadzają. Pełne siły i zapis gry daje tylko sen pod dachem.')
      });
      return;
    }
    if (snapshot.powerHours > 0) {
      addRow({
        key: 'power',
        name: 'Prąd z agregatu',
        details: [`jeszcze ok. ${Math.max(1, Math.round(snapshot.powerHours))} h`],
        more: () => moreBox('Kuchenka i farelka zastępują Opał, a latarka się ładuje. Paliwo dolewa się przy agregacie na zewnątrz.')
      });
    }
    if (snapshot.canPower) {
      addRow({
        key: 'generator',
        name: 'Agregat przy ścianie',
        details: ['jedno Paliwo da prąd na całą noc'],
        more: () => moreBox('Wyjdźcie na zewnątrz i podejdźcie do agregatu. Z prądem nocleg i gotowanie nie zużywają Opału, w domu jest jasno, a latarka się ładuje. Na krótki postój szkoda Paliwa.')
      });
    }
    if (snapshot.legOffer) renderLeg(snapshot.legOffer);
    if (snapshot.torchOffer) {
      const { cost } = snapshot.torchOffer;
      addRow({
        key: 'wall-torches',
        name: 'Pochodnie',
        details: ['na ścianach, do rana', costNode(cost)],
        action: actionButton('Zapalcie', 'light-house', !canPay(inv, cost), cb.onLightHouse),
        more: () => moreBox('Oświetlą całe piętro. Przy świetle rodzinie jest raźniej i spokojniej zasypia. Uchwyty zostają w tym domu na stałe, potem płaci się tylko Opałem.')
      });
    }
    const needed = getNightWood(snapshot.nightKind, snapshot.powerHours);
    const nightSpan = snapshot.isFirstNight ? 'do świtu' : `${NIGHT_REST.hours} h`;
    const wood = needed && needed + getExtraWood(state);
    if (typeof snapshot.woodObstacle === 'string') {
      addRow({
        key: 'wood-trip',
        name: 'Po opał',
        details: [snapshot.woodObstacle || 'idzie Ojciec albo Matka'],
        action: actionButton('Wyślijcie', 'wood-trip', snapshot.woodObstacle, cb.onWoodTrip),
        more: () => moreBox('Jedno z rodziców idzie samo, reszta czeka pod dachem. Opał jest ciężki, więc lepiej zbierać go na miejscu, niż nosić ze sobą.')
      });
    }
    addWaitRow();
    addRow({
      key: 'night',
      name: 'Ciepła noc',
      details: [`${nightSpan}, zapis gry`, wood ? costNode({ wood }) : 'prąd wystarczy', (state.together.calm > 0 || state.together.isLit) && 'zaśniecie spokojniej'],
      action: actionButton('Śpijcie', 'rest-night', !canPay(inv, { wood }), cb.onRest, 'night'),
      more: () => moreBox(NIGHT_NOTES)
    });
    if (wood && snapshot.nightMood === 'mild') {
      addRow({
        key: 'cold',
        name: 'Noc bez ognia',
        details: [`${nightSpan}, zapis gry, zanosi się na ciepłą`],
        action: actionButton('Śpijcie', 'rest-cold', false, cb.onRest, 'cold')
      });
    } else if (wood) {
      addRow({
        key: 'cold',
        name: 'Zimna noc',
        details: [`${nightSpan}, zapis gry, zmarzniecie`],
        warn: true,
        action: actionButton('Śpijcie', 'rest-cold', false, cb.onRest, 'cold'),
        more: () => moreBox('Bez ognia. Odzyskacie połowę sił, rany i zdrowie się nie poprawią.')
      });
    }
    renderTogether(state, inv);
  }

  function renderLeg({ role, goer, injury, careObstacle, tripObstacle }) {
    addRow({
      key: 'leg',
      name: injury.id === 'wolfLeg' ? 'Rana nogi' : 'Skręcona noga',
      details: [`${ROLE_LABELS[role]}: ${getStayText(injury)}`, careObstacle || costNode({ water: BAD_LEG.care.water })],
      warn: true,
      action: actionButton(injury.id === 'wolfLeg' ? 'Opatrz' : 'Zmień okład', 'leg-care', careObstacle, cb.onCareForLeg),
      more: () => moreBox('Noga goi się tylko pod dachem. Opieka raz dziennie i Leki skracają czekanie. Wyjście z domu je wydłuża.')
    });
    addRow({
      key: 'trip',
      name: 'Wyprawa',
      details: [tripObstacle || `${ROLE_LABELS[goer]} idzie po zapasy`],
      action: actionButton('Wyrusz', 'leg-trip', tripObstacle, cb.onTrip),
      more: () => moreBox('Raz dziennie i tylko za dnia. Pozostali czekają w domu.')
    });
  }

  /** Licznik czasu co pół godziny; `set` zapamiętuje nową liczbę kroków. */
  function stepper(key, steps, maxSteps, set) {
    const step = (label, name, delta) => {
      const btn = button('cp-btn cp-step', label, `${key}-${name}`, () => {
        set(steps + delta);
        renderBody();
      });
      btn.disabled = steps + delta < 1 || steps + delta > maxSteps;
      return btn;
    };
    const picker = el('span', 'cp-stepper');
    picker.addEventListener('click', (e) => e.stopPropagation()); // wiersz z wyjaśnieniem otwiera się tylko przy nazwie
    picker.append(step('−', 'less', -1), el('span', '', steps === 1 ? '30 min' : `${String(steps / 2).replace('.', ',')} h`), step('+', 'more', 1));
    return picker;
  }

  function addWaitRow() {
    addRow({
      key: 'wait',
      name: 'Przeczekaj',
      details: [stepper('wait', waitSteps, 24, (n) => { waitSteps = n; }), 'zapis'],
      action: actionButton('Czekajcie', 'wait-go', false, cb.onWait, waitSteps / 2)
    });
  }

  function renderTogether(state, inv) {
    host.appendChild(el('p', 'cp-section', 'Wspólny czas'));
    for (const a of TOGETHER) {
      if (a.needsGuitar && !state.together.hasGuitar) continue;
      const obstacle = getTogetherObstacle(state.together, inv, a, snapshot.powerHours, snapshot.isWarm);
      addRow({
        key: `together-${a.id}`,
        name: (!needsFire(a, snapshot.powerHours, snapshot.isWarm) && a.warm?.name) || a.name,
        details: obstacle ? [obstacle] : [a.time, needsFire(a, snapshot.powerHours, snapshot.isWarm) ? costNode({ wood: a.wood }) : ''],
        action: actionButton(a.act, `do-${a.id}`, obstacle, cb.onTogether, a.id)
      });
    }
  }

  /**
   * Wszystko o jedzeniu w jednym miejscu. W terenie obiad jest prosty, z ogniska. Pod dachem jest danie z garnka, pełne albo skromne,
   * a prosty obiad wraca tylko wtedy, gdy Matka nie może gotować.
   */
  function renderMeals(state, inv) {
    const potObstacle = snapshot.isInterior ? getPotObstacle(state, snapshot.isFlooded) : '';
    const hasPot = snapshot.isInterior && !potObstacle;
    host.appendChild(el('p', potObstacle ? 'cp-lead is-warn' : 'cp-lead', potObstacle || describeMainPremium(state, snapshot.isInterior)));
    if (hasPot) {
      renderPot(state, inv);
      host.appendChild(el('p', 'cp-section', 'Mniejsze posiłki'));
    }
    const isLunchTime = !getMealWait(QUICK_LUNCH, state.meals, snapshot.gameHours);
    for (const meal of MEALS) {
      // Pod dachem tanią opcją są skromne dania za tyle samo
      if (meal.id === 'lunch' && hasPot) continue;
      if (meal.id === 'lunch' && isLunchTime && !snapshot.isInterior) renderMeal(QUICK_LUNCH, state, inv);
      renderMeal(meal, state, inv);
    }
    if (!snapshot.isInterior) host.appendChild(el('p', 'cp-lead', 'Pod dachem Matka ugotuje coś lepszego, a premia potrwa dłużej.'));
  }

  /**
   * „Ciepły posiłek”: nagłówek i „ugotuj” rozwijają listę dań, a wtedy „ugotuj” i „skromnie” stoją przy każdym daniu (wybór Arka).
   * Gotować można o każdej porze.
   */
  function renderPot(state, inv) {
    const meal = getOpenMeal(state.meals, snapshot.gameHours);
    const toggle = () => {
      isPotOpen = !isPotOpen;
      renderBody();
    };
    const head = el('div', 'cp-pot');
    const title = button('cp-pot-title', 'Ciepły posiłek', 'pot', toggle);
    title.setAttribute('aria-expanded', String(isPotOpen));
    title.appendChild(el('small', '', `${meal ? `pora na ${meal.accusative}, ` : ''}z zapisem gry`));
    head.append(title, button(isPotOpen ? 'cp-btn' : 'cp-btn is-strong', isPotOpen ? 'Zwiń' : 'Ugotuj', 'pot-toggle', toggle));
    host.appendChild(head);
    if (!isPotOpen) return;
    for (const recipe of COOK_RECIPES) {
      if (recipe.modest) {
        renderDish(recipe, state, inv);
        continue;
      }
      const { cost, isEnough } = getDishPlan(recipe, state, inv, snapshot.powerHours);
      const action = actionButton('Ugotuj', `cook-${recipe.id}`, !canPay(inv, cost), cb.onCook, recipe.id);
      action.classList.add('is-strong');
      addRow({
        key: recipe.id,
        name: recipe.name,
        details: [`${String(getCookHours(recipe, state)).replace('.', ',')} h`, costNode(cost), !isEnough && 'nie starczy dla wszystkich'],
        warn: !isEnough,
        action,
        more: () => moreBox(recipe.desc)
      });
    }
  }

  /** Danie z celem i dwoma przyciskami: pełne i skromne, każde ze swoim czasem i kosztem. */
  function renderDish(recipe, state, inv) {
    addRow({ key: recipe.id, name: recipe.name, details: [recipe.goal], more: () => moreBox(recipe.desc) });
    const pair = el('div', 'cp-pair');
    for (const [label, dish] of [['Ugotuj', recipe], ['Skromnie', recipe.modest]]) {
      const { cost, isEnough } = getDishPlan(dish, state, inv, snapshot.powerHours);
      const btn = actionButton(label, `cook-${dish.id}`, !canPay(inv, cost), cb.onCook, dish.id);
      btn.classList.add('is-strong');
      const detail = costNode(cost);
      detail.prepend(el('small', '', `${String(getCookHours(dish, state)).replace('.', ',')} h`));
      btn.appendChild(detail);
      if (!isEnough) btn.appendChild(el('small', 'cp-short', 'nie dla wszystkich'));
      pair.appendChild(btn);
    }
    host.appendChild(pair);
  }

  /** Tylko gdy leży śnieg; działa też w drodze. */
  function renderSnowWater(inv) {
    const cost = withPower({ wood: SNOW_WATER.wood });
    addRow({
      key: 'melt',
      name: 'Topienie śniegu',
      details: [`${SNOW_WATER.minutes} min, +${SNOW_WATER.water} Woda`, costNode(cost)],
      action: actionButton('Roztop', 'melt-snow', !canPay(inv, cost), cb.onMeltSnow)
    });
  }

  function renderTools(state, inv) {
    const noParts = (inv.parts ?? 0) < 1;
    const { axe, flashlight, torch } = state;

    const blunt = axe.state !== AXE_STATE.SHARP;
    addRow({
      key: 'axe',
      name: 'Siekiera',
      details: [AXE_STATE_LABELS[axe.state], blunt && costNode({ parts: 1 })],
      warn: blunt,
      action: blunt ? actionButton('Napraw', 'axe-repair', noParts, cb.onRepairAxe) : null,
      more: () => moreBox('Rąbanie męczy Ojca i tępi ostrze. Naprawa kosztuje 1 Część.')
    });

    const isBent = isCrowbarBent(state.crowbar);
    addRow({
      key: 'crowbar',
      name: 'Łom',
      details: [isBent ? 'wygięty' : 'prosty', isBent && costNode({ parts: 1 })],
      warn: isBent,
      action: isBent ? actionButton('Wyprostuj', 'crowbar-repair', noParts, cb.onStraightenCrowbar) : null,
      more: () => moreBox('Otwiera zaryglowane piwnice, zabite klapy i zamknięte szopy. Męczy, a po kilku użyciach się wygina. Wygięty działa dalej, ale praca trwa o połowę dłużej.')
    });
    addRow({
      key: 'knife',
      name: 'Nóż',
      details: [],
      more: () => moreBox('Ojciec oprawia nim upolowaną sarnę. Zajmuje to 20 minut.')
    });

    const { hasBow, tries } = state.hunting;
    if (hasBow) {
      addRow({
        key: 'bow',
        name: 'Łuk',
        details: [`${getHuntingSkill(tries).label} · ${tries}`],
        more: () => moreBox('Dotknij sarny, a potem „poluj”. Z bliska łatwiej trafić, ale podejdziesz za blisko i ucieknie. Każda próba męczy Ojca, a zmęczony nie naciągnie łuku. Po upolowaną sarnę trzeba podejść i ją zebrać.')
      });
    }

    if (state.together.hasGuitar) {
      addRow({
        key: 'guitar',
        name: 'Gitara',
        details: [],
        more: () => moreBox('Ojciec był kiedyś muzykiem. Pod dachem, w „Postoju”, może zagrać rodzinie.')
      });
    }

    const charge = flashlight.charge;
    const recharge = () => actionButton('Doładuj', 'flashlight-charge', noParts || charge >= 100, cb.onRechargeFlashlight);
    addRow({
      key: 'flashlight',
      name: 'Latarka',
      details: [getFlashlightQualitativeLabel(state), flashlight.active && 'świeci'],
      warn: charge < 20,
      action: charge > 0 ? actionButton(flashlight.active ? 'Wyłącz' : 'Włącz', 'flashlight-toggle', false, cb.onToggleFlashlight) : recharge(),
      more: () => moreBox('Świeci tam, gdzie idziecie. Doładowanie kosztuje 1 Część. Skrót: [F].', ...(charge > 0 ? [recharge()] : []))
    });

    addRow({
      key: 'torch',
      name: 'Pochodnia Matki',
      details: torch.active ? ['płonie'] : torch.burnHoursLeft > 0 ? ['niedopalona'] : ['zgaszona', costNode({ wood: 1 })],
      action: torch.active
        ? actionButton('Zgaś', 'torch-out', false, cb.onPutOutTorch)
        : actionButton('Rozpal', 'torch-light', !(torch.burnHoursLeft > 0) && (inv.wood ?? 0) < 1, cb.onIgniteTorch),
      more: () => moreBox('Świeci dookoła i grzeje przez 1,5 h, ale gaśnie w ulewie.')
    });
  }

  function renderResources(state, inv) {
    const carry = getCarryStatus(state, inv);
    host.appendChild(el('div', carry.tier === 'overloaded' ? 'cp-carry is-over' : 'cp-carry',
      `${formatKg(carry.weight, 1)} / ${formatKg(carry.capacity, 0)} kg, ${CARRY_LABELS[carry.tier]}${carry.tier === 'overloaded' ? '. Trzeba coś zostawić.' : ''}`));

    for (const key of RESOURCE_TYPES) {
      const count = Math.floor(inv[key] ?? 0);
      const id = `res-${key}`;
      const isHeavy = Boolean(RESOURCE_META[key].unit); // pełne kilogramy, żeby „ciężkich szczap” zmieściło się w wierszu
      addRow({
        key: id,
        name: '',
        details: [`${count} ${getUnitWord(key, count)} · ${formatKg(count * RESOURCE_WEIGHTS[key], isHeavy ? 0 : 1)} kg`],
        more: () => moreBox(
          `${isHeavy ? 'Jedna szczapa' : 'Sztuka'} waży ${formatKg(RESOURCE_WEIGHTS[key], isHeavy ? 0 : 2)} kg. ${RESOURCE_META[key].desc}`,
          actionButton('Wyrzuć 1', `drop-${key}`, count < 1, cb.onDropResource, key)
        )
      });
      host.querySelector(`[data-key="${id}"]`).insertAdjacentHTML('afterbegin', `${RESOURCE_SVG_ICONS[key]}<span class="cp-name">${RESOURCE_META[key].label}</span>`);
    }
  }

  function renderChronicle() {
    const entries = (snapshot.chronicle || []).filter((e) => e && e.text).slice(-CHRONICLE_LIMIT).reverse();
    if (!entries.length) host.appendChild(el('div', 'cp-entry', 'Jeszcze nic się nie wydarzyło.'));
    for (const e of entries) host.appendChild(el('div', 'cp-entry', `${ROLE_LABELS[e.speakerRole] || 'Zdarzenie'}: ${e.text}`));
  }

  function renderBody() {
    const { survivalState: state, inventory: inv } = snapshot;
    if (!state) return;
    const focusKey = backdrop.contains(document.activeElement) ? document.activeElement.dataset.key : '';
    const scrollTop = getScroller()?.scrollTop ?? 0;
    panel.textContent = '';
    renderAround(state, inv);
    const side = el('div', 'cp-side');
    side.dataset.module = activeModule;
    const head = el('div', 'cp-head');
    const isOverview = activeModule === 'family';
    const closeBtn = button('cp-close', '×', 'close', goBack);
    closeBtn.setAttribute('aria-label', isLastView() ? 'Zamknij' : 'Wróć');
    head.append(el('b', '', isOverview ? getFamilyStatus(state).word : MODULES[activeModule]));
    const guide = PANEL_GUIDE[activeModule];
    if (guide) {
      const info = button('cp-info', 'i', 'info', () => {
        isGuideOpen = !isGuideOpen;
        renderBody();
        if (isGuideOpen) getScroller().scrollTop = 0;
      });
      info.setAttribute('aria-label', 'Co jest co');
      info.setAttribute('aria-expanded', String(isGuideOpen));
      head.appendChild(info);
    }
    head.appendChild(closeBtn);
    host = el('div', 'cp-scroll');
    side.append(head, feedbackEl, host);
    panel.appendChild(side);
    if (guide && isGuideOpen) {
      const box = el('div', 'cp-guide');
      for (const [title, text] of guide) box.append(el('b', '', title), el('p', '', text));
      host.appendChild(box);
    }
    ({
      family: () => renderOverview(state, inv),
      rest: () => renderRest(state, inv),
      cook: () => {
        renderMeals(state, inv);
        if (snapshot.isSnowy) renderSnowWater(inv);
      },
      tools: () => renderTools(state, inv),
      resources: () => renderResources(state, inv),
      chronicle: renderChronicle
    })[activeModule]();
    host.scrollTop = scrollTop;
    if (focusKey) {
      const again = panel.querySelector(`[data-key="${focusKey}"]:not(:disabled)`) || getHomeButton();
      again.focus({ preventScroll: true });
    }
  }

  /** Od niego zaczyna się chodzenie klawiaturą: słowo wybranego modułu albo podpis Ojca. */
  const getHomeButton = () => panel.querySelector(activeModule === 'family' ? '[data-key="father"]' : `[data-key="act-${activeModule}"]`);

  const isLastView = () => activeModule === homeModule || activeModule === 'family';
  const goBack = () => (isLastView() ? close() : setModule(homeModule));

  function open(module = 'family') {
    homeModule = module;
    if (!openState) {
      previousFocus = document.activeElement;
      openState = true;
      backdrop.classList.add('is-open');
      backdrop.setAttribute('aria-hidden', 'false');
    }
    setModule(module);
    getHomeButton().focus({ focusVisible: false });
  }

  function close() {
    if (!openState) return;
    openState = false;
    expanded = '';
    isGuideOpen = false;
    document.body.style.removeProperty('--panel-shift');
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
    setFeedback('');
    if (cb.onClose) cb.onClose();
    if (previousFocus && previousFocus !== document.body) previousFocus.focus();
    else if (document.activeElement) document.activeElement.blur();
    previousFocus = null;
  }

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  // Tab zamyka panel (js/input.js), więc po przyciskach chodzi się strzałkami
  window.addEventListener('keydown', (e) => {
    if (!openState) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      goBack();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const step = e.key === 'ArrowRight' ? 1 : -1;
      setModule(MODULE_IDS[(MODULE_IDS.indexOf(activeModule) + step + MODULE_IDS.length) % MODULE_IDS.length]);
      getHomeButton().focus();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const list = [getHomeButton(), ...panel.querySelectorAll('button:not(:disabled)')];
      const at = list.indexOf(document.activeElement);
      list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus();
    }
  });

  return {
    open,
    close,
    toggle: () => (openState ? close() : open()),
    isOpen: () => openState,
    getModule: () => (openState ? activeModule : null),
    render(next) {
      snapshot = next;
      if (openState) renderBody();
    },
    setFeedback
  };
}
