// Tasti in stile Neovim. Le scorciatoie del browser restano sue: qui contano solo i tasti senza Ctrl, Alt e Meta.
import { letter, press } from './keymap.js';
import { prepare, search } from './search.js';

interface Page {
  /** L'elemento che scorre. */
  box: () => Element;
  /** Scorre la pagina e fa tornare l'indice a seguirla; senza, scorre `box`. */
  scroll?: (by: number) => void;
  /** Va avanti o indietro nell'indice. */
  step?: (by: number) => void;
}
interface Command { title: string; text?: string; run: () => void }
const editable = 'input, textarea, select, [contenteditable]';

export function keys({ box, scroll = (top) => box().scrollBy({ top, behavior: 'instant' }), step }: Page) {
  const badge = document.querySelector<HTMLElement>('.mode');
  const help = document.querySelector<HTMLDialogElement>('.help');
  const line = document.querySelector<HTMLDialogElement>('.command');
  const find = document.querySelector<HTMLInputElement>('.search input');
  const toggle = help?.querySelector<HTMLInputElement>('input');
  let on = true;
  try { on = localStorage.getItem('keys') !== 'off'; } catch { /* senza memoria i tasti sono accesi */ }
  let pending = '';
  let timer = 0;

  function show() {
    if (!badge) return;
    const mode = !on ? 'OFF' : line!.open ? 'COMMAND' : document.activeElement?.matches(editable) && !help!.open ? 'INSERT' : 'NORMAL';
    badge.dataset.mode = mode;
    badge.querySelector('b')!.textContent = mode;
    badge.querySelector('i')!.textContent = pending;
  }
  function wait(keys: string) {
    clearTimeout(timer);
    pending = keys;
    if (keys) timer = window.setTimeout(() => wait(''), 3000);
    show();
  }
  function power(value: boolean) {
    on = value;
    if (toggle) toggle.checked = on;
    try { if (on) localStorage.removeItem('keys'); else localStorage.setItem('keys', 'off'); } catch { /* vale per questa pagina */ }
    wait('');
  }

  /** L'altro ramo dell'indice, se c'è. */
  const branch = (by: number) => {
    const all = [...document.querySelectorAll<HTMLAnchorElement>('.menu .branch')];
    const next = all[all.findIndex((link) => link.parentElement!.classList.contains('on')) + by];
    if (next) location.assign(next.href);
  };
  /** Le notizie in vista: i risultati della ricerca, oppure le schede e i giorni. */
  const result = (by: number) => {
    const all = [...document.querySelectorAll<HTMLElement>('.found a:not(.news-detail), .card a:not(.news-detail), .day summary, .day[open] a:not(.news-detail), .day details[open] a:not(.news-detail)')]
      .filter((el) => el.getClientRects().length);
    const now = all.indexOf(document.activeElement as HTMLElement);
    const next = all[now < 0 ? (by > 0 ? by - 1 : all.length + by) : Math.max(0, Math.min(all.length - 1, now + by))];
    next?.focus({ preventScroll: true });
    next?.scrollIntoView({ block: 'center', behavior: 'instant' });
  };
  const actions: Record<string, (count: number) => void> = {
    down: (count) => scroll(72 * count),
    up: (count) => scroll(-72 * count),
    halfDown: (count) => scroll((innerHeight / 2) * count),
    halfUp: (count) => scroll((-innerHeight / 2) * count),
    top: () => scroll(-box().scrollHeight),
    bottom: () => scroll(box().scrollHeight),
    nextSection: (count) => step?.(count),
    previousSection: (count) => step?.(-count),
    nextBranch: () => branch(1),
    previousBranch: () => branch(-1),
    nextResult: (count) => result(count),
    previousResult: (count) => result(-count),
    search: () => {
      if (find) { find.focus(); find.select(); } else if (badge?.dataset.search) location.assign(`${badge.dataset.search}#search`);
    },
    help: () => { help?.showModal(); show(); },
    command: () => open(),
  };

  // La riga di comando: le voci dell'indice, le lingue, il tema.
  const input = line?.querySelector('input');
  const list = line?.querySelector('ul');
  let commands: ReturnType<typeof prepare> = [];
  let found: Command[] = [];
  let chosen = 0;
  const click = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();
  function known(): Command[] {
    const theme = (value: string) => () => { if (document.documentElement.dataset.theme !== value) click('.theme'); };
    return [
      ...[...document.querySelectorAll<HTMLAnchorElement>('.menu li a')].map((link) => ({ title: link.textContent!, run: () => link.click() })),
      { title: 'set background=dark', text: 'theme colorscheme', run: theme('dark') },
      { title: 'set background=light', text: 'theme colorscheme', run: theme('light') },
      ...[...document.querySelectorAll<HTMLAnchorElement>('.languages li a')].map((link) => ({
        title: `lang ${link.querySelector('b')!.textContent}`, text: link.lang, run: () => link.click(),
      })),
      { title: 'cv', text: 'curriculum resume', run: () => click('.keys a[href$=".pdf"]') },
      { title: 'message', text: 'mail contact', run: () => click('.write') },
      { title: 'help', text: 'keys', run: () => actions.help(1) },
      { title: 'set nokeys', text: 'off', run: () => power(false) },
    ];
  }
  function draw() {
    const query = input!.value.trim();
    found = query ? search(commands, query) as Command[] : commands.map(({ entry }) => entry as Command);
    chosen = Math.min(chosen, Math.max(0, found.length - 1));
    list!.replaceChildren(...found.map(({ title, run }, i) => {
      const item = document.createElement('li');
      item.id = `command-${i}`;
      item.role = 'option';
      item.ariaSelected = String(i === chosen);
      item.dir = 'auto';
      item.textContent = title;
      item.addEventListener('click', () => { line!.close(); run(); });
      return item;
    }));
    if (found.length) input!.setAttribute('aria-activedescendant', `command-${chosen}`);
    else input!.removeAttribute('aria-activedescendant');
    list!.children[chosen]?.scrollIntoView({ block: 'nearest' });
    line!.querySelector('[role="status"]')!.textContent = found.length ? '' : `E492: Not an editor command: ${query}`;
  }
  function open() {
    if (!line) return;
    commands = prepare(known().map((command) => ({ summary: '', text: '', ...command })));
    input!.value = '';
    chosen = 0;
    line.showModal();
    draw();
    show();
  }
  input?.addEventListener('input', () => { chosen = 0; draw(); });
  input?.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    const by = event.key === 'ArrowDown' || (event.key === 'Tab' && !event.shiftKey) ? 1 : event.key === 'ArrowUp' || event.key === 'Tab' ? -1 : 0;
    if (by && found.length) {
      event.preventDefault();
      chosen = (chosen + by + found.length) % found.length;
      draw();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const command = found[chosen];
      if (!command) return;
      line!.close();
      command.run();
    } else if (event.key === 'Backspace' && !input!.value) line!.close(); // come in Neovim
  });

  for (const dialog of [help, line]) {
    dialog?.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog?.addEventListener('close', show);
  }
  help?.querySelector('.shut')!.addEventListener('click', () => help.close());
  toggle?.addEventListener('change', () => power(toggle.checked));
  badge?.addEventListener('click', () => actions.help(1));
  for (const type of ['focusin', 'focusout']) document.addEventListener(type, () => queueMicrotask(show));

  document.addEventListener('keydown', (event) => {
    if (!on || event.defaultPrevented || event.isComposing) return;
    // AltGr serve a scrivere [ e ] su molte tastiere: non è una scorciatoia.
    if ((event.ctrlKey || event.altKey || event.metaKey) && !event.getModifierState('AltGraph')) return;
    const target = event.target as HTMLElement;
    if (target.closest('dialog')) return;
    if (target.matches(editable)) {
      if (event.key === 'Escape' || (event.key === 'Enter' && target === find)) {
        event.preventDefault();
        target.blur();
        if (event.key === 'Enter') result(1);
      }
      return;
    }
    if (event.key === 'Escape') return wait('');
    if (event.key.length > 1 || event.key === ' ') return;
    const { pending: next, action, count } = press(pending, letter(event));
    if (action || next) event.preventDefault();
    wait(next);
    if (action) actions[action](count!);
  });

  if (badge) badge.hidden = false; // senza JavaScript i tasti non ci sono
  power(on);
  if (find && location.hash === '#search') find.focus();
}
