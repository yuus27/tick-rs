// Engels: vertalingen, taalkeuze en de bouwstap die Engels naast het Nederlands zet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import babel from '@babel/core';
import i18n from '../scripts/i18n-babel.mjs';
import { missing } from '../scripts/i18n-check.mjs';
import { pickLang, toEnglish, deepEnglish } from '../server/lang.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const holes = (s) => [...new Set(s.match(/\{\d+\}/g) || [])].sort().join();
test('elke Engelse tekst heeft dezelfde invulplekken als de Nederlandse', () => {
  for (const f of ['web/src/i18n/en.json', 'server/en.json']) for (const [k, v] of Object.entries(read(f))) {
    const have = holes(k); for (const h of holes(v).split(',').filter(Boolean)) assert.ok(have.includes(h), `${f}: ${k}`);
  }
});
test('er staan geen nieuwe Nederlandse teksten zonder Engelse versie in de app', () => {
  const list = missing().filter((l) => /\s\S+\s/.test(l.replace(/^\S+ /, ''))); // losse woorden zijn vaak de naam van een stand
  assert.deepEqual(list.filter((l) => !/Statue of Het|EEK ZERO/.test(l)), []);
});
test('het trainingsadvies is helemaal vertaald', () => {
  const d = read('data/training/rs3.json'), NL = /\b(een|je|voor|met|niet|vanaf|bij|naar|wordt)\b/i;
  for (const [s, v] of Object.entries(deepEnglish(d.skills, d.en))) for (const m of v.methods || []) for (const k of ['title', 'where', 'why', 'how']) if (typeof m[k] === 'string') assert.ok(!NL.test(m[k]), `${s}: ${m[k]}`);
});
test('taalkeuze: je instelling, dan bestaande spelers Nederlands, dan je browser', () => {
  assert.equal(pickLang({ lang: 'en', rs3Name: 'Speler' }, 'nl'), 'en');
  assert.equal(pickLang({ rs3Name: 'Speler' }, 'en-US'), 'nl');
  assert.equal(pickLang({}, 'nl-NL,nl;q=0.9'), 'nl');
  assert.equal(pickLang({}, 'de-DE'), 'en'); assert.equal(pickLang(null, undefined), 'en');
});
test('teksten van de server: patronen vullen de waarde in, onbekende tekst blijft staan', () => {
  assert.equal(toEnglish('Wiki gaf 502'), 'The wiki returned 502');
  assert.equal(toEnglish('Dragon Slayer'), 'Dragon Slayer');
});
test('de bouwstap: Nederlands blijft Nederlands, Engels mag een andere volgorde hebben', () => {
  const code = 'const a = "Speler", n = 3; return [`Van ${a} nog ${n}`, "stap", { "Klaar voor nu": 1 }, "A" + " en "]', cat = { 'Van {0} nog {1}': '{1} left of {0}', 'A.jsx::stap': 'step', 'Klaar voor nu': 'Done', ' en ': ' and ', en: 's' };
  const f = (en) => { const c = babel.transformSync(`function f() { ${code} }`, { filename: '/x/A.jsx', configFile: false, babelrc: false, plugins: [[i18n, { catalog: cat }]] }).code; return new Function('__tickEn', `${c}; return f()`)(en); }; // eslint-disable-line no-new-func
  assert.deepEqual(f(false), ['Van Speler nog 3', 'stap', { 'Klaar voor nu': 1 }, 'A en ']);
  assert.deepEqual(f(true), ['3 left of Speler', 'step', { Done: 1 }, 'A and ']);
});
