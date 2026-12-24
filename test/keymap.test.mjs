import assert from 'node:assert/strict';
import test from 'node:test';
import { letter, press } from '../src/lib/keymap.js';

/** Preme i tasti in fila e raccoglie le azioni. */
function type(...keys) {
  const done = [];
  let pending = '';
  for (const key of keys) {
    const result = press(pending, key);
    pending = result.pending;
    if (result.action) done.push([result.action, result.count]);
  }
  return { done, pending };
}

test('i movimenti di Neovim, con il numero davanti', () => {
  assert.deepEqual(type('j').done, [['down', 1]]);
  assert.deepEqual(type('1', '0', 'j').done, [['down', 10]]);
  assert.deepEqual(type('g', 'g').done, [['top', 1]]);
  assert.deepEqual(type('G').done, [['bottom', 1]]);
  assert.deepEqual(type('3', ']', ']').done, [['nextSection', 3]]);
  assert.deepEqual(type('g', 'T').done, [['previousBranch', 1]]);
});

test('una sequenza a metà aspetta, una sbagliata si scarta', () => {
  assert.deepEqual(type('2', 'g'), { done: [], pending: '2g' });
  assert.deepEqual(type('g', 'j'), { done: [['down', 1]], pending: '' });
  assert.deepEqual(type('g', 'x'), { done: [], pending: '' });
  assert.deepEqual(type('0'), { done: [], pending: '' });
  assert.deepEqual(type('x', 'j').done, [['down', 1]]);
});

test('una tastiera senza lettere latine usa la posizione del tasto', () => {
  assert.equal(letter({ key: 'ت', code: 'KeyJ', shiftKey: false }), 'j');
  assert.equal(letter({ key: 'П', code: 'KeyG', shiftKey: true }), 'G');
  assert.equal(letter({ key: 'j', code: 'KeyC', shiftKey: false }), 'j');
  assert.equal(letter({ key: 'Escape', code: 'Escape', shiftKey: false }), 'Escape');
});
