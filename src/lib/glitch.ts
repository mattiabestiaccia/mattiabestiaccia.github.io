// Quando il pesce arriva all'altezza di un titolo, la scritta si disturba per un po', poi si ferma.
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const int = (low: number, high: number) => Math.round(low + Math.random() * (high - low));
const COLOURS = ['var(--green)', 'var(--lilac)', 'var(--violet)'];

type Effect = (ink: HTMLElement) => void;

function ghost(ink: HTMLElement, colour: string) {
  const copy = ink.firstElementChild!.cloneNode(true) as HTMLElement;
  const layer = document.createElement('span');
  layer.className = 'ghost';
  layer.style.color = colour;
  layer.append(copy);
  ink.append(layer);
  return layer;
}

function play(el: Element, frames: Keyframe[], duration: number, remove = true) {
  const run = el.animate(frames.map((frame) => ({ easing: 'step-end', ...frame })), { duration });
  if (remove) run.finished.catch(() => {}).finally(() => el.remove());
}

const EFFECTS: Effect[] = [
  // Fasce orizzontali che scivolano di lato.
  (ink) => {
    for (let i = 0; i < 4; i++) {
      const top = int(0, 80);
      play(ghost(ink, i % 2 ? 'var(--violet)' : pick(COLOURS)), [...Array(5)].map(() => ({
        clipPath: `inset(${top}% 0 ${Math.max(0, 80 - top)}% 0)`, transform: `translateX(${int(-22, 22)}px)`,
      })), 560);
    }
  },
  // Due copie colorate che si separano e tornano insieme.
  (ink) => {
    for (const side of [-1, 1]) {
      play(ghost(ink, side < 0 ? 'var(--green)' : 'var(--lilac)'), [6, 11, 4, 8, 2].map((gap) => ({
        transform: `translate(${side * gap}px, ${side * int(-3, 3)}px)`, opacity: 0.8,
      })), 620);
    }
  },
  // Colonne che cadono e risalgono.
  (ink) => {
    for (let i = 0; i < 5; i++) {
      const left = i * 20;
      play(ghost(ink, pick(COLOURS)), [0, 7, 14, 21, 7].map((drop) => ({
        clipPath: `inset(0 ${80 - left}% 0 ${left}%)`, transform: `translateY(${drop + int(-4, 4)}px)`,
      })), int(450, 800));
    }
  },
  // Pixel che saltano via dalla scritta.
  (ink) => {
    const { width, height } = ink.getBoundingClientRect();
    for (let i = 0; i < 16; i++) {
      const bit = document.createElement('i');
      bit.className = 'bit';
      bit.style.cssText = `width:7px;height:7px;color:${pick(COLOURS)};left:${int(0, width / 7) * 7}px;top:${int(0, height / 7) * 7}px`;
      ink.append(bit);
      const x = int(-5, 5) * 7;
      play(bit, [0, 1, 2, 3].map((k) => ({ transform: `translate(${x * k * 0.4}px, ${-k * 7}px)`, opacity: 1 - k * 0.25 })), int(420, 820));
    }
  },
  // La scritta intera sbanda.
  (ink) => play(ink.firstElementChild!, [0, -14, 10, -6, 0].map((skew) => ({ transform: `skewX(${skew}deg) translateX(${skew / 2}px)` })), 480, false),
  // Si allunga e si schiaccia a scatti, con un'eco.
  (ink) => {
    play(ink.firstElementChild!, [1, 1.35, 0.6, 1.15, 1].map((y) => ({ transform: `scaleY(${y})` })), 480, false);
    play(ghost(ink, 'var(--lilac)'), [0, 8, 16, 8].map((x) => ({ transform: `translateX(${x}px)`, opacity: 0.6 })), 480);
  },
];

/** A ogni visita tocca all'effetto successivo, per il nome e per i titoli. */
function turn(): Effect {
  let index = int(0, EFFECTS.length - 1);
  try {
    index = (Number(localStorage.getItem('glitch') ?? index - 1) + 1) % EFFECTS.length || 0;
    localStorage.setItem('glitch', String(index));
  } catch { /* senza memoria l'effetto è a caso */ }
  return EFFECTS[index];
}
const effect = turn();

export class Glitch {
  private timer = 0;

  constructor(private calm: MediaQueryList) {}

  /** Un disturbo ogni tanto, senza fine e senza legame con lo scorrimento. */
  always(ink: HTMLElement) {
    window.setTimeout(() => {
      this.burst(ink);
      this.always(ink);
    }, int(3000, 7000));
  }

  private burst(ink: HTMLElement) {
    if (!document.hidden && !this.calm.matches) effect(ink);
  }

  /** Accende il disturbo sul titolo dato; senza titolo lo spegne. */
  on(title?: HTMLElement) {
    clearTimeout(this.timer);
    const ink = title?.querySelector<HTMLElement>('.ink');
    if (!ink || this.calm.matches) return;
    let left = 5; // poi si ferma, per non disturbare chi legge
    const burst = () => {
      this.burst(ink);
      if (--left) this.timer = window.setTimeout(burst, int(1400, 3200));
    };
    this.timer = window.setTimeout(burst, 280);
  }
}
