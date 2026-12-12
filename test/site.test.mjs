// Oracle for the ardeshir.org static site. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const html = readFileSync(join(pub, 'index.html'), 'utf8');
const css = readFileSync(join(pub, 'css', 'site.css'), 'utf8');
const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));

test('all twelve ADRs, the summary and the Phase 1 plan have anchors', () => {
  for (let n = 1; n <= 12; n++) {
    assert.ok(ids.has(`adr-${String(n).padStart(3, '0')}`), `missing #adr-${String(n).padStart(3, '0')}`);
  }
  for (const id of ['summary', 'phase-1']) assert.ok(ids.has(id), `missing #${id}`);
});

test('every in-page link resolves to an element', () => {
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(ids.has(id), `dangling link #${id}`);
  }
});

test('every local asset referenced exists', () => {
  for (const [, ref] of html.matchAll(/(?:href|src)="(\/[^"#?]*)"/g)) {
    if (ref === '/') continue;
    assert.ok(existsSync(join(pub, ref)), `missing asset ${ref}`);
  }
});

test('negative oracle: no MetaLearn mention and no copy-paste artifacts', () => {
  assert.doesNotMatch(html, /metalearn/i);
  assert.doesNotMatch(html, /Displaying Nexus/);
  assert.doesNotMatch(html, /\.\s+-\s+\*/); // flattened markdown bullets ". - *"
});

test('negative oracle: no leftovers from the old GitHub Pages site', () => {
  assert.ok(!existsSync(join(pub, 'CNAME')), 'CNAME file must not ship');
  assert.doesNotMatch(html, /github\.io/);
  assert.doesNotMatch(html, /AZ[- ]?500/i);
});

test('Univrs soul: mycelium canvas, ambient layers, theme toggle', () => {
  assert.match(html, /<canvas id="mycelium-canvas"/);
  assert.match(html, /class="grain-overlay"/);
  assert.match(html, /class="vignette"/);
  assert.match(html, /class="theme-toggle"/);
  assert.match(html, /<html lang="en" data-theme="dark">/);
  assert.match(css, /#mycelium-canvas\s*{[^}]*position:\s*fixed[^}]*}/);
  assert.match(css, /#mycelium-canvas\s*{[^}]*pointer-events:\s*none[^}]*}/);
});

test('negative oracle: page background is not set on both html and body', () => {
  const all = css + readFileSync(join(pub, 'css', 'univrs-design-system.css'), 'utf8');
  const bgOn = (sel) =>
    [...all.matchAll(new RegExp(`(?:^|[\\s,}])${sel}\\s*{([^}]*)}`, 'g'))].some((m) => /background(-color)?\s*:/.test(m[1]));
  assert.ok(!(bgOn('html') && bgOn('body')), 'background set on both html and body hides the canvas');
});

test('canonical URL is the apex domain', () => {
  assert.match(html, /<link rel="canonical" href="https:\/\/ardeshir\.org\/">/);
});

test('wrangler serves ./public as static assets', () => {
  const cfg = readFileSync(join(root, 'wrangler.jsonc'), 'utf8');
  assert.match(cfg, /"directory":\s*"\.\/public"/);
});

test('wrangler attaches apex and www as custom domains', () => {
  const cfg = readFileSync(join(root, 'wrangler.jsonc'), 'utf8');
  for (const host of ['ardeshir.org', 'www.ardeshir.org']) {
    assert.match(cfg, new RegExp(`"pattern":\\s*"${host.replace('.', '\\.')}",\\s*"custom_domain":\\s*true`));
  }
});
