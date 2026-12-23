#!/usr/bin/env node
/* Incremental release: generate the PUBLIC dataset from individually approved candidates.
   node scripts/directory-publish-data.cjs --candidates <private file> [--only id,id] [--out data/resource-directory.json] [--write]
   - Existing public records are carried over byte-for-byte and are never replaced, edited or removed here (a change to a published record needs its own review and release step).
   - A candidate is published only if it is approved_public with an independent review record, a separate release authorization, an unchanged content hash and complete field-level evidence matching the published values.
   - --only publishes exactly the listed ids (individual approvals); without it every valid approved candidate is published and any invalid approved one stops the run.
   - Pending candidates, sources, conflicts, confidence, evidence and authorization details never reach the public file. */
const fs = require('fs'), path = require('path'), L = require('./directory-lib.cjs'), E = require('../resource-engine.js');
const root = path.join(__dirname, '..'), args = process.argv.slice(2), opt = k => args.includes(k) ? args[args.indexOf(k) + 1] : '';
const src = opt('--candidates') || opt('--staging') || process.env.DIRECTORY_CANDIDATES; if (!src) { console.error('usage: directory-publish-data.cjs --candidates <private file> [--only id,id] [--out file] [--write]'); process.exit(2); }
const cFile = path.resolve(src), outFile = path.resolve(opt('--out') || path.join(root, 'data/resource-directory.json')), write = args.includes('--write'), only = opt('--only') ? opt('--only').split(',').map(s => s.trim()).filter(Boolean) : null;
L.assertPrivate(cFile, root); const cand = JSON.parse(fs.readFileSync(cFile, 'utf8')), pub = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : { records: [] };
const pubBy = new Map(pub.records.map(r => [r.id, r])), errs = [], added = [], skipped = [];
pub.records.forEach(r => Object.keys(r).forEach(k => { if (!L.PUBLIC_FIELDS.includes(k) && k !== 'release') errs.push(r.id + ': existing public record has non-public field ' + k); }));
if (only) only.forEach(id => { if (!cand.records.find(r => r.id === id)) errs.push(id + ': not in the candidates file'); });
cand.records.forEach(r => {
  const rel = r.release || {}; if (only && !only.includes(r.id)) { if (rel.status === 'approved_public') skipped.push(r.id); return; }
  if (rel.status !== 'approved_public') { if (only) errs.push(r.id + ': not approved (still ' + rel.status + ')'); return; } /* pending candidates never leave the private file */
  const projected = L.publicRecord(r), n0 = errs.length;
  if (pubBy.has(r.id)) { if (JSON.stringify(pubBy.get(r.id)) !== JSON.stringify(projected)) errs.push(r.id + ': already published with different content; published records change only through a new review and release step'); return; }
  const ir = rel.independent_review || {};
  if (!L.reviewerName(ir.reviewer) || !ir.date) errs.push(r.id + ': no independent review record');
  if (!rel.release_authorization || !rel.release_authorization.name) errs.push(r.id + ': no separate release authorization');
  if (rel.content_sha256 !== L.hash(r)) errs.push(r.id + ': content changed after review');
  L.checkEvidence(r, rel.field_evidence).forEach(m => errs.push(r.id + ': ' + m));
  const held = E.releaseCheck(projected, false, false); if (held.length) errs.push(r.id + ': ' + held.join(', '));
  if (errs.length === n0) added.push(projected);
});
const result = Object.assign({}, pub, { records: pub.records.concat(added) });
const same = pub.records.every((r, i) => JSON.stringify(r) === JSON.stringify(result.records[i])); if (!same) errs.push('internal: an existing public record changed');
const leaks = JSON.stringify(result).match(/field_evidence|release_authorization|pending_independent_review|"sources"|"conflicts"|"confidence"|manifest_sha256/g); if (leaks) errs.push('public output contains internal fields: ' + [...new Set(leaks)].join(', '));
console.log('public records before ' + pub.records.length + ', after ' + result.records.length + '; newly published ' + added.length + (added.length ? ' (' + added.map(r => r.id).join(', ') + ')' : '') + (skipped.length ? '; approved but not selected: ' + skipped.join(', ') : '')); errs.forEach(e => console.log('ERROR ' + e));
if (errs.length) { console.log('nothing written'); process.exit(1); }
if (write) { fs.writeFileSync(outFile, JSON.stringify(result, null, 1) + '\n'); console.log('written ' + outFile + ' (existing records unchanged)'); } else console.log('dry run: nothing written (use --write)');
