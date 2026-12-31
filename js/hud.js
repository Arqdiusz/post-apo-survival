// hud.js — warstwa DOM HUD, Menu/Pauza, Pełny ekran, toasty, skróty [P]/[F]/[Esc]
// oraz integracja panelu Plecak [Tab] (js/ui.js).
// Wydzielone z index.html w Etapie 3 porządkowania fundamentów.

import { RESOURCE_LABELS, spendResource } from './inventory.js';
import { recordChronicle } from './dialogue.js';
import {
  advanceWeather,
  getFormattedGameClock,
  getWeatherSeverityInfo
} from './weather.js';
import {
  getFamilyAlertLevel,
  getCarryStatus,
  getGroupActiveStatuses,
  quickFeedFamily,
  quickDrinkFamily,
  useMedsOnFamily,
  cookMealByMother,
  repairFatherAxe,
  restInShelter,
  toggleFlashlight,
  rechargeFlashlight,
  igniteTorch
} from './familyNeeds.js';
import { createCampPanelUI, renderResourceHudHTML } from './ui.js';
import { clearSave } from './save.js';
import { MobileControlMode, LayoutMode } from './input.js';

const ALERT_DOT_COLORS = Object.freeze({
  calm: '#7a9a5a',
  tense: '#c99846',
  alert: '#b84a39'
});

const SEARCH_TOAST_SEC = 3.2;

/**
 * Tworzy kontroler HUD, Menu/Pauzy, panelu Plecak [Tab], toastów i trybu pełnego ekranu.
 *
 * @param {object} ctx — referencje stanu i callbacki przekazane z głównej pętli gry
 */
export function createHudController(ctx) {
  const {
    gameTimeScale,
    inventory,
    survivalState,
    survivalRng,
    weatherState,
    locationState,
    dialogueState,
    exteriorSearchState,
    entryState,
    getInput,
    getCurrentLayout,
    clearNavPath,
    persistGameState,
    persistCheckpoint,
    resetAutosaveTimer,
    setSaveDisabledForReset,
    onResizeRequested,
    onDevAction
  } = ctx;

  // Referencje DOM
  const els = {
    canvasContainerEl: document.getElementById('canvas-container'),
    mobileControlsDeckEl: document.getElementById('mobile-controls-deck'),
    joystickWrapEl: document.getElementById('joystick-wrap'),
    joystickBaseEl: document.getElementById('joystick-base'),
    joystickKnobEl: document.getElementById('joystick-knob'),
    mobileActionBtn: document.getElementById('mobile-action-btn'),
    mobileCampBtn: document.getElementById('mobile-camp-btn'),
    mobileModeBtn: document.getElementById('mobile-mode-btn'),
    campPanelBtn: document.getElementById('camp-panel-btn'),
    campPanelBtnLabel: document.getElementById('camp-panel-btn-label'),
    campAlertDots: Array.from(document.querySelectorAll('.camp-alert-dot')),
    entryPromptBtn: document.getElementById('entry-prompt'),
    searchToastEl: document.getElementById('search-toast'),
    bottomRightHudEl: document.getElementById('bottom-right-hud'),
    inventoryHudEl: document.getElementById('inventory-hud'),
    clockHudEl: document.getElementById('clock-hud'),
    clockHudTimeEl: document.getElementById('clock-hud-time'),
    clockHudStatusesEl: document.getElementById('clock-hud-statuses'),
    menuBtn: document.getElementById('menu-btn'),
    gameMenuBackdropEl: document.getElementById('game-menu-backdrop'),
    gameMenuClockEl: document.getElementById('game-menu-clock'),
    menuResumeBtn: document.getElementById('menu-resume-btn'),
    menuSaveBtn: document.getElementById('menu-save-btn'),
    resetSaveBtn: document.getElementById('reset-save-btn'),
    fullscreenBtn: document.getElementById('fullscreen-btn'),
    devPanelToggleBtn: document.getElementById('dev-panel-toggle-btn'),
    devPanelBodyEl: document.getElementById('dev-panel-body')
  };

  let menuOpen = false;
  let resetArmed = false;
  let resetArmTimer = null;
  let lastClockLabel = '';
  let lastStatusesKey = '';
  let lastCarryOverKey = '';
  const toastState = { text: '', timer: 0 };
  let campPanelUI = null;

  function disarmResetBtn() {
    resetArmed = false;
    if (resetArmTimer) {
      clearTimeout(resetArmTimer);
      resetArmTimer = null;
    }
    if (els.resetSaveBtn) els.resetSaveBtn.textContent = 'Nowa gra';
  }

  function showSearchToast(message) {
    toastState.text = message || '';
    toastState.timer = message ? SEARCH_TOAST_SEC : 0;
    if (!els.searchToastEl) return;
    els.searchToastEl.textContent = toastState.text;
    els.searchToastEl.classList.toggle('hidden', !toastState.text);
  }

  function updateSearchToast(dt) {
    if (toastState.timer <= 0) return;
    toastState.timer = Math.max(0, toastState.timer - dt);
    if (toastState.timer <= 0 && els.searchToastEl) {
      toastState.text = '';
      els.searchToastEl.classList.add('hidden');
    }
  }

  function isFullscreenActive() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function syncFullscreenBtn() {
    if (!els.fullscreenBtn) return;
    els.fullscreenBtn.textContent = isFullscreenActive() ? '[×] Okno' : '[⛶] Pełny ekran';
  }

  async function toggleFullscreen() {
    const root = document.documentElement;
    try {
      if (!isFullscreenActive()) {
        const req = root.requestFullscreen || root.webkitRequestFullscreen;
        if (!req) {
          showSearchToast('Pełny ekran: w Safari użyj „Dodaj do ekranu początkowego”.');
          return;
        }
        await req.call(root);
        if (screen.orientation && typeof screen.orientation.lock === 'function') {
          screen.orientation.lock('landscape').catch(() => {});
        }
      } else {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) await exit.call(document);
      }
    } catch (_err) {
      showSearchToast('Przeglądarka zablokowała pełny ekran.');
    } finally {
      syncFullscreenBtn();
      setTimeout(() => {
        if (onResizeRequested) onResizeRequested();
      }, 60);
    }
  }

  function syncCampAlertDot() {
    const level = getFamilyAlertLevel(survivalState);
    const color = ALERT_DOT_COLORS[level] || ALERT_DOT_COLORS.calm;
    for (let i = 0; i < els.campAlertDots.length; i++) {
      els.campAlertDots[i].style.backgroundColor = color;
    }
  }

  function syncInventoryHud() {
    if (!els.inventoryHudEl) return;
    const carry = getCarryStatus(survivalState, inventory);
    els.inventoryHudEl.innerHTML = renderResourceHudHTML(inventory, carry);
    lastCarryOverKey = carry.overencumbered ? '1' : '0';
  }

  function syncClockAndStatusHud(severityOverride = null) {
    const clockLabel = getFormattedGameClock(weatherState).label;
    if (els.clockHudTimeEl && clockLabel !== lastClockLabel) {
      lastClockLabel = clockLabel;
      els.clockHudTimeEl.textContent = clockLabel;
    }
    if (els.gameMenuClockEl && menuOpen) {
      els.gameMenuClockEl.textContent = clockLabel;
    }
    const carry = getCarryStatus(survivalState, inventory);
    const nextCarryKey = carry.overencumbered ? '1' : '0';
    if (nextCarryKey !== lastCarryOverKey) {
      syncInventoryHud();
    }
    if (els.clockHudStatusesEl) {
      const sev = severityOverride || getWeatherSeverityInfo(weatherState);
      const isInt = locationState.mode === 'interior';
      const statuses = getGroupActiveStatuses(survivalState, inventory, sev, isInt);
      const key = statuses.join('|');
      if (key !== lastStatusesKey) {
        lastStatusesKey = key;
        els.clockHudStatusesEl.innerHTML = '';
        if (statuses.length === 0) {
          els.clockHudStatusesEl.classList.add('hidden');
        } else {
          els.clockHudStatusesEl.classList.remove('hidden');
          for (let i = 0; i < statuses.length; i++) {
            const chip = document.createElement('span');
            chip.className = 'px-1.5 py-0.5 text-[10px] leading-none font-mono tracking-wide text-[#f0d0b4] bg-[#2a1d14]/90 border border-[#c48454]/50 rounded-sm whitespace-nowrap';
            chip.textContent = statuses[i];
            els.clockHudStatusesEl.appendChild(chip);
          }
        }
      }
    }
  }

  function syncClockHudPosition() {
    if (!els.clockHudEl) return;
    const currentLayout = getCurrentLayout();
    const vw = (window.visualViewport && window.visualViewport.width) || window.innerWidth;
    const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    els.clockHudEl.style.bottom = 'auto';
    els.clockHudEl.style.right = 'auto';
    if (currentLayout.mode === LayoutMode.DESKTOP) {
      const padLeft = Math.max(10, Math.floor((vw - currentLayout.canvasW) / 2) + 8);
      const padTop = Math.max(10, Math.floor((vh - currentLayout.canvasH) / 2) + 8);
      els.clockHudEl.style.left = padLeft + 'px';
      els.clockHudEl.style.top = padTop + 'px';
    } else {
      els.clockHudEl.style.left = 'max(10px, env(safe-area-inset-left, 10px))';
      els.clockHudEl.style.top = 'max(10px, env(safe-area-inset-top, 10px))';
    }
  }

  function syncMobileControlsUi() {
    const input = getInput ? getInput() : null;
    const currentLayout = getCurrentLayout();
    const mode = input ? input.state.mobileMode : MobileControlMode.TOUCH;
    const isDesktop = currentLayout.mode === LayoutMode.DESKTOP;
    if (els.campPanelBtn) {
      els.campPanelBtn.classList.toggle('hidden', !isDesktop);
    }
    if (els.campPanelBtnLabel) {
      els.campPanelBtnLabel.textContent = 'Plecak [Tab]';
    }
    if (els.mobileModeBtn) {
      els.mobileModeBtn.classList.toggle('hidden', isDesktop);
      els.mobileModeBtn.textContent = mode === MobileControlMode.PAD
        ? 'Sterowanie: przełącz na Dotyk'
        : 'Sterowanie: przełącz na Pad';
      els.mobileModeBtn.setAttribute('aria-pressed', mode === MobileControlMode.PAD ? 'true' : 'false');
    }
    if (els.joystickWrapEl) {
      els.joystickWrapEl.classList.toggle('hidden', isDesktop || mode !== MobileControlMode.PAD);
    }
    syncClockHudPosition();
  }

  function syncEntryPrompt() {
    const currentLayout = getCurrentLayout();
    const activeTrigger = !menuOpen && entryState.activeTrigger !== null && entryState.transition === 'idle' && exteriorSearchState.activeEvent === null
      ? entryState.activeTrigger
      : null;
    const isDesktop = currentLayout.mode === LayoutMode.DESKTOP;
    if (els.entryPromptBtn) {
      const showPrompt = isDesktop && activeTrigger !== null;
      els.entryPromptBtn.classList.toggle('hidden', !showPrompt);
      if (showPrompt) els.entryPromptBtn.textContent = activeTrigger.label;
    }
    if (els.mobileActionBtn) {
      if (activeTrigger) {
        const actionLabels = {
          search: 'Przeszukaj',
          ext_search: 'Przeszukaj',
          enter: 'Wejdź',
          exit: 'Wyjdź',
          collect_wood: 'Opał',
          chop_tree: 'Porąb'
        };
        const shortLabel = actionLabels[activeTrigger.action]
          || String(activeTrigger.label || 'Akcja').replace(/^\[E\]\s*/i, '').split(':')[0].trim();
        els.mobileActionBtn.textContent = shortLabel;
        els.mobileActionBtn.classList.remove('opacity-45', 'text-[#9c9278]', 'border-[#c4b284]/30');
        els.mobileActionBtn.classList.add('text-[#e2d5b5]', 'border-[#c4b284]/75', 'bg-[#252016]/95');
        els.mobileActionBtn.setAttribute('aria-disabled', 'false');
      } else {
        els.mobileActionBtn.textContent = 'Akcja';
        els.mobileActionBtn.classList.add('opacity-45', 'text-[#9c9278]', 'border-[#c4b284]/30');
        els.mobileActionBtn.classList.remove('text-[#e2d5b5]', 'border-[#c4b284]/75', 'bg-[#252016]/95');
        els.mobileActionBtn.setAttribute('aria-disabled', 'true');
      }
    }
  }

  function buildCampPanelSnapshot() {
    const severity = getWeatherSeverityInfo(weatherState);
    return {
      survivalState,
      inventory,
      isInterior: locationState.mode === 'interior',
      weatherLabel: severity.label,
      chronicle: dialogueState.chronicle
    };
  }

  function refreshCampPanel() {
    if (!campPanelUI) return;
    campPanelUI.render(buildCampPanelSnapshot());
    syncCampAlertDot();
  }

  function applyCampActionFeedback(res, chronicleRole, chronicleKind) {
    syncInventoryHud();
    syncCampAlertDot();
    syncClockAndStatusHud();
    if (res && res.message) {
      if (campPanelUI) campPanelUI.setFeedback(res.message);
      showSearchToast(res.message);
      if (res.ok && chronicleRole) {
        recordChronicle(dialogueState, { kind: chronicleKind || 'action', speakerRole: chronicleRole, text: res.message });
      }
    }
    refreshCampPanel();
    if (res && res.ok) {
      persistGameState();
      resetAutosaveTimer();
    }
    return res;
  }

  campPanelUI = createCampPanelUI({
    onQuickFeed(targetRole) {
      const res = quickFeedFamily(survivalState, inventory, survivalRng, targetRole);
      return applyCampActionFeedback(res, res.ok ? res.role : null, 'care');
    },
    onQuickDrink(targetRole) {
      const res = quickDrinkFamily(survivalState, inventory, survivalRng, targetRole);
      return applyCampActionFeedback(res, res.ok ? res.role : null, 'care');
    },
    onUseMeds(targetRole) {
      const res = useMedsOnFamily(survivalState, inventory, targetRole, survivalRng);
      return applyCampActionFeedback(res, res.ok ? res.role : null, 'care');
    },
    onCook(recipeId) {
      const res = cookMealByMother(survivalState, inventory, recipeId, locationState.mode === 'interior');
      return applyCampActionFeedback(res, res.ok ? 'mother' : null, 'cook');
    },
    onRepairAxe() {
      const res = repairFatherAxe(survivalState, inventory);
      return applyCampActionFeedback(res, res.ok ? 'father' : null, 'craft');
    },
    onToggleFlashlight() {
      const res = toggleFlashlight(survivalState);
      return applyCampActionFeedback(res, null, 'light');
    },
    onRechargeFlashlight() {
      const res = rechargeFlashlight(survivalState, inventory);
      return applyCampActionFeedback(res, res.ok ? 'father' : null, 'craft');
    },
    onIgniteTorch() {
      const severity = getWeatherSeverityInfo(weatherState);
      const res = igniteTorch(survivalState, inventory, severity.isDownpour, locationState.mode === 'interior');
      return applyCampActionFeedback(res, res.ok ? 'father' : null, 'light');
    },
    onRest(mode) {
      if (locationState.mode !== 'interior') {
        const fail = { ok: false, message: 'Wejdź do domu, aby bezpiecznie odpocząć.' };
        return applyCampActionFeedback(fail, null, 'rest');
      }
      const resolvedMode = mode === 'night' ? 'night' : 'short';
      const res = restInShelter(survivalState, inventory, resolvedMode);
      if (res && res.ok) {
        const hours = Number.isFinite(res.hours) ? res.hours : 2;
        advanceWeather(weatherState, (hours * 60) / gameTimeScale, gameTimeScale);
        syncClockAndStatusHud();
        if (res.savedCheckpoint) {
          recordChronicle(dialogueState, {
            kind: 'rest',
            speakerRole: 'mother',
            text: res.message || 'Rodzina przespała noc w kryjówce. Zapisano stan.'
          });
          persistGameState();
          persistCheckpoint();
          resetAutosaveTimer();
        }
      }
      return applyCampActionFeedback(res, res.ok && !res.savedCheckpoint ? 'mother' : null, 'rest');
    },
    onDropResource(key) {
      if (!spendResource(inventory, key, 1)) return { ok: false };
      const msg = `Zostawiono 1 szt.: ${RESOURCE_LABELS[key] || key}.`;
      syncInventoryHud();
      syncClockAndStatusHud();
      if (campPanelUI) campPanelUI.setFeedback(msg);
      refreshCampPanel();
      showSearchToast(msg);
      persistGameState();
      resetAutosaveTimer();
      return { ok: true, message: msg };
    },
    onClose() {
      syncCampAlertDot();
    }
  });

  function toggleCampPanel() {
    if (!campPanelUI) return;
    if (campPanelUI.isOpen()) {
      campPanelUI.close();
      return;
    }
    if (menuOpen || entryState.transition !== 'idle' || exteriorSearchState.activeEvent) return;
    clearNavPath();
    const input = getInput ? getInput() : null;
    if (input) input.clearMoveTarget();
    campPanelUI.render(buildCampPanelSnapshot());
    campPanelUI.open();
  }

  function openGameMenu() {
    if (menuOpen) return;
    if (campPanelUI && campPanelUI.isOpen()) return;
    if (exteriorSearchState.activeEvent || entryState.transition !== 'idle') return;
    menuOpen = true;
    disarmResetBtn();
    clearNavPath();
    const input = getInput ? getInput() : null;
    if (input) input.clearMoveTarget();
    if (els.gameMenuClockEl) {
      els.gameMenuClockEl.textContent = getFormattedGameClock(weatherState).label;
    }
    syncFullscreenBtn();
    syncMobileControlsUi();
    if (els.gameMenuBackdropEl) {
      els.gameMenuBackdropEl.classList.remove('hidden');
    }
    if (els.menuResumeBtn) {
      els.menuResumeBtn.focus();
    }
  }

  function closeGameMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    disarmResetBtn();
    if (els.gameMenuBackdropEl) {
      els.gameMenuBackdropEl.classList.add('hidden');
    }
  }

  // Skróty globalne: [P] Pauza, [F] Latarka Ojca, [Esc] Menu
  window.addEventListener('keydown', (e) => {
    if (!e || e.repeat) return;
    const target = e.target;
    const tag = target && typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
    if (target && (target.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) return;
    const k = typeof e.key === 'string' ? e.key.toLowerCase() : '';
    if (k === 'p') {
      if (menuOpen) {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeGameMenu();
      } else if ((!campPanelUI || !campPanelUI.isOpen()) && !exteriorSearchState.activeEvent && entryState.transition === 'idle') {
        e.preventDefault();
        e.stopImmediatePropagation();
        openGameMenu();
      }
      return;
    }
    if (k === 'f') {
      if (!menuOpen && !exteriorSearchState.activeEvent && entryState.transition === 'idle') {
        e.preventDefault();
        const res = toggleFlashlight(survivalState);
        if (res && res.message) {
          showSearchToast(res.message);
        }
        if (campPanelUI && campPanelUI.isOpen()) {
          if (res && res.message) campPanelUI.setFeedback(res.message);
          refreshCampPanel();
        }
        syncClockAndStatusHud();
        persistGameState();
        resetAutosaveTimer();
      }
      return;
    }
    if (k === 'escape') {
      if (menuOpen) {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeGameMenu();
        return;
      }
      if (campPanelUI && campPanelUI.isOpen()) return;
      if (dialogueState.active) return;
      if (exteriorSearchState.activeEvent) return;
      if (entryState.transition === 'idle') {
        e.preventDefault();
        e.stopImmediatePropagation();
        openGameMenu();
      }
    }
  }, true);

  // Listenery przycisków Menu, Plecak i Pełny ekran
  if (els.menuBtn) {
    els.menuBtn.addEventListener('click', () => {
      els.menuBtn.blur();
      if (menuOpen) closeGameMenu();
      else openGameMenu();
    });
  }
  if (els.menuResumeBtn) {
    els.menuResumeBtn.addEventListener('click', () => {
      els.menuResumeBtn.blur();
      closeGameMenu();
    });
  }
  if (els.menuSaveBtn) {
    els.menuSaveBtn.addEventListener('click', () => {
      els.menuSaveBtn.blur();
      persistGameState();
      resetAutosaveTimer();
      showSearchToast('Stan gry zapisany.');
    });
  }
  if (els.gameMenuBackdropEl) {
    els.gameMenuBackdropEl.addEventListener('click', (e) => {
      if (e.target === els.gameMenuBackdropEl) {
        closeGameMenu();
      }
    });
  }
  if (els.resetSaveBtn) {
    els.resetSaveBtn.addEventListener('click', () => {
      els.resetSaveBtn.blur();
      if (!resetArmed) {
        resetArmed = true;
        els.resetSaveBtn.textContent = 'Na pewno?';
        if (resetArmTimer) clearTimeout(resetArmTimer);
        resetArmTimer = setTimeout(() => {
          disarmResetBtn();
        }, 3000);
        return;
      }
      disarmResetBtn();
      setSaveDisabledForReset(true);
      clearSave();
      window.location.reload();
    });
  }
  if (els.campPanelBtn) {
    els.campPanelBtn.addEventListener('click', () => {
      els.campPanelBtn.blur();
      toggleCampPanel();
    });
  }
  if (els.mobileCampBtn) {
    els.mobileCampBtn.addEventListener('click', () => {
      els.mobileCampBtn.blur();
      toggleCampPanel();
    });
  }
  if (els.fullscreenBtn) {
    els.fullscreenBtn.addEventListener('click', () => {
      els.fullscreenBtn.blur();
      toggleFullscreen();
    });
  }
  if (els.devPanelToggleBtn && els.devPanelBodyEl) {
    els.devPanelToggleBtn.addEventListener('click', () => {
      els.devPanelToggleBtn.blur();
      const willOpen = els.devPanelBodyEl.classList.contains('hidden');
      els.devPanelBodyEl.classList.toggle('hidden', !willOpen);
      els.devPanelToggleBtn.textContent = willOpen ? 'Tryb testowy (Dev) ▾' : 'Tryb testowy (Dev) ▸';
    });
    els.devPanelBodyEl.addEventListener('click', (e) => {
      const btn = e.target && typeof e.target.closest === 'function'
        ? e.target.closest('[data-dev-action]')
        : null;
      if (!btn) return;
      btn.blur();
      const action = btn.getAttribute('data-dev-action');
      if (action && typeof onDevAction === 'function') {
        onDevAction(action);
      }
    });
  }
  document.addEventListener('fullscreenchange', () => {
    syncFullscreenBtn();
    setTimeout(() => { if (onResizeRequested) onResizeRequested(); }, 60);
  });
  document.addEventListener('webkitfullscreenchange', () => {
    syncFullscreenBtn();
    setTimeout(() => { if (onResizeRequested) onResizeRequested(); }, 60);
  });

  // Inicjalna synchronizacja
  syncCampAlertDot();
  syncInventoryHud();
  syncClockAndStatusHud();

  return {
    els,
    isMenuOpen: () => menuOpen,
    isCampOpen: () => Boolean(campPanelUI && campPanelUI.isOpen()),
    closeCampPanel: () => { if (campPanelUI) campPanelUI.close(); },
    toggleCampPanel,
    openGameMenu,
    closeGameMenu,
    syncInventoryHud,
    syncClockAndStatusHud,
    syncCampAlertDot,
    syncClockHudPosition,
    syncMobileControlsUi,
    syncEntryPrompt,
    syncFullscreenBtn,
    refreshCampPanel,
    showSearchToast,
    updateSearchToast
  };
}
