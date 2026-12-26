// Tema, lingua e messaggio.
const root = document.documentElement;
const theme = document.querySelector<HTMLButtonElement>('.theme')!;

function paint() {
  const dark = root.dataset.theme === 'dark';
  theme.setAttribute('aria-label', dark ? theme.dataset.light! : theme.dataset.dark!);
  theme.title = theme.getAttribute('aria-label')!;
  document.querySelector('meta[name="theme-color"]')!.setAttribute('content', dark ? '#18231a' : '#c4efb8');
}
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch { /* la scelta vale per questa pagina */ }
  paint();
});
paint();

const dialog = document.querySelector<HTMLDialogElement>('.languages')!;
const choices = [...dialog.querySelectorAll<HTMLAnchorElement>('li a')];
document.querySelector('.pick')!.addEventListener('click', () => {
  dialog.showModal();
  choices.find((link) => link.hasAttribute('aria-current'))!.focus();
});
// Le frecce spostano la scelta nella griglia; Invio apre la lingua.
dialog.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const columns = getComputedStyle(dialog.querySelector('ul')!).gridTemplateColumns.split(' ').length;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
  if (!step) return;
  event.preventDefault();
  const now = choices.indexOf(document.activeElement as HTMLAnchorElement);
  choices[now < 0 ? 0 : now + step]?.focus();
});
dialog.querySelector('.shut')!.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
  // Cambiando lingua si resta nella stessa sezione.
  const link = (event.target as Element).closest<HTMLAnchorElement>('a');
  if (link) {
    link.hash = document.querySelector<HTMLAnchorElement>('.menu [aria-current]')?.hash ?? '';
    dialog.close();
  }
});

// Il pannello dei messaggi è disponibile in tutte le pagine con la barra.
const message = document.querySelector<HTMLDialogElement>('.message-panel')!;
const write = document.querySelector<HTMLAnchorElement>('.write')!;
if (typeof message.showModal === 'function') {
  write.setAttribute('aria-haspopup', 'dialog');
  write.setAttribute('aria-controls', message.id);
  write.setAttribute('aria-expanded', 'false');
  let opener: HTMLElement | null = null;
  const openMessage = () => {
    if (message.open) return;
    opener = document.activeElement as HTMLElement | null;
    message.showModal();
    write.setAttribute('aria-expanded', 'true');
    message.querySelector<HTMLButtonElement>('.shut')!.focus({ preventScroll: true });
  };
  write.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openMessage();
  });
  message.querySelector('.shut')!.addEventListener('click', () => message.close());
  message.addEventListener('click', (event) => {
    const r = message.getBoundingClientRect();
    if (event.target === message && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) message.close();
  });
  message.addEventListener('close', () => {
    write.setAttribute('aria-expanded', 'false');
    (opener && opener !== document.body && !opener.closest('dialog') ? opener : write).focus({ preventScroll: true });
    // Mantiene utilizzabili anche i vecchi link diretti al modulo.
    if (location.hash === '#message') history.replaceState(null, '', location.pathname + location.search);
  });
  if (location.hash === '#message') openMessage();
  addEventListener('hashchange', () => { if (location.hash === '#message') openMessage(); });
}

// Stesso invio Formspree, senza salvare i dati nel browser.
const form = document.querySelector<HTMLFormElement>('.note');
form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('button')!;
  const result = form.querySelector<HTMLElement>('.result')!;
  button.disabled = true;
  result.textContent = '';
  try {
    const answer = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
    if (!answer.ok) throw new Error(String(answer.status));
    form.reset();
    result.textContent = form.dataset.sent!;
  } catch {
    const link = document.createElement('a');
    link.href = `mailto:${form.dataset.mail}`;
    link.textContent = form.dataset.mail!;
    result.append(`${form.dataset.failed} `, link);
  }
  button.disabled = false;
});
