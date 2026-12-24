// Scarica da Notion le voci con la casella di pubblicazione e ne fa post, una cartella per sezione.
// Le sezioni stanno in src/data/notion.json; la chiave, di sola lettura, in NOTION_TOKEN.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { publicText, slug } from './notion-text.mjs';

const token = process.env.NOTION_TOKEN;
if (!token) throw new Error('NOTION_TOKEN is missing');
const api = 'https://api.notion.com/v1';
const types = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
// Solo i file caricati in Notion: un'immagine presa da un altro sito non si copia.
const imageHosts = /(^|\.)(amazonaws\.com|notion\.so|notion-static\.com|notionusercontent\.com)$/;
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
  if (!response.ok) throw new Error(`Notion answered ${response.status}`);
  return response.json();
}

async function chosen(section) {
  const pages = [];
  let start_cursor;
  do {
    const page = await notion(`/data_sources/${section.dataSource}/query`, {
      filter: { property: section.properties.publish, checkbox: { equals: true } },
      page_size: 100,
      ...(start_cursor && { start_cursor }),
    });
    pages.push(...page.results);
    start_cursor = page.has_more ? page.next_cursor : null;
  } while (start_cursor);
  return pages;
}

async function saveImage(url, name) {
  const { protocol, hostname } = new URL(url);
  if (protocol !== 'https:' || !imageHosts.test(hostname)) throw new Error('unsupported address');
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
  // Il registro è pubblico: di una voce fermata si scrive solo l'identificativo della pagina.
  const hold = (page, why) => console.log(`::warning::${section.slug}: page ${slug(page.id)} ${why}, not published`);

  for (const page of await chosen(section)) {
    const { properties } = section;
    const title = text(page.properties[properties.title]);
    const date = page.properties[properties.date]?.date?.start?.slice(0, 10);
    const name = slug(text(page.properties[properties.id])) || slug(page.id);
    if (!title || !date || names.has(name)) { hold(page, 'lacks a title, a date or its own ID'); continue; }

    const source = await notion(`/pages/${page.id}/markdown`);
    if (source.truncated) { hold(page, 'arrived incomplete'); continue; }
    const { body, images, held } = publicText(source.markdown, title, section);
    if (held) { hold(page, held); continue; }

    let post = body;
    for (const [i, url] of images.entries()) {
      const path = await saveImage(url, `${section.slug}-${name}-${i + 1}`).catch(() => null);
      if (!path) console.log(`::warning::${section.slug}: page ${slug(page.id)} has an image that could not be copied`);
      post = path ? post.replace(`/notion/@${i}@`, path) : post.replace(new RegExp(`!\\[[^\\]]*\\]\\(/notion/@${i}@\\)`), '');
    }
    names.add(name);
    const front = `---\ntitle: ${JSON.stringify(title)}\ndate: ${date}\nlang: ${section.lang}\n---\n`;
    await writeFile(`${folder}/${name}.md`, `${front}\n${post}\n`);
  }
  console.log(`${section.slug}: ${names.size} published`);
}
