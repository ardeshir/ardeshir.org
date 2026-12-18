// Oracle for the backup redirect: the Worker must 301 every request to orderinchaos.io,
// matching the Cloudflare Redirect Rule, so the redirect survives if that rule is removed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/worker.js';

const TARGET = 'https://orderinchaos.io/';
const urls = [
  'https://ardeshir.org/',
  'https://ardeshir.org/about',
  'https://www.ardeshir.org/deep/path?q=1#frag',
  'http://ardeshir.org/index.html',
];

for (const url of urls) {
  test(`301 to orderinchaos.io root: ${url}`, async () => {
    const res = await worker.fetch(new Request(url));
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('location'), TARGET);
  });
}

test('non-GET methods redirect too and never serve content', async () => {
  for (const method of ['HEAD', 'POST', 'PUT']) {
    const res = await worker.fetch(new Request('https://ardeshir.org/about', { method }));
    assert.equal(res.status, 301, method);
    assert.equal(res.headers.get('location'), TARGET, method);
  }
});

test('wrangler config runs the redirect Worker and no longer serves static assets', () => {
  const cfg = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.match(cfg, /"main":\s*"src\/worker\.js"/);
  assert.doesNotMatch(cfg, /"assets"\s*:/, 'assets would be served before the Worker');
});
