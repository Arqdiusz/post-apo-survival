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
  getMemberQualitativeStatus,
  canAffordRecipe
} from './familyNeeds.js';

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
    for (const [id, btn] of tabButtons.entries()) {
      const active = id === activeTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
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

    const feedBtn = el('button', 'cp-btn', `Jedz (-1)`);
    feedBtn.type = 'button';
    feedBtn.setAttribute('data-ui-hit', 'true');
    feedBtn.disabled = (inv.food ?? 0) < 1;
    feedBtn.addEventListener('click', () => invokeAction(cb.onQuickFeed));

    const drinkBtn = el('button', 'cp-btn', `Pij (-1)`);
    drinkBtn.type = 'button';
    drinkBtn.setAttribute('data-ui-hit', 'true');
    drinkBtn.disabled = (inv.water ?? 0) < 1;
    drinkBtn.addEventListener('click', () => invokeAction(cb.onQuickDrink));

    const medsBtn = el('button', 'cp-btn', `Leki (-1)`);
    medsBtn.type = 'button';
    medsBtn.setAttribute('data-ui-hit', 'true');
    medsBtn.disabled = (inv.meds ?? 0) < 1;
    medsBtn.addEventListener('click', () => invokeAction(cb.onUseMeds));

    actionsRow.appendChild(feedBtn);
    actionsRow.appendChild(drinkBtn);
    actionsRow.appendChild(medsBtn);
    bodyEl.appendChild(actionsRow);
  }

  function renderCampTab(snapshot) {
    const survivalState = snapshot.survivalState;
    const inv = snapshot.inventory || {};
    const isInterior = Boolean(snapshot.isInterior);

    // 1. Gotowanie Matki
    bodyEl.appendChild(el('div', 'cp-section-title', 'Gotowanie Matki'));
    if (!isInterior) {
      bodyEl.appendChild(el('div', 'cp-note', 'Wejdź do domu, aby gotować.'));
    }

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
      const motherUnwell = Boolean(
        survivalState?.members?.mother &&
          (survivalState.members.mother.health < 25 ||
            survivalState.members.mother.illness?.stage === 'acute')
      );
      cookBtn.disabled = !isInterior || motherUnwell || !canAffordRecipe(inv, recipe);
      cookBtn.addEventListener('click', () => invokeAction(cb.onCook, recipe.id));
      card.appendChild(cookBtn);

      bodyEl.appendChild(card);
    }

    // 2. Siekiera Ojca
    bodyEl.appendChild(el('div', 'cp-section-title', 'Siekiera Ojca'));
    const axeCard = el('div', 'cp-card');
    const axeState = survivalState?.axe?.state || AXE_STATE.SHARP;
    const axeLabel = AXE_STATE_LABELS[axeState] || AXE_STATE_LABELS.sharp;
    const axeRow = el('div', 'cp-row');
    axeRow.appendChild(el('div', 'cp-member-name', 'Stan siekiery'));
    axeRow.appendChild(
      el('span', axeState === AXE_STATE.SHARP ? 'cp-tag' : 'cp-tag is-warn', axeLabel)
    );
    axeCard.appendChild(axeRow);

    const repairBtn = el('button', 'cp-btn', 'Napraw (-1 Części)');
    repairBtn.type = 'button';
    repairBtn.setAttribute('data-ui-hit', 'true');
    const alreadyMaxSharp =
      axeState === AXE_STATE.SHARP && (survivalState?.axe?.usesLeft ?? 4) >= 4;
    repairBtn.disabled = alreadyMaxSharp || (inv.parts ?? 0) < 1;
    repairBtn.addEventListener('click', () => invokeAction(cb.onRepairAxe));
    axeCard.appendChild(repairBtn);

    if (typeof cb.onChopWood === 'function') {
      const chopBtn = el(
        'button',
        'cp-btn',
        isInterior ? 'Rąbanie opału (wyjdź na zewnątrz)' : 'Rąb opał (męczy Ojca)'
      );
      chopBtn.type = 'button';
      chopBtn.setAttribute('data-ui-hit', 'true');
      chopBtn.disabled = isInterior || axeState === AXE_STATE.BROKEN;
      chopBtn.addEventListener('click', () => invokeAction(cb.onChopWood));
      axeCard.appendChild(chopBtn);
    }

    bodyEl.appendChild(axeCard);

    // 3. Odpoczynek w schronieniu
    bodyEl.appendChild(el('div', 'cp-section-title', 'Odpoczynek'));
    const restCard = el('div', 'cp-card');
    restCard.appendChild(
      el(
        'div',
        'cp-muted',
        isInterior
          ? 'Krótki sen w domu obniża zmęczenie i pozwala rodzinie się ogrzać.'
          : 'Wejdź do domu, aby bezpiecznie odpocząć pod dachem.'
      )
    );
    const restBtn = el('button', 'cp-btn', 'Odpocznij 2 h');
    restBtn.type = 'button';
    restBtn.setAttribute('data-ui-hit', 'true');
    restBtn.disabled = !isInterior;
    restBtn.addEventListener('click', () => invokeAction(cb.onRest, 2));
    restCard.appendChild(restBtn);
    bodyEl.appendChild(restCard);
  }

  function renderResourcesTab(snapshot) {
    const inv = snapshot.inventory || {};
    bodyEl.appendChild(el('div', 'cp-section-title', 'Zasoby rodziny'));

    for (let i = 0; i < RESOURCE_TYPES.length; i++) {
      const key = RESOURCE_TYPES[i];
      const meta = RESOURCE_META[key];
      if (!meta) continue;
      const count = Number.isFinite(inv[key]) ? inv[key] : 0;

      const card = el('div', 'cp-card');
      const row = el('div', 'cp-row');
      row.appendChild(el('div', 'cp-member-name', meta.label));
      row.appendChild(el('div', 'cp-res-count', String(count)));
      card.appendChild(row);
      if (meta.desc) {
        card.appendChild(el('div', 'cp-muted', meta.desc));
      }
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
