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
    // Workers static assets serve extensionless paths from <path>.html (/about -> about.html).
    const file = /\.[a-z0-9]+$/i.test(ref) ? ref : `${ref}.html`;
    assert.ok(existsSync(join(pub, file)), `missing asset ${ref}`);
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

// ---- light theme legibility (WCAG contrast, computed from the CSS) ----
const lightVars = (() => {
  const block = css.match(/\[data-theme="light"\]\s*{([^}]*)}/)[1];
  return Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
})();

// Relative luminance from #hex or oklch(L% C H).
function luminance(color) {
  let r, g, b;
  const hex = color.match(/^#([0-9a-f]{6})$/i);
  const ok = color.match(/^oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)\s*\)$/);
  if (hex) {
    const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    [r, g, b] = [0, 2, 4].map((i) => lin(parseInt(hex[1].slice(i, i + 2), 16) / 255));
  } else if (ok) {
    const L = ok[1] / 100, C = +ok[2], h = (ok[3] * Math.PI) / 180;
    const a = C * Math.cos(h), bb = C * Math.sin(h);
    const l_ = (L + 0.3963377774 * a + 0.2158037573 * bb) ** 3;
    const m_ = (L - 0.1055613458 * a - 0.0638541728 * bb) ** 3;
    const s_ = (L - 0.0894841775 * a - 1.291485548 * bb) ** 3;
    r = 4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_;
    g = -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_;
    b = -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_;
    for (const c of [r, g, b]) assert.ok(c >= -0.002 && c <= 1.002, `${color} is outside sRGB`);
  } else {
    throw new Error(`unparseable color ${color}`);
  }
  const clamp = (c) => Math.min(1, Math.max(0, c));
  return 0.2126 * clamp(r) + 0.7152 * clamp(g) + 0.0722 * clamp(b);
}
const contrast = (fg, bg) => {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

test('light theme: every text color meets WCAG contrast on page and card backgrounds', () => {
  const minimums = { '--text': 7, '--text-dim': 7, '--text-muted': 4.5, '--gold': 4.5, '--gold-bright': 4.5, '--gold-dim': 4.5 };
  for (const bg of ['--bg', '--bg-soft', '--bg-card']) {
    for (const [fg, min] of Object.entries(minimums)) {
      const ratio = contrast(lightVars[fg], lightVars[bg]);
      assert.ok(ratio >= min, `${fg} on ${bg} is ${ratio.toFixed(2)}:1, needs ${min}:1`);
    }
  }
});

test('light theme: backgrounds are opaque so contrast is what we measured', () => {
  for (const v of ['--bg', '--bg-soft', '--bg-card']) assert.doesNotMatch(lightVars[v], /rgba|\/|transparent/);
});

test('light theme: text is close to black (thin serif needs high contrast)', () => {
  // body >= 18:1, secondary text and gold accents at WCAG AAA (7:1) or better
  const minimums = { '--text': 18, '--text-dim': 18, '--text-muted': 12, '--gold': 7, '--gold-bright': 7, '--gold-dim': 7 };
  for (const bg of ['--bg', '--bg-soft', '--bg-card']) {
    for (const [fg, min] of Object.entries(minimums)) {
      const ratio = contrast(lightVars[fg], lightVars[bg]);
      assert.ok(ratio >= min, `${fg} on ${bg} is ${ratio.toFixed(2)}:1, needs ${min}:1`);
    }
  }
});
