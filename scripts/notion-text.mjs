const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '\n': '&#10;' };
const decoded = Object.fromEntries(Object.entries(entities).map(([char, entity]) => [entity, char]));
export const escapeHtml = (text) => text.replace(/[&<>"'\n]/g, (char) => entities[char]);
export const slug = (text) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const escapedAngle = /(?<escaped>\\<)/;
const backticks = /(?<!`)(?<ticks>`+)(?!`)(?<literal>[^\n]*?)(?<!`)\k<ticks>(?!`)/;
const codeTag = /<code>(?<code>[^\n]*?)<\/code>/;
const tag = /<(?<closing>\/?)(?<name>[a-z][\w-]*)(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>/;
const fenceOpen = /^(?<fence>(?<indent>[ \t]*)(?<marker>`{3,})(?!`)[^`\n]*)$/;
const htmlBlock = /^(?:h[1-6]|callout|p|ol|ul|image)$/i;
const voidTags = /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;
const color = '(?: color="[\\w-]+")?';
const imageHosts = /^(?:prod-files-secure\.s3\.us-west-2\.amazonaws\.com|(?:[^.]+\.)*(?:notion\.so|notion-static\.com|notionusercontent\.com))$/;
const unknown = Symbol('unknown format');

const withoutTracking = (text) => text.replace(/([?&])utm_source=chatgpt\.com(&|(?=[)\]<>\s#"']|[.,;:!?…]+(?:[)\]<>\s"']|$)|$))/g,
  (_, before, after) => (after ? before : ''));
const decodeHtml = (html) => html.replace(/&(amp|lt|gt|quot|#39|#10);/g, (entity) => decoded[entity]);
const decodeOnce = (text) => text.replace(/(?:%[\da-f]{2})+/gi,
  (bytes) => Buffer.from(bytes.replace(/%/g, ''), 'hex').toString('utf8'));
// Un indirizzo può essere codificato più volte: si decodifica finché cambia.
const decodePercent = (text) => {
  let current = text;
  for (let next; (next = decodeOnce(current)) !== current;) current = next;
  return current;
};
const textFromHtml = (html) => decodeHtml(html.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
const comparable = (text) => text.replace(/\s+/g, ' ').trim().replace(/\.$/, '').toLowerCase();
const word = (text, term) => new RegExp(`(?<![\\p{L}\\p{N}])${term.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);

function* blocks(source) {
  const tokens = new RegExp([
    fenceOpen.source, escapedAngle.source, backticks.source, codeTag.source, tag.source,
    /(?<tildeFence>^[ \t]*~{3,})/.source,
    /(?<comment><!--[\s\S]*?(?:-->|(?![\s\S])))/.source,
    /(?<heading>^#{1,6}(?=[ \t]|$))|(?<newline>\n(?:[ \t]*\n)?)/.source,
  ].join('|'), 'gim');
  const containers = [];
  let start = 0;
  let standalone = false;
  let callout = false;

  for (let token; (token = tokens.exec(source));) {
    const { fence, indent, marker, name, closing, heading, newline, comment, tildeFence } = token.groups;
    if ((comment && !comment.endsWith('-->')) || (tildeFence && !callout)) throw unknown;
    const atLineStart = token.index === 0 || source[token.index - 1] === '\n';
    const root = !containers.length && (heading || (name && !closing && atLineStart && htmlBlock.test(name)));

    if (!containers.length && (root || fence)) {
      if (token.index > start) yield { raw: source.slice(start, token.index).trimEnd() };
      start = token.index;
      standalone = true;
      callout = name?.toLowerCase() === 'callout';
    }
    if (fence) {
      const end = new RegExp(`^${indent} {0,3}\`{${marker.length},}[ \\t]*$`, 'gm');
      end.lastIndex = tokens.lastIndex + 1;
      const close = end.exec(source);
      if (!close) throw unknown;
      const lines = source.slice(tokens.lastIndex + 1, close.index).replace(/\n$/, '').split('\n');
      if (indent && lines.some((line) => line.trim() && !line.startsWith(indent))) throw unknown;
      tokens.lastIndex = end.lastIndex;
      if (!containers.length) {
        const raw = source.slice(start, tokens.lastIndex);
        const code = lines.map((line) => line.startsWith(indent) ? line.slice(indent.length) : line).join('\n');
        yield { raw, code };
        start = tokens.lastIndex;
        standalone = false;
      }
    } else if (name) {
      const type = name.toLowerCase();
      if (!voidTags.test(type) && !token[0].endsWith('/>')) {
        if (!closing) containers.push(type);
        else if (containers.at(-1) === type) containers.pop();
      }
      if (callout && !containers.length) {
        start = tokens.lastIndex;
        standalone = false;
        callout = false;
      }
    } else if (newline && !containers.length && (standalone || newline.length > 1)) {
      if (token.index > start) yield { raw: source.slice(start, token.index).trimEnd() };
      start = tokens.lastIndex;
      standalone = false;
    }
  }
  if (containers.length) throw unknown;
  if (start < source.length) yield { raw: source.slice(start).trimEnd() };
}

function httpUrl(address) {
  const unwrapped = address.replace(/^<|>$/g, '');
  if (!/^https?:\/\//i.test(unwrapped)) return null;
  try {
    return new URL(unwrapped);
  } catch {
    return null;
  }
}

function inlineHtml(source) {
  const tokens = new RegExp([
    escapedAngle.source, backticks.source, codeTag.source,
    /<(?<break>br)\s*\/?>|<(?<close>\/?)(?<style>b|i|s|u)>/.source,
    /\[(?<label>[^\[\]\n]*)\]\((?<target><[^<>\n]+>|(?:[^\s<>\\()]|\([^\s<>\\()]*\))+)\)/.source,
  ].join('|'), 'g');
  const tags = [];
  let html = '';
  let offset = 0;
  const literalHtml = (text) => {
    if (/<(?![ \d=])|`|!\[|\[\^|\](?:\(|\[)/.test(text)) throw unknown;
    return escapeHtml(text);
  };

  for (const token of source.matchAll(tokens)) {
    const { escaped, literal, code, break: lineBreak, close, style, label, target } = token.groups;
    const gap = source.slice(offset, token.index);
    if (target && (gap.endsWith('!') || label.startsWith('^'))) throw unknown;
    html += literalHtml(gap);
    offset = token.index + token[0].length;
    if (escaped) html += '&lt;';
    else if (literal !== undefined || code !== undefined) {
      html += `<code>${escapeHtml(literal ?? code)}</code>`;
    } else if (lineBreak) html += '<br>';
    else if (style) {
      if (!close) tags.push(style);
      else if (tags.pop() !== style) throw unknown;
      html += `<${close}${style}>`;
    } else {
      const url = httpUrl(withoutTracking(target));
      if (!url) throw unknown;
      html += `<a href="${escapeHtml(url.href)}">${inlineHtml(label)}</a>`;
    }
  }
  if (tags.length) throw unknown;
  return html + literalHtml(source.slice(offset));
}

function image(raw) {
  const markdown = raw.match(/^!\[((?:\\.|[^\[\]\\]|\[(?:\\.|[^\[\]\\])*\])*)\]\(\s*(<[^<>\n]+>|\S+?)\s*\)$/d);
  if (markdown) return { alt: markdown[1], address: markdown[2], range: markdown.indices[2] };
  const tagged = raw.match(new RegExp(`^<image${color} source="([^"]+)"${color}\\s*(?:/>|>([\\s\\S]*?)</image>)$`, 'd'));
  return tagged && { alt: tagged[2] ?? '', address: tagged[1], range: tagged.indices[1] };
}

function prose(raw) {
  const paragraph = raw.match(new RegExp(`^<p${color}>([\\s\\S]*)</p>$`));
  const htmlList = raw.match(new RegExp(`^<(ul|ol)${color}>([\\s\\S]*)</\\1>$`));
  const item = /^(?:(-)|(\d+)\.)[ \t]+(.+)$/;
  let lines = [paragraph?.[1].trim() ?? raw];
  let list;
  if (htmlList) {
    list = htmlList[1];
    const items = new RegExp(`\\s*<li${color}>([\\s\\S]*?)</li>\\s*`, 'gy');
    lines = htmlList[2].trim().split(items);
    if (lines.length < 3 || lines.some((line, index) => index % 2 === 0 && line)) throw unknown;
    lines = lines.filter((_, index) => index % 2 === 1).map((line) => line.trim());
  } else if (item.test(raw.split('\n', 1)[0])) {
    const entries = raw.split('\n').map((line) => line.match(item));
    list = entries[0][1] ? 'ul' : 'ol';
    if (entries.some((entry) => !entry || Boolean(entry[1]) !== (list === 'ul'))) throw unknown;
    lines = entries.map((entry) => entry[3]);
  }
  const content = lines.map((line) => {
    if (/^[ \t]*(?:#{1,6}(?=\s|$)|[>|]|[-*+]\s|\d+\.\s|\[[ xX]\](?=\s|$)|\[[^\]\n]+\]:|\$\$(?:[ \t]*$|[^\n]*\$\$[ \t]*$)|[-=]+\s*$)/m.test(line) ||
        /^(?: {4}|\t)\S/m.test(line)) throw unknown;
    return inlineHtml(line);
  });
  return list ? `<${list}><li>${content.join('</li><li>')}</li></${list}>` : `<p>${content[0]}</p>`;
}

export function renderBody(blocks, copied) {
  const kept = [];
  let limit = 0;
  for (let index = blocks.length - 1; index >= 0; index--) {
    const block = blocks[index];
    const { level, image } = block;
    const html = copied && image !== undefined ? copied[image] : block.html;
    if (!html) continue;
    if (!level || level < limit) kept.push(html);
    limit = level ? Math.min(level, limit) : Infinity;
  }
  return kept.reverse().join('\n');
}

export function firstSentences(blocks, most = 240) {
  let start = 0;
  while (blocks[start]?.level) start++;
  const first = blocks.slice(start).find(({ image }) => image === undefined);
  if (!first?.html?.startsWith('<p>')) return '';
  const text = textFromHtml(first.html.replace(/<br>/g, ' '));
  let kept = '';
  for (const sentence of text.split(/(?<=[^\s.]{2}[.!?…])\s+(?=[\p{Lu}«“"])/u)) {
    if (kept && kept.length + sentence.length >= most) break;
    kept = kept ? `${kept} ${sentence}` : sentence;
  }
  return kept.length <= most ? kept : `${kept.slice(0, most).replace(/[\s,;:]+\S*$/, '')}…`;
}

export function publicText(markdown, title, { keep, drop, hold }, id = '', summary = '') {
  const privateText = (text) => {
    const forms = [decodeHtml(text), textFromHtml(text)]
      .flatMap((value) => [value, decodePercent(value)]).map(withoutTracking);
    return hold.some((term) => forms.some((value) => word(value, term)));
  };
  const stopped = (held) => ({ body: '', images: [], held });
  const heldPrivate = () => stopped('names a private term');
  if (privateText(title) || privateText(summary) || privateText(id) || privateText(slug(id))) return heldPrivate();

  const out = [];
  const images = [];
  let open = false;
  let parent = false;
  let closed = Infinity;
  try {
    for (const { raw, code } of blocks(markdown.replace(/\r\n?/g, '\n').replace(/\0/g, ''))) {
      if (!raw) continue;
      const atx = raw.match(/^(#{1,6})(?:[ \t]+([^\n]*))?$/);
      const tagged = raw.match(new RegExp(`^<h([1-6])${color}>([\\s\\S]*?)</h\\1>$`));
      if (code === undefined && (atx || tagged)) {
        const level = atx ? atx[1].length : Number(tagged[1]);
        const label = (tagged?.[2] ?? atx?.[2] ?? '').trim();
        if (atx && /(?:^|[ \t])#+$/.test(label)) throw unknown;
        const headingText = textFromHtml(label);
        const listed = keep.some((name) => comparable(name) === comparable(headingText));
        if (level <= closed) closed = Infinity;
        open = level < closed && (listed || (level > 2 && parent && /^\d{4}-\d{2}-\d{2}\b/.test(headingText)));
        if (level < 3) parent = open;
        if (!open) closed = Math.min(closed, level);
        if (open) {
          if (privateText(raw)) return heldPrivate();
          const element = level < 3 ? 'h2' : 'h3';
          const html = inlineHtml(label);
          if (privateText(html)) return heldPrivate();
          out.push({ level, html: `<${element}>${html}</${element}>` });
        }
        continue;
      }
      if (!open || drop.some((label) => raw.includes(label) || textFromHtml(raw).includes(label))) continue;

      const picture = code === undefined && image(raw);
      const url = picture && httpUrl(picture.address);
      const copy = url?.protocol === 'https:' && imageHosts.test(url.hostname);
      const signed = copy && (url.searchParams.has('X-Amz-Signature') || url.searchParams.has('signature'));
      const candidate = signed ? raw.slice(0, picture.range[0]) + raw.slice(picture.range[1]) : raw;
      if (privateText(candidate)) return heldPrivate();
      if (picture && !copy) throw unknown;
      if (picture) {
        const caption = inlineHtml(picture.alt);
        if (privateText(caption)) return heldPrivate();
        out.push({ image: images.length, html: `\0I${images.length}\0` });
        images.push({ url: url.href, alt: textFromHtml(caption) });
      } else {
        if (code === undefined && (raw === '---' || new RegExp(`^<p${color}[ \\t]*/>$`).test(raw))) continue;
        const html = code === undefined ? prose(raw) : `<pre><code>${escapeHtml(code)}</code></pre>`;
        if (privateText(html)) return heldPrivate();
        const visible = textFromHtml(html);
        if (visible && (code !== undefined || comparable(visible) !== comparable(title))) out.push({ html });
      }
    }
  } catch (error) {
    if (error === unknown) return stopped('uses a format the site does not know');
    throw error;
  }
  const body = renderBody(out);
  return body ? { body, images, blocks: out, held: null } : stopped('has no public section');
}
