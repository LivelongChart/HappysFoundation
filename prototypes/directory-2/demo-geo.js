/* DEMONSTRATION DATA ONLY. The published directory has no verified coordinates (0 of 141 records).
   These prototypes place a pin only for listings that name a city, at an approximate city centre with a small
   deterministic offset, so the map and list interactions can be compared. They are not the real locations of any
   organization, are never derived from private addresses, and must be replaced by verified, reviewed coordinates
   (the engine's existing `geo` rule) before any map ships. */
(function (root) {
  var CITY = { 'houston': [29.7604, -95.3698], 'katy': [29.7858, -95.8245], 'cypress': [29.9691, -95.6972], 'conroe': [30.3119, -95.4561], 'spring': [30.0799, -95.4172], 'magnolia': [30.2096, -95.7508], 'pearland': [29.5636, -95.2860], 'sugar land': [29.6197, -95.6349], 'friendswood': [29.5294, -95.2010], 'waller': [30.0555, -95.9261], 'willis': [30.4247, -95.4797], 'league city': [29.5075, -95.0949], 'baytown': [29.7355, -94.9774], 'rosenberg': [29.5572, -95.8085], 'webster': [29.5377, -95.1183], 'kingwood': [30.0502, -95.1888], 'the woodlands': [30.1658, -95.4613], 'galveston': [29.3013, -94.7977], 'richmond': [29.5822, -95.7608], 'pasadena': [29.6911, -95.2091] };
  var ZIP = { '77433': 'cypress', '77449': 'katy', '77494': 'katy', '77002': 'houston', '77573': 'league city', '77584': 'pearland', '77478': 'sugar land' };
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function pin(r) { var c = r && r.city && CITY[String(r.city).toLowerCase()]; if (!c || r.information_only) return null; var h = hash(r.id); return { lat: c[0] + (((h & 255) / 255) - .5) * .07, lon: c[1] + ((((h >> 8) & 255) / 255) - .5) * .07, demo: true }; }
  function place(text) { var t = String(text || '').trim().toLowerCase(); if (!t) return null; var z = t.match(/\b(\d{5})\b/); if (z) return ZIP[z[1]] ? { kind: 'zip', zip: z[1], name: ZIP[z[1]], ll: CITY[ZIP[z[1]]], approx: true } : { kind: 'zip', zip: z[1], name: null, ll: null }; if (/^\d+\s+\S+/.test(t) && /\d/.test(t.split(/\s+/)[0])) return { kind: 'address' }; var k = Object.keys(CITY).filter(function (c) { return t === c || t.indexOf(c) === 0 || c.indexOf(t) === 0; })[0]; return k ? { kind: 'city', name: k, ll: CITY[k] } : { kind: 'unknown' }; }
  root.DemoGeo = { CITY: CITY, ZIP: ZIP, pin: pin, place: place };
})(window);
