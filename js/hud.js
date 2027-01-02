// hud.js — warstwa DOM HUD, Menu/Pauza, Pełny ekran, toasty, skróty [P]/[F]/[Esc]
// oraz integracja panelu Rodzina [Tab] (js/ui.js).
// Wydzielone z index.html w Etapie 3 porządkowania fundamentów.

import { getHail } from './hail.js';
import { getWoodObstacle } from './woodTrip.js';
import { DIFFICULTIES, getDifficulty } from './difficulty.js';
import { getHoursAfterBreak, getNightSign, WAKE_WOOD } from './nightWeather.js';
import { RESOURCE_LABELS, spendResource } from './inventory.js';
import { queueDialogue, recordChronicle } from './dialogue.js';
import {
  advanceWeather,
  getFormattedGameClock,
  getWeatherSeverityInfo,
  describeWeather,
  describeWeatherEffects
} from './weather.js';
import {
  getFamilyStatus,
  describeMarch,
  getCarryStatus,
  getGroupActiveStatuses,
  quickFeedFamily,
  quickDrinkFamily,
  useMedsOnFamily,
  cookMealByMother,
  repairFatherAxe,
  straightenCrowbar,
  restInShelter, spendTimeTogether, waitUnderRoof,
  eatSharedMeal,
  getNightHours,
  getNightKind,
  restOnRoad,
  meltSnow,
  toggleFlashlight,
  rechargeFlashlight,
  igniteTorch,
  putOutTorch
} from './familyNeeds.js';
import { mendMission, startOnRest } from './missions.js';
import { copyText } from './gameLog.js';
import { getTorchCost, lightTorches } from './wallTorches.js';
import { careForLeg, getCareObstacle, getLaidUp } from './badLeg.js';
import { getTripObstacle, getTripRole } from './expedition.js';
import { createCampPanelUI } from './ui.js';
import { clearSave, createNewWorldSeed } from './save.js';
import { seedToUint32 } from './world.js';
import { getActiveScenario } from './testScenario.js';
import { MobileControlMode, LayoutMode } from './input.js';


/**
 * Tworzy kontroler HUD, Menu/Pauzy, panelu Rodzina [Tab], toastów i trybu pełnego ekranu.
 *
 * @param {object} ctx — referencje stanu i callbacki przekazane z głównej pętli gry
 */
const FLOODED_SHELTER_TEXT = 'Woda w środku. Trzeba poszukać suchego miejsca, choćby na piętrze.';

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
    saveRest,
    getHousePower,
    canPowerHouse,
    onHelp,
    isHailClose,
    isDarkHere,
    audio,
    onAxeSwitch,
    onRoadStop,
    onTripStart,
    onWoodTripStart,
    getHoursToRain,
    onNightBreak,
    playRestScene,
    getFloodAtShelter,
    onTimeSkipped,
    getOutdoorCold,
    getGroundHunger,
    getHeatMode,
    setDifficulty,
    getScenesOn,
    setScenesOn,
    getGroundNote,
    isSnowy,
    passTime,
    gameLog,
    getLogDetails,
    onResizeRequested,
    getFamilyPoints,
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
    padActionBtn: document.getElementById('pad-action-btn'),
    mobileLightBtn: document.getElementById('mobile-light-btn'),
    torchBtn: document.getElementById('torch-btn'),
    houseLightBtn: document.getElementById('house-light-btn'),
    axeBtn: document.getElementById('axe-btn'),
    mobileModeBtn: document.getElementById('mobile-mode-btn'),
    entryPromptBtn: document.getElementById('entry-prompt'),
    searchToastEl: document.getElementById('search-toast'),
    clockHudEl: document.getElementById('clock-hud'),
    clockHudStatusesEl: document.getElementById('clock-hud-statuses'),
    menuBtn: document.getElementById('menu-btn'),
    copyLogBtn: document.getElementById('copy-log-btn'),
    familyBtn: document.getElementById('family-btn'),
    gameMenuBackdropEl: document.getElementById('game-menu-backdrop'),
    gameMenuClockEl: document.getElementById('game-menu-clock'),
    soundRow: document.getElementById('sound-row'),
    soundBtn: document.getElementById('sound-btn'),
    difficultyBtn: document.getElementById('difficulty-btn'),
    scenesBtn: document.getElementById('scenes-btn'),
    helpBtn: document.getElementById('help-btn'),
    soundVolume: document.getElementById('sound-volume'),
    menuResumeBtn: document.getElementById('menu-resume-btn'),
    menuSaveBtn: document.getElementById('menu-save-btn'),
    scenarioRandomBtn: document.getElementById('scenario-random-btn'),
    scenarioRepeatBtn: document.getElementById('scenario-repeat-btn'),
    resetSaveBtn: document.getElementById('reset-save-btn'),
    fullscreenBtn: document.getElementById('fullscreen-btn'),
    screenBtn: document.getElementById('screen-btn'),
    devPanelToggleBtn: document.getElementById('dev-panel-toggle-btn'),
    devPanelBodyEl: document.getElementById('dev-panel-body')
  };

  let menuOpen = false;
  let resetArmed = false;
  let resetArmTimer = null;
  let lastStatusesKey = '';
  let campPanelUI = null;

  function disarmResetBtn() {
    resetArmed = false;
    if (resetArmTimer) {
      clearTimeout(resetArmTimer);
      resetArmTimer = null;
    }
    if (els.resetSaveBtn) els.resetSaveBtn.textContent = 'Nowa gra';
  }

  /** Informacja na dole ekranu. Nie gaśnie sama: zamyka ją krzyżyk albo następna. */
  let toastTimer = 0;

  /** `note`: dopisek o misji, czerwony, w osobnym wierszu. `isBrief`: wynik przeszukiwania znika sam (Arek). */
  function showSearchToast(message, note = '', isBrief = false) {
    clearTimeout(toastTimer);
    if (message && isBrief) toastTimer = setTimeout(() => showSearchToast(''), Math.min(9000, 3000 + (message.length + note.length) * 45));
    if (message) gameLog.add(note ? `${message} ${note}` : message);
    const span = els.searchToastEl.querySelector('span');
    span.textContent = message || '';
    if (note) span.appendChild(Object.assign(document.createElement('span'), { className: 'toast-mission', textContent: note }));
    els.searchToastEl.classList.toggle('hidden', !message);
  }
  els.searchToastEl.querySelector('button').addEventListener('click', () => showSearchToast(''));

  function isFullscreenActive() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  /** iPhone nie ma pełnego ekranu dla stron, a gra z ekranu początkowego już go zajmuje: przycisk nic by tam nie dał. */
  const canFillScreen = Boolean(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)
    && !window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;

  function syncFullscreenBtn() {
    els.screenBtn.hidden = !canFillScreen || isFullscreenActive();
    if (!els.fullscreenBtn) return;
    els.fullscreenBtn.textContent = isFullscreenActive() ? '[×] Okno' : '[⛶] Pełny ekran';
  }

  /** Działa tylko w pełnym ekranie i nie w każdej przeglądarce; bez blokady gracz obraca telefon sam. */
  function lockLandscape() {
    if (screen.orientation && typeof screen.orientation.lock === 'function') screen.orientation.lock('landscape').catch(() => {});
  }

  /** Dotknięcie prośby o obrót. */
  function goLandscape() {
    if (isFullscreenActive()) lockLandscape();
    else toggleFullscreen();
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
        lockLandscape();
      } else {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) await exit.call(document);
      }
    } catch (_err) {
      showSearchToast('Przeglądarka zablokowała pełny ekran.');
      els.screenBtn.querySelector('span').textContent = 'przeglądarka nie pozwala'; // na ekranie startowym nie widać powiadomień
    } finally {
      syncFullscreenBtn();
      setTimeout(() => {
        if (onResizeRequested) onResizeRequested();
      }, 60);
    }
  }

  function syncClockAndStatusHud(severityOverride = null) {
    if (els.gameMenuClockEl && menuOpen) {
      els.gameMenuClockEl.textContent = getFormattedGameClock(weatherState).label;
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
    if (els.mobileModeBtn) {
      els.mobileModeBtn.classList.toggle('hidden', isDesktop);
      els.mobileModeBtn.textContent = mode === MobileControlMode.PAD
        ? 'Sterowanie: przełącz na Dotyk'
        : 'Sterowanie: przełącz na Pad';
      els.mobileModeBtn.setAttribute('aria-pressed', mode === MobileControlMode.PAD ? 'true' : 'false');
    }
    if (els.joystickWrapEl) {
      const hasJoystick = !isDesktop && mode === MobileControlMode.PAD;
      els.joystickWrapEl.classList.toggle('hidden', !hasJoystick);
      document.body.dataset.pad = hasJoystick ? 'on' : 'off';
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
          enter: activeTrigger.isJammed ? 'Przeszukaj' : 'Wejdź',
          exit: 'Wyjdź',
          collect_wood: 'Przeszukaj',
          chop_tree: 'Porąb',
          collect_deer: 'Zbierz',
          collect_drop: 'Podnieś',
          gap: 'Przeszukaj',
          paper: 'Przeczytaj',
          guitar: 'Weźcie',
          crouch: 'Skulcie się',
          shore: 'Nabierz',
          generator: 'Sprawdź'
        };
        const isShed = activeTrigger.action === 'enter' && activeTrigger.building.shelterOnly && !activeTrigger.isJammed;
        const shortLabel = (isShed ? 'Schroń się' : actionLabels[activeTrigger.action])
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

  /** Przycisk pod prawym kciukiem przy joysticku: ta sama czynność, co przy rodzinie, albo strzał do wybranej sarny. */
  function syncPadAction(hasHuntTarget) {
    const btn = els.padActionBtn;
    const isReady = els.mobileActionBtn.getAttribute('aria-disabled') === 'false';
    btn.hidden = document.body.dataset.pad !== 'on' || !(isReady || hasHuntTarget);
    const label = isReady ? els.mobileActionBtn.textContent : 'Poluj';
    if (!btn.hidden && btn.textContent !== label) btn.textContent = label;
  }

  /** Słowo czynności stoi tuż obok postaci i idzie razem z nimi. */
  function placeActionNearFamily() {
    const points = Object.values(getFamilyPoints());
    const x = Math.round(Math.max(...points.map((p) => p.x)) + 10);
    const y = Math.round(points.reduce((sum, p) => sum + p.y, 0) / points.length - 24);
    for (const btn of [els.mobileActionBtn, els.entryPromptBtn]) {
      btn.style.setProperty('--near-x', `${Math.min(x, window.innerWidth - 130)}px`);
      btn.style.setProperty('--near-y', `${y}px`);
    }
    const left = Math.min(...points.map((p) => p.x)) - 8;
    for (const btn of [els.mobileLightBtn, els.torchBtn]) {
      btn.style.setProperty('--light-x', `${Math.max(Math.round(left), 130)}px`);
      btn.style.setProperty('--light-y', `${y + 2}px`);
    }
  }

  /**
   * Latarka i pochodnia po prawej, pod „rodzina”: zapalenie, gdy jest ciemno, zgaszenie, gdy świecą.
   * Światło zapomniane w jasnym miejscu (`isForgotten`) przypomina o sobie słowem przy rodzinie.
   */
  function syncLightButton(isDark, isForgotten) {
    const { flashlight, torch } = survivalState;
    const isTooWet = locationState.mode !== 'interior' && getWeatherSeverityInfo(weatherState).isDownpour;
    const hasTorch = torch.burnHoursLeft > 0 || inventory.wood >= 1;
    const isLit = flashlight.active || torch.active;
    const show = (btn, isOn, canLight, label) => {
      btn.classList.toggle('hidden', !isOn && !(isDark && !isLit && canLight));
      btn.classList.toggle('is-forgotten', isOn && isForgotten);
      btn.setAttribute('aria-pressed', String(isOn));
      if (btn.textContent !== label) btn.textContent = label;
    };
    show(els.mobileLightBtn, flashlight.active, true, flashlight.active ? 'zgaś latarkę' : 'zapal latarkę');
    const torchLabel = torch.burnHoursLeft > 0 ? 'zapal pochodnię' : 'pochodnia, 1 opał';
    show(els.torchBtn, torch.active, hasTorch && !isTooWet, torch.active ? 'zgaś pochodnię' : torchLabel);
    syncHouseLightButton();
  }

  /** Ciemny dom bez prądu i co kosztuje w nim światło; `null`, gdy nie ma czego oświetlać. */
  function getTorchOffer() {
    const interior = locationState.mode === 'interior' ? locationState.activeInterior : null;
    if (!interior || interior.shelterOnly || !isDarkHere()) return null;
    return { cost: getTorchCost(survivalState, entryState.targetBuilding.id) };
  }

  function syncHouseLightButton() {
    const offer = getTorchOffer();
    const isPayable = offer && Object.entries(offer.cost).every(([key, n]) => (inventory[key] ?? 0) >= n);
    els.houseLightBtn.classList.toggle('hidden', !isPayable);
    if (!isPayable) return;
    const { parts, wood } = offer.cost;
    const label = `pochodnie na ścianach, ${parts ? `${parts} ${parts === 1 ? 'część' : 'części'} i ` : ''}${wood} opał`;
    if (els.houseLightBtn.textContent !== label) els.houseLightBtn.textContent = label;
  }

  /** Chora noga w „Postoju”: ile jeszcze, okład i wyprawa po zapasy; `null`, gdy wszyscy chodzą. */
  function getLegOffer() {
    const role = getLaidUp(survivalState.members);
    if (!role || locationState.mode !== 'interior') return null;
    const { gameHours } = weatherState;
    return {
      role,
      goer: getTripRole(survivalState.members),
      injury: survivalState.members[role].injury,
      careObstacle: getCareObstacle(survivalState.leg, inventory, gameHours),
      tripObstacle: getTripObstacle(survivalState, { gameHours, isDownpour: getWeatherSeverityInfo(weatherState).isDownpour })
    };
  }

  /** Czemu nikt nie pójdzie po Opał; `''`, gdy można, `null`, gdy nie trzeba albo rodzina jest na dworze. */
  function getWoodTripObstacle() {
    if (locationState.mode !== 'interior') return null;
    return getWoodObstacle(survivalState, inventory, {
      gameHours: weatherState.gameHours,
      isDownpour: getWeatherSeverityInfo(weatherState).isDownpour,
      isHail: getHail(weatherState).fall > 0
    });
  }

  /** Godziny wyprawy: w domu czas płynie jak na czekaniu, a scena pokazuje tych, którzy zostali. */
  function passTrip(hours, away, onEnd, isErrand = false) {
    waitUnderRoof(survivalState, inventory, hours, getHousePower());
    const from = weatherState.gameHours;
    skipHours(hours);
    playRestScene({ kind: 'trip', away, isErrand, from, to: weatherState.gameHours, isWarm: false, isSnowy: isSnowy(), onEnd: () => {
      onEnd();
      syncClockAndStatusHud();
      saveRest();
    } });
  }

  function lightHouse() {
    if (!getTorchOffer()) return { ok: false, message: 'Tu już jest jasno.' };
    return lightTorches(survivalState, inventory, entryState.targetBuilding.id, locationState.activeInterior.currentFloor, weatherState.gameHours);
  }

  /** Siekiera stoi po prawej tylko przy drzewach albo gdy Ojciec trzyma ją w ręku. */
  function syncAxeButton(isNearTree, isHeld) {
    const btn = els.axeBtn;
    btn.classList.toggle('hidden', !isNearTree && !isHeld);
    btn.setAttribute('aria-pressed', String(isHeld));
    const key = getCurrentLayout().mode === LayoutMode.DESKTOP ? '[q] ' : '';
    const label = key + (isHeld ? 'schowaj siekierę' : 'siekiera');
    if (btn.textContent !== label) btn.textContent = label;
  }

  function switchAxe() {
    if (!menuOpen && !isCardBlocking() && entryState.transition === 'idle') onAxeSwitch();
  }

  /** Rozpala albo gasi pochodnię. */
  function switchTorch() {
    if (survivalState.torch.active) return putOutTorch(survivalState);
    return igniteTorch(survivalState, inventory, getWeatherSeverityInfo(weatherState).isDownpour, locationState.mode === 'interior');
  }

  function switchFlashlight() {
    const res = toggleFlashlight(survivalState);
    showSearchToast(res.message);
    if (campPanelUI && campPanelUI.isOpen()) {
      campPanelUI.setFeedback(res.message);
      refreshCampPanel();
    }
    syncClockAndStatusHud();
  }

  /** Upał albo łagodna, spokojna pogoda: opowieść obejdzie się bez ognia. */
  const isWarmSpell = () => weatherState.type === 'heat' || getNightSign(weatherState, isSnowy()).mood === 'mild';
  function buildCampPanelSnapshot() {
    const severity = getWeatherSeverityInfo(weatherState);
    return {
      points: getFamilyPoints(),
      clockLabel: getFormattedGameClock(weatherState).label,
      survivalState,
      inventory,
      isInterior: locationState.mode === 'interior',
      powerHours: getHousePower(),
      canPower: canPowerHouse(),
      torchOffer: getTorchOffer(),
      legOffer: getLegOffer(),
      woodObstacle: getWoodTripObstacle(),
      roadWeather: getRoadWeather(),
      isFlooded: locationState.mode === 'interior' && Boolean(getFloodAtShelter()),
      isSnowy: isSnowy(),
      nightKind: getCurrentNightKind(),
      isFirstNight: isFirstNight(),
      nightMood: getNightSign(weatherState, isSnowy()).mood,
      isWarm: isWarmSpell(),
      gameHours: weatherState.gameHours,
      weather: describeWeather(severity, getOutdoorCold(severity, false)),
      weatherEffects: describeWeatherEffects(severity, getOutdoorCold(severity, false), locationState.mode === 'interior'),
      march: describeMarch(survivalState, inventory, severity, locationState.mode === 'interior', getGroundNote()),
      isDownpour: severity.isDownpour,
      chronicle: dialogueState.chronicle
    };
  }

  function refreshCampPanel() {
    if (!campPanelUI) return;
    campPanelUI.render(buildCampPanelSnapshot());
  }

  function applyCampActionFeedback(res, chronicleRole, chronicleKind) {
    syncClockAndStatusHud();
    if (res && res.message) {
      if (campPanelUI) campPanelUI.setFeedback(res.message);
      showSearchToast(res.message);
      if (res.ok && chronicleRole) {
        recordChronicle(dialogueState, { kind: chronicleKind || 'action', speakerRole: chronicleRole, text: res.message });
      }
    }
    refreshCampPanel();
    return res;
  }

  /** Przesuwa zegar z pogodą i stan świata. */
  function skipHours(hours) {
    const cycleBefore = weatherState._cycle;
    advanceWeather(weatherState, (hours * 60) / gameTimeScale, gameTimeScale);
    onTimeSkipped(cycleBefore);
    syncClockAndStatusHud();
  }

  /** Potrzeby policzył już odpoczynek; tu rusza zegar z pogodą, Kronika i scena upływu czasu (js/restScene.js). */
  function passRest(hours, message, kind, scene) {
    const from = weatherState.gameHours;
    const wasSnowy = isSnowy();
    skipHours(hours);
    recordChronicle(dialogueState, { kind, speakerRole: 'mother', text: message });
    playRestScene({ ...scene, from, to: weatherState.gameHours, isSnowy: wasSnowy });
  }

  function getRoadWeather() {
    const severity = getWeatherSeverityInfo(weatherState);
    return { ...severity, coldMultiplier: getOutdoorCold(severity), hungerMultiplier: getGroundHunger(), heat: getHeatMode() };
  }

  /** Nowa gra zaczyna się wieczorem, więc pierwszy sen trwa do świtu. */
  const isFirstNight = () => weatherState.startHour > 12 && survivalState.meals.wokeAt === null && weatherState.gameHours < 28;
  const getCurrentNightKind = () => getNightKind(isSnowy(), getWeatherSeverityInfo(weatherState).coldMultiplier);

  /** W gradzie nikt nie siada na drodze: najpierw dach. */
  const getHailRefusal = () => (isHailClose() ? applyCampActionFeedback({ ok: false, message: 'Nie w taki grad. Najpierw trzeba znaleźć dach.' }, null, 'rest') : null);

  function eatTogether(mealId) {
    const refusal = getHailRefusal();
    if (refusal) return refusal;
    const powerHours = getHousePower();
    const env = locationState.mode === 'interior' ? { isInterior: true, hasFire: powerHours > 0, powerHours } : { ...getRoadWeather(), isInterior: false };
    const res = eatSharedMeal(survivalState, inventory, weatherState.gameHours, env, mealId);
    if (res.ok) passRest(res.hours, res.message, 'rest', { kind: 'meal', meal: res.meal, isWarm: res.hasFire });
    return applyCampActionFeedback(res, null, 'rest');
  }

  /**
   * Pogoda załamała się w środku snu bez ognia. Zegar rusza dopiero po scenie, żeby nie było widać deszczu
   * przed przebudzeniem, a potrzeby za całą noc liczą się po wyborze: rozpalić albo marznąć do rana.
   */
  function startBrokenNight(breaksIn) {
    const evening = weatherState.gameHours;
    const { type } = weatherState.nextFront;
    const finish = (mode) => {
      const res = restInShelter(survivalState, inventory, mode, 0, 'usual', evening, mode === 'night' ? WAKE_WOOD : null);
      if (res.ok) {
        passRest(getHoursAfterBreak(breaksIn), res.message, 'rest', { kind: 'sleep', isWarm: mode === 'night', isWoken: true });
        wakeWithMission();
        saveRest();
      }
      applyCampActionFeedback(res, null, 'rest');
    };
    recordChronicle(dialogueState, { kind: 'rest', speakerRole: 'mother', text: 'Noc zapowiadała się ciepła, więc rodzina położyła się bez ognia.' });
    playRestScene({
      kind: 'sleep', isMild: true, isBroken: true, isWarm: false, isSnowy: false, from: evening, to: evening + breaksIn,
      onEnd: () => {
        skipHours(Math.max(0, evening + breaksIn - weatherState.gameHours));
        onNightBreak({ type, canBurn: inventory.wood >= WAKE_WOOD, finish });
      }
    });
    return { ok: true };
  }

  /** Po nocy pod dachem coś może się popsuć (js/missions.js). W szopie nie ma okien ani komina. */
  function wakeWithMission() {
    const isHouse = locationState.mode === 'interior' && !locationState.activeInterior?.shelterOnly;
    const line = startOnRest(survivalState.missions, survivalState.members, { gameHours: weatherState.gameHours, house: isHouse ? locationState.locationId : null, rng: survivalRng });
    if (line) queueDialogue(dialogueState, line);
  }

  /** `mode`: 'short', 'night' albo 'cold' (noc bez ognia); w drodze zawsze postój na `hoursWanted` godzin. */
  function rest(mode, hoursWanted = 1) {
    const refusal = getHailRefusal();
    if (refusal) return refusal;
    const sheltered = locationState.mode === 'interior';
    // W zalanym domu da się spać na suchym piętrze albo poddaszu (zgoda Arka), ale nie gotować
    const isDryFloor = (locationState.activeInterior?.currentFloor ?? 0) > 0;
    if (sheltered && getFloodAtShelter() && !isDryFloor) return applyCampActionFeedback({ ok: false, message: FLOODED_SHELTER_TEXT }, null, 'rest');
    const sign = getNightSign(weatherState, isSnowy());
    if (sheltered && mode === 'cold' && sign.mood === 'mild') {
      if (sign.breaksIn) return startBrokenNight(sign.breaksIn);
      mode = 'mild';
    }
    const res = sheltered
      ? restInShelter(survivalState, inventory, mode, getHousePower(), getCurrentNightKind(), weatherState.gameHours, null, getNightHours(isFirstNight(), weatherState.gameHours))
      : restOnRoad(survivalState, inventory, getRoadWeather(), hoursWanted, { hoursToRain: getHoursToRain(), rng: survivalRng });
    if (res && res.ok) {
      const hours = Number.isFinite(res.hours) ? res.hours : 2;
      const kind = sheltered && mode !== 'short' ? 'sleep' : 'stop';
      passRest(hours, res.message, 'rest', { kind, isWarm: mode === 'night', isPowered: mode === 'night' && res.wood === 0, isMild: mode === 'mild', onEnd: sheltered ? null : () => onRoadStop(hours) });
      if (sheltered && mode !== 'short') wakeWithMission();
      if (sheltered) saveRest(); // zapis gry daje tylko odpoczynek pod dachem, także przy gotowaniu
    }
    applyCampActionFeedback(res, null, 'rest');
    return res;
  }

  /** Dziennik dostaje też stan sprzed czynności, żeby było widać, co zmieniła. */
  const logBefore = (handlers) => Object.fromEntries(Object.entries(handlers).map(([name, run]) => [name, (...args) => {
    if (name !== 'onClose') gameLog.add(`przed: ${name.slice(2)}${args.length ? ` ${args.join(' ')}` : ''}`);
    return run(...args);
  }]));

  campPanelUI = createCampPanelUI(logBefore({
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
      const refusal = getHailRefusal();
      if (refusal) return refusal;
      if (locationState.mode === 'interior' && getFloodAtShelter()) return applyCampActionFeedback({ ok: false, message: FLOODED_SHELTER_TEXT }, null, 'cook');
      const res = cookMealByMother(survivalState, inventory, recipeId, locationState.mode === 'interior', getHousePower(), weatherState.gameHours);
      if (res.ok) {
        passRest(res.hours, res.message, 'cook', { kind: 'cook', dish: res.recipe.of ?? res.recipe.id, isWarm: true, isPowered: getHousePower() > 0 });
        saveRest();
      }
      return applyCampActionFeedback(res, null, 'cook');
    },
    onMeltSnow() {
      const res = meltSnow(survivalState, inventory, getHousePower());
      if (res.ok) passTime(res.minutes);
      return applyCampActionFeedback(res, res.ok ? 'mother' : null, 'cook');
    },
    onMendClothes() {
      const res = mendMission(survivalState.missions, { inventory, members: survivalState.members, isSheltered: locationState.mode === 'interior', gameHours: weatherState.gameHours });
      if (res.ok) {
        const from = weatherState.gameHours;
        passTime(res.minutes);
        playRestScene({ kind: 'mend', garment: res.id, from, to: weatherState.gameHours, isWarm: false, isSnowy: isSnowy() });
      }
      return applyCampActionFeedback(res, res.ok ? res.mender : null, 'craft');
    },
    onStraightenCrowbar() {
      const res = straightenCrowbar(survivalState, inventory);
      return applyCampActionFeedback(res, res.ok ? 'father' : null, 'craft');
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
      const res = switchTorch();
      return applyCampActionFeedback(res, res.ok ? 'mother' : null, 'light');
    },
    onLightHouse() {
      return applyCampActionFeedback(lightHouse(), 'father', 'light');
    },
    onPutOutTorch() {
      return applyCampActionFeedback(switchTorch(), null, 'light');
    },
    onRest: rest,
    onWait(hours) {
      const isDryFloor = (locationState.activeInterior?.currentFloor ?? 0) > 0;
      if (getFloodAtShelter() && !isDryFloor) return applyCampActionFeedback({ ok: false, message: FLOODED_SHELTER_TEXT }, null, 'rest');
      const res = waitUnderRoof(survivalState, inventory, hours, getHousePower());
      passRest(res.hours, res.message, 'rest', { kind: 'stop', isWarm: false });
      saveRest();
      return applyCampActionFeedback(res, null, 'rest');
    },
    onCareForLeg() {
      const res = careForLeg(survivalState, inventory, weatherState.gameHours);
      if (res.ok) passTime(res.minutes);
      return applyCampActionFeedback(res, res.ok ? res.role : null, 'care');
    },
    onWoodTrip() {
      onWoodTripStart();
      return { ok: true };
    },
    onTrip() {
      onTripStart();
      return { ok: true };
    },
    onTogether(id) {
      const refusal = getHailRefusal();
      if (refusal) return refusal;
      const isDryFloor = (locationState.activeInterior?.currentFloor ?? 0) > 0;
      if (getFloodAtShelter() && !isDryFloor) return applyCampActionFeedback({ ok: false, message: FLOODED_SHELTER_TEXT }, null, 'rest');
      const powerHours = getHousePower();
      const isWarm = isWarmSpell();
      const res = spendTimeTogether(survivalState, inventory, id, powerHours, isWarm);
      if (res.ok) {
        passRest(res.hours, res.message, 'rest', { kind: 'together', activity: id, isWarm: res.isLit, isFireless: !res.isLit });
      }
      return applyCampActionFeedback(res, null, 'rest');
    },
    onEatTogether: eatTogether,
    onDropResource(key) {
      if (!spendResource(inventory, key, 1)) return { ok: false };
      ctx.leaveOnGround(key);
      const msg = `Wyrzucono 1 szt.: ${RESOURCE_LABELS[key] || key}. Leży obok, można podnieść.`;
      syncClockAndStatusHud();
      if (campPanelUI) campPanelUI.setFeedback(msg);
      refreshCampPanel();
      showSearchToast(msg);
      return { ok: true, message: msg };
    },
    onClose() {
    }
  }));

  /** Karta wyboru zatrzymuje grę; menu szopy nie, więc przy nim działa panel rodziny i menu gry. */
  const isCardBlocking = () => Boolean(exteriorSearchState.activeEvent && !exteriorSearchState.activeEvent.shelter);

  /** `module`: widok, od którego panel się zaczyna i na którym × go zamyka (szopa otwiera od razu „Postój” albo „Posiłki”). */
  function toggleCampPanel(module = 'family') {
    if (!campPanelUI) return;
    if (campPanelUI.isOpen()) {
      campPanelUI.close();
      return;
    }
    if (menuOpen || entryState.transition !== 'idle' || isCardBlocking()) return;
    clearNavPath();
    const input = getInput ? getInput() : null;
    if (input) input.clearMoveTarget();
    campPanelUI.render(buildCampPanelSnapshot());
    campPanelUI.open(module);
  }

  /** Poziom trudności jednym przyciskiem: dotknięcie daje następny i działa od razu. */
  function syncDifficultyBtn() {
    const { name, hint } = getDifficulty(survivalState);
    els.difficultyBtn.replaceChildren(`Trudność: ${name}`, Object.assign(document.createElement('small'), { textContent: hint }));
  }

  /** Scenki przy szukaniu i zmianie pogody: kto je zna, może grać bez przerywania. */
  function syncScenesBtn() {
    const isOn = getScenesOn();
    els.scenesBtn.replaceChildren(`Scenki: ${isOn ? 'włączone' : 'wyłączone'}`, Object.assign(document.createElement('small'), {
      textContent: isOn ? 'gra czeka na ×' : 'gra się nie zatrzymuje'
    }));
  }

  function syncSoundRow() {
    const { volume, isMuted } = audio.getSettings();
    const isSilent = isMuted || volume === 0;
    els.soundRow.classList.toggle('is-muted', isSilent);
    els.soundBtn.textContent = isSilent ? 'Dźwięk: nie' : 'Dźwięk: tak';
    els.soundBtn.setAttribute('aria-pressed', String(!isSilent));
    els.soundVolume.value = volume;
  }

  function openGameMenu() {
    if (menuOpen) return;
    if (campPanelUI && campPanelUI.isOpen()) return;
    if (isCardBlocking() || entryState.transition !== 'idle') return;
    menuOpen = true;
    disarmResetBtn();
    clearNavPath();
    const input = getInput ? getInput() : null;
    if (input) input.clearMoveTarget();
    if (els.gameMenuClockEl) {
      els.gameMenuClockEl.textContent = getFormattedGameClock(weatherState).label;
    }
    syncFullscreenBtn();
    syncSoundRow();
    syncDifficultyBtn();
    syncScenesBtn();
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

  // Skróty globalne: [P] Pauza, [F] Latarka Ojca, [Q] Siekiera, [Esc] Menu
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
      } else if ((!campPanelUI || !campPanelUI.isOpen()) && !isCardBlocking() && entryState.transition === 'idle') {
        e.preventDefault();
        e.stopImmediatePropagation();
        openGameMenu();
      }
      return;
    }
    if (k === 'f') {
      if (!menuOpen && !isCardBlocking() && entryState.transition === 'idle') {
        e.preventDefault();
        switchFlashlight();
      }
      return;
    }
    if (k === 'q') {
      switchAxe();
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
      if (isCardBlocking()) return;
      if (entryState.transition === 'idle') {
        e.preventDefault();
        e.stopImmediatePropagation();
        openGameMenu();
      }
    }
  }, true);

  // Listenery przycisków Menu, panelu Rodzina i Pełny ekran
  if (els.menuBtn) {
    els.menuBtn.addEventListener('click', () => {
      els.menuBtn.blur();
      if (menuOpen) closeGameMenu();
      else openGameMenu();
    });
  }
  els.soundBtn.addEventListener('click', () => {
    els.soundBtn.blur();
    audio.toggleMute();
    syncSoundRow();
  });
  els.difficultyBtn.addEventListener('click', () => {
    els.difficultyBtn.blur();
    const at = DIFFICULTIES.findIndex(({ id }) => id === survivalState.difficulty);
    setDifficulty(DIFFICULTIES[(at + 1) % DIFFICULTIES.length].id);
    syncDifficultyBtn();
  });
  els.scenesBtn.addEventListener('click', () => {
    els.scenesBtn.blur();
    setScenesOn(!getScenesOn());
    syncScenesBtn();
  });
  els.helpBtn.addEventListener('click', () => {
    els.helpBtn.blur();
    onHelp();
  });
  els.soundVolume.addEventListener('input', () => {
    audio.setVolume(Number(els.soundVolume.value));
    syncSoundRow();
  });
  // Suwak nie zatrzymuje klawiatury dla siebie, inaczej Esc nie zamknie menu
  els.soundVolume.addEventListener('change', () => els.soundVolume.blur());
  els.copyLogBtn.addEventListener('click', async () => {
    els.copyLogBtn.blur();
    gameLog.add('kopia dziennika');
    const isCopied = await copyText(gameLog.getText(getLogDetails()));
    els.copyLogBtn.textContent = isCopied ? 'Skopiowano, wklej na czacie' : 'Przeglądarka nie pozwala kopiować';
    setTimeout(() => { els.copyLogBtn.textContent = 'Kopiuj dziennik'; }, 3000);
  });
  els.familyBtn.addEventListener('click', () => {
    els.familyBtn.blur();
    toggleCampPanel();
  });
  els.mobileLightBtn.addEventListener('click', () => {
    els.mobileLightBtn.blur();
    if (!menuOpen && !isCardBlocking() && entryState.transition === 'idle') switchFlashlight();
  });
  els.axeBtn.addEventListener('click', () => {
    els.axeBtn.blur();
    switchAxe();
  });
  els.houseLightBtn.addEventListener('click', () => {
    els.houseLightBtn.blur();
    if (menuOpen || isCardBlocking() || entryState.transition !== 'idle') return;
    applyCampActionFeedback(lightHouse(), 'father', 'light');
  });
  els.torchBtn.addEventListener('click', () => {
    els.torchBtn.blur();
    if (menuOpen || isCardBlocking() || entryState.transition !== 'idle') return;
    showSearchToast(switchTorch().message);
    syncClockAndStatusHud();
  });
  if (els.menuResumeBtn) {
    els.menuResumeBtn.addEventListener('click', () => {
      els.menuResumeBtn.blur();
      closeGameMenu();
    });
  }
  if (els.menuSaveBtn) {
    els.menuSaveBtn.addEventListener('click', () => {
      els.menuSaveBtn.blur();
      saveRest();
      showSearchToast('[Dev] Stan gry zapisany.');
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
      clearSave();
      gameLog.clear();
      window.location.reload();
    });
  }
  // Scenariusze testowe zaczynają grę od nowa, więc losowanie wymaga drugiego stuknięcia
  const startScenario = (number) => {
    clearSave();
    gameLog.clear();
    window.location.search = `?test=${number}`;
  };
  let isScenarioArmed = false;
  els.scenarioRandomBtn.addEventListener('click', () => {
    if (!isScenarioArmed && !getActiveScenario()) {
      isScenarioArmed = true;
      els.scenarioRandomBtn.textContent = 'Skasuje grę. Jeszcze raz?';
      return;
    }
    startScenario(1000 + (seedToUint32(createNewWorldSeed()) % 9000));
  });
  els.scenarioRepeatBtn.classList.toggle('hidden', !getActiveScenario());
  els.scenarioRepeatBtn.textContent = `Powtórz ${getActiveScenario()}`;
  els.scenarioRepeatBtn.addEventListener('click', () => startScenario(getActiveScenario()));
  els.screenBtn.addEventListener('click', () => {
    els.screenBtn.blur();
    toggleFullscreen();
  });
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
  syncFullscreenBtn();
  syncClockAndStatusHud();

  return {
    els,
    isMenuOpen: () => menuOpen,
    isCampOpen: () => Boolean(campPanelUI && campPanelUI.isOpen()),
    getPanelModule: () => campPanelUI?.getModule() ?? null,
    closeCampPanel: () => { if (campPanelUI) campPanelUI.close(); },
    toggleCampPanel,
    toggleFullscreen,
    goLandscape,
    openGameMenu,
    closeGameMenu,
    syncClockAndStatusHud,
    syncClockHudPosition,
    syncMobileControlsUi,
    syncEntryPrompt,
    syncPadAction,
    syncLightButton,
    passTrip,
    getWoodTripObstacle,
    syncAxeButton,
    placeActionNearFamily,
    syncFullscreenBtn,
    refreshCampPanel,
    showSearchToast,
  };
}
