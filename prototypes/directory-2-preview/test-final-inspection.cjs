/* Directory 2.0 map phase: final inspection across a battery of searches, with mapped-only off and on.
   Looks for contradictory or misleading messages, count text that disagrees with the cards on screen, position words in official-link messages,
   veterinary advice in municipal searches, malformed or unsafe links, and availability claims.
   Server: python3 scripts/serve-local.py --host 127.0.0.1 --port 4195   node prototypes/directory-2-preview/test-final-inspection.cjs <playwright path>
   ENGINE=firefox|webkit|chromium (default chromium). Offline: outside hosts are stubbed. Automated text and DOM checks only. */
const assert = require('assert'), fs = require('fs'), path = require('path'), PW = require(process.argv[2]), ENGINE = process.env.ENGINE || 'chromium';
const ROOT = path.join(__dirname, '../..'), U = q => 'http://127.0.0.1:4195/prototypes/directory-2-preview/index.html' + (q || '');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/resource-directory.json'), 'utf8')).records;
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const BATTERY = [['poison control', ''], ['dog emergency', ''], ['cat emergency', ''], ['horse emergency', 'Rosenberg'], ['rabbit emergency', 'Rosenberg'], ['ferret emergency', 'Spring'], ['dog emergency', 'Galveston'], ['animal control', ''], ['animal control', 'Katy'], ['animal control', 'Houston'], ['animal control', 'Sugar Land'], ['animal control', 'Waller'], ['animal control', 'Spring'], ['animal control', 'Pasadena'], ['animal control', 'Galveston'], ['animal control', 'Rosenberg'], ['injured bird', 'Galveston'], ['low-cost spay and neuter', ''], ['report animal cruelty', ''], ['urgent care for cats', 'Katy'], ['sea turtle', ''], ['wildlife rehabilitation', 'Magnolia'], ['zzzzqqq', ''], ['', ''], ['', '77494']];
const VET = /veterinary hospital/i, POS = /\b(below|above)\b/i;
let n = 0, failed = 0; const ok = m => { n++; console.log('ok ' + n + ' - ' + m); };
(async () => {
  let b; try { b = await PW[ENGINE].launch(ENGINE === 'chromium' ? { args: ARGS } : {}); } catch (e) { console.log('FAIL engine ' + ENGINE + ' could not launch, so NO checks ran: ' + String(e.message).split('\n')[0]); process.exit(2); }
  console.log('engine: ' + ENGINE); const problems = [], seen = { links: new Set(), tel: new Set() }; let panels = 0;
  for (const mapped of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await p.goto(U('?view=list' + (mapped ? '&mapped=1' : ''))); await p.waitForSelector('[data-ready]');
    for (const [q, loc] of BATTERY) {
      await p.fill('[data-hook=search]', q); await p.fill('[data-hook=loc]', loc); await p.press('[data-hook=search]', 'Enter'); await p.waitForTimeout(180); panels++;
      const r = await p.evaluate(() => {
        const t = s => ((document.querySelector(s) || {}).textContent || '').trim(), cards = [...document.querySelectorAll('[data-hook=list] .pc')], out = c => [...c.querySelectorAll('.badge')].some(x => /^Outside/.test(x.textContent));
        return { count: t('[data-hook=count]'), live: document.querySelector('.app > .sr-only[role=status]').textContent.trim(), status: t('[data-hook=status]'), empty: (document.querySelector('[data-empty]') || {}).textContent || '', list: t('[data-hook=list]'),
          local: cards.filter(c => !c.classList.contains('pc-nomap') && !out(c)).length, outside: cards.filter(c => !c.classList.contains('pc-nomap') && out(c)).length, nomap: cards.filter(c => c.classList.contains('pc-nomap')).length, alts: document.querySelectorAll('[data-alternatives] a').length, more: !!document.querySelector('[data-more]'), route: __dir2.last.route, filtered: !document.querySelector('[data-hook=count]').hidden,
          links: [...document.querySelectorAll('[data-hook=list] a[href]')].map(a => ({ href: a.getAttribute('href'), rel: a.rel, text: a.textContent.trim() })) };
      });
      const tag = '[' + (mapped ? 'mapped' : 'all') + '] "' + q + '" ' + loc + ': ', bad = m => problems.push(tag + m);
      const filtered = r.filtered; if (filtered) { if (r.count !== r.live) bad('count and live differ: ' + r.count + ' | ' + r.live); }
      const total = r.local + r.outside + r.nomap;
      if (total > 0 && /No directory listing matches/.test(r.count + r.live + r.empty)) bad('says nothing matches although cards are shown');
      if (total === 0 && filtered && r.alts === 0 && !/No directory listing matches/.test(r.count)) bad('no cards and no links but the count does not say so: ' + r.count);
      let m; if (filtered) {
        if ((m = r.count.match(/^(\d+) match(?:es)?\b/))) { const k = +m[1]; if (r.more ? k < r.local : k !== r.local) bad('count says ' + k + ' matches, ' + r.local + ' shown'); }
        if ((m = r.count.match(/(\d+) outside /))) { if (+m[1] !== r.outside) bad('count says ' + m[1] + ' outside, ' + r.outside + ' shown'); }
        if ((m = r.count.match(/(\d+) (?:more )?(?:phone|emergency or phone) contacts?/))) { if (+m[1] !== r.nomap) bad('count says ' + m[1] + ' contacts without a pin, ' + r.nomap + ' shown'); }
        if ((m = r.count.match(/(\d+) official links?/))) { if (+m[1] !== r.alts) bad('count says ' + m[1] + ' official links, ' + r.alts + ' shown'); } else if (r.alts && !/official link/.test(r.count) && total === 0) bad('official links shown but not announced: ' + r.count);
        if (/^0\b/.test(r.count)) bad('count leads with zero: ' + r.count);
      }
      if (r.route === 'municipal') { [r.count, r.live, r.empty].forEach(s => { if (POS.test(s)) bad('position word in municipal message: ' + s); if (VET.test(s)) bad('veterinary advice in a municipal message: ' + s); }); if (VET.test(r.status)) bad('veterinary advice in municipal status'); if (/city limits of the address and contact that city directly/.test(r.count + r.status + r.empty)) bad('old city-only wording'); }
      if (/\b(open now|currently open|guarantee[sd]?|will accept|dispatch(?!\.)|we will send)\b/i.test(r.list.replace(/[^.]*\bnot guaranteed[^.]*/ig, '').replace(/\b(is |are |does |do )?not [^.]{0,60}?(dispatch|guaranteed)[^.]*/ig, ''))) bad('availability or dispatch claim in the results: ' + (r.list.match(/.{30}\b(open now|currently open|guarantee[sd]?|will accept|dispatch)\b.{30}/i) || [''])[0]);
      r.links.forEach(l => { const h = l.href; if (/^tel:/.test(h)) { seen.tel.add(h); if (!/^tel:(\+1\d{10}|311)$/.test(h)) bad('malformed phone link ' + h); } else { seen.links.add(h); if (!/^https:\/\/[^\s/]+\.[^\s/]+/.test(h)) bad('link is not an absolute https URL: ' + h); if (!/noreferrer/.test(l.rel) || !/noopener/.test(l.rel)) bad('external link without noopener noreferrer: ' + h); if (/[?&](q|loc|zip)=/.test(h)) bad('link carries a search parameter: ' + h); } });
      if (r.status && /\b(below|above)\b/i.test(r.status) && r.route === 'municipal') bad('position word in municipal status');
    }
    if (errs.length) problems.push('page errors: ' + errs.join(' | ')); await ctx.close();
  }
  console.log('   inspected ' + panels + ' results panels, ' + seen.links.size + ' distinct outside links, ' + seen.tel.size + ' phone links');
  if (problems.length) { failed++; console.log('FAIL inspection:\n - ' + problems.slice(0, 25).join('\n - ')); } else ok('final inspection (' + ENGINE + '): ' + panels + ' panels across ' + BATTERY.length + ' searches, mapped-only off and on: count text equals the cards, links and announcement; no contradictory empty states; no veterinary advice or position words in municipal messages; no availability or dispatch claims; every outside link is absolute https with noopener noreferrer and no search parameter; phone links well formed; no page errors');
  // data-level link hygiene: every record website is an absolute https URL
  const bad = data.filter(r => r.website && !/^https:\/\/[^\s/]+\.[^\s/]+/.test(r.website)); const dup = data.map(r => r.id).filter((x, i, a) => a.indexOf(x) !== i);
  assert.deepStrictEqual(bad.map(r => r.id), [], 'records with a non-https website'); assert.deepStrictEqual(dup, [], 'duplicate ids'); assert.strictEqual(data.length, 141); ok('data: 141 unique records, every website is an absolute https URL');
  // local links in the prototype bar resolve
  const ctx = await b.newContext(), p = await ctx.newPage(); await p.goto(U('?view=list')); await p.waitForSelector('[data-ready]'); const hrefs = await p.$$eval('.proto-bar a', e => e.map(a => a.href)); for (const h of hrefs) { const res = await ctx.request.get(h); assert(res.ok(), 'prototype bar link works: ' + h + ' -> ' + res.status()); } await ctx.close(); ok('prototype bar links resolve (' + hrefs.length + ')');
  await b.close(); console.log('\n' + n + ' check groups passed, ' + failed + ' failed, expected 3'); if (failed || n !== 3) { console.log('FAIL: a group that does not run is not a pass'); process.exit(1); }
})().catch(e => { console.error('FAIL', e.stack || e); process.exit(1); });
