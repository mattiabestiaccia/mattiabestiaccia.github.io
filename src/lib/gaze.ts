// Il ritratto vivo: gli occhi seguono il puntatore, le palpebre battono, le sopracciglia cambiano espressione.
const between = (low: number, high: number) => low + Math.random() * (high - low);
// Espressione, spostamento delle palpebre (in su è negativo), durata in millisecondi.
const MOODS = [['up', -1, 1300], ['wow', -2, 1100], ['frown', 0, 1500]] as const;

// Centri degli occhi nel disegno, largo 52 pixel.
const LEFT = [21, 35] as const;
const RIGHT = [33, 27] as const;
const toward = (from: readonly [number, number], x: number, y: number) => {
  const far = Math.hypot(x - from[0], y - from[1]) || 1;
  const step = Math.min(2, far / 2) / far;
  return `translate(${Math.round((x - from[0]) * step)}px, ${Math.round((y - from[1]) * step)}px)`;
};

export class Gaze {
  private x = 0;
  private y = 0;
  private lid = 0;
  private last = -1;
  private nap = 0;
  private mouse?: [number, number];

  constructor(private el: SVGElement, private calm: MediaQueryList) {
    let frame = 0;
    addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      this.mouse = [event.clientX, event.clientY];
      frame ||= requestAnimationFrame(() => { frame = 0; this.follow(); });
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame);
      frame = this.x = this.y = 0;
      this.mouse = undefined;
      delete this.el.dataset.near;
      this.draw();
    });
    this.blink();
    this.frown();
    this.doze();
  }

  follow() { if (this.mouse) this.look(...this.mouse); }

  /** Le pupille si spostano di pixel interi e restano dentro le lenti: due a sinistra, uno a destra, uno in altezza. */
  private look(x: number, y: number) {
    const { left, top, width, height } = this.el.getBoundingClientRect();
    this.meet(((x - left) * 52) / width, ((y - top) * 52) / width);
    const dx = x - (left + width * 0.52);
    const dy = y - (top + height * 0.48);
    const far = Math.hypot(dx, dy);
    const near = Math.min(1, far / (width * 0.6));
    this.x = far ? Math.min(1, Math.round((dx / far) * 2 * near)) : 0;
    this.y = far ? Math.round((dy / far) * near) : 0;
    this.draw();
  }

  /** Più il puntatore è vicino, più il ritratto si agita. Le misure sono in pixel del disegno. */
  private meet(x: number, y: number) {
    const left = Math.hypot(x - LEFT[0], y - LEFT[1]);
    const right = Math.hypot(x - RIGHT[0], y - RIGHT[1]);
    const middle = Math.hypot(x - 27, y - 31);
    const near = this.calm.matches || middle > 55 ? ''
      : left < 5 ? 'left' : right < 5 ? 'right'
      : middle < 5 ? 'cross' : middle < 26 ? 'close' : 'near';
    if (near) { this.el.dataset.near = near; this.wake(); } else delete this.el.dataset.near;
    // Fra i due occhi, ogni pupilla guarda verso il naso.
    this.el.style.setProperty('--left', near === 'cross' ? 'translate(3px, -2px)' : toward(LEFT, x, y));
    this.el.style.setProperty('--right', near === 'cross' ? 'translate(-3px, 2px)' : toward(RIGHT, x, y));
  }

  private draw(shut = false) {
    const closed = shut || 'asleep' in this.el.dataset;
    const { x, y } = closed || this.calm.matches ? { x: 0, y: 0 } : { x: this.x, y: this.y };
    // Le palpebre accompagnano lo sguardo; chiuse, coprono la pupilla.
    const lid = closed ? 2 : Math.min(y, 0) + this.lid;
    this.el.style.setProperty('--look', `translate(${x}px, ${y}px)`);
    this.el.style.setProperty('--lid', `translateY(${lid}px)`);
  }

  private get still() { return document.hidden || this.calm.matches; }

  /** Si addormenta ogni 20-40 secondi, per due giri di zZzZ; il puntatore vicino o lo spavento lo svegliano. */
  private doze() {
    window.setTimeout(() => {
      this.doze();
      const { near, fear } = this.el.dataset;
      if (this.still || near || Number(fear)) return;
      delete this.el.dataset.mood;
      this.lid = 0;
      this.el.dataset.asleep = '';
      this.draw();
      this.nap = window.setTimeout(() => this.wake(), 7200);
    }, between(20000, 40000));
  }

  wake() {
    window.clearTimeout(this.nap);
    if (!('asleep' in this.el.dataset)) return;
    delete this.el.dataset.asleep;
    this.draw();
  }

  private blink() {
    const close = (then: () => void) => {
      if (!this.still) this.draw(true);
      window.setTimeout(() => { this.draw(); then(); }, 130);
    };
    window.setTimeout(() => {
      // Ogni tanto il battito è doppio.
      close(() => { if (Math.random() < 0.25) window.setTimeout(() => close(() => {}), 120); });
      this.blink();
    }, between(2200, 6000));
  }

  private frown() {
    window.setTimeout(() => {
      this.frown();
      if (this.still || 'asleep' in this.el.dataset) return;
      this.last = (this.last + 1 + Math.floor(Math.random() * (MOODS.length - 1))) % MOODS.length;
      const [mood, lid, time] = MOODS[this.last];
      this.el.dataset.mood = mood;
      this.lid = lid;
      this.draw();
      window.setTimeout(() => { delete this.el.dataset.mood; this.lid = 0; this.draw(); }, time);
    }, between(5000, 10000));
  }
}
