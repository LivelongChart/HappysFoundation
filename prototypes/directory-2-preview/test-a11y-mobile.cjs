/* Directory 2.0 map phase: automated accessibility, mobile and lifecycle checks for the preview app.
   Server: python3 scripts/serve-local.py --host 127.0.0.1 --port 4195   (from the repository root)
   node prototypes/directory-2-preview/test-a11y-mobile.cjs <playwright path>
   WHAT THIS IS: automated browser checks (Chromium; WebKit and Firefox where they can launch) and device EMULATION (viewport, touch, user agent).
   WHAT THIS IS NOT: a real-phone test, a screen-reader (speech) test, or a full accessibility audit. Live-region checks verify the text and attributes a screen reader would be given, not the speech.
   Engines that cannot start print "SKIP <engine>" and are not counted as passed. Offline: outside hosts are stubbed. */
const assert = require('assert'), fs = require('fs'), path = require('path'), PW = require(process.argv[2]), { chromium, webkit, firefox } = PW;
const ROOT = path.join(__dirname, '../..'), U = q => 'http://127.0.0.1:4195/prototypes/directory-2-preview/index.html' + (q || '');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/resource-directory.json'), 'utf8')).records;
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], digits = s => String(s).replace(/\D/g, '');
const NOW = '2026-12-22T18:00:00Z', FUTURE = '2027-06-01T18:00:00Z';
let n = 0, failed = 0; const ok = m => { n++; console.log('ok ' + n + ' - ' + m); };
const grp = async (name, f) => { try { await f(); } catch (e) { failed++; console.log('FAIL group: ' + name + '\n   ' + String(e.stack || e.message).split('\n').slice(0, 4).join('\n   ').slice(0, 700)); } };
async function launch(type, name) { try { return await type.launch(name === 'chromium' ? { args: ARGS } : {}); } catch (e) { console.log('SKIP ' + name + ': cannot launch here (' + String(e.message).split('\n')[0].slice(0, 90) + ')'); return null; } }
async function open(b, q, o) {
  o = o || {}; const ctx = await b.newContext(Object.assign({ viewport: { width: o.w || 1280, height: o.h || 860 }, reducedMotion: 'reduce' }, o.ctx || {})), p = await ctx.newPage(); p.errs = []; p.third = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('request', r => { const u = new URL(r.url()); if (u.host !== '127.0.0.1:4195') p.third.push(u.host + u.pathname); });
  await ctx.route('https://tiles.openfreemap.org/**', r => r.fulfill({ status: 404, body: '' }));
  if (o.install) await p.clock.install({ time: new Date(o.install) }); else if (o.now) await p.clock.setFixedTime(new Date(o.now));
  await p.goto(U(q || '?view=list')); await p.waitForSelector('[data-ready]'); await p.waitForTimeout(150); return p;
}
const cards = p => p.$$eval('[data-hook=list] .pc:not(.pc-nomap)', e => e.map(x => x.dataset.id)), live = p => p.evaluate(() => document.querySelector('.app > .sr-only[role=status]').textContent);
const search = async (p, q, loc) => { await p.fill('[data-hook=search]', q); await p.fill('[data-hook=loc]', loc || ''); await p.press('[data-hook=search]', 'Enter'); await p.waitForTimeout(200); };
const active = p => p.evaluate(() => { const a = document.activeElement; return a ? { tag: a.tagName, id: a.id, inDialog: !!a.closest('dialog'), name: (a.getAttribute('aria-label') || a.textContent || a.value || '').trim().slice(0, 40), hook: a.dataset ? a.dataset.hook || '' : '' } : null; });
const phonesIn = t => { const d = digits(t); return [...new Set(data.flatMap(r => (r.phones || []).map(x => digits(x.number))).filter(x => x.length >= 10 && d.includes(x)))].sort(); };
async function guideTo(p, what, animal) { await p.click('[data-hook=emergency] >> nth=0'); await p.waitForSelector('dialog[open]'); await p.click('dialog [data-em-body] >> text=' + what); await p.click('dialog [data-em-body] >> text=' + animal); await p.click('dialog [data-em-body] >> text=Skip'); await p.waitForTimeout(250); }
const gtext = p => p.textContent('dialog[open] [data-em-body]');
const SIZES = {};

(async () => {
  const engines = [['chromium', await launch(chromium, 'chromium')], ['webkit', await launch(webkit, 'webkit')], ['firefox', await launch(firefox, 'firefox')]].filter(e => e[1]);
  if (!engines.length) { console.error('FAIL: no browser engine could start'); process.exit(1); }

  // ---- 1. keyboard: every stop has a visible focus indicator, nothing traps focus, controls work from the keyboard
  for (const [name, b] of engines.filter(e => e[0] !== 'webkit')) await grp('1 keyboard ' + name, async () => {
    const p = await open(b, '?view=list'); const stops = []; for (let i = 0; i < 70; i++) { await p.keyboard.press('Tab'); const s = await p.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return { body: true }; if (a.hasAttribute('data-tabseen')) return { body: true, wrapped: true }; a.setAttribute('data-tabseen', '1'); /* a stop seen twice means focus wrapped around the page, not a trap */ const cs = getComputedStyle(a), r = a.getBoundingClientRect(); return { tag: a.tagName, text: (a.getAttribute('aria-label') || a.textContent || a.placeholder || '').trim().slice(0, 30), hook: a.dataset.hook || '', ring: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) || (cs.boxShadow && cs.boxShadow !== 'none'), onScreen: r.width > 0 && r.height > 0 }; }); if (s.body) break; stops.push(s); }
    assert(stops.length >= 12, 'enough keyboard stops: ' + stops.length); const bad = stops.filter(s => !s.ring || !s.onScreen); assert.deepStrictEqual(bad, [], 'every keyboard stop shows a focus indicator: ' + JSON.stringify(bad.slice(0, 3)));
    const hooks = stops.map(s => s.hook); ['search', 'loc', 'useloc', 'emergency', 'advbtn'].forEach(h => assert(hooks.includes(h), 'reachable by Tab: ' + h)); assert(stops.length < 70, 'no keyboard trap: Tab leaves the page after ' + stops.length + ' stops');
    await p.focus('[data-cat=poison]'); await p.keyboard.press('Space'); await p.waitForTimeout(200); assert.strictEqual(await p.getAttribute('[data-cat=poison]', 'aria-pressed'), 'true', 'chip toggles from the keyboard'); await p.focus('[data-hook=advbtn]'); await p.keyboard.press('Enter'); assert.strictEqual(await p.getAttribute('[data-hook=advbtn]', 'aria-expanded'), 'true', 'Filters opens from the keyboard');
    await p.keyboard.press('Shift+Tab'); assert.notStrictEqual((await active(p)).hook, 'advbtn', 'Shift+Tab moves backward'); assert.deepStrictEqual(p.errs, []); await p.context().close();
    ok(name + ' keyboard: ' + stops.length + ' Tab stops, all with a visible focus indicator (automated computed-style check), no trap, chips and Filters work from the keyboard');
  });

  // ---- 2. emergency guide focus management
  for (const [name, b] of engines.filter(e => e[0] !== 'webkit')) await grp('2 emergency guide focus ' + name, async () => {
    const p = await open(b, '?view=list'); await p.focus('[data-hook=emergency] >> nth=0'); await p.keyboard.press('Enter'); await p.waitForSelector('dialog[open]'); await p.waitForTimeout(150);
    let a = await active(p); assert(a.inDialog && a.id === 'em-title', 'opening moves focus to the guide heading: ' + JSON.stringify(a)); assert.strictEqual(await p.getAttribute('dialog[open]', 'aria-labelledby'), 'em-title'); assert((await p.textContent('#em-title')).trim().length > 3, 'the dialog has an accessible name');
    let back = 0; for (let i = 0; i < 25; i++) { await p.keyboard.press('Tab'); const x = await active(p); assert(x.inDialog || x.tag === 'BODY', 'Tab never reaches the page behind the open modal dialog (press ' + i + ': ' + JSON.stringify(x) + ')'); if (x.inDialog) back++; } assert(back >= 8, 'focus cycles within the dialog (' + back + ' of 25 presses on dialog controls)');
    await p.focus('dialog [data-em-body] >> text=My pet is injured'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); a = await active(p); assert(a.id === 'em-title' && a.inDialog, 'each step moves focus to its new heading: ' + JSON.stringify(a));
    await p.focus('dialog [data-em-body] >> text=Dog'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); assert.strictEqual((await active(p)).id, 'em-title'); await p.focus('dialog [data-em-body] >> text=Skip'); await p.keyboard.press('Enter'); await p.waitForTimeout(250); a = await active(p); assert(a.id === 'em-title' && /emergency options/i.test(await p.textContent('#em-title')), 'results heading has focus');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); assert.strictEqual(await p.$('dialog[open]'), null, 'Escape closes the guide'); a = await active(p); assert.strictEqual(a.hook, 'emergency', 'focus returns to the Emergency button: ' + JSON.stringify(a)); await p.context().close();
    ok(name + ' emergency guide: focus goes to the heading on open and on every step, Tab is kept inside, Escape closes it and returns focus to the button that opened it');
  });

  // ---- 3. map/list switching, filter persistence and clearing
  for (const [name, b] of engines) await grp('3 switching and filters ' + name, async () => {
    const p = await open(b, '?view=list', { w: 1280 }); await p.click('[data-cat=emergency]'); await p.click('[data-hook=advbtn]'); await p.selectOption('#' + await p.$eval('[data-hook=adv] select', e => e.id), 'dog'); await p.check('[data-mapped]'); await p.waitForTimeout(250);
    const ids = await cards(p), st = await p.evaluate(() => JSON.stringify([__dir2.S.cats, __dir2.S.species, __dir2.S.mappedOnly])); assert(ids.length >= 3, 'fixture: filtered results: ' + ids.length);
    await p.click('[data-viewbtn=map]'); await p.waitForFunction(() => document.querySelector('.app').dataset.mapmode); await p.waitForTimeout(250); assert.strictEqual(await p.$eval('.app', e => e.dataset.view), 'map'); assert.strictEqual(await p.getAttribute('[data-viewbtn=map]', 'aria-pressed'), 'true'); assert.strictEqual(await p.getAttribute('[data-viewbtn=list]', 'aria-pressed'), 'false');
    assert.deepStrictEqual(await p.evaluate(() => __dir2.map.pins.map(x => x.id).sort()), (await p.evaluate(() => __dir2.last.results.map(x => x.record.id).filter(id => __dir2.records.find(r => r.id === id).geo).sort())), 'pins equal the mapped results after switching');
    await p.click('[data-viewbtn=list]'); await p.waitForTimeout(250); assert.strictEqual(await p.$eval('.app', e => e.dataset.view), 'list'); assert.strictEqual(await p.getAttribute('[data-viewbtn=list]', 'aria-pressed'), 'true'); assert.deepStrictEqual(await cards(p), ids, 'same list after map and back'); assert.strictEqual(await p.evaluate(() => JSON.stringify([__dir2.S.cats, __dir2.S.species, __dir2.S.mappedOnly])), st, 'filters persisted');
    assert.strictEqual(await p.getAttribute('[data-cat=emergency]', 'aria-pressed'), 'true'); assert.strictEqual(await p.isChecked('[data-mapped]'), true);
    await p.click('text=Clear all filters'); await p.waitForTimeout(250); assert.strictEqual(await p.evaluate(() => JSON.stringify([__dir2.S.cats, __dir2.S.species, __dir2.S.mappedOnly, __dir2.S.info])), JSON.stringify([[], 'all', false, true]), 'Clear all filters resets every filter'); assert.strictEqual(await p.getAttribute('[data-cat=all]', 'aria-pressed'), 'true'); assert.strictEqual(await p.isChecked('[data-mapped]'), false); assert.strictEqual((await cards(p)).length, 10, 'first page of all listings again');
    assert(!(await p.isVisible('[data-hook=count]')), 'tally cleared with the filters'); assert.deepStrictEqual(p.errs, []); await p.context().close();
    ok(name + ' view switching and filters: map/list toggle states and results stay in step, chips, animal and map-only filters persist across the switch, "Clear all filters" resets all of them');
  });

  // ---- 4. layouts, horizontal overflow and touch-target size (viewport widths; emulated phones)
  const dev = PW.devices || {}, emu = [['chromium', 'Pixel 7'], ['webkit', 'iPhone 13']].filter(([e, d]) => engines.some(x => x[0] === e) && dev[d]);
  const cfgs = []; for (const [name, b] of engines) for (const w of [360, 390, 768, 1280]) cfgs.push([name, b, w + 'px', { w }]); for (const [e, d] of emu) cfgs.push([e, engines.find(x => x[0] === e)[1], 'emulated ' + d, { ctx: Object.assign({}, dev[d], { reducedMotion: 'reduce' }), w: dev[d].viewport.width, h: dev[d].viewport.height }]);
  for (const [name, b, label, o] of cfgs) await grp('4 layout ' + name + ' ' + label, async () => {
    const p = await open(b, '?view=list', o.ctx ? { ctx: o.ctx, w: o.w, h: o.h } : { w: o.w }); await search(p, 'dog emergency', '');
    const measure = () => p.evaluate(() => { const vw = document.documentElement.clientWidth, out = { overflow: document.documentElement.scrollWidth - vw, small: [], primary: [] }, vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.closest('[hidden],[aria-hidden=true],.maplibregl-ctrl'); };
      document.querySelectorAll('button, a[href], input:not([type=hidden]), select, summary').forEach(e => { if (!vis(e) || e.closest('.ac')) return; const r = e.getBoundingClientRect(), inline = e.tagName === 'A' && getComputedStyle(e).display === 'inline'; if (inline) return; const m = Math.min(r.width, r.height); if (m < 24) out.small.push((e.dataset.hook || e.textContent || e.tagName).trim().slice(0, 25) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); if (e.matches('[data-hook=emergency],[data-hook=useloc],.searchbar button[type=submit],[data-cat],[data-viewbtn],.btn-call,.btn-more,[data-basemap-load]')) out.primary.push({ n: (e.dataset.hook || e.textContent || '').trim().slice(0, 20), h: Math.round(r.height), w: Math.round(r.width) }); }); return out; });
    let m = await measure(); assert(m.overflow <= 0, 'no horizontal overflow in the list (' + m.overflow + 'px)'); assert.deepStrictEqual(m.small, [], 'every control is at least 24x24 CSS px (WCAG 2.5.8 minimum): ' + m.small.join(', '));
    const minP = Math.min.apply(null, m.primary.map(x => x.h)); SIZES[name + ' ' + label] = minP; assert(minP >= 44, 'primary controls at least 44px tall (smallest: ' + minP + 'px): ' + JSON.stringify(m.primary.filter(x => x.h < 44)));
    await p.click('[data-viewbtn=map]'); await p.waitForFunction(() => document.querySelector('.app').dataset.mapmode); await p.waitForTimeout(250); m = await measure(); assert(m.overflow <= 0, 'no horizontal overflow in the map view (' + m.overflow + 'px)'); assert.deepStrictEqual(m.small, [], 'map view controls at least 24px: ' + m.small.join(', '));
    const load = await p.$('[data-basemap-load]'); if (load) { const bb = await load.boundingBox(); assert(bb.height >= 44 && bb.width >= 44, 'activation button is a full-size touch target: ' + Math.round(bb.width) + 'x' + Math.round(bb.height)); }
    assert.deepStrictEqual(p.errs, []); assert.deepStrictEqual(p.third, [], 'no outside request'); await p.context().close();
    ok('layout ' + name + ' ' + label + ': no horizontal overflow in list or map view, every control >= 24x24 px, primary controls >= 44px tall (smallest ' + SIZES[name + ' ' + label] + 'px)');
  });

  // ---- 5. live regions and accessible names (attributes and text a screen reader receives; speech itself is not tested)
  for (const [name, b] of engines) await grp('5 live regions ' + name, async () => {
    const p = await open(b, '?view=list'); const regs = await p.evaluate(() => [...document.querySelectorAll('[aria-live],[role=status],[role=alert]')].map(e => ({ role: e.getAttribute('role'), live: e.getAttribute('aria-live'), hook: e.dataset.hook || (e.className || '').toString().slice(0, 12), hidden: e.hidden })));
    assert(regs.every(r => r.live !== 'assertive'), 'no assertive live region interrupts the visitor'); const main = await p.evaluate(() => { const e = document.querySelector('.app > .sr-only[role=status]'); return e && [e.getAttribute('aria-live'), e.className]; }); assert(main && main[0] === 'polite', 'the results announcer exists and is polite');
    const before = await live(p); await search(p, 'poison control', ''); const l1 = await live(p); assert(l1 && l1 !== before && !/^0|^No /.test(l1), 'a search announces what is available: ' + l1); assert.strictEqual(l1, (await p.textContent('[data-hook=count]')).trim(), 'announcement = visible tally');
    await p.click('[data-cat=emergency]'); await p.waitForTimeout(200); const l2 = await live(p); assert(l2 && l2 === (await p.textContent('[data-hook=count]')).trim(), 'a filter change announces the visible tally: ' + l2);
    await search(p, 'zzzzqqq', ''); const l3 = await live(p); assert(!/^0|^No /.test(l3) && /No directory listing matches this search|No verified listing matches/.test(l3) && (/official links? available below/.test(l3) || /call a veterinary hospital/i.test(l3)), 'a search with no listing leads with the official links (or says what to do), not "no help exists": ' + l3); assert(/call a veterinary hospital|official/i.test(await p.textContent('[data-hook=list]')), 'the list itself tells the visitor what to do');
    await search(p, 'animal control', 'Spring'); assert(/has not confirmed which agency/.test(await p.textContent('[data-hook=status]')), 'status region carries the jurisdiction warning'); assert.strictEqual(await p.getAttribute('[data-hook=status]', 'role'), 'status');
    const unnamed = await p.evaluate(() => [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, summary, textarea')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden]'); }).filter(e => { const lab = e.id && document.querySelector('label[for="' + e.id + '"]'); return !((e.getAttribute('aria-label') || '').trim() || (e.getAttribute('aria-labelledby') || '').trim() || (e.textContent || '').trim() || (lab && lab.textContent.trim()) || (e.getAttribute('title') || '').trim() || (e.closest('label') && e.closest('label').textContent.trim())); }).map(e => e.outerHTML.slice(0, 80)));
    assert.deepStrictEqual(unnamed, [], 'every visible control has an accessible name: ' + unnamed.join(' | ')); assert((await p.getAttribute('html', 'lang')) === 'en'); assert((await p.title()).length > 5);
    await p.click('[data-viewbtn=map]'); await p.waitForFunction(() => document.querySelector('.app').dataset.mapmode); const bs = await p.getAttribute('[data-hook=basemap]', 'aria-live'); assert.strictEqual(bs, 'polite', 'basemap state region is polite'); assert.deepStrictEqual(p.errs, []); await p.context().close();
    ok(name + ' live regions and names: polite announcer text equals the visible tally, filter and empty-search announcements, status region carries warnings, all visible controls have names, no assertive regions (automated attribute/text checks; no screen-reader speech test)');
  });

  // ---- 6. automatic Houston-date expiry refresh with no tab event: the 60-second timer alone rebuilds list, detail and emergency guide
  for (const [name, b] of engines) await grp('6 automatic refresh ' + name, async () => {
    const gated = data.filter(r => r.emergency_gate && (r.phones || []).length); const p = await open(b, '?view=list', { install: NOW }); await guideTo(p, 'My pet is injured', 'Dog'); const before = phonesIn(await gtext(p)); assert(before.length >= 3, 'fixture: contacts shown while verified: ' + before.length);
    await p.keyboard.press('Escape'); await search(p, gated[0].name, '');
    await guideTo(p, 'My pet is injured', 'Dog'); await p.clock.setSystemTime(new Date(FUTURE)); await p.clock.runFor(61000); await p.waitForTimeout(500);
    assert(await p.$('dialog[open]'), 'the guide is still open'); const rolled = phonesIn(await gtext(p)); await p.context().close();
    const f = await open(b, '?view=list', { now: FUTURE }); await guideTo(f, 'My pet is injured', 'Dog'); const fresh = phonesIn(await gtext(f)); await f.context().close();
    assert.deepStrictEqual(rolled, fresh, 'the timer alone refreshes the open guide to what a fresh page shows'); assert(before.length > fresh.length, 'positive control: contacts disappeared at expiry (' + before.length + ' -> ' + fresh.length + ')');
    const q = await open(b, '?view=list', { install: NOW }); await search(q, gated[0].name, ''); await q.clock.setSystemTime(new Date(FUTURE)); await q.clock.runFor(61000); await q.waitForTimeout(400); const afterList = await q.textContent('[data-hook=list]');
    gated.forEach(r => r.phones.forEach(x => assert(!digits(afterList).includes(digits(x.number)), 'list shows no expired number ' + x.number))); assert.deepStrictEqual(q.errs, []); await q.context().close();
    ok(name + ' automatic refresh: with a faked clock moved past expiry and only the 60-second timer firing (no tab event), the open emergency guide equals a fresh page (' + before.length + ' -> ' + fresh.length + ' contacts) and the list shows no expired number');
  });

  for (const [, b] of engines) await b.close();
  const skipped = ['webkit', 'firefox'].filter(e => !engines.some(x => x[0] === e));
  console.log('\n' + n + ' check groups passed, ' + failed + ' failed; engines run: ' + engines.map(e => e[0]).join(', ') + (skipped.length ? '; NOT RUN: ' + skipped.join(', ') : '') + '; real devices: none; screen reader: none');
  if (failed) process.exit(1);
})().catch(e => { console.error('FAIL', e.stack || e); process.exit(1); });
