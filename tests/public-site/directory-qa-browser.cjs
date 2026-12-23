/* T-077 browser checks on /animal-resources: no-JavaScript fallback, rendered cards after expiry, Houston-midnight rollover and tab resume, municipal and safety messages.
   node tests/public-site/directory-qa-browser.cjs <playwright path>   (local preview server on port 4173) */
const assert = require('assert'), path = require('path'), { chromium } = require(path.resolve(process.argv[2])), origin = 'http://127.0.0.1:4173', URL = origin + '/animal-resources.html';
let n = 0; const ok = m => { n++; console.log('ok ' + n + ' - ' + m); };
const ready = p => p.waitForSelector('[data-engine-ready]', { timeout: 15000 });
const setQ = async (p, q) => { await p.fill('[data-resource-search]', q); await p.waitForTimeout(150); };
const cardNames = p => p.$$eval('[data-resource-list] [data-resource-entry] h3', e => e.map(x => x.textContent));
const status = p => p.textContent('[data-resource-status]');
(async () => {
  const b = await chromium.launch(); let ctx, p;
  // 1. static HTML with scripts disabled
  ctx = await b.newContext({ javaScriptEnabled: false }); p = await ctx.newPage(); await p.goto(URL);
  const st = await p.evaluate(() => { const arts = [...document.querySelectorAll('[data-resource-entry]')], txt = document.body.innerText; const gatedNames = ['Animal ER of Northwest Houston', 'ASPCA Poison Control', 'Pet Poison Helpline', 'Friends of Texas Wildlife', 'UrgentVet Katy', 'Texas sea turtle stranding hotline', 'Sunset Animal Hospital', 'Harris County Animal Cruelty Taskforce online report form (927PAWS)']; const g = arts.filter(a => gatedNames.some(n => a.querySelector('h3').textContent.indexOf(n) === 0)); return { total: arts.length, gated: g.length, html: g.map(a => a.innerHTML).join(' '), text: g.map(a => a.innerText).join(' '), noscript: document.querySelector('noscript') ? document.querySelector('noscript').textContent : '', body: txt }; });
  assert(st.gated >= 8 && st.total > 100); assert(!/tel:|\b\d{3}-\d{3}-\d{4}\b/.test(st.html), 'no phone number in gated static articles'); assert(!/24 hours|24\/7|24-hour|last verified|Hours as published|open now|Emergency status|\bDecember \d+, 2026\b/i.test(st.text), 'no hours, 24/7, status or date in gated static articles: ' + (st.text.match(/.{30}(24 hours|24\/7|24-hour|last verified|Hours as published|Emergency status|December \d+, 2026).{20}/i) || [''])[0]);
  assert(/call 911/i.test(st.text) && /official website/i.test(st.text)); await ctx.close();
  const raw = await (await fetch(URL)).text(); const noscript = raw.match(/<noscript>[\s\S]*?<\/noscript>/)[0]; assert(!/\b(20\d\d)\b|verified/.test(noscript), 'noscript carries no date or verification claim'); assert(/call 911/i.test(noscript));
  ok('no-JavaScript HTML: gated listings show name, area, animals named and the official link only; no phone, hours, 24/7, status or date; noscript is date-free and says to call 911 if a person is in danger');

  // 2. rendered page: live on Dec 22, withheld on Jan 22 (browser clock), including cards, details and links
  const open = async iso => { const c = await b.newContext({ viewport: { width: 1280, height: 900 } }); const pg = await c.newPage(); await pg.clock.install({ time: new Date(iso) }); await pg.goto(URL); await ready(pg); return pg; };
  p = await open('2026-12-22T18:00:00Z'); await setQ(p, 'poison'); assert((await cardNames(p)).slice(0, 2).sort().join() === 'ASPCA Poison Control,Pet Poison Helpline'); assert(/888-426-4435|Call/.test(await p.textContent('[data-resource-list]'))); await p.context().close();
  p = await open('2027-01-22T18:00:00Z');
  for (const q of ['poison', 'urgent care', 'injured wildlife', 'dog emergency']) { await setQ(p, q); assert.deepStrictEqual(await cardNames(p), [], q + ' Jan 22: no cards'); assert(/not shown as a recommended route/.test(await status(p)), q); }
  for (const f of ['poison', 'urgent', 'wildlife', 'reporting']) { await p.click('[data-resource-filter="all"]').catch(() => {}); await setQ(p, ''); const chip = await p.$('[data-resource-filter="' + f + '"]'); if (chip) { await chip.click(); await p.waitForTimeout(100); assert.deepStrictEqual(await cardNames(p), [], 'category ' + f); await chip.click(); } }
  await setQ(p, 'ASPCA'); assert.deepStrictEqual(await cardNames(p), [], 'partial name: nothing'); await setQ(p, 'ASPCA Poison Control'); assert.deepStrictEqual(await cardNames(p), ['ASPCA Poison Control']); const html = await p.innerHTML('[data-resource-list]'); assert(!/tel:|888-426|24\/7|consultation fee|Call 8/.test(html), 'stale card has no phone link or 24/7 text'); assert(/not been re-verified|not shown because/.test(html) && /Website/.test(html));
  await setQ(p, 'UrgentVet Katy'); assert.deepStrictEqual(await cardNames(p), ['UrgentVet Katy']); assert(!/tel:|281-407|Mon–Fri|urgent care for dogs|6920 South Fry/.test(await p.innerHTML('[data-resource-list]')), 'stale urgent care: no phone, hours, description or street address / directions'); assert(!(await p.$('[data-resource-list] a[href*="google.com/maps"]')), 'no Directions link'); await p.context().close();
  ok('rendered page: Dec 22 shows both helplines with phones; Jan 22 shows no card for poison, urgent, wildlife, reporting or dog-emergency searches or chips; a stale organization found by name shows its website only (no phone, 24/7, hours, address, Directions)');

  // 3. Houston-midnight rollover and tab resume while the page stays open
  ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); p = await ctx.newPage(); await p.clock.install({ time: new Date('2027-01-19T05:50:00Z') }); /* 23:50 Jan 18 in Houston */ await p.goto(URL); await ready(p);
  await setQ(p, 'Sunset Animal Hospital'); let h = await p.innerHTML('[data-resource-list]'); assert(/tel:/.test(h) && /24 hours/i.test(h), 'before midnight: live');
  await p.clock.runFor('02:00:00'); /* 01:50 Jan 19 Houston: still current through the whole of Jan 19 */ await p.waitForTimeout(100); h = await p.innerHTML('[data-resource-list]'); assert(/tel:/.test(h), 'Jan 19 still live');
  await p.clock.fastForward('24:00:00'); /* Jan 20 01:50 Houston */ await p.clock.runFor('00:01:10'); await p.waitForTimeout(150); h = await p.innerHTML('[data-resource-list]'); assert(!/tel:|24 hours/i.test(h) && /not been re-verified/.test(h), 'rolled over on its own: stale card with nothing time-sensitive');
  await ctx.close();
  ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); p = await ctx.newPage(); await p.clock.install({ time: new Date('2027-01-20T05:00:00Z') }); await p.goto(URL); await ready(p); await setQ(p, 'Sunset Animal Hospital'); assert(/tel:/.test(await p.innerHTML('[data-resource-list]')));
  await p.clock.setFixedTime(new Date('2027-01-20T07:00:00Z')); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(150); assert(!/tel:/.test(await p.innerHTML('[data-resource-list]')), 'tab resume after midnight redraws without the phone');
  await ctx.close();
  ok('open page: card with a phone at 23:50 on Jan 18 and Jan 19 stays live; after Houston midnight into Jan 20 it redraws itself without the phone; a tab resumed after midnight redraws too');

  // 4. messages: municipal, pelican, emergency ZIP
  p = await open('2026-12-22T18:00:00Z');
  await setQ(p, 'animal control Houston'); let s = await status(p); assert(/city limits of Houston/.test(s)); assert.deepStrictEqual(await cardNames(p), ['BARC Animal Shelter & Adoptions']); assert(await p.$('[data-resource-empty] a[href="https://houstontx.gov/barc/enforcement-info"]'), 'BARC enforcement link');
  await setQ(p, 'animal control Sugar Land'); assert(await p.$('[data-resource-empty] a[href="https://www.sugarlandtx.gov/1590/Sugar-Land-311"]')); assert(!(await p.$('[data-resource-empty] a[href*="enforcement-info"]')), 'Houston route gone after switching to Sugar Land'); assert(!/ASPCA|poison/i.test(await p.textContent('[data-resource-list]') + await p.textContent('[data-resource-empty]')));
  await setQ(p, 'animal control Richmond'); assert.deepStrictEqual(await cardNames(p), []); s = await status(p); assert(/has not confirmed which agency/.test(s)); assert(!/Outside Richmond/.test(await p.textContent('[data-resource-list]'))); assert(/confirm the city limits/.test(await p.textContent('[data-resource-empty]')));
  await setQ(p, 'animal control Katy'); assert.deepStrictEqual(await cardNames(p), ['City of Katy Animal Control / Animal Shelter']); await setQ(p, 'animal control Rosenberg'); assert.deepStrictEqual(await cardNames(p), ['Rosenberg Animal Control & Shelter']);
  await setQ(p, 'injured pelican Galveston'); s = await status(p); assert(/None of these listings confirms which bird species/.test(s) && /pelicans and gulls is not promised/.test(s));
  await setQ(p, 'dog emergency'); await p.fill('#resource-zip', '77471'); await p.waitForTimeout(200); s = await status(p); assert(/regional and are not ordered by distance from ZIP 77471/.test(s));
  ok('rendered messages: Houston/Sugar Land/Richmond/Katy/Rosenberg switch cleanly with the right links and text; pelican says seabird intake is not promised and no species is confirmed; emergency ZIP results are labelled regional, not distance-ordered');
  // 5. second round: filters and typing in either order; whole place names; Jan 22 wildlife
  p = await open('2026-12-22T18:00:00Z');
  const rendered = async () => (await p.textContent('[data-resource-list]')) + ' ' + (await p.textContent('[data-resource-empty]')) + ' ' + (await status(p));
  for (const chip of ['urgent', 'emergency', 'poison']) {
    await setQ(p, ''); const c = await p.$('[data-resource-filter="' + chip + '"]'); if (!c) continue;
    await c.click(); await setQ(p, 'animal control Richmond'); let t = await rendered(); assert.deepStrictEqual(await cardNames(p), [], 'chip first, then typed: ' + chip); assert(!/East End|Animal ER|ASPCA|Poison|Urgent ?Vet|Hospital/i.test(t), 'no clinic or helpline text (chip first) ' + chip + ': ' + t.slice(0, 200)); assert(/Clear the filters|filters were not used/i.test(t));
    await setQ(p, ''); await setQ(p, 'animal control Richmond'); await c.click(); t = await rendered(); assert.deepStrictEqual(await cardNames(p), [], 'typed first, then chip: ' + chip); assert(!/East End|Animal ER|ASPCA|Poison|Urgent ?Vet|Hospital/i.test(t), 'no clinic or helpline text (typed first) ' + chip); await c.click();
  }
  await setQ(p, 'animal control South Houston'); assert.deepStrictEqual(await cardNames(p), []); assert(!(await p.$('[data-resource-empty] a[href*="enforcement-info"]')), 'South Houston is not Houston BARC');
  await setQ(p, 'animal control Houston County'); assert.deepStrictEqual(await cardNames(p), []); assert(!/BARC/.test(await rendered()));
  await setQ(p, 'animal control Houston'); assert.deepStrictEqual(await cardNames(p), ['BARC Animal Shelter & Adoptions']);
  for (const q of ['animal control Spring', 'animal control Waller']) { for (const chip of [null, 'urgent']) { await setQ(p, ''); const c = chip && await p.$('[data-resource-filter="' + chip + '"]'); if (c) await c.click(); await setQ(p, q); assert.deepStrictEqual(await cardNames(p), [], q + ' ' + chip + ': no card'); assert(!/Spring Valley|Brookshire|Pattison|Pine Island/.test(await rendered()), q + ': no other place named as local'); if (c) await c.click(); } }
  await setQ(p, 'animal control Sugar Land'); assert.deepStrictEqual(await cardNames(p), [], 'Sugar Land: the official link, not an information-only card'); assert(await p.$('[data-resource-empty] a[href="https://www.sugarlandtx.gov/1590/Sugar-Land-311"]'), 'Sugar Land 311 link');
  await setQ(p, ''); await p.click('[data-resource-filter="information"]').catch(() => {}); const infoCards = await p.$$eval('[data-resource-list] [data-resource-entry]', e => e.length); assert(infoCards > 0, 'Information filter lists information-only pages'); assert(!/Omit 311|Do not suggest/i.test(await p.textContent('[data-resource-list]')), 'no editorial wording in rendered cards');
  await p.context().close();
  p = await open('2027-01-22T06:00:00Z');
  for (const q of ['wildlife', 'injured wildlife', 'wildlife rehab']) { await setQ(p, q); const names = await cardNames(p); assert(!names.some(x => /Friends of Texas Wildlife|Houston SPCA Wildlife Center/.test(x)), q + ': no expired wildlife card: ' + names); }
  await setQ(p, 'Friends of Texas Wildlife'); assert.deepStrictEqual(await cardNames(p), ['Friends of Texas Wildlife']); assert(!/tel:/.test(await p.innerHTML('[data-resource-list]')), 'website only');
  await p.context().close();
  ok('rendered: Richmond animal control under the urgent, emergency and poison chips in both interaction orders shows no clinic or helpline and says filters were not used; South Houston and Houston County never show Houston BARC; Jan 22 wildlife searches show no expired card and the full name shows website only');
  await b.close(); console.log('\n' + n + ' browser check groups passed');
})().catch(e => { console.error('FAIL', e.stack || e); process.exit(1); });
