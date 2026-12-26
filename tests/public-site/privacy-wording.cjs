/* The privacy page carries the founder-approved D-058 wording for the optional map, and changes nothing else.
   node tests/public-site/privacy-wording.cjs
   1. privacy.html differs from origin/main only by (a) one exception clause in the existing "Animal resources search" paragraph and (b) the approved paragraph, word for word.
   2. The approved text says "to show distances in the list" and never says results are sorted or ranked by distance.
   3. Static facts the paragraph relies on: the map page loads no font, analytics or other outside file; the only outside host in its code is tiles.openfreemap.org; distance is computed in one place and never reaches the search call.
   Network behaviour (what is requested, and when) is tested in a browser in test-location.cjs group 9. This is not legal review: the wording is for the attorney (HQ-LEG-006 Q22a). */
const assert = require('assert'), fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const git = (...a) => { const r = cp.spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.error || r.status !== 0) { console.log('FAIL: git ' + a.join(' ') + ' failed (failing closed): ' + (r.error ? r.error.message : r.stderr)); process.exit(2); } return r.stdout; };
const APPROVED = "The map is optional. It opens on a plain background and contacts no outside service. If you choose 'Load detailed basemap', your browser requests the map from OpenFreeMap, which can see your IP address, browser type and the area you're viewing, including a city or ZIP you searched. If you choose 'Use my location', your position stays in your open tab to show distances in the list. We don't receive or save it, and it isn't sent to OpenFreeMap. Pins are approximate, so don't use them to find an entrance.";
const CLAUSE = ", except for the optional detailed map described in the next paragraph";
let n = 0, failed = 0; const ok = m => { n++; console.log('ok ' + n + ' - ' + m); }, grp = (name, f) => { try { f(); } catch (e) { failed++; console.log('FAIL group: ' + name + '\n   ' + String(e.message).slice(0, 700)); } };
const cur = rd('privacy.html'), main = git('show', 'origin/main:privacy.html');
grp('1. only the approved changes', () => {
  assert.strictEqual(cur.split('<p>' + APPROVED + '</p>').length, 2, 'the approved paragraph appears exactly once, word for word');
  assert.strictEqual(cur.split(CLAUSE).length, 2, 'the exception clause appears exactly once');
  const restored = cur.replace('<p>' + APPROVED + '</p>', '').replace(CLAUSE, '');
  assert.strictEqual(restored, main, 'with the two additions removed, privacy.html is byte-identical to main: nothing else changed');
  const sec = cur.slice(cur.indexOf('<h2>Animal resources search</h2>'), cur.indexOf('<h2>Donations</h2>')); assert(sec.includes(APPROVED), 'the paragraph sits in the "Animal resources search" section');
  assert(/except for the optional detailed map described in the next paragraph/.test(sec.split('<p>')[1]), 'the existing "not sent to any other service" sentence carries the exception');
  ok('privacy.html = main + one exception clause + the approved D-058 paragraph (verbatim, in the "Animal resources search" section); nothing else differs'); });
grp('2. no claim of sorting', () => {
  assert(/your position stays in your open tab to show distances in the list/.test(APPROVED)); const sec = cur.slice(cur.indexOf('<h2>Animal resources search</h2>'), cur.indexOf('<h2>Donations</h2>'));
  assert(!/\bsort|\brank|nearest first|closest first|order/i.test(sec), 'the section never says results are sorted, ranked or ordered by distance');
  ok('the privacy section says "to show distances in the list" and never claims sorting, ranking or nearest-first'); });
grp('3. static facts behind the paragraph', () => {
  const html = rd('animal-resources/map/index.html'), app = rd('animal-resources/map/app.js'), map = rd('animal-resources/map/map.js'), css = rd('animal-resources/map/preview.css');
  assert(!/<link[^>]+(fonts\.googleapis|fonts\.gstatic|googletagmanager|google-analytics)/i.test(html) && !/@import|@font-face|url\(/i.test(css), 'no font, analytics or stylesheet is fetched from outside, and the map CSS has no @import, @font-face or url()');
  const hosts = new Set(); for (const [f, t] of [['index.html', html], ['app.js', app], ['map.js', map], ['preview.css', css]]) for (const m of t.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) hosts.add(m[1].toLowerCase()); assert.deepStrictEqual([...hosts].sort(), ['tiles.openfreemap.org'], 'the only outside host named anywhere in the map route is tiles.openfreemap.org, found: ' + [...hosts]);
  assert(!/<script[^>]+src="https?:/i.test(html), 'no outside script');
  assert.strictEqual((app.match(/miles\(/g) || []).length, 2, 'distance (miles) is defined once and used once: in the listing\'s details line');
  assert(!/E\.search\([^)]*user/.test(app) && !/S\.user[^;]*E\.search/.test(app), 'the visitor\'s position is never passed to the search');
  assert(!/\.sort\([^)]*S\.user|S\.user[^;]*\.sort\(/.test(app), 'no sort uses the visitor\'s position');
  ok('static: no outside font/analytics/script; the only outside host in the route is tiles.openfreemap.org; distance is used once, only in a details line, and never reaches the search or a sort'); });
console.log('\n' + n + ' groups passed, ' + failed + ' failed, expected 3'); if (failed || n !== 3) process.exit(1);
