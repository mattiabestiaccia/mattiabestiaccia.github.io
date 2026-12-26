import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prepare, search } from '../src/lib/search.js';

const news = prepare([
  { title: 'Keycloak: aggiornamento urgente', summary: 'Chi ha un account può farsi passare per un altro.', text: 'CVE-2026-127227' },
  { title: 'Docker Desktop: corretto un problema', summary: 'I container restano separati.', text: 'Vale anche con Keycloak.' },
  { title: 'Certificati post-quantum', summary: 'La novità è già attiva.', text: '' },
]);
const found = (query) => search(news, query).map(({ title }) => title.split(/[: ]/)[0]);

test('trova anche con errori di battitura, lettere scambiate e parole a metà', () => {
  for (const query of ['keycloak', 'KEYCLOAK', 'keyclaok', 'keicloack', 'keyc']) assert.equal(found(query)[0], 'Keycloak', query);
  assert.deepEqual(found('dokcer'), ['Docker']);
  assert.deepEqual(found('contaner'), ['Docker']);
});

test('accenti e trattini non contano', () => {
  assert.deepEqual(found('novita'), ['Certificati']);
  assert.deepEqual(found('postquantum'), ['Certificati']);
  assert.deepEqual(found('post quantum'), ['Certificati']);
});

test('chi ha la parola nel titolo viene prima di chi la nomina nel testo', () => {
  assert.deepEqual(found('keycloak'), ['Keycloak', 'Docker']);
});

test('una parola senza errori nel testo precede una somiglianza nel titolo', () => {
  const stories = prepare([
    { title: 'Disco cifrato: nuova falla', text: 'Aggiornare il firmware.' },
    { title: 'Reti aziendali', text: 'Disponibili i pacchetti CiscoSecure.' },
    { title: 'Router: aggiornamento', text: 'Cisco ha corretto il difetto.' },
  ]);
  assert.deepEqual(search(stories, 'cisco').map(({ title }) => title), [
    'Router: aggiornamento', 'Reti aziendali', 'Disco cifrato: nuova falla',
  ]);
});

test('servono tutte le parole, e nei numeri nessun errore è ammesso', () => {
  assert.deepEqual(found('keycloak urgente'), ['Keycloak']);
  assert.deepEqual(found('127227'), ['Keycloak']);
  assert.deepEqual(found('127228'), []);
  assert.deepEqual(found('zanzibar'), []);
  assert.deepEqual(found('  '), []);
});

test('la ricerca nelle notizie Magi trova anche il nome del produttore', () => {
  const items = prepare([
    { title: 'Changes to an SDK', text: 'Una nuova guida.', provider: { name: 'Anthropic' } },
    { title: 'Building agents', text: 'Un nuovo articolo.', provider: { name: 'OpenAI' } },
    { title: 'Model improvements', text: 'Un aggiornamento.', provider: { name: 'Google' } },
  ]);
  assert.equal(search(items, 'Anthropic').length, 1);
  assert.equal(search(items, 'OpenAI')[0].title, 'Building agents');
});
