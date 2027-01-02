// tutorial.js — samouczek: jedno pulsujące zdanie na czarnym pasie na środku ekranu, zawsze wtedy, gdy jest potrzebne (docs/TUTORIAL_SPEC.md).
// Gra stoi, aż gracz dotknie × albo zrobi to, o czym mówi podpowiedź. Co już potrafi, tego gra nie tłumaczy.
// - Dane:   TIPS (tekst, kiedy, po czym poznać, że gracz to umie)
// - Stan:   `survivalState.tutorial`, createTutorialState(), sanitizeTutorial()
// - Logika: createTutorial(); widok: createTutorialView(), createHelpView(). Style: css/ui.css (#tutorial, #help).

/** `mouse` komputer, `touch` stukanie w ekran, `pad` joystick na telefonie. */
const byDevice = (mouse, touch, pad = touch) => ({ mouse, touch, pad });

/**
 * Kolejność to pierwszeństwo. `help`: to samo na każdą porę, do „Pomocy”. `due(f)`: pora na podpowiedź, `isKnown(f)`: gracz już to zrobił, `target`: co obwieść ramką.
 * `f` to fakty z js/game.js (getTutorialFacts).
 */
export const TIPS = Object.freeze([
  {
    id: 'walk', name: 'Chodzenie',
    text: byDevice('Prowadźcie rodzinę klawiszami WSAD albo klikając ziemię.', 'Dotknijcie ziemi, a rodzina tam pójdzie.', 'Joystick po lewej prowadzi rodzinę.'),
    due: (f) => !f.panel && f.idleSec > 1.5, isKnown: (f) => f.hasMoved, target: '#joystick-base'
  },
  {
    id: 'light', name: 'Światło',
    help: byDevice('Latarkę zapala klawisz F. W domu światło daje też agregat albo pochodnie na ścianach.', 'Latarkę zapala napis po prawej. W domu światło daje też agregat albo pochodnie na ścianach.'),
    text: byDevice('Jest ciemno. Latarkę zapala klawisz F.', 'Jest ciemno. Dotknijcie napisu „zapal latarkę”.'),
    due: (f) => !f.panel && f.isBlind, isKnown: (f) => f.hasLit, target: '#mobile-light-btn'
  },
  {
    id: 'night', name: 'Nocleg i zapis gry',
    help: 'Gra zapisuje się tylko po odpoczynku pod dachem: panel rodziny, „postój”, „śpijcie”.',
    text: 'Wybierzcie „śpijcie”. Każdy nocleg pod dachem zapisuje grę.',
    due: (f) => f.panel === 'rest' && f.isIndoors && f.isEvening, isKnown: (f) => f.hasSlept, target: '[data-key="rest-night"]'
  },
  {
    id: 'rest', name: 'Postój',
    help: 'W panelu rodziny, w „postoju”, rodzina odpoczywa, śpi i spędza razem czas.',
    text: 'Otwórzcie „postój”. Tam rodzina odpoczywa i śpi.',
    due: (f) => f.panel === 'family' && f.isIndoors && f.isEvening, isKnown: (f) => f.panel === 'rest' || f.hasSlept, target: '[data-key="act-rest"]'
  },
  {
    id: 'panel', name: 'Panel rodziny',
    text: byDevice('Klawisz Tab otwiera panel rodziny: sen, posiłki, sprzęt i plecak.', 'Dotknijcie napisu „rodzina” po prawej. Tam są sen, posiłki, sprzęt i plecak.'),
    due: (f) => !f.panel && f.isIndoors && !f.isNightTalkDue, isKnown: (f) => Boolean(f.panel), target: '#family-btn'
  },
  {
    id: 'search', name: 'Przeszukiwanie',
    text: byDevice('Klawisz E przeszukuje to, przy czym stoicie. Działa też podwójne kliknięcie.', 'Dotknijcie napisu „przeszukaj” przy rodzinie, żeby zajrzeć do środka.', 'Okrągły przycisk po prawej przeszukuje to, przy czym stoicie.'),
    due: (f) => !f.panel && f.canSearch, isKnown: () => false, target: '#pad-action-btn:not([hidden]), #mobile-action-btn'
  },
  {
    id: 'meal', name: 'Posiłki',
    help: 'Posiłki czekają w panelu rodziny, w „posiłkach”. Każdy ma swoją porę.',
    text: 'Pora na śniadanie. Czeka w panelu rodziny, w „posiłkach”.',
    due: (f) => !f.panel && f.isMorning, isKnown: (f) => f.hasEaten, target: '#family-btn'
  },
  {
    id: 'load', name: 'Ciężki plecak',
    help: 'Gdy plecak ciąży, rodzina idzie wolniej. W panelu rodziny, w „zasobach”, można coś wyrzucić.',
    text: 'Plecak ciąży, więc rodzina idzie wolniej. W panelu rodziny, w „zasobach”, można coś wyrzucić.',
    due: (f) => !f.panel && f.isLoaded, isKnown: (f) => f.panel === 'resources', target: '#family-btn'
  },
  {
    id: 'charge', name: 'Latarka',
    help: 'Słabą latarkę naładuje jedna Część: panel rodziny, „sprzęt”. Ładuje się też w domu z prądem.',
    text: 'Latarka słabnie. Naładuje ją jedna Część: panel rodziny, „sprzęt”.',
    due: (f) => !f.panel && f.isFading, isKnown: (f) => f.panel === 'tools', target: '#family-btn'
  },
  {
    id: 'weather', name: 'Pogoda',
    help: 'Pogoda na teraz i na noc jest na górze panelu rodziny. Przed zmianą ostrzega Matka.',
    text: 'Matka czuje zmianę pogody. Co nadchodzi, widać na górze panelu rodziny.',
    due: (f) => !f.panel && f.isFrontNear, isKnown: () => false, isOnce: true, target: '#family-btn'
  },
  {
    id: 'axe', name: 'Siekiera',
    help: 'Zniszczoną siekierę naprawicie w panelu rodziny, w „sprzęcie”.',
    text: 'Siekierę naprawicie w panelu rodziny, w „sprzęcie”.',
    due: () => false, isKnown: () => false, isOnce: true, target: '#family-btn'
  }
]);
/** Agregat ma własną lekcję w świecie (js/powerLesson.js), ale do opisu można wrócić w „Pomocy”. */
const POWER_HELP = { id: 'power', name: 'Agregat', text: 'Żółty agregat przy domu naprawiają Części, a jedno Paliwo daje prąd na całą noc. Na krótki postój go szkoda.' };

const GAP_SEC = 5; // między podpowiedziami
const AGAIN_SEC = 90;
const MAX_CLOSES = 2;

/** `closes`: ile razy gracz zamknął podpowiedź bez zrobienia tego, o czym mówi; `known`: to już umie. */
export const createTutorialState = () => ({ isOff: false, known: [], closes: {} });

/** Zapis sprzed samouczka należy do kogoś, kto zna grę. */
export function sanitizeTutorial(raw) {
  if (!raw || typeof raw !== 'object') return { ...createTutorialState(), isOff: true };
  const ids = TIPS.map((t) => t.id);
  return {
    isOff: raw.isOff === true,
    known: Array.isArray(raw.known) ? ids.filter((id) => raw.known.includes(id)) : [],
    closes: Object.fromEntries(ids.filter((id) => Number.isInteger(raw.closes?.[id])).map((id) => [id, Math.max(0, Math.min(MAX_CLOSES, raw.closes[id]))]))
  };
}

export const getTipText = ({ text }, device) => (typeof text === 'string' ? text : text[device]);

/** @param {() => ReturnType<typeof createTutorialState>} getState */
export function createTutorial(getState) {
  let active = null;
  let gap = 1;
  let asked = '';
  const waits = {};

  function finish(id) {
    const state = getState();
    if (!state.known.includes(id)) state.known.push(id);
    if (active?.id === id) hide();
  }
  function hide() {
    active = null;
    gap = GAP_SEC;
  }
  return {
    getActive: () => active,
    /** Gracz zrobił to, o czym mówi podpowiedź. */
    finish,
    /** × albo Esc. Wraca najwyżej raz, po chwili i tylko, gdy dalej jest potrzebna. */
    close() {
      if (!active) return;
      const { closes } = getState();
      closes[active.id] = (closes[active.id] ?? 0) + 1;
      waits[active.id] = AGAIN_SEC;
      hide();
    },
    /** Podpowiedź na życzenie sceny, na przykład zniszczona siekiera. */
    ask(id) {
      asked = id;
    },
    /** @param {boolean} isCalm nikt nie mówi, nie ma karty ani sceny */
    update(dt, facts, isCalm) {
      const state = getState();
      if (state.isOff) {
        active = null;
        return;
      }
      for (const tip of TIPS) if (!state.known.includes(tip.id) && tip.isKnown(facts)) finish(tip.id);
      for (const id of Object.keys(waits)) waits[id] -= dt;
      // Podpowiedź z panelu znika razem z nim, a zwykła nie wchodzi na otwarty panel
      if (active && active.isInPanel !== Boolean(facts.panel)) hide();
      if (active || !isCalm) return;
      gap -= dt;
      if (gap > 0 && !facts.panel) return;
      const tip = TIPS.find(({ id, due, isOnce }) => !state.known.includes(id) && (state.closes[id] ?? 0) < (isOnce ? 1 : MAX_CLOSES) && !(waits[id] > 0) && (id === asked || due(facts)));
      if (!tip) return;
      asked = '';
      active = { ...tip, isInPanel: Boolean(facts.panel) };
    }
  };
}

const SPOT_GAP = 12; // między pasem a wskazanym przyciskiem

/** Czarny pas na środku ekranu i ramka wokół przycisku, o którym mówi. W panelu rodziny pas kończy się przed kolumną po prawej. */
export function createTutorialView(onClose) {
  const box = document.createElement('div');
  box.id = 'tutorial';
  box.hidden = true;
  box.setAttribute('role', 'status');
  box.setAttribute('data-ui-hit', 'true');
  const text = document.createElement('span');
  const close = document.createElement('button');
  Object.assign(close, { type: 'button', className: 'note-x', textContent: 'Rozumiem ×' });
  close.addEventListener('click', onClose);
  box.append(text, close);
  const ring = document.createElement('div');
  ring.id = 'tutorial-ring';
  ring.hidden = true;
  document.body.append(box, ring);

  return {
    sync(tip, device, isHidden) {
      const isShown = Boolean(tip) && !isHidden;
      box.hidden = !isShown;
      document.body.classList.toggle('is-tutored', isShown);
      const spot = isShown && tip.target ? document.querySelector(tip.target)?.getBoundingClientRect() : null;
      ring.hidden = !spot?.width;
      box.classList.toggle('is-alone', ring.hidden);
      if (!isShown) return;
      const line = getTipText(tip, device);
      if (text.textContent !== line) text.textContent = line;
      const side = tip.isInPanel ? document.querySelector('.cp-side')?.getBoundingClientRect() : null;
      const right = side ? Math.max(0, window.innerWidth - side.left + SPOT_GAP) : 0;
      box.style.right = `${Math.round(right)}px`;
      const h = box.offsetHeight;
      let y = (window.innerHeight - h) / 2;
      // Pas ustępuje przyciskowi, który pokazuje
      const isCovering = spot?.width && spot.left < window.innerWidth - right && spot.top - SPOT_GAP < y + h && spot.bottom + SPOT_GAP > y;
      if (isCovering) y = spot.bottom + SPOT_GAP + h < window.innerHeight ? spot.bottom + SPOT_GAP : Math.max(0, spot.top - SPOT_GAP - h);
      box.style.top = `${Math.round(y)}px`;
      if (ring.hidden) return;
      const left = Math.max(2, spot.left - 6);
      const top = Math.max(2, spot.top - 4);
      Object.assign(ring.style, {
        left: `${Math.round(left)}px`,
        top: `${Math.round(top)}px`,
        width: `${Math.round(Math.min(window.innerWidth - 2, spot.right + 6) - left)}px`,
        height: `${Math.round(Math.min(window.innerHeight - 2, spot.bottom + 4) - top)}px`
      });
    }
  };
}

/** „Pomoc” w menu: wszystkie podpowiedzi naraz, do przeczytania jeszcze raz. */
export function createHelpView(getDevice) {
  const root = document.createElement('div');
  root.id = 'help';
  root.hidden = true;
  Object.assign(root, { role: 'dialog', ariaLabel: 'Pomoc' });
  root.setAttribute('data-ui-hit', 'true');
  document.body.append(root);
  const close = () => { root.hidden = true; };
  window.addEventListener('keydown', (e) => {
    if (root.hidden || !['Escape', 'Tab'].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
  }, true);
  return {
    open() {
      const title = Object.assign(document.createElement('h2'), { textContent: 'Pomoc' });
      const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'note-x', ariaLabel: 'Zamknij' });
      btn.addEventListener('click', close);
      const list = document.createElement('dl');
      for (const tip of [...TIPS, POWER_HELP]) {
        const item = document.createElement('div');
        item.append(
          Object.assign(document.createElement('dt'), { textContent: tip.name }),
          Object.assign(document.createElement('dd'), { textContent: getTipText({ text: tip.help ?? tip.text }, getDevice()) })
        );
        list.append(item);
      }
      root.replaceChildren(title, btn, list);
      root.hidden = false;
      btn.focus({ focusVisible: false });
    }
  };
}
