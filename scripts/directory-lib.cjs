/* Shared rules for staging, evidence and public-data generation. Used by directory-import, directory-promote and directory-publish-data. */
const crypto = require('crypto'), path = require('path'), fs = require('fs');
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join() + '}' : JSON.stringify(v);
/* content hash: every field except the release block, so any edit after review changes it */
const hash = r => { const c = JSON.parse(JSON.stringify(r)); delete c.release; return crypto.createHash('sha256').update(canon(c)).digest('hex'); };
/* The only fields a public record may carry. Sources, conflicts, confidence, status, related_ids and all evidence stay in private staging. */
const PUBLIC_FIELDS = ['id', 'name', 'information_only', 'org_type', 'website', 'category_tags', 'services', 'species', 'last_checked', 'phones', 'limitations', 'city', 'county', 'state', 'zip', 'service_zips', 'service_cities', 'service_counties', 'street_address', 'email', 'hours', 'is_24h', 'summary', 'type_label', 'service_area', 'jurisdiction', 'intake_limits', 'fees_eligibility', 'referral_instructions', 'emergency_gate', 'emergency_verified_on', 'emergency_expires', 'emergency_withheld', 'wildlife_scope', 'marine_taxa', 'marine_primary', 'statewide_route', 'jurisdiction_bound', 'geo', 'aliases'];
const reviewerName = rv => typeof rv === 'string' ? rv : (rv && rv.name) || '';
function publicRecord(r) {
  const o = {}; PUBLIC_FIELDS.forEach(k => { if (r[k] !== undefined && r[k] !== null) o[k] = k === 'geo' ? { lat: r.geo.lat, lon: r.geo.lon, precision: r.geo.precision, source: r.geo.source, reviewed_on: r.geo.reviewed_on, navigation: r.geo.navigation } : r[k]; });
  const ir = (r.release || {}).independent_review || {}; const rv = ir.reviewer;
  o.release = { status: 'approved_public', independent_review: Object.assign({ reviewer: reviewerName(rv), date: ir.date }, rv && typeof rv === 'object' ? { reviewer_type: rv.type } : (ir.reviewer_type ? { reviewer_type: ir.reviewer_type } : {})) };
  return o;
}
const AI_NAME = /claude|chatgpt|gpt|openai|anthropic|gemini|copilot|duet|astra|\bai\b|assistant|\bbot\b|\bllm\b/i;
/* reviewer identity is recorded truthfully: an AI reviewer is named as one, with its model/organization; it never fills a human field.
   Release authorization is a separate person and a separate block. The preparer (Claude Code) can never review its own work. */
function checkIdentity(man) {
  const e = [], rv = man.reviewer;
  if (!rv || typeof rv !== 'object') e.push('manifest: reviewer must be an object {name, type, organization, model?}');
  else {
    if (!rv.name) e.push('manifest: reviewer.name missing');
    if (!['human', 'ai_assistant', 'process'].includes(rv.type)) e.push('manifest: reviewer.type must be human, ai_assistant or process');
    if (rv.type === 'human' && AI_NAME.test(rv.name || '')) e.push('manifest: reviewer named like an AI system cannot be recorded as human (no impersonation)');
    if (rv.type === 'ai_assistant' && (!rv.organization || !rv.model)) e.push('manifest: an AI reviewer must record organization and model');
    if (/claude code|claude-code/i.test(rv.name || '') || /anthropic/i.test(rv.organization || '') && /claude code/i.test(rv.model || '')) e.push('manifest: the preparer (Claude Code) cannot review its own work');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(man.review_date || '')) e.push('manifest: review_date missing');
  }
  const a = man.release_authorization;
  if (!a || typeof a !== 'object' || !a.name || !a.role || !/^\d{4}-\d{2}-\d{2}$/.test(a.date || '')) e.push('manifest: release_authorization {name, role, date} is required and is recorded separately from the review');
  else if (a.type && a.type !== 'human') e.push('manifest: release authorization (founder) must be a human decision');
  else if (AI_NAME.test(a.name)) e.push('manifest: release_authorization name looks like an AI system; the founder authorizes release');
  return e;
}
const norm = (f, v) => { v = String(v == null ? '' : v); if (f === 'phones') return v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); if (f === 'website') return v.trim().toLowerCase().replace(/\/+$/, ''); return v.trim().toLowerCase().replace(/\s+/g, ' '); };
/* Every published value that needs evidence. Order is irrelevant; each must be matched, and every evidence entry must match one of them. */
function expectedEvidence(r) {
  const x = [], add = (f, v, p) => { if (v !== undefined && v !== null && v !== '') x.push({ field: f, value: v, purpose: p }); };
  ['name', 'website', 'street_address', 'city', 'county', 'zip', 'jurisdiction', 'service_area', 'hours', 'limitations', 'intake_limits', 'fees_eligibility', 'referral_instructions', 'email'].forEach(f => add(f, r[f]));
  (r.service_zips || []).forEach(z => add('service_zips', z)); (r.service_cities || []).forEach(z => add('service_cities', z)); (r.service_counties || []).forEach(z => add('service_counties', z));
  (r.category_tags || []).forEach(t => add('category_tags', t)); (r.species || []).forEach(s => add('species', s));
  (r.phones || []).forEach(p => add('phones', p.number, p.purpose === undefined ? '' : p.purpose));
  if (r.is_24h !== undefined) add('is_24h', String(r.is_24h)); add('emergency_verified_on', r.emergency_verified_on); add('emergency_expires', r.emergency_expires);
  if (r.geo) add('geo', [r.geo.lat, r.geo.lon, r.geo.precision, r.geo.source, r.geo.reviewed_on, r.geo.navigation].join(','));
  return x;
}
const LITERAL = { name: 1, website: 1, street_address: 1, city: 1, county: 1, zip: 1, service_zips: 1, phones: 1, hours: 1, species: 1, email: 1, emergency_verified_on: 1, emergency_expires: 1 };
function checkEvidence(r, ev) {
  const e = [], exp = expectedEvidence(r), used = new Set(), date = /^\d{4}-\d{2}-\d{2}$/;
  (r.phones || []).forEach(p => { if (!p.purpose) e.push('phone ' + p.number + ' has no stated purpose'); });
  (Array.isArray(ev) ? ev : []).forEach((x, i) => {
    const tag = 'evidence #' + (i + 1) + ' (' + x.field + ')';
    if (!x.field || !/^https:\/\//.test(x.source_url || '') || !date.test(x.accessed || '')) e.push(tag + ': needs field, https source_url and accessed date');
    if (!x.quote || String(x.quote).trim().length < 3) e.push(tag + ': needs the quoted source text');
    const k = exp.findIndex((y, j) => !used.has(j) && y.field === x.field && norm(x.field, y.value) === norm(x.field, x.value) && (y.purpose === undefined || norm('', y.purpose) === norm('', x.purpose)));
    if (k < 0) { e.push(tag + ': value "' + String(x.value).slice(0, 40) + '"' + (x.purpose ? ' purpose "' + x.purpose + '"' : '') + ' does not match any value this record publishes'); return; }
    used.add(k);
    if (x.quote && LITERAL[x.field]) { const q = String(x.quote), v = exp[k].value; const ok = x.field === 'phones' ? q.replace(/\D/g, '').includes(norm('phones', v)) : x.field === 'website' ? q.toLowerCase().includes(String(v).toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '')) : q.toLowerCase().includes(String(v).toLowerCase()); if (!ok) e.push(tag + ': the quoted source text does not contain the published value'); }
    if (x.source_url && x.field === 'website' && !String(x.source_url).toLowerCase().includes(String(exp[k].value).toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '').replace(/^www\./, ''))) e.push(tag + ': website evidence must come from that website');
  });
  exp.forEach((y, j) => { if (!used.has(j)) e.push('missing evidence for ' + y.field + ' = "' + String(y.value).slice(0, 40) + '"' + (y.purpose ? ' (' + y.purpose + ')' : '')); });
  return e;
}
/* private staging must never live inside the public repo tree */
function assertPrivate(file, root) { const rel = path.relative(root, path.resolve(file)); if (!rel.startsWith('..') && !path.isAbsolute(rel)) { console.error('refused: candidates file ' + file + ' is inside the repository. Keep pending records and evidence in a private candidates file outside the repo (set DIRECTORY_CANDIDATES or pass --candidates).'); process.exit(2); } }
module.exports = { canon, hash, PUBLIC_FIELDS, publicRecord, checkIdentity, checkEvidence, expectedEvidence, assertPrivate, reviewerName, AI_NAME };
/* Validation of service_area and jurisdiction parsing, and of service classes (24/7 hospital, on-call, urgent care, helpline) and their verification fields. */
const E = require('../resource-engine.js');
const fold = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').trim();
const BOUND = ['municipal_shelter', 'county_shelter', 'animal_control'], VERIFY = ['emergency_vet_24h', 'emergency_vet_limited_hours', 'emergency_vet_on_call', 'urgent_care_vet', 'poison_helpline', 'wildlife_official_contact', 'cruelty_reporting', 'rabies_bite_reporting'];
function classChecks(r) {
  const e = [], w = [], t = r.category_tags || [], has = k => t.includes(k), phys = ['emergency_vet_24h', 'emergency_vet_limited_hours', 'urgent_care_vet'].some(has);
  if (has('emergency_vet_24h') && r.is_24h !== true) e.push('24/7 hospital tag without is_24h true (use emergency_vet_limited_hours or emergency_vet_on_call if it is not staffed 24/7)');
  if (!has('emergency_vet_24h') && r.is_24h === true && !/^(helpline|reporting_contact)$/.test(E.serviceKind(r))) e.push('is_24h true without the emergency_vet_24h tag: a 24/7 claim belongs only to a 24/7 hospital');
  if (phys && !r.street_address) w.push('physical hospital or clinic without a street address');
  if (has('emergency_vet_on_call')) { if (r.is_24h === true) e.push('on-call emergency service marked is_24h: on-call is not a staffed 24/7 hospital'); if (!r.hours) e.push('on-call emergency service needs hours text explaining how to reach it'); if (r.street_address && !/on.?call|phone|call/i.test(r.hours || '')) w.push('on-call service with a street address: confirm it is not a walk-in hospital'); }
  if (has('urgent_care_vet') && (has('emergency_vet_24h') || has('emergency_vet_on_call') || has('emergency_vet_limited_hours'))) e.push('urgent care must not also carry an emergency tag: choose the class the source states');
  const helpline = has('poison_helpline'); if (helpline && (phys || has('emergency_vet_on_call'))) e.push('a telephone helpline cannot also be a hospital class');
  if (helpline && r.street_address) w.push('helpline with a street address');
  if (E.serviceKind(r)) { /* 24/7 hospital, on-call, limited-hours or urgent care, or a telephone helpline */ if (r.emergency_gate !== true) e.push('class needs re-verification: set emergency_gate true'); if (!/^\d{4}-\d{2}-\d{2}$/.test(r.emergency_verified_on || '') || !/^\d{4}-\d{2}-\d{2}$/.test(r.emergency_expires || '')) e.push('class needs emergency_verified_on and emergency_expires dates'); else { if (r.emergency_expires < r.emergency_verified_on) e.push('expires before it was verified'); if ((Date.parse(r.emergency_expires) - Date.parse(r.emergency_verified_on)) / 864e5 > 120) w.push('verification window longer than 120 days'); } }
  if (has('exotic_vet')) { const sp = r.species || []; if (!sp.length || sp.every(s => E.UMBRELLA[s])) w.push('exotic vet names no specific species: it will be offered only on an explicit click, never as a confirmed rabbit, ferret, reptile or bird match'); }
  if ((r.species || []).includes('exotic') && (r.species || []).length > 1) w.push('species lists "exotic" with specific species: "exotic" alone confirms nothing');
  return { e, w };
}
function geoChecks(r) {
  const e = [], w = [], p = E.parseJurisdiction(r.jurisdiction), t = r.category_tags || [], bound = BOUND.some(k => t.includes(k)), city = fold(r.city), county = fold(r.county);
  const cities = [city].concat((r.service_cities || []).map(fold)), counties = [county].concat((r.service_counties || []).map(fold));
  if (bound && ['private', 'state', 'national'].includes(p.kind)) e.push('city/county animal service whose jurisdiction reads "' + p.kind + '": it would be offered to the wrong people');
  else if (bound && !['city', 'county'].includes(p.kind)) w.push('city/county animal service whose jurisdiction text does not name a city or county');
  if (p.kind === 'city' && city && !cities.some(c => c === p.names[0] || c.includes(p.names[0]) || p.names[0].includes(c))) (bound ? e : w).push('jurisdiction names ' + p.names[0] + ' but the listing is in ' + r.city + ' and lists no service city for it');
  if (p.kind === 'county' && county && !counties.some(c => c.replace(/ county$/, '') === p.names[0])) w.push('jurisdiction names ' + p.names[0] + ' County but the county field is "' + (r.county || '') + '"');
  const sa = fold(r.service_area);
  E.PLACES.forEach(pl => { if (sa && new RegExp('\\b' + pl + '\\b').test(sa) && !cities.includes(pl) && !fold(r.jurisdiction).includes(pl)) w.push('service_area mentions ' + pl + ' which is not in city or service_cities: city searches for it will not find this listing'); });
  (sa.match(/[a-z. ]+ county/g) || []).forEach(m => { const n = m.trim().replace(/^.*\b(and|in|of|to|serving|the|unincorporated|north|south|east|west)\b /, '').replace(/ county$/, ''); if (n && n.split(' ').length <= 3 && !counties.some(c => c.replace(/ county$/, '') === n) && !(r.service_counties || []).length) w.push('service_area mentions ' + n + ' County which is not in county or service_counties'); });
  return { e, w };
}
module.exports.classChecks = classChecks; module.exports.geoChecks = geoChecks; module.exports.VERIFY = VERIFY;
