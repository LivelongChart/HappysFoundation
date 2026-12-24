# Directory 2.0 map: release candidate (engineering) and QA record

See `FOUNDER-APPROVAL-PACKAGE.md` for the consolidated founder package (requirements table, proposed route and privacy wording, merge sequence, deployment and rollback).

Branch `design/directory-2-map-launch-t079`, draft PR #18 (stacked on draft PR #17). Not merged, not deployed to production. Run IDs, the commit SHA and the preview URL for a given revision are recorded on the PR and in the HQ handoff, because they change with every push.

## Two different kinds of readiness
- **Engineering readiness** means the page behaves as designed, fails safely, leaks nothing, and the automated checks pass. This document and the tests speak to that.
- **Geographic release readiness** means the 19 map positions have been independently checked by a person and authorized for release. **That has not happened.** The positions are approximate US Census address-range interpolations produced with AI assistance. They are not rooftop or entrance positions, not human-verified, `release_authorized` is `no`, and no listing in `data/resource-directory.json` has coordinates. Passing tests does not change this. Do not publish the map, promote pins or add coordinates for the held organizations until the geographic review is done and authorized.

## Defects reproduced and fixed in this revision
| Defect (reproduced first) | Fix |
|---|---|
| A device location stayed active after the visitor typed a different place (search form or emergency guide): results still said "straight-line from you" | Typing a place, or clearing the box, drops the device location; "Near me" survives a repeat search |
| The emergency guide said no verified listing matched, then said outside-area listings were "shown in the list" while showing none (horse in Rosenberg: Waller Equine Hospital) | The guide shows verified outside-area listings in a labelled "Outside <place> (call first)" section for hospitals, urgent care and wildlife |
| Map text said "2 results on the map" for pins that were all outside the searched city | The text says how many are outside the place and to call first |
| Three user-visible strings said "reviewed map position" (reads as human review) | Reworded to "map position"; one consistent approximate / entrance-unverified wording; a test scans 14 page states |
| A failed directory load left a blank page and a dead Emergency button; an empty dataset would read as "nothing matches" | Loading message, then a recovery panel (plain message, 911 / immediate-danger advice, link to the no-JavaScript directory, Try again); Emergency opens a safety dialog before data loads or after it fails; empty or malformed data counts as a failure |
| (Earlier in this branch) failed MapLibre load cached so Retry could not work offline; tile host blocked under the old site-wide header; approximate note hidden on phones; silent fallback review date | Fixed in earlier commits |

| Clusters could not be opened on phones of 375x667 or smaller (fixed 100 px / 40 px fit margin against a 55 to 108 px visible strip), plain map and detailed basemap | Margins shrink to the visible strip; `test-rc` group 7 opens every cluster by keyboard on 320x568, 360x640, 375x667, 390x844 (fails on the old `map.js`) |

Reproduced as **not** defects (guard tests added): duplicate document/window listeners when switching basemap, and an inconsistent initial Map/List state.

Observation, not changed (shared engine, production behaviour): with "only listings that have a map location" on, a search can show one more phone helpline than without it (ASPCA Poison Control for "dog poisoned" in Houston). The filter never shows fewer contacts.

## What the tests cover (automated evidence only)
`test-rc.cjs` (8 groups): stale device location, guide outside-area listings, outside-pin wording and terminology, loading/recovery states (blocked, HTTP 500, invalid JSON, empty, malformed, slow, retry, partial failures), unavailable WebGL and geolocation timeout/unavailable/denied/missing, device coordinates absent from URLs, requests, console, storage, markup and map centre, no outside request before basemap consent, listener accumulation and initial state, and the safety matrix (map filter never hides a contact; rabbit, ferret and tortoise infer nothing; unrecognised place and ZIP-only animal control name no agency; Katy only Katy; Sugar Land only its official link; 141 listings, 96 information-only without positions).
Plus `test-t087.cjs` (review dates, route-scoped headers, location, real tiles, launch layout, invariants), `test-launch-readiness.cjs`, and all earlier suites. Engines: Chromium, WebKit, Firefox in CI.

## Not tested, and why
- **The protected Vercel deployment.** It cannot be opened without the owner's credentials. `check-deployed.cjs` tests a deployment against `vercel.json` and the privacy promises; run it with the owner's automation bypass in `VERCEL_BYPASS`. Without it the script reports BLOCKED and tests nothing.
- Real iPhone/Android, screen-reader speech, human review of any pin.
- Real tile loading on any browser without WebGL (the test says so when it cannot run).

## Rollback
Nothing here is in production, so the first rollback is to leave PR #17/#18 unmerged or close them and delete the branches.
If it has been merged and deployed: (1) in Vercel, promote the previous production deployment back (instant rollback; no data changes are involved); (2) `git revert -m 1 <merge commit>` on `main` and deploy, which removes the preview folder and the `/prototypes/directory-2-preview` header rule from `vercel.json`; (3) confirm `/`, `/animal-resources` and `/privacy` send the same headers as before (`check-deployed.cjs` lists them) and that `data/resource-directory.json` still has 141 records without coordinates. The 19 pins live only in `geo-batch1.json` inside the preview folder, so reverting leaves no coordinates behind.

## Decisions that belong to the founder
Merge and deployment of #17/#18 (including the `vercel.json` header rule, which is production configuration); the public route and removing the "local only, not published" label; privacy wording for tiles and location; making the WebKit check required; geographic verification and authorization of the pins; emergency data renewal before 2027-01-19 (separate track).
