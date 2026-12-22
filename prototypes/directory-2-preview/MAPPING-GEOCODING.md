# Free mapping and geocoding options (evaluated 2026-12-22; nothing activated)

Method: web research only. No service was called from the prototype, no account, key, package or billing was created. Figures come from the cited pages or from secondary sources where marked; confirm terms before any launch.

## Basemap
| Option | Finding | Verdict |
|---|---|---|
| OpenStreetMap public raster tiles | Policy treats a commercial production website as heavy use; blocking possible without notice; no numeric limit published. [policy](https://operations.osmfoundation.org/policies/tiles/) | Development only. |
| MapLibre GL JS + OpenFreeMap public instance | MapLibre is BSD-3. OpenFreeMap: no keys, no stated request limits, no cookies; the FAQ says commercial use is allowed; terms (Feb 2025) say free, as-is, no warranty, may change. Attribution "OpenFreeMap © OpenMapTiles Data from OpenStreetMap" (MapLibre adds it). Self-hosting is possible but needs 300 GB+ of SSD, so not practical here. [site](https://openfreemap.org), [terms](https://openfreemap.org/tos/) | **Recommended for launch**: $0, no key. Risk: a volunteer-run service with no SLA, so keep the adapter boundary and the Protomaps fallback. |
| MapLibre GL JS + Protomaps PMTiles self-hosted | Static file with byte-range and CORS; you pay storage and bandwidth; tiles are ODbL (credit © OpenStreetMap). A full planet is about 120 GB, a Houston-area extract is far smaller (not measured). [Protomaps](https://protomaps.com/about) | **Fallback**: no third-party runtime dependency; expected cost low (estimate). |
| Mapbox, Google Maps, MapTiler | Free allowances exist but need an account with billing details; overage is charged per 1,000 loads; no nonprofit terms found. | Not used: needs billing, which is not authorised. |

Not integrated: MapLibre itself. Adding it needs a library (a package or a vendored file), which needs your approval. The preview uses a dependency-free map behind the same adapter contract (see the comment at the top of `map.js`), so MapLibre can replace it without changing `app.js`.

## Geocoding
| Option | Finding | Fit |
|---|---|---|
| US Census Geocoder | Free, public domain, no key; one-line address endpoint; no published numeric rate limits; address-range interpolation (street precision, roughly 85% match rate in a third-party comparison), no SLA; browser CORS support not confirmed. [docs](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html) | Good for **reviewers** producing `street` precision coordinates in the import workflow. Not for visitor autocomplete (it has none). |
| Nominatim (public OSM instance) | Max 1 request per second for the whole site; client-side autocomplete is not allowed; blocking on abuse. [policy](https://operations.osmfoundation.org/policies/nominatim/) | Occasional reviewer lookups only. Never from the website. |
| Photon (public komoot API) | Search-as-you-type, but fair use only, throttled, demo and testing purposes, no availability guarantee; self-hosting is outside those terms. [project](https://github.com/komoot/photon) | Not for launch. Self-hosting would need a server (cost not evaluated). |
| Paid or key-based (Mapbox, Google, Geoapify, others) | Need accounts and billing. | Not used. |

## Recommended path for the location field
1. Launch with no geocoding service: the field accepts a city or ZIP resolved from a small static reference table (public-domain Census place and ZIP-area centres, about 150 Houston-area entries), shipped as a file in the site. This needs your approval to download and a review of the table; it is not in the preview. The preview's 20-city table is demonstration only.
2. Street addresses: say plainly that they are not located (as the preview does) and fall back to the city or ZIP in the text.
3. Later, if wanted: self-hosted Photon or Pelias, or a provider with a nonprofit or free tier, each only with your approval and a cost estimate.
4. Listing coordinates never come from a visitor-facing geocoder. They come from reviewers through `scripts/directory-geo-import.cjs` (see GEO-IMPORT.md).

Expected infrastructure cost for the recommended path: $0 a month at present scale (OpenFreeMap, static reference table, Census geocoder used by reviewers offline). Fallback with self-hosted PMTiles: estimated a few dollars a month or less (unmeasured).

## Update: implemented and tested (OpenFreeMap + MapLibre)
- **Chosen and integrated locally:** MapLibre GL JS 6.23.1 (vendored, integrity-checked against the npm registry) + OpenFreeMap `positron` style (`https://tiles.openfreemap.org/styles/positron`; `liberty` and `bright` also exist). No key, no account, no cost. Terms are "as is" with no SLA: keep the plain-background fallback, and the self-hosted PMTiles route (Protomaps) remains the escape hatch if the service changes or a stronger guarantee is wanted.
- **Measured here (headless Chromium, software WebGL):** style 25 KB; library ~1.0 MB + worker ~0.5 MB + CSS 71 KB (about 270 KB + 145 KB + small, gzipped); live tiles loaded with attribution shown; list view loads none of it. Not measured: real phones, slow networks, tile cost at scale.
- **Production CSP:** the current `vercel.json` policy blocks the style request (map falls back to the plain background, tested). Adding `https://tiles.openfreemap.org` to `connect-src` was the only change needed (tested with the real CSP and live tiles; no `worker-src`, `img-src` or `script-src` change was necessary, because the library and worker are same-origin files).
- **Privacy:** map view sends the visitor's IP address, user agent and the tile coordinates being viewed to tiles.openfreemap.org. No cookies, no listing data, no user location (location stays in memory and is never put in a request). The privacy policy should say so before any map ships.
- **Geocoding:** unchanged recommendation. The location field uses the static Census Gazetteer table (public domain, 375 ZIP areas, 273 places, 23 KB, vintage 2025, provenance and hashes in `geo-reference.json`). ZCTAs approximate ZIP codes; centres are area internal points, never listing locations. The US Census Geocoder is free and public domain and was used by the reviewer for batch 1, but is not called from the browser.
