#!/usr/bin/env node
/* Keeps the no-JavaScript list in animal-resources.html in step with data/resource-directory.json for the Phase 2d records:
   urgent-care listings after the emergency block, information-only listings at the end, and the East End urgent-care article. Idempotent. */
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..'), f = path.join(root, 'animal-resources.html');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/resource-directory.json'), 'utf8')).records;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tel = n => { const d = String(n).replace(/\D/g, ''); return 'tel:' + (d.length === 10 ? '+1' + d : d.length === 11 && d[0] === '1' ? '+' + d : d); };
const dateLong = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const link = r => '<a class="arrow-link" href="' + esc(r.website) + '" target="_blank" rel="noopener" aria-label="Official website for ' + esc(r.name) + ' (opens in a new tab)">Official website <span aria-hidden="true">↗</span></a>';
function urgent(r) {
  const rows = []; const area = [r.street_address, r.city, r.state || 'TX', r.zip].filter(Boolean).join(', ') || r.city || '';
  if (area) rows.push(['Area', esc(area)]); if ((r.phones || []).length) rows.push(['Contact', '<a href="' + tel(r.phones[0].number) + '">' + esc(r.phones[0].number) + '</a>' + (r.phones[0].purpose ? ' <span>(' + esc(r.phones[0].purpose) + ')</span>' : '')]);
  if (r.hours) rows.push(['Hours as published', esc(r.hours) + (r.emergency_verified_on ? ' (last verified ' + dateLong(r.emergency_verified_on) + ')' : '')]);
  rows.push(['Urgent care status', 'Urgent care only, not a 24-hour emergency hospital. This page cannot check whether it is open today. Call before you travel.']); if (r.limitations) rows.push(['Please note', esc(r.limitations)]); if (r.last_checked) rows.push(['Last checked', dateLong(r.last_checked)]);
  return '<article data-resource-entry data-services="" data-search="' + esc([r.name, 'urgent care veterinary clinic', r.city, (r.species || []).join(' ')].join(' ').toLowerCase()) + '"><div><p class="directory-type">Urgent care, not a 24-hour emergency service · ' + esc(r.type_label || 'Urgent care veterinary clinic') + '</p><h3>' + esc(r.name) + '</h3>' + (r.summary ? '<p>' + esc(r.summary) + '</p>' : '') + '</div><dl>' + rows.map(x => '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>').join('') + '</dl>' + link(r) + '</article>';
}
function info(r) { return '<article data-resource-entry data-services="" data-search="' + esc((r.name + ' ' + r.summary + ' information only').toLowerCase()) + '"><div><p class="directory-type">Information only, not a service route · ' + esc(r.type_label) + '</p><h3>' + esc(r.name) + '</h3><p>' + esc(r.summary) + '</p></div><dl><div><dt>Please note</dt><dd>' + esc(r.limitations) + '</dd></div><div><dt>Last checked</dt><dd>' + dateLong(r.last_checked) + '</dd></div></dl>' + link(r) + '</article>'; }
let lines = fs.readFileSync(f, 'utf8').split('\n'); const a = lines.findIndex(l => l.startsWith('<article data-resource-entry')), z = (() => { let k = -1; lines.forEach((l, i) => { if (l.startsWith('<article data-resource-entry')) k = i; }); return k; })();
lines = lines.filter(l => !/data-search="[^"]*"/.test(l) || !l.startsWith('<article data-resource-entry') || /<h3>East End Animal Surgery/.test(l) || !(/directory-type">(Urgent care, not a 24-hour|Information only, not a service route)/.test(l)));
const ei = lines.findIndex(l => l.startsWith('<article data-resource-entry') && /<h3>East End Animal Surgery/.test(l)); const east = data.find(r => /east-end/.test(r.id));
lines[ei] = urgent(Object.assign({}, east, { summary: east.summary })); // east end becomes urgent care in the fallback too
const lastEm = lines.findIndex(l => l.startsWith('<article data-resource-entry') && /Willis Emergency Animal Clinic/.test(l));
const ur = data.filter(r => (r.category_tags || []).join() === 'urgent_care_vet' && r.id !== east.id).map(urgent);
lines.splice(lastEm + 1, 0, ...ur);
const lastArt = (() => { let k = -1; lines.forEach((l, i) => { if (l.startsWith('<article data-resource-entry')) k = i; }); return k; })();
const infos = data.filter(r => r.information_only === true).sort((p, q) => p.name.localeCompare(q.name)).map(info);
lines.splice(lastArt + 1, 0, ...infos); fs.writeFileSync(f, lines.join('\n'));
console.log('static articles:', lines.filter(l => l.startsWith('<article data-resource-entry')).length, 'data records:', data.length);
