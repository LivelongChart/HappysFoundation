#!/usr/bin/env node
/* Generate the PUBLIC dataset from private staging. Only approved records with a verified review and supported public fields leave staging;
   pending records, sources, conflicts, confidence, evidence and authorization details never reach the public file.
   node scripts/directory-publish-data.cjs --staging <private file> [--out data/resource-directory.json] [--write]
   A record is public if (a) it is approved_public with an independent review, matching content hash and complete field-level evidence, or (b) it is already published unchanged.
   Existing public records can never change or disappear through this script. */
const fs = require('fs'), path = require('path'), L = require('./directory-lib.cjs'), E = require('../resource-engine.js');
const root = path.join(__dirname, '..'), args = process.argv.slice(2), opt = k => args.includes(k) ? args[args.indexOf(k) + 1] : '';
const stFile = path.resolve(opt('--staging') || process.env.DIRECTORY_STAGING || ''), outFile = path.resolve(opt('--out') || path.join(root, 'data/resource-directory.json')), write = args.includes('--write');
if (!opt('--staging') && !process.env.DIRECTORY_STAGING) { console.error('usage: directory-publish-data.cjs --staging <private file> [--out file] [--write]'); process.exit(2); }
L.assertPrivate(stFile, root); const st = JSON.parse(fs.readFileSync(stFile, 'utf8')), pub = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : { records: [] };
const pubBy = new Map(pub.records.map(r => [r.id, r])), errs = [], out = [], added = [];
pub.records.forEach(r => { Object.keys(r).forEach(k => { if (!L.PUBLIC_FIELDS.includes(k) && k !== 'release') errs.push(r.id + ': existing public record has non-public field ' + k); }); });
st.records.forEach(r => {
  const rel = r.release || {}, p = pubBy.get(r.id);
  if (rel.status !== 'approved_public') return; /* pending and held records never leave staging */
  const projected = L.publicRecord(r);
  if (p) { if (JSON.stringify(p) !== JSON.stringify(projected) && JSON.stringify(p) !== JSON.stringify(r)) errs.push(r.id + ': differs from the published record; published records change only through a new review'); out.push(p); return; }
  const ir = rel.independent_review || {}, n0 = errs.length;
  if (!L.reviewerName(ir.reviewer) || !ir.date) errs.push(r.id + ': no independent review record');
  if (!rel.release_authorization || !rel.release_authorization.name) errs.push(r.id + ': no separate release authorization');
  if (rel.content_sha256 !== L.hash(r)) errs.push(r.id + ': content changed after review');
  L.checkEvidence(r, rel.field_evidence).forEach(m => errs.push(r.id + ': ' + m));
  if (E.releaseCheck(projected, false, false).length) errs.push(r.id + ': ' + E.releaseCheck(projected, false, false).join(', '));
  if (errs.length === n0) { out.push(projected); added.push(r.id); }
});
pub.records.forEach(r => { if (!out.find(x => x.id === r.id)) errs.push(r.id + ': published record missing from staging (never removed here)'); });
const result = Object.assign({}, pub, { records: pub.records.map(r => out.find(x => x.id === r.id)).concat(out.filter(x => !pubBy.has(x.id))) });
const leaks = JSON.stringify(result).match(/field_evidence|release_authorization|pending_independent_review|"sources"|"conflicts"|"confidence"|manifest_sha256/g); if (leaks) errs.push('public output contains internal fields: ' + [...new Set(leaks)].join(', '));
console.log('public records before ' + pub.records.length + ', after ' + result.records.length + ' (' + added.length + ' newly published)'); errs.forEach(e => console.log('ERROR ' + e));
if (errs.length) { console.log('nothing written'); process.exit(1); }
if (write) { fs.writeFileSync(outFile, JSON.stringify(result, null, 1) + '\n'); console.log('written ' + outFile); } else console.log('dry run: nothing written (use --write)');
