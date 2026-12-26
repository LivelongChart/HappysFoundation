/* Directory 2.0 prototypes: one shared application core, three layouts (data-variant a | b | c).
   Reads the published dataset through the unchanged resource engine, so every safety, species, jurisdiction, expiry and
   verification rule is the live one. Map pins come only from the reviewed coordinate batch loaded from geo-batch1.json (preview data, never written to the published directory). Nothing is stored. Every card, detail panel and emergency-guide entry is built from the engine's search output (the same safety-gated copy the live directory shows), never from the raw record list. The device location stays in memory, is used only for distances in the list, and is never drawn on or used to centre the map. */
(function (root) {
  var E = root.HappysResourceEngine, G = root.RefGeo, PAGE = 10;
  function el(t, a, x) { var n = document.createElement(t); if (a) Object.keys(a).forEach(function (k) { if (a[k] === false || a[k] == null) return; n.setAttribute(k, a[k] === true ? '' : a[k]); }); if (x != null) n.textContent = x; return n; }
  function pl(n, w) { return n + ' ' + w + (n === 1 ? '' : /(ch|sh|s|x)$/.test(w) ? 'es' : 's'); }
  function fmt(d) { var t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); }
  function cap(s) { return String(s).replace(/_/g, ' ').replace(/^\w/, function (c) { return c.toUpperCase(); }); }
  var KIND = { hospital_24_7: ['24-hour emergency hospital', 'emergency'], emergency_hospital: ['Emergency hospital', 'emergency'], on_call_emergency: ['On-call emergency vet', 'emergency'], emergency_limited_hours: ['Emergency care, limited hours', 'emergency'], urgent_care: ['Urgent care, not an emergency hospital', 'urgent'], helpline: ['Poison helpline, phone advice, not a hospital', 'poison'], reporting_contact: ['Reporting contact, not emergency dispatch', 'reporting'] };
  function kindOf(r) { if (r.information_only) return ['Information only, not a service route', 'info']; var k = KIND[E.serviceKind(r)]; if (k) return k; var t = (r.category_tags || []).join(' '); return [r.type_label || 'Animal resource', /wildlife/.test(t) ? 'wildlife' : 'other']; }
  var CATS = [['emergency', 'Emergency vet'], ['urgent', 'Urgent care'], ['poison', 'Poison helplines'], ['wildlife', 'Wildlife'], ['low-cost', 'Low-cost care'], ['shelter', 'Shelters & public services'], ['foster', 'Foster & rescue'], ['lost', 'Lost & microchip'], ['tnr', 'TNR / TNVR'], ['reporting', 'Animal cruelty reports'], ['exotic', 'Exotic vets'], ['supplies', 'Food & aid'], ['information', 'Information only']];
  var PRIMARY = ['emergency', 'urgent', 'poison', 'wildlife', 'low-cost', 'shelter', 'foster', 'lost'];
  var QUERIES = ['Dog hit by car', 'My dog ate something poisonous', 'Horse emergency Rosenberg', 'Injured bird Galveston', 'Rabbit emergency', 'Urgent care for cats', 'Low-cost spay and neuter', 'Report animal cruelty'];

  function notes(out) { /* the same cautionary wording as the live directory */
    var m = [], a = function (s) { m.push(s); }, sp = out.species ? cap(out.species) : '';
    if (out.nearby) a(out.nearby.total ? pl(out.nearby.total, 'verified listing') + ' outside ' + out.nearby.place + ' ' + (out.nearby.total === 1 ? 'is' : 'are') + ' shown in the list, labelled. Call first to confirm they can help from where you are.' : 'No verified listing outside ' + out.nearby.place + ' matches either.');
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
    if (out.notes.indexOf('municipal-confirm-limits') > -1) a('Animal control is local: confirm that the animal is inside the city limits of ' + (out.place || 'the place you named') + ' before you call. Only that place\u2019s own agency is shown; nothing is taken from a postal city, a ZIP code or a nearby office.');
    if (out.notes.indexOf('municipal-unconfirmed') > -1) a('This directory has not confirmed which agency answers animal-control calls for ' + (out.place || 'that place') + ', so none is shown. Confirm whether your address falls under city or county jurisdiction, then contact the appropriate animal-control agency.');
    if (out.notes.indexOf('municipal-filters-ignored') > -1) a('Your service, animal and place filters were not used for this animal-control answer. Clear the filters to search other kinds of help.');
    if (out.notes.indexOf('municipal-place-needed') > -1) a('Animal control is handled locally. Add your city to your search to see the agency this directory lists for it, or confirm whether your address falls under city or county jurisdiction.');
    if (out.notes.indexOf('emergency-zip') > -1) a('Emergency hospitals are shown across the area, with any in ZIP ' + out.zip + ' first, because an emergency hospital may be in a nearby ZIP.');
    return m;
  }
  function miles(a, b) { var R = 3958.8, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) * Math.sin(dn / 2); return 2 * R * Math.asin(Math.sqrt(x)); }

  function init(rootEl) {
    var V = rootEl.dataset.variant || 'a', H = function (n) { return rootEl.querySelector('[data-hook="' + n + '"]'); }, q = new URLSearchParams(location.search);
    /* Legacy sensitive parameters (q, loc, zip) from old shared links are ignored and removed from the address, as on the live directory. */
    if (q.has('q') || q.has('loc') || q.has('zip')) { var cl = new URLSearchParams(location.search); ['q', 'loc', 'zip'].forEach(function (k) { cl.delete(k); }); var cs = cl.toString(); history.replaceState(null, '', location.pathname + (cs ? '?' + cs : '') + location.hash); }
    var S = { q: '', cats: (q.get('cat') || '').split(',').filter(Boolean), species: q.get('animal') || 'all', loc: '', place: null, user: null, info: q.get('info') !== '0', shown: PAGE, sel: null, view: q.get('view') === 'map' ? 'map' : 'list', showUnconf: false, mappedOnly: q.get('mapped') === '1', basemap: 'plain' };
    var built, records, pinById = {}, map = null, last = null, shownRec = {}, guide = null;
    /* The engine's verification windows are evaluated at build time for one Houston day. A page left open past midnight, or a tab that resumes the next day, rebuilds before anything is drawn, so an expired contact can never stay on screen. */
    var dayChanged = false;
    function current() { if (built.source && built.day !== E.houstonDay()) { built = E.build(built.source, built.buildOpts); sq = null; dayChanged = true; } return built; }
    var CFG = { forceFallback: q.get('map') === 'plain' }, PREC = {}, SYN = false, geoMeta = null, refMeta = null, mapMode = '', lastMapped = [];
    var PREC_TEXT = 'Approximate street location · entrance unverified. Position computed from the published address (US Census address-range interpolation). It is not a rooftop or entrance position. Confirm the address with the organization before you travel.';
    function validGeo(g) { return !!g && typeof g === 'object' && typeof g.lat === 'number' && typeof g.lon === 'number' && isFinite(g.lat) && isFinite(g.lon) && Math.abs(g.lat) <= 90 && Math.abs(g.lon) <= 180; }
    /* A pin comes only from a reviewed, valid `geo` ({lat, lon}) on the record, and never for information-only listings. There are no placeholder positions. */
    function geoOf(r) { if (!r.information_only && validGeo(r.geo)) return { lat: r.geo.lat, lon: r.geo.lon, precision: PREC[r.id] || 'street' }; return null; }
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
      Object.keys(G.CITY).filter(function (c) { return c.indexOf(t) === 0; }).slice(0, 3).forEach(function (c) { add('Place', G.name(c), { loc: G.name(c) }); });
      records.filter(function (r) { return r.name.toLowerCase().indexOf(t) > -1; }).slice(0, 4).forEach(function (r) { add(r.information_only ? 'Organization (info)' : 'Organization', r.name, { q: r.name }); });
      return out;
    }
    var sq = null; function suggestedQueries() { if (sq) return sq; sq = QUERIES.filter(function (s) { var o = E.search(current(), { query: s }); return o.results.length || (o.nearby && o.nearby.results.length); }); return sq; }
    function locItems(text) { var t = text.trim().toLowerCase(), out = []; if (!t) return G.common.filter(function (c) { return G.CITY[c]; }).slice(0, 6).map(function (c) { return { type: 'Place', label: G.name(c), act: { loc: G.name(c) } }; }); Object.keys(G.CITY).filter(function (c) { return c.indexOf(t) === 0; }).slice(0, 6).forEach(function (c) { out.push({ type: 'Place', label: G.name(c), act: { loc: G.name(c) } }); }); return out; }
    function apply(act) { if (act.q != null) { S.q = act.q; search.value = act.q; } if (act.cat) { if (S.cats.indexOf(act.cat) < 0) S.cats.push(act.cat); } if (act.loc) { setLoc(act.loc); } S.shown = PAGE; S.sel = null; run(true); }

    function setLoc(text) {
      S.loc = text; locIn.value = text; var t = text.trim(), p = null, msg = ''; S.zip = ''; S.place = null; if (t) S.user = null; /* a place the visitor typed replaces the device location: distances from the old position must not linger */
      if (t) { var z = t.match(/\b(\d{5})\b/), pp = G.place(t);
        if (pp && pp.kind === 'zip') { S.zip = pp.zip; if (pp.ll) { p = pp; msg = 'ZIP ' + pp.zip + ': the map centres on the middle of the ZIP area (approximate). The ZIP rule for listings is unchanged.'; } else msg = 'ZIP ' + pp.zip + ' is not in the reference table, so the map is not re-centred. The ZIP rule for listings still applies.'; }
        else if (pp && pp.kind === 'city') { p = pp; msg = 'Using ' + G.name(pp.name) + ' as a search hint; the map centres on the middle of the city. Confirm which agency covers your address.'; }
        else if (pp && pp.kind === 'address') { if (pp.name) { p = { kind: 'city', name: pp.name, ll: pp.ll }; msg = 'Street addresses are not located by this directory. Using the city, ' + G.name(pp.name) + ', as a search hint only.'; } else msg = 'Street addresses are not located by this directory. Enter a city or ZIP.'; if (z) S.zip = z[1]; }
        else msg = refMeta ? 'We do not recognise that place. Try a Greater Houston city or ZIP.' : 'The place lookup could not be loaded, so this city or ZIP was not used to centre the map. Searching still works.'; }
      S.place = p; if (map) map.setPlace(p && p.ll ? { lat: p.ll[0], lon: p.ll[1] } : null); H('locmsg') && (H('locmsg').textContent = msg);
    }
    /* Device location is optional and stays in this tab. One helper for both entry points. It tells three situations apart so the message is true:
       the browser has no geolocation, the site's own Permissions-Policy header forbids it (the person never got a prompt), or the person declined. */
    function policyApi() { return document.permissionsPolicy || document.featurePolicy || null; }
    function locationBlockedBySite() { try { var pp = policyApi(); return !!(pp && pp.allowsFeature && !pp.allowsFeature('geolocation')); } catch (e) { return false; } }
    function askLocation(msg, ok, failText) {
      if (!navigator.geolocation) { msg.textContent = 'This browser cannot share your location. Enter a city or ZIP instead.'; return; }
      if (locationBlockedBySite()) { msg.textContent = 'Location is switched off for this page by the site\u2019s security settings, so your browser was not asked. Enter a city or ZIP instead.'; return; }
      msg.textContent = 'Asking your browser for permission\u2026';
      navigator.geolocation.getCurrentPosition(ok, function (e) { msg.textContent = e && e.code === 1 ? (policyApi() ? 'Location permission was declined. Enter a city or ZIP instead.' : 'Location was not shared: it was declined, or this page does not allow it. Enter a city or ZIP instead.') : e && e.code === 2 ? 'Your device could not work out where it is (location services may be switched off or unavailable). Enter a city or ZIP instead.' : e && e.code === 3 ? 'Finding your location took too long. Try again, or enter a city or ZIP instead.' : failText; }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 });
    }

    /* Distances need at least one listing with a usable map position. With none (nothing released, a missing or malformed file, a date that failed the check) the browser is never asked for the device location. */
    var eligibleN = 0, eligibleWhy = 'none';
    function noDistanceText() { return (eligibleWhy === 'date' ? 'Distances are not available: the map position data could not be used because its review date is missing, invalid or in the future.' : 'Distances are not available because no listing has a map position yet.') + ' Your browser was not asked for your location. Search by city or ZIP instead: every listing, including emergency help, is still in the list.'; }
    function syncLocControl() { var b = H('useloc'); if (!b) return; var off = !eligibleN; b.setAttribute('aria-disabled', String(off)); b.classList.toggle('is-off', off); b.setAttribute('aria-label', off ? 'Use my location (unavailable: no listing has a map position yet)' : 'Use my location'); b.title = off ? 'Distances are not available because no listing has a map position yet.' : 'Optional. Your browser asks first. Your position stays in this tab and is used only to show distances in the list.'; }
    function locStatus() { /* what is true right now about distances for the visitor's own position */
      var base = 'Using your location in this tab only. It is not stored and this page does not send it anywhere. It is used only to show approximate straight-line distances in the list; it is not drawn on the map, does not centre the map and does not change the order of results.', t = shownTotal(), m = shownMapped();
      return base + (!t ? '' : !m ? ' None of these results has a map position, so no distance is shown. Every result is still in the list.' : m < t ? ' Distances are shown for ' + m + ' of ' + t + ' results. The others have no map position yet; they are not ranked lower.' : ' Distances use approximate pin positions.');
    }
    var lastCover = { total: 0, mapped: 0 }; function shownTotal() { return lastCover.total; } function shownMapped() { return lastCover.mapped; }
    function useLocation() {
      var msg = H('locmsg');
      if (!eligibleN) { msg.textContent = noDistanceText(); live.textContent = 'Distances are not available because no listing has a map position yet.'; return; }
      askLocation(msg, function (p) { S.user = { lat: p.coords.latitude, lon: p.coords.longitude }; S.place = null; S.zip = ''; S.loc = ''; locIn.value = 'Near me (this visit only)'; if (map) map.setPlace(null); run(false); msg.textContent = locStatus(); live.textContent = lastCover.mapped ? 'Distances from your location are shown in the list.' : 'Location is on, but none of these results has a map position, so no distance is shown.'; }, 'Your location could not be read. Enter a city or ZIP instead.');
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
      var clr = el('button', { type: 'button', class: 'btn-ghost' }, 'Clear all filters'); clr.addEventListener('click', function () { S.q = ''; search.value = ''; S.cats = []; S.species = 'all'; S.info = true; S.mappedOnly = false; setLoc(''); S.user = null; S.shown = PAGE; S.sel = null; run(true); }); adv.appendChild(clr);
    }
    function syncControls() {
      chipsEl.querySelectorAll('[data-cat]').forEach(function (b) { var k = b.dataset.cat; b.setAttribute('aria-pressed', String(k === 'all' ? !S.cats.length : S.cats.indexOf(k) > -1)); });
      adv.querySelectorAll('input[type=checkbox][value]').forEach(function (i) { i.checked = S.cats.indexOf(i.value) > -1; }); var s = adv.querySelector('select'); if (s) s.value = S.species; var mo = adv.querySelector('[data-mapped]'); if (mo) mo.checked = S.mappedOnly;
      var n = (S.species !== 'all' ? 1 : 0) + S.cats.filter(function (c) { return PRIMARY.indexOf(c) < 0; }).length + (S.info ? 0 : 1) + (S.mappedOnly ? 1 : 0); advBtn.querySelector('b').textContent = n ? n : '';
    }

    /* ---------- cards ---------- */
    function pinFor(r) { var p = pinById[r.id]; return p || null; }
    function card(item, o) {
      o = o || {}; var r = item.record || item, k = kindOf(r), c = el('article', { class: 'pc pc-' + k[1] + (o.compact ? ' pc-compact' : '') + (o.nomap ? ' pc-nomap' : ''), 'data-id': r.id, 'data-resource-entry': '' });
      var top = el('div', { class: 'pc-top' }); top.appendChild(el('span', { class: 'badge b-' + k[1] }, k[0])); if (o.outside) top.appendChild(el('span', { class: 'badge b-out' }, 'Outside ' + o.outside)); if (o.nomap) top.appendChild(el('span', { class: 'badge b-out' }, 'No map position')); if (o.unconf) top.appendChild(el('span', { class: 'badge b-out' }, 'Animal not confirmed: call first'));
      c.appendChild(top); c.appendChild(el('h3', { tabindex: '-1' }, r.name));
      var meta = [r.city || r.service_area, r.species && r.species.length && !r.information_only ? r.species.map(cap).join(', ') : ''].filter(Boolean).join(' · '); if (meta) c.appendChild(el('p', { class: 'pc-meta' }, meta));
      c.appendChild(el('p', { class: 'pc-sum' }, r.information_only ? r.summary : (r.summary || '')));
      var emerg = ['emergency', 'urgent', 'poison', 'reporting'].indexOf(k[1]) > -1 || /wildlife/.test(k[1]) && r.emergency_gate;
      if (pinFor(r)) c.appendChild(el('p', { class: 'pc-map' }, (SYN ? 'SYNTHETIC TEST POSITION (made up, not a real location) · ' : '') + 'Map: approximate street location · entrance unverified'));
      if (r.hours) c.appendChild(el('p', { class: 'pc-hours' }, 'Hours as published: ' + r.hours + (r.emergency_verified_on ? ' (last verified ' + fmt(r.emergency_verified_on) + ')' : '')));
      if (emerg) c.appendChild(el('p', { class: 'pc-warn' }, 'This page cannot check whether it is open or accepting animals right now. Call before you travel.'));
      var pin = pinFor(r), act = el('div', { class: 'pc-act' });
      if (r.phones && r.phones[0]) { var ph = r.phones[0].number, a = el('a', { class: 'btn-call', href: 'tel:+1' + ph.replace(/\D/g, '').replace(/^1/, '') }, 'Call ' + ph); act.appendChild(a); }
      if (r.website) act.appendChild(el('a', { class: 'btn-link', href: r.website, target: '_blank', rel: 'noopener noreferrer', referrerpolicy: 'no-referrer', 'aria-label': 'Official website for ' + r.name + ' (opens in a new tab)' }, 'Official website ↗'));
      if (pin && !o.noMap) { var mb = el('button', { type: 'button', class: 'btn-ghost', 'data-showmap': '' }, 'Show on map'); mb.addEventListener('click', function (e) { e.stopPropagation(); if (S.view === 'list' && V === 'c') setView('map'); select(r.id, 'list'); }); act.appendChild(mb); }
      var det = el('details', { class: 'pc-det' }); det.appendChild(el('summary', null, 'More details')); var dl = el('dl');
      function row(t, d) { if (!d) return; dl.appendChild(el('dt', null, t)); dl.appendChild(el('dd', null, d)); }
      row('Limits', r.limitations); row('Area', r.service_area); row('Animals', r.information_only ? 'Not stated (information only)' : (r.species || []).map(cap).join(', ')); row('Last checked', r.last_checked && fmt(r.last_checked)); var rv = r.release && r.release.independent_review; row('Independent review', rv && (rv.reviewer + ', ' + fmt(rv.date)));
      if (pin) row('Map position', PREC_TEXT); else row('Map position', r.information_only ? 'Information-only listing: no map pin.' : 'No map position yet: listed here, not pinned.');
      if (S.user && pin) row('Distance', '≈ ' + miles(S.user, pin).toFixed(1) + ' mi straight-line from you (approximate)'); det.appendChild(dl); c.appendChild(act); c.appendChild(det);
      c.addEventListener('click', function (e) { if (e.target.closest('a,button,summary,details')) return; select(r.id, 'list'); }); c.addEventListener('pointerenter', function () { if (map) map.hover(r.id); }); c.addEventListener('pointerleave', function () { if (map) map.hover(null); });
      return c;
    }

    /* ---------- run, render ---------- */
    function groupOf(r) { var k = kindOf(r)[1]; return k === 'emergency' ? 'emergency' : k === 'urgent' ? 'urgent' : k === 'poison' ? 'poison' : k === 'wildlife' ? 'wildlife' : k === 'reporting' ? 'reporting' : 'other'; }
    function compute() {
      var qq = S.q.trim(); if (S.place && S.place.kind === 'city' && qq.toLowerCase().indexOf(S.place.name) < 0) qq = (qq + ' ' + S.place.name).trim();
      var out = E.search(current(), { query: qq, categories: S.cats, species: S.species, zip: S.zip || '' });
      /* "Only listings that have a map location" narrows the ordinary list, but never hides an emergency, urgent, poison, reporting or wildlife contact: those stay in a labelled section, and everything else it hides is counted. */
      var infoOk = function (r) { return S.info || !r.information_only; }, mapOk = function (r) { return !S.mappedOnly || !!geoOf(r); }, safetyKind = function (r) { return !r.information_only && (groupOf(r) !== 'other' || !!r.emergency_gate || ((out.emergency || out.route === 'municipal') && !!(r.phones && r.phones.length))); };
      out.hidden = { safety: [], other: 0 };
      var sift = function (arr, wrap) { return arr.filter(function (x) { var r = x.record || x; if (!infoOk(r)) return false; if (mapOk(r)) return true; if (safetyKind(r)) out.hidden.safety.push(wrap(x)); else out.hidden.other++; return false; }); };
      out.results = sift(out.results, function (x) { return { item: x }; });
      if (out.nearby && out.nearby.results) out.nearby.results = sift(out.nearby.results, function (x) { return { item: x, outside: out.nearby.place }; });
      if (out.unconfirmed) out.unconfirmed = sift(out.unconfirmed, function (r) { return { item: { record: r }, unconf: true }; });
      return out;
    }
    /* One sentence describes what is on screen. It is used for the visible count and for the screen-reader announcement, so both say the same thing. It leads with what is available, never with "0", and it separates map matches, contacts that have no map pin, outside-area results and official links. */
    /* What to do next when nothing in the directory matches. Municipal (animal control) searches point to the official city route and never to a veterinary hospital; veterinary advice appears only for medical or emergency searches. */
    function adviceFor(out) {
      var alts = (out.alternatives || []).length, muni = out.route === 'municipal';
      if (muni) return out.notes.indexOf('municipal-place-needed') > -1 ? 'Animal control is handled locally. Add your city to your search to see the agency this directory lists for it, or confirm whether your address falls under city or county jurisdiction.' + (alts ? ' Use the official ' + (alts === 1 ? 'link' : 'links') + ' for your area.' : '') : alts ? 'Use the official ' + (alts === 1 ? 'link' : 'links') + ' for your area. Animal control is local, so confirm which agency covers your address.' : 'This directory has not confirmed which agency answers animal-control calls for ' + (out.place || 'that place') + '. Confirm whether your address falls under city or county jurisdiction, then contact the appropriate animal-control agency.';
      var medical = !!out.emergency || S.cats.some(function (c) { return c === 'emergency' || c === 'urgent' || c === 'poison'; });
      return 'This does not mean no service exists. ' + (medical ? 'Loosen a filter, or call a veterinary hospital directly.' : 'Loosen a filter or shorten the search.') + (alts ? ' Official routes are listed with the results.' : '');
    }
    function describe(out, res, nb, hs, onMap) {
      var place = out.nearby && out.nearby.place, alts = (out.alternatives || []).length, s = [], altTxt = alts ? pl(alts, 'official link') + ' available' : '';
      var phones = hs.length && hs.every(function (h) { var r = h.item.record || h.item; return r.phones && r.phones.length; }), label = phones ? 'phone contact' : 'emergency or phone contact';
      if (!res.length && !nb.length && hs.length) {
        s.push(pl(hs.length, label) + ' available.'); s.push(hs.length === 1 ? 'It has no map pin.' : hs.length === 2 ? 'Neither has a map pin.' : 'None has a map pin.'); if (altTxt) s.push(altTxt.charAt(0).toUpperCase() + altTxt.slice(1) + '.'); return s.join(' ');
      }
      var parts = [];
      if (res.length) parts.push(pl(res.length, 'match') + (place ? ' in ' + place : '') + (onMap ? ' (' + onMap + ' on the map)' : ' (none on the map)'));
      if (nb.length) parts.push(nb.length + ' outside ' + place + ' (call first)');
      if (hs.length) parts.push(pl(hs.length, (res.length || nb.length ? 'more ' : '') + label) + ' without a map pin');
      if (altTxt) parts.push(altTxt);
      if (!res.length && place && nb.length) parts.push('none listed in ' + place);
      if (!parts.length) return 'No directory listing matches this search. ' + adviceFor(out);
      var t = parts.join('; ') + '.'; if (!res.length && !nb.length && !hs.length) t += ' No directory listing matches this search.'; return t;
    }
    function run(announce) {
      var out = last = compute(), res = out.results, mapped = [], nb = out.nearby && out.nearby.results || [], hs = out.hidden.safety;
      if (guide && guide.day !== built.day) guide.redo(); /* an open emergency guide is rebuilt when the verification windows moved */
      if (S.sel && !(res.concat(nb).some(function (x) { return x.record.id === S.sel; }) || (out.unconfirmed || []).some(function (r) { return r.id === S.sel; }))) { S.sel = null; rootEl.dataset.detail = 'closed'; detail.textContent = ''; if (map) map.sel = null; }
      if (!S.sel && rootEl.dataset.detail === 'open') { rootEl.dataset.detail = 'closed'; detail.textContent = ''; if (map) map.sel = null; }
      pinById = {}; shownRec = {}; res.concat(nb).forEach(function (x) { shownRec[x.record.id] = x.record; }); (out.unconfirmed || []).forEach(function (r) { shownRec[r.id] = r; }); hs.forEach(function (h) { var r = h.item.record || h.item; shownRec[r.id] = r; }); res.concat(nb).forEach(function (x) { var p = geoOf(x.record); if (p) { var o = { id: x.record.id, lat: p.lat, lon: p.lon, label: x.record.name, group: groupOf(x.record), precision: p.precision }; pinById[x.record.id] = o; mapped.push(o); } });
      var filtered = !!(S.q.trim() || S.cats.length || S.species !== 'all' || S.place || S.user || !S.info || S.mappedOnly);
      list.textContent = ''; var frag = document.createDocumentFragment();
      res.slice(0, S.shown).forEach(function (x) { frag.appendChild(card(x)); }); list.appendChild(frag);
      if (out.unconfirmed && out.unconfirmed.length) { var ub = el('button', { type: 'button', class: 'btn-more', 'aria-expanded': String(S.showUnconf) }, (S.showUnconf ? 'Hide ' : 'Show ') + pl(out.unconfirmed.length, 'listing') + ' that ' + (out.unconfirmed.length === 1 ? 'has' : 'have') + ' not confirmed ' + (out.species || 'this animal') + ' (call first)'); ub.addEventListener('click', function () { S.showUnconf = !S.showUnconf; run(); }); list.appendChild(ub); if (S.showUnconf) out.unconfirmed.forEach(function (r) { list.appendChild(card({ record: r }, { unconf: true })); }); }
      if (res.length > S.shown) { var more = el('button', { type: 'button', class: 'btn-more', 'data-more': '' }, 'Show 10 more'); more.addEventListener('click', function () { var prev = S.shown; S.shown += PAGE; run(); var f = list.querySelectorAll('.pc')[prev]; if (f) f.querySelector('h3').focus(); }); list.appendChild(more); }
      if (nb.length) { list.appendChild(el('p', { class: 'pc-note', role: 'note' }, 'Outside ' + out.nearby.place + ' (call first):')); nb.forEach(function (x) { list.appendChild(card(x, { outside: out.nearby.place })); }); }
      if (hs.length) { list.appendChild(el('p', { class: 'pc-note', role: 'note' }, 'No map position, but shown because ' + (hs.length === 1 ? 'it is an emergency or phone contact' : 'they are emergency or phone contacts') + ' (' + hs.length + '). The map filter never hides these:')); hs.forEach(function (h) { list.appendChild(card(h.item, { outside: h.outside, unconf: h.unconf, nomap: true })); }); }
      if (out.choice && !res.length) { var cw = el('div', { class: 'pc-note' }); cw.appendChild(el('p', null, 'Is this a wild bird or a pet bird? They go to different places, so please choose:')); out.choice.forEach(function (c) { var b = el('button', { type: 'button', class: 'btn-more' }, c.label); b.addEventListener('click', function () { S.q = c.query; search.value = c.query; run(true); }); cw.appendChild(b); }); list.appendChild(cw); }
      var emptyNode = null, hidN = out.hidden.other, nothing = !res.length && !nb.length && !hs.length && !out.choice;
      if (S.mappedOnly && (hidN || hs.length)) { var hb = el('div', { class: 'pc-note', role: 'note', 'data-hidden-note': '' }); hb.appendChild(el('p', null, (nothing ? 'No listing with a map position matches. ' : '') + (hidN ? pl(hidN, nothing ? 'listing' : 'more result') + ' without a map position ' + (hidN === 1 ? 'is' : 'are') + ' hidden by \u201COnly listings that have a map location\u201D. They are not unavailable.' : 'Other results are shown here even though the map filter is on.'))); var rb = el('button', { type: 'button', class: 'btn-more', 'data-reset-mapped': '' }, 'Show all results'); rb.addEventListener('click', function () { S.mappedOnly = false; S.shown = PAGE; S.sel = null; run(true); }); hb.appendChild(rb); list.appendChild(hb); }
      else if (nothing) { var em = el('div', { class: 'pc-note', 'data-empty': '' }); em.appendChild(el('p', null, 'No directory listing matches this search. ' + adviceFor(out))); emptyNode = em; }
      if (out.alternatives && out.alternatives.length) { var ab = el('div', { class: 'pc-note', role: 'note', 'data-alternatives': '' }); ab.appendChild(el('p', null, out.route === 'municipal' ? 'Official routes for animal-control requests (confirm which agency covers the address):' : 'Official routes (your city or ZIP is only a hint, so confirm which agency covers your address):')); var ul = el('ul'); out.alternatives.forEach(function (alt) { var li = el('li'); li.appendChild(el('a', { href: alt.href, rel: 'noopener noreferrer', referrerpolicy: 'no-referrer' }, alt.label)); ul.appendChild(li); }); ab.appendChild(ul); if (emptyNode && out.route === 'municipal') list.appendChild(ab); list.appendChild(emptyNode || document.createDocumentFragment()); if (!(emptyNode && out.route === 'municipal')) list.appendChild(ab); emptyNode = null; } else if (emptyNode) { list.appendChild(emptyNode); emptyNode = null; }
      var nt = notes(out); status.textContent = nt.join(' '); status.hidden = !nt.length;
      var onMap = mapped.length, nbMapped = nb.filter(function (x) { return pinById[x.record.id]; }).length, onMapLocal = onMap - nbMapped, tally = describe(out, res, nb, hs, onMapLocal); count.hidden = !filtered; count.textContent = filtered ? tally : '';
      var mt = H('maptext'); if (mt) { mt.hidden = !filtered; mt.textContent = !filtered ? '' : onMap ? (nbMapped ? (onMapLocal ? pl(onMapLocal, 'result') + ' in ' + out.nearby.place + ' and ' + nbMapped + ' outside ' + out.nearby.place + ' (call first)' : pl(nbMapped, 'result') + ' outside ' + out.nearby.place + ' (call first)') : pl(onMap, 'result')) + ' on the map. Helplines, information-only and unmapped listings are in the list.' : 'No result for this search has a map pin. Contacts and official links are in the list.'; }
      var ovl = rootEl.querySelector('.mm-empty'); if (ovl) { ovl.hidden = !!mapped.length; ovl.querySelector('[data-empty-text]').textContent = res.length || nb.length || hs.length ? 'None of these results has a map position.' + ' Every result is still in the list.' : (out.alternatives || []).length ? 'No directory listing matches. The official link is in the list.' : 'No results match.'; }
      if (dayChanged) { dayChanged = false; if (S.sel && rootEl.dataset.detail === 'open') { if (pinById[S.sel]) openDetail(S.sel); else { S.sel = null; rootEl.dataset.detail = 'closed'; detail.textContent = ''; if (map) map.sel = null; } } }
      lastCover = { total: res.length + nb.length + hs.length, mapped: mapped.length }; if (S.user && H('locmsg')) H('locmsg').textContent = locStatus();
      lastMapped = mapped; if (map) { map.setPins(mapped); if (announce) map.fit(); if (S.sel && pinById[S.sel]) map.select(S.sel); }
      if (S.sel) markSel(); syncControls(); if (announce) live.textContent = tally;
      var rc = H('resultcount'); if (rc) rc.textContent = filtered ? tally : '';
    }
    function markSel() { list.querySelectorAll('.pc').forEach(function (c) { var on = c.dataset.id === S.sel; c.classList.toggle('is-sel', on); on ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current'); }); }
    function select(id, from) {
      S.sel = id; if (from === 'map') { var idx = last.results.findIndex(function (x) { return x.record.id === id; }); if (idx >= S.shown) { S.shown = Math.ceil((idx + 1) / PAGE) * PAGE; run(); } }
      markSel(); var c = list.querySelector('.pc[data-id="' + id + '"]'); if (c && from === 'map') c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (map) map.select(id, from === 'list');
      if (S.view === 'map') openDetail(id); var rec = shownRec[id]; if (rec) live.textContent = 'Selected ' + rec.name;
    }
    function closeDetail() { var id = S.sel; rootEl.dataset.detail = 'closed'; detail.textContent = ''; syncInert(); S.sel = null; markSel(); if (map) { map.sel = null; padMap(); map.draw(); } var c = id && list.querySelector('.pc[data-id="' + id + '"] h3'); if (c) c.focus(); }
    function openDetail(id) { var r = shownRec[id]; /* the sanitized copy from the last search, never the raw record */ if (!r) return; detail.textContent = ''; var x = el('button', { type: 'button', class: 'btn-ghost det-close', 'aria-label': 'Close details' }, 'Close ✕'); x.addEventListener('click', closeDetail); detail.appendChild(x); detail.appendChild(card({ record: r }, { noMap: true })); var d = detail.querySelector('details'); if (d) d.open = true; rootEl.dataset.detail = 'open'; syncInert(); reveal(id); }
    var mapPromise = null, sc = null;
    /* Pads come from what is really on screen, so a selected or revealed pin is never left under the search card, the results sheet or the details card. Two layouts: stacked (phones in portrait: card on top, sheet or details below) and side (desktop, and short landscape screens: list or details in a left column, details on the right on wide desktops). */
    function isSide() { return innerWidth >= 900 || (innerHeight <= 520 && innerWidth >= 560); }
    function vis(e) { if (!e) return null; var q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 ? q : null; }
    function padMap() {
      if (!map || !sc) return; var stg = rootEl.querySelector('.stage').getBoundingClientRect(), pn = vis(rootEl.querySelector('.panel')), cd = vis(sc), em = vis(rootEl.querySelector('[data-hook="emergency"]')), dt = rootEl.dataset.detail === 'open' ? vis(detail) : null, t = 0, b = 0, l = 0, r = 0;
      if (S.view === 'list') { map.pad = { t: 0, r: 0, b: 0, l: 0 }; return; }
      [cd, em].forEach(function (q) { if (q) t = Math.max(t, Math.round(q.bottom - stg.top + 8)); });
      if (!isSide()) { [pn, dt].forEach(function (q) { if (q) b = Math.max(b, Math.round(stg.bottom - q.top + 8)); }); }
      else { t = Math.min(240, Math.max(72, t + 4)); var mid = stg.left + stg.width / 2; [pn, dt].forEach(function (q) { if (!q) return; if (q.left < mid) l = Math.max(l, Math.round(q.right - stg.left + 12)); else r = Math.max(r, Math.round(stg.right - q.left + 12)); }); }
      var ct = vis(rootEl.querySelector('.mm-ctl')); if (ct && ct.left > stg.left + stg.width / 2) r = Math.max(r, Math.round(stg.right - ct.left + 8)); /* the zoom buttons are on top of the map too */
      map.pad = { t: t, r: r, b: b, l: l };
    }
    /* While the details card lies over the results sheet, the sheet is inert: its controls cannot take focus or be read from under the card (they would be focused but hidden). Closing the details gives it back. */
    function syncInert() { var pn = rootEl.querySelector('.panel'); if (!pn) return; var dt = rootEl.dataset.detail === 'open' ? vis(detail) : null, p = vis(pn), over = !!(dt && p && dt.left < p.right && dt.right > p.left && dt.top < p.bottom && dt.bottom > p.top); if (over) pn.setAttribute('inert', ''); else pn.removeAttribute('inert'); }
    function reveal(id) { if (map && S.view !== 'list' && pinById[id]) { padMap(); map.select(id, true); } }

    /* The map opens as a plain local background (no network). The detailed OpenFreeMap basemap is requested only when the visitor presses "Load detailed basemap". */
    function ensureMap(detailed) {
      var mh = H('map'); if (!mh) return null; if (detailed && map && mapMode === 'gl') return mapPromise; if (!detailed && map && mapMode === 'fallback') return mapPromise;
      if (map && map.destroy) { try { map.destroy(); } catch (e) {} } map = null; mh.textContent = ''; mh.className = ''; mh.removeAttribute('style'); mh.removeAttribute('tabindex'); showNote(''); S.basemap = detailed ? 'loading' : 'plain'; paintBasemap();
      var want = !!detailed && !CFG.forceFallback;
      mapPromise = root.createMap(mh, { forceFallback: !want, onSelect: function (id) { select(id, 'map'); }, onCluster: function (n, m) { /* a screen-reader user gets told what the map now shows, counted from the pins and groups actually drawn */ setTimeout(function () { var lay = m.layer; if (!lay) return; var pn = lay.querySelectorAll('[data-pin]').length, cl = lay.querySelectorAll('.mm-cluster').length; live.textContent = 'Zoomed in on ' + n + ' listings. The map now shows ' + pn + (pn === 1 ? ' pin' : ' pins') + (cl ? ' and ' + cl + (cl === 1 ? ' group' : ' groups') + ' to zoom in on' : '') + '.'; }, 500); }, onHover: function (id) { list.querySelectorAll('.pc').forEach(function (c) { c.classList.toggle('is-hov', c.dataset.id === id); }); }, onNotice: function (t) { showNote(t); } }).then(function (res) {
        map = res.map; mapMode = res.mode; rootEl.dataset.mapmode = res.mode; mh.setAttribute('aria-hidden', String(S.view === 'list'));
        S.basemap = res.mode === 'gl' ? 'detailed' : want ? 'failed' : 'plain'; if (S.basemap === 'failed') showNote('The detailed basemap could not load, so a plain background is shown. Pins and the list work as usual.'); paintBasemap();
        var ov = el('div', { class: 'mm-empty', hidden: true }); ov.appendChild(el('p', { 'data-empty-text': '' }, '')); var ob = el('button', { type: 'button', class: 'btn-primary' }, 'Show the list'); ob.addEventListener('click', function () { setView('list'); }); ov.appendChild(ob); mh.appendChild(ov);
        map.onFit = function () { padMap(); }; padMap(); if (S.place && S.place.ll) map.setPlace({ lat: S.place.ll[0], lon: S.place.ll[1] }); run(false); map.fit(); if (S.sel && pinById[S.sel]) map.select(S.sel);
        return map;
      }); return mapPromise;
    }
    function privLink() { var a = el('a', { href: PRIV_URL, class: 'privlink', target: '_blank', rel: 'noopener noreferrer', referrerpolicy: 'no-referrer' }, 'Privacy notice'); a.appendChild(el('span', { class: 'sr-only' }, ' (opens in a new tab)')); return a; }
    function paintBasemap() {
      var b = H('basemap'); if (!b) return; b.textContent = ''; var st = S.basemap, forced = CFG.forceFallback;
      var msg = st === 'detailed' ? 'Detailed basemap from OpenFreeMap is on. OpenFreeMap can see your IP address, browser type and the area you are viewing, including a city or ZIP you searched. Your typed words, your device location and the listings are not sent to it.' : st === 'loading' ? 'Loading the detailed basemap from OpenFreeMap…' : forced ? 'Plain background map. The detailed basemap is switched off for this page.' : 'Plain background map: no map service has been contacted. If you choose \u201CLoad detailed basemap\u201D, your browser requests the map from OpenFreeMap (tiles.openfreemap.org), which can see your IP address, browser type and the area you are viewing, including a city or ZIP you searched. Your typed words, your device location and the listings are not sent to it.';
      var mp = el('p', null, msg); if (st !== 'loading') { mp.appendChild(document.createTextNode(' ')); mp.appendChild(privLink()); } b.appendChild(mp);
      if (st === 'detailed') { b.appendChild(el('p', { class: 'basemap-att' }, 'Map © OpenFreeMap, © OpenMapTiles, data © OpenStreetMap contributors. Rendered with MapLibre GL JS.')); var off = el('button', { type: 'button', class: 'btn-ghost', 'data-basemap-plain': '' }, 'Switch back to the plain background'); off.addEventListener('click', function () { ensureMap(false); }); b.appendChild(off); }
      else if (st !== 'loading' && !forced) { var on = el('button', { type: 'button', class: 'btn-primary', 'data-basemap-load': '' }, st === 'failed' ? 'Try the detailed basemap again' : 'Load detailed basemap'); on.addEventListener('click', function () { ensureMap(true); }); b.appendChild(on); }
      b.dataset.state = st;
    }
    function showNote(t) { var n = H('mapnote'); if (!n) return; n.textContent = t; n.hidden = !t; }
    function setView(v) { if (v !== 'list' && !map && !mapPromise) ensureMap(false); S.view = v; rootEl.dataset.view = v; if (v === 'list') { rootEl.dataset.sheet = 'full'; rootEl.dataset.detail = 'closed'; } else if (rootEl.dataset.sheet === 'full') rootEl.dataset.sheet = 'half'; var mh2 = H('map'); if (mh2) mh2.setAttribute('aria-hidden', String(v === 'list')); var shb = H('sheetbtn'); if (shb) shb.setAttribute('aria-expanded', String(rootEl.dataset.sheet !== 'peek')); rootEl.querySelectorAll('[data-viewbtn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.viewbtn === v || (v === 'split' && b.dataset.viewbtn === 'list'))); }); if (map) setTimeout(function () { map.draw(); if (v === 'map') map.fit(); }, 30); }

    /* ---------- emergency guide (third entry point) ---------- */
    function emergencyGuide() {
      var dlg = H('emdialog'); if (!dlg) return; var st = { what: null, animal: null }; var body = dlg.querySelector('[data-em-body]');
      var WHAT = [['pet', 'My pet is injured or very sick'], ['poison', 'My pet may have been poisoned'], ['wild', 'An injured wild animal or wild bird'], ['report', 'Cruelty, bite or a stray needing official help']];
      var ANIMALS = [['dog', 'Dog'], ['cat', 'Cat'], ['rabbit', 'Rabbit'], ['ferret', 'Ferret'], ['horse', 'Horse'], ['pet bird', 'Pet bird'], ['reptile', 'Reptile'], ['guinea pig', 'Small mammal']];
      function head(t) { guide = null; body.textContent = ''; body.appendChild(el('h2', { id: 'em-title', tabindex: '-1' }, t)); body.firstChild.focus(); }
      function choose(list, cb, label) { var u = el('div', { class: 'em-choices' }); list.forEach(function (x) { var b = el('button', { type: 'button', class: 'em-choice' }, x[1]); b.addEventListener('click', function () { cb(x[0], x[1]); }); u.appendChild(b); }); body.appendChild(u); }
      function s1() { head('What is happening?'); body.appendChild(el('p', { class: 'em-safe' }, 'If a person is in danger, call 911. This guide is not emergency dispatch and cannot check whether a hospital is open or accepting animals.')); choose(WHAT, function (k) { st.what = k; if (k === 'report') s3(); else s2(); }); }
      function s2() { head(st.what === 'wild' ? 'Which kind of animal?' : 'Which animal?'); if (st.what === 'wild') { choose([['injured wildlife', 'Wild mammal, reptile or other'], ['injured wild bird', 'Wild bird'], ['injured sea turtle', 'Sea turtle'], ['stranded dolphin', 'Dolphin or whale']], function (k) { st.animal = k; s3(); }); } else choose(ANIMALS, function (k) { st.animal = k; s3(); }); back(s1); }
      function back(f) { var b = el('button', { type: 'button', class: 'btn-ghost' }, '← Back'); b.addEventListener('click', f); body.appendChild(b); }
      function s3() { head('Where are you? (optional)'); var inp = el('input', { type: 'text', id: 'em-loc', placeholder: 'City or ZIP, e.g. Katy or 77494', autocomplete: 'off', 'aria-label': 'City or ZIP' }); var w = el('div', { class: 'em-loc' }); w.appendChild(inp); body.appendChild(w); var row = el('div', { class: 'em-row' }); var go = el('button', { type: 'button', class: 'btn-primary' }, 'Show emergency options'); var me = el('button', { type: 'button', class: 'btn-ghost' }, 'Use my location'); var sk = el('button', { type: 'button', class: 'btn-ghost' }, 'Skip: show the whole area'); row.appendChild(go); if (eligibleN) row.appendChild(me); row.appendChild(sk); body.appendChild(row); var msg = el('p', { class: 'em-msg', role: 'status' }); if (!eligibleN) msg.textContent = 'Distances are not available because no listing has a map position yet, so there is no location button here. Enter a city or ZIP, or skip.'; body.appendChild(msg); back(st.what === 'report' ? s1 : s2);
        go.addEventListener('click', function () { var p = G.place(inp.value); if (inp.value.trim() && S.user) { S.user = null; if (locIn.value === 'Near me (this visit only)') { locIn.value = ''; var lm0 = H('locmsg'); if (lm0) lm0.textContent = ''; } } results(inp.value.trim(), p && p.kind === 'city' ? p : p && p.kind === 'zip' ? p : p && p.kind === 'address' && p.name ? { kind: 'city', name: p.name } : null, msg); }); sk.addEventListener('click', function () { results('', null); }); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go.click(); });
        if (eligibleN) me.addEventListener('click', function () { askLocation(msg, function (p) { S.user = { lat: p.coords.latitude, lon: p.coords.longitude }; results('', null, null, true); }, 'Location was not shared. Enter a city or ZIP, or skip.'); }); }
      function section(title, sub, items, cls, outside) { var s = el('section', { class: 'em-sec ' + (cls || '') }); s.appendChild(el('h3', null, title)); if (sub) s.appendChild(el('p', { class: 'em-sub' }, sub)); if (!items.length) s.appendChild(el('p', { class: 'em-none' }, outside ? 'No verified listing in ' + outside + ' matches; verified listings outside ' + outside + ' are below. Call first to confirm they can help from where you are.' : 'No verified listing in this directory matches. This does not mean none exists: call a veterinary hospital directly.')); items.forEach(function (x) { s.appendChild(card(x, outside ? { compact: true, noMap: true, outside: outside } : { compact: true, noMap: true })); }); body.appendChild(s); }
      /* verified listings outside the named place are part of the answer, and the guide must show them (they were only counted before) */
      function outsideOf(o, keep) { var n = o && o.nearby; return n && n.results ? n.results.filter(keep || function () { return true; }) : []; }
      function outsideSection(o, keep, cls) { var items = outsideOf(o, keep); if (items.length) section('Outside ' + o.nearby.place + ' (call first)', 'Verified listings outside ' + o.nearby.place + '. Call first to confirm they can help from where you are.', items, cls, o.nearby.place); }
      function q(text, place, zip) { var o = { query: (text + (place && place.kind === 'city' ? ' ' + place.name : '')).trim() }; if (zip) o.zip = zip; return E.search(current(), o); }
      var HOSP = { hospital_24_7: 1, emergency_hospital: 1, on_call_emergency: 1, emergency_limited_hours: 1 };
      function results(text, place, msg, near, refreshed) {
        var args = [text, place, near];
        if (text && (!place || place.kind === 'unknown' || place.kind === 'address')) { var c = G.findCity(text); place = c ? { kind: 'city', name: c } : null; if (!c && !/\b\d{5}\b/.test(text) && msg) { msg.textContent = 'We could not match that place. Enter a Greater Houston city or ZIP, or skip.'; return; } }
        var zip = (text.match(/\b(\d{5})\b/) || [])[1] || ''; if (place && place.kind === 'zip') place = null; head('Your emergency options'); body.appendChild(el('p', { class: 'em-safe' }, 'If a person is in danger, call 911. Listings are shown as published, with the date each was last verified where it is still current. This page cannot check whether any place is open or accepting animals today: call before you travel.'));
        if (refreshed) { body.appendChild(el('p', { class: 'em-sub', role: 'status' }, 'Refreshed: these listings were rebuilt because verification dates have changed. Contacts that are no longer verified are not shown.')); live.textContent = 'The emergency options were refreshed because verification dates changed.'; }
        var a = st.animal;
        if (st.what === 'pet' || st.what === 'poison') {
          var emq = q(a + ' emergency', place, zip), hosp = emq.results.filter(function (x) { return HOSP[E.serviceKind(x.record)]; });
          if (st.what === 'poison') { var po = q('poison control', null, ''); section('Poison helplines', 'Telephone advice. These are not hospitals and cannot treat your animal. Have the product name ready.', po.results.filter(function (x) { return E.serviceKind(x.record) === 'helpline'; }), 'em-poison'); }
          var hospOut = outsideOf(emq, function (x) { return HOSP[E.serviceKind(x.record)]; }); section('Emergency hospitals', 'Veterinary hospitals that publish emergency care. Hospitals marked limited hours are not open around the clock.', hosp, 'em-hosp', hospOut.length && emq.nearby ? emq.nearby.place : '');
          if (hospOut.length) outsideSection(emq, function (x) { return HOSP[E.serviceKind(x.record)]; }, 'em-out');
          var urq = q('urgent care ' + a, place, zip), isUrg = function (x) { return E.serviceKind(x.record) === 'urgent_care'; }, ur = urq.results.filter(isUrg), urOut = outsideOf(urq, isUrg); section('Urgent care: not an emergency hospital', 'For problems that are urgent but not life-threatening. These clinics are not 24-hour emergency hospitals and may turn away critical cases.', ur, 'em-urg', urOut.length && urq.nearby ? urq.nearby.place : ''); if (urOut.length) outsideSection(urq, isUrg, 'em-urg-out');
          var mm = emq.notes.indexOf('no-exact-emergency') > -1 || emq.nearby; if (mm) body.appendChild(el('p', { class: 'em-sub' }, notes(emq).join(' ').replace('shown in the list, labelled', 'shown above, labelled')));
        } else if (st.what === 'wild') { var w = q(a, place, zip); section('Wildlife and reporting help', 'Call first: rehabilitators decide on intake. A reporting line is not emergency dispatch.', w.results, 'em-wild', outsideOf(w).length && w.nearby ? w.nearby.place : ''); outsideSection(w, null, 'em-wild-out'); if (w.choice) body.appendChild(el('p', { class: 'em-sub' }, 'Pet bird or wild bird? Go back and choose Pet bird or Wild bird.')); body.appendChild(el('p', { class: 'em-sub' }, notes(w).join(' ').replace('shown in the list, labelled', 'shown above, labelled')));
        } else { var rp = q('report animal cruelty', place, zip); section('Reporting services', 'These are reporting routes, not emergency dispatch. Response is decided by the agency.', rp.results.filter(function (x) { return E.serviceKind(x.record) === 'reporting_contact' || /animal_control|cruelty|rabies|shelter/.test((x.record.category_tags || []).join()); }), 'em-rep'); if (rp.alternatives && rp.alternatives.length) { var u = el('ul', { class: 'em-alt' }); rp.alternatives.forEach(function (alt) { var li = el('li'); li.appendChild(el('a', { href: alt.href, rel: 'noopener noreferrer', referrerpolicy: 'no-referrer' }, alt.label)); u.appendChild(li); }); body.appendChild(u); } }
        var r = el('div', { class: 'em-row' }), again = el('button', { type: 'button', class: 'btn-ghost' }, 'Start again'); again.addEventListener('click', s1); r.appendChild(again); body.appendChild(r);
        guide = { day: built.day, redo: function () { results(args[0], args[1], null, args[2], true); } };
      }
      if (!dlg.open) dlg.showModal(); s1(); /* open first, then focus the heading: focusing before showModal() is ignored and the browser would land on Close */
    }

    /* ---------- boot ---------- */
    function getJson(u) { return fetch(u, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
    /* ---------- loading and recovery: the page is never blank or dead, and Emergency always answers ---------- */
    /* Where things live. The preview folder uses the relative defaults; the production page (/animal-resources/map) sets absolute paths on <body>, so this file is the same bytes in both places. */ var BODY = document.body.dataset, STATIC_DIR = BODY.staticDir || '../../animal-resources.html', DATA_URL = BODY.dataUrl || '../../data/resource-directory.json', PINS_URL = BODY.pinsUrl || 'geo-batch1.json', REF_URL = BODY.refUrl || 'geo-reference.json', PINS_AUTH = BODY.pins === 'authorized', PRIV_URL = BODY.privacyUrl || '../../privacy.html', dataReady = false, closeWired = false;
    function safetyLine() { return 'If an animal is in immediate danger, call a veterinary emergency hospital directly. If a person is in danger, call 911. This page is not emergency dispatch.'; }
    function recoveryNode(failed) {
      var d = el('div', { class: 'pc-note recover', role: failed ? 'alert' : 'status', 'data-recovery': failed ? 'failed' : 'loading' });
      d.appendChild(el('p', null, failed ? 'The directory data could not be loaded, so search and the map are not available on this page.' : 'Loading the directory\u2026'));
      d.appendChild(el('p', null, safetyLine()));
      var p2 = el('p'); p2.appendChild(el('a', { href: STATIC_DIR }, 'Open the animal resources directory')); p2.appendChild(document.createTextNode(' (it works without this map and without JavaScript).')); d.appendChild(p2);
      if (failed) { var rb = el('button', { type: 'button', class: 'btn-primary', 'data-retry-load': '' }, 'Try again'); rb.addEventListener('click', function () { list.textContent = ''; list.appendChild(recoveryNode(false)); boot(); }); d.appendChild(rb); }
      return d;
    }
    function emergencyFallback() {
      var dlg = H('emdialog'); if (!dlg) return; var bodyEl = dlg.querySelector('[data-em-body]'); bodyEl.textContent = '';
      var h = el('h3', { tabindex: '-1', class: 'em-h' }, 'Emergency help'); bodyEl.appendChild(h);
      bodyEl.appendChild(el('p', { class: 'em-safe' }, safetyLine()));
      bodyEl.appendChild(el('p', { class: 'em-sub' }, dataReady ? '' : 'The directory data is not available right now, so no listings can be shown in this guide.'));
      var p2 = el('p'); p2.appendChild(el('a', { href: STATIC_DIR }, 'Open the animal resources directory')); p2.appendChild(document.createTextNode(' for emergency hospitals and phone numbers. It works without this map.')); bodyEl.appendChild(p2);
      if (!closeWired) { closeWired = true; dlg.querySelector('[data-em-close]').addEventListener('click', function () { dlg.close(); }); }
      if (!dlg.open) dlg.showModal(); h.focus();
    }
    var earlyEm = function () { emergencyFallback(); }; rootEl.querySelectorAll('[data-hook="emergency"]').forEach(function (b) { b.addEventListener('click', earlyEm); });
    function showFailure() {
      rootEl.dataset.failed = ''; list.textContent = ''; list.appendChild(recoveryNode(true)); live.textContent = 'The directory data could not be loaded.'; sheetOpen();
      if (!H('searchform').__failWired) { H('searchform').__failWired = true; H('searchform').addEventListener('submit', function (e) { if (!dataReady) { e.preventDefault(); list.textContent = ''; list.appendChild(recoveryNode(true)); } }); }
    }
    function sheetOpen() { rootEl.dataset.view = 'list'; rootEl.dataset.sheet = 'full'; rootEl.dataset.detail = 'closed'; }
    function boot() { return Promise.all([getJson(DATA_URL), getJson(PINS_URL).catch(function () { return null; }), G.load(REF_URL)]).then(onData, showFailure).then(null, showFailure); }
    list.appendChild(recoveryNode(false)); sheetOpen(); boot();
    function onData(trio) {
      if (!trio[0] || !Array.isArray(trio[0].records) || !trio[0].records.length) throw new Error('directory data is empty or malformed'); /* an empty directory must read as a failure, never as "nothing matches" */
      dataReady = true; rootEl.querySelectorAll('[data-hook="emergency"]').forEach(function (b) { b.removeEventListener('click', earlyEm); }); delete rootEl.dataset.failed;
      var d = trio[0], gb = trio[1], mapped0 = 0, dateBad = false; refMeta = trio[2];
      /* On the production page a position is drawn only if the pin file itself says release_authorized is "yes". Anything else (the default "no", a missing or misspelt flag, a candidate batch dropped in by mistake) draws no pin, and the list is unaffected. */ if (PINS_AUTH && !(gb && gb.meta && gb.meta.release_authorized === 'yes')) gb = null;
      /* Reviewed coordinates are merged in memory for this preview only. The published directory file is not changed. Information-only records never receive one. */
      /* The batch review date must be a real calendar date that is not in the future. A missing, malformed or future date means no pin is drawn at all; the list is unaffected. There is no fallback date. */ var bd = gb && gb.meta && gb.meta.reviewed_on, dateOk = typeof bd === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(bd) && E.isRealDate(bd) && bd <= E.houstonDay(); if (gb && gb.geo && !dateOk) { gb = null; dateBad = true; }
      if (gb && gb.geo) { geoMeta = gb.meta; SYN = gb.meta.synthetic === true; /* a file that says its positions are made up for testing is labelled everywhere */ d.records.forEach(function (r) { var g = gb.geo[r.id]; if (g && !r.information_only && validGeo(g)) { r.geo = { lat: g.lat, lon: g.lon, precision: 'street', source: 'address_geocoded', reviewed_on: bd, navigation: false }; PREC[r.id] = SYN ? 'synthetic' : 'street'; mapped0++; } }); if (SYN) { document.body.setAttribute('data-synthetic', ''); document.title = 'SYNTHETIC TEST DATA \u00b7 ' + document.title; } }
      records = d.records; built = E.build(records, {}); var mh = H('map'); eligibleN = records.filter(function (r) { return !!geoOf(r); }).length; eligibleWhy = dateBad ? 'date' : 'none'; syncLocControl();
      var gn = H('geonote'); if (gn) gn.textContent = (SYN && mapped0 ? 'SYNTHETIC TEST DATA: every position on this map is made up for testing and is not the real location of any organization. ' : '') + (mapped0 ? 'Map pins: approximate street locations, entrance unverified (US Census) for ' + mapped0 + ' of ' + records.length + ' listings, not rooftop or entrance positions. Every listing is in the list.' + (document.body.dataset.layout === 'launch' ? ' Positions come from an address lookup, not a site visit, and have not been checked by a person.' : ' Preview data, not published.') : (dateBad ? 'Map positions were not loaded because the review date of the position data is missing, invalid or in the future. Every listing is in the list.' : 'No map positions are loaded, so every listing is in the list.'));
      var pf = H('privfoot'); if (pf && !pf.firstChild) { pf.appendChild(document.createTextNode('How this map and the optional location button handle your data: ')); pf.appendChild(privLink()); } buildChips(); buildAdv(); search.value = S.q; if (S.loc) setLoc(S.loc); locIn.value = S.loc;
      suggest(search, sugItems, function (it) { apply(it.act); }, V + '-ac-q'); suggest(locIn, locItems, function (it) { apply(it.act); }, V + '-ac-l');
      H('searchform').addEventListener('submit', function (e) { e.preventDefault(); S.q = search.value; var NEAR = 'Near me (this visit only)', v = locIn.value, lm = H('locmsg');
        if (v === NEAR && S.user) { var kept = lm.textContent; setLoc(''); locIn.value = NEAR; lm.textContent = kept; } /* still using the device location the visitor chose */
        else { if (v === NEAR || !v.trim()) S.user = null; setLoc(v === NEAR ? '' : v); }
        S.shown = PAGE; S.sel = null; run(true); });
      H('usemap') && 0; H('useloc').addEventListener('click', useLocation);
      /* On phones the search card can be folded to give the map room. Folding changes nothing about the search itself: the fields, filters and results keep their state. */
      var ct = H('cardtoggle'); function setCard(min) { rootEl.dataset.card = min ? 'min' : 'open'; if (ct) { ct.setAttribute('aria-expanded', String(!min)); ct.textContent = min ? 'Show search' : 'Hide search'; } padMap(); live.textContent = min ? 'Search hidden. The map has more room.' : 'Search shown.'; if (!min && ct) ct.focus(); } if (ct) ct.addEventListener('click', function () { setCard(rootEl.dataset.card !== 'min'); }); rootEl.dataset.card = 'open'; root.addEventListener('resize', function () { if (isSide() && rootEl.dataset.card === 'min') setCard(false); });
      advBtn.addEventListener('click', function () { var o = adv.hidden; adv.hidden = !o; advBtn.setAttribute('aria-expanded', String(o)); });
      var eb = rootEl.querySelectorAll('[data-hook="emergency"]'); eb.forEach(function (b) { b.addEventListener('click', emergencyGuide); });
      var ed = H('emdialog'); if (ed) { if (!closeWired) { closeWired = true; ed.querySelector('[data-em-close]').addEventListener('click', function () { ed.close(); }); } ed.addEventListener('close', function () { guide = null; /* Safari does not focus a button when it is tapped or clicked, so the browser has nothing to return focus to: do it here */ var eb = H('emergency'); if (eb) eb.focus({ preventScroll: true }); }); }
      rootEl.querySelectorAll('[data-viewbtn]').forEach(function (b) { b.addEventListener('click', function () { setView(b.dataset.viewbtn); }); });
      var sh = H('sheetbtn'); if (sh) sh.addEventListener('click', function () { var s = rootEl.dataset.sheet === 'full' ? 'peek' : rootEl.dataset.sheet === 'half' ? 'full' : 'half'; rootEl.dataset.sheet = s; sh.setAttribute('aria-expanded', String(s !== 'peek')); });
      rootEl.dataset.view = S.view; rootEl.dataset.sheet = 'half'; rootEl.dataset.detail = 'closed'; setView(S.view); document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && rootEl.dataset.detail === 'open' && !document.querySelector('dialog[open]')) { e.preventDefault(); closeDetail(); } }); run(true); if (map && S.view !== 'list') map.fit(); sc = rootEl.querySelector('.searchcard');
      document.addEventListener('visibilitychange', function () { if (!document.hidden && built.day !== E.houstonDay()) run(false); }); setInterval(function () { if (built.day !== E.houstonDay()) run(false); }, 60000);
            root.__padMap = padMap; /* run observer work on the next frame, once: changing layout inside a ResizeObserver callback makes browsers report 'ResizeObserver loop completed with undelivered notifications' */ function coalesce(fn) { var q = 0; return function () { if (q) return; q = root.requestAnimationFrame(function () { q = 0; fn(); }); }; } function topPos() { rootEl.style.setProperty('--ptop', Math.round(sc.getBoundingClientRect().bottom - rootEl.querySelector('.stage').getBoundingClientRect().top + 12) + 'px'); } topPos(); if (root.ResizeObserver) new ResizeObserver(coalesce(topPos)).observe(sc); padMap(); if (map && S.view !== 'list') map.fit(); if (root.ResizeObserver) { var ro2 = new ResizeObserver(coalesce(function () { padMap(); syncInert(); })); ro2.observe(rootEl.querySelector('.panel')); ro2.observe(detail); } window.addEventListener('resize', function () { padMap(); syncInert(); if (S.sel && rootEl.dataset.detail === 'open') reveal(S.sel); }); rootEl.setAttribute('data-ready', '');
      root.__dir2 = { get map() { return map; }, get last() { return last; }, get shown() { return shownRec; }, S: S, run: run, select: select, records: records, setLoc: setLoc, emergency: emergencyGuide };
    }
  }
  document.querySelectorAll('[data-variant]').forEach(init);
})(window);
