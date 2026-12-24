# Directory 2.0 map: consolidated production release candidate (engineering record)

Branch `release/directory-2-map-rc` = PR #18 head `64a925c` (which already contains PR #17 head `b97a240`) plus the commits listed below. This is one change to merge, not two. The exact commit, the CI runs and the preview deployment for the final head are in the RC pull request and the HQ handoff (a commit cannot name its own SHA).

## Relationship of the three pull requests
- #17 (map phase) is an ancestor of #18 (launch preparation). #18 is an ancestor of the RC branch. Merging the RC pull request (normal merge commit, no squash) delivers all of it.
- If the RC is merged, #17 and #18 are closed as superseded and kept as audit history. Merging them as well would add nothing.

## What the production build contains
- `/animal-resources` (existing directory, 141 listings) is byte-identical to `main`. `resource-engine.js` gains only geo validation; `tests/public-site/engine-parity.cjs` shows 987 of 987 searches identical to `main`.
- New route `/animal-resources/map` = folder `animal-resources/map/` (13 files: page, app, map, places, css, place centroids, an **empty** `pins.json`, vendored MapLibre incl. same-origin worker). Page stays `noindex`, not linked, not in the sitemap.
- `pins.json` ships `{"release_authorized":"no","pins":0}`. The app shows pins only if `release_authorized === "yes"` (exact string); anything else means no pins and the list works as usual. The 19 candidate pins stay in `prototypes/` and are never deployed.
- `vercel.json`: one header rule added (map route only: CSP allowing only `tiles.openfreemap.org`, `geolocation=(self)`); the site-wide rule now excludes that route; ~100 other URLs' headers are byte-identical to `main`.
- `.vercelignore`: adds `/prototypes/` and `/tests/` so prototypes, test fixtures, screenshots, candidate coordinates and internal docs are never served (direct requests return 404; tested on 22 paths).

## Defects found and fixed in this round (each has a test that fails without the fix)
1. Detailed-basemap tests counted a failed basemap as a pass and clusters were opened by a single unconditional loop (`test-rc.cjs` lines 94 to 98 in 64a925c). Replaced by `test-mobile.cjs` (see below); the old block is removed.
2. **MapLibre's attribution box starts expanded (300x44 px) and sat on top of the clusters on 320x568 phones, so they could not be tapped.** It now collapses to its "i" button once the map loads (the full attribution stays in the results panel and on the "i" button). Mutant without this fix is detected.
3. Production-route consolidation: the map folder is served from one route with all paths absolute; the page reads its data locations from `<body>` data attributes so the production `app.js`/`map.js`/`places.js`/`preview.css` are byte-identical to the tested prototype source (checked by `map-route-tree.cjs`).
4. `tests/public-site/directory-release.cjs` compared against an old commit (`1e424713`); it now compares against `origin/main` (fails closed) with an allow-list for the map release files.

## Mobile regression test (`test-mobile.cjs`): what it proves
Sizes 320x568, 360x640, 375x667, 390x844, 1280x860; plain and detailed basemap; keyboard and touch (touch context, real taps): 20 cases, plus failure/recovery at 360x640 and 1280, plus negative controls: 26 cases per engine, 0 skipped.
- Detailed cases fail unless the state reaches `detailed` (a failed basemap is not a pass); a negative control with tiles blocked must fail.
- Clusters must exist at the start; every visible, uncovered cluster in the free map strip is opened by real input and must change the map (no duplicate pins, never more than 19). At least one revealed pin is opened with the same input and must show its own listing and `aria-pressed=true`.
- At maximum zoom, each of the 19 expected pins exists exactly once, on screen, named with "approximate street location · entrance unverified", none clustered, none extra.
- Warning, attribution (map "i" control on screen; panel text scrollable into view), Emergency button (on screen, uncovered, dialog shows 911, Escape closes) and results sheet visibility are checked in each case.
- Failure and recovery: tile host refused gives state `failed` with message and retry, warning and Emergency stay, pins and clusters still work; retry after recovery gives `detailed` with attribution.
- Defect-detection ("mutants" of `map.js`): the old fixed 100 px plain margin, the old fixed 40 px GL padding, and the expanded attribution box are each detected. Skipped is reported separately from passed and fails CI when WebGL is available.

## Not shipped, and measured limits
- A bounding-box recentre on cluster zoom was tried and reverted; it was not needed for the assertions above. On small phones the default half-height sheet leaves a map strip of only about 55 to 110 px; clusters are usable (tested) but crowded; collapsing the sheet gives more map. Some revealed pins can sit under the search card on 320 to 360 px phones until the strip is scrolled or the sheet collapsed. This is a documented usability limit, not asserted away.
- Selecting a listing whose pin is inside a cluster leaves the cluster as the visible control (existing behaviour).
- Pins at identical coordinates cannot be separated on the plain map (zoom cap); not reachable with real data (closest pair 995 m).

## Honest limits of the evidence
Header and ignore-file behaviour are emulated locally (`git` ignore matching, `vercel.json` rules); the real proof is `check-deployed.cjs` on a deployment and ChatGPT's independent check. Vercel previews are deployment-protected, so I verified deployment metadata only. No real devices, no screen readers, Firefox only in CI. Under heavy machine load a few timing-sensitive tests (including an existing "hung style falls back within 10 s" test, which I reproduced intermittently on the unchanged `64a925c` code) failed once and passed on rerun; I did not find the mechanism. Treat that test as timing-sensitive.
