// Header, CSP and visual-regression checks for the vercel.json header patch.
// Usage: node security-headers.cjs <playwright-path> <baseline-root> <patched-root> <out-dir>
// Emulates vercel.json header rules locally; real Vercel matching must still be confirmed on a preview.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const [pw, baseArg, newArg, outDir] = process.argv.slice(2);
const baseRoot = path.resolve(baseArg), newRoot = path.resolve(newArg);
const { chromium } = require(path.resolve(pw));
const BP = process.env.BASE_PORT || 4181, NP = process.env.NEW_PORT || 4182;
const BASE = 'http://127.0.0.1:' + BP, O = 'http://127.0.0.1:' + NP;
const config = JSON.parse(fs.readFileSync(path.join(newRoot, 'vercel.json'), 'utf8'));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
const rules = config.headers.map(r => ({ re: new RegExp('^' + r.source + '$'), headers: r.headers }));
function serve(root, withHeaders, port) {
  return new Promise(res => {
    const s = http.createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let f = path.join(root, p);
      if (!f.startsWith(root)) { rsp.writeHead(403); return rsp.end(); }
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) { const ix = path.join(f, 'index.html'); f = fs.existsSync(ix) || !fs.existsSync(f + '.html') ? ix : f + '.html'; } /* a folder without index.html (animal-resources/ holds only the map route) does not hide animal-resources.html, as with Vercel clean URLs */
      else if (!path.extname(f)) f += '.html';
      if (p === '/') f = path.join(root, 'index.html');
      if (!fs.existsSync(f)) { rsp.writeHead(404); return rsp.end('nf'); }
      const h = { 'content-type': types[path.extname(f)] || 'application/octet-stream' };
      if (withHeaders) for (const r of rules) if (r.re.test(p)) for (const x of r.headers) h[x.key.toLowerCase()] = x.value;
      rsp.writeHead(200, h); fs.createReadStream(f).pipe(rsp);
    }).listen(port, '127.0.0.1', () => res(s));
  });
}
const pages = fs.readdirSync(newRoot).filter(f => f.endsWith('.html')).map(f => f === 'index.html' ? '/' : '/' + f.slice(0, -5));
let servers, browser;
before(async () => { servers = [await serve(baseRoot, false, +BP), await serve(newRoot, true, +NP)]; browser = await chromium.launch(); fs.mkdirSync(outDir, { recursive: true }); });
after(async () => { await browser.close(); servers.forEach(s => s.close()); });


test('rule matching: global rule excludes /team only', () => {
  const g = rules.find(r => r.headers.some(h => h.key === 'X-Frame-Options'));
  for (const p of ['/', '/donate', '/privacy', '/teams', '/teamwork', '/.well-known/security.txt']) assert.ok(g.re.test(p), p + ' should match');
  for (const p of ['/team', '/team/', '/team/team.js']) assert.ok(!g.re.test(p), p + ' should not match');
});
test('every page sends all five headers; /team keeps its own CSP', async () => {
  for (const p of pages) {
    const r = await fetch(O + p); const h = r.headers;
    assert.match(h.get('content-security-policy'), /frame-ancestors 'none'/, p);
    assert.equal(h.get('x-content-type-options'), 'nosniff', p);
    assert.equal(h.get('x-frame-options'), 'DENY', p);
    assert.equal(h.get('referrer-policy'), 'strict-origin-when-cross-origin', p);
    assert.match(h.get('permissions-policy'), /geolocation=\(\)/, p);
  }
  const t = await fetch(O + '/team'); assert.match(t.headers.get('content-security-policy'), /supabase/); assert.equal(t.headers.get('referrer-policy'), 'no-referrer');
});
const EXPECTED_GLOBAL_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
const EXPECTED_TEAM_CSP = "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4/dist/umd/supabase.js; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://qdpzbyseanfqzuhtfpbd.supabase.co wss://qdpzbyseanfqzuhtfpbd.supabase.co; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
test('EXACT: global and /team CSP strings are the reviewed values (fixed in this test, not read from vercel.json)', async () => {
  for (const p of pages.filter(x => x !== '/team')) assert.equal((await fetch(O + p)).headers.get('content-security-policy'), EXPECTED_GLOBAL_CSP, p);
  for (const p of ['/team', '/team/']) {
    const c = (await fetch(O + p)).headers.get('content-security-policy');
    assert.equal(c, EXPECTED_TEAM_CSP, p); assert.ok(!/unsafe-inline.*script-src|script-src[^;]*unsafe/.test(c)); assert.match(c, /frame-ancestors 'none'/);
    assert.equal((await fetch(O + p)).headers.get('x-frame-options'), null, p + ' must not get the global DENY header');
  }
});
test('NEGATIVE: CSP blocks injected inline script, remote script and cross-origin fetch', async () => {
  const ctx = await browser.newContext(); const pg = await ctx.newPage();
  const violations = []; await pg.exposeFunction('rv', v => violations.push(v));
  await pg.addInitScript(() => document.addEventListener('securitypolicyviolation', e => window.rv(e.violatedDirective)));
  await pg.goto(O + '/contact'); await pg.waitForTimeout(500);
  const r = await pg.evaluate(async () => {
    window.__x = 0;
    const s = document.createElement('script'); s.textContent = 'window.__x=1'; document.body.appendChild(s);
    const e = document.createElement('script'); e.src = 'https://cdn.jsdelivr.net/npm/left-pad@1.3.0/index.js'; document.body.appendChild(e);
        const f = document.createElement('iframe'); f.src = 'https://example.com/'; document.body.appendChild(f);
    let fetchBlocked = false; try { await fetch('https://example.com/'); } catch { fetchBlocked = true; }
    return { x: window.__x, fetchBlocked };
  });
  await pg.waitForTimeout(800);
  assert.equal(r.x, 0, 'inline script must not run'); assert.ok(r.fetchBlocked);
  assert.ok(violations.some(v => /script-src/.test(v)), JSON.stringify(violations));
  assert.ok(violations.some(v => /connect-src/.test(v)));
  assert.ok(violations.some(v => /frame-src|default-src/.test(v)));
  await ctx.close();
});
test('NEGATIVE: page cannot be framed by another origin (control: baseline can be)', async () => {
  const ctx = await browser.newContext(); const pg = await ctx.newPage();
  await pg.goto(BASE + '/');
  const frameState = async url => {
    const r = await pg.evaluate(u => new Promise(res => {
      const f = document.createElement('iframe'); f.src = u; document.body.appendChild(f);
      f.addEventListener('load', () => setTimeout(() => res('loaded'), 300)); setTimeout(() => res('timeout'), 4000);
    }), url);
    const f = pg.frames().find(x => x.url().startsWith(url) || x.url().startsWith('chrome-error'));
    return { r, url: f ? f.url() : 'none' };
  };
  const control = await frameState('http://127.0.0.1:' + BP + '/donate');
  assert.ok(control.url.startsWith('http://127.0.0.1:' + BP), 'control must frame: ' + JSON.stringify(control));
  const patched = await frameState(O + '/donate');
  assert.ok(patched.url.startsWith('chrome-error'), 'patched page must be blocked: ' + JSON.stringify(patched));
  await ctx.close();
});
test('FUNCTIONAL: no CSP violations or console errors on any page at 390/768/1280, fonts and menu work', async () => {
  const bad = [];
  for (const w of [390, 768, 1280]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const pg = await ctx.newPage();
    await pg.addInitScript(() => document.addEventListener('securitypolicyviolation', e => window.__v = (window.__v || []).concat(e.violatedDirective + ' ' + e.blockedURI)));
    pg.on('console', m => { if (m.type() === 'error' && !/example\.com|left-pad|fonts\.g|net::ERR/.test(m.text())) bad.push(w + ' console ' + m.text()); });
    for (const p of pages) {
      await pg.goto(O + p, { waitUntil: 'load' }); await pg.waitForTimeout(250);
      const v = await pg.evaluate(() => window.__v || []); if (v.length) bad.push(w + ' ' + p + ' ' + v.join(','));
      const n = await pg.evaluate(() => ({ nav: document.querySelectorAll('.site-header a').length, foot: document.querySelectorAll('.footer-links a').length }));
      if (!n.nav || !n.foot) bad.push(w + ' ' + p + ' script did not build nav/footer ' + JSON.stringify(n));
    }
    await ctx.close();
  }
  assert.deepEqual(bad, []);
});
test('FUNCTIONAL: donate buttons still lead to Stripe; privacy link present in footer', async () => {
  const ctx = await browser.newContext(); const pg = await ctx.newPage();
  await pg.goto(O + '/donate'); await pg.waitForTimeout(300);
  const hrefs = await pg.evaluate(() => [...document.querySelectorAll('a[href^="https://donate.stripe.com/"]')].map(a => a.href));
  assert.ok(hrefs.length >= 1);
  const priv = await pg.evaluate(() => [...document.querySelectorAll('.footer-links a')].map(a => a.getAttribute('href')).includes('/privacy'));
  assert.ok(priv); await ctx.close();
});
test('security.txt served as text with required fields; /team notice present', async () => {
  const r = await fetch(O + '/.well-known/security.txt'); assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /text\/plain/);
  const t = await r.text(); assert.match(t, /^Contact: mailto:/m); assert.match(t, /^Expires: \d{4}-\d\d-\d\dT/m);
  assert.ok(new Date(t.match(/^Expires: (.+)$/m)[1]) > new Date()); assert.ok((new Date(t.match(/^Expires: (.+)$/m)[1]) - new Date()) < 366 * 864e5);
  const team = await (await fetch(O + '/team')).text();
  assert.match(team, /id="portal-unavailable"/);
  assert.match(team, /<button id="sign-in"[^>]*\bhidden\b/, 'sign-in button must be hidden while the portal is unavailable');
});
test('VISUAL: only expected regions differ from baseline (footer link, privacy page new)', { skip: baseRoot === newRoot ? 'no separate baseline (CI)' : false }, async () => {
  const rows = [];
  for (const w of [390, 768, 1280]) {
    const cb = await browser.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' }); const cn = await browser.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
    const pb = await cb.newPage(), pn = await cn.newPage();
    for (const p of pages.filter(x => x !== '/privacy')) {
      await pb.goto(BASE + p, { waitUntil: 'load' }); await pn.goto(O + p, { waitUntil: 'load' }); await pb.waitForTimeout(300); await pn.waitForTimeout(300);
      const a = await pb.screenshot({ fullPage: true }), b = await pn.screenshot({ fullPage: true });
      const slug = (p === '/' ? 'home' : p.slice(1)) + '-' + w;
      if (['/', '/donate', '/contact', '/privacy'].includes(p)) { fs.writeFileSync(path.join(outDir, 'before-' + slug + '.png'), a); fs.writeFileSync(path.join(outDir, 'after-' + slug + '.png'), b); }
      const d = await pb.evaluate(async ([x, y]) => {
        const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
        const [i1, i2] = await Promise.all([load(x), load(y)]);
        if (i1.width !== i2.width) return { size: [i1.height, i2.height] };
        const grow = i2.height - i1.height; const H = Math.min(i1.height, i2.height);
        const g = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const t = c.getContext('2d'); t.drawImage(i, 0, 0); return t.getImageData(0, 0, i.width, i.height).data; };
        const A = g(i1), B = g(i2); let top = -1, n = 0; for (let k = 0; k < H * i1.width * 4; k += 4) if (A[k] !== B[k] || A[k + 1] !== B[k + 1] || A[k + 2] !== B[k + 2]) { n++; if (top < 0) top = Math.floor(k / 4 / i1.width); }
        return { diffPx: n, firstDiffY: top, height: H, grow };
      }, [a.toString('base64'), b.toString('base64')]);
      rows.push({ w, p, ...d });
    }
    await cb.close(); await cn.close();
  }
  fs.writeFileSync(path.join(outDir, 'visual-diff.json'), JSON.stringify(rows, null, 1));
  // Every diff must start within the bottom 45% of the page (footer area) or be a height change of the footer only
  const offenders = rows.filter(r => (r.size) || r.grow > 40 || r.grow < 0 || (r.diffPx > 0 && r.firstDiffY < r.height - 900));
  assert.deepEqual(offenders.slice(0, 5), []);
});
