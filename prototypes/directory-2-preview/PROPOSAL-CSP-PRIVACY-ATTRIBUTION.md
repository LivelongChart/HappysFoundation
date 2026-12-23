# Directory 2.0 map phase: proposed CSP, privacy wording and attribution (for independent review)

Status: PROPOSAL ONLY. Nothing here is applied to `vercel.json`, `privacy.html` or any public page. Applying any of it needs separate founder approval after independent review. Branch `design/directory-2-map-phase`; the map preview is local, `noindex`, not published.

## 1. What the map contacts, and when
| Step | Network | Third party |
|---|---|---|
| List view (default), search, filters, emergency guide, "Use my location" | none beyond this site | none |
| Map view, plain background | the vendored map code from this site | none |
| "Load detailed basemap" pressed | `https://tiles.openfreemap.org` (style, vector tiles, fonts, sprites) | OpenFreeMap |

The detailed basemap is never requested automatically, not by `?view=map` and not by choosing a place or using the device location. The visitor can switch back to the plain background at any time (the detailed map is removed and requests stop).

## 2. Proposed Content-Security-Policy change (one directive, one host)
Applies to the existing non-`/team` rule in `vercel.json`. Current policy:

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

Proposed policy (only `connect-src` changes):

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://tiles.openfreemap.org; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

Verification already run: with the proposed policy as a CSP and the real MapLibre build, the page loads the live OpenFreeMap map (16 requests, all to `tiles.openfreemap.org`) with zero `securitypolicyviolation` events and no console errors; under the current policy the same click is blocked (`connect-src https://tiles.openfreemap.org/styles/positron`) and the page keeps the plain map and every pin. The workers load from this site (`script-src 'self'`), fonts and sprites are fetched with `fetch`, so no change to `script-src`, `img-src`, `style-src`, `font-src` or `worker-src` was needed. `test-safety.cjs` group 8 enforces "only `connect-src` differs".
Not done: no change to the `/team` rule, `frame-ancestors`, `form-action` or any other header; the unrelated preview `<meta>` approach used in the test is not proposed for production.

## 3. Proposed privacy wording (new paragraph for the "Animal resources search" section of `privacy.html`)
> **Map (optional).** The animal resources page opens as a list. If you open the map view, it first shows a plain background with no outside service involved. If you choose "Load detailed basemap", your browser asks OpenFreeMap (tiles.openfreemap.org), a free map service, for the map images and labels. OpenFreeMap can see your IP address, your browser type and the map area you are viewing, as with any website that loads outside content; we do not send it your search, any listing, or your device location, and we do not control its logs. You can switch back to the plain background at any time. If you press "Use my location", your browser asks permission and the position stays in your open tab to show straight-line distances in the list. It is not stored, not sent to us or to the map service, not drawn on the map, and it does not move the map. A city or ZIP you type can move the map to that area, so the area shown to OpenFreeMap can reveal that city or ZIP. Map pins are approximate street positions computed from published addresses; they are not entrances and are not used for directions.

Corrections of earlier statements: the prototype's old message "not stored or sent anywhere" was replaced; it said nothing about map requests. "Demonstration pin positions" wording was removed (no demonstration or fixture pins remain).

## 4. Licensing and attribution
- **MapLibre GL JS 6.23.1**: BSD-3-Clause, vendored unmodified in `prototypes/directory-2-preview/vendor/maplibre-gl/` with its `LICENSE.txt` and `VERSION.txt`. The licence text ships with the files.
- **OpenFreeMap**: free hosted tiles, no key. Required credit shown on the map and again in the panel text: "Map © OpenFreeMap, © OpenMapTiles, data © OpenStreetMap contributors." Underlying data: OpenStreetMap contributors, ODbL 1.0; style and schema: OpenMapTiles (CC-BY 4.0 for the design, BSD for the code). OpenFreeMap's own terms and fair-use expectations (no heavy scraping; a donation link is encouraged) are not a contract: confirm them at tiles.openfreemap.org before launch. No payment is made or implied.
- **City and ZIP centres**: US Census Gazetteer files (public domain), provenance and SHA-256 hashes inside `geo-reference.json`.
- **Listing positions** (19 approximate pins): computed with the US Census geocoder (public domain) from published addresses; AI-assisted, single-source, not independently human-verified; preview only; `navigation: false`; not promoted into `data/resource-directory.json` (still 0 coordinates).
- The map attribution control must stay visible (the preview shows both the control and a line of text); do not hide or shrink it.

## 5. Open points for the reviewer and founder
1. Whether to apply the one-host CSP change at all (the plain map works without it).
2. Whether the privacy wording above is acceptable and complete; wording is not legal advice.
3. OpenFreeMap availability and terms: a free third-party service, no uptime promise (plain-background fallback is automatic).
4. Coordinates remain unpromoted; directions remain off.
