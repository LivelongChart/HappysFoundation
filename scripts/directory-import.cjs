#!/usr/bin/env node
/* Incremental directory import and validation. Never approves a record.
   node scripts/directory-import.cjs <incoming.json> --staging <private file> [--write] [--zips zip-centroids.json]
   Default is a dry run. --write merges into PRIVATE staging (outside the repo; seeded from the published data); data/resource-directory.json is never touched:
   - a new record is stored as pending_independent_review whatever its incoming status;
   - an existing live record whose content is unchanged keeps its live release block untouched;
   - an existing live record whose content differs is NEVER overwritten: it is listed as a conflict for the reviewer.
   Release still needs scripts/release-gate.cjs-style independent review and owner permission; this script cannot grant either. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), E = require(path.join(root, 'resource-engine.js'));
const args = process.argv.slice(2), inFile = args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--zips' && args[args.indexOf(a) - 1] !== '--staging'), write = args.includes('--write'), zipFile = args.includes('--zips') ? args[args.indexOf('--zips') + 1] : '';
if (!inFile) { console.error('usage: directory-import.cjs <incoming.json> --staging <private file> [--write] [--zips file]'); process.exit(2); }
const publicFile = path.join(root, 'data/resource-directory.json'), stFile = path.resolve(args.includes('--staging') ? args[args.indexOf('--staging') + 1] : (process.env.DIRECTORY_STAGING || '')), L = require('./directory-lib.cjs');
if (!stFile || stFile === path.resolve('')) { console.error('a private staging file is required (--staging <file> or DIRECTORY_STAGING): pending records and sources never go into the public data file'); process.exit(2); }
L.assertPrivate(stFile, root);
/* staging starts as a copy of the published data and then holds pending records, sources and evidence privately */
const live = JSON.parse(fs.readFileSync(fs.existsSync(stFile) ? stFile : publicFile, 'utf8'));
let inc = JSON.parse(fs.readFileSync(inFile, 'utf8')); inc = Array.isArray(inc) ? inc : inc.records;
const SPECIES = new Set(['dog', 'cat', 'horse', 'bird', 'rabbit', 'livestock', 'wildlife', 'reptile', 'exotic', 'all']);
const known = new Set(Object.values(E.CATEGORY_GROUPS).flat()), TX = { lat: [25.8, 36.6], lon: [-106.7, -93.5] };
const errors = [], warns = [], today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const E_ = (id, m) => errors.push(id + ': ' + m), W = (id, m) => warns.push(id + ': ' + m);
const digits = n => String(n || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
/* canonical JSON: every nested key is sorted and included, so any edit to any field changes the hash */
const hash = L.hash;
const liveBy = new Map(live.records.map(r => [r.id, r])), seen = new Set(), webs = new Map(), phones = new Map();
live.records.forEach(r => { if (r.website) webs.set(r.website.replace(/\/$/, '').toLowerCase(), r.id); (r.phones || []).forEach(p => phones.set(digits(p.number), r.id)); });
const plan = { add: [], unchanged: [], changed: [], rejected: [] };
inc.forEach(r => {
  const id = r && r.id; if (!id) { E_('(no id)', 'record without id'); return; }
  const n0 = errors.length;
  if (seen.has(id)) E_(id, 'duplicate id in incoming file'); seen.add(id);
  if (!r.name) E_(id, 'name missing');
  if (!Array.isArray(r.category_tags) || !r.category_tags.length) E_(id, 'category_tags missing');
  else r.category_tags.forEach(t => { if (!known.has(t)) W(id, 'tag "' + t + '" is in no filter group, so no filter chip reaches it (add a group or accept search-only)'); });
  (r.species || []).forEach(s => { if (!SPECIES.has(s)) E_(id, 'unknown species "' + s + '"'); });
  if (!r.species || !r.species.length) W(id, 'species not stated: listing is offered only on an explicit click for species searches');
  if (!r.website && !(r.phones || []).length) E_(id, 'no website and no phone');
  if (r.website && !/^https:\/\//.test(r.website)) W(id, 'website is not https');
  (r.phones || []).forEach(p => { if (!p.purpose) W(id, 'phone ' + p.number + ' has no stated purpose (needed for evidence)'); if (digits(p.number).length !== 10) E_(id, 'phone not 10 digits: ' + p.number); else { const o = phones.get(digits(p.number)); if (o && o !== id) W(id, 'phone shared with ' + o); } });
  if (!Array.isArray(r.sources) || !r.sources.some(s => /^https?:\/\//.test(s.url || ''))) E_(id, 'no source URL recorded');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.last_checked || '')) E_(id, 'last_checked missing or not YYYY-MM-DD');
  if (r.zip && !/^\d{5}$/.test(r.zip)) E_(id, 'zip not 5 digits'); (r.service_zips || []).forEach(z => { if (!/^\d{5}$/.test(z)) E_(id, 'service zip ' + z); });
  if (r.geo) { if (!isFinite(r.geo.lat) || !isFinite(r.geo.lon) || r.geo.lat < TX.lat[0] || r.geo.lat > TX.lat[1] || r.geo.lon < TX.lon[0] || r.geo.lon > TX.lon[1]) E_(id, 'geo outside Texas or not numeric'); if (!r.geo.source) E_(id, 'geo has no source (coordinates must be verified, never estimated)'); }
  const em = r.category_tags && r.category_tags.some(t => /^emergency_vet/.test(t));
  if (em) { if (!r.emergency_gate) E_(id, 'emergency listing without emergency_gate'); if (!r.emergency_verified_on || !r.emergency_expires) E_(id, 'emergency listing without verified/expires dates'); else if (r.emergency_expires < today) W(id, 'emergency verification expired ' + r.emergency_expires + ': shown as not recently verified'); }
  if (E.jurisdictionBound(r) && !r.city && !r.jurisdiction && !r.service_area) E_(id, 'city/county/jurisdiction listing without a place: it could be offered to the wrong people');
  if (r.release && r.release.status === 'approved_public') W(id, 'incoming says approved_public: ignored. Approval is never imported');
  const key = r.website && r.website.replace(/\/$/, '').toLowerCase(); if (key && webs.has(key) && webs.get(key) !== id && !(r.related_ids || []).includes(webs.get(key))) W(id, 'same website as ' + webs.get(key) + ' (set related_ids if intended)'); if (key) webs.set(key, id);
  if (errors.length > n0) { plan.rejected.push(id); return; }
  const cur = liveBy.get(id);
  if (!cur) plan.add.push(r); else if (hash(cur) === hash(r)) plan.unchanged.push(id); else plan.changed.push(r);
});
if (zipFile) { const z = JSON.parse(fs.readFileSync(zipFile, 'utf8')); if (!z.source || !z.accessed) errors.push('zip file: source and accessed date required'); Object.entries(z.zips || {}).forEach(([k, v]) => { if (!/^\d{5}$/.test(k) || !isFinite(v.lat) || !isFinite(v.lon) || v.lat < TX.lat[0] || v.lat > TX.lat[1] || v.lon < TX.lon[0] || v.lon > TX.lon[1]) errors.push('zip file: bad entry ' + k); }); }
const merged = live.records.slice(), asPending = r => Object.assign({}, r, { release: { status: 'pending_independent_review', imported: today } });
plan.add.forEach(r => merged.push(asPending(r))); /* a changed copy of a live record is never applied here: the live (approved) record stays as is until a reviewer decides */
const gate = E.build(merged, {}), prev = E.build(live.records, {});
const cov = {}; E.build(merged, { preview: true }).items.forEach(it => { const sp = it.sp.length ? it.sp : ['(unstated)']; sp.forEach(s => { const c = it.r.city || '(none)'; cov[s] = cov[s] || {}; cov[s][c] = (cov[s][c] || 0) + 1; }); });
console.log('incoming ' + inc.length + ': add ' + plan.add.length + ', unchanged ' + plan.unchanged.length + ', conflicts with live record (held for review) ' + plan.changed.length + ', rejected ' + plan.rejected.length);
console.log('live approved before ' + prev.total + ', after ' + gate.total + ' (must be equal: nothing is approved here); pending after: ' + (merged.length - gate.total));
console.log('species coverage (listings per animal): ' + Object.entries(cov).map(([s, c]) => s + '=' + Object.values(c).reduce((a, b) => a + b, 0)).join(', '));
warns.forEach(w => console.log('WARN  ' + w)); errors.forEach(e => console.log('ERROR ' + e));
if (gate.total !== prev.total) { console.log('ERROR import would change the live approved set'); process.exit(1); }
if (errors.length) { console.log(errors.length + ' error(s): nothing written'); process.exit(1); }
if (write) { fs.writeFileSync(stFile, JSON.stringify(Object.assign({}, live, { records: merged }), null, 1) + '\n'); console.log('written to PRIVATE staging: ' + merged.length + ' records (' + plan.add.length + ' pending added). The public data file is untouched; publish only via promotion and directory-publish-data.cjs.'); } else console.log('dry run: nothing written (use --write)');
