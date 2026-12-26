/* City and ZIP centres for the location field, loaded from geo-reference.json (US Census Gazetteer, public domain; built by scripts/build-geo-reference.cjs).
   A centre is where the map looks. It is never a listing's location. Street addresses are not geocoded here. */
(function (root) {
  var CITY = {}, ZIP = {}, NAMES = {}, ready = null, META = null;
  function load(url) { return ready || (ready = fetch(url, { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (d) { META = d.meta; Object.keys(d.places).forEach(function (k) { CITY[k] = [d.places[k][0], d.places[k][1]]; NAMES[k] = d.places[k][2]; }); ZIP = d.zips; return d.meta; }).catch(function () { return null; })); }
  function findCity(text) { var t = ' ' + String(text || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ') + ' ', best = null; Object.keys(CITY).forEach(function (c) { if (t.indexOf(' ' + c + ' ') > -1 && (!best || c.length > best.length)) best = c; }); return best; }
  function place(text) {
    var t = String(text || '').trim().toLowerCase(); if (!t) return null;
    if (/^\d+\s+\S+/.test(t) && !/^\d{5}(-\d{4})?$/.test(t)) { var ac = findCity(t); return { kind: 'address', name: ac, ll: ac ? CITY[ac] : null }; }
    var z = t.match(/\b(\d{5})\b/); if (z) return ZIP[z[1]] ? { kind: 'zip', zip: z[1], name: z[1], ll: ZIP[z[1]], approx: true } : { kind: 'zip', zip: z[1], name: null, ll: null };
    var k = findCity(t); if (k) return { kind: 'city', name: k, ll: CITY[k] };
    var p = Object.keys(CITY).filter(function (c) { return c.indexOf(t) === 0; })[0]; return p ? { kind: 'city', name: p, ll: CITY[p] } : { kind: 'unknown' };
  }
  root.RefGeo = { load: load, CITY: CITY, place: place, findCity: findCity, name: function (k) { return NAMES[k] || k; }, meta: function () { return META; }, common: ['houston', 'katy', 'sugar land', 'the woodlands', 'galveston', 'pearland', 'cypress', 'conroe'] };
})(window);
