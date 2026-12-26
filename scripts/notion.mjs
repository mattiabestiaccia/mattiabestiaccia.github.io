// Scarica da Notion tutte le voci, tranne quelle con la casella che le ferma, e ne fa post, una cartella per sezione.
// Le sezioni stanno in src/data/notion.json; la chiave, di sola lettura, in NOTION_TOKEN.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { primarySource } from '../src/lib/sources.mjs';
import { escapeHtml, firstSentences, publicText, renderBody, slug } from './notion-text.mjs';

const token = process.env.NOTION_TOKEN;
if (!token) throw new Error('NOTION_TOKEN is missing');
const api = 'https://api.notion.com/v1';
const types = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
const maxImage = 5 * 1024 * 1024;

async function notion(path, body, tries = 4) {
  const response = await fetch(`${api}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Notion-Version': '2026-12-01', 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if ((response.status === 429 || response.status >= 500) && tries > 1) {
    await new Promise((done) => setTimeout(done, 1000 * (Number(response.headers.get('retry-after')) || 2)));
    return notion(path, body, tries - 1);
  }
  if (!response.ok) throw Object.assign(new Error(`Notion answered ${response.status}`), { status: response.status });
  return response.json();
}

async function chosen(section) {
  const pages = [];
  // Dalla versione 2026-12-01 Notion restituisce solo il titolo, se non si chiedono le altre colonne.
  const columns = new URLSearchParams(Object.values(section.properties).map((name) => ['filter_properties', name]));
  let start_cursor;
  do {
    const page = await notion(`/data_sources/${section.dataSource}/query?${columns}`, {
      filter: { property: section.properties.stop, checkbox: { equals: false } },
      page_size: 100,
      ...(start_cursor && { start_cursor }),
    });
    pages.push(...page.results);
    start_cursor = page.has_more ? page.next_cursor : null;
  } while (start_cursor);
  // Il filtro lo applica Notion; qui si controlla che ogni voce sia davvero senza spunta.
  if (pages.some((page) => page.properties[section.properties.stop]?.checkbox !== false)) {
    throw new Error('an entry is not confirmed as public');
  }
  return pages;
}

async function saveImage(url, name) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
  const type = types[response.headers.get('content-type')?.split(';')[0]];
  if (!response.ok || !type) throw new Error('unsupported image');
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length > maxImage) throw new Error('image too large');
  await mkdir('public/notion', { recursive: true });
  await writeFile(`public/notion/${name}.${type}`, data);
  return `/notion/${name}.${type}`;
}

const text = (property) => (property?.title ?? property?.rich_text ?? []).map((part) => part.plain_text).join('').trim();
const { sections } = JSON.parse(await readFile('src/data/notion.json', 'utf8'));
await rm('public/notion', { recursive: true, force: true });

for (const section of sections) {
  const folder = `src/content/posts/${section.slug}`;
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  const names = new Set();
  // Il registro pubblico riporta l'ID della pagina e un motivo fisso, senza testo della voce.
  const hold = (page, why) => console.log(`::warning::${section.slug}: page ${slug(page.id)} ${why}, not published`);

  // Solo durante l'attivazione di una nuova raccolta, un database ancora non
  // connesso non deve bloccare il resto del sito. Nessuna voce viene pubblicata.
  let pages;
  try { pages = await chosen(section); }
  catch (error) {
    if (!section.onboarding || ![403, 404].includes(error.status)) throw error;
    console.log(`::warning::${section.slug}: Notion connection not yet granted, not published`);
    continue;
  }
  for (const page of pages) {
    const { properties } = section;
    const title = text(page.properties[properties.title]);
    const date = (page.properties[properties.date]?.date?.start ?? page.properties[properties.dateFallback]?.created_time)?.slice(0, 10);
    const officialSource = properties.source && page.properties[properties.source]?.url;
    const id = text(page.properties[properties.id]);
    // ID stabile anche se il titolo/URL canonico cambia, senza esporre l'ID Notion.
    const name = section.provider ? createHash('sha256').update(page.id).digest('hex').slice(0, 24) : slug(id) || slug(page.id);
    if (section.provider) {
      let url;
      try { url = new URL(officialSource); } catch { /* manca la fonte */ }
      const accepted = url && (section.sourceDomains.some((host) => url.hostname === host || url.hostname.endsWith('.' + host))
        || (url.hostname === 'github.com' && section.sourceOwners.includes(url.pathname.split('/')[1]?.toLowerCase())));
      if (!accepted || url.protocol !== 'https:' || url.username || url.password || url.port) {
        hold(page, 'lacks a valid source');
        continue;
      }
    }
    const summary = text(page.properties[properties.summary]).replace(/\s+/g, ' ');
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || names.has(name)) {
      hold(page, 'lacks a title, a date or its own ID');
      continue;
    }

    const source = await notion(`/pages/${page.id}/markdown?markdown_version=v2`);
    if (source.truncated) { hold(page, 'arrived incomplete'); continue; }
    const { blocks, images, held } = publicText(source.markdown, title, section, officialSource || id, summary);
    if (held) { hold(page, held); continue; }

    const copied = [];
    for (const [i, { url, alt }] of images.entries()) {
      const path = await saveImage(url, `${section.slug}-${name}-${i + 1}`).catch(() => null);
      if (!path) console.log(`::warning::${section.slug}: page ${slug(page.id)} has an image that could not be copied`);
      copied.push(path ? `<img src="${escapeHtml(path)}" alt="${escapeHtml(alt)}">` : '');
    }
    const post = renderBody(blocks, copied);
    if (!post) { hold(page, 'has no public section'); continue; }
    const sourceHref = section.provider ? escapeHtml(new URL(officialSource).href) : '';
    const sourceLink = sourceHref && !post.includes(`href="${sourceHref}"`)
      ? `\n<p><a href="${sourceHref}">Fonte ufficiale · ${escapeHtml(section.provider.name)}</a></p>`
      : '';
    names.add(name);
    const brief = summary || firstSentences(blocks);
    const primary = primarySource(post + sourceLink, officialSource);
    const front = `---\ntitle: ${JSON.stringify(title)}\n${brief && `summary: ${JSON.stringify(brief)}\n`}${primary ? `sourceUrl: ${JSON.stringify(primary)}\n` : ''}date: ${date}\nlang: ${section.lang}\n---\n`;
    await writeFile(`${folder}/${name}.md`, `${front}\n${post}${sourceLink}\n`);
  }
  console.log(`${section.slug}: ${names.size} published`);
}
