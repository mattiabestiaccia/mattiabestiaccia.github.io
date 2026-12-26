// I post di Notion pubblicati contengono già HTML filtrato. Non interrogare
// Notion né le fonti esterne: l'elenco riflette solo i collegamenti visibili.
const escaped = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#10': '\n' };
const decode = (value) => value.replace(/&(amp|lt|gt|quot|#39|#10);/g, (_, entity) => escaped[entity]);

function httpURL(address) {
  let url;
  try { url = new URL(address); } catch { return null; }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
  return url;
}

function sourceOf(address) {
  const url = httpURL(decode(address));
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, '');
  // Su GitHub/GitLab il dominio da solo non identifica l'autore della fonte.
  // Raggruppiamo per organizzazione mantenendo il riferimento originale.
  const owner = (host === 'github.com' || host === 'gitlab.com') && url.pathname.split('/')[1];
  const namespace = owner && /^[\w.-]+$/.test(owner) ? '/' + owner.toLowerCase() : '';
  const domain = host + namespace;
  return { domain, home: url.origin + namespace + '/', example: url.href };
}

// I post arrivano in ordine cronologico decrescente. Contiamo le notizie,
// non il numero di link duplicati in ogni singolo articolo.
export function citedSources(posts) {
  const sources = new Map();
  for (const post of posts) {
    if (post.data?.draft) continue;
    const visited = new Set();
    for (const match of (post.body ?? '').matchAll(/<a href="([^"]+)">/g)) {
      const source = sourceOf(match[1]);
      if (!source || visited.has(source.domain)) continue;
      visited.add(source.domain);
      const current = sources.get(source.domain);
      if (current) current.count++;
      else sources.set(source.domain, { ...source, count: 1 });
    }
  }
  return [...sources.values()].sort((a, b) => a.domain.localeCompare(b.domain, 'en'));
}

// La scheda può avere una URL ufficiale esplicita, oppure più fonti nei
// bollettini. In quel caso si usa la prima fonte della sezione pubblicata;
// soltanto se manca, si cerca il primo collegamento pubblico del corpo.
export function primarySource(body = '', official) {
  const verified = httpURL(official);
  if (verified) return verified.href;
  const first = (html) => {
    for (const match of html.matchAll(/<a href="([^"]+)">/g)) {
      const url = httpURL(decode(match[1]));
      if (url) return url.href;
    }
  };
  const sections = [...body.matchAll(/<h([23])>([^<]*)<\/h\1>/g)];
  for (const label of ['Bollettini e documentazione', 'Fonti e documentazione', 'Aggiornamenti e fonti']) {
    for (const [i, heading] of sections.entries()) {
      if (heading[2].trim() !== label) continue;
      const end = sections.slice(i + 1).find((next) => Number(next[1]) <= Number(heading[1]))?.index ?? body.length;
      const url = first(body.slice(heading.index + heading[0].length, end));
      if (url) return url;
    }
  }
  return first(body);
}
