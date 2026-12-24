// Dal Markdown di Notion (v2) a quello del sito. Il testo è un dato non fidato: passa solo ciò che è previsto.

const plain = (text) => text.replace(/<[^>]*>/g, '').replace(/\\(.)/g, '$1').replace(/\s+/g, ' ').trim();
const same = (a, b) => plain(a).replace(/\.$/, '').toLowerCase() === plain(b).replace(/\.$/, '').toLowerCase();
const word = (text, term) => new RegExp(`(?<![\\p{L}\\p{N}])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);

export const slug = (text) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Blocchi separati da righe vuote; un titolo colorato (<h1 color>) occupa più righe. */
function blocks(markdown) {
  const tidy = markdown.replace(/\r/g, '').replace(/\0/g, '')
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g, (_, level, text) => `\n\n${'#'.repeat(level)} ${plain(text)}\n\n`)
    .replace(/<callout\b[^>]*>[\s\S]*?<\/callout>/g, '\n\n')
    .replace(/^(#{1,6} .*)$/gm, '\n$1\n');
  return tidy.split(/\n\s*\n/).map((block) => block.replace(/^\n+|\s+$/g, '')).filter(Boolean);
}

/** Lascia i pochi tag senza attributi, toglie gli altri, accetta solo link http(s) e immagini copiate. */
function clean(text) {
  return text
    .replace(/([?&])utm_source=chatgpt\.com(&|(?=[)\s#]|$))/g, (_, before, after) => (after ? before : ''))
    .replace(/\\</g, '&lt;')
    .replace(/<(\/?)(b|i|s|u|code|br)\s*\/?>/g, '\0$1$2\0')
    .replace(/<[^>]*>/g, '')
    .replace(/</g, '&lt;')
    .replace(/\0(\/?\w+)\0/g, '<$1>')
    .replace(/\]\((?!https?:\/\/|\/notion\/)/g, ']\\(')
    .replace(/\]:/g, ']\\:');
}

/**
 * Tiene solo le sezioni elencate in `keep`: una sezione nuova o sconosciuta resta fuori.
 * Sotto una sezione tenuta passano anche i sottotitoli che sono una data, ma non dentro un sottotitolo escluso.
 * `held` dice perché la notizia non può uscire.
 */
export function publicText(markdown, title, { keep, drop, hold }) {
  const out = [];
  const images = [];
  let open = false;
  let parent = false;
  let closed = Infinity;
  for (const block of blocks(markdown)) {
    const heading = block.match(/^(#{1,6}) (.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = plain(heading[2]);
      const listed = keep.some((name) => same(name, text));
      if (level < 3) parent = listed;
      if (level <= closed) closed = Infinity;
      open = listed || (level > 2 && level < closed && parent && /^\d{4}-\d{2}-\d{2}\b/.test(text));
      if (!open) closed = Math.min(closed, level);
      if (open) out.push(`${level < 3 ? '##' : '###'} ${clean(text)}`);
      continue;
    }
    if (!open || same(block, title) || drop.some((label) => plain(block).includes(label))) continue;
    const text = block
      .replace(/<image\b[^>]*\bsource="([^"]*)"[^>]*>([\s\S]*?)<\/image>/g, (_, url, alt) => `![${plain(alt)}](${url})`)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => {
        images.push(url);
        return `![${alt}](/notion/@${images.length - 1}@)`;
      });
    out.push(clean(text));
  }
  // Un titolo rimasto senza testo non serve.
  const body = out.filter((block, i) => !block.startsWith('#') || (out[i + 1] && !out[i + 1].startsWith('## ') && !(block.startsWith('### ') && out[i + 1].startsWith('#')))).join('\n\n');
  const term = hold.find((name) => word(`${title}\n${body}`, name));
  const held = term ? 'names a private term' : body ? null : 'has no public section';
  return { body, images, held };
}
