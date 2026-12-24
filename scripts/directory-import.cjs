#!/usr/bin/env node
/* Pending-candidate import. Incoming records go only into a PRIVATE candidates file (outside the repo) as pending_independent_review.
   node scripts/directory-import.cjs <incoming.json> --candidates <private file> [--write] [--partial] [--zips zip-centroids.json]
   - Dry run by default. The public data file is read (to detect duplicates and conflicts) and never written.
   - The candidates file holds only candidates and import batches; it never copies or replaces the published records.
   - Approval in the incoming file is ignored. A record whose id is already published is a conflict: it is reported and never imported.
   - Approved candidates can only be changed through a new review; a pending candidate may be refreshed by a later batch. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), L = require('./directory-lib.cjs');
const root = path.join(__dirname, '..'), E = require(path.join(root, 'resource-engine.js'));
const args = process.argv.slice(2), opt = k => args.includes(k) ? args[args.indexOf(k) + 1] : '', write = args.includes('--write');
const inFile = args.find((a, i) => !a.startsWith('--') && !['--candidates', '--staging', '--zips', '--public', '--overrides'].includes(args[i - 1]));
const cFile = path.resolve(opt('--candidates') || opt('--staging') || process.env.DIRECTORY_CANDIDATES || ''), publicFile = path.resolve(opt('--public') || path.join(root, 'data/resource-directory.json'));
if (!inFile || !(opt('--candidates') || opt('--staging') || process.env.DIRECTORY_CANDIDATES)) { console.error('usage: directory-import.cjs <incoming.json> --candidates <private candidates file> [--write] [--zips file]\nThe candidates file must be private (outside the repo): pending records and sources never go into the public data file.'); process.exit(2); }
L.assertPrivate(cFile, root);
const pub = JSON.parse(fs.readFileSync(publicFile, 'utf8')), cand = fs.existsSync(cFile) ? JSON.parse(fs.readFileSync(cFile, 'utf8')) : { schema: 'happys-directory-candidates/1', batches: [], records: [] };
const raw = fs.readFileSync(inFile); let inc = JSON.parse(raw); inc = Array.isArray(inc) ? inc : inc.records;
/* --overrides: reviewed corrections applied before validation and recorded in the batch. { "id": { "reason": "...", "reviewed_by": "...", "expect": { "zip": "..", "street_address": "..", "website": "..", "phone": ".." }, "set": { field: value }, "unset": [fields removed so that only the reviewed fields are published] } }. `expect` must match the incoming record exactly, so a correction can never be applied to a different location. */
const applied = [], ovFile = opt('--overrides'), ovErr = [];
if (ovFile) { const ov = JSON.parse(fs.readFileSync(ovFile, 'utf8')); inc = inc.map(r => { const o = ov[r.id]; if (!o) return r; const bad = Object.entries(o.expect || {}).filter(([k, v]) => (k === 'phone' ? ((r.phones || [])[0] || {}).number : r[k]) !== v); if (!o.reason || !o.reviewed_by || !Object.keys(o.expect || {}).length) ovErr.push(r.id + ': override needs reason, reviewed_by and expect'); if (bad.length) ovErr.push(r.id + ': override does not match the incoming record (' + bad.map(b => b[0]).join(', ') + ')'); else { applied.push(r.id); const nr = Object.assign({}, r, o.set); (o.unset || []).forEach(k => { delete nr[k]; }); return nr; } return r; }); Object.keys(ov).forEach(k => { if (!inc.some(r => r.id === k)) ovErr.push(k + ': override for an id that is not in the incoming file'); }); }
const SPECIES = new Set(['dog', 'cat', 'horse', 'bird', 'rabbit', 'ferret', 'reptile', 'small_mammal', 'livestock', 'wildlife', 'exotic', 'all']);
const known = new Set(Object.values(E.CATEGORY_GROUPS).flat().concat(['safe_haven_information'])), TX = { lat: [25.8, 36.6], lon: [-106.7, -93.5] };
const errors = [], warns = [], today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }), E_ = (id, m) => errors.push(id + ': ' + m), W = (id, m) => warns.push(id + ': ' + m), digits = n => String(n || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const pubBy = new Map(pub.records.map(r => [r.id, r])), cBy = new Map(cand.records.map(r => [r.id, r])), seen = new Set(), webs = new Map(), phones = new Map();
pub.records.concat(cand.records).forEach(r => { if (r.website) webs.set(r.website.replace(/\/$/, '').toLowerCase(), r.id); (r.phones || []).forEach(p => phones.set(digits(p.number), r.id)); });
ovErr.forEach(m => errors.push(m));
/* A branch is its location: the same street address and ZIP under another id (published, pending or in this file) is a duplicate unless related_ids names it. */
const addrKey = r => r.street_address && r.zip ? String(r.street_address).toLowerCase().replace(/\b(suite|ste|unit|#)\s*\w+/g, '').replace(/[^a-z0-9]/g, '') + '|' + String(r.zip).slice(0, 5) : '', addrs = new Map();
pub.records.concat(cand.records).forEach(r => { const k = addrKey(r); if (k) addrs.set(k, r.id); });
const plan = { add: [], refresh: [], unchanged: [], conflict: [], rejected: [] };
inc.forEach(r => {
  const id = r && r.id; if (!id) { E_('(no id)', 'record without id'); return; } const n0 = errors.length;
  if (seen.has(id)) E_(id, 'duplicate id in incoming file'); seen.add(id);
  if (!r.name) E_(id, 'name missing');
  if (!Array.isArray(r.category_tags) || !r.category_tags.length) E_(id, 'category_tags missing'); else r.category_tags.forEach(t => { if (!known.has(t)) W(id, 'tag "' + t + '" is in no filter group, so no filter chip reaches it'); });
  (r.species || []).forEach(s => { if (!SPECIES.has(s)) E_(id, 'unknown species "' + s + '"'); }); if (!r.species || !r.species.length) W(id, 'species not stated: offered only on an explicit click for species searches');
  if (!r.website && !(r.phones || []).length) E_(id, 'no website and no phone'); if (r.website && !/^https:\/\//.test(r.website)) W(id, 'website is not https');
  (r.phones || []).forEach(p => { if (!p.purpose) W(id, 'phone ' + p.number + ' has no stated purpose (needed for evidence)'); if (digits(p.number).length !== 10) E_(id, 'phone not 10 digits: ' + p.number); else { const o = phones.get(digits(p.number)); if (o && o !== id) W(id, 'phone shared with ' + o); } });
  if (!Array.isArray(r.sources) || !r.sources.some(s => /^https?:\/\//.test(s.url || ''))) E_(id, 'no source URL recorded');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.last_checked || '')) E_(id, 'last_checked missing or not YYYY-MM-DD');
  if (r.zip && !/^\d{5}$/.test(r.zip)) E_(id, 'zip not 5 digits'); (r.service_zips || []).forEach(z => { if (!/^\d{5}$/.test(z)) E_(id, 'service zip ' + z); });
  if (r.geo) { if (typeof r.geo.lat !== 'number' || typeof r.geo.lon !== 'number' || !isFinite(r.geo.lat) || !isFinite(r.geo.lon) || r.geo.lat < TX.lat[0] || r.geo.lat > TX.lat[1] || r.geo.lon < TX.lon[0] || r.geo.lon > TX.lon[1]) E_(id, 'geo outside Texas or not numeric'); if (!r.geo.source) E_(id, 'geo has no source (coordinates must be verified, never estimated)'); }
  if ((r.category_tags || []).some(t => /^emergency_vet/.test(t)) && /non-life-threatening|walk-in urgent care|urgent care clinic|not a 24-hour emergency/i.test([r.summary, r.service, r.limitations, r.intake_limits].join(' '))) E_(id, 'text describes urgent care but the tag is an emergency class: reclassify with a reviewed override (urgent_care_vet) so it is never routed as an emergency hospital');
  const cc = L.classChecks(r), gc = L.geoChecks(r); cc.e.concat(gc.e).forEach(m => E_(id, m)); cc.w.concat(gc.w).forEach(m => W(id, m));
  if (E.jurisdictionBound(r) && !r.city && !r.jurisdiction && !r.service_area) E_(id, 'city/county listing without a place: it could be offered to the wrong people');
  { const k = addrKey(r), o = k && addrs.get(k); if (o && o !== id && !(r.related_ids || []).includes(o)) E_(id, 'duplicate branch: same street address and ZIP as ' + o + ' (set related_ids only if both are intended)'); if (k && !addrs.has(k)) addrs.set(k, id); }
  if (r.release && r.release.status === 'approved_public') W(id, 'incoming says approved_public: ignored. Approval is never imported');
  const key = r.website && r.website.replace(/\/$/, '').toLowerCase(); if (key && webs.has(key) && webs.get(key) !== id && !(r.related_ids || []).includes(webs.get(key))) W(id, 'same website as ' + webs.get(key) + ' (set related_ids if intended)'); if (key) webs.set(key, id);
  /* A published id is always a conflict, whatever else is wrong with the incoming copy. Its problems are listed as notes, not rejections: the published record is never replaced. */
  if (pubBy.has(id)) { errors.splice(n0).forEach(e => W(id, 'incoming copy of a published record has an issue (held, nothing imported): ' + e.slice(id.length + 2))); plan.conflict.push(id); return; }
  if (errors.length > n0) { plan.rejected.push(id); return; }
  const c = cBy.get(id); if (!c) plan.add.push(r); else if (L.hash(c) === L.hash(r)) plan.unchanged.push(id); else if (c.release && c.release.status === 'pending_independent_review') plan.refresh.push(r); else plan.conflict.push(id);
});
if (opt('--zips')) { const z = JSON.parse(fs.readFileSync(opt('--zips'), 'utf8')); if (!z.source || !z.accessed) errors.push('zip file: source and accessed date required'); Object.entries(z.zips || {}).forEach(([k, v]) => { if (!/^\d{5}$/.test(k) || !isFinite(v.lat) || !isFinite(v.lon) || v.lat < TX.lat[0] || v.lat > TX.lat[1] || v.lon < TX.lon[0] || v.lon > TX.lon[1]) errors.push('zip file: bad entry ' + k); }); }
const pend = r => Object.assign({}, r, { release: { status: 'pending_independent_review', imported: today } });
const records = cand.records.map(r => { const u = plan.refresh.find(x => x.id === r.id); return u ? pend(u) : r; }).concat(plan.add.map(pend));
const batch = { id: 'batch-' + today + '-' + crypto.createHash('sha256').update(raw).digest('hex').slice(0, 10), source_file: path.basename(inFile), source_sha256: crypto.createHash('sha256').update(raw).digest('hex'), imported_on: today, added: plan.add.map(r => r.id), refreshed: plan.refresh.map(r => r.id), conflicts: plan.conflict, rejected: plan.rejected, overrides_applied: applied, overrides_file_sha256: ovFile ? crypto.createHash('sha256').update(fs.readFileSync(ovFile)).digest('hex') : null };
const cov = {}; plan.add.concat(plan.refresh).forEach(r => (r.species && r.species.length ? r.species : ['(unstated)']).forEach(s => { cov[s] = (cov[s] || 0) + 1; }));
const kinds = {}; plan.add.concat(plan.refresh).forEach(r => { const k = E.serviceKind(r) || (r.category_tags || []).includes('exotic_vet') ? (E.serviceKind(r) || 'exotic_vet') : ''; if (k) kinds[k] = (kinds[k] || 0) + 1; });
console.log('incoming ' + inc.length + ': new candidates ' + plan.add.length + ', refreshed pending ' + plan.refresh.length + ', unchanged ' + plan.unchanged.length + ', conflicts with published or approved records (never imported) ' + plan.conflict.length + ', rejected ' + plan.rejected.length);
console.log('published records: ' + pub.records.length + ' (never read as writable); candidates after import: ' + records.length + ', all pending: ' + records.filter(r => r.release.status === 'pending_independent_review').length);
console.log('animals named by new candidates: ' + (Object.entries(cov).map(([s, c]) => s + '=' + c).join(', ') || 'none') + '; service classes: ' + (Object.entries(kinds).map(([s, c]) => s + '=' + c).join(', ') || 'none'));
warns.forEach(w => console.log('WARN  ' + w)); errors.forEach(e => console.log('ERROR ' + e));
const zipErr = errors.filter(e => /^zip file/.test(e)); if (zipErr.length || (errors.length && !args.includes('--partial'))) { console.log(errors.length + ' error(s): nothing written' + (zipErr.length ? '' : ' (use --partial to import the valid records and leave the rejected ones out)')); process.exit(1); }
if (errors.length) console.log('--partial: ' + plan.rejected.length + ' rejected record(s) are left out; the valid ones are imported as pending');
if (write) { fs.mkdirSync(path.dirname(cFile), { recursive: true }); fs.writeFileSync(cFile, JSON.stringify(Object.assign({}, cand, { batches: cand.batches.concat([batch]), records }), null, 1) + '\n'); console.log('written to PRIVATE candidates file: batch ' + batch.id + '. The public data file is untouched.'); } else console.log('dry run: nothing written (use --write)');
