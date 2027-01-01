// dialogueView.js — kwestie rodziny pisane nad krajobrazem. Style są w css/ui.css (#family-line).

const LINE_GAP = 14; // od postaci do końca kreski pod kwestią
const TALK_GAP = 30; // w rozmowie kreska jest widoczna i prowadzi do mówiącej osoby
const EDGE = 12;
const LOW_SCREEN_H = 500; // telefon w poziomie: nazwa domu jest poza kadrem, więc kwestia stoi przy samej górze

/** Kwestia rodziny jako tekst przeglądarki: ostry także na gęstym ekranie telefonu. Dotknięcie ją zamyka. */
export function createDialogueView(onDismiss) {
  const box = document.createElement('div');
  box.id = 'family-line';
  box.hidden = true;
  box.setAttribute('data-ui-hit', 'true');
  const text = document.createElement('span');
  const count = document.createElement('small');
  const hint = document.createElement('em');
  box.append(text, count, hint);
  box.addEventListener('click', onDismiss);
  document.body.appendChild(box);

  return {
    /** @param {{x: number, y: number}|null} speaker punkt mówiącej postaci w pikselach okna */
    sync(state, speaker, isHidden, isTalk = false) {
      const { active } = state;
      const isShown = Boolean(active) && !isHidden && active.alpha > 0.005;
      box.hidden = !isShown;
      if (!isShown) return;
      const total = 1 + state.queue.length;
      const label = Math.max(state.stackPeak, total) > 1 ? `${total}/${Math.max(state.stackPeak, total)}` : '';
      const hintText = active.hint ?? '';
      if (text.textContent !== active.text || count.textContent !== label || hint.textContent !== hintText) {
        text.textContent = active.text;
        hint.textContent = hintText;
        count.textContent = label;
        // Ramka ma objąć same słowa, a nie całą dozwoloną szerokość wiersza
        box.style.width = '';
        box.classList.toggle('has-speaker', Boolean(speaker));
        const parts = [text, count, hint].map((node) => node.getBoundingClientRect()).filter((r) => r.width > 0);
        const width = Math.max(...parts.map((r) => r.right)) - Math.min(...parts.map((r) => r.left));
        box.style.width = `${Math.ceil(width) + 20}px`;
      }
      box.classList.toggle('is-talk', isTalk);
      box.style.opacity = active.alpha.toFixed(2);
      const halfW = box.offsetWidth / 2;
      const x = speaker ? speaker.x : window.innerWidth / 2;
      const left = Math.max(EDGE + halfW, Math.min(window.innerWidth - EDGE - halfW, x));
      const top = speaker ? Math.max(44, speaker.y - (isTalk ? TALK_GAP : LINE_GAP) - box.offsetHeight) : window.innerHeight < LOW_SCREEN_H ? 10 : 58;
      box.style.transform = `translate(${Math.round(left - halfW)}px, ${Math.round(top)}px)`;
      if (speaker) box.style.setProperty('--tail-h', `${Math.max(0, Math.round(speaker.y - 8 - top - box.offsetHeight))}px`);
      box.style.setProperty('--tail-x', `${Math.round(halfW + x - left)}px`);
      box.classList.toggle('has-speaker', Boolean(speaker));
    }
  };
}
