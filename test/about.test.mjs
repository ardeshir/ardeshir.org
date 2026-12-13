// Oracle for /about — the standard Univrs manifesto page, ported from ardeshir.io. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const about = existsSync(join(pub, 'about.html')) ? readFileSync(join(pub, 'about.html'), 'utf8') : '';
const index = readFileSync(join(pub, 'index.html'), 'utf8');

test('about page exists with its canonical /about URL', () => {
  assert.ok(about, 'public/about.html missing');
  assert.match(about, /<link rel="canonical" href="https:\/\/ardeshir\.org\/about">/);
});

test('about carries the standard manifesto: five movements, ethos, invitation', () => {
  assert.match(about, /<title>The Sun Lion and the Mycelium/);
  for (const n of ['I', 'II', 'III', 'IV', 'V', '✦']) assert.match(about, new RegExp(`<span class="numeral">${n}</span>`));
  assert.equal([...about.matchAll(/class="tenet tilt"/g)].length, 8);
  assert.match(about, /The Saoshyant was always plural/);
  assert.match(about, /<nav class="nodes" aria-label="Univrs ecosystem">/);
});

test('about uses ardeshir.org nav linking home, and home links to /about', () => {
  assert.match(about, /<nav class="nav"[^>]*>[\s\S]*href="\/"[\s\S]*href="\/about" class="active"/);
  assert.doesNotMatch(about, /maestro\/index\.html|barnyard\.html|js\/nav\.js/, 'ardeshir.io nav leaked in');
  assert.match(index, /<a href="\/about">About<\/a>/);
});

test('about nav logo reads "Nexus", same as the home page', () => {
  assert.match(about, /class="nav__logo"><img [^>]*><span>Nexus<\/span><\/a>/);
});

test('negative oracle: no relative local refs (they break when served at /about)', () => {
  for (const [, ref] of about.matchAll(/(?:href|src)="([^"#]+)"/g)) {
    assert.match(ref, /^(\/|https:\/\/)/, `relative ref ${ref}`);
  }
});

test('every local asset referenced by about exists', () => {
  for (const [, ref] of about.matchAll(/(?:href|src)="(\/[^"#?]*)"/g)) {
    if (ref === '/' || ref === '/about') continue;
    assert.ok(existsSync(join(pub, ref)), `missing asset ${ref}`);
  }
});

test('Univrs soul on about: canvas, vignette, dark theme, background on body only', () => {
  assert.match(about, /<html lang="en" data-theme="dark">/);
  assert.match(about, /<canvas id="mycelium"/);
  assert.match(about, /class="vignette"/);
  const style = (about.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1];
  assert.doesNotMatch(style, /(?:^|[\s,}])html\s*{[^}]*background/, 'background must not go on html');
});
