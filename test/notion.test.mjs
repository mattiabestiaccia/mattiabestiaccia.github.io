import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, cp, mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { publicText } from '../scripts/notion-text.mjs';

const { sections: [section] } = JSON.parse(await readFile('src/data/notion.json', 'utf8'));
const h = (level, text) => `<h${level} color="blue">\n${text}\n</h${level}>`;
const story = [
  h(1, 'Cosa cambia'), '<b>Un titolo.</b>',
  'La <b>4.1</b> corregge <code>/proc</code>. [Note](https://example.com/a?utm_source=chatgpt.com)',
  '[Bollettino o risposta originale](https://chatgpt.com/dots?id=segreto) · 2026-12-16',
  '<callout icon="x" color="gray_bg">\nScheda d’archivio privata.\n</callout>',
  h(2, 'Aggiornamenti e fonti'), h(3, '2026-12-10 · 08:05 CET'), 'Un aggiornamento.',
  h(2, 'Controllo difensivo per l’agente'), 'Controllo privato.', '<b>Esito:</b> riservato.',
  h(3, 'Bollettini e documentazione'), '- [Fonte](https://example.com/b)',
].join('\n\n');

test('escono solo le sezioni previste', () => {
  const { body, held } = publicText(story, 'Un titolo', section);
  assert.equal(held, null);
  assert.equal(body, [
    '## Cosa cambia', 'La <b>4.1</b> corregge <code>/proc</code>. [Note](https://example.com/a)',
    '## Aggiornamenti e fonti', '### 2026-12-10 · 08:05 CET', 'Un aggiornamento.',
    '### Bollettini e documentazione', '- [Fonte](https://example.com/b)',
  ].join('\n\n'));
});

test('una sezione sconosciuta resta fuori, anche con titoli Markdown', () => {
  const { body } = publicText('Prima.\n\n# Cosa cambia\nPubblico.\n## Chi è coinvolto e controllo difensivo\nPrivato.\n### Altro\nPrivato.', 'T', section);
  assert.equal(body, '## Cosa cambia\n\nPubblico.');
});

test('una data dentro un sottotitolo escluso non riapre la sezione', () => {
  const { body } = publicText('# Aggiornamenti e fonti\n### 2026-12-10\nUno.\n### Note interne\nPrivato.\n#### 2026-12-11\nPrivato.\n### 2026-12-12\nDue.', 'T', section);
  assert.equal(body, '## Aggiornamenti e fonti\n\n### 2026-12-10\n\nUno.\n\n### 2026-12-12\n\nDue.');
});

test('una notizia che nomina Mattia o una chat si ferma', () => {
  for (const text of [
    'Nessun controllo sul Pixel di Brus.',
    'Scrive M. Bruscia.',
    'Profilo: mattiabestiaccia.',
    'Profilo: bruscia95.',
    'Vedi https://chatgpt.com/dots?id=1',
    'Vedi <https://chatgpt.com/c/1>.',
    'Vedi <mention url="https://app.notion.com/p/abc">Registro interno</mention>.',
    '<page url="https://app.notion.com/p/x">Piano clienti</page>',
    '![Fonte [Chat](https://chatgpt.com/c/1)](https://prod-files-secure.s3.us-west-2.amazonaws.com/a.png)',
    '### 2026-12-24 <mention url="https://app.notion.com/p/x">Registro</mention>',
  ]) {
    assert.match(publicText(`# Cosa cambia\n${text}`, 'T', section).held, /private/, text);
  }
  assert.match(publicText('# Cosa cambia\nTesto.', 'Di Bruscia', section).held, /private/);
  assert.match(publicText('# Altro\nTesto.', 'T', section).held, /no public/);
  assert.equal(publicText('# Cosa cambia\nBruschetta.', 'T', section).held, null);
});

test('i contenitori esclusi non pubblicano il contenuto né cambiano sezione', () => {
  const { body, held } = publicText([
    '<toggle heading="h2">Controllo\n\n# Cosa cambia\nPrivato.\n</toggle>',
    '# Cosa cambia', 'Pubblico.',
    '<callout>\n<callout>\nPrivato.\n</callout>\n\nPrivato.\n</callout>',
    '<details><summary>Note interne</summary>\n\nPrivato.\n</details>',
    '<columns><column>\n\t\t## Note interne\n\t\tPrivato.\n</column></columns>',
    '<synced-block>\n<h2 color="blue">Note interne</h2>\nPrivato.\n</synced-block>',
    'Ancora pubblico.',
  ].join('\n\n'), 'T', section);
  assert.equal(held, null);
  assert.equal(body, '## Cosa cambia\n\nPubblico.\n\nAncora pubblico.');
});

test('il codice resta letterale e un recinto escluso si scarta per intero', () => {
  const code = ['````bash', '# aggiorna', '', 'a < b', '[k]: 1', '<iframe src="x">', '```', '````'].join('\n');
  const body = [
    '## Cosa cambia', code, 'Poi usa `<iframe>` e ``un ` letterale``.',
    '## Aggiornamenti e fonti', 'Ultimo testo.',
  ].join('\n\n');
  const source = body.replace('## Cosa cambia', '# Cosa cambia')
    .replace('## Aggiornamenti', '~~~txt\nEsito: scarta il recinto\n\n# Cosa cambia\nPrivato.\n~~~\n\n## Aggiornamenti');
  assert.equal(publicText(source, 'T', section).body, body);
  assert.match(publicText('# Cosa cambia\n\n```txt\nBruscia\n```', 'T', section).held, /private/);
});

test('il testo non porta codice attivo', () => {
  const { body } = publicText([
    '# Cosa cambia', '<script>alert(1)</script><img src=x onerror=alert(1)>', '<<b>script>alert(1)',
    '[a](javascript:alert(1)) [b]( javascript:alert(1)) [d](\njavascript:alert(1)) [e](<javascript:alert(1)>) [f](&#106;avascript:alert(1))', '[c]: javascript:alert(1)', '\\<iframe src=x>', '<b onclick="x()">t</b>',
  ].join('\n\n'), 'T', section);
  assert.doesNotMatch(body, /<(?!\/?(?:b|i|s|u|code|br)>)/);
  assert.doesNotMatch(body, /\]\((?!https?:)|\]:/);
});

// Notion finto: una voce normale con un'immagine, una da fermare, su due pagine di risultati.
const fake = `
const page = (id, title, name) => ({ id, properties: { Titolo: { title: [{ plain_text: title }] }, 'Data notizia': { date: { start: '2026-12-16' } }, 'ID notizia': { rich_text: [{ plain_text: name }] } } });
const imageHost = 'https://prod-files-secure.s3.us-west-2.amazonaws.com';
const texts = {
  p1: [
    '# Cosa cambia', 'Testo.',
    '![Fonte: [BC](https://bc.example/x)](' + imageHost + '/a.png?firma=1 "Titolo")',
    '<image source="' + imageHost + '/a.png?firma=2">Figura [1]</image>',
    '![Figura \\\\[2\\\\]](' + imageHost + '/a.png?firma=3)',
    '![Non disponibile](' + imageHost + '/missing.png)',
    '![Fig](https://tracker.example/a.png "t")',
    '![Figura \\\\[4\\\\]](https://bucket-altrui.s3.amazonaws.com/a.png)',
    '!<span></span>[Hotlink](https://tracker.example/a.png)',
  ].join('\\n\\n'),
  p2: '# Cosa cambia\\nIl Pixel di Brus.',
  p3: '# Cosa cambia\\nTesto.',
};
globalThis.fetch = async (url, options = {}) => {
  if (url.startsWith(imageHost + '/a.png') || url.startsWith('https://bucket-altrui.s3.amazonaws.com/')) return new Response('PNG', { headers: { 'content-type': 'image/png' } });
  if (url === imageHost + '/missing.png') return new Response('', { status: 404 });
  if (process.env.BROKEN) return new Response('', { status: 401 });
  if (url.endsWith('/query')) {
    const body = JSON.parse(options.body);
    if (body.filter.property !== 'Pubblica' || body.filter.checkbox.equals !== true) throw new Error('filtro sbagliato');
    return Response.json(body.start_cursor ? { results: [page('p2', 'Due', 'CVE-2'), page('p3', 'Tre', 'pixel-brus-1')], has_more: false } : { results: [page('p1', 'Uno: "prova"', 'CVE-2026-1')], has_more: true, next_cursor: 'c' });
  }
  return Response.json({ markdown: texts[url.match(/pages\\/(\\w+)\\//)[1]], truncated: false });
};`;

async function site() {
  const cwd = await mkdtemp(join(tmpdir(), 'notizie-'));
  await mkdir(join(cwd, 'src/data'), { recursive: true });
  await cp('src/data/notion.json', join(cwd, 'src/data/notion.json'));
  await writeFile(join(cwd, 'fake.mjs'), fake);
  const run = (env) => promisify(execFile)(process.execPath, ['--import', './fake.mjs', resolve('scripts/notion.mjs')], { cwd, env: { ...process.env, NOTION_TOKEN: 'finto', ...env } });
  return { cwd, run };
}

test('lo script scrive i post e ferma quelli privati senza dirne il testo', async () => {
  const { cwd, run } = await site();
  const { stdout } = await run();
  const folder = join(cwd, 'src/content/posts/cyber-news');
  assert.deepEqual(await readdir(folder), ['cve-2026-1.md']);
  assert.equal(await readFile(join(folder, 'cve-2026-1.md'), 'utf8'), [
    '---\ntitle: "Uno: \\"prova\\""\ndate: 2026-12-16\nlang: it\n---', '## Cosa cambia', 'Testo.',
    '![Fonte: BC](/notion/cyber-news-cve-2026-1-1.png)',
    '![Figura \\[1\\]](/notion/cyber-news-cve-2026-1-2.png)',
    '![Figura \\[2\\]](/notion/cyber-news-cve-2026-1-3.png)', '',
  ].join('\n\n') + '\n');
  await access(join(cwd, 'public/notion/cyber-news-cve-2026-1-1.png'));
  assert.deepEqual((await readdir(join(cwd, 'public/notion'))).sort(), [
    'cyber-news-cve-2026-1-1.png', 'cyber-news-cve-2026-1-2.png', 'cyber-news-cve-2026-1-3.png',
  ]);
  assert.match(stdout, /page p2 names a private term/);
  assert.match(stdout, /page p3 names a private term/);
  assert.doesNotMatch(stdout, /Pixel|Due|Tre|pixel-brus-1|firma/);
});

test('se Notion non risponde lo script fallisce, così il sito non si pubblica', async () => {
  const { run } = await site();
  await assert.rejects(run({ BROKEN: '1' }));
});
