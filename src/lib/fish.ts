// Il carattere del pesce palla: si eccita, scatta, fa l'occhiolino, soffia bolle.
const SVG = 'http://www.w3.org/2000/svg';
const RINGS = [
  'M0 0h2v2h-2z',
  'M1 0h2v1h-2zM0 1h1v2h-1zM3 1h1v2h-1zM1 3h2v1h-2z',
  'M1 0h3v1h-3zM0 1h1v3h-1zM4 1h1v3h-1zM1 4h3v1h-3zM3 1h1v1h-1z',
];
const FACES: Record<string, [eyes: string, mouth: string]> = {
  spin: ['joy', 'm2'],
  wink: ['wink', 'm1'],
  puff: ['e2', 'm0'],
  hop: ['joy', 'm2'],
  tilt: ['e1', 'm1'],
};
const between = (low: number, high: number) => low + Math.random() * (high - low);

export class Fish {
  private level = 0;
  private busy = 0; // timer dello scatto o del gesto in corso
  private idle = 0;
  private bag: string[] = [];

  private words: string[] = [];
  private host?: HTMLElement;

  constructor(private el: SVGElement, private calm: MediaQueryList) {}

  /** Nei dialetti il pesce ogni tanto esclama qualcosa. */
  speak(words: string[], host: HTMLElement) {
    this.words = words;
    this.host = host;
  }

  private shout() {
    if (!this.words.length || !this.host || this.host.querySelector('.shout')) return;
    const bubble = document.createElement('span');
    bubble.className = 'shout';
    bubble.setAttribute('aria-hidden', 'true');
    bubble.textContent = this.words[Math.floor(Math.random() * this.words.length)];
    this.host.append(bubble);
    window.setTimeout(() => bubble.remove(), 1700);
  }

  /** Quanto manca al prossimo scatto, da 0 a 1: gli occhi si sgranano e il corpo si agita. */
  excite(amount: number) {
    this.level = amount < 0.15 ? 0 : amount < 0.45 ? 1 : amount < 0.75 ? 2 : 3;
    // L'attesa del prossimo scatto vince sul gesto ancora in corso.
    if (this.busy && this.level > 1 && 'trick' in this.el.dataset) {
      clearTimeout(this.busy);
      this.busy = 0;
      delete this.el.dataset.trick;
    }
    if (!this.busy) this.show();
    // Se la lettura si ferma, il pesce si calma: niente agitazione accanto al testo.
    clearTimeout(this.idle);
    this.idle = window.setTimeout(() => { this.level = Math.min(this.level, 1); if (!this.busy) this.show(); }, 2200);
  }

  /** Scatto verso la nuova fermata, poi un gesto a sorpresa. */
  leap() {
    clearTimeout(this.busy);
    this.set('joy', 'm2', 0);
    this.busy = window.setTimeout(() => { this.busy = 0; this.trick(); this.blow(3); }, 260);
  }

  /** Bolle e battiti di ciglia, ogni tanto. */
  breathe() {
    window.setTimeout(() => {
      if (this.visible()) { if (Math.random() < 0.7) this.blow(1 + Math.floor(Math.random() * 3)); else this.blink(); }
      this.breathe();
    }, between(2800, 6500));
  }

  /** Per la scena in About: gli stessi gesti, senza bisogno di scorrere. */
  perform() {
    this.breathe();
    const next = () => window.setTimeout(() => { if (this.visible()) this.trick(); next(); }, between(4500, 8000));
    next();
  }

  private visible() {
    const { top, bottom } = this.el.getBoundingClientRect();
    return !document.hidden && !this.calm.matches && bottom > 0 && top < innerHeight;
  }

  private set(eyes: string, mouth: string, level: number) {
    Object.assign(this.el.dataset, { eyes, mouth, ex: String(level) });
  }

  private show() {
    const faces = [['e0', 'm0'], ['e1', 'm0'], ['e1', 'm1'], ['e2', 'm2']];
    this.set(faces[this.level][0], faces[this.level][1], this.level);
  }

  private blink() {
    if (this.busy) return;
    this.el.dataset.eyes = 'shut';
    this.busy = window.setTimeout(() => { this.busy = 0; this.show(); }, 160);
  }

  private trick() {
    if (this.busy) return;
    // Tutti i gesti una volta, in ordine casuale, prima di ripeterne uno.
    if (!this.bag.length) this.bag = Object.keys(FACES).sort(() => Math.random() - 0.5);
    const name = this.bag.pop()!;
    if (Math.random() < 0.45) this.shout();
    this.set(...FACES[name], 0);
    delete this.el.dataset.trick;
    this.el.getBoundingClientRect(); // fa ripartire l'animazione
    this.el.dataset.trick = name;
    this.busy = window.setTimeout(() => { this.busy = 0; delete this.el.dataset.trick; this.show(); }, 900);
  }

  private blow(count: number) {
    if (this.calm.matches) return;
    for (let i = 0; i < count; i++) {
      const bubble = document.createElementNS(SVG, 'path');
      bubble.setAttribute('d', RINGS[Math.floor(Math.random() * RINGS.length)]);
      bubble.setAttribute('class', Math.random() < 0.3 ? 'd' : 'a');
      this.el.append(bubble);
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = 16 + side * between(5, 11);
      const rise = between(16, 28);
      const frames = [0, 1, 2, 3, 4].map((k) => ({
        transform: `translate(${Math.round(x + side * k + (k % 2 ? 2 : -1))}px, ${Math.round(8 - (rise * k) / 4)}px)`,
        opacity: k === 4 ? 0 : 1,
      }));
      bubble.animate(frames, { duration: between(1300, 2100), delay: i * 220, easing: 'steps(6)', fill: 'both' })
        .finished.finally(() => bubble.remove());
    }
  }
}
