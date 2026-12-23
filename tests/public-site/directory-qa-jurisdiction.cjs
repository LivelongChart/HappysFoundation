/* Municipal routing against an explicit, hand-written expectation table (verified jurisdiction), not against the search algorithm.
   A place is routed only to a public agency whose own record names that city, or to a county agency listed here; every other place abstains.
   Also: information-only listings stay discoverable by browsing, and no public text carries internal editorial wording.
   node tests/public-site/directory-qa-jurisdiction.cjs */
const assert = require('assert'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const E = require(path.join(root, 'resource-engine.js')), data = JSON.parse(fs.readFileSync(path.join(root, 'data/resource-directory.json'), 'utf8')).records;
const built = E.build(JSON.parse(JSON.stringify(data)), {}), S = (q, o) => E.search(built, Object.assign({ query: q }, o || {}));
let n = 0; const ok = m => { n++; console.log('ok ' + n + ' - ' + m); };

// ---- expectation table. Card ids are the public agency record that serves the place; alt is the official page that must be offered.
const BARC = 'GH-barc-animal-shelter-adoptions-city-of-houston-L1', KATY = 'GH-city-of-katy-animal-control-animal-shelter', ROS = 'GH-rosenberg-animal-control-shelter-L1', BAY = 'GH-baytown-animal-services-L1', LEAGUE = 'GH-league-city-animal-care-adoption-center-animal-pro-L1', HARRIS = 'GH-harris-county-pets-resource-center-harris-county-p-L1', FB = 'GH-fort-bend-county-animal-services-fbcas-L1';
const HOUSTON_ALT = 'https://houstontx.gov/barc/enforcement-info', SL_ALT = 'https://www.sugarlandtx.gov/1590/Sugar-Land-311';
const EXPECT = {
  'houston': { cards: [BARC], alt: [HOUSTON_ALT] }, 'sugar land': { cards: [], alt: [SL_ALT] }, 'katy': { cards: [KATY], alt: [] }, 'rosenberg': { cards: [ROS], alt: [] },
  'baytown': { cards: [BAY], alt: [] }, 'league city': { cards: [LEAGUE], alt: [] }, 'harris county': { cards: [HARRIS], alt: [] }, 'fort bend county': { cards: [FB], alt: [] }
};
const ABSTAIN = ['spring', 'spring valley village', 'waller', 'waller county', 'brookshire', 'pattison', 'pine island', 'bellaire', 'missouri city', 'friendswood', 'richmond', 'jacinto city', 'manvel', 'anahuac', 'kemah', 'wharton', 'bellville', 'shenandoah', 'montgomery county', 'galveston', 'galveston county', 'brazoria county', 'pearland', 'conroe', 'the woodlands', 'cypress', 'humble', 'kingwood', 'webster', 'magnolia', 'willis', 'piney point village', 'stafford', 'pasadena', 'south houston', 'houston county', 'north houston', 'houston heights', 'west houston', 'east end', 'san jacinto county', 'matagorda county', 'fulshear', 'needville', 'sealy', 'tomball', 'rosharon', 'alvin', 'texas city', 'sugar land heights', 'katy heights', 'dallas', 'austin', 'richmond va', 'kansas city', 'bay city', 'houston missouri'];
const FILTERS = [{}, { categories: ['urgent'] }, { categories: ['emergency'] }, { categories: ['poison'] }, { categories: ['shelter'] }, { categories: ['lost'] }, { species: 'dog' }, { species: 'cat' }, { species: 'horse' }, { zip: '77002' }, { zip: '77406' }, { county: 'Harris' }, { city: 'Katy' }, { near: { lat: 29.76, lon: -95.37 } }, { categories: ['urgent'], species: 'dog', zip: '77433', near: { lat: 29.6, lon: -95.6 } }];
const allIds = r => r.results.map(x => x.record.id).concat((r.nearby && r.nearby.results || []).map(x => x.record.id), (r.unconfirmed || []).map(x => (x.record || x).id), (r.fallback || []).map(x => (x.record || x).id));
let searches = 0; const norm = x => x.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w && !['of', 'the', 'and', 'in'].includes(w)).join(' ');
Object.keys(EXPECT).concat(ABSTAIN).forEach(p => FILTERS.forEach(f => ['animal control ' + p, p + ' animal control', 'Animal Control in ' + p.toUpperCase(), 'animal services ' + p, 'dog pound ' + p].forEach(q => {
  searches++; const r = S(q, f), ex = EXPECT[p] || { cards: [], alt: [] }, tag = q + ' ' + JSON.stringify(f);
  if (!/^animal services /.test(q) || true) { /* all four phrasings share one intent */ }
  assert.strictEqual(r.route, ['dallas', 'austin'].includes(p) ? r.route : 'municipal', tag);
  if (['dallas', 'austin'].includes(p)) { assert(!allIds(r).some(id => [BARC, KATY, ROS, BAY, LEAGUE, HARRIS, FB].includes(id)), 'out-of-area place is never answered by a supported agency: ' + tag); return; }
  assert.deepStrictEqual(allIds(r), ex.cards, 'agency cards for ' + tag);
  assert.deepStrictEqual(r.alternatives.map(a => a.href).filter(h => /houstontx|sugarlandtx/.test(h)), ex.alt, 'official links for ' + tag);
  if (!ex.cards.length && !ex.alt.length) { assert.deepStrictEqual(r.alternatives, [], 'no guidance invented for ' + tag); assert(r.notes.includes('municipal-unconfirmed'), 'asks the reader to confirm jurisdiction: ' + tag); }
  r.alternatives.forEach(a => assert(!/poison|veterinar|hospital|urgent|clinic|litter|wildlife/i.test(a.label), tag + ' ' + a.label));
})));
ok('expectation table: ' + Object.keys(EXPECT).length + ' routed places and ' + ABSTAIN.length + ' abstaining places (cities, counties, neighborhoods, other states) x ' + FILTERS.length + ' filter / animal / ZIP / nearby combinations x 5 phrasings (' + searches + ' searches): exactly the listed agency cards and official links, nothing else');

// Spring and Waller, the reported cases, named explicitly
['animal control Spring', 'animal control Waller'].forEach(q => FILTERS.forEach(f => { const r = S(q, f); assert.deepStrictEqual(allIds(r), [], q); assert.deepStrictEqual(r.alternatives, [], q); assert(r.notes.includes('municipal-unconfirmed')); }));
ok('Spring (not Spring Valley Village) and Waller (not Brookshire, Pattison or Pine Island) return no card, no nearby and no alternative, with and without filters');

// the same defect through ordinary (non-municipal-phrase) searches: a place combined with a need never returns an information-only listing as local help
['animal shelter Waller', 'animal shelter Spring', 'spay neuter Spring', 'adoption Waller'].forEach(q => FILTERS.slice(0, 7).forEach(f => assert.deepStrictEqual(S(q, f).results.filter(x => x.record.information_only === true).map(x => x.record.id), [], q + ' ' + JSON.stringify(f))));
assert(S('Waller').results.some(x => x.record.information_only === true), 'a search that is only a place name still lists information-only pages that name it (it proves no coverage)');
ok('place + need searches ("animal shelter Waller", "animal shelter Spring", "spay neuter Spring") return no information-only listing as local help; a bare place name still finds listings that name it');

// ---- information-only listings: never offered as a local agency, still discoverable by name and by browsing
const info = data.filter(r => r.information_only === true); assert.strictEqual(info.length, 96);
const muniInfo = info.filter(r => /animal (control|services|care|enforcement)/i.test(r.name)); assert(muniInfo.length >= 15);
const all = new Set(E.search(built, { query: '' }).results.map(x => x.record.id)), chip = new Set(E.search(built, { query: '', categories: ['information'] }).results.map(x => x.record.id));
assert.strictEqual(all.size, 141, 'browsing with no search shows all 141 listings'); assert.strictEqual(chip.size, 96, 'the Information filter shows exactly the 96 information-only listings');
muniInfo.forEach(r => { assert(all.has(r.id) && chip.has(r.id), 'discoverable by browsing and by the Information filter: ' + r.name); assert(!allIds(S('animal control ' + r.name.split(/ [-(]/)[0].replace(/^(City|Town) of /i, '').replace(/ Animal.*$/i, ''))).includes(r.id), 'not offered as the local agency: ' + r.name); });
assert.strictEqual(built.items.filter(i => i.r.information_only === true).length, 96, 'all 96 information-only listings are still in the index');
ok('all 96 information-only listings remain indexed; the ' + muniInfo.length + ' with animal-control wording are each reachable by browsing and the Information filter and never offered as the local agency');

// ---- public copy: no internal editorial wording anywhere in the data or the static fallback
const EDITORIAL = /\bomit\b|do not suggest|phone field|separately from mailing|are unsuitable|\bQA\b|chatgpt|claude|astra|\btodo\b|\btbd\b|placeholder|lorem|xxx|internal (note|only)|for editors?\b|reviewer note/i;
const walk = (v, p, out) => { if (typeof v === 'string') { if (EDITORIAL.test(v)) out.push(p + ': ' + v.slice(0, 80)); } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, p + '[' + i + ']', out)); else if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (k !== 'release') walk(v[k], p + '.' + k, out); }); }; /* 'release' is review provenance (reviewer names), not displayed copy */
const found = []; data.forEach(r => walk(r, r.id, found)); assert.deepStrictEqual(found, [], 'editorial wording in data');
const html = fs.readFileSync(path.join(root, 'animal-resources.html'), 'utf8'), arts = html.match(/<article data-resource-entry[\s\S]*?<\/article>/g) || [];
assert.strictEqual(arts.length, 141); assert.deepStrictEqual(arts.filter(a => EDITORIAL.test(a.replace(/<[^>]+>/g, ' '))).map(a => a.slice(0, 120)), [], 'editorial wording in static HTML');
const byId = Object.fromEntries(data.map(r => [r.id, r])), sl = byId['GH-sugar-land-animal-services-L1'], ps = byId['GH-pup-squad-animal-rescue'];
assert.strictEqual(sl.summary, 'Municipal pet adoption information.'); assert.strictEqual(ps.summary, 'Adoption and fostering information. Animal intake has not been confirmed.'); assert(!(sl.phones && sl.phones.length), 'Sugar Land has no phone');
assert(html.includes('<p>Municipal pet adoption information.</p>') && html.includes('<p>Adoption and fostering information. Animal intake has not been confirmed.</p>'), 'static fallback carries the corrected text');
const rendered = [sl, ps].map(r => S('').results.find(x => x.record.id === r.id)); rendered.forEach(x => { assert(x, 'card found'); assert(!EDITORIAL.test(JSON.stringify(Object.assign({}, x.record, { release: undefined })))); });
// every static article text equals its data record's public text (summary present), so the two renderers cannot drift
data.filter(r => r.information_only).forEach(r => assert(html.includes('<p>' + r.summary.replace(/&/g, '&amp;') + '</p>'), 'static summary matches data: ' + r.id));
ok('public copy: no editorial wording in any of the 141 records or 141 static articles; Sugar Land and Pup Squad read as corrected; Sugar Land has no phone; static and data summaries agree for all 96 information-only listings');
console.log('\n' + n + ' check groups passed');
