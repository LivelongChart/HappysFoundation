#!/usr/bin/env node
/* Phase 2d release builder (reviewed, founder-authorized subset only). Dry run unless --write.
   node scripts/directory-release-phase2d.cjs --review-csv f.csv --review-json f.json --candidates327 f.json --overrides f.json [--out data/resource-directory.json] [--write]
   Adds: (1) information-only listings (name, service description, official link) for rows reviewed "DESCRIPTION AND LINK ONLY";
         (2) the five reviewed UrgentVet urgent-care locations, from the proposed file plus the reviewed overrides.
   Amends published records only as reviewed: East End -> urgent care; the safety contacts get a verification block (phone and website must match production, nothing else changes).
   Never adds: the HOLD rows, other candidates, any inferred address, phone, hours, species or eligibility. Existing records are never removed or replaced. */
const fs = require('fs'), path = require('path'), L = require('./directory-lib.cjs'), E = require('../resource-engine.js');
const root = path.join(__dirname, '..'), args = process.argv.slice(2), opt = k => args.includes(k) ? args[args.indexOf(k) + 1] : '';
const csvF = opt('--review-csv'), jsonF = opt('--review-json'), candF = opt('--candidates327'), ovF = opt('--overrides'), outF = path.resolve(opt('--out') || path.join(root, 'data/resource-directory.json')), write = args.includes('--write');
if (!csvF || !jsonF || !candF || !ovF) { console.error('usage: see header'); process.exit(2); }
const DATE = '2026-12-22', URGENTVET = [1, 2, 3, 4, 5].map(i => 'NEW-urgentvet-houston-area-NL' + i);
const REVIEW = { reviewer: 'ChatGPT independent field review', date: DATE, reviewer_type: 'ai_assistant' };
function parseCsv(t) { const rows = []; let r = [], f = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ',') { r.push(f); f = ''; } else if (c === '\n') { r.push(f); rows.push(r); r = []; f = ''; } else if (c !== '\r') f += c; } if (f || r.length) { r.push(f); rows.push(r); } const H = rows.shift(); return rows.map(x => Object.fromEntries(H.map((h, i) => [h, x[i]]))); }
const fold = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''), host = u => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, ''); } catch (e) { return ''; } }, digits = n => String(n || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const live = JSON.parse(fs.readFileSync(outF, 'utf8')), liveBefore = JSON.stringify(live.records), rows = parseCsv(fs.readFileSync(csvF, 'utf8')), rj = JSON.parse(fs.readFileSync(jsonF, 'utf8')), cand = JSON.parse(fs.readFileSync(candF, 'utf8')).records, ov = JSON.parse(fs.readFileSync(ovF, 'utf8'));
const log = { added_info: [], skipped: [], held: [], amended: [], urgent: [], errors: [] }, byId = new Map(live.records.map(r => [r.id, r])), names = new Map(live.records.map(r => [fold(r.name), r.id])), sites = new Map(live.records.map(r => [host(r.website), r.id]));
const records = live.records.map(r => Object.assign({}, r));
// 1. information-only listings
const holds = rows.filter(x => x.review === 'HOLD'); holds.forEach(x => log.held.push(x.record_id + ': ' + x.limits_or_hold_reason.slice(0, 90)));
rows.filter(x => x.review === 'DESCRIPTION AND LINK ONLY').forEach(x => {
  const id = x.record_id, name = x.proposed_display_name.trim(), service = x.supported_description.trim(), site = x.evidence_or_attempted_url.trim();
  const bad = []; if (!id || !name || !service) bad.push('missing id, name or description'); if (!/^https:\/\//.test(site) || !host(site)) bad.push('website not https'); if (byId.has(id)) bad.push('id already published'); if (names.has(fold(name))) bad.push('same name as ' + names.get(fold(name))); if (sites.has(host(site))) bad.push('same official page as ' + sites.get(host(site)));
  if (bad.length) { log.skipped.push(id + ': ' + bad.join('; ')); return; }
  const rec = { id, name, information_only: true, website: site, category_tags: ['information_only'], species: [], type_label: 'Information only', summary: service, limitations: 'Information only. Not a confirmed emergency, intake or availability route. Check the official website or call before relying on it.', last_checked: DATE, release: { status: 'approved_public', independent_review: REVIEW } };
  const w = E.releaseCheck(rec, false, false); if (w.length) { log.skipped.push(id + ': ' + w.join('; ')); return; }
  records.push(rec); byId.set(id, rec); names.set(fold(name), id); sites.set(host(site), id); log.added_info.push(id);
});
// 2. reviewed urgent care locations (proposed file + reviewed overrides)
URGENTVET.forEach(id => {
  const c = cand.find(r => r.id === id), o = ov[id]; if (!c || !o) { log.errors.push(id + ': missing from the proposed file or overrides'); return; }
  const bad = Object.entries(o.expect || {}).filter(([k, v]) => (k === 'phone' ? ((c.phones || [])[0] || {}).number : c[k]) !== v); if (bad.length || !o.reason || !o.reviewed_by) { log.errors.push(id + ': override does not match the proposed record'); return; }
  const r = Object.assign({}, c, o.set); (o.unset || []).forEach(k => delete r[k]); r.release = { status: 'approved_public', independent_review: REVIEW };
  const pr = L.publicRecord(r); const dupAddr = records.find(x => x.street_address && x.zip && fold(x.street_address) === fold(pr.street_address) && x.zip === pr.zip); if (byId.has(id) || dupAddr) { log.skipped.push(id + ': already published or duplicate location'); return; }
  if (pr.category_tags.join() !== 'urgent_care_vet' || pr.is_24h !== false) { log.errors.push(id + ': not urgent-care only'); return; }
  const w = E.releaseCheck(pr, false, false); if (w.length) { log.errors.push(id + ': ' + w.join('; ')); return; } records.push(pr); byId.set(id, pr); log.urgent.push(id);
});
// 3. reviewed amendments to published records
const east = rj.east_end, ei = records.findIndex(r => r.id === east.id);
if (ei < 0 || east.category_tags.join() !== 'urgent_care_vet' || east.is_24h !== false) log.errors.push('east end amendment invalid'); else { const r = records[ei]; records[ei] = Object.assign({}, r, { category_tags: ['urgent_care_vet'], type_label: 'Urgent care veterinary clinic', is_24h: false, limitations: 'Urgent care only, not an emergency hospital. ' + (r.limitations || '') }); log.amended.push(east.id + ': emergency_vet_limited_hours -> urgent_care_vet (species and website as published; the review lists the www form of the same site)'); }
rj.live_contact_amendments.forEach(a => {
  const i = records.findIndex(r => r.id === a.id); if (i < 0) { log.errors.push(a.id + ': not published'); return; } const r = records[i];
  const phoneOk = (r.phones || []).length === 0 || (r.phones || []).some(p => digits(p.number) === digits(a.phone)), webOk = host(r.website) === host(a.website);
  if (!webOk || !phoneOk || a.emergency_gate !== true || !/^\d{4}-\d{2}-\d{2}$/.test(a.emergency_verified_on) || !/^\d{4}-\d{2}-\d{2}$/.test(a.emergency_expires)) { log.held.push(a.id + ': amendment held, review does not match production (website or phone)'); return; }
  records[i] = Object.assign({}, r, { emergency_gate: true, emergency_verified_on: a.emergency_verified_on, emergency_expires: a.emergency_expires });
  log.amended.push(a.id + ': verification block added' + ((r.phones || []).length ? '' : ' (phone ' + a.phone + ' in the review is NOT added: production has none)'));
});
// 4. checks
const outJson = Object.assign({}, live, { records }); const ids = records.map(r => r.id); if (new Set(ids).size !== ids.length) log.errors.push('duplicate ids');
live.records.forEach(r => { const n = records.find(x => x.id === r.id); if (!n) log.errors.push(r.id + ': removed'); });
const changed = live.records.filter(r => JSON.stringify(r) !== JSON.stringify(records.find(x => x.id === r.id))).map(r => r.id);
const allowed = new Set([east.id].concat(rj.live_contact_amendments.map(a => a.id))); changed.forEach(id => { if (!allowed.has(id)) log.errors.push(id + ': changed outside the reviewed amendments'); });
records.forEach(r => { const w = E.releaseCheck(r, false, false); if (w.length) log.errors.push(r.id + ': ' + w.join('; ')); });
const leaks = JSON.stringify(outJson).match(/field_evidence|release_authorization|pending_independent_review|"sources"|"conflicts"|"confidence"|manifest_sha256/g); if (leaks) log.errors.push('internal fields in public output');
console.log('records before ' + live.records.length + ', after ' + records.length + '\n information-only added ' + log.added_info.length + ', skipped ' + log.skipped.length + '\n urgent care added ' + log.urgent.length + '\n amended ' + log.amended.length + ', held ' + log.held.length);
log.skipped.forEach(x => console.log('SKIP  ' + x)); log.held.forEach(x => console.log('HOLD  ' + x)); log.amended.forEach(x => console.log('AMEND ' + x)); log.errors.forEach(x => console.log('ERROR ' + x));
if (opt('--log')) fs.writeFileSync(opt('--log'), JSON.stringify(log, null, 1));
if (log.errors.length) { console.log('nothing written'); process.exit(1); }
if (write) { fs.writeFileSync(outF, JSON.stringify(outJson, null, 2)); console.log('written ' + outF); } else console.log('dry run');
