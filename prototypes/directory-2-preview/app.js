/* Directory 2.0 prototypes: one shared application core, three layouts (data-variant a | b | c).
   Reads the published dataset through the unchanged resource engine, so every safety, species, jurisdiction, expiry and
   verification rule is the live one. Map pins use demonstration coordinates only (demo-geo.js). Nothing is stored. */
(function (root) {
  var E = root.HappysResourceEngine, G = root.DemoGeo, PAGE = 10;
  function el(t, a, x) { var n = document.createElement(t); if (a) Object.keys(a).forEach(function (k) { if (a[k] === false || a[k] == null) return; n.setAttribute(k, a[k] === true ? '' : a[k]); }); if (x != null) n.textContent = x; return n; }
  function pl(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function fmt(d) { var t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); }
  function cap(s) { return String(s).replace(/_/g, ' ').replace(/^\w/, function (c) { return c.toUpperCase(); }); }
  var KIND = { hospital_24_7: ['24-hour emergency hospital', 'emergency'], emergency_hospital: ['Emergency hospital', 'emergency'], on_call_emergency: ['On-call emergency vet', 'emergency'], emergency_limited_hours: ['Emergency care, limited hours', 'emergency'], urgent_care: ['Urgent care, not an emergency hospital', 'urgent'], helpline: ['Poison helpline, phone advice, not a hospital', 'poison'], reporting_contact: ['Reporting contact, not emergency dispatch', 'reporting'] };
  function kindOf(r) { if (r.information_only) return ['Information only, not a service route', 'info']; var k = KIND[E.serviceKind(r)]; if (k) return k; var t = (r.category_tags || []).join(' '); return [r.type_label || 'Animal resource', /wildlife/.test(t) ? 'wildlife' : 'other']; }
  var CATS = [['emergency', 'Emergency vet'], ['urgent', 'Urgent care'], ['poison', 'Poison helplines'], ['wildlife', 'Wildlife'], ['low-cost', 'Low-cost care'], ['shelter', 'Shelters & public services'], ['foster', 'Foster & rescue'], ['lost', 'Lost & microchip'], ['tnr', 'TNR / TNVR'], ['reporting', 'Animal cruelty reports'], ['exotic', 'Exotic vets'], ['supplies', 'Food & aid'], ['information', 'Information only']];
  var PRIMARY = ['emergency', 'urgent', 'poison', 'wildlife', 'low-cost', 'shelter', 'foster', 'lost'];
  var QUERIES = ['Dog hit by car', 'My dog ate something poisonous', 'Horse emergency Rosenberg', 'Injured bird Galveston', 'Rabbit emergency', 'Urgent care for cats', 'Low-cost spay and neuter', 'Report animal cruelty'];

  function notes(out) { /* the same cautionary wording as the live directory */
    var m = [], a = function (s) { m.push(s); }, sp = out.species ? cap(out.species) : '';
    if (out.nearby) a(out.nearby.total ? pl(out.nearby.total, 'verified listing') + ' outside ' + out.nearby.place + ' ' + (out.nearby.total === 1 ? 'is' : 'are') + ' shown below, labelled. Call first to confirm they can help from where you are.' : 'No verified listing outside ' + out.nearby.place + ' matches either.');
    if (out.notes.indexOf('place-not-listed') > -1) a('No verified listing in this directory mentions ' + out.place + ' yet, so none are shown as local. That does not mean no service exists there.');
    if (out.farPlace) a('This directory covers the Greater Houston area; it has no listings for ' + cap(out.farPlace) + '.');
    if (out.zipIgnored) a('ZIP matching needs verified location data that is not published yet, so the ZIP was not used to filter.');
    if (out.speciesFromQuery) a('Showing only listings that name ' + out.species + ', as if you had chosen that animal.');
    if (out.notes.indexOf('wildlife-direct-care') > -1) a('Showing wildlife rehabilitation centers that take general wildlife. Call first; intake is not promised.');
    if (out.route === 'marine-sea-turtle' || out.route === 'marine-marine-mammal') a('This is a reporting line, not emergency dispatch, and no 24-hour staffing is promised.');
    if (out.route === 'marine-unsupported') a('This directory has no verified contact for seals, sea lions or manatees. Please contact Texas Parks and Wildlife or NOAA Fisheries through their own websites.');
    if (out.route === 'wild-bird') a('Showing wildlife rehabilitators and guidance for wild birds. Call first; intake is not promised.');
    if (out.notes.indexOf('unplaced-word') > -1) a('We could not place a word in your search and no hospitals were added. Choose the animal in Filters, or call a hospital directly.');
    if (out.staleWithheld) a(pl(out.staleWithheld, 'contact') + (out.staleWithheld === 1 ? ' is' : ' are') + ' not shown as a recommended route because availability was not verified recently. Search by name to see it.');
    else if (out.notes.indexOf('no-exact-emergency') > -1) a('No emergency listing matches every part of your search, and none were added automatically. Remove a filter, or call a hospital directly.');
    if (out.notes.indexOf('emergency-zip') > -1) a('Emergency hospitals are shown across the area, with any in ZIP ' + out.zip + ' first, because an emergency hospital may be in a nearby ZIP.');
    return m;
  }
  function miles(a, b) { var R = 3958.8, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) * Math.sin(dn / 2); return 2 * R * Math.asin(Math.sqrt(x)); }

  function init(rootEl) {
    var V = rootEl.dataset.variant || 'a', H = function (n) { return rootEl.querySelector('[data-hook="' + n + '"]'); }, q = new URLSearchParams(location.search);
    var S = { q: q.get('q') || '', cats: (q.get('cat') || '').split(',').filter(Boolean), species: q.get('animal') || 'all', loc: q.get('loc') || '', place: null, user: null, info: q.get('info') !== '0', shown: PAGE, sel: null, view: q.get('view') === 'list' ? 'list' : 'map', showUnconf: false, mappedOnly: q.get('mapped') === '1' };
    var built, records, pinById = {}, map = null, last = null;
    var CFG = { demo: q.get('demo') !== '0', fixture: q.get('geo') === 'fixture' };
    function validGeo(g) { return g && isFinite(g.lat) && isFinite(g.lon) && Math.abs(g.lat) <= 90 && Math.abs(g.lon) <= 180; }
    /* A pin comes only from a published, valid `geo` ({lat, lon}) on the record. Without one, a DEMONSTRATION position is used only while demo mode is on (the default in this preview, off in production), and never for information-only listings. */
    function geoOf(r) { if (validGeo(r.geo)) return { lat: r.geo.lat, lon: r.geo.lon, verified: true }; if (CFG.demo && !r.information_only) { var p = G.pin(r); if (p) return { lat: p.lat, lon: p.lon, demo: true }; } return null; }
    var list = H('list'), status = H('status'), count = H('count'), search = H('search'), locIn = H('loc'), chipsEl = H('chips'), adv = H('adv'), advBtn = H('advbtn'), detail = H('detail');
    var live = el('p', { class: 'sr-only', role: 'status', 'aria-live': 'polite' }); rootEl.appendChild(live);

    /* ---------- search and location fields with accessible autocomplete ---------- */
    function suggest(input, items, pick, id) {
      var box = el('ul', { class: 'ac', role: 'listbox', id: id, hidden: true }), idx = -1, cur = [];
      input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', id); input.parentNode.appendChild(box);
      function close() { box.hidden = true; input.setAttribute('aria-expanded', 'false'); idx = -1; input.removeAttribute('aria-activedescendant'); }
      function paint() { box.textContent = ''; cur.forEach(function (it, i) { var li = el('li', { role: 'option', id: id + '-' + i, 'aria-selected': String(i === idx) }); li.appendChild(el('span', { class: 'ac-t' }, it.type)); li.appendChild(el('span', null, it.label)); li.addEventListener('mousedown', function (e) { e.preventDefault(); pick(it); close(); }); box.appendChild(li); }); box.hidden = !cur.length; input.setAttribute('aria-expanded', String(!!cur.length)); if (idx > -1) input.setAttribute('aria-activedescendant', id + '-' + idx); }
      input.addEventListener('input', function () { cur = items(input.value); idx = -1; paint(); });
      input.addEventListener('focus', function () { cur = items(input.value); paint(); });
      input.addEventListener('blur', function () { setTimeout(close, 120); });
      input.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' && cur.length) { e.preventDefault(); idx = (idx + 1) % cur.length; paint(); } else if (e.key === 'ArrowUp' && cur.length) { e.preventDefault(); idx = (idx - 1 + cur.length) % cur.length; paint(); } else if (e.key === 'Enter' && idx > -1) { e.preventDefault(); pick(cur[idx]); close(); } else if (e.key === 'Escape') close(); });
    }
    function sugItems(text) {
      var t = text.trim().toLowerCase(), out = [], seen = {}; function add(type, label, act) { var k = type + label; if (seen[k]) return; seen[k] = 1; out.push({ type: type, label: label, act: act }); }
      if (t.length < 2) { suggestedQueries().slice(0, 6).forEach(function (s) { add('Try', s, { q: s }); }); return out; }
      suggestedQueries().filter(function (s) { return s.toLowerCase().indexOf(t) > -1; }).slice(0, 3).forEach(function (s) { add('Search', s, { q: s }); });
      CATS.filter(function (c) { return c[1].toLowerCase().indexOf(t) > -1; }).slice(0, 3).forEach(function (c) { add('Service', c[1], { cat: c[0] }); });
      Object.keys(G.CITY).filter(function (c) { return c.indexOf(t) === 0; }).slice(0, 3).forEach(function (c) { add('Place', cap(c), { loc: cap(c) }); });
      records.filter(function (r) { return r.name.toLowerCase().indexOf(t) > -1; }).slice(0, 4).forEach(function (r) { add(r.information_only ? 'Organization (info)' : 'Organization', r.name, { q: r.name }); });
      return out;
    }
    var sq = null; function suggestedQueries() { if (sq) return sq; sq = QUERIES.filter(function (s) { var o = E.search(built, { query: s }); return o.results.length || (o.nearby && o.nearby.results.length); }); return sq; }
    function locItems(text) { var t = text.trim().toLowerCase(), out = []; if (!t) return Object.keys(G.CITY).slice(0, 6).map(function (c) { return { type: 'Place', label: cap(c), act: { loc: cap(c) } }; }); Object.keys(G.CITY).filter(function (c) { return c.indexOf(t) === 0; }).slice(0, 6).forEach(function (c) { out.push({ type: 'Place', label: cap(c), act: { loc: cap(c) } }); }); return out; }
    function apply(act) { if (act.q != null) { S.q = act.q; search.value = act.q; } if (act.cat) { if (S.cats.indexOf(act.cat) < 0) S.cats.push(act.cat); } if (act.loc) { setLoc(act.loc); } S.shown = PAGE; S.sel = null; run(true); }

    function setLoc(text) {
      S.loc = text; locIn.value = text; S.user = text === 'Near me' ? S.user : S.user; var t = text.trim(), p = null, msg = ''; S.zip = ''; S.place = null;
      if (t) { var z = t.match(/\b(\d{5})\b/), city = Object.keys(G.CITY).filter(function (c) { return t.toLowerCase().indexOf(c) > -1; })[0]; var pp = G.place(t);
        if (pp && pp.kind === 'zip') { S.zip = pp.zip; p = pp; msg = pp.ll ? 'ZIP ' + pp.zip + ': map centres on ' + cap(pp.name) + ' (approximate, demonstration).' : 'ZIP ' + pp.zip + ' has no demonstration centre in this prototype; the engine\'s ZIP rule still applies.'; }
        else if (city) { p = { kind: 'city', name: city, ll: G.CITY[city] }; if (/^\d/.test(t)) msg = 'Street addresses are not geocoded in this prototype (no provider is enabled). Using the city, ' + cap(city) + ', as a search hint only.'; else msg = 'Using ' + cap(city) + ' as a search hint. Confirm which agency covers your address.'; if (z) S.zip = z[1]; }
        else if (pp && pp.kind === 'address') msg = 'Street addresses are not geocoded in this prototype (no provider is enabled). Enter a city or ZIP.';
        else msg = 'We do not recognise that place. Try a Greater Houston city or ZIP.'; }
      S.place = p; H('locmsg') && (H('locmsg').textContent = msg);
    }
    function useLocation() {
      var msg = H('locmsg'); if (!navigator.geolocation) { msg.textContent = 'This browser cannot share your location.'; return; }
      msg.textContent = 'Asking your browser for permission…';
      navigator.geolocation.getCurrentPosition(function (p) { S.user = { lat: p.coords.latitude, lon: p.coords.longitude }; S.place = null; S.zip = ''; S.loc = ''; locIn.value = 'Near me (this visit only)'; msg.textContent = 'Using your location in this tab only. It is not stored or sent anywhere. Distances are straight-line and use demonstration pin positions.'; if (map) map.setUser(S.user); run(true); if (map && V !== 'c') map.fit(); }, function (e) { msg.textContent = e.code === 1 ? 'Location permission was declined. Enter a city or ZIP instead.' : 'Your location could not be read. Enter a city or ZIP instead.'; }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 });
    }

    /* ---------- chips, advanced filters ---------- */
    function buildChips() {
      chipsEl.textContent = ''; var all = el('button', { type: 'button', class: 'chip', 'data-cat': 'all' }, 'All'); chipsEl.appendChild(all);
      PRIMARY.forEach(function (k) { var c = CATS.filter(function (x) { return x[0] === k; })[0]; chipsEl.appendChild(el('button', { type: 'button', class: 'chip' + (k === 'emergency' ? ' chip-em' : ''), 'data-cat': k }, c[1])); });
      chipsEl.addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (!b) return; var k = b.dataset.cat; if (k === 'all') S.cats = []; else { var i = S.cats.indexOf(k); if (i > -1) S.cats.splice(i, 1); else S.cats.push(k); } S.shown = PAGE; S.sel = null; run(true); });
    }
    function buildAdv() {
      adv.textContent = ''; var sp = {}; records.forEach(function (r) { (r.species || []).forEach(function (s) { sp[s] = 1; }); }); var sel = el('select', { id: V + '-animal' }); sel.appendChild(el('option', { value: 'all' }, 'Any animal'));
      ['dog', 'cat', 'rabbit', 'ferret', 'horse', 'bird', 'reptile', 'small_mammal', 'exotic'].filter(function (s) { return sp[s]; }).forEach(function (s) { sel.appendChild(el('option', { value: s }, cap(s))); }); sel.value = S.species; sel.addEventListener('change', function () { S.species = sel.value; S.shown = PAGE; run(true); });
      var f = el('div', { class: 'adv-field' }); f.appendChild(el('label', { for: V + '-animal' }, 'Animal')); f.appendChild(sel); adv.appendChild(f);
      var fs = el('fieldset', { class: 'adv-field' }); fs.appendChild(el('legend', null, 'Service types')); var g = el('div', { class: 'adv-checks' });
      CATS.forEach(function (c) { var l = el('label', { class: 'chk' }), i = el('input', { type: 'checkbox', value: c[0] }); i.checked = S.cats.indexOf(c[0]) > -1; i.addEventListener('change', function () { var k = S.cats.indexOf(c[0]); if (i.checked && k < 0) S.cats.push(c[0]); if (!i.checked && k > -1) S.cats.splice(k, 1); S.shown = PAGE; run(true); }); l.appendChild(i); l.appendChild(el('span', null, c[1])); g.appendChild(l); }); fs.appendChild(g); adv.appendChild(fs);
      var l2 = el('label', { class: 'chk' }), i2 = el('input', { type: 'checkbox' }); i2.checked = S.info; i2.addEventListener('change', function () { S.info = i2.checked; S.shown = PAGE; run(true); }); l2.appendChild(i2); l2.appendChild(el('span', null, 'Include information-only listings (name, description and link only)')); adv.appendChild(l2);
      var l3 = el('label', { class: 'chk' }), i3 = el('input', { type: 'checkbox', 'data-mapped': '' }); i3.checked = S.mappedOnly; i3.addEventListener('change', function () { S.mappedOnly = i3.checked; S.shown = PAGE; run(true); }); l3.appendChild(i3); l3.appendChild(el('span', null, 'Only listings that have a map location')); adv.appendChild(l3);
      var clr = el('button', { type: 'button', class: 'btn-ghost' }, 'Clear all filters'); clr.addEventListener('click', function () { S.q = ''; search.value = ''; S.cats = []; S.species = 'all'; S.info = true; S.mappedOnly = false; setLoc(''); S.user = null; if (map) map.setUser(null); S.shown = PAGE; S.sel = null; run(true); }); adv.appendChild(clr);
    }
    function syncControls() {
      chipsEl.querySelectorAll('[data-cat]').forEach(function (b) { var k = b.dataset.cat; b.setAttribute('aria-pressed', String(k === 'all' ? !S.cats.length : S.cats.indexOf(k) > -1)); });
      adv.querySelectorAll('input[type=checkbox][value]').forEach(function (i) { i.checked = S.cats.indexOf(i.value) > -1; }); var s = adv.querySelector('select'); if (s) s.value = S.species; var mo = adv.querySelector('[data-mapped]'); if (mo) mo.checked = S.mappedOnly;
      var n = (S.species !== 'all' ? 1 : 0) + S.cats.filter(function (c) { return PRIMARY.indexOf(c) < 0; }).length + (S.info ? 0 : 1) + (S.mappedOnly ? 1 : 0); advBtn.querySelector('b').textContent = n ? n : '';
    }

    /* ---------- cards ---------- */
    function pinFor(r) { var p = pinById[r.id]; return p || null; }
    function card(item, o) {
      o = o || {}; var r = item.record || item, k = kindOf(r), c = el('article', { class: 'pc pc-' + k[1] + (o.compact ? ' pc-compact' : ''), 'data-id': r.id, 'data-resource-entry': '' });
      var top = el('div', { class: 'pc-top' }); top.appendChild(el('span', { class: 'badge b-' + k[1] }, k[0])); if (o.outside) top.appendChild(el('span', { class: 'badge b-out' }, 'Outside ' + o.outside)); if (o.unconf) top.appendChild(el('span', { class: 'badge b-out' }, 'Animal not confirmed: call first'));
      c.appendChild(top); c.appendChild(el('h3', { tabindex: '-1' }, r.name));
      var meta = [r.city || r.service_area, r.species && r.species.length && !r.information_only ? r.species.map(cap).join(', ') : ''].filter(Boolean).join(' · '); if (meta) c.appendChild(el('p', { class: 'pc-meta' }, meta));
      c.appendChild(el('p', { class: 'pc-sum' }, r.information_only ? r.summary : (r.summary || '')));
      var emerg = ['emergency', 'urgent', 'poison', 'reporting'].indexOf(k[1]) > -1 || /wildlife/.test(k[1]) && r.emergency_gate;
      if (r.hours) c.appendChild(el('p', { class: 'pc-hours' }, 'Hours as published: ' + r.hours + (r.emergency_verified_on ? ' (last verified ' + fmt(r.emergency_verified_on) + ')' : '')));
      if (emerg) c.appendChild(el('p', { class: 'pc-warn' }, 'This page cannot check whether it is open or accepting animals right now. Call before you travel.'));
      var pin = pinFor(r), act = el('div', { class: 'pc-act' });
      if (r.phones && r.phones[0]) { var ph = r.phones[0].number, a = el('a', { class: 'btn-call', href: 'tel:+1' + ph.replace(/\D/g, '').replace(/^1/, '') }, 'Call ' + ph); act.appendChild(a); }
      if (r.website) act.appendChild(el('a', { class: 'btn-link', href: r.website, target: '_blank', rel: 'noopener', 'aria-label': 'Official website for ' + r.name + ' (opens in a new tab)' }, 'Official website ↗'));
      if (pin && !o.noMap) { var mb = el('button', { type: 'button', class: 'btn-ghost', 'data-showmap': '' }, 'Show on map'); mb.addEventListener('click', function (e) { e.stopPropagation(); if (S.view === 'list' && V === 'c') setView('map'); select(r.id, 'list'); }); act.appendChild(mb); }
      var det = el('details', { class: 'pc-det' }); det.appendChild(el('summary', null, 'More details')); var dl = el('dl');
      function row(t, d) { if (!d) return; dl.appendChild(el('dt', null, t)); dl.appendChild(el('dd', null, d)); }
      row('Limits', r.limitations); row('Area', r.service_area); row('Animals', r.information_only ? 'Not stated (information only)' : (r.species || []).map(cap).join(', ')); row('Last checked', r.last_checked && fmt(r.last_checked)); var rv = r.release && r.release.independent_review; row('Independent review', rv && (rv.reviewer + ', ' + fmt(rv.date)));
      if (pin && pin.verified) row('Map position', 'Independently verified public location.'); else if (pin) row('Map position', 'Demonstration location only. Not the organization\'s verified address.'); else row('Map position', r.information_only ? 'Information-only listing: no map pin.' : 'No verified coordinates yet: listed here, not pinned.');
      if (S.user && pin) row('Distance', '≈ ' + miles(S.user, pin).toFixed(1) + ' mi straight-line from you' + (pin.verified ? '' : ' (demonstration pin)')); det.appendChild(dl); c.appendChild(act); c.appendChild(det);
      c.addEventListener('click', function (e) { if (e.target.closest('a,button,summary,details')) return; select(r.id, 'list'); }); c.addEventListener('pointerenter', function () { if (map) map.hover(r.id); }); c.addEventListener('pointerleave', function () { if (map) map.hover(null); });
      return c;
    }

    /* ---------- run, render ---------- */
    function groupOf(r) { var k = kindOf(r)[1]; return k === 'emergency' ? 'emergency' : k === 'urgent' ? 'urgent' : k === 'poison' ? 'poison' : k === 'wildlife' ? 'wildlife' : k === 'reporting' ? 'reporting' : 'other'; }
    function compute() {
      var qq = S.q.trim(); if (S.place && S.place.kind === 'city' && qq.toLowerCase().indexOf(S.place.name) < 0) qq = (qq + ' ' + S.place.name).trim();
      var out = E.search(built, { query: qq, categories: S.cats, species: S.species, zip: S.zip || '' }); if (!S.info) { out.results = out.results.filter(function (x) { return !x.record.information_only; }); } if (S.mappedOnly) out.results = out.results.filter(function (x) { return geoOf(x.record); });
      return out;
    }
    function run(announce) {
      var out = last = compute(), res = out.results, mapped = [], nb = out.nearby && out.nearby.results || [];
      pinById = {}; res.concat(nb).forEach(function (x) { var p = geoOf(x.record); if (p) { var o = { id: x.record.id, lat: p.lat, lon: p.lon, label: x.record.name, group: groupOf(x.record), verified: !!p.verified }; pinById[x.record.id] = o; mapped.push(o); } });
      var filtered = !!(S.q.trim() || S.cats.length || S.species !== 'all' || S.place || S.user || !S.info || S.mappedOnly);
      list.textContent = ''; var frag = document.createDocumentFragment();
      res.slice(0, S.shown).forEach(function (x) { frag.appendChild(card(x)); }); list.appendChild(frag);
      if (out.unconfirmed && out.unconfirmed.length) { var ub = el('button', { type: 'button', class: 'btn-more', 'aria-expanded': String(S.showUnconf) }, (S.showUnconf ? 'Hide ' : 'Show ') + pl(out.unconfirmed.length, 'listing') + ' that ' + (out.unconfirmed.length === 1 ? 'has' : 'have') + ' not confirmed ' + (out.species || 'this animal') + ' (call first)'); ub.addEventListener('click', function () { S.showUnconf = !S.showUnconf; run(); }); list.appendChild(ub); if (S.showUnconf) out.unconfirmed.forEach(function (r) { list.appendChild(card({ record: r }, { unconf: true })); }); }
      if (res.length > S.shown) { var more = el('button', { type: 'button', class: 'btn-more', 'data-more': '' }, 'Show 10 more'); more.addEventListener('click', function () { var prev = S.shown; S.shown += PAGE; run(); var f = list.querySelectorAll('.pc')[prev]; if (f) f.querySelector('h3').focus(); }); list.appendChild(more); }
      if (nb.length) { list.appendChild(el('p', { class: 'pc-note', role: 'note' }, 'Outside ' + out.nearby.place + ' (call first):')); nb.forEach(function (x) { list.appendChild(card(x, { outside: out.nearby.place })); }); }
      if (out.choice && !res.length) { var cw = el('div', { class: 'pc-note' }); cw.appendChild(el('p', null, 'Is this a wild bird or a pet bird? They go to different places, so please choose:')); out.choice.forEach(function (c) { var b = el('button', { type: 'button', class: 'btn-more' }, c.label); b.addEventListener('click', function () { S.q = c.query; search.value = c.query; run(true); }); cw.appendChild(b); }); list.appendChild(cw); }
      if (!res.length && !nb.length && !(out.choice)) { var em = el('div', { class: 'pc-note' }); em.appendChild(el('p', null, 'Our directory has no verified listing that matches. This does not mean no service exists. Loosen a filter, shorten the search, or call a veterinary hospital directly.')); if (out.alternatives && out.alternatives.length) { em.appendChild(el('p', null, 'Official routes (your city or ZIP is only a hint, so confirm which agency covers your address):')); var ul = el('ul'); out.alternatives.forEach(function (a) { var li = el('li'); li.appendChild(el('a', { href: a.href }, a.label)); ul.appendChild(li); }); em.appendChild(ul); } list.appendChild(em); }
      var nt = notes(out); status.textContent = nt.join(' '); status.hidden = !nt.length;
      var tot = res.length + nb.length, onMap = mapped.length; count.hidden = !filtered; count.textContent = filtered ? pl(res.length, 'match') + (res.length === 1 ? '' : '') + (onMap ? ' · ' + onMap + ' on the map' + (mapped.every(function (m) { return m.verified; }) ? '' : ' (demonstration pins)') : ' · none have a map pin') : '';
      var mt = H('maptext'); if (mt) { mt.hidden = !filtered; mt.textContent = !filtered ? '' : onMap ? pl(onMap, 'result') + ' on the map. Helplines, information-only and unmapped listings are in the list.' : 'None of these results has a map position; all are in the list.'; }
      var ovl = rootEl.querySelector('.mm-empty'); if (ovl) { ovl.hidden = !!mapped.length; ovl.querySelector('[data-empty-text]').textContent = res.length || nb.length ? (CFG.demo || CFG.fixture ? 'None of these results has a map position.' : 'No independently verified map locations are published for these results yet.') + ' Every result is still in the list.' : 'No results match.'; }
      if (map) { map.setPins(mapped); if (announce) map.fit(); if (S.sel && pinById[S.sel]) map.select(S.sel); }
      if (S.sel) markSel(); syncControls(); if (announce) live.textContent = res.length ? pl(res.length, 'result') + ' found.' : 'No verified listings match.';
      var rc = H('resultcount'); if (rc) rc.textContent = filtered ? pl(res.length, 'result') : '';
    }
    function markSel() { list.querySelectorAll('.pc').forEach(function (c) { var on = c.dataset.id === S.sel; c.classList.toggle('is-sel', on); on ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current'); }); }
    function select(id, from) {
      S.sel = id; if (from === 'map') { var idx = last.results.findIndex(function (x) { return x.record.id === id; }); if (idx >= S.shown) { S.shown = Math.ceil((idx + 1) / PAGE) * PAGE; run(); } }
      markSel(); var c = list.querySelector('.pc[data-id="' + id + '"]'); if (c && from === 'map') c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (map) map.select(id, from === 'list');
      if (S.view === 'map') openDetail(id); var rec = records.filter(function (r) { return r.id === id; })[0]; if (rec) live.textContent = 'Selected ' + rec.name;
    }
    function closeDetail() { var id = S.sel; rootEl.dataset.detail = 'closed'; S.sel = null; markSel(); if (map) { map.sel = null; map.draw(); } var c = id && list.querySelector('.pc[data-id="' + id + '"] h3'); if (c) c.focus(); }
    function openDetail(id) { var r = records.filter(function (x) { return x.id === id; })[0]; if (!r) return; detail.textContent = ''; var x = el('button', { type: 'button', class: 'btn-ghost det-close', 'aria-label': 'Close details' }, 'Close ✕'); x.addEventListener('click', closeDetail); detail.appendChild(x); detail.appendChild(card({ record: r }, { noMap: true })); var d = detail.querySelector('details'); if (d) d.open = true; rootEl.dataset.detail = 'open'; }
    function setView(v) { S.view = v; rootEl.dataset.view = v; if (v === 'list') { rootEl.dataset.sheet = 'full'; rootEl.dataset.detail = 'closed'; } else if (rootEl.dataset.sheet === 'full') rootEl.dataset.sheet = 'half'; var mh2 = H('map'); if (mh2) mh2.setAttribute('aria-hidden', String(v === 'list')); var shb = H('sheetbtn'); if (shb) shb.setAttribute('aria-expanded', String(rootEl.dataset.sheet !== 'peek')); rootEl.querySelectorAll('[data-viewbtn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.viewbtn === v || (v === 'split' && b.dataset.viewbtn === 'list'))); }); if (map) setTimeout(function () { map.draw(); if (v === 'map') map.fit(); }, 30); }

    /* ---------- emergency guide (third entry point) ---------- */
    function emergencyGuide() {
      var dlg = H('emdialog'); if (!dlg) return; var st = { what: null, animal: null }; var body = dlg.querySelector('[data-em-body]');
      var WHAT = [['pet', 'My pet is injured or very sick'], ['poison', 'My pet may have been poisoned'], ['wild', 'An injured wild animal or wild bird'], ['report', 'Cruelty, bite or a stray needing official help']];
      var ANIMALS = [['dog', 'Dog'], ['cat', 'Cat'], ['rabbit', 'Rabbit'], ['ferret', 'Ferret'], ['horse', 'Horse'], ['pet bird', 'Pet bird'], ['reptile', 'Reptile'], ['guinea pig', 'Small mammal']];
      function head(t) { body.textContent = ''; body.appendChild(el('h2', { id: 'em-title', tabindex: '-1' }, t)); body.firstChild.focus(); }
      function choose(list, cb, label) { var u = el('div', { class: 'em-choices' }); list.forEach(function (x) { var b = el('button', { type: 'button', class: 'em-choice' }, x[1]); b.addEventListener('click', function () { cb(x[0], x[1]); }); u.appendChild(b); }); body.appendChild(u); }
      function s1() { head('What is happening?'); body.appendChild(el('p', { class: 'em-safe' }, 'If a person is in danger, call 911. This guide is not emergency dispatch and cannot check whether a hospital is open or accepting animals.')); choose(WHAT, function (k) { st.what = k; if (k === 'report') s3(); else s2(); }); }
      function s2() { head(st.what === 'wild' ? 'Which kind of animal?' : 'Which animal?'); if (st.what === 'wild') { choose([['injured wildlife', 'Wild mammal, reptile or other'], ['injured wild bird', 'Wild bird'], ['injured sea turtle', 'Sea turtle'], ['stranded dolphin', 'Dolphin or whale']], function (k) { st.animal = k; s3(); }); } else choose(ANIMALS, function (k) { st.animal = k; s3(); }); back(s1); }
      function back(f) { var b = el('button', { type: 'button', class: 'btn-ghost' }, '← Back'); b.addEventListener('click', f); body.appendChild(b); }
      function s3() { head('Where are you? (optional)'); var inp = el('input', { type: 'text', id: 'em-loc', placeholder: 'City or ZIP, e.g. Katy or 77494', autocomplete: 'off', 'aria-label': 'City or ZIP' }); var w = el('div', { class: 'em-loc' }); w.appendChild(inp); body.appendChild(w); var row = el('div', { class: 'em-row' }); var go = el('button', { type: 'button', class: 'btn-primary' }, 'Show emergency options'); var me = el('button', { type: 'button', class: 'btn-ghost' }, 'Use my location'); var sk = el('button', { type: 'button', class: 'btn-ghost' }, 'Skip: show the whole area'); row.appendChild(go); row.appendChild(me); row.appendChild(sk); body.appendChild(row); var msg = el('p', { class: 'em-msg', role: 'status' }); body.appendChild(msg); back(st.what === 'report' ? s1 : s2);
        go.addEventListener('click', function () { var p = G.place(inp.value); results(inp.value.trim(), p, msg); }); sk.addEventListener('click', function () { results('', null); }); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go.click(); });
        me.addEventListener('click', function () { if (!navigator.geolocation) { msg.textContent = 'This browser cannot share your location.'; return; } msg.textContent = 'Asking your browser for permission…'; navigator.geolocation.getCurrentPosition(function (p) { S.user = { lat: p.coords.latitude, lon: p.coords.longitude }; results('', null, null, true); }, function () { msg.textContent = 'Location was not shared. Enter a city or ZIP, or skip.'; }, { timeout: 8000, maximumAge: 0 }); }); }
      function section(title, sub, items, cls) { var s = el('section', { class: 'em-sec ' + (cls || '') }); s.appendChild(el('h3', null, title)); if (sub) s.appendChild(el('p', { class: 'em-sub' }, sub)); if (!items.length) s.appendChild(el('p', { class: 'em-none' }, 'No verified listing in this directory matches. This does not mean none exists: call a veterinary hospital directly.')); items.forEach(function (x) { s.appendChild(card(x, { compact: true, noMap: true })); }); body.appendChild(s); }
      function q(text, place, zip) { var o = { query: (text + (place && place.kind === 'city' ? ' ' + place.name : '')).trim() }; if (zip) o.zip = zip; return E.search(built, o); }
      var HOSP = { hospital_24_7: 1, emergency_hospital: 1, on_call_emergency: 1, emergency_limited_hours: 1 };
      function results(text, place, msg, near) {
        if (text && (!place || place.kind === 'unknown' || place.kind === 'address')) { var c = Object.keys(G.CITY).filter(function (k) { return text.toLowerCase().indexOf(k) > -1; })[0]; place = c ? { kind: 'city', name: c } : null; if (!c && !/\b\d{5}\b/.test(text) && msg) { msg.textContent = 'We could not match that place. Enter a Greater Houston city or ZIP, or skip.'; return; } }
        var zip = (text.match(/\b(\d{5})\b/) || [])[1] || ''; if (place && place.kind === 'zip') place = null; head('Your emergency options'); body.appendChild(el('p', { class: 'em-safe' }, 'If a person is in danger, call 911. Listings are shown as published and were last verified on the dates shown. This page cannot check whether any place is open or accepting animals today: call before you travel.'));
        var a = st.animal;
        if (st.what === 'pet' || st.what === 'poison') {
          var emq = q(a + ' emergency', place, zip), hosp = emq.results.filter(function (x) { return HOSP[E.serviceKind(x.record)]; });
          if (st.what === 'poison') { var po = q('poison control', null, ''); section('Poison helplines', 'Telephone advice. These are not hospitals and cannot treat your animal. Have the product name ready.', po.results.filter(function (x) { return E.serviceKind(x.record) === 'helpline'; }), 'em-poison'); }
          section('Emergency hospitals', 'Veterinary hospitals that publish emergency care. Hospitals marked limited hours are not open around the clock.', hosp, 'em-hosp');
          var ur = q('urgent care ' + a, place, zip).results.filter(function (x) { return E.serviceKind(x.record) === 'urgent_care'; }); section('Urgent care: not an emergency hospital', 'For problems that are urgent but not life-threatening. These clinics are not 24-hour emergency hospitals and may turn away critical cases.', ur, 'em-urg');
          var mm = emq.notes.indexOf('no-exact-emergency') > -1 || emq.nearby; if (mm) body.appendChild(el('p', { class: 'em-sub' }, notes(emq).join(' ')));
        } else if (st.what === 'wild') { var w = q(a, place, zip); section('Wildlife and reporting help', 'Call first: rehabilitators decide on intake. A reporting line is not emergency dispatch.', w.results, 'em-wild'); if (w.choice) body.appendChild(el('p', { class: 'em-sub' }, 'Pet bird or wild bird? Go back and choose Pet bird or Wild bird.')); body.appendChild(el('p', { class: 'em-sub' }, notes(w).join(' ')));
        } else { var rp = q('report animal cruelty', place, zip); section('Reporting services', 'These are reporting routes, not emergency dispatch. Response is decided by the agency.', rp.results.filter(function (x) { return E.serviceKind(x.record) === 'reporting_contact' || /animal_control|cruelty|rabies|shelter/.test((x.record.category_tags || []).join()); }), 'em-rep'); if (rp.alternatives && rp.alternatives.length) { var u = el('ul', { class: 'em-alt' }); rp.alternatives.forEach(function (alt) { var li = el('li'); li.appendChild(el('a', { href: alt.href }, alt.label)); u.appendChild(li); }); body.appendChild(u); } }
        var r = el('div', { class: 'em-row' }), again = el('button', { type: 'button', class: 'btn-ghost' }, 'Start again'); again.addEventListener('click', s1); r.appendChild(again); body.appendChild(r);
      }
      s1(); if (!dlg.open) dlg.showModal();
    }

    /* ---------- boot ---------- */
    Promise.all([fetch('../../data/resource-directory.json', { credentials: 'omit' }).then(function (r) { return r.json(); }), CFG.fixture ? fetch('geo-fixture.json', { credentials: 'omit' }).then(function (r) { return r.json(); }) : Promise.resolve(null)]).then(function (pair) {
      var d = pair[0]; if (pair[1]) d.records.forEach(function (r) { var g = pair[1].geo[r.id]; if (g) r.geo = { lat: g.lat, lon: g.lon }; });
      records = d.records; built = E.build(records, { preview: true }); var mh = H('map');
      if (mh) { map = new root.MiniMap(mh, { onSelect: function (id) { select(id, 'map'); }, onHover: function (id) { list.querySelectorAll('.pc').forEach(function (c) { c.classList.toggle('is-hov', c.dataset.id === id); }); } }); }
      var att = mh && mh.querySelector('.mm-att'); if (att) att.textContent = CFG.fixture ? 'Synthetic test coordinates · schematic basemap, no tiles' : CFG.demo ? 'Demonstration positions · schematic basemap, no tiles' : 'Verified locations only · schematic basemap, no tiles';
      var gn = H('geonote'); if (gn) gn.textContent = CFG.fixture ? 'Synthetic test coordinates from the import-workflow fixture. Not real locations.' : CFG.demo ? 'Map pins are demonstration positions for the preview. No verified coordinates are published yet.' : 'Only independently verified locations are mapped. None are published yet, so every listing is in the list.';
      if (mh) { var ov = el('div', { class: 'mm-empty', hidden: true }); ov.appendChild(el('p', { 'data-empty-text': '' }, '')); var ob = el('button', { type: 'button', class: 'btn-primary' }, 'Show the list'); ob.addEventListener('click', function () { setView('list'); }); ov.appendChild(ob); mh.appendChild(ov); }
      if (map) map.onFit = function () { padMap(); };
      buildChips(); buildAdv(); search.value = S.q; if (S.loc) setLoc(S.loc); locIn.value = S.loc;
      suggest(search, sugItems, function (it) { apply(it.act); }, V + '-ac-q'); suggest(locIn, locItems, function (it) { apply(it.act); }, V + '-ac-l');
      H('searchform').addEventListener('submit', function (e) { e.preventDefault(); S.q = search.value; setLoc(locIn.value === 'Near me (this visit only)' ? '' : locIn.value); if (locIn.value === 'Near me (this visit only)') { setLoc(''); locIn.value = ''; } S.shown = PAGE; S.sel = null; run(true); });
      H('usemap') && 0; H('useloc').addEventListener('click', useLocation);
      advBtn.addEventListener('click', function () { var o = adv.hidden; adv.hidden = !o; advBtn.setAttribute('aria-expanded', String(o)); });
      var eb = rootEl.querySelectorAll('[data-hook="emergency"]'); eb.forEach(function (b) { b.addEventListener('click', emergencyGuide); });
      var ed = H('emdialog'); if (ed) ed.querySelector('[data-em-close]').addEventListener('click', function () { ed.close(); });
      rootEl.querySelectorAll('[data-viewbtn]').forEach(function (b) { b.addEventListener('click', function () { setView(b.dataset.viewbtn); }); });
      var sh = H('sheetbtn'); if (sh) sh.addEventListener('click', function () { var s = rootEl.dataset.sheet === 'full' ? 'peek' : rootEl.dataset.sheet === 'half' ? 'full' : 'half'; rootEl.dataset.sheet = s; sh.setAttribute('aria-expanded', String(s !== 'peek')); });
      rootEl.dataset.view = S.view; rootEl.dataset.sheet = 'half'; rootEl.dataset.detail = 'closed'; setView(S.view); document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && rootEl.dataset.detail === 'open' && !document.querySelector('dialog[open]')) { e.preventDefault(); closeDetail(); } }); run(true); if (map && S.view !== 'list') map.fit(); var sc = rootEl.querySelector('.searchcard'); function padMap() { if (!map || !sc) return; var st = rootEl.querySelector('.stage').getBoundingClientRect(), pn = rootEl.querySelector('.panel').getBoundingClientRect(), cd = sc.getBoundingClientRect(); map.pad = S.view === 'list' ? { t: 0, r: 0, b: 0, l: 0 } : innerWidth < 900 ? { t: Math.round(cd.bottom - st.top + 8), r: 0, b: Math.round(st.bottom - pn.top + 8), l: 0 } : { t: 72, r: 0, b: 0, l: Math.round(pn.right - st.left + 12) }; }
      root.__padMap = padMap; function topPos() { rootEl.style.setProperty('--ptop', Math.round(sc.getBoundingClientRect().bottom - rootEl.querySelector('.stage').getBoundingClientRect().top + 12) + 'px'); } topPos(); if (root.ResizeObserver) new ResizeObserver(topPos).observe(sc); padMap(); if (map && S.view !== 'list') map.fit(); window.addEventListener('resize', padMap); rootEl.setAttribute('data-ready', '');
      root.__dir2 = { S: S, run: run, select: select, records: records, setLoc: setLoc, emergency: emergencyGuide };
    });
  }
  document.querySelectorAll('[data-variant]').forEach(init);
})(window);
