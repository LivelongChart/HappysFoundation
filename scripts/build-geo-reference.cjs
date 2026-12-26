#!/usr/bin/env node
/* Builds the city/ZIP reference table used by the directory's location field from two US Census Bureau Gazetteer files (US government data, public domain).
   node scripts/build-geo-reference.cjs --zcta <20XX_Gaz_zcta_national.txt> --places <20XX_Gaz_place_national.txt> --vintage 2025 [--zcta-zip f --places-zip f] --out <file>
   - ZCTAs approximate ZIP codes (ZIP Code Tabulation Areas): a ZIP with no ZCTA (e.g. a single-building or PO box ZIP) is simply absent, and a ZCTA centre is the internal point of the area, never an address.
   - Places are Texas incorporated places and Census Designated Places; the centre is the Gazetteer internal point. Only the area the directory covers is kept (Texas Gulf Coast box).
   - Output carries the source, vintage, file hashes and licence note. Nothing here is a listing location. */
const fs = require('fs'), crypto = require('crypto'), path = require('path'), args = process.argv.slice(2), opt = k => args.includes(k) ? args[args.indexOf(k) + 1] : '';
const BOX = { lat: [28.4, 31.1], lon: [-96.9, -94.2] }, inBox = (la, lo) => la >= BOX.lat[0] && la <= BOX.lat[1] && lo >= BOX.lon[0] && lo <= BOX.lon[1];
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'), rows = (f, h) => fs.readFileSync(f, 'utf8').trim().split(/\r?\n/).map(l => l.split('|').map(x => x.trim())).map((r, i, a) => i ? Object.fromEntries(a[0].map((k, j) => [k, r[j]])) : null).filter(Boolean);
function build(zctaFile, placeFile, vintage, extra) {
  const zips = {}; rows(zctaFile).forEach(r => { const la = +r.INTPTLAT, lo = +r.INTPTLONG; if (/^\d{5}$/.test(r.GEOID) && isFinite(la) && isFinite(lo) && inBox(la, lo)) zips[r.GEOID] = [+la.toFixed(4), +lo.toFixed(4)]; });
  const best = {}; rows(placeFile).forEach(r => { if (r.USPS !== 'TX') return; const la = +r.INTPTLAT, lo = +r.INTPTLONG; if (!isFinite(la) || !inBox(la, lo)) return; const name = r.NAME.replace(/ (city|town|village|CDP|municipality)$/i, ''), key = name.toLowerCase(), land = +r.ALAND; if (!best[key] || land > best[key].land) best[key] = { land, v: [+la.toFixed(4), +lo.toFixed(4), name] }; });
  const places = Object.fromEntries(Object.keys(best).sort().map(k => [k, best[k].v]));
  return { meta: Object.assign({ what: 'City and ZIP-area centres for the directory location field. Search hints and map centring only; never listing locations.', source: 'US Census Bureau Gazetteer Files (ZCTA and Places)', vintage, licence: 'US Government work, public domain', zcta_note: 'ZCTAs approximate ZIP codes; a ZIP without a ZCTA is absent; centres are area internal points', coverage_box: BOX, counts: { zips: Object.keys(zips).length, places: Object.keys(places).length }, zcta_file_sha256: sha(zctaFile), places_file_sha256: sha(placeFile) }, extra || {}), zips, places };
}
if (require.main === module) {
  const z = opt('--zcta'), p = opt('--places'), out = opt('--out'); if (!z || !p || !out) { console.error('usage: build-geo-reference.cjs --zcta f --places f --vintage YYYY --out f [--zcta-zip f --places-zip f]'); process.exit(2); }
  const extra = {}; if (opt('--zcta-zip')) extra.zcta_zip_sha256 = sha(opt('--zcta-zip')); if (opt('--places-zip')) extra.places_zip_sha256 = sha(opt('--places-zip')); extra.built_on = new Date().toISOString().slice(0, 10);
  const o = build(z, p, opt('--vintage') || '', extra); [['77433', 'zip'], ['77494', 'zip'], ['houston', 'place'], ['katy', 'place'], ['galveston', 'place'], ['rosenberg', 'place']].forEach(([k, t]) => { if (!(t === 'zip' ? o.zips[k] : o.places[k])) { console.error('sanity check failed: missing ' + k); process.exit(1); } });
  fs.writeFileSync(out, JSON.stringify(o)); console.log('zips ' + o.meta.counts.zips + ', places ' + o.meta.counts.places + ', ' + fs.statSync(out).size + ' bytes -> ' + out);
}
module.exports = { build };
