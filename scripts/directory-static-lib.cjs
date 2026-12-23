/* Deterministic builder for the no-JavaScript list in animal-resources.html. One article per record in data/resource-directory.json, identified by its record id
   (data-resource-id), never by a regular expression over labels. From ANY current static page it returns a page with exactly one article per record, and building
   the result again returns the same bytes. Rules per record:
     - gated record (emergency_gate): the safe article (name, area, animals named, official link; no phone, hours, 24-hour claim, address or date);
     - information-only record: rebuilt from its data (summary, limitations, last checked, official link);
     - any other record: the article already on the page is kept as it is (only data-resource-id is added); a missing one cannot be invented and is an error.
   Articles are matched by data-resource-id, else by exact heading text equal to a record name (names are unique in the data; ambiguity is an error). Duplicate articles
   for one record are dropped (the first position is kept); records with no article are appended after the last article in data order. Everything outside the
   articles and the <noscript> notice is left byte for byte as it is. */
'use strict';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), unesc = s => String(s).replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
const SP = { dog: 'dogs', cat: 'cats', horse: 'horses', bird: 'birds', rabbit: 'rabbits', ferret: 'ferrets', reptile: 'reptiles', small_mammal: 'small mammals', exotic: 'exotic animals', wildlife: 'wildlife', livestock: 'livestock' };
const dateLong = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const link = r => '<a class="arrow-link" href="' + esc(r.website) + '" target="_blank" rel="noopener" aria-label="Official website for ' + esc(r.name) + ' (opens in a new tab)">Official website <span aria-hidden="true">↗</span></a>';
const NOSCRIPT = '<noscript><p class="directory-urgent">JavaScript is off, so this page cannot search the directory or check whether listings are current. For that reason it shows no hours, phone numbers or emergency availability for emergency, urgent-care, poison, wildlife or reporting listings: use each organization\u2019s official website or contact it directly. If a person is in danger, call 911.</p></noscript>';
function safe(r, services) {
  const sp = (r.species || []).filter(x => x !== 'all').map(x => SP[x] || x.replace(/_/g, ' '));
  const rows = []; if (r.city) rows.push(['Area', esc(r.city)]); else if (r.service_area) rows.push(['Area', esc(r.service_area)]);
  if (sp.length) rows.push(['Animals named', esc(sp.join(', '))]);
  rows.push(['Availability', 'Not shown on this page. Hours, phone numbers and whether this service is open or taking animals change and cannot be checked without JavaScript. Use the official website or contact the organization directly. If a person is in danger, call 911.']);
  return '<article data-resource-entry data-services="' + services + '" data-search="' + esc([r.name, r.city, sp.join(' ')].filter(Boolean).join(' ').toLowerCase()) + '"><div><p class="directory-type">' + esc(r.type_label && !/emergency|24|urgent/i.test(r.type_label) ? r.type_label : 'Animal service') + ' \u00b7 availability not shown here</p><h3>' + esc(r.name) + '</h3></div><dl>' + rows.map(x => '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>').join('') + '</dl><a class="arrow-link" href="' + esc(r.website) + '" target="_blank" rel="noopener" aria-label="Official website for ' + esc(r.name) + ' (opens in a new tab)">Official website <span aria-hidden="true">\u2197</span></a></article>';
}
function info(r) { return '<article data-resource-entry data-services="" data-search="' + esc((r.name + ' ' + r.summary + ' information only').toLowerCase()) + '"><div><p class="directory-type">Information only, not a service route · ' + esc(r.type_label) + '</p><h3>' + esc(r.name) + '</h3><p>' + esc(r.summary) + '</p></div><dl><div><dt>Please note</dt><dd>' + esc(r.limitations) + '</dd></div><div><dt>Last checked</dt><dd>' + dateLong(r.last_checked) + '</dd></div></dl>' + link(r) + '</article>'; }
const withId = (a, id) => a.replace(/ data-resource-id="[^"]*"/, '').replace('<article data-resource-entry', '<article data-resource-entry data-resource-id="' + esc(id) + '"');
function build(html, records) {
  const byId = new Map(records.map(r => [r.id, r])), byName = new Map(); records.forEach(r => { if (byName.has(r.name)) throw new Error('two records share the name ' + r.name); byName.set(r.name, r); });
  if (byId.size !== records.length) throw new Error('duplicate record ids in the data');
  const seen = new Set(), re = /<article data-resource-entry[^>]*>[\s\S]*?<\/article>/g; let m, pos = 0, out = '', first = true;
  while ((m = re.exec(html))) {
    const all = m[0], gap = html.slice(pos, m.index), idm = all.match(/^<article data-resource-entry[^>]*? data-resource-id="([^"]*)"/), nm = unesc((all.match(/<h3>(.*?)<\/h3>/) || [])[1] || ''), r = idm ? byId.get(unesc(idm[1])) : byName.get(nm);
    pos = m.index + all.length;
    if (!r) throw new Error('static article matches no record: ' + (idm ? idm[1] : nm));
    if (seen.has(r.id)) continue; /* a duplicate is dropped together with the text before it, so spacing stays exactly one separator */
    seen.add(r.id);
    const services = (all.match(/data-services="([^"]*)"/) || [])[1] || '', a = r.emergency_gate ? safe(r, services) : r.information_only === true ? info(r) : all;
    out += gap + withId(a, r.id); first = false;
  }
  if (first) throw new Error('page has no articles');
  const endOfList = out.length; out += html.slice(pos);
  const missing = records.filter(r => !seen.has(r.id));
  if (missing.length) {
    const bad = missing.filter(r => !r.emergency_gate && r.information_only !== true); if (bad.length) throw new Error('no static article to keep for: ' + bad.map(r => r.id).join(', '));
    out = out.slice(0, endOfList) + missing.map(r => '\n' + withId(r.emergency_gate ? safe(r, '') : info(r), r.id)).join('') + out.slice(endOfList); /* after the last entry article of the list */
  }
  out = out.replace(/<noscript><p class="directory-urgent">[\s\S]*?<\/p><\/noscript>/, () => NOSCRIPT);
  return out;
}
function articles(html) { return (html.match(/<article data-resource-entry[^>]*>[\s\S]*?<\/article>/g) || []); }
function cli(argv, label) {
  const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), opt = k => argv.includes(k) ? argv[argv.indexOf(k) + 1] : '';
  const file = path.resolve(opt('--file') || path.join(root, 'animal-resources.html')), data = JSON.parse(fs.readFileSync(path.resolve(opt('--data') || path.join(root, 'data/resource-directory.json')), 'utf8')).records;
  const before = fs.readFileSync(file, 'utf8'), after = build(before, data), n = articles(after).length;
  if (argv.includes('--check')) { const same = after === before; console.log(same ? label + ': complete and unchanged (' + n + ' articles, one per record)' : label + ': differs from what the data produces; run without --check'); process.exit(same ? 0 : 1); }
  if (after !== before) fs.writeFileSync(file, after); console.log(label + ': ' + n + ' articles, one per record' + (after === before ? ' (no change)' : ' (written)'));
}
module.exports = { build, articles, safe, info, NOSCRIPT, cli };
