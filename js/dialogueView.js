// dialogueView.js — kwestie rodziny pisane nad krajobrazem. Style są w css/ui.css (#family-line).

const LINE_GAP = 6; // od głowy do kwestii
const TALK_GAP = 24; // w rozmowie mieści się tu kreska, która prowadzi do mówiącej osoby
const HEAD_GAP = 4; // kreska kończy się tuż nad głową
const EDGE = 12;
const CLOSE_W = 30; // miejsce na krzyżyk
const TOP_EDGE = 44;
const LOW_SCREEN_H = 500; // telefon w poziomie: nazwa domu jest poza kadrem, więc kwestia stoi przy samej górze

/** Kwestia rodziny jako tekst przeglądarki: ostry także na gęstym ekranie telefonu. Dotknięcie ją zamyka. */
export function createDialogueView(onDismiss) {
  const box = document.createElement('div');
  box.id = 'family-line';
  box.hidden = true;
  box.setAttribute('data-ui-hit', 'true');
  const text = document.createElement('span');
  const count = document.createElement('small');
  const close = document.createElement('i');
  close.className = 'note-x';
  box.append(text, count, close);
  box.addEventListener('click', onDismiss);
  document.body.appendChild(box);

  return {
    /** @param {{x: number, y: number, headY?: number}|null} speaker stopy i czubek głowy mówiącej postaci w pikselach okna */
    sync(state, speaker, isHidden, isTalk = false) {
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
      const hasClose = !isTalk || Boolean(state.isHeld);
      box.classList.toggle('is-talk', isTalk);
      box.classList.toggle('is-held', isTalk && hasClose);
      box.style.opacity = active.alpha.toFixed(2);
      const halfW = box.offsetWidth / 2;
      const x = speaker ? speaker.x : window.innerWidth / 2;
      const left = Math.max(EDGE + halfW, Math.min(window.innerWidth - (hasClose ? CLOSE_W : EDGE) - halfW, x));
      const headY = speaker ? speaker.headY ?? speaker.y : 0;
      const gap = isTalk ? TALK_GAP : LINE_GAP;
      // Przy górnej krawędzi nie ma miejsca nad głową, więc kwestia stoi pod stopami
      const isBelow = Boolean(speaker) && headY - gap - box.offsetHeight < TOP_EDGE;
      const top = speaker ? (isBelow ? speaker.y + gap : headY - gap - box.offsetHeight) : window.innerHeight < LOW_SCREEN_H ? 10 : 58;
      box.style.transform = `translate(${Math.round(left - halfW)}px, ${Math.round(top)}px)`;
      if (speaker) box.style.setProperty('--tail-h', `${gap - HEAD_GAP}px`);
      box.style.setProperty('--tail-x', `${Math.round(halfW + x - left)}px`);
      box.classList.toggle('has-speaker', Boolean(speaker));
      box.classList.toggle('is-below', isBelow);
    }
  };
}
