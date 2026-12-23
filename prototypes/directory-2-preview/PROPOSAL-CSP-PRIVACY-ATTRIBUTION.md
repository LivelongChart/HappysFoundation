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
Phase-1 form of the proposal, a change to the existing non-`/team` rule. **Superseded by section 2b**, which limits it to the map route so that no other page changes. Current policy:

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

Proposed policy (only `connect-src` changes):

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://tiles.openfreemap.org; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

Verification already run: with the proposed policy as a CSP and the real MapLibre build, the page loads the live OpenFreeMap map (16 requests, all to `tiles.openfreemap.org`) with zero `securitypolicyviolation` events and no console errors; under the current policy the same click is blocked (`connect-src https://tiles.openfreemap.org/styles/positron`) and the page keeps the plain map and every pin. The workers load from this site (`script-src 'self'`), fonts and sprites are fetched with `fetch`, so no change to `script-src`, `img-src`, `style-src`, `font-src` or `worker-src` was needed. `test-safety.cjs` group 8 enforces "only `connect-src` differs".
Not done: no change to the `/team` rule, `frame-ancestors`, `form-action` or any other header; the unrelated preview `<meta>` approach used in the test is not proposed for production.

## 2b. Route-specific headers (preferred form) and the device-location permission conflict
**The conflict.** Every non-`/team` page is served with `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`. `geolocation=()` forbids the feature for the page, so "Use my location" can never work in production: the browser does not ask, it just reports "denied". Before this phase the app then told the visitor they had declined, which was untrue. Two changes resolve it, and neither moves location into any outside request.

1. **App (done, in this branch).** The app now asks the browser whether the site policy forbids geolocation. If so it does not call the location API and says: "Location is switched off for this page by the site's security settings, so your browser was not asked. Enter a city or ZIP instead." In browsers that cannot report the policy, a refusal is described as "declined, or this page does not allow it". A real decline keeps "Location permission was declined". Location stays optional, is read only after a click, stays in the open tab, is used only for straight-line distances in the list, is not drawn on or used to centre the map, and appears in no request (tested).
2. **Header (proposed, not applied).** `proposed-vercel-headers.json` replaces the site-wide non-`/team` rule with two mutually exclusive rules:
   - every page except `/team` and the map route: today's headers, byte for byte;
   - the map route only (`/prototypes/directory-2-preview(/.*)?` today; the final route is a placeholder to be decided): the same headers except `connect-src 'self' https://tiles.openfreemap.org` and `geolocation=(self)`. `(self)` allows this page only, never embedded frames or other origins; `camera`, `microphone` and `payment` stay off.

Tested in `test-safety.cjs` group 12 and 13: 4 map-route paths differ from the site-wide headers only in those two values; 13 other paths (home, directory, privacy, `/team`, look-alike paths such as `/prototypes/directory-2-preview-copy`) are identical to today; no path receives two values for one header (Vercel's behaviour with duplicates is not relied on); under the proposed headers the map page loads the detailed basemap with zero CSP violations and location works; under today's header the app reports the policy block truthfully and never calls the API. Not tested: the real Vercel response, which can only be checked after approval on a preview deployment; the headers have not been applied to any deployment.

If the founder does not want geolocation enabled, leave the header as it is: the app reports it honestly and visitors use a city or ZIP.

## 3. Proposed privacy wording (new paragraph for the "Animal resources search" section of `privacy.html`)
> **Map (optional).** The animal resources page opens as a list. If you open the map view, it first shows a plain background with no outside service involved. If you choose "Load detailed basemap", your browser asks OpenFreeMap (tiles.openfreemap.org), a free map service, for the map images and labels. OpenFreeMap can see your IP address, your browser type and the map area you are viewing, as with any website that loads outside content; we do not send it your search, any listing, or your device location, and we do not control its logs. You can switch back to the plain background at any time. If you press "Use my location" (available only if the site allows it for that page), your browser asks permission and the position stays in your open tab to show straight-line distances in the list. It is not stored, not sent to us or to the map service, not drawn on the map, and it does not move the map. A city or ZIP you type can move the map to that area, so the area shown to OpenFreeMap can reveal that city or ZIP. Map pins are approximate street positions computed from published addresses; they are not entrances and are not used for directions.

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
