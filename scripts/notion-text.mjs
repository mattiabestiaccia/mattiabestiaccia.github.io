// Dal Markdown di Notion (v2) a quello del sito. Il testo è un dato non fidato: passa solo ciò che è previsto.

const plain = (text) => text.replace(/<[^>]*>/g, '').replace(/\\(.)/g, '$1').replace(/\s+/g, ' ').trim();
const same = (a, b) => plain(a).replace(/\.$/, '').toLowerCase() === plain(b).replace(/\.$/, '').toLowerCase();
const word = (text, term) => new RegExp(`(?<![\\p{L}\\p{N}])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);
const withoutTracking = (text) => text.replace(/([?&])utm_source=chatgpt\.com(&|(?=[)>\s#"']|$))/g, (_, before, after) => (after ? before : ''));
const inline = new Set(['b', 'i', 's', 'u', 'code', 'br', 'span', 'mention', 'date', 'link-preview']);
const voidTags = new Set(['area', 'base', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const imageHosts = /^(?:prod-files-secure\.s3\.us-west-2\.amazonaws\.com|(?:[^.]+\.)*(?:notion\.so|notion-static\.com|notionusercontent\.com))$/;

export const slug = (text) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Blocchi separati da righe vuote; un titolo colorato (<h1 color>) occupa più righe. */
function blocks(markdown, protect) {
  const tidy = markdown.replace(/\r\n?/g, '\n').replace(/\0/g, '')
    .replace(/^ {0,3}((`|~)\2{2,})(?!\2)[^`\n]*(?:\n[\s\S]*?(^ {0,3}\1\2*[ \t]*$|(?![\s\S]))|$)/gm,
      (source, _fence, _char, close) => `\n\n${protect(source, close ? 'code' : 'skip')}\n\n`)
    .replace(/(?<![\\`])(`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])*?(?<!`)\1(?!`)/g,
      (source) => protect(source, 'code'));

  let output = '';
  let offset = 0;
  let container;
  for (const tag of tidy.matchAll(/<(\/?)([a-z][\w-]*)(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>/gi)) {
    const [raw, closing, name] = tag;
    if (tidy[tag.index - 1] === '\\') continue;
    const type = name.toLowerCase();
    const single = raw.endsWith('/>') || voidTags.has(type);
    const end = tag.index + raw.length;
    if (container) {
      if (type !== container.type || single) continue;
      container.depth += closing ? -1 : 1;
      if (container.depth) continue;
      const source = tidy.slice(offset, end);
      output += `\n\n${type === 'callout' ? '' : protect(source, type === 'image' ? 'image' : 'skip')}\n\n`;
      offset = end;
      container = undefined;
    } else if (!inline.has(type) && !/^h[1-6]$/.test(type)) {
      output += tidy.slice(offset, tag.index);
      if (single || closing) {
        output += `\n\n${protect(raw, type === 'image' ? 'image' : 'skip')}\n\n`;
        offset = end;
      } else {
        offset = tag.index;
        container = { type, depth: 1 };
      }
    }
  }

  const tail = tidy.slice(offset);
  output += container ? `\n\n${protect(tail, 'skip')}` : tail;
  return output
    .replace(/(<h([1-6])\b[^>]*>)([\s\S]*?)<\/h\2>/gi, (_, tag, level, text) =>
      `\n\n${'#'.repeat(level)} ${protect(tag, 'skip')}${text.trim().replace(/\s*\n\s*/g, ' ')}\n\n`)
    .replace(/^ {0,3}(#{1,6}[ \t]+.*)$/gm, '\n$1\n')
    .split(/\n\s*\n/).map((block) => block.replace(/^\n+|\s+$/g, '')).filter(Boolean);
}

/** Lascia i pochi tag senza attributi, toglie gli altri, accetta solo link http(s) e immagini copiate. */
function clean(text) {
  return withoutTracking(text)
    .replace(/\\</g, '&lt;')
    .replace(/<(\/?)(b|i|s|u|code|br)\s*\/?>/gi, (_, close, tag) => `\0${close}${tag.toLowerCase()}\0`)
    .replace(/<[^>]*>/g, '')
    .replace(/</g, '&lt;')
    .replace(/\0(\/?[a-z]+)\0/g, '<$1>')
    .replace(/\]\((?!https?:\/\/)/g, ']\\(')
    .replace(/\]:/g, ']\\:');
}

function image(block) {
  const markdown = block.match(/^!\[((?:\\.|[^\[\]\\]|\[(?:\\.|[^\[\]\\])*\])*)\]\(\s*(<[^<>\n]+>|\S+?)(?:\s+(?:"[^"]*"|'[^']*'|\([^()]*\)))?\s*\)$/d);
  if (markdown) return { alt: markdown[1], address: markdown[2], range: markdown.indices[2] };

  const tagged = block.match(/^<image\b([^>]*)>([\s\S]*?)<\/image>$|^<image\b([^>]*?)\s*\/>$/id);
  if (!tagged) return null;
  const group = tagged[1] === undefined ? 3 : 1;
  const source = tagged[group].match(/(?:^|\s)source="([^"]*)"/d);
  if (!source) return null;
  const range = source.indices[1].map((index) => tagged.indices[group][0] + index);
  return { alt: tagged[2] ?? '', address: source[1], range };
}

function allowedImage(address) {
  try {
    const url = new URL(address.replace(/^<|>$/g, '').replace(/\\([()])/g, '$1'));
    return url.protocol === 'https:' && imageHosts.test(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Tiene solo le sezioni elencate in `keep`: una sezione nuova o sconosciuta resta fuori.
 * Sotto una sezione tenuta passano anche i sottotitoli che sono una data, ma non dentro un sottotitolo escluso.
 * `held` dice perché la notizia non può uscire.
 */
export function publicText(markdown, title, { keep, drop, hold }, id = '') {
  const pieces = [];
  const protect = (source, kind) => `\0${pieces.push({ source, kind }) - 1}\0`;
  const restore = (text, kind) => text.replace(/\0(\d+)\0/g, (_, index) => {
    const piece = pieces[index];
    return !kind || piece.kind === kind ? piece.source : '';
  });
  const privateTerm = (text) => hold.some((term) => word(withoutTracking(text), term));
  const privateText = (text) => privateTerm(text) || privateTerm(plain(text));
  const heldPrivate = { body: '', images: [], held: 'names a private term' };
  const out = [];
  const images = [];
  let open = false;
  let parent = false;
  let closed = Infinity;
  if (privateText(title) || privateText(id) || privateText(slug(id))) return heldPrivate;

  for (const block of blocks(markdown, protect)) {
    const heading = block.match(/^(#{1,6})[ \t]+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = plain(restore(heading[2]));
      const listed = keep.some((name) => same(name, text));
      if (level < 3) parent = listed;
      if (level <= closed) closed = Infinity;
      open = listed || (level > 2 && level < closed && parent && /^\d{4}-\d{2}-\d{2}\b/.test(text));
      if (!open) closed = Math.min(closed, level);
      if (open) {
        if (privateText(restore(heading[2]))) return heldPrivate;
        out.push(`${level < 3 ? '##' : '###'} ${clean(text).replace(/!\[/g, '&#33;[')}`);
      }
      continue;
    }

    if (!open) continue;
    const raw = restore(block);
    if (drop.some((label) => plain(raw).includes(label))) continue;
    const asset = block.replace(/^\0(\d+)\0$/, (marker, index) =>
      pieces[index].kind === 'image' ? pieces[index].source : marker);
    const picture = image(asset);
    const url = picture && allowedImage(picture.address);
    const candidate = url ? asset.slice(0, picture.range[0]) + asset.slice(picture.range[1]) : raw;
    if (privateText(restore(candidate))) return heldPrivate;
    if (same(raw, title)) continue;

    if (picture) {
      if (url) {
        const alt = plain(restore(picture.alt).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'))
          .replace(/[\\\[\]<>&`!*_~]/g, '\\$&');
        images.push({ url, alt });
        out.push(`\0I${images.length - 1}\0`);
      }
      continue;
    }
    const cleaned = clean(block);
    if (/!\[/.test(cleaned)) continue;
    const text = restore(cleaned, 'code');
    if (text) out.push(text);
  }
  // Un titolo rimasto senza testo non serve.
  const body = out.filter((block, i) => !block.startsWith('#') || (out[i + 1] && !out[i + 1].startsWith('## ') && !(block.startsWith('### ') && out[i + 1].startsWith('#')))).join('\n\n');
  return { body, images, held: body ? null : 'has no public section' };
}
