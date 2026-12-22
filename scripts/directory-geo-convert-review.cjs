#!/usr/bin/env node
/* Converts a geographic review batch (columns: id, name, public_address, source_url, address_review, lat, lon, precision, method, census_matched_address,
   tiger_line_id, geocoder_url, reviewer, reviewer_type, reviewed_on, status, note, release_authorized) into the import format of directory-geo-import.cjs.
   node scripts/directory-geo-convert-review.cjs <review.csv> --out <import.csv> [--log <log.json>]
   Only rows with status CANDIDATE_STREET_LEVEL, coordinates, precision "street" and method official_address_geocoded are converted. Every other row (all HOLD rows
   included) is excluded and listed with its reason; nothing is inferred or filled in. Reviewer confirmations that the file does not contain (for example
   facility_not_residence) are left blank, so the import tool holds the row instead of assuming. This converter does not validate coordinates: the import tool does. */
const fs = require('fs'), args = process.argv.slice(2), opt = k => args.includes(k) ? args[args.indexOf(k) + 1] : '';
const { parseCsv, HEAD } = require('./directory-geo-import.cjs'); const src = args.find(a => !a.startsWith('--') && a !== opt('--out') && a !== opt('--log'));
if (!src || !opt('--out')) { console.error('usage: directory-geo-convert-review.cjs <review.csv> --out <import.csv> [--log <log.json>]'); process.exit(2); }
const q = v => /[",\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v), rows = parseCsv(fs.readFileSync(src, 'utf8')), out = [], excluded = [];
rows.forEach(r => { const why = []; if (r.status !== 'CANDIDATE_STREET_LEVEL') why.push('status ' + (r.status || '(none)') + (r.note ? ': ' + r.note : '')); if (!r.lat || !r.lon) why.push('no coordinates'); if (r.precision !== 'street') why.push('precision is not street'); if (r.method !== 'official_address_geocoded') why.push('method is not official_address_geocoded'); if (why.length) { excluded.push({ id: r.id, why }); return; }
  out.push({ id: r.id, lat: r.lat, lon: r.lon, precision: 'street', method: 'official_address_geocoded', address_source_url: r.source_url, geocoder: 'US Census Geocoder (' + (r.geocoder_url.match(/benchmark=([^&]+)/) || [])[1] + '), TIGER line ' + r.tiger_line_id + ', matched "' + r.census_matched_address + '"', public_address_confirmed: r.address_review === 'official_page_read' ? 'yes' : 'no', facility_not_residence: '', reviewer: r.reviewer, reviewer_type: r.reviewer_type, reviewed_on: r.reviewed_on, notes: 'Public address: ' + r.public_address + '. ' + r.note }); });
fs.writeFileSync(opt('--out'), HEAD.join(',') + '\n' + out.map(o => HEAD.map(k => q(o[k] == null ? '' : o[k])).join(',')).join('\n') + '\n'); if (opt('--log')) fs.writeFileSync(opt('--log'), JSON.stringify({ input_rows: rows.length, converted: out.length, excluded }, null, 2));
console.log('rows ' + rows.length + ': converted ' + out.length + ', excluded ' + excluded.length); excluded.forEach(e => console.log('  EXCLUDED ' + e.id + ': ' + e.why.join('; ')));
