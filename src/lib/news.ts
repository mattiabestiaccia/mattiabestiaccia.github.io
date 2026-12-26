import { prepare, search } from './search.js';

interface Entry { url: string; sourceUrl?: string; title: string; summary?: string; text: string; day: string; provider?: { name: string; image: string } }
const most = 30;

for (const form of document.querySelectorAll<HTMLFormElement>('.search')) {
  const input = form.querySelector('input')!;
  const status = form.querySelector('[role="status"]')!;
  const list = form.nextElementSibling as HTMLUListElement;
  // Mentre si cerca, i risultati prendono il posto dei giorni.
  const rest = [...form.closest('.flow')!.querySelectorAll<HTMLElement>('.row:not(:has(.search))')];
  let index: Promise<ReturnType<typeof prepare>> | undefined;
  const load = () => index ??= fetch(form.dataset.index!)
    .then((response) => { if (!response.ok) throw new Error(String(response.status)); return response.json(); })
    .then((entries: Entry[]) => prepare(entries))
    .catch((error) => { index = undefined; throw error; });

  const item = ({ url, sourceUrl, title, summary, day, provider }: Entry) => {
    const li = document.createElement('li');
    const heading = document.createElement('h3');
    const link = document.createElement('a');
    const text = document.createElement('p');
    const time = document.createElement('time');
    link.className = 'news-primary';
    link.href = sourceUrl ?? url;
    heading.textContent = title;
    if (sourceUrl) {
      link.title = form.dataset.original!;
      const arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.className = 'news-external';
      arrow.textContent = ' ↗';
      heading.append(arrow);
    }
    text.textContent = summary ?? '';
    time.className = 'quiet';
    time.dateTime = time.textContent = day;
    if (provider) {
      const badge = document.createElement('span');
      badge.className = 'provider-badge';
      const img = document.createElement('img');
      img.alt = '';
      img.src = provider.image;
      img.width = img.height = 32;
      const name = document.createElement('span');
      name.textContent = provider.name;
      badge.append(img, name);
      link.append(badge);
    }
    link.append(heading, text, time);
    li.append(link);
    if (sourceUrl) {
      const detail = document.createElement('a');
      detail.href = url;
      detail.className = 'news-detail quiet';
      detail.textContent = form.dataset.details!;
      li.append(detail);
    }
    return li;
  };

  async function run() {
    const query = input.value.trim();
    let found: Entry[] = [];
    let message = '';
    if (query) {
      try {
        found = search(await load(), query) as Entry[];
        message = found.length ? (found.length > most ? `${most} / ${found.length}` : String(found.length)) : form.dataset.none!;
      } catch {
        message = form.dataset.failed!;
      }
      if (query !== input.value.trim()) return; // nel frattempo si è scritto altro
    }
    list.replaceChildren(...found.slice(0, most).map(item));
    list.hidden = !found.length;
    for (const part of rest) part.hidden = found.length > 0;
    status.textContent = message;
  }
  input.addEventListener('focus', () => { load().catch(() => {}); }, { once: true });
  input.addEventListener('input', run);
  form.addEventListener('submit', (event) => { event.preventDefault(); run(); });
  if (input.value) run(); // il browser può riproporre la ricerca di prima
}
