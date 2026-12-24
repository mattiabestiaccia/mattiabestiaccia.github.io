// Il ritratto si spaventa: più la pagina lo porta fuori dallo schermo, più sgrana gli occhi e trema.
export class Portrait {
  private idle = 0;

  constructor(private el: SVGElement) {}

  watch() {
    const { top, height } = this.el.getBoundingClientRect();
    const gone = top + scrollY + height * 0.6; // qui anche il viso è uscito in alto
    const amount = scrollY / gone;
    this.el.dataset.fear = String(amount < 0.12 ? 0 : amount < 0.35 ? 1 : amount < 0.6 ? 2 : 3);
    // Come il pesce: se la lettura si ferma, smette di tremare e resta con gli occhi aperti.
    this.el.dataset.shaking = '';
    clearTimeout(this.idle);
    this.idle = window.setTimeout(() => { delete this.el.dataset.shaking; }, 2200);
  }
}
