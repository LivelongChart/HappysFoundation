/* Static no-JavaScript list: one article per record, identical on repeated generation, parity with the data, safety restrictions kept.
   Non-mutating: every scenario runs on in-memory copies or a temporary directory.   node tests/public-site/directory-static-parity.cjs */
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), root = path.join(__dirname, '../..');
const L = require(path.join(root, 'scripts/directory-static-lib.cjs')), data = JSON.parse(fs.readFileSync(path.join(root, 'data/resource-directory.json'), 'utf8')).records;
const page = fs.readFileSync(path.join(root, 'animal-resources.html'), 'utf8');
let n = 0; const ok = m => { n++; console.log('ok ' + n + ' - ' + m); };
const unesc = s => String(s).replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
const idsOf = html => L.articles(html).map(a => (a.match(/data-resource-id="([^"]*)"/) || [])[1]);
const strip = html => html.replace(/<article data-resource-entry[\s\S]*?<\/article>/g, '<article/>').replace(/<noscript><p class="directory-urgent">[\s\S]*?<\/p><\/noscript>/, '<noscript/>');
const gated = data.filter(r => r.emergency_gate), info = data.filter(r => r.information_only === true), plain = data.filter(r => !r.emergency_gate && r.information_only !== true);
assert.strictEqual(data.length, 141); assert.strictEqual(gated.length, 30); assert.strictEqual(info.length, 96); assert.strictEqual(plain.length, 15);

// 1. the committed page is complete, unique and already what the builder produces
const ids = idsOf(page); assert.strictEqual(ids.length, 141, 'one article per record'); assert.strictEqual(new Set(ids).size, 141, 'no duplicate id'); assert.deepStrictEqual(ids.slice().sort(), data.map(r => r.id).sort(), 'ids equal the data ids exactly');
assert(ids.every(Boolean), 'every article carries its record id'); assert.strictEqual(L.build(page, data), page, 'the committed page is exactly the generator output');
const names = L.articles(page).map(a => unesc((a.match(/<h3>(.*?)<\/h3>/) || [])[1])); assert.deepStrictEqual(names, ids.map(i => data.find(r => r.id === i).name), 'each article heading is its record\'s name');
ok('committed page: 141 articles, 141 unique record ids equal to the data, every heading is its record\'s name, byte-identical to the generator output');

// 2. repeated generation from every kind of damaged or legacy page converges to the same bytes with one article per record
const arts = L.articles(page), join = (list) => page.slice(0, page.indexOf(arts[0])) + list.join('\n') + page.slice(page.indexOf(arts[arts.length - 1]) + arts[arts.length - 1].length);
const legacyGated = a => a.replace(/<dl>[\s\S]*?<\/dl>/, '<dl><div><dt>Contact</dt><dd><a href="tel:+17135550100">713-555-0100</a></dd></div><div><dt>Hours as published</dt><dd>Open 24 hours (last verified December 20, 2026)</dd></div></dl>').replace(/ \u00b7 availability not shown here/, ' \u00b7 24-hour emergency');
const gatedIdx = arts.map((a, i) => gated.some(g => a.includes('data-resource-id="' + g.id + '"')) ? i : -1).filter(i => i >= 0), infoIdx = arts.map((a, i) => info.some(g => a.includes('data-resource-id="' + g.id + '"')) ? i : -1).filter(i => i >= 0);
const SCEN = {
  'five urgent-care and five information articles duplicated at the end (the reported 146)': join(arts.concat(gatedIdx.slice(0, 5).map(i => arts[i]), infoIdx.slice(0, 5).map(i => arts[i]))),
  'the same duplicates twice (151)': join(arts.concat(gatedIdx.slice(0, 5).map(i => arts[i]), infoIdx.slice(0, 5).map(i => arts[i]), gatedIdx.slice(0, 5).map(i => arts[i]), infoIdx.slice(0, 5).map(i => arts[i]))),
  'every data-resource-id removed (a page from before this change)': page.replace(/ data-resource-id="[^"]*"/g, ''),
  'three information and two gated articles missing': join(arts.filter((a, i) => ![infoIdx[0], infoIdx[40], infoIdx[95], gatedIdx[0], gatedIdx[29]].includes(i))),
  'gated articles replaced by the old unsafe layout with phone, hours and a date': join(arts.map((a, i) => gatedIdx.includes(i) ? legacyGated(a) : a)),
  'article order reversed': join(arts.slice().reverse()),
  'old notice with a dated warning': page.replace(/<noscript><p class="directory-urgent">[\s\S]*?<\/p><\/noscript>/, '<noscript><p class="directory-urgent">Emergency information last verified December 20, 2026. Call 713-555-0100.</p></noscript>')
};
Object.keys(SCEN).forEach(label => {
  const o1 = L.build(SCEN[label], data), o2 = L.build(o1, data), o3 = L.build(o2, data);
  assert.strictEqual(o2, o1, label + ': second generation differs'); assert.strictEqual(o3, o1, label + ': third generation differs');
  const got = idsOf(o1); assert.strictEqual(got.length, 141, label + ': ' + got.length + ' articles'); assert.deepStrictEqual(got.slice().sort(), data.map(r => r.id).sort(), label + ': ids');
  assert.strictEqual(strip(o1), strip(page), label + ': page outside the articles changed');
  const A = L.articles(o1); gated.forEach(g => { const a = A.find(x => x.includes('data-resource-id="' + g.id + '"')); const body = a && (a.match(/<p class="directory-type">[^<]*<\/p>/) || [''])[0] + (a.match(/<dl>[\s\S]*<\/dl>/) || [''])[0] + (a.match(/<\/h3>(<p>[\s\S]*?<\/p>)?<\/div>/) || [''])[0]; assert(a && !/tel:|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b|Hours as published|24[- ]hour|24 hours|last verified|Open now|December \d+, 2026/i.test(body), label + ': gated article not safe (name excluded from the scan, it may contain 24-hour): ' + g.id); });
});
ok(Object.keys(SCEN).length + ' damaged or legacy inputs (duplicates 146/151, no ids, missing articles, old unsafe gated layout, reversed order, dated notice): each converges to exactly 141 unique articles, the 2nd and 3rd generations are byte-identical to the 1st, text outside the articles is untouched, no gated article carries a phone, hours, 24-hour claim or date');

// 3. parity with the data and the safety restrictions on the generated output
const out = L.build(SCEN['five urgent-care and five information articles duplicated at the end (the reported 146)'], data), A = L.articles(out), art = id => A.find(x => x.includes('data-resource-id="' + id + '"'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
info.forEach(r => { const a = art(r.id); assert(a.includes('<p>' + esc(r.summary) + '</p>'), 'summary parity ' + r.id); assert(a.includes('<dd>' + esc(r.limitations) + '</dd>'), 'limitations parity ' + r.id); assert(/Information only, not a service route/.test(a), 'information-only label ' + r.id); assert(!/tel:/.test(a), 'information-only article has no phone link ' + r.id); assert(a.includes('href="' + esc(r.website) + '"'), 'website parity ' + r.id); });
gated.forEach(r => { const a = art(r.id); assert(/availability not shown here/.test(a) && /Not shown on this page/.test(a) && /call 911/i.test(a), 'availability withheld ' + r.id); assert(a.includes('href="' + esc(r.website) + '"'), 'official link ' + r.id); (r.phones || []).forEach(p => assert(!a.replace(/\D/g, ' ').includes(String(p.number).replace(/\D/g, '')), 'phone ' + p.number + ' absent ' + r.id)); if (r.street_address) assert(!a.includes(esc(r.street_address)), 'address absent ' + r.id); if (r.hours) assert(!a.includes(esc(r.hours)), 'hours absent ' + r.id); });
plain.forEach(r => assert(art(r.id) && art(r.id).includes('<h3>' + esc(r.name) + '</h3>'), 'ungated article kept ' + r.id));
const ns = out.match(/<noscript><p class="directory-urgent">[\s\S]*?<\/p><\/noscript>/)[0]; assert(!/\b20\d\d\b|verified|\d{3}-\d{3}-\d{4}/.test(ns) && /call 911/i.test(ns), 'noscript notice is date-free');
ok('parity: all 96 information-only articles carry their data summary, limitations and website and no phone link; all 30 gated articles withhold phone, hours, address and dates and keep the official link and the 911 line; the 15 other articles are kept; the no-JavaScript notice is date-free');

// 4. the two command-line scripts, in either order and repeated, on a temporary copy (the old pipeline produced 146 then 151)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'static-')), f = path.join(tmp, 'page.html'), d = path.join(tmp, 'data.json'); fs.copyFileSync(path.join(root, 'data/resource-directory.json'), d);
const run = (s, extra) => cp.spawnSync('node', [path.join(root, 'scripts', s), '--file', f, '--data', d].concat(extra || []), { encoding: 'utf8' });
fs.writeFileSync(f, page.replace(/ data-resource-id="[^"]*"/g, '')); const seq = ['directory-static-fallback.cjs', 'directory-static-safe.cjs', 'directory-static-fallback.cjs', 'directory-static-safe.cjs', 'directory-static-safe.cjs', 'directory-static-fallback.cjs'];
seq.forEach(s => { const r = run(s); assert.strictEqual(r.status, 0, s + ' ' + r.stdout + r.stderr); assert.strictEqual(idsOf(fs.readFileSync(f, 'utf8')).length, 141, s + ' left a wrong article count'); });
assert.strictEqual(fs.readFileSync(f, 'utf8'), page, 'six alternating runs reproduce the committed page byte for byte');
const chk = run('directory-static-safe.cjs', ['--check']); assert.strictEqual(chk.status, 0, chk.stdout);
fs.writeFileSync(f, SCEN['five urgent-care and five information articles duplicated at the end (the reported 146)']); const bad = run('directory-static-safe.cjs', ['--check']); assert.strictEqual(bad.status, 1, '--check must fail on a page with 146 articles (it used to pass)'); assert.strictEqual(fs.readFileSync(f, 'utf8'), SCEN['five urgent-care and five information articles duplicated at the end (the reported 146)'], '--check never writes');
fs.rmSync(tmp, { recursive: true });
ok('both scripts, alternated six times from a page without ids, reproduce the committed page byte for byte; --check passes on it, fails on a 146-article page, and never writes');

// 5. refusals: the builder never guesses
assert.throws(() => L.build(page.replace('<h3>VEG Houston</h3>', '<h3>VEG Nowhere</h3>').replace(/ data-resource-id="GH-veg-houston[^"]*"/, ''), data), /matches no record/);
assert.throws(() => L.build(page, data.concat([Object.assign({}, data[0], { id: 'NEW-x' })])), /share the name/);
assert.throws(() => L.build(page, data.concat([Object.assign({}, data[0], { id: data[0].id, name: 'Other' })])), /duplicate record ids/);
assert.throws(() => L.build(join(arts.filter((a, i) => !a.includes('data-resource-id="' + plain[0].id + '"'))), data), /no static article to keep/);
ok('refuses to guess: an article matching no record, duplicate names, duplicate ids, or a missing article that cannot be regenerated safely are errors');
console.log('\n' + n + ' check groups passed');
