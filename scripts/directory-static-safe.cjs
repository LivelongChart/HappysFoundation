#!/usr/bin/env node
/* Makes the no-JavaScript list in animal-resources.html safe without any date check. For every record that carries an emergency_gate (emergency, urgent care, poison,
   wildlife and reporting listings) the static article shows only the name, area, animals named and the official link, never a phone number, hours, a 24-hour or
   emergency claim, a street address or a verification date. Those facts expire; static HTML cannot expire them. The script page (resource-search.js) shows the
   gated facts only while verification is current. Idempotent: node scripts/directory-static-safe.cjs  (add --check to verify without writing) */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), f = path.join(root, 'animal-resources.html');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/resource-directory.json'), 'utf8')).records, gated = {}; data.forEach(r => { if (r.emergency_gate) gated[r.name] = r; });
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), unesc = s => String(s).replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
const SP = { dog: 'dogs', cat: 'cats', horse: 'horses', bird: 'birds', rabbit: 'rabbits', ferret: 'ferrets', reptile: 'reptiles', small_mammal: 'small mammals', exotic: 'exotic animals', wildlife: 'wildlife', livestock: 'livestock' };
const NOSCRIPT = '<noscript><p class="directory-urgent">JavaScript is off, so this page cannot search the directory or check whether listings are current. For that reason it shows no hours, phone numbers or emergency availability for emergency, urgent-care, poison, wildlife or reporting listings: use each organization\u2019s official website or contact it directly. If a person is in danger, call 911.</p></noscript>';
function safe(r, services) {
  const sp = (r.species || []).filter(x => x !== 'all').map(x => SP[x] || x.replace(/_/g, ' '));
  const rows = []; if (r.city) rows.push(['Area', esc(r.city)]); else if (r.service_area) rows.push(['Area', esc(r.service_area)]);
  if (sp.length) rows.push(['Animals named', esc(sp.join(', '))]);
  rows.push(['Availability', 'Not shown on this page. Hours, phone numbers and whether this service is open or taking animals change and cannot be checked without JavaScript. Use the official website or contact the organization directly. If a person is in danger, call 911.']);
  return '<article data-resource-entry data-services="' + services + '" data-search="' + esc([r.name, r.city, sp.join(' ')].filter(Boolean).join(' ').toLowerCase()) + '"><div><p class="directory-type">' + esc(r.type_label && !/emergency|24|urgent/i.test(r.type_label) ? r.type_label : 'Animal service') + ' \u00b7 availability not shown here</p><h3>' + esc(r.name) + '</h3></div><dl>' + rows.map(x => '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>').join('') + '</dl><a class="arrow-link" href="' + esc(r.website) + '" target="_blank" rel="noopener" aria-label="Official website for ' + esc(r.name) + ' (opens in a new tab)">Official website <span aria-hidden="true">\u2197</span></a></article>';
}
let html = fs.readFileSync(f, 'utf8'), n = 0;
html = html.replace(/<article data-resource-entry[^>]*>[\s\S]*?<\/article>/g, a => { const name = unesc((a.match(/<h3>(.*?)<\/h3>/) || [])[1] || ''), r = gated[name]; if (!r) return a; n++; return safe(r, ((a.match(/data-services="([^"]*)"/) || [])[1]) || ''); });
html = html.replace(/<noscript><p class="directory-urgent">[\s\S]*?<\/p><\/noscript>/, NOSCRIPT);
if (process.argv.includes('--check')) { const same = html === fs.readFileSync(f, 'utf8'); console.log(same ? 'static fallback already safe (' + n + ' gated listings)' : 'static fallback needs regeneration'); process.exit(same ? 0 : 1); }
fs.writeFileSync(f, html); console.log('gated static articles rewritten:', n);
