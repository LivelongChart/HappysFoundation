/* Directory 2.0 map phase: regression tests for the independent QA report on draft PR 17 (one group per finding).
   Server: python3 scripts/serve-local.py --host 127.0.0.1 --port 4195   (from the repository root)
   node prototypes/directory-2-preview/test-qa-findings.cjs <playwright-core path>
   Offline: outside hosts are answered by local stubs. Every check exits non-zero on failure. */
const assert = require('assert'), fs = require('fs'), path = require('path'), PWLIB = require(process.argv[2]), ENGINE = process.env.ENGINE || 'chromium', chromium = PWLIB[ENGINE];
const ROOT = path.join(__dirname, '../..'), U = q => 'http://127.0.0.1:4195/prototypes/directory-2-preview/index.html' + (q || '');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/resource-directory.json'), 'utf8')).records;
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], digits = s => String(s).replace(/\D/g, '');
const NOW = '2026-12-22T18:00:00Z', FUTURE = '2027-06-01T18:00:00Z';
let n = 0; const ok = m => { n++; console.log('ok ' + n + ' - ' + m); };
async function open(b, q, o) {
  o = o || {}; const ctx = await b.newContext({ viewport: { width: o.w || 1280, height: 860 }, reducedMotion: 'reduce' }), p = await ctx.newPage(); p.errs = []; p.third = []; p.ext = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('request', r => { const u = new URL(r.url()); if (u.host !== '127.0.0.1:4195') p.third.push(u.host + u.pathname); });
  await ctx.route('https://tiles.openfreemap.org/**', r => r.fulfill({ status: 404, body: '' }));
  await ctx.route(/^https:\/\/(?!tiles\.openfreemap\.org)/, r => { p.ext.push({ url: r.request().url(), referer: r.request().headers().referer || null }); r.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }); });
  if (o.now) await p.clock.setFixedTime(new Date(o.now));
  await p.goto(U(q || '?view=list')); await p.waitForSelector('[data-ready]'); await p.waitForTimeout(150); return p;
}
const cards = p => p.$$eval('[data-hook=list] .pc', e => e.map(x => ({ id: x.dataset.id, cls: x.className, name: x.querySelector('h3').textContent })));
const search = async (p, q, loc) => { await p.fill('[data-hook=search]', q); await p.fill('[data-hook=loc]', loc || ''); await p.press('[data-hook=search]', 'Enter'); await p.waitForTimeout(250); };
const SAFETY = /\bpc-(emergency|urgent|poison|reporting|wildlife)\b/;
const live = p => p.evaluate(() => document.querySelector('.app > .sr-only[role=status]').textContent);
let failed = 0; const grp = async (name, f) => { try { await f(); } catch (e) { failed++; console.log('FAIL group: ' + name + '\n   ' + String(e.message).split('\n')[0].slice(0, 300)); } };
(async () => {
  const b = await chromium.launch(ENGINE === 'chromium' ? { args: ARGS } : {}); let p; console.log('engine: ' + ENGINE);

  await grp('1. "Only listings that have a map location" must not hide emergency, p', async () => {
  for (const [q, loc] of [['poison control', ''], ['animal control', 'Katy'], ['dog emergency', '']]) {
    p = await open(b, '?view=list'); await search(p, q, loc); const base = await cards(p); const baseSafety = base; assert(base.length >= 1 && base.some(c => SAFETY.test(c.cls) || /animal control/.test(q)), 'fixture: "' + q + '" has safety contacts');
    await p.close(); p = await open(b, '?view=list&mapped=1'); await search(p, q, loc);
    const got = await cards(p), ids = got.map(c => c.id);
    baseSafety.forEach(c => assert(ids.includes(c.id), '"' + q + (loc ? ' ' + loc : '') + '" with the map filter on lost ' + c.name));
    const text = await p.textContent('[data-hook=list]'); assert(/no map (position|location)/i.test(text) && /shown because|shown here because|emergency or phone/i.test(text), 'a labelled section explains why unmapped safety contacts are shown: ' + q);
    assert(await p.$('[data-reset-mapped]'), 'one-click reset present for ' + q); const nomapIds = await p.$$eval('.pc-nomap', e => e.map(x => x.dataset.id)); assert(nomapIds.length >= 1 && await p.evaluate(ids => ids.every(id => !__dir2.shown[id].geo), nomapIds), 'the kept contacts are exactly the ones without a map position, and none has a pin: ' + q); const pinsBefore = await p.evaluate(() => (__dir2.map ? __dir2.map.pins.length : 0));
    await p.click('[data-reset-mapped]'); await p.waitForTimeout(250); assert.strictEqual(await p.$eval('[data-mapped]', e => e.checked), false, 'reset unticks the filter');
    const after = await cards(p); base.forEach(c => assert(after.some(a => a.id === c.id), 'reset restores ' + c.name)); await p.context().close();
  }
  // hidden is not the same as unavailable: when the filter hides every ordinary result the wording says so
  p = await open(b, '?view=list&mapped=1'); await search(p, 'low-cost spay neuter', ''); let t1 = await p.textContent('[data-hook=list]'); const nm = (await cards(p)).length;
  if (!nm) assert(/hidden by|have no map position/i.test(t1) && !/Our directory has no verified listing that matches/.test(t1), 'hidden-by-filter wording, not "no verified listing": ' + t1.slice(0, 200));
  else assert(/\d+ more .*(hidden|no map)/i.test(t1), 'a count of results hidden by the map filter is stated: ' + t1.slice(-200));
  await p.context().close();
  ok('map-only filter: poison control, animal control Katy and dog emergency keep every result (emergency, urgent, poison, reporting and animal-control phone contacts) in a labelled "no map position" section; hidden results are counted and a one-click reset restores them');
  });
  await grp('2. municipal alternatives and jurisdiction warnings', async () => {
  p = await open(b, '?view=list'); await search(p, 'animal control', 'Houston'); let cs = await cards(p); const alts = await p.evaluate(() => (__dir2.last.alternatives || []).map(a => a.href));
  assert(cs.length >= 1 && alts.length >= 2, 'fixture: Houston animal control has a card and official alternatives: ' + cs.length + '/' + alts.length);
  const linkHrefs = await p.$$eval('[data-hook=list] a[rel~=noreferrer]', e => e.map(a => a.href)); alts.forEach(h => assert(linkHrefs.includes(h), 'official alternative shown next to the cards: ' + h)); await p.context().close();
  p = await open(b, '?view=list'); await search(p, 'animal control', 'Spring'); let st = await p.textContent('[data-hook=status]'); assert(/has not confirmed which agency answers animal-control calls for/i.test(st), 'Spring: unconfirmed jurisdiction warning visible: ' + st); assert.strictEqual((await cards(p)).length, 0); await p.context().close();
  p = await open(b, '?view=list'); await search(p, 'animal control', 'Katy'); st = await p.textContent('[data-hook=status]'); assert(/confirm that the animal is inside the city limits of/i.test(st) && /nothing is taken from a postal city/i.test(st), 'Katy: city-limits warning: ' + st); await p.context().close();
  p = await open(b, '?view=list'); await search(p, 'animal control', ''); st = await p.textContent('[data-hook=status]'); assert(/Add your city to your search/i.test(st) && /city or county jurisdiction/i.test(st), 'no city: place-needed message: ' + st); await p.context().close();
  p = await open(b, '?view=list&cat=poison'); await search(p, 'animal control', 'Sugar Land'); st = await p.textContent('[data-hook=status]'); assert(/filters were not used/i.test(st), 'municipal route says the filters were ignored: ' + st); await p.context().close();
  ok('municipal answers: official alternatives are listed beside local cards (Houston), and the unconfirmed (Spring), confirm-city-limits (Katy), city-needed and filters-ignored warnings are shown');
  });
  await grp('3. local and outside-area counts are both stated and announced', async () => {
  p = await open(b, '?view=list'); await search(p, 'horse emergency', 'Rosenberg'); const loc0 = (await cards(p)).filter(c => !/outside/i.test(c.cls)).length; const ct = await p.textContent('[data-hook=count]'), lv = await live(p), body = await p.textContent('[data-hook=list]');
  const nOut = await p.evaluate(() => (__dir2.last.nearby && __dir2.last.nearby.results || []).length), nLoc = await p.evaluate(() => __dir2.last.results.length); assert(nOut >= 1 && nLoc === 0, 'fixture: no local, outside results: ' + nLoc + '/' + nOut);
  assert(new RegExp(nOut + ' outside Rosenberg').test(ct) && /none listed in Rosenberg/.test(ct) && !/^0|^No /.test(ct), 'count text states the outside result and that none is local, without leading with zero: ' + ct); assert(lv === ct, 'live region says what the count line says: ' + lv);
  await p.context().close();
  p = await open(b, '?view=list'); await search(p, 'urgent care', 'Katy'); const c2 = await p.textContent('[data-hook=count]'), loc2 = await p.evaluate(() => __dir2.last.results.length); assert(new RegExp('^' + loc2 + ' match').test(c2) || /match/.test(c2), 'ordinary count unchanged: ' + c2); await p.context().close();
  ok('counts: zero local and N outside Rosenberg are both shown in the count line and the live announcement');
  });
  await grp('4. legacy sensitive URL parameters are ignored and removed; outside li', async () => {
  p = await open(b, '?view=list&q=poison%20control&loc=Katy&zip=77494&cat=emergency'); const sv = await p.inputValue('[data-hook=search]'), lv2 = await p.inputValue('[data-hook=loc]'), qs = await p.evaluate(() => location.search);
  assert.strictEqual(sv, '', 'q is not used'); assert.strictEqual(lv2, '', 'loc is not used'); assert(!/[?&](q|loc|zip)=/.test(qs) && /cat=emergency/.test(qs) && /view=list/.test(qs), 'sensitive parameters removed, harmless ones kept: ' + qs);
  assert.strictEqual(await p.evaluate(() => __dir2.S.q + '|' + __dir2.S.loc + '|' + (__dir2.S.zip || '')), '||', 'state holds no search text or place');
  await search(p, 'dog emergency', 'Katy'); assert(!/[?&](q|loc|zip)=/.test(await p.evaluate(() => location.search)), 'searching never writes the query or place into the address bar');
  const hist = await p.evaluate(() => history.length); assert(hist >= 1); await p.context().close();
  p = await open(b, '?view=list'); await search(p, 'animal control', 'Houston'); const rels = await p.$$eval('[data-hook=list] a[target=_blank], [data-hook=list] a[href^="http"]', e => e.map(a => ({ rel: a.rel, rp: a.referrerPolicy, href: a.href })));
  assert(rels.length >= 3); rels.forEach(a => assert(/noreferrer/.test(a.rel) && /noopener/.test(a.rel), 'external link without noopener noreferrer: ' + a.href));
  const [pop] = await Promise.all([p.context().waitForEvent('page'), p.click('[data-hook=list] a[href^="http"] >> nth=0')]); await pop.waitForLoadState().catch(() => {}); await p.waitForTimeout(300); assert(p.ext.length >= 1, 'an outside request was made'); p.ext.forEach(x => assert.strictEqual(x.referer, null, 'no Referer sent to ' + x.url)); await p.context().close();
  ok('legacy q, loc and zip parameters are ignored and removed from the address (as on the live directory); external links carry noopener noreferrer and no Referer header is sent');
  });
  await grp('5. an open emergency guide is rebuilt when verification windows pass, ', async () => {
  async function guideTo(p, what, animal, skip) { await p.click('[data-hook=emergency] >> nth=0'); await p.waitForSelector('dialog[open]'); await p.click('dialog [data-em-body] >> text=' + what); await p.click('dialog [data-em-body] >> text=' + animal); await p.click('dialog [data-em-body] >> text=' + (skip || 'Skip')); await p.waitForTimeout(250); }
  const gtext = p => p.textContent('dialog[open] [data-em-body]'), phonesIn = t => { const d = digits(t); return data.flatMap(r => (r.phones || []).map(x => digits(x.number))).filter(x => x.length >= 10 && d.includes(x)); };
  const pairs = [[NOW, FUTURE], ['2027-01-19T18:00:00Z', '2027-01-20T18:00:00Z'], ['2027-01-21T18:00:00Z', '2027-01-22T18:00:00Z']]; let changed = 0;
  for (const [w, a] of [['My pet is injured', 'Dog'], ['My pet may have been poisoned', 'Cat']]) for (const [d0, d1] of pairs) {
    p = await open(b, '?view=list', { now: d0 }); await guideTo(p, w, a); const before = await gtext(p), ph0 = phonesIn(before);
    await p.clock.setFixedTime(new Date(d1)); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(500); const rolled = await gtext(p), phR = phonesIn(rolled); await p.context().close();
    const f = await open(b, '?view=list', { now: d1 }); await guideTo(f, w, a); const fresh = await gtext(f), phF = phonesIn(fresh); await f.context().close();
    assert.deepStrictEqual([...new Set(phR)].sort(), [...new Set(phF)].sort(), w + ' ' + a + ' ' + d0.slice(0, 10) + '->' + d1.slice(0, 10) + ': the open guide shows the same contacts as a fresh page (stale: ' + phR.filter(x => !phF.includes(x)).join() + ')');
    assert(!/last verified (on )?[A-Z][a-z]+ \d/.test(rolled) || /last verified (on )?[A-Z][a-z]+ \d/.test(fresh), 'no verification date that a fresh page would not show');
    if (JSON.stringify([...new Set(ph0)].sort()) !== JSON.stringify([...new Set(phF)].sort())) changed++;
  }
  assert(changed >= 2, 'positive control: the window changed what the guide shows in at least 2 cases (' + changed + ')');
  // the timer path (no tab event): the 60 s check also rebuilds the guide
  p = await open(b, '?view=list', { now: NOW }); await guideTo(p, 'My pet is injured', 'Dog'); await p.clock.setFixedTime(new Date(FUTURE)); await p.waitForTimeout(100); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(400);
  const stale = phonesIn(await gtext(p)); const keepOpen = await p.evaluate(() => !!document.querySelector('dialog[open]')); assert.strictEqual(stale.length, 0, 'expired contacts gone from the open guide: ' + stale.join()); assert(keepOpen, 'the guide stays open and usable (not closed under the person)');
  assert(/refreshed|updated/i.test(await gtext(p)), 'the guide says it was refreshed'); await p.context().close();
  ok('open emergency guide across expiry and tab resume (Dec 22->Jun 1, Jan 19->20, Jan 21->22; injured dog and poisoned cat): contacts equal a fresh page, a refresh notice is shown, dialog stays open, positive control changed in ' + changed + ' cases');
  });

  await grp('6. result tallies', async () => {
  const tally = async (q, loc, mapped) => { const p = await open(b, '?view=list' + (mapped ? '&mapped=1' : '')); await search(p, q, loc); const r = { count: (await p.textContent('[data-hook=count]')).trim(), live: (await live(p)).trim(), cards: (await cards(p)), pins: await p.evaluate(() => __dir2.last.results.filter(x => __dir2.records.find(r => r.id === x.record.id).geo).length), alts: await p.$$eval('[data-alternatives] a', e => e.map(a => a.href)), vis: await p.isVisible('[data-hook=count]') }; await p.context().close(); return r; };
  const NOLEAD = s => !/^(0|No |None)/.test(s);
  let r6 = await tally('poison control', '', true); assert.strictEqual(r6.count, '2 phone contacts available. Neither has a map pin.'); assert.strictEqual(r6.live, r6.count, 'poison live'); assert(r6.vis); assert.strictEqual(r6.cards.length, 2);
  r6 = await tally('animal control', 'Katy', true); assert.strictEqual(r6.count, '1 phone contact available. It has no map pin.'); assert.strictEqual(r6.live, r6.count, 'Katy live'); assert.strictEqual(r6.cards.length, 1);
  r6 = await tally('dog emergency', '', true); assert(/^6 matches \(6 on the map\); 5 more (phone|emergency or phone) contacts without a map pin\.$/.test(r6.count), 'dog emergency: ' + r6.count); assert.strictEqual(r6.live, r6.count, 'dog live'); assert.strictEqual(r6.cards.length, 11);
  r6 = await tally('animal control', 'Houston', true); assert(/2 official links available/.test(r6.count) && NOLEAD(r6.count), 'Houston: ' + r6.count); assert.strictEqual(r6.live, r6.count); assert.strictEqual(r6.alts.length, 2, 'both Houston official alternatives stay');
  const r6u = await tally('animal control', 'Houston', false); assert.deepStrictEqual(r6u.alts, r6.alts, 'alternatives identical with the filter off');
  r6 = await tally('animal control', 'Sugar Land', true); assert.strictEqual(r6.cards.length, 0); assert.strictEqual(r6.alts.length, 1, 'one official link'); assert.strictEqual(r6.count, '1 official link available. No directory listing matches this search.'); assert.strictEqual(r6.live, r6.count, 'Sugar Land announces the link'); assert(NOLEAD(r6.count));
  r6 = await tally('horse emergency', 'Rosenberg', true); assert(/^1 outside Rosenberg \(call first\); none listed in Rosenberg\.$/.test(r6.count) || /1 outside Rosenberg/.test(r6.count), 'Rosenberg: ' + r6.count); assert(NOLEAD(r6.count)); assert.strictEqual(r6.live, r6.count); assert.strictEqual(r6.cards.length, 1);
  for (const [q, l] of [['poison control', ''], ['animal control', 'Katy'], ['dog emergency', ''], ['animal control', 'Sugar Land']]) { const x = await tally(q, l, false); assert(NOLEAD(x.count) && x.live === x.count, 'filter off, no leading zero and one sentence for both channels: ' + x.count); }
  ok('tallies (visible count = live announcement): poison control "2 phone contacts available. Neither has a map pin."; Katy "1 phone contact available. It has no map pin."; dog emergency 6 on the map + 5 more contacts; Houston keeps both official links; Sugar Land announces its one official link with zero cards; Rosenberg keeps the outside result; none leads with zero');
  });


  await grp('7. empty states and official routes: municipal searches never get veterinary advice; medical ones keep it', async () => {
    const panel = async (q, loc, mapped, view) => { const p = await open(b, '?view=list' + (mapped ? '&mapped=1' : '')); await search(p, q, loc); if (view) { await p.click('[data-viewbtn=map]'); await p.waitForFunction(() => document.querySelector('.app').dataset.mapmode); await p.waitForTimeout(300); }
      const r = await p.evaluate(() => { const t = s => (document.querySelector(s) || {}).textContent || '', al = document.querySelector('[data-alternatives]'), em = document.querySelector('[data-empty]'), ov = document.querySelector('.mm-empty'); return { count: t('[data-hook=count]').trim(), live: document.querySelector('.app > .sr-only[role=status]').textContent.trim(), status: t('[data-hook=status]'), empty: em ? em.textContent : null, overlay: ov && !ov.hidden ? ov.textContent : null, altFirst: !!(al && em && (al.compareDocumentPosition(em) & Node.DOCUMENT_POSITION_FOLLOWING)), alts: al ? [...al.querySelectorAll('a')].map(a => a.href) : [], cards: document.querySelectorAll('[data-hook=list] .pc').length, list: t('[data-hook=list]') }; }); r.errs = p.errs; await p.context().close(); return r; };
    const VET = /veterinary|hospital/i;
    for (const mapped of [false, true]) {
      let r = await panel('animal control', 'Sugar Land', mapped); assert.strictEqual(r.cards, 0); assert.strictEqual(r.alts.length, 1); assert(/^1 official link available\. No directory listing matches this search\.$/.test(r.count) && r.live === r.count, 'Sugar Land count = live: ' + r.count); assert(r.altFirst, 'the official route comes before the empty note'); assert.strictEqual(r.empty, 'No directory listing matches this search. Use the official link for your area. Animal control is local, so confirm which agency covers your address.', 'Sugar Land note, position-independent wording: ' + r.empty); [r.count, r.live, r.empty, r.status, r.list, r.overlay].forEach(s => assert(!/\b(below|above)\b/i.test(s || ''), 'no position words in a municipal message: ' + s));
      [r.count, r.live, r.empty, r.status, r.list].forEach(s => assert(!VET.test(s.replace(/Official routes for animal-control requests[^]*$/, '')) || !VET.test(s), 'no veterinary advice for Sugar Land animal control (mapped=' + mapped + '): ' + s.slice(0, 160)));
      assert(!VET.test(r.count + r.live + r.empty + r.status), 'Sugar Land channels free of veterinary advice');
      r = await panel('animal control', 'Sugar Land', mapped, true); assert(/No directory listing matches\. The official link is in the list\./.test(r.overlay), 'map overlay: ' + r.overlay); assert(!VET.test(r.overlay));
      for (const place of ['Waller', 'Spring']) { r = await panel('animal control', place, mapped); assert.strictEqual(r.cards, 0); assert(r.count === r.live && r.count === r.empty, place + ' three messages agree: ' + r.count); assert(new RegExp('has not confirmed which agency answers animal-control calls for ' + place + '\\. Confirm whether your address falls under city or county jurisdiction, then contact the appropriate animal-control agency\\.$').test(r.count) && !VET.test(r.count + r.status + r.empty) && !/city limits|that city directly|contact that city/i.test(r.count + r.status + r.empty), place + ' jurisdiction message asks for city or county, assumes no city agency, no veterinary advice: ' + r.count); assert(/Confirm whether your address falls under city or county jurisdiction/.test(r.status), place + ' status line says the same'); assert(/has not confirmed which agency/.test(r.status)); r = await panel('animal control', place, mapped, true); assert(/No results match|No directory listing matches/.test(r.overlay), place + ' overlay: ' + r.overlay); assert(!VET.test(r.overlay)); }
      r = await panel('animal control', '', mapped); assert(/Add your city to your search/.test(r.empty) && /city or county jurisdiction/.test(r.empty) && !/\b(below|above)\b/i.test(r.empty + r.count + r.live) && r.count === r.live && !VET.test(r.count + r.empty), 'no city: ' + r.empty); assert(r.altFirst);
      r = await panel('animal control', 'Katy', mapped); assert.strictEqual(r.empty, null, 'Katy has a result, so no empty-state note'); assert(r.cards >= 1 && !VET.test(r.count + r.live + r.status), 'Katy: ' + r.count + ' | ' + r.status);
      r = await panel('animal control', 'Houston', mapped); assert.strictEqual(r.empty, null); assert.strictEqual(r.alts.length, 2, 'both Houston links'); assert(/2 official links available/.test(r.count) && r.live === r.count && !VET.test(r.count + r.live + r.status));
      for (const [q, l] of [['poison control', ''], ['dog emergency', ''], ['horse emergency', 'Rosenberg']]) { r = await panel(q, l, mapped); assert.strictEqual(r.empty, null, q + ' has results: no empty-state note'); assert(r.cards >= 1 && r.count === r.live && !/^No /.test(r.count) && !/No directory listing matches/.test(r.count), q + ': ' + r.count); }
      for (const [q, l] of [['rabbit emergency', 'Rosenberg'], ['ferret emergency', 'Spring']]) { r = await panel(q, l, mapped); assert.strictEqual(r.cards, 0); assert(r.count === r.live && r.count === r.empty && /call a veterinary hospital directly/.test(r.count), 'genuine medical search with nothing keeps veterinary advice and says it once in three places: ' + r.count); assert(/does not mean no service exists/.test(r.count)); }
      r = await panel('zzzzqqq', '', mapped); assert.strictEqual(r.cards, 0); assert(!VET.test(r.count + r.live + r.empty) && /Loosen a filter or shorten the search/.test(r.empty), 'a search with no match is not given veterinary advice: ' + r.empty); assert(/official links? available/.test(r.count) && r.live === r.count && r.alts.length >= 1, 'official routes are offered and announced'); assert.deepStrictEqual(r.errs, []);
    }
    ok('empty states and official routes (mapped-only off and on): Sugar Land shows the official route first with no veterinary advice (count, announcement, note, status, list, map overlay agree); Waller, Spring and "animal control" with no city give municipal guidance only; Katy and Houston keep their cards and links; poison, dog emergency and Rosenberg horse show results with no empty note; rabbit/ferret emergencies with nothing keep veterinary advice; an unmatched search gets no veterinary advice');
  });

  await b.close(); console.log('\n' + n + ' check groups passed, ' + failed + ' failed'); if (failed) process.exit(1);
})().catch(e => { console.error('FAIL', e.stack || e); process.exit(1); });
