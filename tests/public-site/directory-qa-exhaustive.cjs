/* T-077 second-round QA: municipal intent beats every filter; whole place names beat partial matches; wildlife and every other stale record only by full name;
   every supported place x every service, animal and nearby combination; every verification state x every search path.  node tests/public-site/directory-qa-exhaustive.cjs */
const assert = require('assert'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const E = require(path.join(root, 'resource-engine.js')), data = JSON.parse(fs.readFileSync(path.join(root, 'data/resource-directory.json'), 'utf8')).records, RealDate = Date;
const fresh = () => JSON.parse(JSON.stringify(data));
function at(iso, fn) { const t = new RealDate(iso).getTime(); global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; try { return fn(); } finally { global.Date = RealDate; } }
const DAY = d => d + 'T18:00:00Z', fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
let n = 0; const ok = m => { n++; console.log('ok ' + n + ' - ' + m); };
const today = DAY('2026-12-22'), built = at(today, () => E.build(fresh(), {})), S = (q, o, b) => at(today, () => E.search(b || built, Object.assign({ query: q }, o || {})));
const names = r => r.results.map(x => x.record.name), allRecs = r => r.results.map(x => x.record).concat((r.nearby && r.nearby.results || []).map(x => x.record), (r.unconfirmed || []).map(x => x.record || x), (r.fallback || []).map(x => x.record || x));
const BAD_ALT = /poison|veterinar|hospital|urgent|clinic|litter|wildlife/i;

// ---- every supported place: cities, service cities, listed place words and the two counties with municipal listings
const places = new Set(built.facets.cities.map(fold)); data.forEach(r => { [r.city].concat(r.service_cities || []).forEach(c => c && places.add(fold(c))); });
['harris county', 'fort bend county', 'sugar land', 'richmond', 'rosenberg', 'katy', 'houston', 'pasadena', 'galveston', 'brookshire'].forEach(p => places.add(p));
const PL = [...places].filter(p => p && !/ county$/.test(p) || /^(harris|fort bend) county$/.test(p));
const categories = Object.keys(E.CATEGORY_GROUPS), species = built.facets.species;
const combos = [{}]; categories.forEach(c => combos.push({ categories: [c] })); combos.push({ categories: ['urgent', 'emergency', 'poison'] }); species.concat(['rabbit', 'ferret', 'exotic']).forEach(s => combos.push({ species: s })); combos.push({ zip: '77002' }, { zip: '77406' }, { county: 'Harris' }, { city: 'Katy' }, { categories: ['urgent'], species: 'dog', zip: '77433' }, { jurisdiction: 'private' });
const sig = r => JSON.stringify([r.route, names(r), r.alternatives.map(a => a.href), r.notes.filter(x => !/filters-ignored/.test(x))]);
let combosRun = 0;
PL.forEach(p => {
  const base = S('animal control ' + p); assert.strictEqual(base.route, 'municipal', p);
  combos.forEach(o => { combosRun++; const r = S('animal control ' + p, o), tag = p + ' ' + JSON.stringify(o);
    assert.strictEqual(sig(r), sig(base), 'municipal answer must not depend on filters: ' + tag);
    assert(!r.nearby && !(r.unconfirmed || []).length && !(r.fallback || []).length, 'no nearby, unconfirmed or fallback cards: ' + tag);
    r.alternatives.forEach(a => assert(!BAD_ALT.test(a.label), 'alternative is not a clinic, helpline or other service: ' + tag + ' ' + a.label));
    r.results.forEach(x => { const rec = x.record, muni = (rec.category_tags || []).some(t => ['animal_control', 'municipal_shelter', 'county_shelter'].includes(t)) || (rec.information_only && /animal (control|services|care|enforcement)/i.test(rec.name)); assert(muni, 'only municipal listings: ' + tag + ' ' + rec.name); assert(fold(rec.city) === p || (rec.service_cities || []).map(fold).includes(p) || fold(rec.name).includes(p), 'listing belongs to the place named: ' + tag + ' ' + rec.name); assert(!/poison|litter control/i.test(rec.name)); });
    if (Object.keys(o).length) assert(r.notes.includes('municipal-filters-ignored'), 'the reader is told the filters were not used: ' + tag);
    // opposite interaction order: the filters set first, then the words typed, is the same call
    assert.strictEqual(sig(S('animal control ' + p, Object.assign({}, o, { near: { lat: 29.76, lon: -95.37 } }))), sig(base), 'nearby coordinates do not change it: ' + tag);
  });
});
ok('municipal intent wins over filters: ' + PL.length + ' places x ' + combos.length + ' filter, animal, ZIP and nearby combinations (' + combosRun + ' searches): identical answer, no clinic, helpline, nearby or out-of-place listing, filters reported as unused');

// ---- the three reported cases, in both interaction orders, against the rendered intent
['urgent', 'emergency', 'poison', 'wildlife', 'shelter'].forEach(c => { const r = S('animal control Richmond', { categories: [c] }); assert.deepStrictEqual(names(r), []); assert(!r.nearby && r.alternatives.length === 0 && r.notes.includes('municipal-unconfirmed')); });
// same built index, filters on then off then on
const seqB = at(today, () => E.build(fresh(), {})); [{ categories: ['urgent'] }, {}, { categories: ['poison'], species: 'dog' }, {}, { categories: ['emergency'] }].forEach(o => { const r = S('animal control Richmond', o, seqB); assert.deepStrictEqual(allRecs(r), []); assert.deepStrictEqual(r.alternatives, []); });
ok('Richmond: no hospital, urgent-care clinic or poison helpline under any filter or interaction order');

// ---- whole place names first; geographic ambiguity audit
const must = (q, expect) => { const r = S(q); assert.strictEqual(r.route, 'municipal', q); assert.deepStrictEqual(names(r), expect, q); if (!expect.length) { assert.deepStrictEqual(r.alternatives, [], q); assert(r.notes.includes('municipal-unconfirmed'), q); } return r; };
must('animal control South Houston', []); must('animal control Houston County', []); must('animal control houston, tx', ['BARC Animal Shelter & Adoptions']); must('animal control Houston Texas', ['BARC Animal Shelter & Adoptions']); must('animal control near Houston 77002', ['BARC Animal Shelter & Adoptions']);
must('animal control North Houston', []); must('animal control West Houston', []); must('animal control East Houston', []); must('animal control Houston Heights', []); must('animal control New Houston', []);
must('animal control Harris County', ['Harris County Pets']); must('animal control Fort Bend County', ['Fort Bend County Animal Services']); must('animal control Waller County', []); must('animal control Brazoria County', []);
must('animal control Katy', ['City of Katy Animal Control / Animal Shelter']); must('animal control North Katy', []); must('animal control Rosenberg', ['Rosenberg Animal Control & Shelter']); must('animal control East Rosenberg', []); must('animal control Sugar Land Heights', []); must('animal control South Sugar Land', []); must('animal control Richmond Hill', []); must('animal control East Richmond', []);
const AMBIG = ['south', 'north', 'east', 'west', 'new', 'old', 'port', 'fort', 'lake', 'mount', 'san'], SUFFIX = ['county', 'heights', 'park', 'hill', 'beach', 'gardens', 'village', 'place', 'junction', 'springs'];
const real = new Set(PL.concat(['south houston', 'west university place', 'bellaire', 'houston county']));
let audited = 0;
PL.filter(p => !/ county$/.test(p)).forEach(p => { AMBIG.forEach(a => { const ph = a + ' ' + p; if (real.has(ph)) return; audited++; const r = S('animal control ' + ph); assert.deepStrictEqual(names(r), [], ph + ' must not resolve to ' + p); assert.deepStrictEqual(r.alternatives, [], ph); });
  SUFFIX.forEach(x => { const ph = p + ' ' + x; if (real.has(ph) || (x === 'county' && /^(harris|fort bend)/.test(ph))) return; audited++; const r = S('animal control ' + ph); assert.deepStrictEqual(names(r), [], ph + ' must not resolve to ' + p); assert.deepStrictEqual(r.alternatives, [], ph); }); });
ok('geographic ambiguity: South/North/East/West/New/Old/Port/Fort/Lake/Mount/San + place and place + County/Heights/Park/Hill/Beach/Gardens/Village/Place/Junction/Springs never resolve to the shorter place (' + audited + ' phrases audited); real names still resolve');

// ---- unsupported cities, other states, ZIPs
['Dallas', 'Austin', 'San Antonio', 'Lubbock', 'El Paso', 'Fort Worth', 'Richmond VA', 'Richmond Virginia', 'Houston Missouri', 'Kansas City', 'Sugar Land Georgia'].forEach(c => { const r = S('animal control ' + c); const bad = allRecs(r).filter(x => /BARC|Sugar Land Animal|Katy Animal|Rosenberg Animal|Harris County Pets|Fort Bend/.test(x.name)); assert.deepStrictEqual(bad.map(x => x.name), [], c + ' is not answered by a supported city'); r.alternatives.forEach(a => assert(!BAD_ALT.test(a.label), c + ' ' + a.label)); assert(!allRecs(r).some(x => /poison|litter/i.test(x.name)) , c); });
['77002', '77406', '77471', '77478', '75201', '78701', '00000'].forEach(z => { const r = S('animal control', { zip: z }); assert(!allRecs(r).length, 'ZIP ' + z + ' alone names no city and picks no agency'); const r2 = S('animal control ' + z); assert(!allRecs(r2).some(x => /poison|litter|hospital|urgent/i.test(x.name)), z); });
ok('unsupported cities, other states with supported names, and ZIP-only searches: never answered by a supported city, a clinic or a helpline');

// ---- verification states x every search path, for every gated record
const gated = data.filter(r => r.emergency_gate), STATES = [
  ['expired', r => { r.emergency_expires = '2026-12-01'; }], ['missing expiry', r => { delete r.emergency_expires; }], ['missing verified date', r => { delete r.emergency_verified_on; }], ['malformed expiry', r => { r.emergency_expires = '2027-02-30'; }], ['malformed verified', r => { r.emergency_verified_on = 'soon'; }],
  ['future verified', r => { r.emergency_verified_on = '2027-03-01'; }], ['expiry before verified', r => { r.emergency_verified_on = '2026-12-20'; r.emergency_expires = '2026-12-10'; }], ['gate off', r => { r.emergency_gate = false; }], ['manual hold', r => { r.emergency_withheld = true; }], ['numeric date', r => { r.emergency_expires = 20270119; }]];
const LEAK = ['hours', 'summary', 'intake_limits', 'fees_eligibility', 'referral_instructions', 'email', 'street_address', 'service_zips', 'geo'];
const leaks = rec => { const l = []; if ((rec.phones || []).length) l.push('phones'); LEAK.forEach(k => { if (rec[k]) l.push(k); }); if (rec.is_24h) l.push('is_24h'); return l; };
let sightings = 0, stateRuns = 0, foundByName = 0, heldOut = 0;
STATES.forEach(([label, mut]) => gated.forEach(g => {
  const recs = fresh(), r0 = recs.find(r => r.id === g.id); mut(r0); const b = at(today, () => E.build(recs, {})), entry = b.items.find(i => i.r.id === g.id), item = entry && entry.r;
  if (!entry) heldOut++; else { assert(item.emergency_stale || item.emergency_withheld, label + ' ' + g.id + ' must not be treated as verified'); assert.deepStrictEqual(leaks(item), [], label + ' ' + g.id + ' item carries nothing time-sensitive'); }
  const full = g.name, partial = fold(g.name).split(' ')[0], paths = [['full name', { query: full }], ['partial name', { query: partial }], ['one word of a name', { query: fold(g.name).split(' ').slice(-1)[0] }], ['wildlife', { query: 'wildlife' }], ['emergency', { query: 'emergency' }], ['dog emergency', { query: 'dog emergency' }], ['urgent care', { query: 'urgent care' }], ['poison', { query: 'poison' }], ['report cruelty', { query: 'report cruelty' }], ['injured bird', { query: 'injured bird' }], ['sea turtle', { query: 'sea turtle' }]].concat(categories.map(c => ['chip ' + c, { categories: [c] }]), species.map(s => ['animal ' + s, { species: s }]), [['zip 77433', { query: 'emergency', zip: '77433' }]], (g.phones || []).map(p => ['phone', { query: p.number }]), [['near me', { query: 'vet', near: { lat: 29.76, lon: -95.37 } }]]);
  paths.forEach(([pl, o]) => { stateRuns++; const r = at(today, () => E.search(b, o)); allRecs(r).concat(r.results.map(x => x.record)).filter(x => x.id === g.id).forEach(x => { sightings++; assert.deepStrictEqual(leaks(x), [], label + ' ' + g.id + ' via ' + pl); assert(x.emergency_stale || x.emergency_withheld, label + ' ' + g.id + ' via ' + pl + ' shown as if verified'); if (pl !== 'full name') assert.fail(label + ' ' + g.id + ' appeared through ' + pl + ': only an explicit full organization-name search may return an unverified record'); }); });
  if (label === 'expired') { const r = at(today, () => E.search(b, { query: full })); if (r.results.some(x => x.record.id === g.id)) foundByName++; }
}));
assert(sightings > 0 && foundByName >= gated.length - 4, 'full-name search still finds the organization (' + foundByName + ' of ' + gated.length + ')'); console.log('   (' + heldOut + ' state/record pairs were refused by the release gate outright) full-name search found ' + foundByName + ' of ' + gated.length + ' expired organizations'); ok('verification states (' + STATES.map(s => s[0]).join(', ') + ') x all ' + gated.length + ' gated records x name, category, animal, ZIP, phone and nearby searches (' + stateRuns + ' searches, ' + sightings + ' sightings): unverified records appear only for the full organization name and never with contact details, hours, summaries, addresses, coordinates or 24/7 claims');

// ---- wildlife on Jan 22: nothing for generic wildlife searches, website only for the full name
const jan = DAY('2027-01-22'), JB = at(jan, () => E.build(fresh(), {})), J = (q, o) => at(jan, () => E.search(JB, Object.assign({ query: q }, o || {})));
['wildlife', 'wildlife rehab', 'injured wildlife', 'Friends of Texas', 'Houston SPCA', 'wildlife center', 'squirrel', 'injured bird', 'opossum'].forEach(q => J(q).results.forEach(x => assert(!gated.some(g => g.id === x.record.id), 'Jan 22 "' + q + '" returned expired ' + x.record.name)));
assert.deepStrictEqual(names(J('', { categories: ['wildlife'] })), []); assert.deepStrictEqual(names(J('wildlife', { species: 'wildlife' })), []);
['Friends of Texas Wildlife', 'Houston SPCA Wildlife Center'].forEach(nm => { const r = J(nm); assert.deepStrictEqual(names(r), [nm]); assert.deepStrictEqual(leaks(r.results[0].record), []); assert(r.results[0].record.website, 'official website kept'); assert.strictEqual(r.route === 'wildlife' || r.route === 'wild-bird', false, 'not a recommended route'); });
ok('Jan 22 2027 wildlife: generic wildlife, rehab, partial-name and category searches return nothing; the full organization name returns website only');
console.log('\n' + n + ' check groups passed');
