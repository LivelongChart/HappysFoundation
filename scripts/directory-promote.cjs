#!/usr/bin/env node
/* Explicit promotion of independently reviewed records, inside the PRIVATE candidates file. Nothing is approved automatically, and nothing here touches public data.
   node scripts/directory-promote.cjs --manifest review.json --candidates <private file> [--write]    |    --hash <id> --candidates <file>
   Manifest: { reviewer:{name,type:human|ai_assistant|process,organization,model?}, review_date, release_authorization:{name,role,date},
               decisions:[{ id, decision:"approve", content_sha256, evidence:[{field,value,purpose?,source_url,accessed,quote}] }] }
   Review and release authorization are recorded separately and truthfully: an AI reviewer is recorded as an AI reviewer; the founder's release authorization is a human block.
   Evidence must match the values the record will publish (address, ZIP, website, phone and its purpose, services, species, restrictions, jurisdiction, hours); unrelated values are rejected.
   Public data is generated afterwards by scripts/directory-publish-data.cjs. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), L = require('./directory-lib.cjs');
const root = path.join(__dirname, '..'), args = process.argv.slice(2), opt = k => args.includes(k) ? args[args.indexOf(k) + 1] : '';
const stFile = path.resolve(opt('--candidates') || opt('--staging') || process.env.DIRECTORY_CANDIDATES || ''), write = args.includes('--write'); if (!opt('--candidates') && !opt('--staging') && !process.env.DIRECTORY_CANDIDATES) { console.error('usage: directory-promote.cjs --manifest review.json --candidates <private candidates file> [--write] | --hash <id> --staging <file>'); process.exit(2); }
L.assertPrivate(stFile, root); const data = JSON.parse(fs.readFileSync(stFile, 'utf8')), by = new Map(data.records.map(r => [r.id, r]));
if (opt('--hash')) { const r = by.get(opt('--hash')); if (!r) { console.error('no such id'); process.exit(2); } console.log(L.hash(r)); process.exit(0); }
const mf = opt('--manifest'); if (!mf) { console.error('--manifest required'); process.exit(2); }
const man = JSON.parse(fs.readFileSync(mf, 'utf8')), errs = L.checkIdentity(man), idErrs = errs.length, ok = [];
const before = new Map(data.records.map(r => [r.id, JSON.stringify(r)])), approvedBefore = data.records.filter(r => r.release && r.release.status === 'approved_public').map(r => r.id);
(man.decisions || []).forEach(d => {
  const id = d.id, r = by.get(id), n0 = errs.length, E_ = m => errs.push(id + ': ' + m);
  if (!r) { E_('not in the candidates file (promotion never creates records; import them first)'); return; }
  if (d.decision !== 'approve') { E_('decision "' + d.decision + '": only "approve" is promoted; anything else stays pending'); return; }
  if (!r.release || r.release.status !== 'pending_independent_review') E_('not pending (already approved or held): approved records are never modified here');
  if (d.content_sha256 !== L.hash(r)) E_('content changed since review (hash mismatch): re-review the current content');
  L.checkEvidence(r, d.evidence).forEach(E_);
  if (errs.length === n0) ok.push({ r, d });
});
const mh = crypto.createHash('sha256').update(fs.readFileSync(mf)).digest('hex');
const out = data.records.map(r => { const m = ok.find(x => x.r.id === r.id); if (!m) return r; return Object.assign({}, r, { release: { status: 'approved_public', independent_review: { reviewer: man.reviewer, date: man.review_date, manifest_sha256: mh }, release_authorization: man.release_authorization, field_evidence: m.d.evidence, content_sha256: L.hash(r) } }); });
if (out.map(r => r.id).join() !== data.records.map(r => r.id).join()) errs.push('internal: ids or order changed');
approvedBefore.forEach(id => { if (JSON.stringify(out.find(r => r.id === id)) !== before.get(id)) errs.push(id + ': an approved record would change'); });
console.log('decisions ' + (man.decisions || []).length + ': promotable ' + ok.length + ', errors ' + errs.length + '; approved before ' + approvedBefore.length + ', after ' + (approvedBefore.length + ok.length));
errs.forEach(e => console.log('ERROR ' + e)); const partial = args.includes('--partial'); const fatal = errs.slice(0, idErrs).concat(errs.filter(e => /would change|internal:/.test(e))); if (errs.length && !(partial && ok.length && !fatal.length)) { console.log('nothing written' + (errs.length ? ' (--partial promotes the valid decisions and leaves the rest pending)' : '')); process.exit(1); }
if (errs.length) console.log('--partial: ' + errs.length + ' error(s); only the valid decisions are promoted, the others stay pending');
if (write) { fs.writeFileSync(stFile, JSON.stringify(Object.assign({}, data, { records: out }), null, 1) + '\n'); console.log('written to the private candidates file: ' + ok.length + ' promoted. Public data is unchanged until directory-publish-data.cjs runs.'); } else console.log('dry run: nothing written (use --write)');
