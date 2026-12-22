/* Geographic review batch 1: converter + import dry run + preview overlay agree. No network, writes only to a temp dir.  node tests/public-site/directory-geo-batch1.cjs */
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), root = path.join(__dirname, '../..'), pv = path.join(root, 'prototypes/directory-2-preview');
const HOLDS = ['GH-animal-er-of-northwest-houston-L1', 'GH-animal-hospital-and-emergency-clinic-of-conroe-L1', 'GH-bluepearl-pet-hospital-katy-L1', 'GH-veg-katy-veterinary-emergency-group-L1', 'GH-city-of-katy-animal-control-animal-shelter', 'NEW-urgentvet-houston-area-NL4'];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'geo1-')), run = (a) => cp.spawnSync('node', a, { cwd: root, encoding: 'utf8' });
const dataBefore = fs.readFileSync(path.join(root, 'data/resource-directory.json'));
let r = run(['scripts/directory-geo-convert-review.cjs', 'prototypes/directory-2-preview/batch1-review.csv', '--out', path.join(tmp, 'import.csv'), '--log', path.join(tmp, 'log.json')]); assert.strictEqual(r.status, 0, r.stderr);
const log = JSON.parse(fs.readFileSync(path.join(tmp, 'log.json'), 'utf8')); assert.strictEqual(log.input_rows, 28); assert.strictEqual(log.converted, 22); assert.deepStrictEqual(log.excluded.map(e => e.id).sort(), HOLDS.slice().sort());
assert.strictEqual(fs.readFileSync(path.join(tmp, 'import.csv'), 'utf8'), fs.readFileSync(path.join(pv, 'batch1-import.csv'), 'utf8'), 'committed import CSV is what the converter produces');
console.log('ok 1 - converter: 28 rows -> 22 candidates; all 6 holds excluded; committed CSV reproducible');
r = run(['scripts/directory-geo-import.cjs', path.join(tmp, 'import.csv'), '--report-json', path.join(tmp, 'rep.json')]); assert.strictEqual(r.status, 0, r.stdout + r.stderr); assert(/dry run: nothing written/.test(r.stdout));
const rep = JSON.parse(fs.readFileSync(path.join(tmp, 'rep.json'), 'utf8')); assert.strictEqual(rep.accepted.length, 21); assert.deepStrictEqual(rep.held.map(h => h.id), ['GH-barc-animal-shelter-adoptions-city-of-houston-L1']); assert(/facility_not_residence/.test(rep.held[0].why.join()));
assert(rep.accepted.every(a => a.precision === 'street' && a.method === 'official_address_geocoded')); HOLDS.forEach(h => assert(!rep.accepted.find(a => a.id === h)));
console.log('ok 2 - dry run: 21 accepted (street, official_address_geocoded), 1 held (BARC needs a facility_not_residence confirmation), no hold accepted');
assert(fs.readFileSync(path.join(root, 'data/resource-directory.json')).equals(dataBefore), 'dry run did not touch the directory file');
const ov = JSON.parse(fs.readFileSync(path.join(pv, 'geo-batch1.json'), 'utf8')); assert.deepStrictEqual(Object.keys(ov.geo).sort(), rep.accepted.map(a => a.id).sort()); rep.accepted.forEach(a => { assert.strictEqual(ov.geo[a.id].lat, +a.lat); assert.strictEqual(ov.geo[a.id].lon, +a.lon); });
console.log('ok 3 - preview overlay equals the dry-run accepted set exactly; directory file byte-identical');
const raw = fs.readFileSync(path.join(pv, 'batch1-review.csv'), 'utf8'); assert(!/\brelease_authorized\b.*yes/i.test(raw) && (raw.match(/"no"\s*$/gm) || raw.match(/,no$/gm) || []).length >= 28, 'every row release_authorized = no'); console.log('ok 4 - all 28 source rows carry release_authorized = no'); fs.rmSync(tmp, { recursive: true });
