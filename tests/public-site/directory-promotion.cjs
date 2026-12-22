// Local rehearsal in a temp directory: private pending-candidates file, review manifest, evidence matching, separate public dataset. The live 40 records must stay byte-identical.
const assert = require('assert'), fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os'); const root = path.join(__dirname, '../..');
const E = require(path.join(root, 'resource-engine.js')), L = require(path.join(root, 'scripts/directory-lib.cjs')), liveFile = path.join(root, 'data/resource-directory.json'), live = JSON.parse(fs.readFileSync(liveFile, 'utf8')); let n = 0; const ok = m => { n++; console.log('ok', m); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-')), stg = tmp + '/private/staging.json', pubOut = tmp + '/public.json'; fs.mkdirSync(tmp + '/private'); fs.copyFileSync(liveFile, pubOut); const livePubBefore = fs.readFileSync(pubOut, 'utf8');
const sh = (script, a) => { try { return { code: 0, out: cp.execFileSync('node', [path.join(root, 'scripts', script)].concat(a), { encoding: 'utf8' }) }; } catch (e) { return { code: e.status, out: (e.stdout || '') + (e.stderr || '') }; } };
const mk = i => ({ id: 'SYN-test-' + i, name: 'Synthetic Test Rescue ' + i, org_type: 'nonprofit', website: 'https://example.org/syn' + i, category_tags: ['foster_program'], species: ['dog'], last_checked: '2026-12-21', phones: [{ number: '713-555-01' + (10 + i), purpose: 'adoptions' }], street_address: i + '00 Test Road', city: 'Rosenberg', county: 'Fort Bend', zip: '7747' + i, jurisdiction: 'Private rescue; no jurisdiction', hours: 'Mon-Fri 9-5', limitations: 'Synthetic fixture.', intake_limits: 'Dogs only', sources: [{ url: 'https://example.org/s' + i, accessed: '2026-12-21' }], conflicts: [], confidence: 'high' });
const recs = [1, 2, 3, 4, 5].map(mk); fs.writeFileSync(tmp + '/in.json', JSON.stringify({ records: recs }));
// staging is private: refused inside the repo, public file untouched by import
let o = sh('directory-import.cjs', [tmp + '/in.json', '--candidates', path.join(root, 'staging-inside-repo.json'), '--write']); assert.strictEqual(o.code, 2); assert(/inside the repository/.test(o.out)); assert(!fs.existsSync(path.join(root, 'staging-inside-repo.json')));
o = sh('directory-import.cjs', [tmp + '/in.json', '--write']); assert.strictEqual(o.code, 2); assert(/private candidates file/.test(o.out));
o = sh('directory-import.cjs', [tmp + '/in.json', '--candidates', stg, '--write']); assert.strictEqual(o.code, 0, o.out); const s0 = JSON.parse(fs.readFileSync(stg, 'utf8'));
assert.strictEqual(s0.records.length, 5, 'the candidates file holds only candidates, never a copy of the published records'); assert(s0.records.every(r => r.release.status === 'pending_independent_review')); assert.strictEqual(s0.batches.length, 1); assert.strictEqual(s0.batches[0].added.length, 5); assert.strictEqual(fs.readFileSync(pubOut, 'utf8'), livePubBefore);
ok('import goes only to the private candidates file (refused inside the repo, required explicitly), as pending, with a batch record; the public file is untouched');
const clash = Object.assign({}, mk(9), { id: live.records[0].id }); fs.writeFileSync(tmp + '/clash.json', JSON.stringify([clash, Object.assign(mk(8), { release: { status: 'approved_public' } })])); o = sh('directory-import.cjs', [tmp + '/clash.json', '--candidates', tmp + '/private/clash-c.json', '--write']); assert.strictEqual(o.code, 0, o.out); assert(/new candidates 1/.test(o.out) && /conflicts with published or approved records \(never imported\) 1/.test(o.out) && /approved_public: ignored/.test(o.out)); assert(JSON.parse(fs.readFileSync(tmp + '/private/clash-c.json', 'utf8')).records.every(r => r.release.status === 'pending_independent_review')); ok('a record whose id is already published is a conflict and is never imported; incoming approval is ignored');
const hashOf = id => sh('directory-promote.cjs', ['--hash', id, '--candidates', stg]).out.trim();
const quoteFor = x => x.field === 'phones' ? 'Call us: ' + x.value : x.field === 'website' ? 'Visit ' + x.value : 'Source says: ' + x.value;
const ev = r => L.expectedEvidence(r).map(x => Object.assign({ field: x.field, value: x.value, source_url: 'https://example.org/' + r.id, accessed: '2026-12-21', quote: quoteFor(x) }, x.purpose !== undefined ? { purpose: x.purpose } : {}));
const AI = { name: 'ChatGPT', type: 'ai_assistant', organization: 'OpenAI', model: 'GPT review model' }, AUTH = { name: 'Founder Test', role: 'Founder', date: '2026-12-22', type: 'human' };
const dec = (i, over) => { const r = recs[i - 1]; return Object.assign({ id: r.id, decision: 'approve', content_sha256: hashOf(r.id), evidence: ev(r) }, over || {}); };
const man = (decisions, over) => { const f = tmp + '/m' + Math.random().toString(36).slice(2) + '.json'; fs.writeFileSync(f, JSON.stringify(Object.assign({ reviewer: AI, review_date: '2026-12-22', release_authorization: AUTH, decisions }, over || {}))); return f; };
const run = (f, w) => sh('directory-promote.cjs', ['--manifest', f, '--candidates', stg].concat(w ? ['--write'] : []));
const must = (res, re, label) => { assert.strictEqual(res.code, 1, label + ' should be refused: ' + res.out); assert(re.test(res.out), label + ': ' + res.out); };
// identity
must(run(man([dec(1)], { reviewer: { name: 'ChatGPT', type: 'human' } })), /cannot be recorded as human/, 'AI named as human');
must(run(man([dec(1)], { reviewer: { name: 'GPT reviewer', type: 'ai_assistant' } })), /organization and model/, 'AI without model');
must(run(man([dec(1)], { reviewer: { name: 'Claude Code', type: 'ai_assistant', organization: 'Anthropic', model: 'x' } })), /preparer \(Claude Code\) cannot review/, 'preparer reviewing itself');
must(run(man([dec(1)], { reviewer: 'ChatGPT' })), /reviewer must be an object/, 'bare reviewer string');
must(run(man([dec(1)], { release_authorization: undefined })), /release_authorization .* is required/, 'no authorization');
must(run(man([dec(1)], { release_authorization: { name: 'ChatGPT', role: 'Founder', date: '2026-12-22' } })), /looks like an AI system/, 'AI as founder');
ok('identity: an AI reviewer may verify when recorded truthfully (name, organization, model); AI named as human, the preparer, a missing or AI founder authorization are all refused');
// evidence must match the published values
const r1 = recs[0], bad = (mut, re, label) => { const d = dec(1); d.evidence = mut(d.evidence.map(e => Object.assign({}, e))); must(run(man([d])), re, label); };
bad(e => e.map(x => x.field === 'phones' ? Object.assign(x, { value: '713-555-9999', quote: 'Call 713-555-9999' }) : x), /does not match any value this record publishes/, 'wrong phone value');
bad(e => e.map(x => x.field === 'phones' ? Object.assign(x, { purpose: 'emergency' }) : x), /purpose "emergency" does not match/, 'wrong phone purpose');
bad(e => e.map(x => x.field === 'zip' ? Object.assign(x, { value: '77472', quote: '77472' }) : x), /does not match any value/, 'ZIP of another record');
bad(e => e.map(x => x.field === 'street_address' ? Object.assign(x, { value: '999 Other Road', quote: '999 Other Road' }) : x), /does not match any value/, 'wrong address');
bad(e => e.concat([{ field: 'species', value: 'horse', source_url: 'https://example.org/x', accessed: '2026-12-21', quote: 'horses' }]), /does not match any value/, 'unrelated extra species');
bad(e => e.filter(x => x.field !== 'street_address'), /missing evidence for street_address/, 'missing address evidence');
bad(e => e.filter(x => x.field !== 'jurisdiction'), /missing evidence for jurisdiction/, 'missing jurisdiction');
bad(e => e.filter(x => x.field !== 'intake_limits'), /missing evidence for intake_limits/, 'missing restriction');
bad(e => e.filter(x => x.field !== 'hours'), /missing evidence for hours/, 'missing hours');
bad(e => e.filter(x => x.field !== 'species'), /missing evidence for species/, 'missing species');
bad(e => e.filter(x => x.field !== 'category_tags'), /missing evidence for category_tags/, 'missing service');
bad(e => e.map(x => x.field === 'zip' ? Object.assign(x, { quote: 'no number here' }) : x), /quoted source text does not contain the published value/, 'quote without the value');
bad(e => e.map(x => x.field === 'website' ? Object.assign(x, { source_url: 'https://other-site.org/page' }) : x), /must come from that website/, 'website evidence from another site');
bad(e => e.map(x => x.field === 'name' ? Object.assign(x, { quote: '' }) : x), /needs the quoted source text/, 'no quote');
bad(e => e.map(x => x.field === 'name' ? Object.assign(x, { source_url: 'http://insecure' }) : x), /https source_url/, 'non-https');
must(run(man([dec(1, { content_sha256: 'deadbeef' })])), /hash mismatch/, 'hash');
must(run(man([dec(1, { decision: 'hold' })])), /stays pending/, 'hold'); must(run(man([{ id: 'NOPE', decision: 'approve', content_sha256: 'x', evidence: [] }])), /never creates records/, 'unknown id');
const liveId = live.records[0].id; must(run(man([{ id: liveId, decision: 'approve', content_sha256: 'x', evidence: [] }])), /not in the candidates file/, 'a published record');
ok('evidence: wrong phone value or purpose, another record\'s ZIP, wrong address, unrelated species, missing address/jurisdiction/restriction/hours/species/service evidence, quotes lacking the value, other-site website evidence, non-https and unknown ids are all refused');
// batch is all-or-nothing; then promote 3 of 5 into staging
must(run(man([dec(1), dec(2), dec(3, { evidence: [] })])), /missing evidence/, 'one bad decision');
let r; fs.copyFileSync(stg, tmp + '/private/partial.json'); const runP = (f, extra) => sh('directory-promote.cjs', ['--manifest', f, '--candidates', tmp + '/private/partial.json'].concat(extra || []));
r = runP(man([dec(1), dec(3, { evidence: [] })]), ['--write']); assert.strictEqual(r.code, 1); assert(/--partial promotes the valid decisions/.test(r.out));
r = runP(man([dec(1), dec(3, { evidence: [] })]), ['--write', '--partial']); assert.strictEqual(r.code, 0, r.out); const pp = JSON.parse(fs.readFileSync(tmp + '/private/partial.json', 'utf8')).records; assert.strictEqual(pp[0].release.status, 'approved_public'); assert.strictEqual(pp[2].release.status, 'pending_independent_review');
r = runP(man([dec(2)], { reviewer: { name: 'ChatGPT', type: 'human' } }), ['--partial']); assert.strictEqual(r.code, 1); /* identity errors are never bypassed by --partial */ assert.strictEqual(JSON.parse(fs.readFileSync(stg, 'utf8')).records.filter(x => x.release.status === 'approved_public').length, 0);
const mf = man([dec(1), dec(2), dec(3)]); r = run(mf); assert.strictEqual(r.code, 0, r.out); assert(/promotable 3/.test(r.out) && /dry run/.test(r.out)); r = run(mf, true); assert.strictEqual(r.code, 0, r.out);
const s1 = JSON.parse(fs.readFileSync(stg, 'utf8')), p = s1.records[0];
assert.strictEqual(p.release.independent_review.reviewer.type, 'ai_assistant'); assert.strictEqual(p.release.release_authorization.role, 'Founder'); assert(p.release.field_evidence.length >= 12); assert.strictEqual(s1.records[3].release.status, 'pending_independent_review'); assert.strictEqual(fs.readFileSync(pubOut, 'utf8'), livePubBefore, 'promotion never touches public data');
ok('promotion: 3 of 5 promoted in private staging with reviewer identity and founder authorization recorded separately; 2 stay pending; public file untouched');
// public dataset generation
const pub = a => sh('directory-publish-data.cjs', ['--candidates', stg, '--out', pubOut].concat(a || []));
r = pub(); assert.strictEqual(r.code, 0, r.out); assert(/before 40, after 43; newly published 3/.test(r.out) && /dry run/.test(r.out)); assert.strictEqual(fs.readFileSync(pubOut, 'utf8'), livePubBefore); r = pub(['--write']); assert.strictEqual(r.code, 0, r.out);
const P = JSON.parse(fs.readFileSync(pubOut, 'utf8')), txt = fs.readFileSync(pubOut, 'utf8'); assert.strictEqual(P.records.length, 43); assert.deepStrictEqual(P.records.slice(0, 40).map(x => JSON.stringify(x)), live.records.map(x => JSON.stringify(x)));
P.records.forEach(x => Object.keys(x).forEach(k => assert(L.PUBLIC_FIELDS.includes(k) || k === 'release', 'non-public field ' + k))); assert(!/SYN-test-[45]|field_evidence|release_authorization|Founder Test|"sources"|"conflicts"|"confidence"|manifest_sha256|pending_independent_review|example\.org\/SYN/.test(txt));
const pr = P.records[40]; assert.deepStrictEqual(Object.keys(pr.release), ['status', 'independent_review']); assert.deepStrictEqual(pr.release.independent_review, { reviewer: 'ChatGPT', date: '2026-12-22', reviewer_type: 'ai_assistant' }); assert.strictEqual(pr.street_address, '100 Test Road');
assert.strictEqual(E.build(P.records, {}).total, 43); assert.strictEqual(E.build(P.records, { preview: true }).total, 43); assert(E.search(P.records, { query: 'Synthetic Test Rescue 1' }).results.some(x => x.record.id === 'SYN-test-1'));
r = pub(['--write']); assert.strictEqual(r.code, 0); assert.strictEqual(fs.readFileSync(pubOut, 'utf8'), txt, 'publishing again changes nothing');
ok('public dataset: separate file generated from the candidates file; 40 existing records identical; 3 approved records carry only supported public fields and a minimal review stamp; pending records, sources, evidence and authorization details are absent; re-publishing is idempotent');
// publish refusals
const tamper = f => { const s = JSON.parse(fs.readFileSync(stg, 'utf8')); f(s); const t = tmp + '/private/t' + Math.random().toString(36).slice(2) + '.json'; fs.writeFileSync(t, JSON.stringify(s)); return sh('directory-publish-data.cjs', ['--candidates', t, '--out', pubOut]); };
must(tamper(s => { s.records[3].release.status = 'approved_public'; s.records[3].release.independent_review = { reviewer: 'x', date: '2026-12-22' }; }), /no separate release authorization|content changed|missing evidence/, 'approval forged in staging');
must(tamper(s => { s.records[0].zip = '77499'; s.records[0].release.content_sha256 = L.hash(s.records[0]); }), /already published with different content/, 'published record changed');
const forgedP = JSON.parse(txt); forgedP.records[40].release.independent_review.reviewer = ''; assert.strictEqual(E.build(forgedP.records, {}).total, 42, 'engine still holds an approved record with no reviewer');
const inRepo = sh('directory-publish-data.cjs', ['--candidates', path.join(root, 'data/resource-directory.json'), '--out', pubOut]); assert.strictEqual(inRepo.code, 2); assert(/inside the repository/.test(inRepo.out));
// individual approvals: only the chosen id is published, the rest stay private and the existing records are untouched
const pub2 = tmp + '/public2.json'; fs.copyFileSync(liveFile, pub2); const only = (ids, w) => sh('directory-publish-data.cjs', ['--candidates', stg, '--out', pub2, '--only', ids].concat(w ? ['--write'] : []));
r = only('SYN-test-2', true); assert.strictEqual(r.code, 0, r.out); let P2 = JSON.parse(fs.readFileSync(pub2, 'utf8')); assert.strictEqual(P2.records.length, 41); assert.deepStrictEqual(P2.records.slice(0, 40).map(x => JSON.stringify(x)), live.records.map(x => JSON.stringify(x))); assert.strictEqual(P2.records[40].id, 'SYN-test-2'); assert(/approved but not selected: SYN-test-1, SYN-test-3/.test(only('SYN-test-2').out));
r = only('SYN-test-4'); assert.strictEqual(r.code, 1); assert(/not approved/.test(r.out)); r = only('SYN-test-2,NOPE'); assert.strictEqual(r.code, 1); assert(/not in the candidates file/.test(r.out));
r = only('SYN-test-1', true); assert.strictEqual(r.code, 0); P2 = JSON.parse(fs.readFileSync(pub2, 'utf8')); assert.deepStrictEqual(P2.records.map(x => x.id).slice(40), ['SYN-test-2', 'SYN-test-1']); ok('incremental release: --only publishes exactly the individually approved ids, appended after the 40 existing records which stay byte-identical; pending ids and unknown ids are refused');
ok('publish refuses a forged approval, a changed published record and candidates inside the repo; the engine holds an approved record without a reviewer');
console.log(n, 'checks passed');
