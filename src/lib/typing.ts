// Il testo di About si scrive da solo, come in un terminale: qualche errore, la cancellazione, la correzione.
const KEYS: Record<string, string> = {
  a: 'sq', b: 'vn', c: 'xv', d: 'sf', e: 'wr', f: 'dg', g: 'fh', h: 'gj', i: 'uo', j: 'hk', k: 'jl', l: 'kò', m: 'n',
  n: 'bm', o: 'ip', p: 'o', q: 'wa', r: 'et', s: 'ad', t: 'ry', u: 'yi', v: 'cb', w: 'qe', x: 'zc', y: 'tu', z: 'xs',
};
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const between = (low: number, high: number) => low + Math.random() * (high - low);
const any = <T,>(list: ArrayLike<T>) => list[Math.floor(Math.random() * list.length)];

export async function type(lines: HTMLElement[], calm: MediaQueryList) {
  const show = () => lines.forEach((line) => line.classList.add('on'));
  if (calm.matches || typeof Intl.Segmenter !== 'function') return show();

  const segmenter = new Intl.Segmenter(document.documentElement.lang, { granularity: 'grapheme' });
  const cursor = document.createElement('span');
  cursor.className = 'cursor';
  const skip = new AbortController();
  const jobs = lines.map((line, index) => {
    const text = line.textContent!;
    // La copia invisibile tiene il posto: la pagina non si muove mentre il testo cresce.
    const whole = document.createElement('span');
    whole.className = 'whole';
    whole.textContent = text;
    const written = document.createElement('span');
    written.className = 'written';
    written.setAttribute('aria-hidden', 'true');
    line.replaceChildren(whole, written);
    return {
      text,
      written,
      finish() {
        written.remove();
        whole.classList.remove('whole');
        if (index === lines.length - 1) whole.append(cursor);
      },
    };
  });
  function finishAll() {
    skip.abort();
    jobs.forEach((job) => job.finish());
  }
  lines.forEach((line) => line.addEventListener('click', finishAll, { signal: skip.signal }));
  show();

  for (const { text, written, finish } of jobs) {
    const letters = [...segmenter.segment(text)].map((part) => part.segment);
    const paper = document.createTextNode('');
    written.append(paper, cursor);
    let slip = Math.round(between(14, 34)); // a che lettera arriva il prossimo errore
    for (let i = 0; i < letters.length; i++) {
      if (i >= slip && i < letters.length - 4 && /\p{L}/u.test(letters[i])) {
        const right = paper.data;
        const near = KEYS[letters[i].toLowerCase()];
        const wrong = near ? any(near) : any(letters.filter((letter) => letter !== letters[i] && /\p{L}/u.test(letter)));
        // Se ne accorge dopo qualche lettera, torna indietro e riscrive.
        const typed = [wrong, ...letters.slice(i + 1, i + 1 + Math.round(between(0, 3)))];
        for (const letter of typed) {
          paper.data += letter;
          await wait(between(30, 70));
          if (skip.signal.aborted) return;
        }
        await wait(between(220, 420));
        if (skip.signal.aborted) return;
        for (let k = typed.length - 1; k >= 0; k--) {
          paper.data = right + typed.slice(0, k).join('');
          await wait(between(45, 80));
          if (skip.signal.aborted) return;
        }
        await wait(between(90, 180));
        if (skip.signal.aborted) return;
        slip = i + Math.round(between(38, 75));
      }
      paper.data += letters[i];
      await wait(/[.,:;。，、।،]/.test(letters[i]) ? between(120, 240) : between(12, 42));
      if (skip.signal.aborted) return;
    }
    finish();
  }
  skip.abort();
}
