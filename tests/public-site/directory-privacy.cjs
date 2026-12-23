/* Directory privacy: typed text, ZIP and precise location never reach the URL, storage, cookies, any request or the referrer. Needs a server on port 4173.
   node tests/public-site/directory-privacy.cjs <playwright path> */
const assert = require('assert'), path = require('path'), pw = require(path.resolve(process.argv[2])), URL0 = 'http://127.0.0.1:4173/animal-resources';
let n = 0; const ok = m => { n++; console.log('ok ' + n + ' - ' + m); };
const TEXT = 'zebra-finch-needs-help', ZIP = '77493', LAT = 29.123456, LON = -95.654321;
(async () => {
  for (const [name, bt] of [['chromium', pw.chromium], ['webkit', pw.webkit]]) {
    let b; try { b = await bt.launch(); } catch (e) { console.log('SKIP ' + name + ': cannot launch (' + e.message.split('\n')[0] + ')'); continue; }
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, geolocation: { latitude: LAT, longitude: LON }, permissions: ['geolocation'] }), p = await ctx.newPage(), reqs = [], headers = [];
    // a copy of the directory with one coordinate, only so the distance button (the code path that takes a precise location) is rendered
    await p.route('**/data/resource-directory.json', async r => { const j = await (await r.fetch()).json(); const rec = j.records.find(x => !x.information_only && x.city === 'Houston'); rec.geo = { lat: 29.76, lon: -95.37, precision: 'street', source: 'address_geocoded', reviewed_on: '2026-12-22', navigation: false }; await r.fulfill({ contentType: 'application/json', body: JSON.stringify(j) }); });
    p.on('request', r => { reqs.push(r.url()); headers.push(JSON.stringify(r.headers())); });
    await p.goto(URL0 + '?service=emergency'); await p.waitForSelector('[data-engine-ready]');
    await p.fill('[data-resource-search]', TEXT); await p.fill('#resource-zip', ZIP); await p.waitForTimeout(300);
    const btn = await p.$('.directory-locate'); assert(btn, name + ': distance button rendered for the test'); await btn.click(); await p.waitForTimeout(500);
    assert.strictEqual(new URL(p.url()).search, '?service=emergency', name + ': address bar carries only the coarse service choice, got ' + p.url());
    const bad = s => s.includes(TEXT) || s.includes(ZIP) || /29\.12345|95\.65432/.test(s);
    assert(!reqs.some(bad), name + ': a request carried the typed text, ZIP or location: ' + reqs.filter(bad).join(' '));
    assert(!headers.some(bad), name + ': a request header carried the typed text, ZIP or location');
    const store = await p.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie]) + location.href + document.referrer);
    assert(!bad(store), name + ': storage, cookie or history held typed data: ' + store.slice(0, 200)); assert.strictEqual((await ctx.cookies()).length, 0, name + ': no cookies');
    assert(!bad(await p.evaluate(() => JSON.stringify(history.state))), 'history state');
    // refresh restores nothing typed
    await p.reload(); await p.waitForSelector('[data-engine-ready]'); assert.strictEqual(await p.inputValue('[data-resource-search]'), ''); assert.strictEqual(await p.inputValue('#resource-zip'), '');
    // an old link with a search and ZIP is ignored and scrubbed
    await p.goto(URL0 + '?q=' + TEXT + '&zip=' + ZIP + '&service=lost'); await p.waitForSelector('[data-engine-ready]'); await p.waitForTimeout(200);
    assert.strictEqual(new URL(p.url()).search, '?service=lost', name + ': old q and zip removed from the address bar, got ' + p.url()); assert.strictEqual(await p.inputValue('[data-resource-search]'), ''); assert.strictEqual(await p.inputValue('#resource-zip'), '');
    // moving to another page of the site and back never records the typed text
    await p.fill('[data-resource-search]', TEXT); await p.click('a[href="/privacy"], a[href="privacy"], a[href$="privacy"]'); await p.waitForLoadState(); const st2 = await p.evaluate(() => JSON.stringify(Object.entries(sessionStorage)) + document.referrer); assert(!bad(st2), name + ': navigation record held typed data: ' + st2);
    // external links ask for no referrer and open without opener
    await p.goto(URL0 + '?service=emergency'); await p.waitForSelector('[data-engine-ready]'); await p.fill('[data-resource-search]', 'emergency vet'); await p.waitForTimeout(200);
    const ext = await p.$$eval('[data-resource-list] a[href^="http"]', a => a.map(x => [x.rel, x.target, x.getAttribute('referrerpolicy')])); assert(ext.length > 0 && ext.every(e => /noopener/.test(e[0]) && /noreferrer/.test(e[0])), name + ': external card links use noopener noreferrer ' + JSON.stringify(ext.slice(0, 2)));
    const s2 = await p.content(); assert(!/googletagmanager|google-analytics|plausible|segment\.com|hotjar|fullstory|mixpanel|sentry/i.test(s2), 'no analytics script');
    assert(!reqs.some(u => !u.startsWith('http://127.0.0.1:4173') && !/fonts\.(googleapis|gstatic)\.com|^data:/.test(u)), name + ': only first-party and font requests: ' + reqs.filter(u => !u.startsWith('http://127.0.0.1:4173') && !/fonts\./.test(u)).join(' '));
    await ctx.close(); await b.close(); ok(name + ': typed text, ZIP and precise location stay out of the address bar, history, storage, cookies, requests and headers; old q/zip links are ignored and scrubbed; external links send no referrer; no analytics');
  }
  console.log('\n' + n + ' browser privacy groups passed'); if (!n) process.exit(1);
})().catch(e => { console.error('FAIL', e.stack || e); process.exit(1); });
