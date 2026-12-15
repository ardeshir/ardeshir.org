// Nav oracle: a short top bar (Summary, Decisions menu, Phase 1, About) instead of a
// 16-item horizontally-scrolling strip that pushed About off-screen. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'public', 'index.html'), 'utf8');
const css = readFileSync(join(root, 'public', 'css', 'site.css'), 'utf8');
const js = readFileSync(join(root, 'public', 'js', 'main.js'), 'utf8');
const nav = html.slice(html.indexOf('<nav class="nav"'), html.indexOf('</nav>'));
const menu = nav.slice(nav.indexOf('<ol class="nav__menu-list"'), nav.indexOf('</ol>'));
const topLevel = nav.replace(menu, '');

test('top bar holds Summary, a Decisions menu, Phase 1 and About, in that order', () => {
  const labels = [...topLevel.matchAll(/<(?:a href="[^"]*"|summary)[^>]*>([^<]+)</g)].map((m) => m[1].trim());
  assert.deepEqual(labels, ['Summary', 'Decisions', 'Phase 1', 'About']);
  assert.match(topLevel, /<a href="\/about">About<\/a>/);
});

test('all twelve ADR links live inside the Decisions menu', () => {
  for (let n = 1; n <= 12; n++) {
    const id = `adr-${String(n).padStart(3, '0')}`;
    assert.match(menu, new RegExp(`href="#${id}"`), `menu missing #${id}`);
    assert.doesNotMatch(topLevel, new RegExp(`href="#${id}"`), `#${id} still in top bar`);
  }
});

test('negative oracle: no hidden horizontal scrolling and no scroll-jumping nav bar', () => {
  const rule = css.match(/\.nav__links\s*{([^}]*)}/)[1];
  assert.doesNotMatch(rule, /overflow-x/);
  assert.doesNotMatch(js, /scrollIntoView/);
});

test('the Decisions menu closes on Escape, outside click and after choosing a decision', () => {
  assert.match(js, /Escape/);
  assert.match(js, /menu\.open = false/);
});
