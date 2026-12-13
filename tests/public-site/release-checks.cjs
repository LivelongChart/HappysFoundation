// Release checks for performance and metadata work. Static checks need only Node; the layout checks need the
// local preview server on port 4173 and Playwright, like regression.cjs:
//   node tests/public-site/release-checks.cjs [path-to-playwright]
// Set UPDATE_ASSET_HASHES=1 only when you have deliberately bumped the ?v= token to record the new hashes.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync, readdirSync, existsSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const pages = readdirSync(root).filter(f => f.endsWith('.html')).sort();
const html = Object.fromEntries(pages.map(f => [f.slice(0, -5), readFileSync(path.join(root, f), 'utf8')]));
const noindex = new Set(['login', 'create-account', 'account', 'submit-animal']);
const origin = 'https://www.happysfoundation.org';
const route = slug => (slug === 'index' ? '/' : `/${slug}`);
const sha = file => createHash('sha256').update(readFileSync(path.join(root, file))).digest('hex');

test('no executable inline script (production CSP is script-src self)', () => {
  for (const [slug, t] of Object.entries(html)) for (const m of t.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)) assert.match(m[1], /type="application\/ld\+json"/, `${slug}: inline executable script would be blocked by the CSP`);
});

test('asset version token is one value and changes when the CSS or JS changes', () => {
  const tokens = { css: new Set(), js: new Set() };
  for (const [slug, t] of Object.entries(html)) {
    for (const m of t.matchAll(/styles\.css\?v=([^"]+)"/g)) tokens.css.add(m[1]);
    for (const m of t.matchAll(/script\.js\?v=([^"]+)"/g)) tokens.js.add(m[1]);
    if (slug !== 'account') { assert.match(t, /styles\.css\?v=/, `${slug}: styles.css must be versioned`); assert.match(t, /script\.js\?v=/, `${slug}: script.js must be versioned`); }
  }
  assert.equal(tokens.css.size, 1, `styles.css has several tokens: ${[...tokens.css]}`);
  assert.deepEqual([...tokens.css], [...tokens.js], 'styles.css and script.js must share one token');
  const file = path.join(__dirname, 'asset-hashes.json');
  const now = { token: [...tokens.css][0], css: sha('styles.css'), js: sha('script.js'), flag: sha('js-flag.js') };
  if (process.env.UPDATE_ASSET_HASHES === '1') { writeFileSync(file, JSON.stringify(now, null, 2) + '\n'); return; }
  assert.ok(existsSync(file), 'asset-hashes.json missing: run once with UPDATE_ASSET_HASHES=1 and commit it');
  const rec = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual(rec, now, 'manifest differs from the files: after changing CSS/JS bump the ?v= token on every page, then run with UPDATE_ASSET_HASHES=1 and commit asset-hashes.json (CI must compare against the manifest of the released commit)');
});

test('every page has title, description, one h1 (except stub), canonical that matches its route', () => {
  for (const [slug, t] of Object.entries(html)) {
    if (slug === 'account') continue;
    assert.match(t, /<title>[^<]{5,}<\/title>/, `${slug}: title`);
    assert.match(t, /<meta name="description" content="[^"]{15,}"/, `${slug}: description`);
    assert.equal((t.match(/<h1[ >]/g) || []).length, 1, `${slug}: exactly one h1`);
    assert.ok(t.includes(`<link rel="canonical" href="${origin}${route(slug)}">`), `${slug}: canonical`);
  }
});

test('heading levels never skip downwards in static markup', () => {
  for (const [slug, t] of Object.entries(html)) {
    const body = t.replace(/<script[\s\S]*?<\/script>/g, '');
    let prev = 0;
    for (const m of body.matchAll(/<h([1-6])[ >]/g)) { const l = +m[1]; assert.ok(!prev || l <= prev + 1, `${slug}: h${prev} followed by h${l}`); prev = l; }
  }
});

test('sitemap, robots and noindex agree', () => {
  assert.ok(existsSync(path.join(root, 'sitemap.xml')) && existsSync(path.join(root, 'robots.txt')), 'sitemap.xml and robots.txt must exist');
  assert.match(html.index, /application\/ld\+json/, 'homepage Organization JSON-LD must exist');
  const urls = [...readFileSync(path.join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const expected = Object.keys(html).filter(s => !noindex.has(s)).map(s => origin + route(s)).sort();
  assert.deepEqual([...urls].sort(), expected, 'sitemap lists exactly the indexable pages');
  assert.match(readFileSync(path.join(root, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/www\.happysfoundation\.org\/sitemap\.xml/);
  for (const s of noindex) assert.match(html[s], /<meta name="robots" content="noindex/, `${s}: noindex`);
  for (const s of Object.keys(html)) if (!noindex.has(s)) assert.doesNotMatch(html[s], /name="robots" content="noindex/, `${s}: must stay indexable`);
});

test('structured data parses and makes no status, partner or program claims', () => {
  for (const [slug, t] of Object.entries(html)) for (const m of t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    const data = JSON.parse(m[1]);
    assert.equal(data['@type'], 'Organization', `${slug}: only a plain Organization is allowed`);
    assert.doesNotMatch(m[1], /nonprofit|501\(c\)|tax|partner|accredit|award|NGO/i, `${slug}: unsupported claim in structured data`);
  }
});

test('internal links and fragments resolve', () => {
  for (const [slug, t] of Object.entries(html)) for (const m of t.matchAll(/<a [^>]*href="([^"#?]*)(?:\?[^"#]*)?(#[^"]*)?"/g)) {
    const [, p, frag] = m;
    if (!p || /^(https?:|mailto:|tel:|javascript:)/.test(p)) continue;
    const target = p === '/' ? 'index' : p.replace(/^\//, '');
    assert.ok(html[target] !== undefined || existsSync(path.join(root, p.replace(/^\//, ''))), `${slug}: broken link ${p}`);
    if (frag && html[target]) assert.ok(html[target].includes(`id="${frag.slice(1)}"`), `${slug}: missing fragment ${p}${frag}`);
  }
});

// Layout checks (need the local server and Playwright).
const args = process.argv.slice(2);
const modulePath = args[0] && !args[0].startsWith('--') ? args[0] : null;
let chromium; try { ({ chromium } = require(modulePath ? path.resolve(modulePath) : 'playwright')); } catch { chromium = null; }

test('tablet widths have no horizontal overflow on /mission (fonts allowed; skipped if offline)', async t => {
  if (!chromium) return t.skip('Playwright not available');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    try { await page.goto('http://127.0.0.1:4173/mission', { waitUntil: 'networkidle', timeout: 20000 }); } catch { return t.skip('local server or font network unavailable'); }
    const fontsLoaded = await page.evaluate(() => [...document.fonts].some(f => f.family.replace(/"/g, '') === 'Fahkwang' && f.status === 'loaded'));
    if (!fontsLoaded) return t.skip('web fonts did not load (offline); V-09 only appears with the real fonts');
    for (let w = 740; w <= 900; w += 4) {
      await page.setViewportSize({ width: w, height: 900 });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.equal(over, 0, `/mission overflows by ${over}px at ${w}px`);
    }
  } finally { await browser.close(); }
});

test('header and back-row space reserved in CSS equals what script.js renders (CLS guard)', async t => {
  if (!chromium) return t.skip('Playwright not available');
  const css = readFileSync(path.join(root, 'styles.css'), 'utf8');
  if (!css.includes('.js .site-header{min-height')) return t.skip('layout reservation not present on this branch');
  const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  try {
    for (const [w, header] of [[390, 83], [620, 83], [621, 84], [640, 84], [700, 84], [701, 134], [768, 134], [860, 134], [861, 134], [900, 134], [901, 148], [1024, 148], [1280, 148]]) {
      const page = await browser.newPage({ viewport: { width: w, height: 900 } });
      await page.goto('http://127.0.0.1:4173/about', { waitUntil: 'load' });
      const h = await page.evaluate(() => Math.round(document.querySelector('.site-header').getBoundingClientRect().height));
      assert.equal(h, header, `header height at ${w}px is ${h}, reserved ${header}: update styles.css reservation`);
      // natural height with the reservation removed must not exceed what is reserved (otherwise the header grows and shifts content)
      const natural = await page.evaluate(() => { const e = document.querySelector('.site-header'); e.style.minHeight = '0'; const v = Math.round(e.getBoundingClientRect().height); e.style.minHeight = ''; return v; });
      assert.ok(natural <= header, `natural header height ${natural}px exceeds reserved ${header}px at ${w}px`);
      await page.close();
    }
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto('http://127.0.0.1:4173/donate', { waitUntil: 'load' });
    const row = await page.evaluate(() => Math.round(document.querySelector('.context-back-row').getBoundingClientRect().height));
    assert.equal(row, 47, 'back row height changed; update the 47px reservation');
  } finally { await browser.close(); }
});
