/* Service classes, verification expiry, species rules, phrase routing, wildlife place hints and jurisdiction parsing. Needs no server.
   CANDIDATE_JSON=<file> optionally runs the same checks over a candidate file (private data stays outside the repo). */
const assert = require('assert'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const E = require(path.join(root, 'resource-engine.js')), L = require(path.join(root, 'scripts/directory-lib.cjs')), live = JSON.parse(fs.readFileSync(path.join(root, 'data/resource-directory.json'), 'utf8'));
let n = 0; const ok = m => { n++; console.log('ok', m); };
const D = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const mk = (id, tags, o) => Object.assign({ id, name: id, category_tags: tags, species: ['dog', 'cat'], city: 'Houston', county: 'Harris', jurisdiction: 'Private, no geographic jurisdiction', service_area: 'Houston', website: 'https://example.org/' + id, phones: [{ number: '713-555-0100', purpose: 'main' }], street_address: '1 Main St', summary: 's', last_checked: D(-5), release: { status: 'approved_public', independent_review: { reviewer: 'r', date: '2026-12-01' } } }, o || {});
const gated = (id, tags, o) => mk(id, tags, Object.assign({ emergency_gate: true, emergency_verified_on: D(-10), emergency_expires: D(80) }, o || {}));
const S = (recs, q, o) => E.search(recs, Object.assign({ query: q, preview: true }, o || {}));
const ids = r => r.results.map(x => x.record.id);

// 1. service classes are told apart and never guessed from a name
const H = gated('hosp', ['emergency_vet_24h'], { is_24h: true, name: '24 Hour Animal ER' }), OC = gated('oncall', ['emergency_vet_on_call'], { is_24h: false, hours: 'On call by phone', street_address: '' }), UC = gated('urgent', ['urgent_care_vet'], { is_24h: false }), PH = gated('poison', ['poison_helpline'], { street_address: '', species: ['dog', 'cat', 'horse'] }), VC = mk('clinic', ['vet_clinic'], { name: '24 Hour Pet Clinic' });
assert.deepStrictEqual([H, OC, UC, PH, VC].map(E.serviceKind), ['hospital_24_7', 'on_call_emergency', 'urgent_care', 'helpline', '']);
const ch = (r, re, w) => { const c = L.classChecks(r); assert((w ? c.w : c.e).some(m => re.test(m)), 'wanted ' + re + ' got ' + JSON.stringify(c)); };
ch(gated('a', ['emergency_vet_24h'], { is_24h: false }), /without is_24h/); ch(gated('a', ['emergency_vet_on_call'], { is_24h: true, hours: 'call' }), /marked is_24h/); ch(gated('a', ['emergency_vet_limited_hours'], { is_24h: true }), /is_24h true without/); ch(gated('a', ['urgent_care_vet', 'emergency_vet_24h'], { is_24h: true }), /must not also carry/); ch(gated('a', ['poison_helpline', 'emergency_vet_24h'], { is_24h: true }), /cannot also be a hospital/); ch(gated('a', ['emergency_vet_on_call']), /needs hours text/);
assert.deepStrictEqual(L.classChecks(H).e, []); assert.deepStrictEqual(L.classChecks(PH).e, []);
ok('24/7 hospital, on-call emergency, urgent care and helpline are distinct classes; is_24h belongs only to a 24/7 hospital; a name like "24 Hour" never creates a class; contradictory tag mixes are refused');

// 2. verification expiry now covers helplines, wildlife and reporting lines
const recs = (o) => [gated('poison', ['poison_helpline'], Object.assign({ street_address: '', species: ['dog', 'cat'] }, o)), gated('wild', ['wildlife_official_contact'], Object.assign({ street_address: '', species: ['wildlife'] }, o)), gated('cruel', ['cruelty_reporting'], Object.assign({ street_address: '', species: ['all'] }, o)), gated('uc', ['urgent_care_vet'], o), gated('oc', ['emergency_vet_on_call'], Object.assign({ hours: 'call' }, o))];
const rs = b => b.items.map(x => x.r);
const fresh = rs(E.build(recs(), { preview: true })), stale = rs(E.build(recs({ emergency_expires: D(-3) }), { preview: true })), missing = rs(E.build(recs({ emergency_expires: '' }), { preview: true })), wh = E.build(recs({ emergency_withheld: true }), { preview: true });
assert(fresh.length === 5 && fresh.every(r => !r.emergency_stale), 'fresh records are unchanged');
assert(stale.length === 5 && stale.every(r => r.emergency_stale && r.is_24h === false), 'expired keeps the listing, drops the 24h claim, and flags it');
assert(missing.length === 5 && missing.every(r => r.emergency_stale), 'a missing date fails closed to stale');
assert.strictEqual(stale.find(r => r.id === 'poison').service_kind, 'helpline'); assert.strictEqual(stale.find(r => r.id === 'oc').service_kind, 'on_call_emergency');
assert.strictEqual(wh.items.length, 0, 'withheld helplines and gated-only classes are dropped, not shown as something else'); assert(wh.held.length === 5);
const noGate = rs(E.build([mk('p', ['poison_helpline'], { street_address: '' })], { preview: true })); assert(!noGate[0].emergency_stale, 'listings that never opted in to the gate are untouched');
const mixed = rs(E.build([gated('m', ['vet_clinic', 'poison_helpline'], { emergency_withheld: true })], { preview: true }))[0]; assert.deepStrictEqual(mixed.category_tags, ['vet_clinic']); assert(/helpline/.test(mixed.limitations));
ok('expiry gate covers poison helplines, wildlife contacts, cruelty reporting, urgent care and on-call services: stale keeps the listing without the 24-hour claim, a note tells people to call first; unopted records are untouched');

// 3. species: "exotic" alone never confirms any animal
const ex = [mk('exotics-only', ['vet_clinic', 'exotic_vet'], { species: ['exotic'], name: 'Exotic Animal Clinic' }), mk('ferret-ok', ['vet_clinic', 'exotic_vet'], { species: ['ferret', 'rabbit'], name: 'Ferret and Rabbit Vet' }), mk('unstated', ['vet_clinic'], { species: [], name: 'General Vet' }), mk('dogs', ['vet_clinic'], { species: ['dog'], name: 'Dog Vet' })];
let r = S(ex, 'ferret vet'); assert.deepStrictEqual(ids(r), ['ferret-ok']); assert.deepStrictEqual(r.unconfirmed.map(x => x.id).sort(), ['exotics-only', 'unstated']);
r = S(ex, 'rabbit vet'); assert.deepStrictEqual(ids(r), ['ferret-ok']); r = S(ex, 'snake vet'); assert.deepStrictEqual(ids(r), [], 'no listing confirms reptiles'); assert.deepStrictEqual(r.unconfirmed.map(x => x.id).sort(), ['exotics-only', 'unstated']);
r = S(ex, 'hamster vet'); assert.deepStrictEqual(ids(r), []); assert(!r.unconfirmed.some(x => x.id === 'dogs'), 'a dog-only listing is never offered for hamsters');
r = S(ex, 'exotic vet'); assert(ids(r).includes('exotics-only') && ids(r).includes('ferret-ok') && !ids(r).includes('dogs'), 'the exotic category phrase finds exotic vets');
assert.strictEqual(E.QUERY_SPECIES ? E.QUERY_SPECIES.ferret : 'ferret', 'ferret');
ch(mk('a', ['exotic_vet'], { species: ['exotic'] }), /names no specific species/, true); ch(mk('a', ['exotic_vet'], { species: ['exotic', 'ferret'] }), /alone confirms nothing/, true);
ok('exotic vet category added; "exotic" or an empty species list is never a confirmed match for ferret, rabbit, reptile or small mammals, only an explicit click-through offer; dog-only listings are never offered for exotics');

// 4. phrase routing: poison control, urgent care
const pz = [H, PH, gated('aspca', ['poison_helpline'], { street_address: '', name: 'ASPCA Animal Poison Control', species: ['dog', 'cat', 'horse'] }), gated('ctl', ['vet_clinic'], { name: 'Animal Control Vet' }), VC];
for (const q of ['poison control', 'poison helpline', 'animal poison control', 'poison hotline']) { r = S(pz, q); assert(ids(r).length === 2 && ids(r).every(i => ['poison', 'aspca'].includes(i)), q + ' -> ' + ids(r)); }
r = S([UC, H, VC], 'urgent care'); assert(ids(r).includes('urgent') && !ids(r).includes('clinic'));
const lv = S(live.records, 'poison control'); assert(lv.results.length === 2 && lv.results.every(x => E.serviceKind(x.record) === 'helpline' || /poison/i.test(x.record.name)), 'live: only the two poison helplines');
ok('"poison control / helpline / hotline" return only poison helplines (no hospitals or "animal control" noise); urgent care routes to urgent care and emergency classes');

// 5. rabbit and ferret emergency
const em = [H, mk('rabbit-er', ['emergency_vet_24h'], { species: ['rabbit', 'dog'], is_24h: true, emergency_gate: true, emergency_verified_on: D(-5), emergency_expires: D(90) }), mk('ferret-er', ['emergency_vet_24h'], { species: ['ferret', 'rabbit'], is_24h: true, emergency_gate: true, emergency_verified_on: D(-5), emergency_expires: D(90) })];
assert.deepStrictEqual(ids(S(em, 'rabbit emergency')).sort(), ['ferret-er', 'rabbit-er']); assert.deepStrictEqual(ids(S(em, 'ferret emergency')), ['ferret-er']); assert.deepStrictEqual(ids(S(em, 'emergency vet for my ferret')), ['ferret-er']);
r = S([H], 'ferret emergency'); assert.strictEqual(r.results.length, 0); assert(r.notes.includes('no-exact-emergency') && r.unconfirmed.length === 0, 'an ER that lists only dogs and cats is not offered for a ferret');
r = S([H, Object.assign({}, H, { id: 'unstated-er', species: [] }), Object.assign({}, H, { id: 'exotic-er', species: ['exotic'] })], 'ferret emergency'); assert.strictEqual(r.results.length, 0); assert.deepStrictEqual(r.unconfirmed.map(x => x.id).sort(), ['exotic-er', 'unstated-er'], 'only ERs that have not said which animals they see (or say just exotic) are offered, on an explicit click');
r = S(live.records, 'rabbit emergency'); assert.strictEqual(r.results.length, 0); assert(r.notes.includes('no-exact-emergency'));
ok('rabbit and ferret emergencies route to emergency hospitals that explicitly confirm the species; otherwise zero results plus a click-through, never an inferred match');

// 6. Galveston bird searches (wildlife routes treat a place as a hint)
for (const q of ['injured pelican Galveston', 'injured seagull Galveston', 'baby bird Galveston', 'injured hawk Galveston']) { r = S(live.records, q); assert(r.results.length > 0 && r.route === 'wild-bird', q + ' ' + r.route + ' ' + r.results.length); assert(!r.notes.includes('place-not-listed'), q); }
r = S(live.records, 'injured bird Galveston'); assert.strictEqual(r.route, 'bird-choice'); r = S(live.records, 'pet parrot Galveston'); assert(r.route === 'pet-bird' || r.route === 'general');
r = S(live.records, 'sea turtle Galveston'); assert(r.results.length > 0, 'marine routes are statewide');
r = S(live.records, 'lost dog Galveston'); assert.strictEqual(r.results.length, 0, 'city animal control stays place-bound'); assert(r.notes.includes('place-not-listed'));
ok('Galveston wild-bird, seabird and sea-turtle searches return the statewide wildlife routes; a city hint never empties them; lost-dog searches for an unlisted city stay empty with nearby labelled');

// 7. jurisdiction parsing
const pj = t => E.parseJurisdiction(t);
const cases = [['City of Houston city limits', 'city', 'houston'], ['City of Katy', 'city', 'katy'], ['Tomball city limits (outside: Harris County)', 'city', 'tomball'], ['Within the City of Seabrook', 'city', 'seabrook'], ['Unincorporated Harris County (HCPH)', 'county', 'harris'], ['Fort Bend County; surrender limited', 'county', 'fort bend'], ['Montgomery County, Texas', 'county', 'montgomery'], ['Support nonprofit for Harris County Pets; not an intake agency', 'area'], ['Private, no geographic jurisdiction', 'private'], ['State of Texas (wildlife)', 'state'], ['Texas coast (hotline)', 'state'], ['Nationwide', 'national'], ['', 'unknown']];
cases.forEach(([t, k, nm]) => { const p = pj(t); assert.strictEqual(p.kind, k, t + ' -> ' + p.kind); if (nm) assert.deepStrictEqual(p.names, [nm]); });
const g = (r, re, w) => { const c = L.geoChecks(r); assert((w ? c.w : c.e).some(m => re.test(m)), 'wanted ' + re + ' got ' + JSON.stringify(c)); };
g(mk('a', ['animal_control'], { jurisdiction: 'Nationwide' }), /reads "national"/); g(mk('a', ['municipal_shelter'], { jurisdiction: 'City of Katy', city: 'Houston' }), /names katy but the listing is in Houston/); g(mk('a', ['vet_clinic'], { jurisdiction: 'Fort Bend County', county: 'Harris' }), /names fort bend County/, true); g(mk('a', ['vet_clinic'], { service_area: 'Houston and Pasadena' }), /mentions pasadena/, true);
assert.deepStrictEqual(L.geoChecks(mk('ok', ['animal_control'], { jurisdiction: 'City of Houston city limits' })).e, []);
assert(E.jurisdictionBound(mk('b', ['vet_clinic'], { jurisdiction: 'City of Katy' }))); assert(!E.jurisdictionBound(mk('c', ['vet_clinic'], { jurisdiction: 'Private, no geographic jurisdiction' })));
ok('service_area and jurisdiction text is parsed into city, county, state, national, private or area; city/county services read as national or private, or naming a different city, are refused; mismatched or unlisted places are warned; free text never creates jurisdiction');

// 8. optional: a private candidate file
if (process.env.CANDIDATE_JSON) { const c = JSON.parse(fs.readFileSync(process.env.CANDIDATE_JSON, 'utf8')); const recs2 = c.records || c; const kinds = {}; let errs = 0; recs2.forEach(x => { const k = E.serviceKind(x) || 'none'; kinds[k] = (kinds[k] || 0) + 1; errs += L.geoChecks(x).e.length; }); assert.strictEqual(errs, 0, 'geo errors in candidate file'); console.log('   candidate file service classes:', JSON.stringify(kinds)); ok('candidate file: no jurisdiction errors'); }
console.log(n, 'checks passed');
