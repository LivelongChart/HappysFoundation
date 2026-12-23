/* T-077 independent QA defects: municipal routing, expired safety information, cache invalidation, ranking, static fallback.
   node tests/public-site/directory-qa-fixes.cjs   (no browser, no network; the clock is simulated in Houston time) */
const assert = require('assert'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const E = require(path.join(root, 'resource-engine.js')), data = JSON.parse(fs.readFileSync(path.join(root, 'data/resource-directory.json'), 'utf8')).records, RealDate = Date;
const fresh = () => JSON.parse(JSON.stringify(data));
function at(iso, fn) { const t = new RealDate(iso).getTime(); global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; try { return fn(); } finally { global.Date = RealDate; } }
const DAY = d => d + 'T18:00:00Z'; /* noon-ish in Houston */
const run = (iso, q, o, recs) => at(DAY(iso), () => E.search(E.build(recs || fresh(), {}), Object.assign({ query: q }, o || {})));
const names = r => r.results.map(x => x.record.name), alts = r => r.alternatives.map(a => a.label + ' ' + a.href).join(' | ');
let n = 0; const ok = m => { n++; console.log('ok ' + n + ' - ' + m); };
const gated = data.filter(r => r.emergency_gate), byId = id => data.find(r => r.id === id);

// ---------- 1. municipal animal control
{
  const houston = run('2026-12-22', 'animal control Houston'), sl = run('2026-12-22', 'animal control Sugar Land'), rich = run('2026-12-22', 'animal control Richmond'), katy = run('2026-12-22', 'animal control Katy'), ros = run('2026-12-22', 'animal control Rosenberg');
  [houston, sl, rich, katy, ros].forEach(r => { assert.strictEqual(r.route, 'municipal'); assert(!r.nearby, 'no outside-place suggestions'); assert(!/poison|litter control/i.test(names(r).join() + alts(r)), 'no poison helpline or Texas Litter Control'); assert.deepStrictEqual(r.unconfirmed, []); });
  assert(!names(houston).includes('Texas Litter Control') && /houstontx\.gov\/barc\/enforcement-info/.test(alts(houston)) && /inside the City of Houston limits/.test(alts(houston)) && names(houston).every(x => /BARC/.test(x)));
  assert(/sugarlandtx\.gov\/1590\/Sugar-Land-311/.test(alts(sl)) && /281-275-2900/.test(alts(sl)) && /not a 24-hour animal dispatch line/.test(alts(sl)) && names(sl).every(x => /Sugar Land/.test(x)));
  assert.deepStrictEqual(names(rich), []); assert.deepStrictEqual(rich.alternatives, []); assert(rich.notes.includes('municipal-unconfirmed'), 'Richmond: abstain and ask for jurisdiction confirmation');
  assert.deepStrictEqual(names(katy), ['City of Katy Animal Control / Animal Shelter']); assert.deepStrictEqual(names(ros), ['Rosenberg Animal Control & Shelter']);
  ['animal control Richmond TX 77406', 'Richmond animal control', 'dog catcher richmond', 'animal control Fulshear', 'animal control Needville'].forEach(q => { const r = run('2026-12-22', q); assert.deepStrictEqual(r.results.filter(x => !/Richmond|Fulshear|Needville/i.test(x.record.name)), [], q); assert(r.alternatives.length === 0 && (r.notes.includes('municipal-unconfirmed') || r.results.length), q); });
  const bare = run('2026-12-22', 'animal control'); assert.deepStrictEqual(names(bare), []); assert(bare.notes.includes('municipal-place-needed') && bare.alternatives.length > 0, 'no place: ask for one, no city list, no poison');
  ['harris county animal control', 'fort bend county animal control'].forEach(q => { const r = run('2026-12-22', q); assert(names(r).every(x => /County/.test(x)) && !names(r).includes('ASPCA Poison Control')); });
  assert.deepStrictEqual(names(run('2026-12-22', 'harris county animal control')), ['Harris County Pets']); assert.deepStrictEqual(names(run('2026-12-22', 'fort bend county animal control')), ['Fort Bend County Animal Services']);
  // the other jurisdiction's agency is never offered
  assert(!names(houston).concat(names(sl), names(rich)).some(x => /Katy|Rosenberg|Baytown|League City|Fort Bend|Harris County/.test(x)), 'no out-of-jurisdiction agency');
  // switching places on one built index never carries anything over
  const built = at(DAY('2026-12-22'), () => E.build(fresh(), {})), seq = ['Houston', 'Sugar Land', 'Richmond', 'Katy', 'Houston'].map(p => at(DAY('2026-12-22'), () => E.search(built, { query: 'animal control ' + p })));
  assert(/BARC/.test(names(seq[0]).join()) && !/BARC/.test(names(seq[1]).concat(names(seq[2])).join()) && seq[2].alternatives.length === 0 && /Katy/.test(names(seq[3]).join()) && !/Katy/.test(names(seq[4]).join()) && alts(seq[4]) === alts(seq[0]), 'Houston -> Sugar Land -> Richmond -> Katy -> Houston: nothing stale carries over');
  ok('municipal routing: Houston -> BARC enforcement (311); Sugar Land -> city 311, non-emergency; Richmond, Fulshear, Needville and unknown places abstain; Katy and Rosenberg keep their city listing; no poison, Texas Litter Control, nearby or other-jurisdiction results; no place -> asks for one; county queries only their county; switching places is clean');
}

// ---------- 2. expiry: nothing time-sensitive leaks once verification lapses
const KEYS = ['phones', 'hours', 'summary', 'intake_limits', 'fees_eligibility', 'referral_instructions', 'email', 'street_address', 'service_zips', 'geo'];
function leaks(rec) { const l = []; if ((rec.phones || []).length) l.push('phones'); KEYS.slice(1).forEach(k => { if (rec[k]) l.push(k); }); if (rec.is_24h) l.push('is_24h'); return l; }
function allSurfaces(iso, recs) { /* every route a user can take to a record: query, category, animal, ZIP, phone, name */
  const out = [], push = (label, r) => r.results.concat((r.nearby && r.nearby.results) || [], (r.unconfirmed || []).map(x => ({ record: x }))).forEach(x => out.push({ label, record: x.record })); const built = at(DAY(iso), () => E.build(recs || fresh(), {}));
  const S = (label, o) => push(label, at(DAY(iso), () => E.search(built, o)));
  ['poison', 'dog emergency', 'dog hit by car', 'urgent care', 'injured wildlife', 'injured bird Galveston', 'sea turtle', 'report cruelty', 'emergency vet', 'horse emergency', 'rabbit emergency', 'veterinary hospital'].forEach(q => S('q:' + q, { query: q }));
  ['emergency', 'urgent', 'poison', 'wildlife', 'reporting'].forEach(c => { S('cat:' + c, { categories: [c] }); S('cat+animal:' + c, { categories: [c], species: 'dog' }); S('cat+zip:' + c, { categories: [c], zip: '77433' }); });
  ['', 'ASPCA', 'Pet Poison Helpline', 'Friends of Texas Wildlife', 'UrgentVet', 'UrgentVet Katy', 'VEG Houston', 'Sunset Animal Hospital', 'Houston SPCA Wildlife Center', 'Texas sea turtle stranding hotline'].forEach(q => S('name:' + q, { query: q }));
  gated.forEach(g => (g.phones || []).forEach(p => S('phone:' + p.number, { query: p.number })));
  ['77433', '77494', '77471', '77002'].forEach(z => S('zip:' + z, { query: 'emergency', zip: z }));
  return out;
}
{
  const gatedIds = new Set(gated.map(g => g.id)); let checked = 0;
  [['2027-01-20', 18], ['2027-01-21', 0], ['2027-01-22', 30]].forEach(([iso]) => at(DAY(iso), () => {
    const recs = fresh(), stale = new Set(E.gate(recs, {}).ok.filter(r => r.emergency_stale).map(r => r.id));
    allSurfaces(iso, recs).forEach(s => { if (!gatedIds.has(s.record.id)) return; const live = !stale.has(s.record.id); if (live) return; checked++; assert.deepStrictEqual(leaks(s.record), [], iso + ' ' + s.label + ' leaks from ' + s.record.id); assert(s.record.emergency_stale, 'marked stale'); });
  }));
  assert(checked > 0, 'some stale records were reachable and clean');
  ok('expired records: on 2027-01-20, -21 and -22 every reachable stale record (queries, categories, animal, ZIP, phone, name) has no phone, hours, summary, address, email, ZIP coverage or 24-hour claim (' + checked + ' sightings checked)');
  const ids = (iso, q, o) => names(run(iso, q, o));
  assert.deepStrictEqual(ids('2026-12-22', 'poison').slice(0, 2).sort(), ['ASPCA Poison Control', 'Pet Poison Helpline'], 'Dec 22 poison: the two helplines come first'); assert.deepStrictEqual(ids('2026-12-22', '', { categories: ['poison'] }).sort(), ['ASPCA Poison Control', 'Pet Poison Helpline']);
  assert.deepStrictEqual(ids('2027-01-22', 'poison'), []); assert.deepStrictEqual(ids('2027-01-22', '', { categories: ['poison'] }), []); assert.deepStrictEqual(ids('2027-01-22', '', { categories: ['urgent'] }), []); assert.deepStrictEqual(ids('2027-01-22', '', { categories: ['wildlife'] }), []); assert.deepStrictEqual(ids('2027-01-22', '', { categories: ['reporting'] }), []);
  assert.deepStrictEqual(ids('2027-01-22', 'urgent care'), []); assert.deepStrictEqual(ids('2027-01-22', 'dog emergency'), []); assert(run('2027-01-22', 'poison').notes.includes('stale-contact-withheld'));
  assert.deepStrictEqual(names(run('2027-01-22', 'ASPCA')), [], 'a partial name is not an organization-name search'); assert.deepStrictEqual(names(run('2027-01-22', 'wildlife')), []); const aspca = run('2027-01-22', 'ASPCA Poison Control'); assert.deepStrictEqual(names(aspca), ['ASPCA Poison Control']); assert.deepStrictEqual(leaks(aspca.results[0].record), []); assert(!/24\/7|888-426|consultation fee/i.test(JSON.stringify(aspca.results[0].record)), 'no helpline summary or phone');
  assert.deepStrictEqual(names(run('2027-01-22', 'Pet Poison Helpline')), ['Pet Poison Helpline']); assert.strictEqual(run('2027-01-22', 'Pet Poison Helpline').route, 'no-exact-emergency', 'a stale helpline typed by name is not an emergency route');
  assert.deepStrictEqual(names(run('2027-01-22', '', { zip: '77433', categories: ['emergency'] })), []);
  assert.deepStrictEqual(names(run('2027-01-22', '888-426-4435')), [], 'phone search finds no stale number');
  ok('expired routes: poison, urgent care, wildlife, reporting and emergency searches and category filters return nothing; a stale organization is found only by its name and shows no phone or 24/7 text; phone and ZIP paths are closed');
}

// ---------- 3. date boundaries, missing dates, manual holds
{
  const hosp = 'GH-sunset-animal-hospital-L1', pois = 'NEW-aspca-animal-poison-control-center', has = (iso, id, q, o) => run(iso, q, o).results.some(x => x.record.id === id && !x.record.emergency_stale);
  assert(has('2027-01-19', hosp, 'dog emergency'), 'Jan 19 hospital still current'); assert(!has('2027-01-20', hosp, 'dog emergency'), 'Jan 20 hospital lapsed'); assert(run('2027-01-20', '', { categories: ['poison'] }).results.length === 2, 'Jan 20 poison still current'); assert.deepStrictEqual(names(run('2027-01-20', 'poison')).slice(0, 2).sort(), ['ASPCA Poison Control', 'Pet Poison Helpline']);
  assert(has('2027-01-21', pois, 'poison')); assert(!has('2027-01-22', pois, 'poison'), 'Jan 22 poison lapsed');
  const edge = (iso, id) => at(iso, () => E.build(fresh(), {})).items.find(x => x.r.id === id).r.emergency_stale === true;
  assert(!edge('2027-01-20T05:59:00Z', hosp) && edge('2027-01-20T06:00:00Z', hosp), 'rollover at Houston midnight (CST = UTC-6), not UTC midnight'); assert(!edge('2027-01-22T05:59:00Z', pois) && edge('2027-01-22T06:00:00Z', pois));
  
  const mk = (id, f) => { const rr = fresh(); f(rr.find(r => r.id === id)); return rr; };
  [['missing expiry', r => delete r.emergency_expires], ['missing verified date', r => delete r.emergency_verified_on], ['malformed date', r => { r.emergency_expires = '2027-02-30'; }], ['gate off', r => { r.emergency_gate = false; }], ['future verified date', r => { r.emergency_verified_on = '2027-03-01'; }], ['manual hold', r => { r.emergency_withheld = true; }]].forEach(([label, f]) => {
    const rr = mk(hosp, f), res = run('2026-12-22', 'dog emergency', {}, rr), hit = res.results.find(x => x.record.id === hosp);
    assert(!hit || hit.record.emergency_stale || hit.record.emergency_withheld, label + ': not a live route'); assert(!hit || leaks(hit.record).length === 0, label + ': nothing leaks');
    const byName = run('2026-12-22', 'Sunset Animal Hospital', {}, rr); byName.results.filter(x => x.record.id === hosp).forEach(x => assert.deepStrictEqual(leaks(x.record), [], label + ' name search'));
  });
  const held = run('2026-12-22', 'Sunset Animal Hospital', {}, mk(hosp, r => { r.emergency_withheld = true; })); assert(held.results.filter(x => x.record.id === hosp).every(x => !x.record.phones.length));
  ok('verification boundaries: Jan 19 -> 20 (hospitals) and Jan 21 -> 22 (helplines, wildlife, urgent care) flip at Houston midnight, not UTC; missing, malformed, future and ungated dates and manual holds fail closed with nothing leaking');
}

// ---------- 4. cache: same input array across days and a build held across midnight
{
  const recs = fresh(); const dec = at(DAY('2026-12-22'), () => E.search(recs, { categories: ['poison'] })), jan = at(DAY('2027-01-22'), () => E.search(recs, { categories: ['poison'] }));
  assert.strictEqual(dec.results.length, 2); assert.strictEqual(jan.results.length, 0, 'same array, next verification window: rebuilt');
  const back = at(DAY('2026-12-22'), () => E.search(recs, { categories: ['poison'] })); assert.strictEqual(back.results.length, 2, 'cache never serves another day');
  const b1 = at(DAY('2026-12-22'), () => E.build(recs, {})), b2 = at(DAY('2026-12-22'), () => E.build(recs, {})); assert.strictEqual(b1, b2, 'same-day builds are still cached');
  const held = at('2027-01-19T20:00:00Z', () => E.build(fresh(), {})); const before = at('2027-01-19T20:00:00Z', () => E.search(held, { query: 'dog emergency' })), after = at('2027-01-20T07:00:00Z', () => E.search(held, { query: 'dog emergency' }));
  assert(before.results.length > 10 && after.results.length === 0 && after.notes.includes('stale-contact-withheld'), 'a build kept across midnight is rebuilt by search');
  assert.strictEqual(typeof E.houstonDay, 'function'); assert.strictEqual(at('2027-01-20T05:00:00Z', () => E.houstonDay()), '2027-01-19'); assert.strictEqual(at('2027-01-20T06:00:00Z', () => E.houstonDay()), '2027-01-20');
  ok('cache invalidation: a cached build is valid only for its Houston day; the same records array gives different answers Dec 22 / Jan 22 / Dec 22; a build held across midnight is rebuilt; rollover at 06:00 UTC (CST)');
}

// ---------- 5. preserved safeguards
{
  const s = (q, o) => run('2026-12-22', q, o);
  assert.strictEqual(s('', { categories: ['poison'] }).results.length, 2); assert.deepStrictEqual(names(s('poison')).slice(0, 2).sort(), ['ASPCA Poison Control', 'Pet Poison Helpline']); const hz = s('horse near Rosenberg'); assert(hz.nearby && hz.nearby.results.some(x => /Waller/.test(x.record.name)) && !hz.results.length, 'Rosenberg horse: Waller offered outside, labelled'); assert(!/Katy|Rosenberg Animal/.test(names(hz).join()));
  assert.strictEqual(s('rabbit emergency').results.length, 0); assert.strictEqual(s('ferret emergency').results.length, 0); const dl = s('dog emergency Dallas'); assert(dl.results.length === 0 && dl.outOfArea);
  const hosp = s('dog hit by car').results; assert(hosp.length >= 10 && hosp.every(x => E.serviceKind(x.record) !== 'urgent_care' && !x.record.information_only), 'urgent care and information-only never in an emergency route');
  const pel = s('injured pelican Galveston'); assert.strictEqual(pel.route, 'wild-bird'); assert(pel.results.every(x => x.record.category_tags.indexOf('wildlife_rehab') > -1), 'wild-bird route is wildlife listings only');
  const z = s('dog emergency', { zip: '77471' }); assert(z.notes.includes('emergency-zip') && !z.notes.includes('zip-proximity') && z.results.length > 5, 'ZIP is relaxed for emergencies and flagged as regional');
  ok('preserved: Dec 22 poison (2 helplines first), Rosenberg horse -> Waller outside town, rabbit/ferret emergency abstain, Dallas abstains, urgent care and information-only never in emergency routes, pelican = wildlife listings only, emergency ZIP labelled regional');
}

// ---------- 6. ranking: suitability before distance, raw distance, rounding only for display
{
  const rec = (id, lat, lon, extra) => Object.assign({ id, name: id, org_type: 'private_provider', website: 'https://example.org/' + id, category_tags: ['emergency_vet_24h'], species: ['dog', 'cat'], last_checked: '2026-12-20', release: { status: 'approved_public', independent_review: { reviewer: 't', date: '2026-12-21' } }, phones: [{ number: '713-555-0100' }], limitations: 'Call first.', city: 'Houston', is_24h: true, emergency_gate: true, emergency_verified_on: '2026-12-22', emergency_expires: '2027-01-19', geo: { lat, lon, precision: 'street', source: 'address_geocoded', reviewed_on: '2026-12-22', navigation: false }, service_zips: [] }, extra || {});
  const near = { lat: 29.76, lon: -95.37 };
  const a = rec('a-near-dog-only', 29.7601, -95.37, { species: ['cat'] }), b = rec('b-far-dog', 29.80, -95.37), c = rec('c-tie-1', 29.7800004, -95.37), d2 = rec('d-tie-2', 29.7800001, -95.37);
  const r = at(DAY('2026-12-22'), () => E.search(E.build([c, d2, b, a], {}), { query: 'dog hospital', species: 'dog', near }));
  const order = r.results.map(x => x.record.id);
  assert(order.indexOf('b-far-dog') < order.indexOf('a-near-dog-only') || !order.includes('a-near-dog-only'), 'a listing that does not name the animal never outranks one that does, however near');
  const tie = at(DAY('2026-12-22'), () => E.search(E.build([c, d2], {}), { query: 'dog', species: 'dog', near })).results; assert.strictEqual(tie[0].record.id, 'd-tie-2', 'equal rounded distance: raw distance decides'); assert.strictEqual(tie[0].miles, tie[1].miles, 'displayed distances are equal (rounded to 0.1 mi)'); assert(tie[0].milesRaw < tie[1].milesRaw);
  ok('ranking: eligibility and named animal before distance; raw straight-line miles decide within equal suitability; miles are rounded only for display');
}
console.log('\n' + n + ' check groups passed');
