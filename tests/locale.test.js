import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../js/locale.js';
import '../chain/i18n.js';
import { messages } from '../js/i18n.js';
const L = globalThis.QPLocale;

test('Shared language: valid preference, URL fallback, and denied storage', () => {
  let saved = null;
  const store = { getItem: () => saved, setItem: (_, value) => { saved = value; } };
  assert.equal(L.read(store), 'ja');
  assert.equal(L.write(store, 'en'), true); assert.equal(L.read(store), 'en');
  assert.equal(L.read(store, '?lang=ja'), 'ja');
  assert.equal(L.read(store, '?lang=invalid'), 'en');
  assert.equal(L.write(store, 'invalid'), false); assert.equal(saved, 'en');
  const denied = { getItem() { throw Error('Denied'); }, setItem() { throw Error('Denied'); } };
  assert.equal(L.read(denied), 'ja'); assert.equal(L.read(denied, '?lang=en'), 'en');
  assert.equal(L.write(denied, 'en'), false); assert.equal(L.read(undefined), 'ja');
  assert.equal(L.link('../?game=deck', 'en'), '../?game=deck&lang=en');
  assert.equal(L.link('./chain/', 'ja'), './chain/?lang=ja');
});

test('Both games provide matching language keys, placeholders and tutorial attributes', () => {
  for (const dictionary of [messages, globalThis.DualMessages]) {
    assert.deepEqual(Object.keys(dictionary.ja).sort(), Object.keys(dictionary.en).sort());
    for (const key of Object.keys(dictionary.ja)) {
      for (const lang of ['ja', 'en']) assert.ok(dictionary[lang][key].length, `${lang}:${key}`);
      const tokens = value => JSON.stringify(value).match(/\{\w+\}/g)?.sort() ?? [];
      assert.deepEqual(tokens(dictionary.ja[key]), tokens(dictionary.en[key]), key);
    }
  }
  const html = readFileSync(new URL('../chain/index.html', import.meta.url), 'utf8');
  for (const match of html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)) {
    assert.ok(globalThis.DualMessages.ja[match[1]], match[1]);
    assert.ok(globalThis.DualMessages.en[match[1]], match[1]);
  }
});
