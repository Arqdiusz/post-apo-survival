// ui.js — minimalistyczny, responsywny panel postoju/plecaka ([Tab] / przycisk Plecak)
// zgodny z docs/UI_CONTROLS_SPEC.md (§4–5) oraz STYLE_GUIDE.md.
// Warstwa View/DOM: brak zależności od fizyki świata i Canvasa; import bezpieczny w Node.js.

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
  getMemberQualitativeStatus,
  getCarryStatus,
  getNeedingMembers,
  canAffordRecipe,
  getFlashlightQualitativeLabel,
  getRoadStopObstacle
} from './familyNeeds.js';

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

const TABS = Object.freeze([
  Object.freeze({ id: 'family', label: 'Rodzina' }),
  Object.freeze({ id: 'camp', label: 'Postój' }),
  Object.freeze({ id: 'resources', label: 'Zasoby' }),
  Object.freeze({ id: 'chronicle', label: 'Kronika' })
]);

const SPEAKER_LABELS = Object.freeze({
  father: 'Ojciec',
  mother: 'Matka',
  child: 'Dziecko'
});

const PANEL_CSS = `
#${BACKDROP_ID} {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  justify-content: flex-end;
  align-items: stretch;
  background: rgba(8, 7, 5, 0.54);
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms ease-out;
  font-family: monospace;
  color: #e8dec4;
  user-select: none;
  -webkit-user-select: none;
}

#${BACKDROP_ID}.is-open {
  opacity: 1;
  pointer-events: auto;
}

#${BACKDROP_ID} .cp-panel {
  width: 360px;
  max-width: 100vw;
  height: 100%;
  background: rgba(20, 18, 14, 0.95);
  border-left: 1px solid rgba(196, 178, 132, 0.45);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  transform: translateX(24px);
  transition: transform 180ms ease-out;
  will-change: transform;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

#${BACKDROP_ID}.is-open .cp-panel {
  transform: translateX(0);
}

#${BACKDROP_ID} .cp-handle {
  display: none;
}

#${BACKDROP_ID} .cp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px 8px;
  border-bottom: 1px solid rgba(196, 178, 132, 0.25);
}

#${BACKDROP_ID} .cp-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

#${BACKDROP_ID} .cp-title {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #e8dec4;
}

#${BACKDROP_ID} .cp-subtitle {
  font-size: 11px;
  color: #a99d84;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

#${BACKDROP_ID} .cp-close {
  min-width: 44px;
  min-height: 44px;
  background: rgba(196, 178, 132, 0.08);
  border: 1px solid rgba(196, 178, 132, 0.42);
  color: #e8dec4;
  font-family: monospace;
  font-size: 15px;
  cursor: pointer;
  border-radius: 3px;
}

#${BACKDROP_ID} .cp-close:hover,
#${BACKDROP_ID} .cp-close:focus-visible {
  background: rgba(196, 178, 132, 0.18);
  outline: none;
}

#${BACKDROP_ID} .cp-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  border-bottom: 1px solid rgba(196, 178, 132, 0.28);
  background: rgba(12, 11, 9, 0.55);
}

#${BACKDROP_ID} .cp-tab {
  min-height: 44px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: #a99d84;
  font-family: monospace;
  font-size: 11px;
  letter-spacing: 0.03em;
  cursor: pointer;
  padding: 6px 4px;
}

#${BACKDROP_ID} .cp-tab.is-active {
  color: #e8dec4;
  border-bottom-color: #c4b284;
  background: rgba(196, 178, 132, 0.10);
  font-weight: 700;
}

#${BACKDROP_ID} .cp-tab:focus-visible {
  outline: 1px solid #c4b284;
  outline-offset: -2px;
}

.res-hud-item {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-family: monospace;
  font-size: 11px;
  font-weight: 700;
  color: #e8dec4;
  line-height: 1;
}

.res-hud-svg {
  display: block;
  width: 12px;
  height: 12px;
  flex-shrink: 0;
  image-rendering: pixelated;
}

.res-hud-val {
  min-width: 1ch;
}

.res-hud-carry.is-over {
  font-family: monospace;
  font-size: 10px;
  font-weight: 700;
  color: #c99c57;
  margin-left: 4px;
}

.res-hud-carry.is-heavy {
  font-family: monospace;
  font-size: 10px;
  font-weight: 700;
  color: #c4b284;
  margin-left: 4px;
}

#${BACKDROP_ID} .cp-res-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 10px;
  padding: 6px 14px;
  background: rgba(12, 11, 9, 0.72);
  border-bottom: 1px solid rgba(196, 178, 132, 0.25);
}

#${BACKDROP_ID} .cp-res-strip-items {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
}

#${BACKDROP_ID} .cp-carry-badge {
  font-size: 10px;
  color: #a99d84;
  white-space: nowrap;
}

#${BACKDROP_ID} .cp-carry-badge.is-heavy {
  color: #d4be8e;
  font-weight: 700;
}

#${BACKDROP_ID} .cp-carry-badge.is-over {
  color: #c99c57;
  font-weight: 700;
}

#${BACKDROP_ID} .cp-target-picker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 7px 9px;
  background: rgba(196, 178, 132, 0.08);
  border: 1px solid rgba(196, 178, 132, 0.34);
  border-radius: 3px;
}

#${BACKDROP_ID} .cp-target-label {
  font-size: 11px;
  color: #c4b284;
  margin-right: 2px;
}

#${BACKDROP_ID} .cp-target-btn {
  min-height: 32px;
  padding: 4px 8px;
  background: rgba(196, 178, 132, 0.14);
  border: 1px solid rgba(196, 178, 132, 0.45);
  color: #e8dec4;
  font-family: monospace;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  border-radius: 3px;
}

#${BACKDROP_ID} .cp-target-btn:hover,
#${BACKDROP_ID} .cp-target-btn:focus-visible {
  background: rgba(196, 178, 132, 0.26);
  outline: none;
}

#${BACKDROP_ID} .cp-back-btn {
  align-self: flex-start;
  min-height: 36px;
  padding: 6px 10px;
  background: rgba(196, 178, 132, 0.09);
  border: 1px solid rgba(196, 178, 132, 0.4);
  color: #e8dec4;
  font-family: monospace;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  border-radius: 3px;
}

#${BACKDROP_ID} .cp-back-btn:hover,
#${BACKDROP_ID} .cp-back-btn:focus-visible {
  background: rgba(196, 178, 132, 0.2);
  outline: none;
}

#${BACKDROP_ID} .cp-axe-subtle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  background: rgba(30, 27, 21, 0.48);
  border: 1px solid rgba(196, 178, 132, 0.18);
  border-radius: 3px;
  font-size: 11px;
  color: #a99d84;
}

#${BACKDROP_ID} .cp-feedback {
  display: none;
  padding: 8px 14px;
  font-size: 11px;
  line-height: 1.35;
  color: #e8dec4;
  background: rgba(184, 154, 98, 0.14);
  border-bottom: 1px solid rgba(196, 178, 132, 0.30);
}

#${BACKDROP_ID} .cp-feedback.is-visible {
  display: block;
}

#${BACKDROP_ID} .cp-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 12px 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overscroll-behavior: contain;
}

#${BACKDROP_ID} .cp-section-title {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #c4b284;
  margin: 4px 0 2px;
}

#${BACKDROP_ID} .cp-card {
  background: rgba(30, 27, 21, 0.72);
  border: 1px solid rgba(196, 178, 132, 0.25);
  border-radius: 3px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

#${BACKDROP_ID} .cp-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

#${BACKDROP_ID} .cp-member-name {
  font-size: 12px;
  font-weight: 700;
  color: #e8dec4;
}

#${BACKDROP_ID} .cp-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

#${BACKDROP_ID} .cp-tag {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 2px;
  border: 1px solid rgba(196, 178, 132, 0.28);
  background: rgba(196, 178, 132, 0.08);
  color: #dfd3b5;
}

#${BACKDROP_ID} .cp-tag.is-warn {
  border-color: rgba(196, 132, 84, 0.55);
  background: rgba(168, 92, 52, 0.18);
  color: #f0d0b4;
}

#${BACKDROP_ID} .cp-actions-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

#${BACKDROP_ID} .cp-btn {
  min-height: 44px;
  padding: 8px 10px;
  background: rgba(196, 178, 132, 0.12);
  border: 1px solid rgba(196, 178, 132, 0.45);
  color: #e8dec4;
  font-family: monospace;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  border-radius: 3px;
  text-align: center;
}

#${BACKDROP_ID} .cp-btn:hover:not(:disabled),
#${BACKDROP_ID} .cp-btn:focus-visible:not(:disabled) {
  background: rgba(196, 178, 132, 0.24);
  outline: none;
}

#${BACKDROP_ID} .cp-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

#${BACKDROP_ID} .cp-note {
  font-size: 11px;
  line-height: 1.4;
  color: #c4b284;
  padding: 8px 10px;
  background: rgba(196, 178, 132, 0.07);
  border: 1px dashed rgba(196, 178, 132, 0.32);
  border-radius: 3px;
}

#${BACKDROP_ID} .cp-muted {
  font-size: 11px;
  line-height: 1.38;
  color: #a99d84;
}

#${BACKDROP_ID} .cp-cost {
  font-size: 11px;
  color: #c4b284;
}

#${BACKDROP_ID} .cp-res-count {
  font-size: 14px;
  font-weight: 700;
  color: #e8dec4;
}

#${BACKDROP_ID} .cp-carry-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 8px;
  padding: 8px 10px;
  background: rgba(30, 27, 21, 0.82);
  border: 1px solid rgba(196, 178, 132, 0.28);
  border-radius: 3px;
}

#${BACKDROP_ID} .cp-carry-text {
  font-size: 12px;
  font-weight: 700;
  color: #e8dec4;
}

#${BACKDROP_ID} .cp-carry-comfort {
  font-size: 11px;
  font-weight: 700;
  color: #a99d84;
  padding: 2px 6px;
  border-radius: 2px;
  border: 1px solid rgba(196, 178, 132, 0.28);
  background: rgba(196, 178, 132, 0.08);
}

#${BACKDROP_ID} .cp-carry-heavy {
  font-size: 11px;
  font-weight: 700;
  color: #d9c28c;
  padding: 2px 6px;
  border-radius: 2px;
  border: 1px solid rgba(217, 194, 140, 0.45);
  background: rgba(217, 194, 140, 0.12);
}

#${BACKDROP_ID} .cp-carry-over {
  font-size: 11px;
  font-weight: 700;
  color: #c99c57;
  padding: 2px 6px;
  border-radius: 2px;
  border: 1px solid rgba(201, 156, 87, 0.55);
  background: rgba(201, 156, 87, 0.14);
}

#${BACKDROP_ID} .cp-light-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

#${BACKDROP_ID} .cp-torch-lit {
  font-size: 11px;
  font-weight: 700;
  color: #d9a85b;
  padding: 7px 9px;
  border-radius: 3px;
  border: 1px solid rgba(217, 168, 91, 0.48);
  background: rgba(217, 168, 91, 0.12);
  text-align: center;
}

#${BACKDROP_ID} .cp-res-name-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

#${BACKDROP_ID} .cp-res-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

#${BACKDROP_ID} .cp-res-stats {
  font-size: 12px;
  font-weight: 700;
  color: #e8dec4;
  white-space: nowrap;
}

#${BACKDROP_ID} .cp-res-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 2px;
}

#${BACKDROP_ID} .cp-drop-btn {
  min-height: 30px;
  padding: 4px 8px;
  background: rgba(196, 178, 132, 0.10);
  border: 1px solid rgba(196, 178, 132, 0.40);
  color: #e8dec4;
  font-family: monospace;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  border-radius: 3px;
  white-space: nowrap;
}

#${BACKDROP_ID} .cp-drop-btn:hover:not(:disabled),
#${BACKDROP_ID} .cp-drop-btn:focus-visible:not(:disabled) {
  background: rgba(196, 178, 132, 0.24);
  outline: none;
}

#${BACKDROP_ID} .cp-drop-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

#${BACKDROP_ID} .cp-chronicle-item {
  border-left: 2px solid rgba(196, 178, 132, 0.45);
  padding: 6px 8px;
  background: rgba(30, 27, 21, 0.60);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

#${BACKDROP_ID} .cp-chronicle-speaker {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #c4b284;
}

#${BACKDROP_ID} .cp-chronicle-text {
  font-size: 11px;
  line-height: 1.4;
  color: #e8dec4;
}

@media (max-width: 767px) {
  #${BACKDROP_ID} {
    align-items: flex-end;
    justify-content: center;
  }

  #${BACKDROP_ID} .cp-panel {
    width: 100%;
    height: 72%;
    max-height: 72dvh;
    border-left: 0;
    border-top: 1px solid rgba(196, 178, 132, 0.45);
    border-radius: 8px 8px 0 0;
    transform: translateY(24px);
  }

  #${BACKDROP_ID}.is-open .cp-panel {
    transform: translateY(0);
  }

  #${BACKDROP_ID} .cp-handle {
    display: block;
    width: 40px;
    height: 4px;
    border-radius: 2px;
    background: rgba(196, 178, 132, 0.42);
    margin: 8px auto 2px;
    flex-shrink: 0;
  }

  #${BACKDROP_ID} .cp-btn,
  #${BACKDROP_ID} .cp-tab,
  #${BACKDROP_ID} .cp-close {
    min-height: 48px;
  }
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

function formatRecipeCost(cost) {
  if (!cost) return '';
  const parts = [];
  if (cost.food) parts.push(`${cost.food} Jedz`);
  if (cost.water) parts.push(`${cost.water} Woda`);
  if (cost.wood) parts.push(`${cost.wood} Opał`);
  if (cost.meds) parts.push(`${cost.meds} Leki`);
  if (cost.parts) parts.push(`${cost.parts} Części`);
  return parts.join(' · ');
}

function getChronicleSpeakerLabel(entry) {
  if (!entry || typeof entry !== 'object') return 'Zdarzenie';
  if (entry.speakerRole && SPEAKER_LABELS[entry.speakerRole]) {
    return SPEAKER_LABELS[entry.speakerRole];
  }
  return 'Zdarzenie';
}

/**
 * Tworzy minimalistyczny, responsywny panel postoju/plecaka ([Tab] / przycisk Plecak)
 * z 4 zakładkami: Rodzina, Postój, Zasoby, Kronika.
 *
 * @param {object} [callbacks]
 * @returns {{ open, close, toggle, isOpen, getActiveTab, render, setFeedback, destroy }}
 */
export function createCampPanelUI(callbacks = {}) {
  const cb = callbacks && typeof callbacks === 'object' ? callbacks : {};

  let openState = false;
  let activeTab = 'family';
  let lastSnapshot = null;
  let feedbackText = '';
  let previousFocus = null;
  let pendingCareKind = null;
  let campSubView = 'main';

  if (typeof document === 'undefined') {
    // Bezpieczny stub dla środowisk bez DOM (np. testy jednostkowe w Node.js)
    return {
      open(tab) {
        if (tab && TABS.some((t) => t.id === tab)) activeTab = tab;
        openState = true;
      },
      close() {
        openState = false;
      },
      toggle(tab) {
        if (openState) this.close();
        else this.open(tab);
      },
      isOpen() {
        return openState;
      },
      getActiveTab() {
        return activeTab;
      },
      render(snapshot) {
        lastSnapshot = snapshot || null;
      },
      setFeedback(msg) {
        feedbackText = String(msg || '');
      },
      destroy() {
        openState = false;
      }
    };
  }

  ensureStylesInjected();

  // Usuń ewentualny poprzedni egzemplarz o tym samym ID
  const existing = document.getElementById(BACKDROP_ID);
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }

  const backdrop = document.createElement('div');
  backdrop.id = BACKDROP_ID;
  backdrop.setAttribute('data-ui-hit', 'true');
  backdrop.setAttribute('aria-hidden', 'true');

  const panel = el('section', 'cp-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Panel postoju i plecaka');
  panel.setAttribute('data-ui-hit', 'true');

  const handle = el('div', 'cp-handle');
  panel.appendChild(handle);

  // Nagłówek
  const header = el('div', 'cp-header');
  const titleWrap = el('div', 'cp-title-wrap');
  const titleEl = el('div', 'cp-title', 'Postój i Plecak');
  const subtitleEl = el('div', 'cp-subtitle', 'W drodze');
  titleWrap.appendChild(titleEl);
  titleWrap.appendChild(subtitleEl);

  const closeBtn = el('button', 'cp-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Zamknij panel');
  closeBtn.setAttribute('data-ui-hit', 'true');

  header.appendChild(titleWrap);
  header.appendChild(closeBtn);
  panel.appendChild(header);

  // Zawsze widoczny pasek zasobów (ikony SVG 12×12 + liczby) oraz status udźwigu
  const resStripEl = el('div', 'cp-res-strip');
  const resStripItemsEl = el('div', 'cp-res-strip-items');
  const resStripCarryEl = el('span', 'cp-carry-badge', 'Udźwig: OK');
  resStripEl.appendChild(resStripItemsEl);
  resStripEl.appendChild(resStripCarryEl);
  panel.appendChild(resStripEl);

  // Zakładki
  const tabsBar = el('div', 'cp-tabs');
  tabsBar.setAttribute('role', 'tablist');
  const tabButtons = new Map();

  for (let i = 0; i < TABS.length; i++) {
    const t = TABS[i];
    const btn = el('button', 'cp-tab', t.label);
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('data-tab', t.id);
    btn.setAttribute('data-ui-hit', 'true');
    btn.setAttribute('aria-selected', t.id === activeTab ? 'true' : 'false');
    if (t.id === activeTab) btn.classList.add('is-active');
    btn.addEventListener('click', () => {
      setTab(t.id);
    });
    tabsBar.appendChild(btn);
    tabButtons.set(t.id, btn);
  }
  panel.appendChild(tabsBar);

  // Krótka linia informacji zwrotnej po akcji
  const feedbackEl = el('div', 'cp-feedback');
  feedbackEl.setAttribute('role', 'status');
  feedbackEl.setAttribute('aria-live', 'polite');
  panel.appendChild(feedbackEl);

  // Ciało panelu
  const bodyEl = el('div', 'cp-body');
  panel.appendChild(bodyEl);

  backdrop.appendChild(panel);
  document.body.appendChild(backdrop);

  function setFeedback(msg) {
    feedbackText = typeof msg === 'string' ? msg.trim() : '';
    feedbackEl.textContent = feedbackText;
    feedbackEl.classList.toggle('is-visible', Boolean(feedbackText));
  }

  function invokeAction(fn, ...args) {
    if (typeof fn !== 'function') return;
    const res = fn(...args);
    if (res && typeof res.message === 'string' && res.message.trim()) {
      setFeedback(res.message);
    }
  }

  function setTab(nextTab) {
    if (!TABS.some((t) => t.id === nextTab)) return;
    activeTab = nextTab;
    pendingCareKind = null;
    campSubView = 'main';
    for (const [id, btn] of tabButtons.entries()) {
      const active = id === activeTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    if (lastSnapshot) {
      renderBody(lastSnapshot);
    }
  }

  function getCareTargetHint(survivalState, role, kind) {
    const m = survivalState?.members?.[role];
    if (!m) return '';
    const isFem = role === 'mother';
    const isNeut = role === 'child';
    const form = (male, fem, neut) => (isFem ? fem : (isNeut ? neut : male));

    if (kind === 'food') {
      if (m.food < 25) return form('bardzo głodny', 'bardzo głodna', 'bardzo głodne');
      return form('głodny', 'głodna', 'głodne');
    }
    if (kind === 'water') {
      if (m.water < 25) return form('odwodniony', 'odwodniona', 'odwodnione');
      return form('spragniony', 'spragniona', 'spragnione');
    }
    if (kind === 'meds') {
      const stage = m.illness?.stage || 'healthy';
      if (stage === 'acute') return isNeut ? 'gorączka' : form('chory', 'chora', 'chore');
      if (stage === 'prodrome') return form('podziębiony', 'podziębiona', 'zakatarzone');
      if (stage === 'recovery') return 'wraca do sił';
      return form('osłabiony', 'osłabiona', 'osłabione');
    }
    return '';
  }

  function handleCareButtonClick(survivalState, kind, actionFn) {
    const needing = getNeedingMembers(survivalState, kind);
    if (needing.length <= 1) {
      pendingCareKind = null;
      invokeAction(actionFn, needing.length === 1 ? needing[0] : null);
      return;
    }
    pendingCareKind = pendingCareKind === kind ? null : kind;
    if (lastSnapshot) {
      renderBody(lastSnapshot);
    }
  }

  function renderFamilyTab(snapshot) {
    const survivalState = snapshot.survivalState;
    const inv = snapshot.inventory || {};

    bodyEl.appendChild(el('div', 'cp-section-title', 'Stan rodziny'));

    for (let i = 0; i < FAMILY_ROLES.length; i++) {
      const role = FAMILY_ROLES[i];
      const card = el('div', 'cp-card');
      card.appendChild(el('div', 'cp-member-name', ROLE_LABELS[role]));

      const tagsWrap = el('div', 'cp-tags');
      const tags = survivalState
        ? getMemberQualitativeStatus(survivalState, role)
        : ['w formie'];
      for (let j = 0; j < tags.length; j++) {
        const tagText = tags[j];
        const tagEl = el('span', isWarnTag(tagText) ? 'cp-tag is-warn' : 'cp-tag', tagText);
        tagsWrap.appendChild(tagEl);
      }
      card.appendChild(tagsWrap);
      bodyEl.appendChild(card);
    }

    bodyEl.appendChild(el('div', 'cp-section-title', 'Szybka opieka'));
    const actionsRow = el('div', 'cp-actions-row');

    const feedBtn = el('button', 'cp-btn', 'Jedz (-1)');
    feedBtn.type = 'button';
    feedBtn.setAttribute('data-ui-hit', 'true');
    feedBtn.disabled = (inv.food ?? 0) < 1;
    feedBtn.addEventListener('click', () => handleCareButtonClick(survivalState, 'food', cb.onQuickFeed));

    const drinkBtn = el('button', 'cp-btn', 'Pij (-1)');
    drinkBtn.type = 'button';
    drinkBtn.setAttribute('data-ui-hit', 'true');
    drinkBtn.disabled = (inv.water ?? 0) < 1;
    drinkBtn.addEventListener('click', () => handleCareButtonClick(survivalState, 'water', cb.onQuickDrink));

    const medsBtn = el('button', 'cp-btn', 'Leki (-1)');
    medsBtn.type = 'button';
    medsBtn.setAttribute('data-ui-hit', 'true');
    medsBtn.disabled = (inv.meds ?? 0) < 1;
    medsBtn.addEventListener('click', () => handleCareButtonClick(survivalState, 'meds', cb.onUseMeds));

    actionsRow.appendChild(feedBtn);
    actionsRow.appendChild(drinkBtn);
    actionsRow.appendChild(medsBtn);
    bodyEl.appendChild(actionsRow);

    if (pendingCareKind) {
      const resourceKey = pendingCareKind;
      const hasStock = (inv[resourceKey] ?? 0) >= 1;
      const needing = hasStock ? getNeedingMembers(survivalState, pendingCareKind) : [];
      if (needing.length >= 2) {
        const picker = el('div', 'cp-target-picker');
        picker.appendChild(el('span', 'cp-target-label', 'Komu dać?'));
        const actionFn =
          pendingCareKind === 'food'
            ? cb.onQuickFeed
            : (pendingCareKind === 'water' ? cb.onQuickDrink : cb.onUseMeds);

        for (let i = 0; i < needing.length; i++) {
          const role = needing[i];
          const hint = getCareTargetHint(survivalState, role, pendingCareKind);
          const label = hint ? `${ROLE_LABELS[role]} (${hint})` : ROLE_LABELS[role];
          const targetBtn = el('button', 'cp-target-btn', label);
          targetBtn.type = 'button';
          targetBtn.setAttribute('data-ui-hit', 'true');
          targetBtn.addEventListener('click', () => {
            pendingCareKind = null;
            invokeAction(actionFn, role);
          });
          picker.appendChild(targetBtn);
        }
        bodyEl.appendChild(picker);
      } else {
        pendingCareKind = null;
      }
    }
  }

  function renderCampCookingSubView(snapshot) {
    const survivalState = snapshot.survivalState;
    const inv = snapshot.inventory || {};
    const isInterior = Boolean(snapshot.isInterior);

    const backBtn = el('button', 'cp-back-btn', '← Wróć do Postoju');
    backBtn.type = 'button';
    backBtn.setAttribute('data-ui-hit', 'true');
    backBtn.addEventListener('click', () => {
      campSubView = 'main';
      if (lastSnapshot) renderBody(lastSnapshot);
    });
    bodyEl.appendChild(backBtn);

    bodyEl.appendChild(el('div', 'cp-section-title', 'Przepisy gotowania Matki'));
    if (!isInterior) {
      bodyEl.appendChild(el('div', 'cp-note', 'Wejdź pod dach, aby gotować.'));
    }

    const motherUnwell = Boolean(
      survivalState?.members?.mother &&
        (survivalState.members.mother.health < 25 ||
          survivalState.members.mother.illness?.stage === 'acute')
    );

    for (let i = 0; i < COOK_RECIPES.length; i++) {
      const recipe = COOK_RECIPES[i];
      const card = el('div', 'cp-card');

      const topRow = el('div', 'cp-row');
      topRow.appendChild(el('div', 'cp-member-name', recipe.name));
      topRow.appendChild(el('span', 'cp-muted', `${recipe.timeMin} min`));
      card.appendChild(topRow);

      card.appendChild(el('div', 'cp-cost', `Koszt: ${formatRecipeCost(recipe.cost)}`));
      if (recipe.desc) {
        card.appendChild(el('div', 'cp-muted', recipe.desc));
      }

      const cookBtn = el('button', 'cp-btn', 'Ugotuj dla rodziny');
      cookBtn.type = 'button';
      cookBtn.setAttribute('data-ui-hit', 'true');
      cookBtn.disabled = !isInterior || motherUnwell || !canAffordRecipe(inv, recipe);
      cookBtn.addEventListener('click', () => invokeAction(cb.onCook, recipe.id));
      card.appendChild(cookBtn);

      bodyEl.appendChild(card);
    }
  }

  function renderCampTab(snapshot) {
    if (campSubView === 'cooking') {
      renderCampCookingSubView(snapshot);
      return;
    }

    const survivalState = snapshot.survivalState;
    const inv = snapshot.inventory || {};
    const isInterior = Boolean(snapshot.isInterior);

    // 1. Gotowanie Matki — skrót do dedykowanego pod-ekranu 4 przepisów
    bodyEl.appendChild(el('div', 'cp-section-title', 'Gotowanie Matki'));
    const cookCard = el('div', 'cp-card');
    cookCard.appendChild(
      el(
        'div',
        'cp-muted',
        isInterior
          ? 'Ciepłe posiłki dla całej rodziny (wymagają opału i schronienia).'
          : 'Gotować można tylko pod dachem: w domu, szopie albo stodole.'
      )
    );
    const openRecipesBtn = el('button', 'cp-btn', 'Otwórz przepisy gotowania →');
    openRecipesBtn.type = 'button';
    openRecipesBtn.setAttribute('data-ui-hit', 'true');
    openRecipesBtn.addEventListener('click', () => {
      campSubView = 'cooking';
      if (lastSnapshot) renderBody(lastSnapshot);
    });
    cookCard.appendChild(openRecipesBtn);
    bodyEl.appendChild(cookCard);

    // 2. Odpoczynek: pod dachem z zapisem, w drodze tylko krótki postój
    bodyEl.appendChild(el('div', 'cp-section-title', isInterior ? 'Odpoczynek pod dachem' : 'Postój w drodze'));
    const restCard = el('div', 'cp-card');
    const stopObstacle = isInterior ? null : getRoadStopObstacle(inv, snapshot.isDownpour);
    if (!isInterior) {
      restCard.appendChild(
        el('div', 'cp-muted', stopObstacle || 'Chwila oddechu, bez zapisu gry. Nocleg i zapis tylko pod dachem: w domu, szopie albo stodole.')
      );
    }

    const shortRestBtn = el('button', 'cp-btn', isInterior ? 'Krótki odpoczynek i zapis 2 h (-1 Woda)' : 'Krótki postój 1 h (-1 Woda)');
    shortRestBtn.type = 'button';
    shortRestBtn.setAttribute('data-ui-hit', 'true');
    shortRestBtn.disabled = isInterior ? (inv.water ?? 0) < 1 : Boolean(stopObstacle);
    shortRestBtn.addEventListener('click', () => invokeAction(cb.onRest, 'short'));
    restCard.appendChild(shortRestBtn);

    const nightRestBtn = el('button', 'cp-btn', 'Nocleg i zapis 6 h (-1 Jedz, -1 Woda, -1 Opał)');
    nightRestBtn.type = 'button';
    nightRestBtn.setAttribute('data-ui-hit', 'true');
    nightRestBtn.disabled =
      !isInterior || (inv.food ?? 0) < 1 || (inv.water ?? 0) < 1 || (inv.wood ?? 0) < 1;
    nightRestBtn.addEventListener('click', () => invokeAction(cb.onRest, 'night'));
    if (isInterior) restCard.appendChild(nightRestBtn);

    bodyEl.appendChild(restCard);

    // 3. Siekiera Ojca — wyraźna sekcja gdy stępiona/zniszczona, dyskretna 1 linia gdy ostra
    const axeState = survivalState?.axe?.state || AXE_STATE.SHARP;
    const axeLabel = AXE_STATE_LABELS[axeState] || AXE_STATE_LABELS.sharp;
    const needsRepair = axeState === AXE_STATE.DULL || axeState === AXE_STATE.BROKEN;

    bodyEl.appendChild(el('div', 'cp-section-title', 'Siekiera Ojca'));
    if (needsRepair) {
      const axeCard = el('div', 'cp-card');
      const axeRow = el('div', 'cp-row');
      axeRow.appendChild(el('div', 'cp-member-name', 'Stan siekiery'));
      axeRow.appendChild(el('span', 'cp-tag is-warn', axeLabel));
      axeCard.appendChild(axeRow);

      const repairBtn = el('button', 'cp-btn', 'Napraw (-1 Części)');
      repairBtn.type = 'button';
      repairBtn.setAttribute('data-ui-hit', 'true');
      repairBtn.disabled = (inv.parts ?? 0) < 1;
      repairBtn.addEventListener('click', () => invokeAction(cb.onRepairAxe));
      axeCard.appendChild(repairBtn);

      if (typeof cb.onChopWood === 'function' && axeState !== AXE_STATE.BROKEN) {
        const chopBtn = el(
          'button',
          'cp-btn',
          isInterior ? 'Rąbanie opału (wyjdź na zewnątrz)' : 'Rąb opał (męczy Ojca)'
        );
        chopBtn.type = 'button';
        chopBtn.setAttribute('data-ui-hit', 'true');
        chopBtn.disabled = isInterior;
        chopBtn.addEventListener('click', () => invokeAction(cb.onChopWood));
        axeCard.appendChild(chopBtn);
      }

      bodyEl.appendChild(axeCard);
    } else {
      const subtleRow = el('div', 'cp-axe-subtle');
      subtleRow.appendChild(el('span', '', 'Siekiera Ojca: ostra, gotowa do pracy'));
      if (typeof cb.onChopWood === 'function' && !isInterior) {
        const chopMiniBtn = el('button', 'cp-target-btn', 'Rąb opał');
        chopMiniBtn.type = 'button';
        chopMiniBtn.setAttribute('data-ui-hit', 'true');
        chopMiniBtn.addEventListener('click', () => invokeAction(cb.onChopWood));
        subtleRow.appendChild(chopMiniBtn);
      }
      bodyEl.appendChild(subtleRow);
    }
    // 4. Światło (Ojciec) — latarka i pochodnia awaryjna
    bodyEl.appendChild(el('div', 'cp-section-title', 'Światło (Ojciec)'));
    const lightCard = el('div', 'cp-card');

    const flActive = Boolean(survivalState?.flashlight?.active);
    const flCharge = Number.isFinite(survivalState?.flashlight?.charge)
      ? survivalState.flashlight.charge
      : 65;
    const flLabel = getFlashlightQualitativeLabel(survivalState);
    const flWarn = flLabel === 'miga' || flLabel === 'rozładowana';

    const flRow = el('div', 'cp-row');
    flRow.appendChild(el('div', 'cp-member-name', 'Latarka'));
    flRow.appendChild(el('span', flWarn ? 'cp-tag is-warn' : 'cp-tag', flLabel));
    lightCard.appendChild(flRow);

    const flActions = el('div', 'cp-light-actions');
    const toggleFlBtn = el(
      'button',
      'cp-btn',
      flActive ? 'Wyłącz latarkę [F]' : 'Włącz latarkę [F]'
    );
    toggleFlBtn.type = 'button';
    toggleFlBtn.setAttribute('data-ui-hit', 'true');
    toggleFlBtn.addEventListener('click', () => invokeAction(cb.onToggleFlashlight));
    flActions.appendChild(toggleFlBtn);

    const rechargeFlBtn = el('button', 'cp-btn', 'Doładuj (-1 Część)');
    rechargeFlBtn.type = 'button';
    rechargeFlBtn.setAttribute('data-ui-hit', 'true');
    rechargeFlBtn.disabled = (inv.parts ?? 0) < 1 || flCharge >= 100;
    rechargeFlBtn.addEventListener('click', () => invokeAction(cb.onRechargeFlashlight));
    flActions.appendChild(rechargeFlBtn);
    lightCard.appendChild(flActions);

    const torchActive = Boolean(survivalState?.torch?.active);
    if (torchActive) {
      lightCard.appendChild(el('div', 'cp-torch-lit', 'Pochodnia płonie'));
    } else {
      const igniteTorchBtn = el('button', 'cp-btn', 'Rozpal pochodnię (-1 Opał)');
      igniteTorchBtn.type = 'button';
      igniteTorchBtn.setAttribute('data-ui-hit', 'true');
      igniteTorchBtn.disabled = (inv.wood ?? 0) < 1;
      igniteTorchBtn.addEventListener('click', () => invokeAction(cb.onIgniteTorch));
      lightCard.appendChild(igniteTorchBtn);
    }

    bodyEl.appendChild(lightCard);
  }

  function renderResourcesTab(snapshot) {
    const inv = snapshot.inventory || {};
    const carry = snapshot.carryStatus || getCarryStatus(snapshot.survivalState, inv);
    const weight = Number.isFinite(carry?.weight) ? carry.weight : 0;
    const capacity = Number.isFinite(carry?.capacity) ? carry.capacity : 57;
    const tier = carry?.tier || (carry?.overencumbered ? 'overloaded' : 'comfort');

    const carryBox = el('div', 'cp-carry-summary');
    carryBox.appendChild(
      el('div', 'cp-carry-text', `Obciążenie: ${weight.toFixed(1)} / ${capacity} kg`)
    );
    if (tier === 'overloaded') {
      carryBox.appendChild(el('span', 'cp-carry-over', 'Przeciążeni'));
    } else if (tier === 'heavy') {
      carryBox.appendChild(el('span', 'cp-carry-heavy', 'Ciężki plecak'));
    } else {
      carryBox.appendChild(el('span', 'cp-carry-comfort', 'Komfort'));
    }
    bodyEl.appendChild(carryBox);

    bodyEl.appendChild(el('div', 'cp-section-title', 'Zasoby rodziny'));

    for (let i = 0; i < RESOURCE_TYPES.length; i++) {
      const key = RESOURCE_TYPES[i];
      const meta = RESOURCE_META[key];
      if (!meta) continue;
      const count = Number.isFinite(inv[key]) ? Math.max(0, Math.floor(inv[key])) : 0;
      const unitWeight = Number.isFinite(RESOURCE_WEIGHTS[key]) ? RESOURCE_WEIGHTS[key] : 0;
      const totalWeight = count * unitWeight;

      const card = el('div', 'cp-card');
      const row = el('div', 'cp-row');

      const nameWrap = el('div', 'cp-res-name-wrap');
      if (RESOURCE_SVG_ICONS[key]) {
        const iconWrap = el('span', 'cp-res-icon');
        iconWrap.innerHTML = RESOURCE_SVG_ICONS[key];
        nameWrap.appendChild(iconWrap);
      }
      nameWrap.appendChild(el('span', 'cp-member-name', meta.label));
      row.appendChild(nameWrap);

      row.appendChild(
        el('div', 'cp-res-stats', `${count} szt. · ${totalWeight.toFixed(1)} kg`)
      );
      card.appendChild(row);

      if (meta.desc) {
        card.appendChild(el('div', 'cp-muted', meta.desc));
      }

      const footer = el('div', 'cp-res-footer');
      footer.appendChild(
        el('span', 'cp-muted', `Waga jedn.: ${unitWeight.toFixed(2)} kg/szt.`)
      );

      const dropBtn = el('button', 'cp-drop-btn', 'Wyrzuć -1');
      dropBtn.type = 'button';
      dropBtn.setAttribute('data-ui-hit', 'true');
      dropBtn.disabled = count <= 0;
      dropBtn.addEventListener('click', () => invokeAction(cb.onDropResource, key));
      footer.appendChild(dropBtn);

      card.appendChild(footer);
      bodyEl.appendChild(card);
    }
  }

  function renderChronicleTab(snapshot) {
    const list = Array.isArray(snapshot.chronicle) ? snapshot.chronicle : [];
    bodyEl.appendChild(el('div', 'cp-section-title', 'Kronika podróży'));

    if (!list.length) {
      bodyEl.appendChild(el('div', 'cp-note', 'Kronika podróży jest jeszcze pusta.'));
      return;
    }

    // Od najnowszych na górze
    for (let i = list.length - 1; i >= 0; i--) {
      const entry = list[i];
      if (!entry || !entry.text) continue;
      const item = el('div', 'cp-chronicle-item');
      item.appendChild(el('div', 'cp-chronicle-speaker', getChronicleSpeakerLabel(entry)));
      item.appendChild(el('div', 'cp-chronicle-text', entry.text));
      bodyEl.appendChild(item);
    }
  }

  function renderBody(snapshot) {
    while (bodyEl.firstChild) {
      bodyEl.removeChild(bodyEl.firstChild);
    }

    const inv = snapshot.inventory || {};
    const carry = snapshot.carryStatus || getCarryStatus(snapshot.survivalState, inv);
    const carryTier = carry?.tier || (carry?.overencumbered ? 'overloaded' : 'comfort');
    resStripItemsEl.innerHTML = renderResourceHudHTML(inv, null);
    resStripCarryEl.textContent =
      carryTier === 'overloaded'
        ? 'Przeciążeni'
        : (carryTier === 'heavy' ? 'Ciężki plecak' : 'Komfort');
    resStripCarryEl.classList.toggle('is-over', carryTier === 'overloaded');
    resStripCarryEl.classList.toggle('is-heavy', carryTier === 'heavy');

    const placeLabel = snapshot.isInterior ? 'W schronieniu' : 'Na zewnątrz';
    const weatherText = snapshot.weatherLabel ? ` · ${snapshot.weatherLabel}` : '';
    subtitleEl.textContent = `${placeLabel}${weatherText}`;

    if (activeTab === 'family') {
      renderFamilyTab(snapshot);
    } else if (activeTab === 'camp') {
      renderCampTab(snapshot);
    } else if (activeTab === 'resources') {
      renderResourcesTab(snapshot);
    } else {
      renderChronicleTab(snapshot);
    }
  }

  function open(tab) {
    if (tab && TABS.some((t) => t.id === tab)) {
      activeTab = tab;
      pendingCareKind = null;
      campSubView = 'main';
      for (const [id, btn] of tabButtons.entries()) {
        const active = id === activeTab;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      }
    }
    if (!openState) {
      previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      openState = true;
      backdrop.classList.add('is-open');
      backdrop.setAttribute('aria-hidden', 'false');
      if (typeof cb.onOpen === 'function') cb.onOpen(activeTab);
    }
    if (lastSnapshot) {
      renderBody(lastSnapshot);
    }
    const activeBtn = tabButtons.get(activeTab);
    if (activeBtn) activeBtn.focus();
  }

  function close() {
    if (!openState) return;
    openState = false;
    pendingCareKind = null;
    campSubView = 'main';
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
    setFeedback('');
    if (typeof cb.onClose === 'function') cb.onClose();
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
    previousFocus = null;
  }

  function toggle(tab) {
    if (openState) {
      close();
    } else {
      open(tab);
    }
  }

  function handleBackdropClick(e) {
    if (e.target === backdrop) {
      close();
    }
  }

  function handleKeyDown(e) {
    if (!openState) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const target = e.target;
      if (target && target.getAttribute && target.getAttribute('role') === 'tab') {
        e.preventDefault();
        const idx = TABS.findIndex((t) => t.id === activeTab);
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        const nextIdx = (idx + dir + TABS.length) % TABS.length;
        const nextId = TABS[nextIdx].id;
        setTab(nextId);
        const nextBtn = tabButtons.get(nextId);
        if (nextBtn) nextBtn.focus();
      }
    }
  }

  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', handleBackdropClick);
  window.addEventListener('keydown', handleKeyDown);

  return {
    open,
    close,
    toggle,
    isOpen() {
      return openState;
    },
    getActiveTab() {
      return activeTab;
    },
    render(snapshot) {
      lastSnapshot = snapshot || {};
      if (openState) {
        renderBody(lastSnapshot);
      }
    },
    setFeedback,
    destroy() {
      closeBtn.removeEventListener('click', close);
      backdrop.removeEventListener('click', handleBackdropClick);
      window.removeEventListener('keydown', handleKeyDown);
      if (backdrop.parentNode) {
        backdrop.parentNode.removeChild(backdrop);
      }
      openState = false;
    }
  };
}
