// Il ritratto si spaventa: più la pagina lo porta fuori dallo schermo, più sgrana gli occhi e trema.
export class Portrait {
  private idle = 0;
  private mouse = matchMedia('(hover: hover) and (pointer: fine)');

  constructor(private el: SVGElement, private calm: MediaQueryList) {}

  watch() {
    const { top, height } = this.el.getBoundingClientRect();
    const gone = top + scrollY + height * 0.6; // qui anche il viso è uscito in alto
    const amount = scrollY / gone;
    const fear = this.calm.matches || amount < 0.12 ? 0 : amount < 0.35 ? 1 : amount < 0.6 ? 2 : 3;
    this.el.dataset.fear = String(fear);
    // Come il pesce: se la lettura si ferma, smette di tremare e resta con gli occhi aperti.
    // Con il mouse lo spavento passa subito: gli occhi tornano a seguire il puntatore.
    this.el.dataset.shaking = '';
    clearTimeout(this.idle);
    this.idle = window.setTimeout(() => {
      delete this.el.dataset.shaking;
      if (this.mouse.matches) this.el.dataset.fear = '0';
    }, this.mouse.matches ? 400 : 2200);
    return fear > 0;
  }
}
