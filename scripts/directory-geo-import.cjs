#!/usr/bin/env node
/* Coordinate import for independently verified PUBLIC locations. Dry run by default.
   node scripts/directory-geo-import.cjs --template                      print the CSV header and one example row
   node scripts/directory-geo-import.cjs <coordinates.csv|.json> [--data data/resource-directory.json] [--out <file>] [--replace]
   node scripts/directory-geo-import.cjs <file> --ledger <private ledger file OUTSIDE the repository> --write
   Rules (each failing row is HELD with a reason and the rest continue; nothing is guessed or inferred):
   - the id must be a published, non-information-only record that has a city and is not a national, statewide, helpline or reporting-contact route;
   - public_address_confirmed must be "yes": the organization itself publishes this street address for the public (never a home, foster home or private address;
     foster-based tags also need facility_not_residence = "yes");
   - precision must be rooftop, address or street. ZIP, city and centroid positions are refused: a centroid is not a location;
   - method: official_site_map | official_address_geocoded | field_verified. The two official methods need an https address_source_url on the record's own website host;
     official_address_geocoded also needs the geocoder used;
   - reviewer, reviewer_type (human | ai_assistant) and reviewed_on (not in the future, not older than 120 days) are required;
   - coordinates need at least 4 decimals, must lie in the Texas Gulf Coast area, and within 35 miles of the listed city (sanity check only);
   - two listings within 25 m of each other are held as a possible duplicate branch; a different existing geo is a conflict unless --replace.
   - research versus publication: a dry run is research only; it validates and reports, and lists what authorization is still missing. --write publishes, and also needs, for each row:
     release_authorized = yes (exactly; blank, no and anything ambiguous are refused), human_verified_by (a named human, never an AI or automated reviewer), human_verified_on (a real date, not in the future,
     not before reviewed_on, not older than 120 days), and facility_not_residence = yes for foster, rescue, wildlife and TNR listings. --replace changes only the conflict rule, never an approval rule.
   Only the public geo {lat, lon, precision, source, reviewed_on, navigation} is written to the dataset (navigation is false unless navigation_approved = yes, which a street-precision or non-human review can never have), and ONLY the geo field of accepted records changes (checked before writing). Provenance (source, method,
   reviewer, date, geocoder) goes to the private ledger, which must be outside the repository, never to the public file. */
const fs = require('fs'), path = require('path'), L = require('./directory-lib.cjs'), E = require('../resource-engine.js');
const root = path.join(__dirname, '..'), args = process.argv.slice(2), opt = k => args.includes(k) ? args[args.indexOf(k) + 1] : '';
const HEAD = ['id', 'lat', 'lon', 'precision', 'method', 'address_source_url', 'geocoder', 'public_address_confirmed', 'facility_not_residence', 'reviewer', 'reviewer_type', 'reviewed_on', 'notes', 'navigation_approved', 'intake_site_confirmed', 'release_authorized', 'human_verified_by', 'human_verified_on'];
if (args.includes('--template')) { console.log(HEAD.join(',') + '\nGH-example-id,29.12345,-95.12345,rooftop,official_address_geocoded,https://example.org/contact,US Census Geocoder,yes,,Reviewer name,human,2026-12-22,"address as printed on the official contact page",,,no,,'); process.exit(0); }
const CITY = { houston: [29.7604, -95.3698], katy: [29.7858, -95.8245], cypress: [29.9691, -95.6972], conroe: [30.3119, -95.4561], spring: [30.0799, -95.4172], magnolia: [30.2096, -95.7508], pearland: [29.5636, -95.286], 'sugar land': [29.6197, -95.6349], friendswood: [29.5294, -95.201], waller: [30.0555, -95.9261], willis: [30.4247, -95.4797], 'league city': [29.5075, -95.0949], baytown: [29.7355, -94.9774], rosenberg: [29.5572, -95.8085], webster: [29.5377, -95.1183], kingwood: [30.0502, -95.1888], 'the woodlands': [30.1658, -95.4613], galveston: [29.3013, -94.7977], richmond: [29.5822, -95.7608], pasadena: [29.6911, -95.2091] };
const BOX = { lat: [28.4, 31.1], lon: [-96.9, -94.2] }, METHODS = ['official_site_map', 'official_address_geocoded', 'field_verified'], PREC = ['entrance', 'rooftop', 'address', 'street'], SOURCE = { official_site_map: 'site_map', official_address_geocoded: 'address_geocoded', field_verified: 'field_verified' };
const mi = (a, b) => { const r = Math.PI / 180, R = 3958.8, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch (e) { return ''; } };
const PLAIN = /^-?\d+(\.\d+)?$/, YN = v => { const s = String(v == null ? '' : v).trim().toLowerCase(); return s === 'yes' ? true : s === 'no' ? false : s === '' ? null : 'ambiguous'; };
/* Recorded reviewer identity. This checks that a value is a plausible recorded person, not a placeholder, an automated or AI identity, or the AI reviewer itself. It cannot prove who someone is:
   no trusted reviewer identifier or approved reviewer registry exists in this repository, and none is invented here. Authenticating the human is a separate, manual step (see GEO-IMPORT.md). */
const GENERIC = new Set('pending unknown anonymous anon na n a none null undefined nil nan tbd tbc tba unverified unreviewed notreviewed notverified notapplicable tobedetermined not reviewed verified review reviewer applicable available provided specified assigned required needed placeholder test tester testing sample dummy example demo fake temp temporary xxx todo blank empty nobody noone someone somebody name user admin human person people staff team unnamed untitled default yes no true false the by of to be determined confirmed self me myself awaiting waiting needs need manual manually completed done ok okay approved authorized verifier verification verify see notes data record unspecified undisclosed redacted'.split(' '));
const WEAK = new Set(['ai', 'bot', 'robot']), STRONG = new Set('chatgpt gpt openai anthropic llm chatbot automated automatic automation autogenerated script scripted assistant deepseek perplexity codex copilot'.split(' ')), AMBIG = new Set('claude gemini bard grok llama mistral cursor'.split(' ')), MODELW = new Set('opus sonnet haiku fable code pro ultra flash turbo mini nano model agent generated system'.split(' '));
const words = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
function identityProblem(v) { /* '' when the value is a plausible recorded human identity; otherwise the reason */
  const s = String(v == null ? '' : v), t = words(s), joined = t.join('');
  if (!s.trim()) return 'empty'; if (!t.length) return 'no letters (punctuation or digits only)'; if (joined.length < 2) return 'too short to identify a person';
  if (GENERIC.has(joined)) return 'placeholder'; if (WEAK.has(joined) || t.some(x => STRONG.has(x))) return 'AI or automated identity';
  const rest = t.filter(x => !GENERIC.has(x) && !WEAK.has(x) && !AMBIG.has(x) && !MODELW.has(x));
  if (!rest.length) return t.some(x => WEAK.has(x) || AMBIG.has(x) || MODELW.has(x)) ? 'AI or automated identity' : 'placeholder';
  return '';
}
const idKey = v => words(v).filter(x => !['dr', 'mr', 'mrs', 'ms', 'prof', 'phd', 'md', 'jr', 'sr'].includes(x));
function sameIdentity(a, b) { /* the same person under different spelling, order, case, titles or middle names: one name's words are all within the other's */
  const x = idKey(a), y = idKey(b); if (!x.length || !y.length) return false; const sub = (p, q) => p.every(w => q.includes(w)); return sub(x, y) || sub(y, x);
}
const decimals = s => { const m = String(s).trim().match(/\.(\d+)$/); return m ? m[1].length : 0; };
function parseCsv(t) { const rows = []; let row = [], f = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"' && t[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; } else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x !== '')) rows.push(row); row = []; } else f += c; } row.push(f); if (row.some(x => x !== '')) rows.push(row); const h = rows.shift().map(x => x.trim()); return rows.map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()]))); }
function evaluate(rows, data, o) {
  const byId = new Map(data.records.map(r => [r.id, r])), ok = [], held = [], today = o.today || E.houstonDay(), seen = {};
  rows.forEach(w => { const id = w.id, why = [], r = byId.get(id); seen[id] = (seen[id] || 0) + 1;
    const okNum = v => typeof v === 'string' && PLAIN.test(v), lat = okNum(w.lat) ? Number(w.lat) : NaN, lon = okNum(w.lon) ? Number(w.lon) : NaN, auth = [];
    if (!r) why.push('unknown-id'); else {
      const k = E.serviceKind(r), t = r.category_tags || [];
      if (r.information_only) why.push('information-only-listing-has-no-location');
      if (r.statewide_route || k === 'helpline' || k === 'reporting_contact') why.push('national-or-reporting-route-has-no-location');
      if (!r.city) why.push('record-has-no-city');
      if (t.some(x => /foster|wildlife_rehab|tnr_community|rescue/.test(x)) && String(w.facility_not_residence).toLowerCase() !== 'yes') why.push('foster-rescue-or-wildlife-listing-needs-facility_not_residence=yes');
      if (t.some(x => /foster|wildlife_rehab|tnr_community|rescue/.test(x)) && String(w.intake_site_confirmed).toLowerCase() !== 'yes') why.push('intake-or-drop-off-site-needs-intake_site_confirmed=yes');
      if (String(w.navigation_approved).toLowerCase() === 'yes' && (w.precision === 'street' || String(w.reviewer_type).toLowerCase() !== 'human')) why.push('directions-need-non-street-precision-and-a-human-reviewer');
      if (r.geo && (r.geo.lat !== lat || r.geo.lon !== lon) && !o.replace) why.push('conflict-existing-geo-use---replace-after-review');
    }
    if (String(w.public_address_confirmed).toLowerCase() !== 'yes') why.push('public_address_confirmed-must-be-yes');
    if (!isFinite(lat) || !isFinite(lon)) why.push('bad-coordinates'); else {
      if (decimals(w.lat) < 4 || decimals(w.lon) < 4) why.push('coordinates-need-4-decimals');
      if (lat < BOX.lat[0] || lat > BOX.lat[1] || lon < BOX.lon[0] || lon > BOX.lon[1]) why.push('outside-texas-gulf-coast-area');
      else if (r && r.city) { const c = CITY[String(r.city).toLowerCase()]; if (c && mi(c, [lat, lon]) > 35) why.push('more-than-35-miles-from-' + r.city); }
    }
    if (!PREC.includes(w.precision)) why.push('precision-must-be-rooftop-address-or-street');
    if (!METHODS.includes(w.method)) why.push('unknown-method');
    else if (w.method !== 'field_verified') {
      if (!/^https:\/\//.test(w.address_source_url || '')) why.push('address_source_url-must-be-https');
      else if (r && host(w.address_source_url) !== host(r.website)) why.push('address-source-not-on-the-records-official-website');
      if (w.method === 'official_address_geocoded' && !w.geocoder) why.push('geocoder-required');
    }
    if (!w.reviewer) why.push('reviewer-required'); if (!['human', 'ai_assistant'].includes(w.reviewer_type)) why.push('reviewer_type-must-be-human-or-ai_assistant');
    if (!E.isRealDate(w.reviewed_on)) why.push('reviewed_on-invalid'); else if (w.reviewed_on > today) why.push('reviewed_on-in-the-future'); else if ((Date.parse(today) - Date.parse(w.reviewed_on)) / 864e5 > 120) why.push('review-older-than-120-days');
    { const fac = String(w.facility_not_residence || '').trim().toLowerCase(); if (fac && fac !== 'yes') why.push('facility_not_residence-must-be-yes-or-blank'); }
    if (YN(w.navigation_approved) === 'ambiguous') why.push('navigation_approved-must-be-yes-or-no');
    /* publication authorization: record-level release approval and documented human geographic verification (a dry run reports these; --write requires them) */
    const rel = YN(w.release_authorized); if (rel !== true) auth.push('release_authorized-must-be-yes (' + (rel === null ? 'missing' : rel === false ? 'no' : 'ambiguous: ' + w.release_authorized) + ')');
    { const hp = identityProblem(w.human_verified_by); if (hp) auth.push('human_verified_by-' + (hp === 'empty' ? 'required: a named human must have verified the position' : 'is-not-a-recorded-human (' + hp + '): human verification is required'));
      else { if (String(w.reviewer_type).toLowerCase() === 'ai_assistant' && sameIdentity(w.reviewer, w.human_verified_by)) auth.push('human_verified_by-has-the-same-identity-as-the-AI-reviewer (contradictory)');
        if (String(w.reviewer_type).toLowerCase() === 'human' && identityProblem(w.reviewer)) auth.push('reviewer-is-labelled-human-but-is-not-a-recorded-human (' + identityProblem(w.reviewer) + ') (contradictory)'); }
      if (hp && String(w.reviewer_type).toLowerCase() === 'human' && identityProblem(w.reviewer)) auth.push('reviewer-is-labelled-human-but-is-not-a-recorded-human (' + identityProblem(w.reviewer) + ') (contradictory)'); }
    if (!E.isRealDate(w.human_verified_on)) auth.push('human_verified_on-required-as-a-real-date'); else if (w.human_verified_on > today) auth.push('human_verified_on-in-the-future'); else if (E.isRealDate(w.reviewed_on) && w.human_verified_on < w.reviewed_on) auth.push('human_verified_on-is-before-reviewed_on (contradictory)'); else if ((Date.parse(today) - Date.parse(w.human_verified_on)) / 864e5 > 120) auth.push('human_verified_on-older-than-120-days');
    if (YN(w.navigation_approved) === true && rel !== true) auth.push('navigation_approved-needs-release_authorized');
    if (o.publish) why.push.apply(why, auth);
    (why.length ? held : ok).push({ row: w, id, why, lat, lon, authorization: auth }); });
  ok.forEach(a => { if (seen[a.id] > 1) a.why.push('duplicate-row-for-id'); });
  const near = (a, b) => mi([a.lat, a.lon], [b.lat, b.lon]) * 1609.34 < 25;
  ok.forEach(a => { if (data.records.some(r => r.id !== a.id && r.geo && near(a, r.geo)) || ok.some(b => b !== a && b.id !== a.id && near(a, b))) a.why.push('possible-duplicate-branch-within-25-m'); });
  const good = ok.filter(a => !a.why.length), bad = held.concat(ok.filter(a => a.why.length)); return { good, held: bad };
}
if (require.main === module) {
  const src = args.find(a => !a.startsWith('--') && a !== opt('--data') && a !== opt('--out') && a !== opt('--ledger') && a !== opt('--report-json')); if (!src) { console.error('usage: directory-geo-import.cjs <coordinates.csv|json> [--data f] [--out f] [--ledger private.json --write] [--replace] [--report-json f] | --template'); process.exit(2); }
  const dataFile = path.resolve(opt('--data') || path.join(root, 'data/resource-directory.json')), raw = fs.readFileSync(path.resolve(src), 'utf8'), rows = /\.json$/i.test(src) ? JSON.parse(raw) : parseCsv(raw);
  const text = fs.readFileSync(dataFile, 'utf8'), data = JSON.parse(text), res = evaluate(rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null ? '' : String(v)]))), data, { replace: args.includes('--replace'), publish: args.includes('--write') });
  if (opt('--report-json')) fs.writeFileSync(opt('--report-json'), JSON.stringify({ accepted: res.good.map(a => ({ id: a.id, lat: a.lat, lon: a.lon, precision: a.row.precision, method: a.row.method })), held: res.held.map(a => ({ id: a.id, why: a.why })) }, null, 2));
  console.log('rows ' + rows.length + ': accepted ' + res.good.length + ', held ' + res.held.length); res.good.forEach(a => console.log('  OK    ' + a.id + ' (' + a.lat + ', ' + a.lon + ') ' + a.row.precision + ' via ' + a.row.method + (a.authorization.length ? '  [research only, not authorized for publication: ' + a.authorization.join('; ') + ']' : '  [authorized for publication]'))); res.held.forEach(a => console.log('  HOLD  ' + a.id + ': ' + a.why.join('; ')));
  const outRecords = data.records.map(r => { const a = res.good.find(x => x.id === r.id); return a ? Object.assign({}, r, { geo: { lat: a.lat, lon: a.lon, precision: a.row.precision, source: SOURCE[a.row.method], reviewed_on: a.row.reviewed_on, navigation: String(a.row.navigation_approved).toLowerCase() === 'yes' } }) : r; });
  data.records.forEach((r, i) => { const a = outRecords[i]; const x = Object.assign({}, r), y = Object.assign({}, a); delete x.geo; delete y.geo; if (JSON.stringify(x) !== JSON.stringify(y)) { console.error('internal error: more than geo changed for ' + r.id); process.exit(1); } });
  outRecords.forEach(r => { const f = E.releaseCheck(r, false, false); if (f.length) { console.error('release check failed for ' + r.id + ': ' + f.join('; ')); process.exit(1); } });
  const out = Object.assign({}, data, { records: outRecords }), target = path.resolve(opt('--out') || dataFile);
  if (args.includes('--write') && !res.good.length) console.log('nothing accepted: no data file or ledger was written.');
  else if (args.includes('--write')) {
    const led = opt('--ledger'); if (!led) { console.error('refused: --write needs --ledger <private file outside the repository> for the provenance record'); process.exit(2); } L.assertPrivate(led, root);
    const ledger = fs.existsSync(led) ? JSON.parse(fs.readFileSync(led, 'utf8')) : { entries: [] }; res.good.forEach(a => ledger.entries.push({ id: a.id, lat: a.lat, lon: a.lon, precision: a.row.precision, method: a.row.method, address_source_url: a.row.address_source_url, geocoder: a.row.geocoder || '', reviewer: a.row.reviewer, reviewer_type: a.row.reviewer_type, reviewed_on: a.row.reviewed_on, release_authorized: 'yes', human_verified_by: a.row.human_verified_by, human_verified_on: a.row.human_verified_on, notes: a.row.notes || '', imported_on: new Date().toISOString().slice(0, 10) }));
    fs.writeFileSync(target, JSON.stringify(out, null, 2) + (text.endsWith('\n') ? '\n' : '')); fs.writeFileSync(led, JSON.stringify(ledger, null, 2)); console.log('written: ' + target + ' (' + res.good.length + ' geo fields); ledger: ' + led);
  } else console.log('dry run: nothing written. Add --ledger <private file> --write to apply.');
}
module.exports = { evaluate, parseCsv, HEAD, identityProblem, sameIdentity };
