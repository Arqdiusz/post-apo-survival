// demo.js — wersja demo: pierwsza doba na wybranych mapach, bez narzędzi testowych, z planszą końcową.
// Demo włącza znacznik `<meta name="game-mode" content="demo">`, który dopisuje tools/build-demo.mjs. Pełna gra go nie ma.

export const isDemo = globalThis.document?.querySelector('meta[name="game-mode"]')?.content === 'demo';

/** Mapy demo: burza zaczyna się między 16 a 18, a dom i auto stoją blisko rancza. Sprawdza je tests/smoke.mjs. */
export const DEMO_SEEDS = Object.freeze(['demo-204', 'demo-272', 'demo-90', 'demo-374', 'demo-285']);
const TURN_KEY = 'postapo_demo_turn';
/** Kto nie kładzie się spać, kończy demo drugiego dnia o tej godzinie gry. */
const LAST_HOUR = 33;
const SECOND_DAY = 24;

/** Za każdym razem następna mapa z listy, żeby drugie przejście nie było takie samo. */
export function takeDemoSeed() {
  try {
    const turn = Number(localStorage.getItem(TURN_KEY)) || 0;
    localStorage.setItem(TURN_KEY, String(turn + 1));
    return DEMO_SEEDS[turn % DEMO_SEEDS.length];
  } catch {
    return DEMO_SEEDS[0];
  }
}

/** Demo kończy się po śnie, który przeszedł w drugi dzień, a bez snu rano o 9. Drzemka za dnia go nie kończy. */
export const isDemoOver = (gameHours, wokeAt) => gameHours >= LAST_HOUR || (wokeAt !== null && wokeAt >= SECOND_DAY);

/**
 * @param {{ onEnd: () => void }} options `onEnd` kasuje zapis: po planszy jest już tylko nowa droga
 */
export function createDemo({ onEnd }) {
  let root = null;

  function open(hasSlept) {
    onEnd();
    root = document.createElement('div');
    root.id = 'demo-end';
    root.setAttribute('data-ui-hit', 'true');
    const title = Object.assign(document.createElement('h2'), { textContent: hasSlept ? 'Pierwsza noc za wami.' : 'Pierwsza doba za wami.' });
    const text = Object.assign(document.createElement('p'), { textContent: 'To koniec demo. Droga dopiero się zaczyna.' });
    const again = Object.assign(document.createElement('button'), { type: 'button', textContent: 'jeszcze raz, inną drogą' });
    again.addEventListener('click', () => window.location.reload());
    const sign = Object.assign(document.createElement('small'), { textContent: 'ARQDIUSZ' });
    root.append(title, text, again, sign);
    document.body.append(root);
    document.body.classList.add('is-demo-over', 'is-starting'); // chowa przyciski gry jak na ekranie startowym
  }

  return {
    isOver: () => Boolean(root),
    /** Narzędzia testowe znikają, gdy reszta gry już się do nich podpięła. */
    hideTools() {
      if (!isDemo) return;
      document.body.classList.add('is-demo'); // ikona pełnego ekranu obok menu
      document.getElementById('dev-panel-toggle-btn').parentElement.remove();
      document.getElementById('copy-log-btn').remove();
    },
    /** Wołane co klatkę; `isCalm` jest prawdą, gdy nie trwa żadna scena ani karta. */
    update(gameHours, wokeAt, isCalm) {
      if (isDemo && !root && isCalm && isDemoOver(gameHours, wokeAt)) open(wokeAt !== null && wokeAt >= SECOND_DAY);
    }
  };
}
