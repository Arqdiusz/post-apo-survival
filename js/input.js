// input.js — wieloplatformowe sterowanie (PC + Mobile Dotyk/Pad) oraz responsywny layout 960x540.
// Zgodne z docs/UI_CONTROLS_SPEC.md (sekcje 2, 3 i 6.1). Natywny moduł ES6, zero bundlerów.

export const DEFAULT_LOGICAL_W = 960;
export const DEFAULT_LOGICAL_H = 540;
export const DESKTOP_MIN_WIDTH = 820;
const PORTRAIT_MAX_PIXELS = 600000;
export const JOYSTICK_DEAD_ZONE = 0.18;
export const JOYSTICK_MAX_RADIUS_RATIO = 0.34;
export const TAP_MOVE_THRESHOLD_PX = 12;
export const MOVE_TARGET_ARRIVAL_RADIUS = 3.5;

const MARKER_COLOR = '#b89a62';
const MARKER_SHADOW_COLOR = 'rgba(20, 18, 14, 0.55)';
const MARKER_PULSE_SPEED = 5.0;
const MARKER_PULSE_AMPLITUDE = 0.1;
const MARKER_RADIUS_EXTERIOR = 5;
const MARKER_RADIUS_INTERIOR = 3.5;

export const InputSource = Object.freeze({
  KEYBOARD: 'keyboard',
  MOUSE: 'mouse',
  TOUCH: 'touch',
  UI: 'ui'
});

export const MobileControlMode = Object.freeze({
  TOUCH: 'touch',
  PAD: 'pad'
});

export const LayoutMode = Object.freeze({
  DESKTOP: 'desktop',
  MOBILE_LANDSCAPE: 'mobile-landscape',
  MOBILE_PORTRAIT: 'mobile-portrait'
});

export const MOBILE_MODE_STORAGE_KEY = 'ui.mobileControlMode';

const VALID_MOBILE_MODES = new Set([MobileControlMode.TOUCH, MobileControlMode.PAD]);

function getStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Odczytuje zapisany tryb sterowania mobilnego z localStorage.
 * Bezpieczne w trybie prywatnym i w środowisku Node.js.
 */
export function loadMobileControlMode() {
  const storage = getStorage();
  if (!storage) return MobileControlMode.TOUCH;
  try {
    const raw = storage.getItem(MOBILE_MODE_STORAGE_KEY);
    if (VALID_MOBILE_MODES.has(raw)) return raw;
  } catch {
    return MobileControlMode.TOUCH;
  }
  return MobileControlMode.TOUCH;
}

/**
 * Zapisuje wybrany tryb sterowania mobilnego w localStorage.
 */
export function saveMobileControlMode(mode) {
  const normalized = VALID_MOBILE_MODES.has(mode) ? mode : MobileControlMode.TOUCH;
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(MOBILE_MODE_STORAGE_KEY, normalized);
    return true;
  } catch {
    return false;
  }
}

/**
 * Tworzy domyślną strukturę stanu wejścia wspólną dla PC i urządzeń mobilnych.
 */
export function createInputState(mobileMode = loadMobileControlMode()) {
  const safeMode = VALID_MOBILE_MODES.has(mobileMode) ? mobileMode : MobileControlMode.TOUCH;
  return {
    move: { x: 0, y: 0 },
    moveTarget: null,
    contextPressed: false,
    panelPressed: false,
    cancelPressed: false,
    choiceIndex: -1,
    pointerWorld: { x: 0, y: 0 },
    secondaryHeld: false,
    source: InputSource.KEYBOARD,
    mobileMode: safeMode
  };
}

/**
 * Wykrywa urządzenie dotykowe (telefon/tablet):
 * pointer: coarse lub mały ekran (< 820 px) z obsługą dotyku.
 */
export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      return true;
    }
  } catch {
    // ignoruj błędy matchMedia w starszych środowiskach
  }
  const hasTouchApi =
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints) > 0);
  const vw = window.innerWidth || 0;
  const vh = window.innerHeight || 0;
  return Boolean(hasTouchApi && (vw < DESKTOP_MIN_WIDTH || vh < DESKTOP_MIN_WIDTH));
}

/** Parzyście, żeby środek kadru wypadał na całym pikselu; w górę, żeby nie został pusty brzeg. */
const toEven = (n) => Math.ceil(n / 2) * 2;

/**
 * Oblicza układ gry dla zadanego viewportu: rozmiar bufora (viewW × viewH) i jego skalę w CSS.
 * W poziomie i na komputerze bufor ma 960x540, w pionie tyle, ile mieści ekran.
 */
export function computeViewportLayout(
  viewportW,
  viewportH,
  logicalW = DEFAULT_LOGICAL_W,
  logicalH = DEFAULT_LOGICAL_H,
  isTouch = false
) {
  const vw = Math.max(1, Math.round(Number(viewportW) || logicalW));
  const vh = Math.max(1, Math.round(Number(viewportH) || logicalH));
  const lw = Math.max(1, Number(logicalW) || DEFAULT_LOGICAL_W);
  const lh = Math.max(1, Number(logicalH) || DEFAULT_LOGICAL_H);
  const touch = Boolean(isTouch);

  if (!touch && vw >= DESKTOP_MIN_WIDTH) {
    const canvasScale = Math.min(vw / lw, vh / lh);
    return {
      mode: LayoutMode.DESKTOP,
      stageW: vw,
      stageH: vh,
      viewW: lw,
      viewH: lh,
      canvasW: Math.max(1, Math.floor(lw * canvasScale)),
      canvasH: Math.max(1, Math.floor(lh * canvasScale)),
      canvasScale,
      isTouch: false
    };
  }

  if (vh > vw) {
    // Piksel gry = piksel CSS, więc świat wypełnia cały ekran bez zbliżania; duże tablety dostają większy piksel
    const canvasScale = Math.max(1, Math.sqrt((vw * vh) / PORTRAIT_MAX_PIXELS));
    return {
      mode: LayoutMode.MOBILE_PORTRAIT,
      stageW: vw,
      stageH: vh,
      viewW: toEven(vw / canvasScale),
      viewH: toEven(vh / canvasScale),
      canvasW: Math.ceil(toEven(vw / canvasScale) * canvasScale),
      canvasH: Math.ceil(toEven(vh / canvasScale) * canvasScale),
      canvasScale,
      isTouch: touch
    };
  }

  const canvasScale = Math.max(vw / lw, vh / lh);
  return {
    mode: LayoutMode.MOBILE_LANDSCAPE,
    stageW: vw,
    stageH: vh,
    viewW: lw,
    viewH: lh,
    canvasW: Math.max(1, Math.ceil(lw * canvasScale)),
    canvasH: Math.max(1, Math.ceil(lh * canvasScale)),
    canvasScale,
    isTouch: touch
  };
}

/**
 * Przelicza współrzędne ekranowe (clientX, clientY) na piksel logicznego bufora (bufX, bufY).
 * Działa dokładnie zarówno dla dopasowania contain, jak i przyciętego cover.
 */
export function clientToBufferCoords(
  canvas,
  clientX,
  clientY,
  logicalW = DEFAULT_LOGICAL_W,
  logicalH = DEFAULT_LOGICAL_H
) {
  if (!canvas || typeof canvas.getBoundingClientRect !== 'function') {
    return { bufX: 0, bufY: 0, inside: false };
  }
  const rect = canvas.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return { bufX: 0, bufY: 0, inside: false };
  }
  const bufX = ((clientX - rect.left) / rect.width) * logicalW;
  const bufY = ((clientY - rect.top) / rect.height) * logicalH;
  const inside = bufX >= 0 && bufX <= logicalW && bufY >= 0 && bufY <= logicalH;
  return { bufX, bufY, inside };
}

function isUiHitTarget(target) {
  return Boolean(target && typeof target.closest === 'function' && target.closest('[data-ui-hit]'));
}

function isEditableTarget(target) {
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/**
 * Wieloplatformowy kontroler wejścia:
 * - PC: klawiatura (WASD/strzałki, E, Tab, Esc/Space, 1-3) + mysz (LPM tap/click, PPM secondaryHeld) równocześnie.
 * - Mobile: tryb Dotyk (tap-to-move) lub tryb Pad (joystick 360° z izolowanym pointerId i martwą strefą 0.18).
 */
export class InputController {
  constructor(canvas, uiOrOptions = {}, maybeOptions = null) {
    let resolvedCanvas = canvas;
    let opts = maybeOptions || uiOrOptions || {};

    // Wsparcie dla wywołania z jednym obiektem opcji: new InputController({ canvas, ... })
    if (canvas && typeof canvas === 'object' && !canvas.addEventListener && ('canvas' in canvas || 'onCanvasTap' in canvas)) {
      opts = canvas;
      resolvedCanvas = opts.canvas || null;
    }

    this.canvas = resolvedCanvas || null;
    this.ui = maybeOptions ? uiOrOptions : (opts.ui || null);
    this.windowTarget = opts.windowTarget !== undefined
      ? opts.windowTarget
      : (typeof window !== 'undefined' ? window : null);

    const doc = typeof document !== 'undefined' ? document : null;
    this.joystickZone = opts.joystickZone || null;
    this.joystickBase = opts.joystickBase !== undefined
      ? opts.joystickBase
      : (doc ? doc.getElementById('joystick-base') : null);
    this.joystickKnob = opts.joystickKnob !== undefined
      ? opts.joystickKnob
      : (doc ? doc.getElementById('joystick-knob') : null);

    this.logicalW = Number(opts.logicalW) || DEFAULT_LOGICAL_W;
    this.logicalH = Number(opts.logicalH) || DEFAULT_LOGICAL_H;
    this.deadZone = Number.isFinite(opts.deadZone) ? opts.deadZone : JOYSTICK_DEAD_ZONE;
    this.tapMoveThreshold = Number.isFinite(opts.tapMoveThreshold)
      ? opts.tapMoveThreshold
      : TAP_MOVE_THRESHOLD_PX;
    this.arrivalRadius = Number.isFinite(opts.arrivalRadius)
      ? opts.arrivalRadius
      : MOVE_TARGET_ARRIVAL_RADIUS;

    this.onCanvasTap = typeof opts.onCanvasTap === 'function' ? opts.onCanvasTap : null;
    this.onMobileModeChange = typeof opts.onMobileModeChange === 'function' ? opts.onMobileModeChange : null;

    const initialMode = VALID_MOBILE_MODES.has(opts.mobileMode)
      ? opts.mobileMode
      : loadMobileControlMode();
    this.state = createInputState(initialMode);

    this.keys = { up: false, down: false, left: false, right: false };
    this.joystick = { active: false, dx: 0, dy: 0, pointerId: null };
    this.activeTap = null;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onWindowBlur = this._handleWindowBlur.bind(this);
    this._onCanvasPointerDown = this._handleCanvasPointerDown.bind(this);
    this._onCanvasPointerMove = this._handleCanvasPointerMove.bind(this);
    this._onCanvasPointerUp = this._handleCanvasPointerUp.bind(this);
    this._onCanvasPointerCancel = this._handleCanvasPointerCancel.bind(this);
    this._onCanvasContextMenu = this._handleCanvasContextMenu.bind(this);
    this._onJoystickPointerDown = this._handleJoystickPointerDown.bind(this);
    this._onJoystickPointerMove = this._handleJoystickPointerMove.bind(this);
    this._onJoystickPointerUp = this._handleJoystickPointerUp.bind(this);
    this._onJoystickPointerCancel = this._handleJoystickPointerCancel.bind(this);

    this._attachListeners();
  }

  _attachListeners() {
    if (this.windowTarget && typeof this.windowTarget.addEventListener === 'function') {
      this.windowTarget.addEventListener('keydown', this._onKeyDown);
      this.windowTarget.addEventListener('keyup', this._onKeyUp);
      this.windowTarget.addEventListener('blur', this._onWindowBlur);
    }

    if (this.canvas && typeof this.canvas.addEventListener === 'function') {
      this.canvas.addEventListener('pointerdown', this._onCanvasPointerDown);
      this.canvas.addEventListener('pointermove', this._onCanvasPointerMove);
      this.canvas.addEventListener('pointerup', this._onCanvasPointerUp);
      this.canvas.addEventListener('pointercancel', this._onCanvasPointerCancel);
      this.canvas.addEventListener('pointerleave', this._onCanvasPointerCancel);
      this.canvas.addEventListener('contextmenu', this._onCanvasContextMenu);
    }

    const grip = this.joystickZone || this.joystickBase;
    if (grip && typeof grip.addEventListener === 'function') {
      grip.addEventListener('pointerdown', this._onJoystickPointerDown);
      grip.addEventListener('pointermove', this._onJoystickPointerMove);
      grip.addEventListener('pointerup', this._onJoystickPointerUp);
      grip.addEventListener('pointercancel', this._onJoystickPointerCancel);
    }
  }

  _handleKeyDown(e) {
    if (!e || isEditableTarget(e.target)) return;
    const rawKey = typeof e.key === 'string' ? e.key : '';
    const k = rawKey.toLowerCase();

    let isMoveKey = false;
    if (k === 'w' || k === 'arrowup') {
      this.keys.up = true;
      isMoveKey = true;
    } else if (k === 's' || k === 'arrowdown') {
      this.keys.down = true;
      isMoveKey = true;
    } else if (k === 'a' || k === 'arrowleft') {
      this.keys.left = true;
      isMoveKey = true;
    } else if (k === 'd' || k === 'arrowright') {
      this.keys.right = true;
      isMoveKey = true;
    }

    if (isMoveKey) {
      if (k.startsWith('arrow') && typeof e.preventDefault === 'function') {
        e.preventDefault();
      }
      // Natychmiast anuluje moveTarget w tej samej klatce
      this.state.moveTarget = null;
      this.state.source = InputSource.KEYBOARD;
      return;
    }

    if (k === 'tab') {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (!e.repeat) {
        this.state.panelPressed = true;
        this.state.source = InputSource.KEYBOARD;
      }
      return;
    }

    if (k === 'e') {
      if (!e.repeat) {
        this.state.contextPressed = true;
        this.state.source = InputSource.KEYBOARD;
      }
      return;
    }

    if (k === 'escape' || rawKey === ' ' || e.code === 'Space') {
      if ((rawKey === ' ' || e.code === 'Space') && typeof e.preventDefault === 'function') {
        const tag = e.target && typeof e.target.tagName === 'string' ? e.target.tagName.toUpperCase() : '';
        if (tag !== 'BUTTON' && tag !== 'A') e.preventDefault();
      }
      if (!e.repeat) {
        this.state.cancelPressed = true;
        this.state.moveTarget = null;
        this.state.source = InputSource.KEYBOARD;
      }
      return;
    }

    if (!e.repeat && (rawKey === '1' || rawKey === '2' || rawKey === '3')) {
      this.state.choiceIndex = Number(rawKey) - 1;
      this.state.source = InputSource.KEYBOARD;
    }
  }

  _handleKeyUp(e) {
    if (!e) return;
    const k = typeof e.key === 'string' ? e.key.toLowerCase() : '';
    if (k === 'w' || k === 'arrowup') this.keys.up = false;
    else if (k === 's' || k === 'arrowdown') this.keys.down = false;
    else if (k === 'a' || k === 'arrowleft') this.keys.left = false;
    else if (k === 'd' || k === 'arrowright') this.keys.right = false;
  }

  _handleWindowBlur() {
    this.keys.up = false;
    this.keys.down = false;
    this.keys.left = false;
    this.keys.right = false;
    this.state.secondaryHeld = false;
    this.activeTap = null;
    this._releaseJoystick();
  }

  _handleCanvasContextMenu(e) {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
  }

  _handleCanvasPointerDown(e) {
    if (!e) return;
    if (isUiHitTarget(e.target)) return;
    if (this.joystick.active && e.pointerId === this.joystick.pointerId) return;

    const coords = clientToBufferCoords(this.canvas, e.clientX, e.clientY, this.logicalW, this.logicalH);
    this.state.pointerWorld.x = coords.bufX;
    this.state.pointerWorld.y = coords.bufY;

    // Prawy przycisk myszy — zarezerwowane, bez ruchu
    if (e.button === 2) {
      this.state.secondaryHeld = true;
      this.state.source = InputSource.MOUSE;
      return;
    }

    const pointerType = e.pointerType || 'mouse';
    const isMouseLeft = pointerType === 'mouse' && (e.button === 0 || e.button === undefined);
    const isTouchTap = pointerType !== 'mouse' && this.state.mobileMode === MobileControlMode.TOUCH;

    if (!isMouseLeft && !isTouchTap) return;

    this.activeTap = {
      pointerId: e.pointerId,
      pointerType,
      startX: e.clientX,
      startY: e.clientY,
      moved: false
    };

    if (this.canvas && typeof this.canvas.setPointerCapture === 'function' && e.pointerId !== undefined) {
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignoruj jeśli capture nie jest wspierane dla danego zdarzenia
      }
    }
  }

  _handleCanvasPointerMove(e) {
    if (!e) return;
    const coords = clientToBufferCoords(this.canvas, e.clientX, e.clientY, this.logicalW, this.logicalH);
    this.state.pointerWorld.x = coords.bufX;
    this.state.pointerWorld.y = coords.bufY;

    if (this.activeTap && e.pointerId === this.activeTap.pointerId) {
      const dist = Math.hypot(e.clientX - this.activeTap.startX, e.clientY - this.activeTap.startY);
      if (dist >= this.tapMoveThreshold) {
        this.activeTap.moved = true;
      }
    }
  }

  _handleCanvasPointerUp(e) {
    if (!e) return;
    if (e.button === 2) {
      this.state.secondaryHeld = false;
      return;
    }

    if (!this.activeTap || e.pointerId !== this.activeTap.pointerId) return;

    const tap = this.activeTap;
    this.activeTap = null;

    if (this.canvas && typeof this.canvas.releasePointerCapture === 'function' && e.pointerId !== undefined) {
      try {
        this.canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignoruj
      }
    }

    if (isUiHitTarget(e.target)) return;

    const dist = Math.hypot(e.clientX - tap.startX, e.clientY - tap.startY);
    if (tap.moved || dist >= this.tapMoveThreshold) return;

    const coords = clientToBufferCoords(this.canvas, e.clientX, e.clientY, this.logicalW, this.logicalH);
    this.state.pointerWorld.x = coords.bufX;
    this.state.pointerWorld.y = coords.bufY;
    this.state.source = tap.pointerType === 'mouse' ? InputSource.MOUSE : InputSource.TOUCH;

    if (coords.inside && this.onCanvasTap) {
      this.onCanvasTap(coords.bufX, coords.bufY, tap.pointerType, e);
    }
  }

  _handleCanvasPointerCancel(e) {
    if (!e) return;
    if (e.type === 'pointerleave' && e.pointerType === 'mouse') {
      // Nie przerywaj kliknięcia jeśli kursor tylko wyszedł z elementu bez puszczenia,
      // ale zwolnij PPM jeśli był wciśnięty poza oknem.
      if (e.buttons === 0) {
        this.state.secondaryHeld = false;
      }
      return;
    }
    if (this.activeTap && e.pointerId === this.activeTap.pointerId) {
      this.activeTap = null;
    }
    if (e.pointerType === 'mouse') {
      this.state.secondaryHeld = false;
    }
  }

  _updateJoystickFromClient(clientX, clientY) {
    if (!this.joystickBase || typeof this.joystickBase.getBoundingClientRect !== 'function') return;
    const rect = this.joystickBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(1, rect.width * JOYSTICK_MAX_RADIUS_RATIO);

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    if (this.joystickKnob && this.joystickKnob.style) {
      this.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    }

    const normX = dx / maxR;
    const normY = dy / maxR;
    const mag = Math.hypot(normX, normY);

    if (mag <= this.deadZone) {
      this.joystick.dx = 0;
      this.joystick.dy = 0;
      return;
    }

    const scaled = Math.min(1, (mag - this.deadZone) / (1 - this.deadZone));
    this.joystick.dx = (normX / mag) * scaled;
    this.joystick.dy = (normY / mag) * scaled;
  }

  /** Ustawia środek joysticka pod palcem, więc można go złapać w dowolnym miejscu obszaru. */
  _moveJoystickUnder(clientX, clientY) {
    if (!this.joystickZone || !this.joystickBase || !this.joystickBase.style) return;
    this.joystickBase.style.transform = '';
    const rect = this.joystickBase.getBoundingClientRect();
    const dx = clientX - rect.left - rect.width / 2;
    const dy = clientY - rect.top - rect.height / 2;
    this.joystickBase.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  _releaseJoystick() {
    if (this.joystickZone && this.joystickBase && this.joystickBase.style) this.joystickBase.style.transform = '';
    this.joystick.active = false;
    this.joystick.dx = 0;
    this.joystick.dy = 0;
    this.joystick.pointerId = null;
    if (this.joystickKnob && this.joystickKnob.style) {
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
    }
  }

  _handleJoystickPointerDown(e) {
    if (!e) return;
    if (typeof e.preventDefault === 'function') e.preventDefault();
    if (typeof e.stopPropagation === 'function') e.stopPropagation();

    this.joystick.active = true;
    this.joystick.pointerId = e.pointerId;
    // Natychmiast anuluje moveTarget przy dotknięciu joysticka
    this.state.moveTarget = null;
    this.state.source = InputSource.TOUCH;

    this._moveJoystickUnder(e.clientX, e.clientY);

    const grip = this.joystickZone || this.joystickBase;
    if (grip && typeof grip.setPointerCapture === 'function' && e.pointerId !== undefined) {
      try {
        grip.setPointerCapture(e.pointerId);
      } catch {
        // ignoruj
      }
    }
    this._updateJoystickFromClient(e.clientX, e.clientY);
  }

  _handleJoystickPointerMove(e) {
    if (!e || !this.joystick.active || e.pointerId !== this.joystick.pointerId) return;
    if (typeof e.preventDefault === 'function') e.preventDefault();
    this._updateJoystickFromClient(e.clientX, e.clientY);
  }

  _handleJoystickPointerUp(e) {
    if (!e || e.pointerId !== this.joystick.pointerId) return;
    this._releaseJoystick();
  }

  _handleJoystickPointerCancel() {
    this._releaseJoystick();
  }

  update(_dt) {
    // Interfejs zgodny ze specyfikacją (sekcja 6.1); wektor liczony w computeMoveVector().
  }

  /**
   * Ustawia cel ruchu (click-to-move / tap-to-move) dla danej przestrzeni ('exterior' | 'interior').
   */
  setMoveTarget(x, y, space = 'exterior') {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    this.state.moveTarget = { x, y, space };
  }

  /**
   * Czyści aktywny cel ruchu.
   */
  clearMoveTarget() {
    this.state.moveTarget = null;
  }

  /**
   * Zmienia i zapisuje tryb sterowania mobilnego ('touch' | 'pad').
   */
  setMobileMode(mode) {
    if (!VALID_MOBILE_MODES.has(mode)) return this.state.mobileMode;
    this.state.mobileMode = mode;
    saveMobileControlMode(mode);
    if (mode === MobileControlMode.TOUCH) {
      this._releaseJoystick();
    } else {
      this.activeTap = null;
    }
    if (this.onMobileModeChange) {
      this.onMobileModeChange(mode);
    }
    return mode;
  }

  /**
   * Programowe wyzwalacze akcji z przycisków DOM HUD.
   */
  triggerContextAction() {
    this.state.contextPressed = true;
    this.state.source = InputSource.UI;
  }

  triggerPanelToggle() {
    this.state.panelPressed = true;
    this.state.source = InputSource.UI;
  }

  triggerCancel() {
    this.state.cancelPressed = true;
    this.state.moveTarget = null;
    this.state.source = InputSource.UI;
  }

  /**
   * Oblicza finalny znormalizowany wektor ruchu dla lidera rodziny.
   * Priorytet: 1) Klawiatura, 2) Joystick, 3) Aktywny moveTarget (zgodny ze space).
   */
  computeMoveVector(leaderX, leaderY, space = 'exterior') {
    const kx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const ky = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);

    if (kx !== 0 || ky !== 0) {
      this.state.moveTarget = null;
      const len = Math.hypot(kx, ky);
      const mx = kx / len;
      const my = ky / len;
      this.state.move.x = mx;
      this.state.move.y = my;
      return { mx, my, usingTarget: false };
    }

    if (this.joystick.active) {
      this.state.moveTarget = null;
      const jLen = Math.hypot(this.joystick.dx, this.joystick.dy);
      if (jLen > 0) {
        const scale = jLen > 1 ? 1 / jLen : 1;
        const mx = this.joystick.dx * scale;
        const my = this.joystick.dy * scale;
        this.state.move.x = mx;
        this.state.move.y = my;
        return { mx, my, usingTarget: false };
      }
      this.state.move.x = 0;
      this.state.move.y = 0;
      return { mx: 0, my: 0, usingTarget: false };
    }

    const target = this.state.moveTarget;
    if (target && target.space === space) {
      const dx = target.x - leaderX;
      const dy = target.y - leaderY;
      const dist = Math.hypot(dx, dy);

      if (dist <= this.arrivalRadius) {
        this.state.moveTarget = null;
        this.state.move.x = 0;
        this.state.move.y = 0;
        return { mx: 0, my: 0, usingTarget: false };
      }

      const mx = dx / dist;
      const my = dy / dist;
      this.state.move.x = mx;
      this.state.move.y = my;
      return { mx, my, usingTarget: true };
    }

    this.state.move.x = 0;
    this.state.move.y = 0;
    return { mx: 0, my: 0, usingTarget: false };
  }

  /**
   * Zwraca bieżący snapshot wejścia i czyści flagi jednorazowych akcji.
   */
  consume() {
    const snapshot = {
      move: { x: this.state.move.x, y: this.state.move.y },
      moveTarget: this.state.moveTarget ? { ...this.state.moveTarget } : null,
      contextPressed: this.state.contextPressed,
      panelPressed: this.state.panelPressed,
      cancelPressed: this.state.cancelPressed,
      choiceIndex: this.state.choiceIndex,
      pointerWorld: { x: this.state.pointerWorld.x, y: this.state.pointerWorld.y },
      secondaryHeld: this.state.secondaryHeld,
      source: this.state.source,
      mobileMode: this.state.mobileMode
    };

    this.state.contextPressed = false;
    this.state.panelPressed = false;
    this.state.cancelPressed = false;
    this.state.choiceIndex = -1;

    return snapshot;
  }

  /**
   * Zdejmuje wszystkie nasłuchy zdarzeń i resetuje stan.
   */
  destroy() {
    if (this.windowTarget && typeof this.windowTarget.removeEventListener === 'function') {
      this.windowTarget.removeEventListener('keydown', this._onKeyDown);
      this.windowTarget.removeEventListener('keyup', this._onKeyUp);
      this.windowTarget.removeEventListener('blur', this._onWindowBlur);
    }

    if (this.canvas && typeof this.canvas.removeEventListener === 'function') {
      this.canvas.removeEventListener('pointerdown', this._onCanvasPointerDown);
      this.canvas.removeEventListener('pointermove', this._onCanvasPointerMove);
      this.canvas.removeEventListener('pointerup', this._onCanvasPointerUp);
      this.canvas.removeEventListener('pointercancel', this._onCanvasPointerCancel);
      this.canvas.removeEventListener('pointerleave', this._onCanvasPointerCancel);
      this.canvas.removeEventListener('contextmenu', this._onCanvasContextMenu);
    }

    const grip = this.joystickZone || this.joystickBase;
    if (grip && typeof grip.removeEventListener === 'function') {
      grip.removeEventListener('pointerdown', this._onJoystickPointerDown);
      grip.removeEventListener('pointermove', this._onJoystickPointerMove);
      grip.removeEventListener('pointerup', this._onJoystickPointerUp);
      grip.removeEventListener('pointercancel', this._onJoystickPointerCancel);
    }

    this._releaseJoystick();
    this.activeTap = null;
  }
}

/**
 * Funkcja fabrykująca InputController.
 */
export function createInputController(canvasOrOptions, uiOrOptions, maybeOptions) {
  return new InputController(canvasOrOptions, uiOrOptions, maybeOptions);
}

/**
 * Rasteryzuje pikselowy okrąg 1:1 (algorytm Midpoint) bez antyaliasingu.
 */
function drawPixelRing(ctx, cx, cy, radius) {
  let x = radius;
  let y = 0;
  let err = 1 - x;

  while (x >= y) {
    ctx.fillRect(cx + x, cy + y, 1, 1);
    ctx.fillRect(cx + y, cy + x, 1, 1);
    ctx.fillRect(cx - y, cy + x, 1, 1);
    ctx.fillRect(cx - x, cy + y, 1, 1);
    ctx.fillRect(cx - x, cy - y, 1, 1);
    ctx.fillRect(cx - y, cy - x, 1, 1);
    ctx.fillRect(cx + y, cy - x, 1, 1);
    ctx.fillRect(cx + x, cy - y, 1, 1);
    y += 1;
    if (err < 0) {
      err += 2 * y + 1;
    } else {
      x -= 1;
      err += 2 * (y - x + 1);
    }
  }
}

/**
 * Rysuje subtelny pikselowy znacznik celu w warstwie świata lub wnętrza.
 * Pierścień ~10 px (7 px we wnętrzu) + 4 znaczniki krzyżowe, pulsowanie 0.9–1.1x, kolor #b89a62.
 */
export function drawMoveTargetMarker(ctx, moveTarget, timeSec = 0, space = 'exterior') {
  if (!ctx || !moveTarget || moveTarget.space !== space) return;
  if (!Number.isFinite(moveTarget.x) || !Number.isFinite(moveTarget.y)) return;

  const baseR = space === 'interior' ? MARKER_RADIUS_INTERIOR : MARKER_RADIUS_EXTERIOR;
  const pulse = 1 + MARKER_PULSE_AMPLITUDE * Math.sin(timeSec * MARKER_PULSE_SPEED);
  const r = Math.max(2, Math.round(baseR * pulse));
  const cx = Math.round(moveTarget.x);
  const cy = Math.round(moveTarget.y);
  const tickLen = space === 'interior' ? 1 : 2;
  const tickOffset = r + 1;

  ctx.save();

  // Subtelny ciemny cień 1 px pod znacznikiem dla kontrastu na jasnym podłożu
  ctx.fillStyle = MARKER_SHADOW_COLOR;
  drawPixelRing(ctx, cx, cy + 1, r);

  // Główny pierścień pikselowy
  ctx.fillStyle = MARKER_COLOR;
  drawPixelRing(ctx, cx, cy, r);

  // 4 znaczniki krzyżowe (N, S, W, E) + centralny punkt
  ctx.fillRect(cx, cy - tickOffset - tickLen + 1, 1, tickLen);
  ctx.fillRect(cx, cy + tickOffset, 1, tickLen);
  ctx.fillRect(cx - tickOffset - tickLen + 1, cy, tickLen, 1);
  ctx.fillRect(cx + tickOffset, cy, tickLen, 1);
  ctx.fillRect(cx, cy, 1, 1);

  ctx.restore();
}
