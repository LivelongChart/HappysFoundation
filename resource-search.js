/* Enhances the resource directory on /animal-resources with the search engine. The static HTML list stays as the no-JavaScript fallback.
   What the visitor types, the ZIP code and any shared location live only in this page's memory: they are never written to the address bar, history, storage, cookies or any request, and a q or zip parameter in an old link is ignored and removed from the address bar on load.
   Only the coarse choices made from the page's own lists (service, animal, county, city) are mirrored into the URL so a filtered view can be shared. */
(function () {
  'use strict';
  var root = document.querySelector('[data-resource-engine]');
  var E = window.HappysResourceEngine;
  if (!root || !E || !window.fetch) return;
  var list = root.querySelector('[data-resource-list]');
  var searchInput = root.querySelector('[data-resource-search]');
  var chips = [].slice.call(root.querySelectorAll('[data-resource-filter]'));
  var status = root.querySelector('[data-resource-status]');
  var emptyNode = root.querySelector('[data-resource-empty]');
  var tools = root.querySelector('.directory-tools');
  if (!list || !searchInput || !tools) return;
  var PAGE = 20;
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var params = new URLSearchParams(location.search);
  var allowSynthetic = local && params.has('fixture');
  var known = {}; chips.forEach(function (b) { known[b.dataset.resourceFilter] = 1; }); Object.keys(E.CATEGORY_GROUPS).forEach(function (k) { known[k] = 1; });
  function csv(v) { return (v || '').split(',').filter(function (x) { return known[x] && x !== 'all'; }); }
  var state = { query: '', cats: csv(params.get('service')), species: params.get('animal') || 'all', county: params.get('county') || 'all', city: params.get('city') || 'all', jurisdiction: 'all', zip: '', near: null, shown: PAGE };
  var built = null, ctl = {};
  function el(tag, attrs, text) { var n = document.createElement(tag); if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); }); if (text != null) n.textContent = text; return n; }
  function pl(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  var ANIMAL_PL = { dog: 'dogs', cat: 'cats', horse: 'horses', bird: 'birds', rabbit: 'rabbits', livestock: 'livestock', wildlife: 'wildlife', reptile: 'reptiles', ferret: 'ferrets', small_mammal: 'small mammals', exotic: 'exotic animals' };
  function animalPl(s) { return ANIMAL_PL[s] || (s ? s + 's' : ''); }
  function fmtDate(iso) { var d = new Date(iso + 'T12:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
  function telHref(n) { var d = String(n).replace(/\D/g, ''); return 'tel:' + (d.length === 10 ? '+1' + d : d.length === 11 && d[0] === '1' ? '+' + d : d); }
  function fmtPhone(n) { var d = String(n).replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : String(n); }
  function dlRow(dl, k, node) { var d = el('div'); d.appendChild(el('dt', null, k)); var dd = el('dd'); dd.appendChild(typeof node === 'string' ? document.createTextNode(node) : node); d.appendChild(dd); dl.appendChild(d); }
  function card(x) {
    var r = x.record, a = el('article', { 'data-resource-entry': '', 'data-services': (r.services || (r.category_tags || []).filter(function (t) { return /^emergency_vet/.test(t); }).map(function () { return 'emergency'; })).join(' ') });
    if (x.tier === 2) a.className = 'is-priority';
    var main = el('div', { class: 'dr-main' });
    var kind = E.serviceKind(r), isEm = (r.category_tags || []).some(function (t) { return /^emergency_vet/.test(t); });
    var KIND_PREFIX = { on_call_emergency: 'On-call emergency service, call first · ', urgent_care: 'Urgent care, not a 24-hour emergency service · ', helpline: 'Telephone helpline, not a hospital · ' };
    main.appendChild(el('p', { class: 'directory-type' }, (r.information_only ? 'Information only, not a service route · ' : KIND_PREFIX[kind] ? KIND_PREFIX[kind] : isEm ? ((r.category_tags || []).indexOf('emergency_vet_limited_hours') > -1 ? 'Emergency or urgent care, limited hours · ' : 'Emergency care · ') : r.emergency_gate ? 'Routine care, not an emergency service · ' : '') + (r.type_label || (r.category_tags || []).join(' · ').replace(/_/g, ' '))));
    main.appendChild(el('h3', null, r.name));
    if (r.summary) main.appendChild(el('p', { class: 'dr-sum' }, r.summary));
    var meta = [];
    var area = r.service_area || [r.city, r.county].filter(Boolean).join(', ');
    if (x.outside) meta.push('Outside ' + x.outside);
    if (area) meta.push(area + (x.miles != null ? ' · about ' + x.miles + ' mi straight-line' : ''));
    if (r.last_checked) meta.push('Checked ' + fmtDate(r.last_checked));
    if ((isEm || kind) && r.emergency_verified_on && !r.emergency_stale) meta.push((isEm ? 'Emergency availability' : 'Availability') + ' verified ' + fmtDate(r.emergency_verified_on));
    if (meta.length) main.appendChild(el('p', { class: 'dr-meta' }, meta.join(' · ')));
    if (r.intake_limits) main.appendChild(el('p', { class: 'dr-meta dr-intake' }, 'Who can use this: ' + r.intake_limits));
    if (r.referral_instructions) main.appendChild(el('p', { class: 'dr-meta dr-refer' }, 'How to start: ' + r.referral_instructions));
    if (r.emergency_stale) main.appendChild(el('p', { class: 'dr-meta dr-withheld', role: 'note' }, (isEm ? 'Emergency availability' : 'Availability') + ' was last verified ' + (r.emergency_verified_on ? fmtDate(r.emergency_verified_on) : 'on an earlier date') + ' and has not been re-verified recently. Call before you travel.'));
    if (x.unconfirmed) main.appendChild(el('p', { class: 'dr-meta dr-withheld', role: 'note' }, ((r.species || []).indexOf('exotic') > -1 ? 'This listing says it treats exotic animals but has not confirmed which ones. Call first and ask whether they see your animal.' : 'This listing has not confirmed which animals it sees. Call first and ask whether they can treat your animal.')));
    if (r.emergency_withheld && r.limitations) main.appendChild(el('p', { class: 'dr-meta dr-withheld' }, r.limitations));
    a.appendChild(main);
    var acts = el('div', { class: 'dr-actions' });
    /* When a listing has several numbers that each name a department, every number is a visible button with its department name, so no one has to guess which line they are dialing. */
    var ph = r.phones || [], labeled = ph.length > 1 && ph.every(function (p) { return p.purpose && p.purpose !== 'general' && p.purpose.length <= 32; });
    (labeled ? ph.slice(0, 3) : ph.slice(0, 1)).forEach(function (p) { var lab = labeled ? String(p.purpose).replace(/_/g, ' ') : ''; acts.appendChild(el('a', { class: 'dr-btn', href: telHref(p.number), 'aria-label': 'Call ' + (lab ? lab + ' at ' : '') + fmtPhone(p.number) + ', ' + r.name }, 'Call ' + (lab ? lab + ' ' : '') + fmtPhone(p.number))); });
    if (E.safeUrl(r.website)) { var w = el('a', { class: 'dr-btn', href: E.safeUrl(r.website), target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Official website for ' + r.name + ' (opens in a new tab)' }, 'Website'); acts.appendChild(w); }
    var dir = E.directionsUrl(r); if (dir) acts.appendChild(el('a', { class: 'dr-btn', href: dir, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Directions to ' + r.name + ' (opens in a new tab)' }, 'Directions'));
    if (!(r.phones || []).length && r.email) acts.appendChild(el('a', { class: 'dr-btn', href: 'mailto:' + r.email, 'aria-label': 'Email ' + r.name }, 'Email'));
    a.appendChild(acts);
    var extra = el('dl'), has = false;
    if (r.hours || r.is_24h) { dlRow(extra, 'Hours', r.hours || 'Open 24 hours, as published by the provider'); has = true; }
    if (r.street_address) { dlRow(extra, 'Address', [r.street_address, r.city, r.state || 'TX', r.zip].filter(Boolean).join(', ')); has = true; }
    if (r.fees_eligibility) { dlRow(extra, 'Fees and eligibility', r.fees_eligibility); has = true; }
    if ((r.phones || []).length > 1 || (r.phones || []).some(function (p) { return p.purpose && p.purpose !== 'general'; })) {
      var f = document.createDocumentFragment(); (r.phones || []).forEach(function (p, i) { if (i) f.appendChild(document.createTextNode(' · ')); f.appendChild(el('a', { href: telHref(p.number) }, fmtPhone(p.number))); if (p.purpose && p.purpose !== 'general') f.appendChild(document.createTextNode(' (' + p.purpose + ')')); });
      dlRow(extra, 'Phone numbers', f); has = true;
    }
    if (r.email && (r.phones || []).length) { dlRow(extra, 'Email', el('a', { href: 'mailto:' + r.email }, r.email)); has = true; }
    if (r.limitations) { dlRow(extra, 'Limits', r.limitations); has = true; }
    if (has) { var det = el('details', { class: 'dr-more' }); det.appendChild(el('summary', null, 'More details')); det.appendChild(extra); a.appendChild(det); }
    return a;
  }
  function syncUrl() {
    var p = new URLSearchParams();
    if (state.cats.length) p.set('service', state.cats.join(','));
    if (state.species !== 'all') p.set('animal', state.species);
    if (state.county !== 'all') p.set('county', state.county);
    if (state.city !== 'all') p.set('city', state.city);
    if (allowSynthetic) { p.set('fixture', '1'); if (params.get('data')) p.set('data', params.get('data')); }
    var s = p.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
  }
  if (params.has('q') || params.has('zip')) syncUrl(); /* an old shared link may carry a search or ZIP: it is not used and is removed from the address bar */
  function render() {
    if (built.source && built.day !== E.houstonDay()) built = E.build(built.source, built.buildOpts); /* a new Houston day: verification windows are re-evaluated before anything is drawn */
    var out = E.search(built, { query: state.query, categories: state.cats, species: state.species, county: state.county, city: state.city, jurisdiction: state.jurisdiction, zip: state.zip, zipGeo: state.zipGeo, near: state.near });
    list.textContent = '';
    var frag = document.createDocumentFragment();
    var ukey = JSON.stringify([state.query, state.cats, state.species, state.county, state.city, state.zip]); if (ukey !== state.ukey) { state.ukey = ukey; state.showUnconf = false; }
    out.results.slice(0, state.shown).forEach(function (x) { frag.appendChild(card(x)); });
    list.appendChild(frag);
    if (out.unconfirmed && out.unconfirmed.length) {
      var ub = el('button', { type: 'button', class: 'dr-more-btn', 'aria-expanded': String(!!state.showUnconf) }, (state.showUnconf ? 'Hide' : 'Show') + ' ' + pl(out.unconfirmed.length, 'listing') + ' that ' + (out.unconfirmed.length === 1 ? 'has' : 'have') + ' not confirmed ' + animalPl(out.species) + ' (call first)');
      ub.addEventListener('click', function () { state.showUnconf = !state.showUnconf; render(); var b = list.querySelector('[data-unconfirmed-toggle]'); if (b) b.focus(); });
      ub.setAttribute('data-unconfirmed-toggle', ''); list.appendChild(ub);
      if (state.showUnconf) { var uf = document.createDocumentFragment(); out.unconfirmed.forEach(function (r) { uf.appendChild(card({ record: r, unconfirmed: true })); }); list.appendChild(uf); }
    }
    if (out.results.length > state.shown) {
      var more = el('button', { type: 'button', class: 'dr-more-btn' }, 'Show ' + Math.min(PAGE, out.results.length - state.shown) + ' more (' + (out.results.length - state.shown) + ' not shown)');
      more.addEventListener('click', function () {
        var prev = state.shown; state.shown += PAGE; render();
        /* The button is replaced by the new results, so move keyboard focus to the first new result instead of losing it. */
        var first = list.querySelectorAll('[data-resource-entry]')[prev], h = first && first.querySelector('h3');
        if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
      });
      list.appendChild(more);
    }
    if (out.nearby && out.nearby.results.length) {
      var nh = el('p', { class: 'dr-meta dr-nearby-title', role: 'note' }, 'Outside ' + out.nearby.place + ': ' + pl(out.nearby.total, 'verified listing') + (out.species ? ' that ' + (out.nearby.total === 1 ? 'names ' : 'name ') + animalPl(out.species) : '') + '. Call first to confirm they can help from where you are.' + (out.nearby.withheldOtherJurisdiction ? ' ' + pl(out.nearby.withheldOtherJurisdiction, 'city or county service') + ' tied to other places ' + (out.nearby.withheldOtherJurisdiction === 1 ? 'is' : 'are') + ' not shown, because ' + (out.nearby.withheldOtherJurisdiction === 1 ? 'it serves' : 'each serves') + ' its own area. Your city or ZIP is only a hint, so confirm which agency covers your address.' : ''));
      list.appendChild(nh); out.nearby.results.forEach(function (x) { x.outside = out.nearby.place; list.appendChild(card(x)); });
    }
    var all = !state.cats.length;
    chips.forEach(function (b) { var k = b.dataset.resourceFilter; b.setAttribute('aria-pressed', String(k === 'all' ? all : state.cats.indexOf(k) > -1)); });
    var nShown = Math.min(out.results.length, state.shown), msg = out.results.length ? 'Showing ' + nShown + ' of ' + out.results.length + (out.activeFilters ? ' matching' : '') + ' reviewed ' + (out.results.length === 1 ? 'resource' : 'resources') + (out.activeFilters ? ' (' + out.total + ' in the directory)' : '') + '.' : 'No verified listings in this directory match (' + out.total + ' in the directory).';
    if (out.notes.indexOf('zip-proximity') > -1) msg += ' Sorted by straight-line distance from the centre of ZIP ' + out.zip + ', not travel time.';
    if (out.nearby) msg += ' ' + (out.nearby.total ? pl(out.nearby.total, 'verified listing') + ' outside ' + out.nearby.place + ' ' + (out.nearby.total === 1 ? 'is' : 'are') + ' listed with the results, labelled.' : 'No verified listing outside ' + out.nearby.place + ' matches either.');
    if (out.notes.indexOf('place-not-listed') > -1) msg += ' No verified listing in this directory mentions ' + out.place + ' yet, so none are shown as local. That does not mean no service exists there.';
    if (out.farPlace) msg += ' This directory covers the Greater Houston area; it has no listings for ' + out.farPlace.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }) + '.';
    if (out.zip && out.zipFromQuery) msg += ' Using ZIP ' + out.zip + ' from your search.';
    if (out.zipIgnored) msg += ' ZIP matching needs verified location data that is not published yet, so the ZIP was not used to filter.';
    else if (out.zip && out.zipKnown === false && out.notes.indexOf('zip-proximity') < 0) msg += ' No reviewed listing covers ZIP ' + out.zip + ' yet.';
    if (out.outOfArea && out.zip) msg += ' ZIP ' + out.zip + ' looks outside the Greater Houston area this directory covers.';
    if (out.ignored && out.ignored.length) msg += ' ' + (out.ignored.length === 1 ? 'This word was' : 'These words were') + ' not found in the directory and ' + (out.ignored.length === 1 ? 'was' : 'were') + ' ignored: ' + out.ignored.join(', ') + '.';
    if (out.speciesFromQuery) msg += ' Showing only listings that name ' + animalPl(out.species) + ', as if you had chosen that animal.';
    if (out.notes.indexOf('wildlife-direct-care') > -1) msg += ' Showing wildlife rehabilitation centers that take general wildlife. Call first; intake is not promised, and marine-only, bird-only and administrative contacts are not listed here.';
    if (out.route === 'marine-sea-turtle' || out.route === 'marine-marine-mammal') msg += ' Showing the stranding route for ' + (out.route === 'marine-sea-turtle' ? 'sea turtles' : 'dolphins and other marine mammals') + '. Call the reporting number shown, or use the linked page. This is a reporting line, not emergency dispatch, and no 24-hour staffing is promised. No city animal-control fallback is shown.';
    if (out.route === 'marine-unsupported') msg += ' This directory has no verified contact for seals, sea lions or manatees, so no hospitals are listed. Please contact the Texas Parks and Wildlife Department or NOAA Fisheries through their own websites.';
    if (out.route === 'wild-bird') msg += ' Showing general wildlife contacts for wild birds. None of these listings confirms which bird species it accepts, and intake of seabirds such as pelicans and gulls is not promised. Call first and describe the bird before you bring it anywhere. For a pet bird, search for your pet bird instead.';
    if (out.route === 'bird-choice') msg += ' Choose wild bird or pet bird below.';
    if (out.notes.indexOf('unplaced-word') > -1) msg += ' We could not place a word in your search and no hospitals were added. Choose the animal in the Animal filter, or call a hospital directly.';
    if (out.staleWithheld) msg += ' ' + out.staleWithheld + (out.staleWithheld === 1 ? ' contact is' : ' contacts are') + ' not shown as a recommended route because its availability was not verified recently. Search for the organization by name to see its website; its phone numbers and availability stay hidden until it is re-verified.';
    else if (out.notes.indexOf('no-exact-emergency') > -1) msg += ' No emergency listing matches every part of your search, and none were added automatically. Remove a filter, or call a hospital directly.';
    if (local && allowSynthetic) msg += ' Local preview: these records are pending independent review and are not released.';
    if (out.notes.indexOf('emergency-zip') > -1) msg += ' Emergency hospitals are shown across the Greater Houston area, with any in ZIP ' + out.zip + ' first, because an emergency hospital may be in a nearby ZIP.' + (out.notes.indexOf('zip-proximity') > -1 ? '' : ' These results are regional and are not ordered by distance from ZIP ' + out.zip + ': a nearer hospital may be listed lower. Call first to confirm they can see your animal.');
    if (out.notes.indexOf('municipal-confirm-limits') > -1) msg += ' Animal control is local: confirm that the animal is inside the city limits of ' + (out.place || 'the place you named') + ' before you call. Only that place\'s own agency is shown; nothing is taken from a postal city, a ZIP code or a nearby office.';
    if (out.notes.indexOf('municipal-unconfirmed') > -1) msg += ' This directory has not confirmed which agency answers animal-control calls for ' + (out.place || 'that place') + ', so none is shown. Confirm the city limits of the address and contact that city directly.';
    if (out.notes.indexOf('municipal-filters-ignored') > -1) msg += ' Your service, animal, county, city and ZIP filters were not used for this animal-control answer. Clear the filters to search other kinds of help.';
    if (out.notes.indexOf('municipal-place-needed') > -1) msg += ' Animal control is local to each city. Add the city name to your search to see that city\'s own agency.';
    if (out.notes.indexOf('distance') > -1) msg += ' Sorted by straight-line distance from the location you shared, not travel time.';
    if (status) status.textContent = msg;
    if (ctl.clear) ctl.clear.hidden = !out.activeFilters;
    if (emptyNode) {
      emptyNode.textContent = '';
      var show = out.results.length === 0 || out.outOfArea || (out.route === 'municipal' && out.alternatives.length > 0);
      emptyNode.hidden = !show;
      if (show && out.choice) {
        emptyNode.appendChild(el('span', null, 'Is this a wild bird or a pet bird? Wild birds and pet birds go to different places, so please choose:'));
        var cu = el('ul'); out.choice.forEach(function (c) { var li = el('li'), b = el('button', { type: 'button', class: 'dr-more-btn' }, c.label); b.addEventListener('click', function () { state.query = c.query; searchInput.value = c.query; state.shown = PAGE; render(); searchInput.focus(); }); li.appendChild(b); cu.appendChild(li); }); emptyNode.appendChild(cu);
      } else if (show) {
        var why = [out.species ? animalPl(out.species) : '', out.place ? 'in ' + out.place : ''].filter(Boolean).join(' ');
        emptyNode.appendChild(el('span', null, out.route === 'municipal' && !out.results.length && !out.alternatives.length && out.notes.indexOf('municipal-place-needed') < 0 ? 'We could not confirm which agency answers animal-control calls for ' + (out.place || 'that place') + '. Please confirm the city limits of the address and contact that city directly.' : out.results.length ? (out.alternatives.length ? 'Official routes for animal-control requests:' : '') : (why ? 'Our directory has no verified listing for ' + why + '. This does not mean no service exists. ' : 'Our directory has no verified listing that matches. This does not mean no service exists. ') + (out.nearby && out.nearby.results.length ? 'Verified listings outside ' + out.nearby.place + ' are listed with the results, labelled. ' : '') + (out.alternatives.length ? 'Loosen a filter, shorten the search, or use an official route. A city name or ZIP in your search is only a hint, so confirm which agency covers your address:' : out.farPlace ? '' : 'Loosen a filter or shorten the search.' + ((!out.species || out.species === 'dog' || out.species === 'cat') ? ' Our directory has no verified animal-control route for this place yet; that does not mean none exists, so check with the city or county.' : ''))));
        var ul = el('ul'); out.alternatives.forEach(function (alt) { var li = el('li'); li.appendChild(el('a', { href: alt.href, rel: 'noopener noreferrer', referrerpolicy: 'no-referrer' }, alt.label)); ul.appendChild(li); }); emptyNode.appendChild(ul);
      }
    }
    if (ctl.urgent) ctl.urgent.hidden = !out.emergency;
    syncUrl();
  }
  function select(id, label, first, values, cur, key) {
    var s = el('select', { id: id }); s.appendChild(el('option', { value: 'all' }, first));
    values.forEach(function (v) { var o = el('option', { value: v }, v.charAt(0).toUpperCase() + v.slice(1).replace(/_/g, ' ')); if (v === cur) o.selected = true; s.appendChild(o); });
    s.addEventListener('change', function () { state[key] = s.value; state.shown = PAGE; render(); });
    var w = el('div', { class: 'directory-field' }); w.appendChild(el('label', { for: id }, label)); w.appendChild(s); return w;
  }
  function build() {
    var f = built.facets, row = el('div', { class: 'directory-extra' }), big = built.total >= 25;
    var zip = el('input', { id: 'resource-zip', type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: '10', placeholder: 'ZIP' });
    zip.value = state.zip; zip.addEventListener('input', function () { state.zip = E.normalizeZip(zip.value); state.shown = PAGE; render(); });
    var zw = el('div', { class: 'directory-field' }); zw.appendChild(el('label', { for: 'resource-zip' }, 'ZIP code')); zw.appendChild(zip); row.appendChild(zw);
    if (big && f.counties.length > 1) row.appendChild(select('resource-county', 'County', 'Any county', f.counties, state.county, 'county'));
    if (big && f.cities.length > 1) row.appendChild(select('resource-city', 'City', 'Any city', f.cities, state.city, 'city'));
    if (big && f.jurisdictions.length > 1) row.appendChild(select('resource-jur', 'Jurisdiction', 'Any jurisdiction', f.jurisdictions, state.jurisdiction, 'jurisdiction'));
    if (big && f.species.length > 1) row.appendChild(select('resource-species', 'Animal', 'Any animal', f.species, state.species, 'species'));
    if (f.hasGeo && navigator.geolocation) {
      var b = el('button', { type: 'button', class: 'directory-locate' }, 'Sort by distance');
      b.addEventListener('click', function () { navigator.geolocation.getCurrentPosition(function (p) { state.near = { lat: p.coords.latitude, lon: p.coords.longitude }; render(); }, function () { if (status) status.textContent = 'Location was not shared. You can still search by ZIP code.'; }, { maximumAge: 0, timeout: 10000 }); });
      row.appendChild(b);
    }
    ctl.clear = el('button', { type: 'button', class: 'directory-clear', hidden: '' }, 'Clear filters');
    ctl.clear.addEventListener('click', function () { state.query = ''; state.cats = []; state.species = state.county = state.city = state.jurisdiction = 'all'; state.zip = ''; state.shown = PAGE; searchInput.value = ''; zip.value = ''; [].forEach.call(row.querySelectorAll('select'), function (s) { s.value = 'all'; }); render(); });
    row.appendChild(ctl.clear);
    tools.insertBefore(row, tools.querySelector('.directory-filter-row'));
    ctl.urgent = el('p', { class: 'directory-urgent', hidden: '' }, 'Emergency: call the hospital before you travel. Call 911 only if a person is in immediate danger. Inside Houston, 311 handles animal-control requests.');
    tools.appendChild(ctl.urgent);
  }
  var EXTRA = { information: 'Information only', urgent: 'Urgent care', exotic: 'Exotic animal vets', poison: 'Poison helplines', wildlife: 'Wildlife', reporting: 'Animal cruelty reports', supplies: 'Food and financial aid' };
  function addChips() {
    var rowEl = root.querySelector('.directory-filter-row');
    Object.keys(EXTRA).forEach(function (k) {
      if (root.querySelector('[data-resource-filter="' + k + '"]')) return;
      var any = built.items.some(function (it) { return E.CATEGORY_GROUPS[k].some(function (w) { return it.cats.indexOf(w) > -1; }); });
      if (!any) return;
      var b = el('button', { type: 'button', 'data-resource-filter': k, 'aria-pressed': 'false' }, EXTRA[k]); rowEl.appendChild(b); chips.push(b); bind(b);
    });
  }
  function bind(b) {
    b.addEventListener('click', function () {
      var k = b.dataset.resourceFilter;
      if (k === 'all') state.cats = []; else { var i = state.cats.indexOf(k); if (i > -1) state.cats.splice(i, 1); else state.cats.push(k); }
      state.shown = PAGE; render();
    });
  }
  chips.forEach(bind);
  searchInput.value = state.query;
  searchInput.addEventListener('input', function () { state.query = searchInput.value; state.shown = PAGE; render(); });
  /* Re-draw when the tab is shown again or the Houston date changes, so an open page never keeps showing yesterday's verification decisions. */
  document.addEventListener('visibilitychange', function () { if (!document.hidden && built) render(); });
  setInterval(function () { if (built && built.source && built.day !== E.houstonDay()) render(); }, 60000);
  var url = '/data/resource-directory.json';
  var dataParam = params.get('data'); if (allowSynthetic && dataParam && /^\/[A-Za-z0-9_\/.-]+\.json$/.test(dataParam) && dataParam.indexOf('..') < 0) url = dataParam;
  fetch(url, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('data'); return r.json(); }).then(function (d) {
    var recs = d.records || []; if (!recs.length) return;
    built = E.build(recs, { allowSynthetic: allowSynthetic, preview: local }); root.setAttribute('data-engine-ready', ''); addChips(); build(); render();
    /* ZIP proximity needs verified listing coordinates AND a verified ZIP-centre file; without both, ZIP stays a plain match. */
    if (built.hasGeo) fetch('/data/zip-centroids.json', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (z) { if (z && z.zips) { state.zipGeo = z.zips; render(); } }).catch(function () {});
  }).catch(function () { root.removeAttribute('data-resource-engine'); });
})();
