// ui.js — panel „Rodzina” ([Tab], dotknięcie paska zapasów albo rodziny). Podział na zakładki zależy od wyglądu (js/looks.js).
// Zasada układu: jeden wiersz na osobę, czynność i narzędzie; szczegóły dopiero po dotknięciu wiersza.
// Warstwa View/DOM: brak zależności od fizyki świata i Canvasa; import bezpieczny w Node.js.

import { withoutWood } from './generator.js';
import {
  RESOURCE_TYPES,
  RESOURCE_META,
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
  getNeedingMembers,
  getFamilyStatus,
  getFlashlightQualitativeLabel,
  getRoadStopObstacle,
  NIGHT_REST,
  getNightWood,
  getMealCost,
  getMealObstacle
} from './familyNeeds.js';
import { MEALS, describeMealBuff, getOpenMeal } from './meals.js';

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

/** Domek na pasku zapasów: wejście do panelu, a kolorem ścian podpowiada stan rodziny (`--family-alert`). */
export const FAMILY_ICON_SVG =
  '<svg class="res-hud-svg is-home" width="14" height="14" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">' +
  '<path d="M6 1h2v1h2v1h1v1h1v1h1v2H1V5h1V4h1V3h1V2h2z" fill="#b89a62"/>' +
  '<rect x="2" y="7" width="10" height="6" fill="var(--family-alert, #7a9a5a)"/>' +
  '<rect x="6" y="9" width="2" height="4" fill="#14120e"/>' +
  '</svg>';

/**
 * Zwraca minimalistyczny HTML paska zasobów: wyłącznie pikselowe ikony SVG 12×12 px + liczba
 * (zero napisów JEDZ/WODA), z tooltipem w atrybucie `title`.
 *
 * @param {object} inventory
 * @param {{ overencumbered?: boolean, weight?: number, capacity?: number } | null} [carryStatus]
 * @returns {string}
 */
export function renderResourceHudHTML(inventory, carryStatus = null) {
  const inv = inventory && typeof inventory === 'object' ? inventory : {};
  const chunks = [];
  for (let i = 0; i < RESOURCE_TYPES.length; i++) {
    const key = RESOURCE_TYPES[i];
    const meta = RESOURCE_META[key];
    const count = Number.isFinite(inv[key]) ? Math.max(0, Math.floor(inv[key])) : 0;
    const label = meta ? meta.label : key;
    const svg = RESOURCE_SVG_ICONS[key] || '';
    chunks.push(
      `<span class="res-hud-item" title="${label}: ${count}">${svg}<span class="res-hud-val">${count}</span></span>`
    );
  }
  if (carryStatus) {
    const tier =
      carryStatus.tier || (carryStatus.overencumbered ? 'overloaded' : 'comfort');
    if (tier === 'overloaded') {
      chunks.push(
        '<span class="res-hud-carry is-over" title="Rodzina jest przeciążona — wolniejszy marsz i szybsze zmęczenie">Przeciążeni</span>'
      );
    } else if (tier === 'heavy') {
      chunks.push(
        '<span class="res-hud-carry is-heavy" title="Ciężki plecak — lekko wolniejszy marsz">Ciężki plecak</span>'
      );
    }
  }
  return chunks.join('');
}

const STYLE_ID = 'camp-panel-styles';
const BACKDROP_ID = 'camp-panel-backdrop';

const TAB_LABELS = Object.freeze({
  family: 'Rodzina',
  rest: 'Postój',
  cook: 'Gotuj',
  tools: 'Światło',
  resources: 'Zasoby',
  chronicle: 'Kronika'
});
/** W wyglądzie „Przy rodzinie” zakładki są słowami pod postaciami, a `family` oznacza, że nic nie jest rozwinięte. */
const LOOK_TABS = Object.freeze({
  whisper: Object.freeze(['family', 'resources', 'chronicle']),
  pack: Object.freeze(['family', 'rest', 'resources', 'chronicle']),
  family: Object.freeze(['family', 'rest', 'cook', 'tools', 'resources', 'chronicle'])
});
/** Gdzie kreski dochodzą do podpisów, względem środka rodziny. */
const LABEL_ENDS = Object.freeze({ father: [-50, -32], mother: [0, -72], child: [50, -32] });
const CHRONICLE_LIMIT = 12;

const CARE = Object.freeze([
  Object.freeze({ kind: 'water', label: 'Pij', action: 'onQuickDrink' }),
  Object.freeze({ kind: 'food', label: 'Jedz', action: 'onQuickFeed' }),
  Object.freeze({ kind: 'meds', label: 'Leki', action: 'onUseMeds' })
]);

const { usual, cold, snowy } = NIGHT_REST.wood;
const NIGHT_NOTES = `Zwykła noc to ${usual} Opału, przy deszczu i wichurze ${cold}, na śniegu ${snowy}. Sen nie syci. Pory posiłków: ${MEALS.map((m) => `${m.name.toLowerCase()} ${m.from}-${m.to}`).join(', ')}.`;

const CARRY_LABELS = Object.freeze({ comfort: 'komfort', heavy: 'ciężki plecak', overloaded: 'przeciążeni' });

const PANEL_CSS = `
.res-hud-item { display: inline-flex; align-items: center; gap: 3px; font-family: monospace; font-size: 11px; font-weight: 700; color: #e8dec4; line-height: 1; }
.res-hud-svg { display: block; width: 12px; height: 12px; flex-shrink: 0; image-rendering: pixelated; }
.res-hud-svg.is-home { width: 14px; height: 14px; }
.res-hud-val { min-width: 1ch; }
.res-hud-carry { font-family: monospace; font-size: 10px; font-weight: 700; margin-left: 4px; }
.res-hud-carry.is-heavy { color: #c4b284; }
.res-hud-carry.is-over { color: #c99c57; }

#${BACKDROP_ID} { position: fixed; inset: 0; z-index: 60; display: flex; justify-content: flex-end; align-items: stretch; background: rgba(8, 7, 5, 0.54); opacity: 0; pointer-events: none; transition: opacity 180ms ease-out; font-family: monospace; color: #e8dec4; user-select: none; -webkit-user-select: none; }
#${BACKDROP_ID}.is-open { opacity: 1; pointer-events: auto; }
#${BACKDROP_ID} button { font-family: inherit; color: inherit; cursor: pointer; }
#${BACKDROP_ID} button:focus-visible { outline: 2px solid #b89a62; outline-offset: -2px; }
#${BACKDROP_ID} button:disabled { opacity: 0.42; cursor: not-allowed; }
#${BACKDROP_ID} .cp-panel { width: 380px; max-width: 100vw; height: 100%; background: rgba(20, 18, 14, 0.95); border-left: 1px solid rgba(196, 178, 132, 0.45); display: flex; flex-direction: column; box-sizing: border-box; transform: translateX(24px); transition: transform 180ms ease-out; padding-bottom: env(safe-area-inset-bottom, 0px); }
#${BACKDROP_ID}.is-open .cp-panel { transform: none; }
#${BACKDROP_ID} .cp-header { display: flex; align-items: stretch; border-bottom: 1px solid rgba(196, 178, 132, 0.28); }
#${BACKDROP_ID} .cp-tab { flex: 1; min-height: 48px; font-size: 14px; color: #a99d84; background: transparent; border: 0; border-bottom: 2px solid transparent; }
#${BACKDROP_ID} .cp-tab[hidden] { display: none; }
#${BACKDROP_ID} .cp-tab.is-active { color: #e8dec4; border-bottom-color: #b89a62; font-weight: 700; }
#${BACKDROP_ID} .cp-close { width: 48px; font-size: 18px; background: transparent; border: 0; border-left: 1px solid rgba(196, 178, 132, 0.28); }
#${BACKDROP_ID} .cp-feedback { display: none; padding: 7px 12px; font-size: 12px; line-height: 1.35; background: rgba(184, 154, 98, 0.14); border-bottom: 1px solid rgba(196, 178, 132, 0.3); }
#${BACKDROP_ID} .cp-feedback.is-visible { display: block; }
#${BACKDROP_ID} .cp-body { flex: 1 1 auto; overflow-y: auto; padding: 8px 12px 14px; overscroll-behavior: contain; }
#${BACKDROP_ID} .cp-status { display: flex; align-items: center; gap: 8px; min-height: 36px; font-size: 14px; }
#${BACKDROP_ID} .cp-status b { font-size: 16px; }
#${BACKDROP_ID} .cp-stock { display: flex; flex-wrap: wrap; gap: 4px 11px; padding: 2px 0 6px; }
#${BACKDROP_ID} .cp-section-title { font-size: 12px; color: #b89a62; margin: 9px 0 1px; }
#${BACKDROP_ID} .cp-row { display: flex; align-items: center; gap: 8px; min-height: 46px; border-top: 1px solid rgba(196, 178, 132, 0.14); }
#${BACKDROP_ID} .cp-row-main { flex: 1; min-width: 0; min-height: 44px; padding: 3px 0; text-align: left; background: transparent; border: 0; font-size: 14px; line-height: 1.25; }
#${BACKDROP_ID} .cp-detail { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 7px; font-size: 12px; color: #b3a78e; }
#${BACKDROP_ID} .cp-detail.is-warn { color: #eebf97; }
#${BACKDROP_ID} .cp-btn { width: 92px; min-height: 40px; flex: none; padding: 4px; font-size: 13px; background: rgba(196, 178, 132, 0.12); border: 1px solid rgba(196, 178, 132, 0.45); border-radius: 3px; }
#${BACKDROP_ID} .cp-btn:hover:not(:disabled) { background: rgba(196, 178, 132, 0.24); }
#${BACKDROP_ID} .cp-more { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 0 0 8px; font-size: 12px; line-height: 1.4; color: #b3a78e; }
#${BACKDROP_ID} .cp-more p { flex: 1 1 150px; margin: 0; }
#${BACKDROP_ID} .cp-recipes { padding-left: 12px; border-left: 2px solid rgba(196, 178, 132, 0.25); }
#${BACKDROP_ID} .cp-carry { min-height: 34px; display: flex; align-items: center; font-size: 13px; color: #b3a78e; }
#${BACKDROP_ID} .cp-carry.is-over { color: #eebf97; }
#${BACKDROP_ID} .cp-tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
#${BACKDROP_ID} .cp-tile { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 2px 7px; min-height: 54px; padding: 4px; background: rgba(30, 27, 21, 0.72); border: 1px solid rgba(196, 178, 132, 0.25); border-radius: 3px; font-size: 18px; font-weight: 700; }
#${BACKDROP_ID} .cp-tile small { flex-basis: 100%; font-size: 12px; font-weight: 400; color: #b3a78e; }
#${BACKDROP_ID} .cp-tile[aria-pressed="true"] { border: 2px solid #b89a62; }
#${BACKDROP_ID} .cp-tiles + .cp-more { min-height: 56px; padding: 8px 0; }
#${BACKDROP_ID} .cp-entry { padding: 5px 0; font-size: 12px; line-height: 1.4; border-top: 1px solid rgba(196, 178, 132, 0.14); }

@media (max-width: 767px) and (orientation: portrait) {
  #${BACKDROP_ID} { align-items: flex-end; }
  #${BACKDROP_ID} .cp-panel { width: 100%; height: 80%; border-left: 0; border-top: 1px solid rgba(196, 178, 132, 0.45); border-radius: 8px 8px 0 0; transform: translateY(24px); }
}
@media (prefers-reduced-motion: reduce) {
  #${BACKDROP_ID}, #${BACKDROP_ID} .cp-panel { transition: none; }
}
`;

function ensureStylesInjected() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = PANEL_CSS;
  document.head.appendChild(style);
}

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
 * Tworzy panel „Rodzina”: stan rodziny, postój, gotowanie, narzędzia, zapasy i Kronika.
 *
 * @param {object} [callbacks]
 * @returns {{ open, close, toggle, isOpen, render, setFeedback }}
 */
export function createCampPanelUI(callbacks = {}) {
  const cb = callbacks;
  let openState = false;
  let activeTab = 'family';
  let snapshot = {};
  let previousFocus = null;
  /** Klucz jedynego rozwiniętego wiersza, np. `child`, `cook`, `flashlight`. */
  let expanded = '';
  let openRecipe = '';
  let selectedResource = '';
  /** Element, do którego dopisują się kolejne wiersze. */
  let host = null;

  ensureStylesInjected();

  const backdrop = el('div');
  backdrop.id = BACKDROP_ID;
  backdrop.setAttribute('data-ui-hit', 'true');
  backdrop.setAttribute('aria-hidden', 'true');
  const panel = el('section', 'cp-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Rodzina');

  const header = el('div', 'cp-header');
  header.setAttribute('role', 'tablist');
  const tabButtons = new Map();
  for (const [id, label] of Object.entries(TAB_LABELS)) {
    const btn = button('cp-tab', label, `tab-${id}`, () => setTab(id));
    btn.setAttribute('role', 'tab');
    header.appendChild(btn);
    tabButtons.set(id, btn);
  }
  const closeBtn = button('cp-close', '×', 'close', () => close());
  closeBtn.setAttribute('aria-label', 'Zamknij panel');
  header.appendChild(closeBtn);

  const feedbackEl = el('div', 'cp-feedback');
  feedbackEl.setAttribute('role', 'status');
  const bodyEl = el('div', 'cp-body');
  panel.append(header, feedbackEl, bodyEl);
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

  function setTab(id) {
    if (id !== activeTab) {
      activeTab = id;
      expanded = id === 'cook' ? 'cook' : '';
      getScroller().scrollTop = 0;
    }
    renderBody();
  }

  const getScroller = () => bodyEl.querySelector('.cp-side') || bodyEl;

  /** Wiersz: nazwa i szczegół po lewej (dotknięcie rozwija `more`), najwyżej jeden przycisk po prawej. */
  function addRow({ parent = host, key, name, details = [], warn = false, action = null, more = null, isOpen = expanded === key, onToggle = null }) {
    const row = el('div', 'cp-row');
    const main = more
      ? button('cp-row-main', name, key, onToggle || (() => {
        expanded = expanded === key ? '' : key;
        renderBody();
      }))
      : el('div', 'cp-row-main');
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

  /** Premia z posiłku jest wspólna, więc ma jeden wiersz, a nie trzy. */
  function mealLine(state) {
    const text = describeMealBuff(state, snapshot.gameHours);
    return text && el('div', 'cp-detail cp-meal', `Cała rodzina: ${text}`);
  }

  function describePerson(state, inv, role) {
    const tags = getMemberQualitativeStatus(state, role);
    const careButton = ({ kind, label, action }) => actionButton(label, `${role}-${kind}`, (inv[kind] ?? 0) < 1, cb[action], role);
    // Przycisk obok imienia pokazuje się tylko wtedy, gdy osoba ma już taki status, np. „spragniony”
    const urgent = expanded === role ? null : CARE.find(({ kind }) => (inv[kind] ?? 0) > 0 && getNeedingMembers(state, kind).includes(role));
    return {
      key: role,
      name: ROLE_LABELS[role],
      details: [tags.join(', ')],
      warn: tags.some(isWarnTag),
      action: urgent ? careButton(urgent) : null,
      more: () => moreBox('', ...CARE.map(careButton))
    };
  }

  function renderPeople(state, inv) {
    const status = getFamilyStatus(state);
    const line = el('div', 'cp-status');
    line.append(el('b', '', status.word));
    if (status.cause) line.append(el('span', 'cp-detail is-warn', status.cause));
    host.append(line, stockLine(inv));
    const meal = mealLine(state);
    if (meal) host.append(meal);
    for (const role of FAMILY_ROLES) addRow(describePerson(state, inv, role));
  }

  /** Podpisy i czynności wokół postaci; rozwinięta czynność stoi z boku kadru. */
  function renderAround(state, inv) {
    const { points } = snapshot;
    const center = getLabelCenter(points);
    backdrop.style.setProperty('--fx', `${center.x}px`);
    backdrop.style.setProperty('--fy', `${center.y}px`);
    const around = el('div', 'cp-around');
    for (const role of FAMILY_ROLES) {
      const [dx, dy] = LABEL_ENDS[role];
      const from = { x: points[role].x - center.x, y: points[role].y - center.y - 8 };
      const line = el('div', 'cp-hair');
      line.style.width = `${Math.hypot(dx - from.x, dy - from.y)}px`;
      line.style.transform = `translate(${from.x}px, ${from.y}px) rotate(${Math.atan2(dy - from.y, dx - from.x)}rad)`;
      const label = el('div', `cp-label is-${role}`);
      addRow({ ...describePerson(state, inv, role), parent: label });
      around.append(line, label);
    }
    const hints = {
      rest: snapshot.isInterior ? 'z zapisem' : '1 h',
      cook: snapshot.isInterior ? '' : 'pod dachem',
      resources: `${formatKg(getCarryStatus(state, inv).weight, 0)} kg`
    };
    const acts = el('div', 'cp-acts');
    for (const id of LOOK_TABS.family.slice(1)) {
      const btn = button('cp-act', TAB_LABELS[id], `act-${id}`, () => setTab(activeTab === id ? 'family' : id));
      btn.appendChild(el('small', '', hints[id] || ''));
      btn.setAttribute('aria-pressed', String(activeTab === id));
      acts.appendChild(btn);
    }
    const foot = el('div', 'cp-foot');
    foot.append(stockLine(inv), el('div', '', snapshot.clockLabel), mealLine(state));
    around.append(acts, foot);
    bodyEl.appendChild(around);
  }

  /** Środek rodziny, odsunięty od brzegów na tyle, żeby podpisy się zmieściły. */
  function getLabelCenter(points) {
    const list = FAMILY_ROLES.map((role) => points[role]);
    const mid = (axis) => list.reduce((sum, p) => sum + p[axis], 0) / list.length;
    const clampTo = (value, min, max) => Math.round(Math.max(min, Math.min(max, value)));
    return {
      x: clampTo(mid('x'), 190, window.innerWidth - 190),
      y: clampTo(mid('y'), 130, window.innerHeight - 140)
    };
  }

  /** W domu z prądem nic nie kosztuje Opału. */
  const withPower = (cost) => (snapshot.powerHours > 0 ? withoutWood(cost) : cost);

  /** Widać go tylko wtedy, gdy jest pora na posiłek. */
  function renderMeal(state, inv) {
    const meal = getOpenMeal(state.meals, snapshot.gameHours);
    if (!meal) return;
    const cost = getMealCost(meal, snapshot.powerHours);
    const obstacle = getMealObstacle(inv, cost, snapshot.isInterior, snapshot.isDownpour);
    addRow({
      key: 'meal',
      name: meal.name,
      details: [obstacle || `${meal.hours * 60} min, cała rodzina`, costNode(cost)],
      warn: Boolean(obstacle),
      action: actionButton('Jedzcie', 'eat-together', obstacle, cb.onEatTogether),
      more: () => moreBox(meal.desc)
    });
  }

  function renderRest(state, inv) {
    host.appendChild(el('div', 'cp-section-title', 'Postój'));
    renderMeal(state, inv);
    if (!snapshot.isInterior) {
      const obstacle = getRoadStopObstacle(inv, snapshot.isDownpour);
      addRow({
        key: 'road',
        name: 'Postój w drodze',
        details: obstacle ? [obstacle] : ['1 h, bez zapisu', costNode({ water: 1 })],
        warn: Boolean(obstacle),
        action: actionButton('Odpocznij', 'rest-short', obstacle, cb.onRest, 'short'),
        more: () => moreBox('Nocleg i zapis gry są możliwe tylko pod dachem: w domu, szopie albo stodole.')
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
    const wood = getNightWood(snapshot.nightKind, snapshot.powerHours);
    addRow({
      key: 'short',
      name: 'Odpoczynek',
      details: ['2 h, zapis gry', costNode({ water: 1 })],
      action: actionButton('Odpocznij', 'rest-short', !canPay(inv, { water: 1 }), cb.onRest, 'short')
    });
    addRow({
      key: 'night',
      name: 'Ciepła noc',
      details: [`${NIGHT_REST.hours} h, zapis gry`, wood ? costNode({ wood }) : 'prąd wystarczy'],
      action: actionButton('Śpijcie', 'rest-night', !canPay(inv, { wood }), cb.onRest, 'night'),
      more: () => moreBox(NIGHT_NOTES)
    });
    if (wood) {
      addRow({
        key: 'cold',
        name: 'Zimna noc',
        details: [`${NIGHT_REST.hours} h, zapis gry, zmarzniecie`],
        warn: true,
        action: actionButton('Śpijcie', 'rest-cold', false, cb.onRest, 'cold'),
        more: () => moreBox('Bez ognia. Odzyskacie połowę sił, rany i zdrowie się nie poprawią.')
      });
    }
  }

  function renderCooking(state, inv) {
    const { mother } = state.members;
    const unwell = mother.health < 25 || mother.illness.stage === 'acute';
    const obstacle = !snapshot.isInterior ? 'tylko pod dachem' : unwell ? 'Matka jest zbyt słaba' : '';
    addRow({
      key: 'cook',
      name: 'Gotowanie Matki',
      details: [obstacle || 'posiłek, odpoczynek i zapis gry'],
      action: button('cp-btn', expanded === 'cook' ? 'Zwiń' : 'Przepisy', 'cook-toggle', () => {
        expanded = expanded === 'cook' ? '' : 'cook';
        renderBody();
      }),
      more: () => {
        const list = el('div', 'cp-recipes');
        for (const recipe of COOK_RECIPES) {
          addRow({
            parent: list,
            key: recipe.id,
            name: recipe.name,
            details: [`${String(recipe.hours).replace('.', ',')} h`, costNode(withPower(recipe.cost))],
            action: actionButton('Ugotuj', `cook-${recipe.id}`, obstacle || !canPay(inv, withPower(recipe.cost)), cb.onCook, recipe.id),
            more: () => moreBox(recipe.desc),
            isOpen: openRecipe === recipe.id,
            onToggle: () => {
              openRecipe = openRecipe === recipe.id ? '' : recipe.id;
              renderBody();
            }
          });
        }
        return list;
      }
    });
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
    host.appendChild(el('div', 'cp-section-title', 'Ojciec'));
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
      details: torch.active ? ['płonie'] : ['zgaszona', costNode({ wood: 1 })],
      action: torch.active ? null : actionButton('Rozpal', 'torch-light', (inv.wood ?? 0) < 1, cb.onIgniteTorch),
      more: () => moreBox('Świeci dookoła i grzeje przez 1,5 h, ale gaśnie w ulewie.')
    });
  }

  function renderResources(state, inv) {
    const carry = getCarryStatus(state, inv);
    host.appendChild(el('div', carry.tier === 'overloaded' ? 'cp-carry is-over' : 'cp-carry',
      `${formatKg(carry.weight, 1)} / ${formatKg(carry.capacity, 0)} kg, ${CARRY_LABELS[carry.tier]}${carry.tier === 'overloaded' ? '. Trzeba coś zostawić.' : ''}`));

    const grid = el('div', 'cp-tiles');
    for (const key of RESOURCE_TYPES) {
      const tile = button('cp-tile', '', `res-${key}`, () => {
        selectedResource = selectedResource === key ? '' : key;
        renderBody();
      });
      tile.innerHTML = `${RESOURCE_SVG_ICONS[key]}<span>${Math.floor(inv[key] ?? 0)}</span><small>${RESOURCE_META[key].label}</small>`;
      tile.setAttribute('aria-pressed', String(selectedResource === key));
      grid.appendChild(tile);
    }
    host.appendChild(grid);
    if (selectedResource) {
      const key = selectedResource;
      host.appendChild(moreBox(
        `${RESOURCE_META[key].desc} Sztuka waży ${formatKg(RESOURCE_WEIGHTS[key], 2)} kg.`,
        actionButton('Zostaw 1', 'drop', (inv[key] ?? 0) < 1, cb.onDropResource, key)
      ));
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
    const { scrollTop } = getScroller();
    bodyEl.textContent = '';
    const { look } = snapshot;
    if (!LOOK_TABS[look].includes(activeTab)) activeTab = 'family';
    for (const [id, btn] of tabButtons) {
      btn.hidden = !LOOK_TABS[look].includes(id);
      btn.classList.toggle('is-active', id === activeTab);
      btn.setAttribute('aria-selected', String(id === activeTab));
    }
    host = bodyEl;
    const cooking = () => {
      renderCooking(state, inv);
      if (snapshot.isSnowy) renderSnowWater(inv);
    };
    const sections = {
      rest: () => {
        renderRest(state, inv);
        if (look === 'pack') cooking();
      },
      cook: cooking,
      tools: () => renderTools(state, inv),
      resources: () => renderResources(state, inv),
      chronicle: renderChronicle
    };
    if (look === 'family') {
      renderAround(state, inv);
      if (activeTab !== 'family') {
        host = el('div', 'cp-side');
        bodyEl.appendChild(host);
        sections[activeTab]();
      }
    } else if (activeTab === 'family') {
      renderPeople(state, inv);
      if (look === 'whisper') {
        renderRest(state, inv);
        cooking();
      }
      renderTools(state, inv);
    } else {
      sections[activeTab]();
    }
    getScroller().scrollTop = scrollTop;
    if (focusKey) {
      const again = panel.querySelector(`[data-key="${focusKey}"]:not(:disabled)`) || getTabButton();
      again.focus({ preventScroll: true });
    }
  }

  /** Przycisk bieżącej zakładki; wokół rodziny jest nim słowo pod postaciami albo podpis Ojca. */
  const getTabButton = () => (snapshot.look === 'family'
    ? bodyEl.querySelector(activeTab === 'family' ? '[data-key="father"]' : `[data-key="act-${activeTab}"]`)
    : tabButtons.get(activeTab));

  function open(tab) {
    if (!openState) {
      previousFocus = document.activeElement;
      openState = true;
      backdrop.classList.add('is-open');
      backdrop.setAttribute('aria-hidden', 'false');
    }
    setTab(tabButtons.has(tab) ? tab : 'family');
    getTabButton().focus({ focusVisible: false });
  }

  function close() {
    if (!openState) return;
    openState = false;
    expanded = '';
    selectedResource = '';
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
      close();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const ids = LOOK_TABS[snapshot.look];
      setTab(ids[(ids.indexOf(activeTab) + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length]);
      getTabButton().focus();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const list = [getTabButton(), ...bodyEl.querySelectorAll('button:not(:disabled)')];
      const at = list.indexOf(document.activeElement);
      list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus();
    }
  });

  return {
    open,
    close,
    toggle: (tab) => (openState ? close() : open(tab)),
    isOpen: () => openState,
    render(next) {
      snapshot = next;
      if (openState) renderBody();
    },
    setFeedback
  };
}
