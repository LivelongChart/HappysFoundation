/* Automated accessibility and layout checks for /animal-resources: structure, names, keyboard, focus, contrast, reflow and target size.
   These are partial checks. They do not replace a screen-reader pass or a manual review.
   Needs a server on port 4173.   node tests/public-site/directory-accessibility.cjs <playwright path>
   Any failed assertion exits with a nonzero status, including when the output is piped. */
const assert = require('assert'), path = require('path');
const pw = require(path.resolve(process.argv[2])), URL0 = 'http://127.0.0.1:4173/animal-resources';
let n = 0;
const ok = m => { n++; console.log('ok ' + n + ' - ' + m); };
const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

function inPage() {
  const out = { problems: [] };
  const vis = e => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
  const named = e => (e.getAttribute('aria-label') || (e.labels && [...e.labels].map(l => l.textContent).join(' ')) || e.textContent || e.getAttribute('title') || e.getAttribute('aria-labelledby') || '').trim();
  out.overflow = document.documentElement.scrollWidth - window.innerWidth;
  const hs = [...document.querySelectorAll('h1,h2,h3,h4')].filter(vis).map(h => +h.tagName[1]);
  out.h1 = hs.filter(x => x === 1).length;
  for (let i = 1; i < hs.length; i++) if (hs[i] - hs[i - 1] > 1) out.problems.push('heading level skips from h' + hs[i - 1] + ' to h' + hs[i]);
  document.querySelectorAll('input:not([type=hidden]),select,button,textarea,[role=button]').forEach(e => { if (vis(e) && !named(e)) out.problems.push('no accessible name: ' + e.outerHTML.slice(0, 80)); });
  document.querySelectorAll('a[href]').forEach(e => { if (vis(e) && !named(e) && !e.querySelector('img[alt]')) out.problems.push('link without name: ' + e.outerHTML.slice(0, 80)); });
  document.querySelectorAll('img').forEach(e => { if (!e.hasAttribute('alt')) out.problems.push('img without alt: ' + (e.getAttribute('src') || '')); });
  out.lang = document.documentElement.lang; out.title = document.title; out.main = document.querySelectorAll('main').length;
  const st = document.querySelector('[data-resource-status]'); out.live = st ? (st.getAttribute('aria-live') || st.getAttribute('role') || '') : '';
  out.small = [];
  document.querySelectorAll('[data-resource-engine] button, [data-resource-engine] select, [data-resource-engine] input').forEach(e => { if (!vis(e)) return; const b = e.getBoundingClientRect(); if (b.width < 24 || b.height < 24) out.small.push(e.tagName + ' ' + named(e).slice(0, 25) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); });
  const bgOf = e => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor.match(/[\d.]+/g); if (c && (c.length < 4 || +c[3] > 0.9)) return c.slice(0, 3).map(Number); } return [255, 255, 255]; };
  out.contrast = [];
  document.querySelectorAll('[data-resource-engine] :is(p,li,dd,dt,a,button,label,h3,span,summary)').forEach(e => {
    if (!vis(e) || ![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return;
    const s = getComputedStyle(e), c = s.color.match(/[\d.]+/g).slice(0, 3).map(Number), size = parseFloat(s.fontSize), bold = +s.fontWeight >= 700;
    out.contrast.push({ t: e.textContent.trim().slice(0, 30), fg: c, bg: bgOf(e), large: size >= 24 || (size >= 18.66 && bold), op: parseFloat(s.opacity) });
  });
  return out;
}

(async () => {
  for (const [name, bt] of [['chromium', pw.chromium], ['webkit', pw.webkit]]) {
    let b;
    try { b = await bt.launch(); } catch (e) { if (name === 'chromium') throw e; console.log('SKIP ' + name + ': cannot launch here'); continue; }
    for (const W of [320, 390, 768, 1280]) {
      const ctx = await b.newContext({ viewport: { width: W, height: 900 } }), p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(e.message));
      p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await p.goto(URL0 + '?service=emergency'); await p.waitForSelector('[data-engine-ready]');
      await p.fill('[data-resource-search]', 'dog emergency'); await p.waitForTimeout(250);
      const r = await p.evaluate(inPage), tag = name + ' ' + W + 'px: ';
      assert.deepStrictEqual(errs, [], tag + 'console errors');
      assert(r.overflow <= 0, tag + 'horizontal overflow ' + r.overflow + ' px (reflow)');
      assert.strictEqual(r.h1, 1, tag + 'exactly one visible h1');
      assert.deepStrictEqual(r.problems, [], tag + 'structure and names');
      assert(r.lang === 'en' && r.title && r.main === 1, tag + 'lang, title and one main landmark');
      assert(r.live, tag + 'the status message is announced (aria-live or role)');
      assert.deepStrictEqual(r.small, [], tag + 'controls under 24x24 CSS px');
      assert(r.contrast.length > 10, tag + 'contrast was actually measured on ' + r.contrast.length + ' text elements');
      const bad = r.contrast.filter(c => c.op >= 0.99 && ratio(c.fg, c.bg) < (c.large ? 3 : 4.5)).map(c => c.t + ' ' + ratio(c.fg, c.bg).toFixed(2));
      assert.deepStrictEqual(bad, [], tag + 'text contrast below WCAG AA');
      if (W === 1280 || W === 390) {
        const chips = await p.$$('[data-resource-filter]'); assert(chips.length >= 5, tag + 'filter buttons found');
        await chips[1].focus();
        const ring = await chips[1].evaluate(e => { const s = getComputedStyle(e); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none'; });
        assert(ring, tag + 'visible focus indicator on filter buttons');
        const before = await chips[1].getAttribute('aria-pressed');
        await p.keyboard.press('Enter'); await p.waitForTimeout(150);
        const after = await (await p.$$('[data-resource-filter]'))[1].getAttribute('aria-pressed');
        assert(before !== null && after !== null && before !== after, tag + 'Enter toggles a filter and aria-pressed changes (' + before + ' -> ' + after + ')');
        await p.keyboard.press('Tab');
        assert(await p.evaluate(() => !!document.activeElement && document.activeElement !== document.body), tag + 'focus is not lost after a filter changes');
      }
      await ctx.close();
    }
    await b.close();
    ok(name + ' at 320, 390, 768 and 1280 px: one h1, no skipped heading levels, names on all controls and links, alt on images, lang/title/main, aria-live status, no horizontal overflow, controls at least 24 px, AA text contrast, filter buttons keyboard-operable with visible focus and aria-pressed, no console errors');
  }
  if (!n) throw new Error('no browser engine ran');
  console.log('\n' + n + ' accessibility groups passed (automated checks only)');
})().catch(e => { console.error('FAIL', e && e.stack || e); process.exit(1); });
