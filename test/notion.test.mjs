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
  h(3, 'Bollettini e documentazione'), '- [Fonte](https://example.com/b)',
  h(2, 'Controllo difensivo per l’agente'), 'Controllo privato.', '<b>Esito:</b> riservato.',
].join('\n\n');

test('escono solo le sezioni previste', () => {
  const { body, held } = publicText(story, 'Un titolo', section);
  assert.equal(held, null);
  assert.equal(body, [
    '<h2>Cosa cambia</h2>', '<p>La <b>4.1</b> corregge <code>/proc</code>. <a href="https://example.com/a">Note</a></p>',
    '<h2>Aggiornamenti e fonti</h2>', '<h3>2026-12-10 · 08:05 CET</h3>', '<p>Un aggiornamento.</p>',
    '<h3>Bollettini e documentazione</h3>', '<ul><li><a href="https://example.com/b">Fonte</a></li></ul>',
  ].join('\n'));
});

test('una sezione sconosciuta resta fuori, anche con titoli Markdown', () => {
  const { body } = publicText('Prima.\n\n# Cosa cambia\nPubblico.\n## Chi è coinvolto e controllo difensivo\nPrivato.\n### Altro\nPrivato.', 'T', section);
  assert.equal(body, '<h2>Cosa cambia</h2>\n<p>Pubblico.</p>');
});

test('un titolo dentro un sottotitolo escluso non riapre la sezione', () => {
  const { body } = publicText('# Aggiornamenti e fonti\n### 2026-12-10\nUno.\n### Note interne\nPrivato.\n#### 2026-12-11\nPrivato.\n#### Bollettini e documentazione\nSotto il titolo escluso.\n### 2026-12-12\nDue.', 'T', section);
  assert.equal(body, '<h2>Aggiornamenti e fonti</h2>\n<h3>2026-12-10</h3>\n<p>Uno.</p>\n<h3>2026-12-12</h3>\n<p>Due.</p>');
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
    '[Conversazione](https://chat.openai.com/c/1)',
    '[Conversazione](https://%63laude.ai/chat/1)',
    '[Conversazione](https://claude.ai/share/1)',
    '[Conversazione](https://gemini.google.com/share/1)',
    '[Pagina](https://workspace.notion.site/x)',
    '![Fonte [Chat](https://chatgpt.com/c/1)](https://prod-files-secure.s3.us-west-2.amazonaws.com/a.png)',
    '![Pagina](https://www.notion.so/p/x)',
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
    '<toggle\n heading="h2">Controllo\n\n# Cosa cambia\nPrivato.\n</toggle>',
    '<!--\n# Cosa cambia\nPrivato.\n-->',
    '# Cosa cambia', 'Pubblico.',
    '<callout>\n<callout>\nPrivato.\n</callout>\n\nPrivato.\n</callout>Ancora pubblico.',
  ].join('\n\n'), 'T', section);
  assert.equal(held, null);
  assert.equal(body, '<h2>Cosa cambia</h2>\n<p>Pubblico.</p>\n<p>Ancora pubblico.</p>');
});

test('i formati sconosciuti fermano la voce senza perdere testo in silenzio', () => {
  for (const raw of [
    'Vedi <mention url="collection://1">Registro interno</mention>.',
    'Scritto da <mention url="user://1">Anna Rossi</mention>.',
    'Chiesto da <mention url="user://1" /> ieri.',
    '### 2026-12-24 <mention url="user://1">Autore</mention>',
    '<toggle heading="h2">Controllo\n\nPrivato.\n</toggle>',
    '<details><summary>Note interne</summary>\n\nPrivato.\n</details>',
    '<columns><column>\n\t\t## Note interne\n\t\tPrivato.\n</column></columns>',
    '<synced-block>\n<h2 color="blue">Note interne</h2>\nPrivato.\n</synced-block>',
    '- Voce\n\t## Note interne\n\tPrivato.',
    '- ## Note interne\n\tPrivato.',
    '1. <h2>Cosa cambia</h2>\n   Privato.',
    '> ## Note interne\n> Privato.',
    'Note interne\n---\nPrivato.',
    '<quote color="red">Aggiorna subito.</quote>',
    '<table header-row="true"><tr><td>Versione</td></tr></table>',
    'Scade il <date start="2026-12-31" /> per tutti.',
    'Usa <nome utente> qui.',
    '<b>Testo mai chiuso.',
    '<callout>Riquadro mai chiuso.',
    'Prima ![Schema](https://prod-files-secure.s3.us-west-2.amazonaws.com/a.png) poi.',
  ]) {
    assert.deepEqual(publicText(`# Cosa cambia\nPrima.\n\n${raw}\n\n## Aggiornamenti e fonti\nDopo.`, 'T', section),
      { body: '', images: [], held: 'uses a format the site does not know' }, raw);
  }
});

test('paragrafi colorati ed elenchi usano solo i tag di uscita previsti', () => {
  const source = [
    '# Cosa cambia', '<p color="red">Aggiorna **subito** e usa *un riavvio*.<br>Verifica & conferma.</p>',
    '<ul>\n<li color="blue">Primo</li>\n<li><u>Secondo</u></li>\n</ul>',
    '1. Uno\n2. [Due](https://example.org/a(b))',
  ].join('\n\n');
  const { body, held } = publicText(source, 'T', section);
  assert.equal(held, null);
  assert.equal(body, [
    '<h2>Cosa cambia</h2>', '<p>Aggiorna <b>subito</b> e usa <i>un riavvio</i>.<br>Verifica &amp; conferma.</p>',
    '<ul><li>Primo</li><li><u>Secondo</u></li></ul>', '<ol><li>Uno</li><li><a href="https://example.org/a(b)">Due</a></li></ol>',
  ].join('\n'));
});

test('il codice resta letterale e un recinto escluso si scarta per intero', () => {
  const code = ['````bash', '# aggiorna', '', 'a < b', '[k]: 1', '<iframe src="x">', '```', '````'].join('\n');
  const source = [
    '## Cosa cambia', code, 'Poi usa `<iframe>` e ``un ` letterale``.',
    '~~~txt\nEsito: scarta il recinto\n\n# Cosa cambia\nPrivato.\n~~~',
    '## Aggiornamenti e fonti', 'Ultimo testo.',
  ].join('\n\n');
  assert.equal(publicText(source, 'T', section).body, [
    '<h2>Cosa cambia</h2>',
    '<pre><code># aggiorna&#10;&#10;a &lt; b&#10;[k]: 1&#10;&lt;iframe src=&quot;x&quot;&gt;&#10;```</code></pre>',
    '<p>Poi usa <code>&lt;iframe&gt;</code> e <code>un ` letterale</code>.</p>',
    '<h2>Aggiornamenti e fonti</h2>', '<p>Ultimo testo.</p>',
  ].join('\n'));
  assert.match(publicText('# Cosa cambia\n\n```txt\nBruscia\n```', 'T', section).held, /private/);
});

test('il testo non porta codice attivo', () => {
  for (const raw of [
    '<script>esempio</script>', '<img src=x onerror=esempio>', '<b onclick="x()">t</b>',
    '`\n<script>esempio</script>\n`', '`\n- <img src=x onerror=esempio>`',
    '`\n## Note interne\nPrivato`', 'C:\\\\`codice` <img src=x onerror=esempio> `altro`',
    '1. a\n   ```txt\n<img src=x onerror=esempio>\n   ```',
    '[a](javascript:esempio)', '[b]( javascript:esempio)', '[d](\njavascript:esempio)',
    '[e](<javascript:esempio>)', '[f](&#106;avascript:esempio)', '[c]: https://example.com',
  ]) {
    assert.deepEqual(publicText(`# Cosa cambia\n\n${raw}`, 'T', section),
      { body: '', images: [], held: 'uses a format the site does not know' }, raw);
  }
  assert.equal(publicText('# Cosa cambia\nC:\\\\`x` e <code>\\<b></code>.', 'T', section).body,
    '<h2>Cosa cambia</h2>\n<p>C:\\<code>x</code> e <code>&lt;b&gt;</code>.</p>');
});

const imageHost = 'https://prod-files-secure.s3.us-west-2.amazonaws.com';
const texts = {
  p1: [
    '# Cosa cambia', 'Testo.',
    '![Fonte: [BC](https://bc.example/x)](' + imageHost + '/a.png?X-Amz-Signature=1 "Titolo")',
    '<image source="' + imageHost + '/a.png?X-Amz-Signature=2">Figura [1] & "due"</image>',
    '![Figura \\[2\\]](<https://file.notion.so/a.png?signature=3>)',
    '![Non disponibile](' + imageHost + '/missing.png)',
  ].join('\n\n'),
  p2: '# Cosa cambia\nIl Pixel di Brus.',
  p3: '# Cosa cambia\nTesto.',
  p4: '# Cosa cambia\n![Fig](https://tracker.example/a.png "t")',
  p5: '# Cosa cambia\n![Figura \\[4\\]](https://bucket-altrui.s3.amazonaws.com/a.png)',
  p6: '# Cosa cambia\n!<span></span>[Hotlink](https://tracker.example/a.png)',
};
const fake = `
const page = (id, title, name) => ({ id, properties: { Titolo: { title: [{ plain_text: title }] }, 'Data notizia': { date: { start: '2026-12-16' } }, 'ID notizia': { rich_text: [{ plain_text: name }] } } });
const imageHost = ${JSON.stringify(imageHost)};
const texts = ${JSON.stringify(texts)};
globalThis.fetch = async (url, options = {}) => {
  if (url.startsWith(imageHost + '/a.png') || url.startsWith('https://file.notion.so/') ||
      url.startsWith('https://bucket-altrui.s3.amazonaws.com/')) {
    if (options.redirect !== 'error') throw new Error('redirezione ammessa');
    return new Response('PNG', { headers: { 'content-type': 'image/png' } });
  }
  if (url === imageHost + '/missing.png') return new Response('', { status: 404 });
  if (process.env.BROKEN) return new Response('', { status: 401 });
  if (url.endsWith('/query')) {
    const body = JSON.parse(options.body);
    if (body.filter.property !== 'Pubblica' || body.filter.checkbox.equals !== true) throw new Error('filtro sbagliato');
    const later = [
      page('p2', 'Due', 'CVE-2'), page('p3', 'Tre', 'pixel-brus-1'),
      page('p4', 'Quattro', 'CVE-4'), page('p5', 'Cinque', 'CVE-5'), page('p6', 'Sei', 'CVE-6'),
    ];
    return Response.json(body.start_cursor
      ? { results: later, has_more: false }
      : { results: [page('p1', 'Uno: "prova"', 'CVE-2026-1')], has_more: true, next_cursor: 'c' });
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
    '---\ntitle: "Uno: \\"prova\\""\ndate: 2026-12-16\nlang: it\n---\n', '<h2>Cosa cambia</h2>', '<p>Testo.</p>',
    '<img src="/notion/cyber-news-cve-2026-1-1.png" alt="Fonte: BC">',
    '<img src="/notion/cyber-news-cve-2026-1-2.png" alt="Figura [1] &amp; &quot;due&quot;">',
    '<img src="/notion/cyber-news-cve-2026-1-3.png" alt="Figura [2]">', '',
  ].join('\n'));
  await access(join(cwd, 'public/notion/cyber-news-cve-2026-1-1.png'));
  assert.deepEqual((await readdir(join(cwd, 'public/notion'))).sort(), [
    'cyber-news-cve-2026-1-1.png', 'cyber-news-cve-2026-1-2.png', 'cyber-news-cve-2026-1-3.png',
  ]);
  assert.match(stdout, /page p2 names a private term/);
  assert.match(stdout, /page p3 names a private term/);
  for (const id of ['p4', 'p5', 'p6']) {
    assert.match(stdout, new RegExp(`page ${id} uses a format the site does not know`));
  }
  assert.match(stdout, /page p1 has an image that could not be copied/);
  assert.doesNotMatch(stdout, /Pixel|Due|Tre|Quattro|Cinque|Sei|pixel-brus-1|Signature|tracker\.example/);
});

test('se Notion non risponde lo script fallisce, così il sito non si pubblica', async () => {
  const { run } = await site();
  await assert.rejects(run({ BROKEN: '1' }));
});
