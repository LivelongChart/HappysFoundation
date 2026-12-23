# Directory 2.0 prototypes: comparison (local, not published)

Branch `design/directory-2-prototypes` (from `release/phase2-directory` 42b9c5e). PR #16 and production are untouched. Run: `python3 scripts/serve-local.py --host 127.0.0.1 --port 4195`, open `/prototypes/directory-2/`. Tests: `node prototypes/directory-2/test.cjs <playwright-core>` (28 checks pass). Screenshots: `shots/` (desktop 1280 and mobile 390 for each prototype: default, emergency search, marker selected, filters, emergency guide, guide results).

## What is real and what is demonstration
- Real: the 141 published records, the unchanged resource engine (search, species, jurisdiction, expiry gate, information-only rules, outside-place labelling), phone and website links, verification dates.
- Demonstration: every map pin. The published data has **0 of 141 verified coordinates**. Pins are placed at approximate city centres, with a small deterministic offset, for the 28 listings that name a city. They are labelled "Demonstration data" on the map and "Demonstration location only" in each listing's details. No private address is used. The map background is a schematic grid (no tiles).
- Not geocoded: addresses. Typing a street address says it is not geocoded and falls back to the city or ZIP it contains. ZIP centres exist only for 7 demonstration ZIPs.
- Always in the list only: national helplines, wildlife and marine reporting lines, 96 information-only listings and every listing without a city (113 of 141).

## Comparison

| | A Split view | B Map first | C Search first |
|---|---|---|---|
| Usability | Familiar list-plus-map pattern; map and list visible together on desktop; mobile List/Map toggle. Best for comparing options. | Most immersive; strongest "explore the area" feel. Results sit in a panel or sheet, so scanning many listings is slower. Detail panel adds a step. | Fastest path for a stressed or task-focused visitor: search, call, done. Map is secondary. |
| Fit with the data | Good. Shows that only about 20% of listings can be pinned, without hiding the other 80%. | Weakest. A map-first screen overpromises when 80% of listings have no pin and national helplines cannot be mapped. | Best. List-first matches data where most listings are not geographic. |
| Emergency flow | Button in header; chip; guide dialog. | Button floats beside search; sheet can cover the search on mobile. | Button in header; chip; guide dialog. Least clutter around the emergency button. |
| Accessibility (built in, tested only by script) | Native list is primary; map is optional; markers are buttons with labels; keyboard pan/zoom; native `<dialog>`; live region. | Same parts, but a map-dominated layout and a draggable-style sheet add keyboard and focus complexity; list is secondary. | Simplest focus order; map hidden until requested; fewest moving parts. |
| Maintainability | Shared core plus small layout CSS. | Most variant-specific CSS and JS (sheet states, detail panel, overlap rules). | Small layout CSS; list rows differ slightly from cards. |
| Performance | ~19 KB gzip of prototype code and CSS on top of the engine (15 KB gzip) and data (12 KB gzip). Ready in about 60 ms locally; re-render of all 141 records about 1.4 ms. No tile requests. All three equal. | Same. A real basemap would add the cost below. | Same, and the map can be loaded lazily only when the visitor opens it. |
| Expected cost | See below. Same for all three. | | |

## Recommendation (Arya decides)
**A, Split view**, built list-first on mobile (the mobile toggle already defaults to the list). It delivers the map founders asked for, keeps every listing visible, handles unpinned listings honestly, and shares almost all of its code with C. Choose **C** if verified coordinates stay sparse (under about half of listings), because the map then adds little. I would not choose **B** until most listings have verified coordinates.

## Map options (researched; nothing activated; no account, key or billing created)
| Option | Licence and limits | Cost | Notes |
|---|---|---|---|
| OpenStreetMap public raster tiles | Policy forbids heavy use; a production commercial site is generally treated as heavy; blocking possible without notice; offline prefetch prohibited | $0 but not suitable | Fine for development only. Source: operations.osmfoundation.org/policies/tiles |
| MapLibre GL JS + OpenFreeMap public instance | MapLibre is BSD-3; OpenFreeMap states no view or request limits, no API key, no cookies; attribution "OpenFreeMap © OpenMapTiles Data from OpenStreetMap" (added automatically by MapLibre); free tier has no SLA and is provided as-is | $0 (donations optional) | Cheapest and quickest; dependency on a volunteer-run service. Verify OpenFreeMap's current terms before launch. |
| MapLibre GL JS + Protomaps PMTiles self-hosted | Code BSD-3, tiles ODbL (attribute © OpenStreetMap, link to openstreetmap.org/copyright); any static host with byte-range and CORS; you pay your own storage and bandwidth | Expected low (a regional extract on static storage such as Cloudflare R2 with free egress is likely a few dollars a month or less; **estimate, size of a Houston-area extract not measured**) | No third-party dependency at runtime; most control. |
| Mapbox / Google Maps / MapTiler | Free allowances exist (figures from secondary sources: Mapbox about 50,000 web map loads a month, Google about 10,000, MapTiler conflicting) but each needs an account with billing details and charges per 1,000 loads above the allowance; no nonprofit terms found | $0 inside allowance; overage risk | Rejected for now: needs billing set up, which is not authorised. |
| Geocoding (address to location) | Not selected. The OSM Nominatim public service does not allow autocomplete use. US Census geocoder and self-hosted Photon/Pelias not yet researched. | unknown | Until chosen, the location field accepts city or ZIP and says addresses are not geocoded. |

Suggested path: prototype choice -> MapLibre + OpenFreeMap for launch (cost $0), with a documented switch to self-hosted PMTiles if reliability or terms change. Coordinates must come from reviewed, verified data (the engine's existing `geo` rule), never from private addresses.

## Founder decisions recorded (Arya, Directory 2.0 design direction)
1. Interactive map showing all geographically verified matches, independent of pagination.
2. 10 listings initially, "Show 10 more"; no result-count text when browsing All unfiltered.
3. One location field (city, ZIP or address) and an optional Use my location button.
4. Switchable map and list views.
5. Compact primary category chips with an expandable advanced filters panel.
6. Natural-language search, autocomplete and suggested queries.
7. A distinct application interface for the directory; contemporary controls; compact hierarchy; responsive.
8. Three emergency entry points: emergency category, prominent Emergency help button, dedicated guided interface.

## Limits of this evidence
Automated checks only (Chromium and WebKit; Firefox cannot launch here). No screen-reader testing, no formal contrast audit, no real-device touch testing, no real basemap, no real coordinates, and no address geocoding. Suggestions and the guided flow use the existing engine; they add no new safety rules.
