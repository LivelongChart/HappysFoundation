/* Happy's resource search engine: pure functions, no DOM, no network, no storage.
   Runs in the browser (window.HappysResourceEngine) and in Node (module.exports) so it can be unit tested.
   Schema follows the reviewed T-074 structure. Only records that pass the release gate are searchable.
   Records are indexed once (build) and the index is reused, so search stays fast as the directory grows. */
(function (root) {
  'use strict';
  var RELEASED = { approved_public: 1, approved_local: 1 };
  /* Candidate status. Shown only in a local preview; a missing or unknown status always fails closed. Release needs separate permission tied to the exact revision (scripts/release-gate.cjs). */
  var PREVIEW_ONLY = { pending_independent_review: 1 };
  var CATEGORY_GROUPS = {
    emergency: ['emergency_vet_24h', 'emergency_vet_limited_hours', 'emergency_vet_on_call'],
    urgent: ['urgent_care_vet'],
    information: ['information_only'],
    exotic: ['exotic_vet'],
    poison: ['poison_helpline'],
    lost: ['lost_found', 'vaccine_microchip_clinic'],
    foster: ['rescue', 'foster_based_rescue', 'breed_or_species_rescue', 'foster_program', 'adoption', 'nonprofit_shelter'],
    tnr: ['tnr_community_cats'],
    'low-cost': ['low_cost_vet_clinic', 'spay_neuter', 'vaccine_microchip_clinic'],
    shelter: ['animal_control', 'municipal_shelter', 'county_shelter'],
    wildlife: ['wildlife_rehab', 'wildlife_official_contact'],
    reporting: ['cruelty_reporting', 'rabies_bite_reporting'],
    supplies: ['pet_food_supplies', 'financial_aid']
  };
  /* Animal words in a search. One distinct animal in the words is applied exactly like the Animal filter: the listing must name that animal. */
  var QUERY_SPECIES = { dog: 'dog', dogs: 'dog', puppy: 'dog', puppies: 'dog', pup: 'dog', cat: 'cat', cats: 'cat', kitten: 'cat', kittens: 'cat', kitty: 'cat', horse: 'horse', horses: 'horse', equine: 'horse', pony: 'horse', bird: 'bird', birds: 'bird', parrot: 'bird', parrots: 'bird', parakeet: 'bird', parakeets: 'bird', cockatiel: 'bird', budgie: 'bird', budgies: 'bird', macaw: 'bird', canary: 'bird', cockatoo: 'bird', lovebird: 'bird', rabbit: 'rabbit', rabbits: 'rabbit', bunny: 'rabbit', livestock: 'livestock', cow: 'livestock', goat: 'livestock', pig: 'livestock', sheep: 'livestock', cattle: 'livestock', reptile: 'reptile', reptiles: 'reptile', snake: 'reptile', snakes: 'reptile', lizard: 'reptile', turtle: 'reptile', tortoise: 'reptile', iguana: 'reptile', ferret: 'ferret', ferrets: 'ferret', hamster: 'small_mammal', hamsters: 'small_mammal', gerbil: 'small_mammal', chinchilla: 'small_mammal' };
  /* A record that only says 'exotic' (or lists nothing) has not confirmed any particular animal. It is offered on an explicit click, never as a confirmed match. */
  var UMBRELLA = { exotic: 1 };
  /* Phrases that name a category, not an animal. Their words are removed from the text match so they cannot match unrelated listings (for example 'control' in 'poison control'). */
  var PHRASES = [{ re: /\b(animal )?poison (control|help ?line|hot ?line|line|center|centre)\b|\banimal poison\b/, cats: ['poison'], words: { poison: 1, control: 1, helpline: 1, hotline: 1, hot: 1, line: 1, center: 1, centre: 1, animal: 1 } }, { re: /\burgent care\b/, cats: ['urgent', 'emergency'], words: { urgent: 1, care: 1 } }, { re: /\bexotics?( (animal|pet|vet|veterinar\w*|care|hospital|clinic|doctor))*\b/, cats: ['exotic'], words: { exotic: 1, exotics: 1, animal: 1, pet: 1, vet: 1, veterinary: 1, veterinarian: 1, care: 1, hospital: 1, clinic: 1, doctor: 1 } }];
  var EMERGENCY_TEXT = { emergency: 1, urgent: 1, er: 1, '24/7': 1, afterhours: 1 };
  /* A wild-mammal word (squirrel, raccoon...) asks for direct wildlife care: only rehabilitators marked wildlife_scope general qualify (not marine-only, bird-only or administrative contacts). */
  var WILD_MAMMAL = { otter: 1, otters: 1, beaver: 1, nutria: 1, bobcat: 1, squirrel: 1, squirrels: 1, raccoon: 1, raccoons: 1, opossum: 1, possum: 1, fawn: 1, deer: 1, bat: 1, bats: 1, armadillo: 1, coyote: 1, fox: 1, skunk: 1 };
  var WILD_NOISE = { injured: 1, hurt: 1, baby: 1, orphaned: 1, orphan: 1, sick: 1, found: 1 };
  /* Wildlife versus pets. Marine animals, wild birds and wild mammals each have their own route; ambiguity about a bird is put to the reader instead of guessed. */
  var MARINE_WORDS = { seal: 1, seals: 1, manatee: 1, manatees: 1, walrus: 1, sea: 1, turtle: 1, turtles: 1, dolphin: 1, dolphins: 1, porpoise: 1, porpoises: 1, whale: 1, whales: 1, manatee: 1, manatees: 1, marine: 1, mammal: 1, mammals: 1, lion: 1, lions: 1, stranded: 1, stranding: 1, dead: 1, entangled: 1, kemp: 1, kemps: 1, ridley: 1, injured: 1, hurt: 1, sick: 1 };
  var PET_BIRD = { parrot: 1, parrots: 1, parakeet: 1, parakeets: 1, cockatiel: 1, budgie: 1, budgies: 1, macaw: 1, canary: 1, cockatoo: 1, lovebird: 1 };
  var MM_UNSUPPORTED = /\b(sea lions?|seals?|manatees?|walrus(es)?)\b/;
  var STRONG_WILD_BIRD = { pelican: 1, seagull: 1, gull: 1, egret: 1, ibis: 1, spoonbill: 1, cormorant: 1, osprey: 1, eagle: 1, falcon: 1, kestrel: 1, vulture: 1, buzzard: 1, crane: 1, sparrow: 1, cardinal: 1, jay: 1, mockingbird: 1, woodpecker: 1, swan: 1, goose: 1, geese: 1, roadrunner: 1, tern: 1, plover: 1, sandpiper: 1, grackle: 1, wren: 1, finch: 1, robin: 1, bluebird: 1, kingfisher: 1, anhinga: 1, pelicans: 1, seagulls: 1, gulls: 1, egrets: 1, hawks: 1, owls: 1, ducks: 1, ducklings: 1, pigeons: 1, doves: 1, crows: 1, herons: 1, ospreys: 1, eagles: 1, vultures: 1, cranes: 1, sparrows: 1, cardinals: 1, jays: 1, fledgling: 1, nestling: 1, hatchling: 1, songbird: 1, songbirds: 1, hawk: 1, owl: 1, duck: 1, duckling: 1, pigeon: 1, dove: 1, hummingbird: 1, crow: 1, heron: 1 };
  var WEAK_WILD_BIRD = { baby: 1, wild: 1, found: 1, orphaned: 1, orphan: 1 };
  var BIRD_NOISE = Object.assign({ pelican: 1, seagull: 1, gull: 1, egret: 1, ibis: 1, spoonbill: 1, cormorant: 1, osprey: 1, eagle: 1, falcon: 1, kestrel: 1, vulture: 1, buzzard: 1, crane: 1, sparrow: 1, cardinal: 1, jay: 1, mockingbird: 1, woodpecker: 1, swan: 1, goose: 1, geese: 1, roadrunner: 1, tern: 1, plover: 1, sandpiper: 1, grackle: 1, wren: 1, finch: 1, robin: 1, bluebird: 1, kingfisher: 1, anhinga: 1, pelicans: 1, seagulls: 1, gulls: 1, egrets: 1, hawks: 1, owls: 1, ducks: 1, ducklings: 1, pigeons: 1, doves: 1, crows: 1, herons: 1, ospreys: 1, eagles: 1, vultures: 1, cranes: 1, sparrows: 1, cardinals: 1, jays: 1 }, { bird: 1, birds: 1, injured: 1, hurt: 1, sick: 1, baby: 1, wild: 1, found: 1, orphaned: 1, orphan: 1, fledgling: 1, nestling: 1, hatchling: 1, songbird: 1, songbirds: 1, hawk: 1, owl: 1, duck: 1, duckling: 1, pigeon: 1, dove: 1, hummingbird: 1, crow: 1, heron: 1 });
  var SPECIES_WORDS = { dog: 1, cat: 1, bird: 1, rabbit: 1, horse: 1, wildlife: 1, ferret: 1, reptile: 1 };
  var SYNONYMS = {
    vet: ['veterinary', 'veterinarian'], vets: ['veterinary'], veterinarian: ['veterinary'], er: ['emergency'], urgent: ['emergency'],
    '24/7': ['emergency'], afterhours: ['emergency'], stray: ['lost', 'found'], found: ['lost'], missing: ['lost'], chip: ['microchip'],
    kitten: ['cat'], kittens: ['cat'], kitty: ['cat'], cats: ['cat'], puppy: ['dog'], puppies: ['dog'], pup: ['dog'], dogs: ['dog'],
    feral: ['tnr', 'community'], tnvr: ['tnr'], cheap: ['low-cost'], affordable: ['low-cost'], lowcost: ['low-cost'], free: ['low-cost'],
    spay: ['spay_neuter'], neuter: ['spay_neuter'], pound: ['shelter'], pantry: ['food'], bite: ['rabies', 'bite'], bitten: ['bite'],
    cruelty: ['cruelty', 'abuse'], abuse: ['cruelty'], bird: ['wildlife'], squirrel: ['wildlife'], opossum: ['wildlife'], raccoon: ['wildlife'],
    vaccine: ['vaccination', 'vaccines'], vaccinations: ['vaccine'], shots: ['vaccine'], adopt: ['adoption'], surrender: ['rehome'], rehome: ['surrender']
  };
  var MISSPELLINGS = {
    emergancy: 'emergency', emergeny: 'emergency', emergecny: 'emergency', veternarian: 'veterinarian', vetrinarian: 'veterinarian', vetinarian: 'veterinarian',
    nueter: 'neuter', nuter: 'neuter', spade: 'spay', sheter: 'shelter', shelther: 'shelter', rescu: 'rescue', micorchip: 'microchip', microchp: 'microchip',
    vacination: 'vaccination', vacine: 'vaccine', wildlfe: 'wildlife', fosster: 'foster', adpot: 'adopt', adoptoin: 'adoption'
  };
  var STOP = { by: 1, at: 1, on: 1, was: 1, has: 1, had: 1, a: 1, an: 1, the: 1, in: 1, near: 1, for: 1, my: 1, i: 1, need: 1, needs: 1, help: 1, with: 1, to: 1, where: 1, can: 1, get: 1, of: 1, and: 1, or: 1, is: 1, are: 1, me: 1, find: 1, looking: 1, around: 1, at: 1, on: 1, that: 1, who: 1, what: 1, how: 1, do: 1, does: 1, there: 1, any: 1, some: 1, am: 1, im: 1, "i'm": 1, have: 1, has: 1, it: 1, its: 1, "it's": 1, please: 1, closest: 1, nearest: 1, local: 1 };
  var INTENT = {
    emergency: /\b(emergency|urgent|er|24\/7|after ?hours|bleeding|hit by|injured|hurt|wounded|poison|poisoned|seizure|seizures|not breathing|ate|eaten|swallowed|ingested|chocolate|xylitol|antifreeze|toxic|choking|collapsed|heatstroke|trauma|colic|bloat|bloated|dying|broken leg|cant breathe|cannot breathe)\b/,
    official: /\b(bite|bitten|rabies|cruelty|abuse|neglect|animal control|311|dangerous dog)\b/
  };
  /* Official routes. A city name or ZIP in a search is only a hint: none of these claims to know which agency covers the reader. Every set ends with the official directory and, for Harris County addresses, the official address lookup. */
  var OFFICIAL_ALTERNATIVES = [
    { label: 'If your address is inside the City of Houston limits: call 311 for animal-control requests', href: 'tel:311' },
    { label: 'If your address is in unincorporated Harris County: Harris County Pets, 281-999-3191 (services by appointment)', href: 'tel:+12819993191' },
    { label: 'Official list of local animal-control agencies for Harris and surrounding counties (Harris County Pets): find your city or county', href: 'https://www.countypets.com/Pet-Resources/Local-Animal-Control-Agencies' },
    { label: 'Harris County address lookup: check which agency covers your address', href: 'https://harriscounty.maps.arcgis.com/apps/ZoneLookup/index.html?appid=919887f8c91f4dd7a89a7472f592583d' }
  ];
  /* Phase 2. Place names the directory may be asked about (names only: no coordinates and no claim that any listing exists there). A place that no listing mentions is never silently ignored: the search returns no local result and says so. */
  var PLACES = ['rosenberg', 'richmond', 'needville', 'fulshear', 'sugar land', 'missouri city', 'stafford', 'meadows place', 'pearland', 'friendswood', 'league city', 'galveston', 'texas city', 'la marque', 'dickinson', 'alvin', 'angleton', 'lake jackson', 'clute', 'freeport', 'katy', 'brookshire', 'waller', 'hempstead', 'magnolia', 'conroe', 'the woodlands', 'montgomery', 'willis', 'huntsville', 'liberty', 'dayton', 'cleveland', 'baytown', 'pasadena', 'deer park', 'la porte', 'seabrook', 'webster', 'kemah', 'humble', 'kingwood', 'atascocita', 'tomball', 'cypress', 'spring', 'bellaire', 'manvel', 'rosharon', 'sealy', 'wharton', 'bay city', 'anahuac', 'hitchcock', 'santa fe', 'crosby', 'channelview', 'highlands', 'jersey village', 'houston'];
  /* Major places outside the area this directory covers: a search for one gets no Houston-area answer presented as local. */
  var OUT_OF_AREA = ['dallas', 'fort worth', 'austin', 'san antonio', 'el paso', 'corpus christi', 'lubbock', 'amarillo', 'laredo', 'waco', 'plano', 'arlington', 'san marcos', 'college station', 'beaumont', 'tyler', 'brownsville', 'mcallen', 'midland', 'odessa'];
  /* Places wholly or mainly in Harris County; the Harris County Pets agency list applies to these and to the county filter, nowhere else. */
  var HARRIS_PLACES = { houston: 1, pasadena: 1, baytown: 1, humble: 1, spring: 1, cypress: 1, kingwood: 1, bellaire: 1, 'deer park': 1, 'la porte': 1, 'jersey village': 1, crosby: 1, channelview: 1, highlands: 1, atascocita: 1 };
  /* Listings tied to one jurisdiction are never offered to people outside it. */
  var BOUND_TAGS = { municipal_shelter: 1, county_shelter: 1, animal_control: 1, cruelty_reporting: 1 };
  /* Reads the free-text jurisdiction into a kind and the places it names: city, county, state, national, private or area (descriptive only). A parse never creates a claim; it only decides who a listing is offered to. */
  function parseJurisdiction(text) {
    var t = fold(text).trim().replace(/\s+/g, ' '), m;
    if (!t) return { kind: 'unknown', names: [] };
    if (/^(private|none\b|no (geographic )?jurisdiction|no residency|not defined|nonprofit|volunteer|foster|open to everyone|program information)/.test(t) || /no (geographic )?jurisdiction|no service area/.test(t.slice(0, 80)) && !/^(city|county|unincorporated)/.test(t)) return { kind: 'private', names: [] };
    if (/^(national|nationwide|united states)/.test(t)) return { kind: 'national', names: [] };
    if (/^(state of texas|state game|texas coast|entire texas|texas regions|texas \()/.test(t)) return { kind: 'state', names: [] };
    if ((m = t.match(/^(?:within the )?(?:city|town|village) of ([a-z.' ]+?)(?=$|[;,(]| city limits| \(| animal| under| division| police| \/)/))) return { kind: 'city', names: [m[1].trim()] };
    if ((m = t.match(/^([a-z.' ]+?) city limits/))) return { kind: 'city', names: [m[1].trim()] };
    if ((m = t.match(/^(?:unincorporated )?([a-z. ]+?) county(?=$|[,;( ]|$)/)) && !/\b(and|to|serving|focus|north|south|east|west|for|support|nonprofit|of|the|pets)\b/.test(m[1])) return { kind: 'county', names: [m[1].trim()] };
    return { kind: 'area', names: [] };
  }
  function jurisdictionBound(r) {
    if (r.statewide_route === true) return false;
    if (r.jurisdiction_bound === true) return true; if (r.jurisdiction_bound === false) return false;
    if (/^(state of texas|national|nationwide|united states|entire texas|texas coast)/i.test(String(r.jurisdiction || ''))) return false;
    if (arr(r.category_tags).some(function (t) { return BOUND_TAGS[t]; })) return true;
    var pj = parseJurisdiction(r.jurisdiction); return pj.kind === 'city' || pj.kind === 'county';
  }
  function alternativesFor(c) {
    var A = OFFICIAL_ALTERNATIVES;
    if (c.skip || c.outOfArea) return []; /* a ZIP or city outside the covered area never gets these routes */
    if (c.sp && c.sp !== 'dog' && c.sp !== 'cat') return []; /* animal-control routes are not offered for other animals */
    var p = c.place;
    if (p === 'houston') return [A[0], A[3], A[2]];
    if (p && HARRIS_PLACES[p]) return [A[3], A[2]];
    if (p || (c.county && c.county !== 'harris')) return [A[2]]; /* the directory lists surrounding counties; the address lookup is Harris County only */
    return [A[0], A[1], A[3], A[2]];
  }
  function arr(v) { return Array.isArray(v) ? v : (v == null || v === '' ? [] : [v]); }
  function fold(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, ''); }
  function tokens(s) { return fold(s).replace(/[^a-z0-9/_\- ]+/g, ' ').split(/\s+/).filter(Boolean); }
  function normalizeZip(z) { var m = String(z == null ? '' : z).match(/\b(\d{5})(?:-\d{4})?\b/); return m ? m[1] : ''; }
  function inCoverageZip(z) { return /^77[0-5]\d\d$/.test(z); }
  /* A published position says how precise it is, where it came from, when it was reviewed and whether it may be used for directions. Directions are never offered from an approximate (street) position. */
  var GEO_PRECISION = { street: 1, address: 1, rooftop: 1, entrance: 1 }, GEO_SOURCE = { address_geocoded: 1, site_map: 1, field_verified: 1 }, GEO_NAV_PRECISION = { address: 1, rooftop: 1, entrance: 1 }, GEO_MAX_AGE_DAYS = 120;
  var HAS = Object.prototype.hasOwnProperty;
  function own(o, k) { return o !== null && o !== undefined && typeof k === 'string' && HAS.call(o, k); } /* an explicit value, never an inherited property such as "constructor" */
  function isNum(v) { return typeof v === 'number' && isFinite(v); } /* a real number: not null, blank, whitespace, a boolean, text or NaN/Infinity */
  function validCoord(g) { return !!g && typeof g === 'object' && isNum(g.lat) && isNum(g.lon) && Math.abs(g.lat) <= 90 && Math.abs(g.lon) <= 180; }
  function isRealDate(s) { /* YYYY-MM-DD that exists on the calendar (no November 31, no February 30, February 29 only in leap years) */
    var m = typeof s === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) : null; if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3], t = new Date(Date.UTC(y, mo - 1, d)); return y >= 1900 && t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
  }
  function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
  function geoProblems(g, today) {
    var w = [];
    if (!g || typeof g !== 'object') return ['geo is not a valid {lat, lon}'];
    if (!validCoord(g)) return ['geo is not a valid {lat, lon}'];
    if (!own(GEO_PRECISION, g.precision)) w.push('geo has no valid precision (street, address, rooftop or entrance)');
    if (!own(GEO_SOURCE, g.source)) w.push('geo has no valid source');
    if (!isRealDate(g.reviewed_on)) w.push('geo has no valid review date'); else if (g.reviewed_on > (today || todayIso())) w.push('geo review date is in the future');
    if (typeof g.navigation !== 'boolean') w.push('geo.navigation must be true or false');
    if (g.navigation === true && !own(GEO_NAV_PRECISION, g.precision)) w.push('directions cannot be allowed from an approximate position');
    return w;
  }
  /* Directions need a complete, valid geo record that is explicitly authorized for navigation, has a non-approximate precision, a known source and a real past review no older than GEO_MAX_AGE_DAYS. */
  function navigationAllowed(r) {
    if (!r || !own(r, 'geo') || !r.geo || typeof r.geo !== 'object') return false;
    var g = r.geo, today = todayIso();
    if (geoProblems(g, today).length) return false;
    return g.navigation === true && own(GEO_NAV_PRECISION, g.precision) && daysBetween(g.reviewed_on, today) <= GEO_MAX_AGE_DAYS;
  }
  function releaseCheck(r, allowSynthetic, preview) {
    var why = [];
    if (!r || typeof r !== 'object') return ['not a record'];
    if (r.synthetic && !allowSynthetic) why.push('synthetic fixture');
    var st = (r.release || {}).status;
    if (!RELEASED[st] && !(preview && PREVIEW_ONLY[st])) why.push(PREVIEW_ONLY[st] ? 'pending independent review: preview only' : 'release status is not approved');
    if (RELEASED[st] && !(r.release && r.release.independent_review && r.release.independent_review.reviewer && r.release.independent_review.date)) why.push('approved without an independent review record');
    if (arr(r.conflicts).length) why.push('unresolved conflicts');
    if (r.confidence === 'unverified' || r.status === 'unverified') why.push('unverified');
    if (!r.name) why.push('missing name');
    if (!r.website && !arr(r.phones).length && !r.email) why.push('no public contact');
    if (r.geo !== undefined && !allowSynthetic) why = why.concat(geoProblems(r.geo));
    /* An information-only listing is a name, a service description and an official link. Anything operational on it is a defect, so it fails closed. */
    var tg = arr(r.category_tags), infoTag = tg.indexOf('information_only') > -1;
    if (infoTag !== (r.information_only === true)) why.push('information_only flag and tag disagree');
    if (r.information_only === true) {
      var ops = ['phones', 'street_address', 'hours', 'email', 'service_zips', 'service_cities', 'service_counties', 'zip', 'geo', 'emergency_gate', 'emergency_verified_on', 'emergency_expires', 'intake_limits', 'fees_eligibility', 'referral_instructions', 'jurisdiction'].filter(function (k) { return r[k] && (!Array.isArray(r[k]) || r[k].length); });
      if (ops.length || arr(r.species).length || r.is_24h === true || tg.length !== 1 || !r.website) why.push('information-only listing carries operational fields or is not link-only');
    }
    return why;
  }
  function edit(a, b, max) {
    /* Optimal string alignment distance: insert, delete, substitute and swap of adjacent letters each cost 1. */
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var p2 = null, prev = [], cur, i, j, rowMin;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; rowMin = i;
      for (j = 1; j <= b.length; j++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1, v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (p2 && i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v; if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      p2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  function indexRecord(r) {
    var tags = arr(r.category_tags).concat(arr(r.services));
    var name = tokens([r.name].concat(arr(r.aliases)).join(' '));
    var area = tokens([r.service_area, r.city, r.county, r.jurisdiction, r.zip].concat(arr(r.service_zips), arr(r.service_cities), arr(r.service_counties)).join(' '));
    var cat = tokens(tags.join(' ').replace(/_/g, ' ') + ' ' + tags.join(' ') + ' ' + arr(r.species).join(' ') + ' ' + (r.org_type || '').replace(/_/g, ' ') + ' ' + (r.type_label || ''));
    var text = tokens([r.summary, r.fees_eligibility, r.intake_limits].join(' '));
    var vocab = [];
    var phones = arr(r.phones).map(function (p) { return String(p && p.number || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""); }).filter(Boolean);
    return { phones: phones, name: name, area: area, cat: cat, text: text, anySpecies: !arr(r.species).length || arr(r.species).indexOf('all') > -1, vocab: vocab };
  }
  /* Tags whose availability must be re-verified (opt in per record with emergency_gate): emergency and urgent care, and telephone helplines for poison, wildlife and emergency reporting. */
  var EMERGENCY_TAGS = { emergency_vet_24h: 1, emergency_vet_limited_hours: 1, emergency_vet_on_call: 1, urgent_care_vet: 1, poison_helpline: 1, wildlife_official_contact: 1, wildlife_rehab: 1, cruelty_reporting: 1, rabies_bite_reporting: 1 };
  var HOSPITAL_TAGS = { emergency_vet_24h: 1, emergency_vet_limited_hours: 1, emergency_vet_on_call: 1, urgent_care_vet: 1 };
  /* What kind of service a listing is: a 24/7 physical hospital, an on-call emergency service, limited-hours emergency or urgent care, or a telephone helpline. Never guessed from the name. */
  function serviceKind(r) {
    var t = arr(r.category_tags), has = function (k) { return t.indexOf(k) > -1; };
    if (has('emergency_vet_24h')) return r.is_24h === false ? 'emergency_hospital' : 'hospital_24_7';
    if (has('emergency_vet_on_call')) return 'on_call_emergency';
    if (has('emergency_vet_limited_hours')) return 'emergency_limited_hours';
    if (has('urgent_care_vet')) return 'urgent_care';
    if (has('poison_helpline')) return 'helpline';
    if (((has('wildlife_official_contact') || has('cruelty_reporting') || has('rabies_bite_reporting')) && !r.street_address && !(has('animal_control') || has('municipal_shelter') || has('county_shelter')))) return 'reporting_contact'; /* a wildlife or reporting contact (phone or web form). It is not labelled as a telephone helpline, and a city or county service is a jurisdiction service, not a contact line */
    return '';
  }
  /* Fail closed in the browser too: a record published with emergency_gate loses its emergency designation when the
     verification window (emergency_expires) has passed, is missing, or the record says it was withheld. The page then shows it as routine care. */
  /* Fields that carry time-sensitive safety information. They are removed from any listing whose verification lapsed or was withheld. The species list stays: it is a restriction, not a promise. */
  var SAFETY_FIELDS = ['phones', 'email', 'hours', 'summary', 'intake_limits', 'fees_eligibility', 'referral_instructions', 'street_address', 'service_zips', 'geo'];
  function stripSafety(r) { var o = {}; Object.keys(r).forEach(function (k) { if (SAFETY_FIELDS.indexOf(k) < 0) o[k] = r[k]; }); o.phones = []; o.type_label = 'Not recently verified'; return o; }
  function speciesNote(r) { var sp = arr(r.species).filter(function (x) { return x !== 'all'; }); return sp.length ? ' Animals the listing names: ' + sp.join(', ').replace(/_/g, ' ') + '.' : ''; }
  function fullNameTyped(it, tk) { return it.i.name.length > 0 && it.i.name.every(function (w) { return STOP[w] || tk.indexOf(w) > -1; }); }
  function gateEmergency(r, today) {
    if (!r) return r;
    var tags = arr(r.category_tags), has = tags.some(function (t) { return EMERGENCY_TAGS[t]; });
    if (!has && !r.is_24h) return r;
    function calendarDate(value) {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      var date = new Date(value + 'T00:00:00Z');
      return isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }
    var fresh = r.emergency_gate === true && !r.emergency_withheld &&
      calendarDate(r.emergency_verified_on) && calendarDate(r.emergency_expires) &&
      r.emergency_verified_on <= today && today <= r.emergency_expires;
    if (fresh) return r;
    if (!r.emergency_withheld) {
      /* Expired or missing verification is not evidence that the service stopped, so the listing stays findable by its own name. But everything that makes it a safety route is removed here, before any card, detail, link, map or fallback can show it: phone numbers, hours, the 24-hour claim, the service description, address and ZIP coverage. */
      var s = stripSafety(r);
      s.is_24h = false; s.emergency_stale = true; s.service_kind = serviceKind(r);
      s.limitations = 'Phone numbers, hours and availability are not shown because this listing has not been re-verified recently. Use the official website or contact the organization directly.' + speciesNote(r);
      return s;
    }
    var c = stripSafety(r);
    c.category_tags = tags.filter(function (t) { return !EMERGENCY_TAGS[t]; }); c.is_24h = false; c.emergency_withheld = true;
    c.limitations = 'Availability could not be re-verified recently, so it is not shown as ' + (serviceKind(r) === 'helpline' ? 'a verified helpline' : serviceKind(r) === 'reporting_contact' ? 'a verified contact' : 'an emergency service') + '. Call to confirm before relying on it.';
    c.type_label = (c.category_tags.join(' · ') || 'animal resource').replace(/_/g, ' ');
    return c;
  }
  function todayIso() {
    /* Houston calendar date, independent of the visitor’s time zone: a listing is current through the whole of its last day in Houston. */
    try { var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); if (/^\d{4}-\d{2}-\d{2}$/.test(p)) return p; } catch (e) {}
    var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  var cache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function build(records, o) {
    var allowSynthetic = o === true || !!(o && o.allowSynthetic), preview = !!(o && o.preview);
    var key = (allowSynthetic ? 'syn' : 'prod') + (preview ? '+pre' : ''), hit = cache && Array.isArray(records) && cache.get(records), today = todayIso();
    /* A cached build is valid only for the Houston day it was made on: verification windows end at the end of a Houston day. */
    if (hit && hit[key] && hit[key].day === today) return hit[key];
    var ok = [], held = [], areaVocab = {}, vocab = {}, counties = {}, cities = {}, juris = {}, species = {}, anyZip = false, anyGeo = false;
    arr(records).forEach(function (r) {
      var w = releaseCheck(r, allowSynthetic, preview);
      if (!w.length) { r = gateEmergency(r, today); if (!arr(r.category_tags).length && !arr(r.services).length) w = ['emergency-only listing failed its emergency verification']; }
      if (w.length) { held.push({ id: r && r.id, reasons: w }); return; }
      var i = indexRecord(r);
      i.name.concat(i.area, i.cat, i.text).forEach(function (t) { vocab[t] = 1; }); i.area.forEach(function (t) { areaVocab[t] = 1; });
      ok.push({ r: r, i: i, cats: arr(r.category_tags).concat(arr(r.services)), sp: arr(r.species), zips: arr(r.service_zips).concat(normalizeZip(r.zip) || []), cnty: [fold(r.county)].concat(arr(r.service_counties).map(fold)), cty: [fold(r.city)].concat(arr(r.service_cities).map(fold)), jur: fold(r.jurisdiction) });
      if (r.county) counties[r.county] = 1;
      if (r.city) cities[r.city] = 1;
      if (r.jurisdiction) juris[r.jurisdiction] = 1;
      arr(r.species).forEach(function (s) { if (s !== 'all') species[s] = 1; });
      if (normalizeZip(r.zip) || arr(r.service_zips).length) anyZip = true;
      if (validCoord(r.geo)) anyGeo = true;
    });
    var vocabList = Object.keys(vocab);
    var byLen = {};
    vocabList.forEach(function (v) { (byLen[v.length] = byLen[v.length] || []).push(v); });
    var built = { day: today, source: Array.isArray(records) ? records : null, buildOpts: o, items: ok, held: held, areaVocab: areaVocab, vocab: vocab, byLen: byLen, total: ok.length, hasZip: anyZip, hasGeo: anyGeo,
      facets: { counties: Object.keys(counties).sort(), cities: Object.keys(cities).sort(), jurisdictions: Object.keys(juris).sort(), species: Object.keys(species).sort(), hasZip: anyZip, hasGeo: anyGeo } };
    if (cache && Array.isArray(records)) { hit = hit || {}; hit[key] = built; cache.set(records, hit); }
    return built;
  }
  function closest(t, built) {
    var max = t.length >= 8 ? 2 : 1, best = null, bestD = max + 1;
    for (var L = t.length - max; L <= t.length + max; L++) {
      var list = built.byLen[L]; if (!list) continue;
      for (var k = 0; k < list.length; k++) { var d = edit(t, list[k], max); if (d < bestD) { bestD = d; best = list[k]; if (d === 1 && max === 1) return best; } }
    }
    return best;
  }
  function expand(query, built) {
    var out = [], vocab = built.vocab || built;
    tokens(query).forEach(function (t) {
      if (STOP[t]) return;
      if (MISSPELLINGS[t]) t = MISSPELLINGS[t];
      var alts = [t], syn = SYNONYMS[t.replace(/-/g, '')] || SYNONYMS[t];
      if (syn) alts = alts.concat(syn);
      if (!alts.some(function (a) { return vocab[a]; }) && t.length >= 4 && built.byLen) { var b = closest(t, built); if (b) alts.push(b); }
      out.push(alts);
    });
    return out;
  }
  function score(idx, groups) {
    var total = 0;
    for (var g = 0; g < groups.length; g++) {
      var best = 0, alts = groups[g];
      for (var a = 0; a < alts.length; a++) {
        var w = alts[a], s = 0;
        if (idx.name.indexOf(w) > -1) s = 6; else if (w.length >= 3 && idx.name.some(function (n) { return n.indexOf(w) === 0; })) s = 4;
        if (idx.cat.indexOf(w) > -1 && s < 4) s = 4;
        if (idx.area.indexOf(w) > -1 && s < 4) s = 4;
        /* The words emergency/urgent/ER never match free text: a listing that says it is NOT an emergency hospital must not qualify. */
        if (!s && idx.text.indexOf(w) > -1 && !EMERGENCY_TEXT[w]) s = 1;
        if (s > best) best = s;
      }
      if (!best) return 0;
      total += best;
    }
    return total;
  }
  function inGroups(item, keys) {
    if (!keys.length) return true;
    return keys.some(function (key) {
      var want = CATEGORY_GROUPS[key] || [key];
      return want.some(function (w) { return item.cats.indexOf(w) > -1; });
    });
  }
  function haversineMiles(a, b) {
    var R = 3958.8, rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function safeUrl(u) { return /^https?:\/\/[^\s]+$/i.test(String(u || '')) ? String(u) : ''; }
  function directionsUrl(r) {
    if (!r || !r.street_address) return '';
    if (own(r, 'geo') && r.geo !== undefined && !navigationAllowed(r)) return ''; /* any geographic data present (even invalid) must pass every navigation check; a listing with none keeps its address link */
    var q = [r.street_address, r.city, r.state || 'TX', r.zip].filter(Boolean).join(', ');
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  }

  /* Municipal animal control. A search for animal control in a named city is answered only by that city's own agency. A listing is offered only when its city or service city is the place named, and only if it is a municipal or county animal-control or shelter listing. A route is added only where an official city page has been read and recorded here. Nothing is inferred from a postal city, a ZIP or distance, and nothing from another place, a poison helpline or a clinic is used as a substitute. Anywhere else the answer is to confirm the city limits. */
  var MUNI_INTENT = /\b(animal control|animal services|animal enforcement|animal care and control|dog ?catcher|dog pound|animal pound|city pound)\b/;
  var MUNI_STOP = { in: 1, near: 1, me: 1, my: 1, the: 1, of: 1, for: 1, to: 1, a: 1, an: 1, phone: 1, number: 1, contact: 1, report: 1, call: 1, help: 1, find: 1, local: 1, office: 1, department: 1, officer: 1, complaint: 1, hotline: 1, city: 1, town: 1, tx: 1, texas: 1, and: 1, shelter: 1, stray: 1, loose: 1, i: 1, need: 1, how: 1, who: 1, do: 1, what: 1, is: 1, are: 1, at: 1, on: 1, with: 1 };
  var MUNI_TAGS = ['animal_control', 'municipal_shelter', 'county_shelter'];
  var MUNI_ROUTES = {
    houston: [{ label: 'If the animal is inside the City of Houston limits: BARC Animal Enforcement for non-emergency complaints, reported through Houston 311', href: 'https://houstontx.gov/barc/enforcement-info' }, OFFICIAL_ALTERNATIVES[3]],
    'sugar land': [{ label: 'If the animal is inside the City of Sugar Land limits: submit a Sugar Land 311 service request for animal services, or call the City at 281-275-2900. Non-emergency only: this is not a 24-hour animal dispatch line', href: 'https://www.sugarlandtx.gov/1590/Sugar-Land-311' }]
  };
  var MUNI_COUNTY_IDS = { 'harris county': ['GH-harris-county-pets-resource-center-harris-county-p-L1'], 'fort bend county': ['GH-fort-bend-county-animal-services-fbcas-L1'] };
  var MUNI_EXTRA_PLACES = ['houston', 'sugar land', 'richmond', 'katy', 'rosenberg', 'pasadena', 'baytown', 'league city', 'galveston', 'pearland', 'missouri city', 'stafford', 'conroe', 'the woodlands', 'cypress', 'humble', 'friendswood'];
  var COUNTY_OK = { 'harris county': 1, 'fort bend county': 1, 'galveston county': 1, 'brazoria county': 1, 'montgomery county': 1, 'waller county': 1, 'liberty county': 1, 'chambers county': 1 };
  function municipalSearch(built, query, opts) {
    var fq = fold(query); if (!MUNI_INTENT.test(fq)) return null;
    var filtered = !!(arr(opts.categories).length || (opts.category && opts.category !== 'all') || (opts.species && opts.species !== 'all') || (opts.county && opts.county !== 'all') || (opts.city && opts.city !== 'all') || (opts.jurisdiction && opts.jurisdiction !== 'all') || normalizeZip(opts.zip));
    if (OUT_OF_AREA.some(function (p) { return new RegExp('\\b' + p + '\\b').test(fq); })) return null;
    var known = {}; PLACES.concat(Object.keys(HARRIS_PLACES), MUNI_EXTRA_PLACES, built.facets.cities.map(fold)).forEach(function (p) { if (p) known[p] = 1; });
    var rem = fq.replace(MUNI_INTENT, ' ').replace(/\b\d{5}(-\d{4})?\b/g, ' ').split(/[^a-z]+/).filter(function (w) { return w && !MUNI_STOP[w] && !QUERY_SPECIES[w]; });
    /* The whole place phrase is resolved first. "south houston" and "houston county" are not Houston: a phrase that only contains a known place, with other words around it, is an unknown place and is answered by confirming the limits, never by the shorter name inside it. */
    var phrase = rem.join(' '), place = '';
    var toks = fq.replace(MUNI_INTENT, ' ').replace(/\b\d{5}(-\d{4})?\b/g, ' ').split(/[^a-z]+/).filter(Boolean), cand = Object.keys(known).filter(function (k) { return /\bcounty$/.test(k) ? !!COUNTY_OK[k] : true; }).sort(function (a, b) { return b.length - a.length; });
    cand.forEach(function (k) {
      if (place) return; var kw = k.split(' ');
      for (var at = 0; at + kw.length <= toks.length; at++) {
        if (kw.every(function (w, x) { return toks[at + x] === w; })) { var restW = toks.slice(0, at).concat(toks.slice(at + kw.length)); if (restW.every(function (w) { return MUNI_STOP[w] || QUERY_SPECIES[w]; })) { place = k; return; } }
      }
    });
    if (!place && phrase) place = phrase;
    if (!place) {
      /* No place named: animal control is local to a city, so no city's listing, no county list and no poison helpline is offered. The reader is asked for the place; the general official routes stay. */
      return { ignored: [], results: [], held: built.held, total: built.total, notes: ['municipal-place-needed'].concat(filtered ? ['municipal-filters-ignored'] : []), zip: normalizeZip(opts.zip), zipFromQuery: false, zipIgnored: false, zipKnown: null, outOfArea: false, farPlace: '', emergency: false, alternatives: alternativesFor({ sp: '', place: '', county: '', outOfArea: false, skip: false }), activeFilters: 1, species: '', speciesFromQuery: false, unconfirmed: [], place: '', placeListed: true, staleWithheld: 0, route: 'municipal', fallback: [] };
    }
    var label = place.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }), rows = [];
    /* A listing answers an animal-control search only when BOTH are explicit in its own record: it is a public agency that provides a municipal or county animal service (tag and org type, not information-only), and the place named is the city it is located in or a county agency named in MUNI_COUNTY_IDS. Nothing is matched from words inside an organization's name, from a service area sentence, from a postal city or from distance. Information-only listings carry no verified service or jurisdiction, so they are never offered as the local agency; they stay in ordinary browsing and search. */
    built.items.forEach(function (it) {
      var r = it.r; if (r.emergency_stale || r.information_only === true || r.org_type !== 'public_agency') return;
      if (!MUNI_TAGS.some(function (t) { return it.cats.indexOf(t) > -1; })) return;
      var here = /\bcounty$/.test(place) ? (MUNI_COUNTY_IDS[place] || []).indexOf(r.id) > -1 : (fold(r.city) === place);
      if (here) rows.push({ local: true, record: r, score: 10, tier: 0, suit: 0 });
    });
    rows.sort(function (a, b) { return b.tier - a.tier || String(a.record.name).localeCompare(String(b.record.name)); });
    var alts = (MUNI_ROUTES[place] || (place === 'harris county' ? [OFFICIAL_ALTERNATIVES[3]] : [])).slice(), notes = [rows.length || alts.length ? 'municipal-confirm-limits' : 'municipal-unconfirmed']; if (filtered) notes.push('municipal-filters-ignored');
    return { ignored: [], results: rows, held: built.held, total: built.total, notes: notes, zip: normalizeZip(opts.zip), zipFromQuery: false, zipIgnored: false, zipKnown: null, outOfArea: false, farPlace: '', emergency: false, alternatives: alts, activeFilters: 1, species: '', speciesFromQuery: false, unconfirmed: [], place: label, placeListed: rows.length > 0, staleWithheld: 0, route: 'municipal', fallback: [] };
  }
  function search(input, opts) {
    opts = opts || {};
    var built = input && input.items && input.facets ? input : build(input, { allowSynthetic: opts.allowSynthetic, preview: opts.preview });
    if (built.source && built.day !== todayIso()) built = build(built.source, built.buildOpts); /* a page left open across Houston midnight never keeps yesterday's verification decisions */
    var query = String(opts.query == null ? '' : opts.query).slice(0, 200).trim(), notes = [];
    if (!opts._nearby && !opts._unconfirmed) { var muni = municipalSearch(built, query, opts); if (muni) return muni; }
    var zip = normalizeZip(opts.zip), zipFromQuery = false;
    /* A query that is only a phone number (any punctuation, 7+ digits) matches listed phone numbers. */
    var pd = /^[\d\s().+\-]+$/.test(query) ? query.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "") : ""; if (pd.length < 7) pd = "";
    if (!zip && !pd) { var qz = normalizeZip(query); if (qz) { zip = qz; zipFromQuery = true; } }
    var cleanQuery = pd ? "" : zipFromQuery ? query.replace(/\b\d{5}(?:-\d{4})?\b/, ' ') : query;
    var cityFold = built.facets.cities.map(fold), foldQ = fold(cleanQuery), missingPlace = '', queryPlace = '', farPlace = '';
    if (!opts._nearby) OUT_OF_AREA.some(function (p) { if (!new RegExp('\\b' + p + '\\b').test(foldQ) || cityFold.indexOf(p) > -1) return false; farPlace = p; cleanQuery = cleanQuery.replace(new RegExp('\\b' + p + '\\b', 'i'), ' '); return true; });
    if (!opts._nearby) { PLACES.some(function (p) { if (!new RegExp('\\b' + p + '\\b').test(foldQ)) return false; if (cityFold.indexOf(p) > -1 || (p.indexOf(' ') < 0 && built.areaVocab[p])) { queryPlace = queryPlace || p; return false; } /* a search that is only a place name still finds an information-only listing that names the place; it proves no coverage */ if (!cleanQuery.replace(new RegExp('\\b' + p + '\\b', 'i'), '').trim() && built.items.some(function (x) { return x.r.information_only === true && new RegExp('\\b' + p + '\\b').test(fold(x.r.name)); })) return false; missingPlace = p; cleanQuery = cleanQuery.replace(new RegExp('\\b' + p + '\\b', 'i'), ' '); return true; }); }
    var placeWithNeed = !!queryPlace && !!fold(cleanQuery).replace(new RegExp('\\b' + queryPlace + '\\b', 'g'), ' ').trim();
    var groups = cleanQuery ? expand(cleanQuery, built) : [], ignored = [], noneKnown = false;
    var sp = opts.species && opts.species !== 'all' ? opts.species : '', spFromQuery = false;
    var fq = fold(cleanQuery), tk = tokens(cleanQuery), route = '', marine = '', wildBird = false, birdChoice = false, petBirdIntent = false;
    if (/\bsea ?turtles?\b|\bkemp|\bridley\b/.test(fq)) marine = 'sea_turtle'; else if (/\b(dolphins?|porpoises?|whales?|marine mammals?)\b/.test(fq)) marine = 'marine_mammal'; else if (MM_UNSUPPORTED.test(fq)) marine = 'unsupported';
    if (marine) { route = marine === 'unsupported' ? 'marine-unsupported' : 'marine-' + marine.replace('_', '-'); groups = groups.filter(function (g) { return !MARINE_WORDS[g[0]]; }); }
    else if (!sp) {
      var birdTok = tk.indexOf('bird') > -1 || tk.indexOf('birds') > -1, pet = tk.some(function (w) { return PET_BIRD[w]; }) || (birdTok && (tk.indexOf('pet') > -1 || tk.indexOf('my') > -1));
      var strong = tk.some(function (w) { return STRONG_WILD_BIRD[w]; }), weak = tk.some(function (w) { return WEAK_WILD_BIRD[w]; });
      if (pet) { petBirdIntent = true; route = 'pet-bird'; }
      else if (strong || (birdTok && weak)) { wildBird = true; route = 'wild-bird'; groups = groups.filter(function (g) { return !BIRD_NOISE[g[0]]; }); }
      else if (birdTok) { birdChoice = true; route = 'bird-choice'; groups = groups.filter(function (g) { return !BIRD_NOISE[g[0]]; }); }
    }
    var qs = {}; tokens(cleanQuery).forEach(function (w) { if (QUERY_SPECIES[w]) qs[QUERY_SPECIES[w]] = 1; });
    var qk = Object.keys(qs); if (!sp && qk.length === 1 && !marine && !wildBird && !birdChoice) { sp = qk[0]; spFromQuery = true; }
    var wildIntent = !marine && !wildBird && tokens(cleanQuery).some(function (w) { return WILD_MAMMAL[w]; });
    if (wildIntent) groups = groups.filter(function (g) { return !WILD_MAMMAL[g[0]] && !WILD_NOISE[g[0]]; });
    if (sp) groups = groups.filter(function (g) { return QUERY_SPECIES[g[0]] !== sp; });
    /* 'found stray dog': found and stray name the same need, so they must not both be required. */
    if (groups.some(function (g) { return g[0] !== 'found' && g.indexOf('lost') > -1; })) groups = groups.filter(function (g) { return g[0] !== 'found'; }); /* the animal is applied as a filter, not as a text word */
    if (groups.length) {
      /* Words that appear nowhere in the directory (for example “my dog ate”) are set aside instead of making every search return nothing; the page tells the reader which words were ignored. */
      var known = groups.filter(function (g) { return g.some(function (a) { return built.vocab[a]; }); });
      groups.forEach(function (g) { if (known.indexOf(g) < 0) ignored.push(g[0]); });
      noneKnown = !known.length; groups = known;
    }
    var cats = arr(opts.categories).concat(opts.category && opts.category !== 'all' ? [opts.category] : []);
    var userCats = cats.slice();
    PHRASES.forEach(function (ph) { if (ph.re.test(fold(cleanQuery))) { ph.cats.forEach(function (c) { if (cats.indexOf(c) < 0) cats.push(c); }); groups = groups.filter(function (g) { return !ph.words[g[0]]; }); ignored = ignored.filter(function (w) { return !ph.words[w]; }); } });
    var staleHeld = 0;
    var emergencyIntent = INTENT.emergency.test(fold(query)) || cats.indexOf('emergency') > -1 || cats.indexOf('poison') > -1;
    var officialIntent = INTENT.official.test(fold(query)) || cats.indexOf('reporting') > -1;
    var zipGeo = opts.zipGeo && opts.zipGeo[zip] && isFinite(opts.zipGeo[zip].lat) && isFinite(opts.zipGeo[zip].lon) ? opts.zipGeo[zip] : null, zipProx = !!zipGeo && built.hasGeo;
    var zipUsable = !!zip && built.hasZip && !zipProx;
    var county = opts.county && opts.county !== 'all' ? fold(opts.county) : '';
    var city = opts.city && opts.city !== 'all' ? fold(opts.city) : '';
    var jur = opts.jurisdiction && opts.jurisdiction !== 'all' ? fold(opts.jurisdiction) : '';
    var rows = [], unconf = !!opts._unconfirmed, blocked = false;
    if (birdChoice || marine === 'unsupported') blocked = true; /* an animal with no confirmed route gets an explicit no-match, never a hospital list */
    /* An emergency search with a word we cannot place (possibly an animal) and no confirmed animal gets no hospitals, not every hospital. */
    if (emergencyIntent && !sp && !unconf && !marine && !wildBird && !wildIntent && ignored.some(function (w) { return !INTENT.emergency.test(w) && !STOP[w]; })) { blocked = true; notes.push('unplaced-word'); }
    var INFO_BLOCK = /\b(wildlife|wild|injured|hurt|orphan\w*|stranded|strand\w*|emergenc\w*|urgent|bleeding|poison\w*|bite|bitten|cruelty|abuse\w*|neglect\w*|rabies|rabid|sick|dying|trauma|hit by)\b/;
    function collect(groups, onlyEmergency) {
    for (var n = 0; n < built.items.length; n++) {
      var it = built.items[n];
      /* Information-only listings are never routes: not in emergency, wildlife, marine, bird, reporting, ZIP, phone or species searches, never in outside-place suggestions. They appear only for general name or service searches, after verified listings. */
      if (it.r.information_only === true && (INFO_BLOCK.test(fq) || sp || emergencyIntent || marine || wildBird || wildIntent || officialIntent || birdChoice || petBirdIntent || zipUsable || pd || opts._nearby || opts._unconfirmed)) continue;
      /* A listing whose verification lapsed is never a route and never appears under a category, an animal, a ZIP, a phone number or an emergency, urgent, wildlife or reporting search. It can be found only by typing its own name, and then shows no phone, hours or availability. */
      if (it.r.emergency_stale && groups.length && !userCats.length && !sp && !zipUsable && !pd && !opts._nearby && !opts._unconfirmed && groups.every(function (g) { return g.some(function (a) { return it.i.name.indexOf(a) > -1; }); }) && fullNameTyped(it, tk)) { rows.push({ local: false, record: it.r, score: 1, tier: -1, suit: 0 }); continue; }
      if (/^poison control$/.test(fq) && !inGroups(it, ["poison"])) continue;
      if (!inGroups(it, cats)) continue;
      if (onlyEmergency && !marine && !wildBird && !wildIntent && !inGroups(it, ['emergency', 'poison'])) continue; /* marine and wild-bird routes are reporting routes, not hospitals */
      if (wildIntent && !(it.r.category_tags.indexOf('wildlife_rehab') > -1 && it.r.wildlife_scope === 'general')) continue;
      if (marine && arr(it.r.marine_taxa).indexOf(marine) < 0) continue;
      if (wildBird && it.r.wildlife_scope !== 'general' && it.r.wildlife_scope !== 'birds_only') continue;
      if (petBirdIntent && it.r.wildlife_scope) continue; /* a pet bird is not a wildlife case */
      /* An empty species list is never a confirmed match. Only an explicit species (or, for dog and cat, an explicit 'all') counts. */
      if (sp) {
        var confirmed = it.sp.indexOf(sp) > -1 || (it.sp.indexOf('all') > -1 && (sp === 'dog' || sp === 'cat'));
        var umb = it.sp.length === 0 || it.sp.every(function (s) { return UMBRELLA[s]; });
        if (unconf ? (confirmed || !umb) : !confirmed) continue;
      } else if (unconf) continue;
      if (pd && !it.i.phones.some(function (x) { return x.indexOf(pd) > -1; })) continue;
      if (county && it.cnty.indexOf(county) < 0) continue;
      if (city && it.cty.indexOf(city) < 0) continue;
      if (jur && it.jur !== jur) continue;
      var zm = zipUsable && it.zips.indexOf(zip) > -1, hospital = emergencyIntent && inGroups(it, ['emergency', 'poison']);
      if (zipUsable && !zm && !hospital) continue;
      /* An emergency, wildlife or reporting route never recommends a contact whose verification has lapsed. It stays findable by name or category, labelled as not recently verified. */

      if (it.r.emergency_stale) { if ((emergencyIntent || wildIntent || wildBird || marine || officialIntent || cats.length) && inGroups(it, ['emergency', 'urgent', 'poison', 'wildlife', 'reporting'])) staleHeld++; continue; }
      /* An information-only listing has no verified location or service. It may answer a search that is only a place name (it proves no coverage), but when a place is combined with a need ("animal shelter Waller") it is never offered as local help just because its name contains the place word. */
      if (it.r.information_only === true && queryPlace && placeWithNeed) continue;
      var s, localHit = false;
      if (marine || wildBird) {
        /* A statewide reporting route is never removed by place or descriptive words ('on the beach', 'hit by a boat', 'Galveston'). A place word only ranks local listings first. */
        var pw = groups.filter(function (g) { return built.areaVocab[g[0]]; }); localHit = pw.length > 0 && score(it.i, pw) > 0; s = 1 + (localHit ? 10 : 0);
      } else if (false) {}
      if (!(marine || wildBird) && hospital && !cats.length && !inGroups(it, ['emergency']) && !/\b(poison|poisoned|ate|eaten|swallowed|ingested|chocolate|xylitol|antifreeze|toxic)\b/.test(fold(query))) continue; /* a poison helpline is not an answer to an injury */
      if (marine || wildBird) { /* scored above */ } else if (hospital && !cats.length && groups.length) {
        /* In an emergency search, descriptive words ('hit by car', 'trauma') rank a hospital but never hide it: a hospital that does not repeat them is still a valid place to call. Place names stay required. */
        var must = it.r.statewide_route ? [] : groups.filter(function (g) { return built.areaVocab[g[0]]; }), soft = groups.filter(function (g) { return !built.areaVocab[g[0]]; });
        s = must.length ? score(it.i, must) : 1; if (s) soft.forEach(function (g) { s += score(it.i, [g]); });
      } else s = groups.length ? score(it.i, groups) : 1;
      if (noneKnown && !onlyEmergency && !marine && !wildBird) continue;
      if (!s) continue;
      var tier = it.r.information_only === true ? -1 : 0;
      if (marine && it.r.marine_primary) tier = 3; else if (wildBird && it.r.category_tags.indexOf('wildlife_rehab') > -1) tier = 1;
      if (emergencyIntent && inGroups(it, ['emergency', 'poison'])) tier = it.r.emergency_stale ? 1 : 2;
      else if (officialIntent && it.r.org_type === 'public_agency') tier = 2;
      if (cats.indexOf('urgent') > -1 && inGroups(it, ['urgent'])) tier = 3; /* a listing that names itself urgent care comes before general emergency hospitals when someone asks for urgent care */
      rows.push({ local: localHit, record: it.r, score: s + tier * 10 + (zm ? 50 : 0) + (sp && it.sp.indexOf(sp) > -1 ? 5 : 0), tier: tier, suit: (zm ? 2 : 0) + (sp && it.sp.indexOf(sp) > -1 ? 1 : 0) });
    }
    }
    /* Wildlife, marine and wild-bird routes are statewide reporting routes: a place in the search only ranks, it never empties them. */
    var placeEmpty = (missingPlace && !marine && !wildBird && !wildIntent) || farPlace;
    if (!blocked && !placeEmpty) collect(groups, emergencyIntent && ignored.length > 0 && !cats.length);
    if (!blocked && !placeEmpty && !rows.length && groups.length > 1 && !pd) {
      /* Nothing matched every word: set aside the one word whose removal gives the most specific non-empty result, and say so. */
      var best = null;
      groups.forEach(function (g, gi) {
        if (built.areaVocab[g[0]] || SPECIES_WORDS[g[0]]) return; /* never set aside a place name: that would answer for the wrong jurisdiction */
        var weak = (built.vocab[g[0]] || SYNONYMS[g[0]]) ? 1 : 0; var keep = groups.filter(function (_, k) { return k !== gi; }); rows = []; collect(keep, emergencyIntent); if (rows.length && (!best || weak < best.weak || (weak === best.weak && rows.length < best.rows.length))) best = { rows: rows, drop: g[0], weak: weak }; });
      rows = best ? best.rows : []; if (best) ignored.push(best.drop);
    }
    /* No automatic broadening: never swap in every hospital when nothing matches. The reader is told and can ask for unconfirmed listings. */
    if (farPlace) notes.push('outside-area-place'); else if (missingPlace && placeEmpty && !birdChoice) notes.push('place-not-listed'); else if (missingPlace) notes.push('place-is-a-hint');
    if (staleHeld) notes.push('stale-contact-withheld');
    else if (!rows.some(function (x) { return !x.record.emergency_stale; }) && emergencyIntent && !pd && !marine && !wildBird && !birdChoice) notes.push('no-exact-emergency');
    if (zipUsable && emergencyIntent) notes.push('emergency-zip');
    var near = opts.near && isFinite(opts.near.lat) && isFinite(opts.near.lon) ? opts.near : (zipProx ? zipGeo : null), geoCount = 0; if (zipProx) notes.push('zip-proximity');
    if (near) rows.forEach(function (x) { if (validCoord(x.record.geo)) { x.milesRaw = haversineMiles(near, x.record.geo); x.miles = Math.round(x.milesRaw * 10) / 10; geoCount++; } }); /* sort on the raw distance, show the rounded one */
    if (geoCount) notes.push('distance');
    rows.sort(function (a, b) {
      if (b.tier !== a.tier) return b.tier - a.tier;
      if ((b.suit || 0) !== (a.suit || 0)) return (b.suit || 0) - (a.suit || 0); /* confirmed suitability (ZIP area, named animal) comes before distance */
      if (near && (a.milesRaw != null || b.milesRaw != null)) { if (a.milesRaw == null) return 1; if (b.milesRaw == null) return -1; if (a.milesRaw !== b.milesRaw) return a.milesRaw - b.milesRaw; }
      if (b.score !== a.score) return b.score - a.score;
      return String(a.record.name).localeCompare(String(b.record.name));
    });
    var out = { ignored: ignored, results: rows, held: built.held, total: built.total, notes: notes, zip: zip, zipFromQuery: zipFromQuery, zipIgnored: !!zip && !built.hasZip, zipKnown: null,
      outOfArea: (!!zip && !inCoverageZip(zip)) || !!farPlace, farPlace: farPlace, emergency: emergencyIntent, alternatives: [], activeFilters: 0 };
    if (zipUsable) out.zipKnown = built.items.some(function (x) { return x.zips.indexOf(zip) > -1; });
    out.activeFilters = (cats.length ? 1 : 0) + (sp ? 1 : 0) + (county ? 1 : 0) + (city ? 1 : 0) + (jur ? 1 : 0) + (zip ? 1 : 0) + (query ? 1 : 0);
    if (wildIntent) notes.push('wildlife-direct-care');
    out.species = sp; out.speciesFromQuery = spFromQuery; out.unconfirmed = [];
    if (sp && !unconf && !blocked) { var u = search(built, Object.assign({}, opts, { _unconfirmed: true, species: sp, query: query })); out.unconfirmed = u.results.map(function (x) { return x.record; }); }
    var place = city || queryPlace || missingPlace || '', placeLabel = missingPlace.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }) || (opts.city && opts.city !== 'all' ? opts.city : '') || (queryPlace ? (built.facets.cities[cityFold.indexOf(queryPlace)] || queryPlace.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); })) : '') || (opts.county && opts.county !== 'all' ? opts.county + ' County' : '');
    out.place = placeLabel; out.placeListed = !missingPlace;
    if (!rows.length && placeLabel && !farPlace && !opts._nearby && !blocked && !pd && !marine && !wildBird && !birdChoice) {
      /* Nothing matched in that place: offer verified listings outside it, with the same animal and category, clearly labelled. Listings tied to another jurisdiction are withheld. */
      var nb = search(built, Object.assign({}, opts, { city: 'all', county: 'all', query: queryPlace ? cleanQuery.replace(new RegExp('\\b' + queryPlace + '\\b', 'i'), ' ') : cleanQuery, _nearby: true, near: near || undefined })), keep = [], withheld = 0;
      nb.results.forEach(function (x) { if (jurisdictionBound(x.record)) withheld++; else keep.push(x); });
      out.nearby = { place: placeLabel, results: keep.slice(0, 6), total: keep.length, withheldOtherJurisdiction: withheld, distance: !!(near && keep.some(function (x) { return x.miles != null; })) };
    }
    if (!rows.length || out.outOfArea) out.alternatives = (marine || wildBird || birdChoice) ? [] : alternativesFor({ sp: sp, place: place, county: county, outOfArea: out.outOfArea, skip: false }); /* no municipal animal-control fallback for wildlife, marine or ambiguous-bird searches */
    out.staleWithheld = staleHeld;
    if (!route) route = wildIntent ? 'wildlife-direct-care' : emergencyIntent ? (rows.some(function (x) { return !x.record.emergency_stale; }) ? 'emergency-hospitals' : 'no-exact-emergency') : 'general';
    out.route = route; out.fallback = [];
    if (ignored.length) out.fallback.push('ignored-words:' + ignored.join(',')); if (notes.indexOf('emergency-zip') > -1) out.fallback.push('zip-ranking-not-filter'); if (out.unconfirmed.length) out.fallback.push('unconfirmed-species-offered-on-click:' + out.unconfirmed.length); if (!out.alternatives.length && (marine || wildBird || birdChoice)) out.fallback.push('municipal-fallback-suppressed'); else if (out.alternatives.length) out.fallback.push('municipal-alternatives-shown');
    if (birdChoice) out.choice = [{ label: 'Wild bird I found outdoors', query: 'injured wild bird' }, { label: 'My pet bird', query: 'emergency vet for my pet bird' }];
    return out;
  }
  function facets(records, o) { return build(records, o).facets; }
  function gate(records, o) { var b = build(records, o); return { ok: b.items.map(function (x) { return x.r; }), held: b.held }; }
  var api = { navigationAllowed: navigationAllowed, geoProblems: geoProblems, isRealDate: isRealDate, validCoord: validCoord, GEO_MAX_AGE_DAYS: GEO_MAX_AGE_DAYS, houstonDay: todayIso, parseJurisdiction: parseJurisdiction, serviceKind: serviceKind, UMBRELLA: UMBRELLA, jurisdictionBound: jurisdictionBound, PLACES: PLACES, gateEmergency: gateEmergency, build: build, search: search, gate: gate, releaseCheck: releaseCheck, facets: facets, normalizeZip: normalizeZip, tokens: tokens, expand: expand, haversineMiles: haversineMiles, directionsUrl: directionsUrl, safeUrl: safeUrl, inCoverageZip: inCoverageZip, OFFICIAL_ALTERNATIVES: OFFICIAL_ALTERNATIVES, CATEGORY_GROUPS: CATEGORY_GROUPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HappysResourceEngine = api;
})(typeof window !== 'undefined' ? window : this);
