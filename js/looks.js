// looks.js — trzy wyglądy interfejsu do wyboru w menu oraz kwestie rodziny pisane nad krajobrazem.
// Style są w css/looks.css i działają przez `body[data-ui]`. Import bezpieczny w Node.js.

export const LOOKS = Object.freeze([
  Object.freeze({ id: 'whisper', label: 'Szept' }),
  Object.freeze({ id: 'family', label: 'Przy rodzinie' }),
  Object.freeze({ id: 'pack', label: 'Mały plecak' })
]);

const STORAGE_KEY = 'postapo_ui_look';
const LINE_GAP = 14; // od postaci do końca kreski pod kwestią
const EDGE = 12;
const LOW_SCREEN_H = 500; // telefon w poziomie: nazwa domu jest poza kadrem, więc kwestia stoi przy samej górze

const indexOfLook = (id) => Math.max(0, LOOKS.findIndex((look) => look.id === id));

export const getLook = () => LOOKS[indexOfLook(document.body.dataset.ui)];

export function restoreLook() {
  let stored = '';
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Tryb prywatny: zostaje wygląd domyślny
  }
  document.body.dataset.ui = LOOKS[indexOfLook(stored)].id;
}

export function switchToNextLook() {
  const next = LOOKS[(indexOfLook(getLook().id) + 1) % LOOKS.length];
  document.body.dataset.ui = next.id;
  try {
    localStorage.setItem(STORAGE_KEY, next.id);
  } catch {
    // Tryb prywatny: wybór działa do zamknięcia gry
  }
  return next;
}

export const describeLook = () => `Wygląd ${indexOfLook(getLook().id) + 1} z ${LOOKS.length}: ${getLook().label}`;

/** Kwestia rodziny jako tekst przeglądarki: ostry także na gęstym ekranie telefonu. Dotknięcie ją zamyka. */
export function createDialogueView(onDismiss) {
  const box = document.createElement('div');
  box.id = 'family-line';
  box.hidden = true;
  box.setAttribute('data-ui-hit', 'true');
  const text = document.createElement('span');
  const count = document.createElement('small');
  box.append(text, count);
  box.addEventListener('click', onDismiss);
  document.body.appendChild(box);

  return {
    /** @param {{x: number, y: number}|null} speaker punkt mówiącej postaci w pikselach okna */
    sync(state, speaker, isHidden) {
      const { active } = state;
      const isShown = Boolean(active) && !isHidden && active.alpha > 0.005;
      box.hidden = !isShown;
      if (!isShown) return;
      const total = 1 + state.queue.length;
      const label = Math.max(state.stackPeak, total) > 1 ? `${total}/${Math.max(state.stackPeak, total)}` : '';
      if (text.textContent !== active.text || count.textContent !== label) {
        text.textContent = active.text;
        count.textContent = label;
        // Ramka ma objąć same słowa, a nie całą dozwoloną szerokość wiersza
        box.style.width = '';
        box.classList.toggle('has-speaker', Boolean(speaker));
        const parts = [text, count].map((node) => node.getBoundingClientRect()).filter((r) => r.width > 0);
        const width = Math.max(...parts.map((r) => r.right)) - Math.min(...parts.map((r) => r.left));
        box.style.width = `${Math.ceil(width) + 20}px`;
      }
      box.style.opacity = active.alpha.toFixed(2);
      const halfW = box.offsetWidth / 2;
      const x = speaker ? speaker.x : window.innerWidth / 2;
      const left = Math.max(EDGE + halfW, Math.min(window.innerWidth - EDGE - halfW, x));
      const top = speaker ? Math.max(44, speaker.y - LINE_GAP - box.offsetHeight) : window.innerHeight < LOW_SCREEN_H ? 10 : 58;
      box.style.transform = `translate(${Math.round(left - halfW)}px, ${Math.round(top)}px)`;
      box.style.setProperty('--tail-x', `${Math.round(halfW + x - left)}px`);
      box.classList.toggle('has-speaker', Boolean(speaker));
    }
  };
}
