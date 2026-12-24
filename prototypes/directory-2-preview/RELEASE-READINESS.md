# Directory 2.0 map preview: release-readiness checklist

Status: PREPARATION ONLY. Nothing here is approved, applied or deployed. PR #17 is a draft. Production (main, 141 listings) is unchanged. Release needs separate explicit founder authorization after independent review.

Legend: BLOCKER = must be done before the map is published. OPTIONAL = improvement that can follow.

## 1. Automated testing completed (see PROJECT-STATUS.md and the Drive handoffs for evidence)
- Every public-site regression, safety, privacy, release, municipal-jurisdiction, static-parity and geo suite (GitHub Actions "Public site regression", Chromium).
- Map preview suites in CI: `test.cjs`, `test-safety.cjs` (safety, privacy, sync, layouts, CSP and header proposals), `test-qa-findings.cjs` (QA regressions, tallies, empty states, wording), `test-a11y-mobile.cjs` (keyboard, focus, live regions, layouts, touch targets, expiry refresh), `test-final-inspection.cjs` (50 result panels: counts vs cards, no contradictory messages, link hygiene).
- Firefox (CI, Linux headless): a11y/mobile, QA regressions and final inspection (workflow "Map preview Firefox").
- Local Chromium and WebKit, including emulated Pixel 7 and iPhone 13.
- Not claimed by any of the above: full accessibility conformance, legal compliance, real-device behaviour.

## 2. Manual testing still outstanding
| Item | Class |
|---|---|
| Real iPhone (Safari) and real Android (Chrome): list and map views, Emergency guide, tap targets, bottom sheet, keyboard open/close | BLOCKER |
| Screen reader speech: VoiceOver (iOS and macOS), TalkBack, and NVDA or JAWS on Windows: the count line announcement, Emergency guide focus, Filters, map/list switch, bottom sheet | BLOCKER |
| Load the detailed basemap on the final deployed route with the real OpenFreeMap service (opt-in), check attribution and failure fallback | BLOCKER (only if the detailed basemap ships) |
| Automated in `test-launch-readiness.cjs` (T-079; not a substitute for people): no-JavaScript fallback, text contrast in 7 states, 400 percent reflow, text-spacing override, forced-colors focus outlines, no cookies or storage, separation from the directory, pin evidence trail | DONE (automated only) |
| Firefox and Safari on desktop, manual pass | OPTIONAL |
| Contrast on real screens: measured automatically in 7 states; a manual pass is still advised | OPTIONAL |
| High-zoom and Windows forced-colors checks in real browsers (automated and emulated only so far) | OPTIONAL |

## 3. Geographic verification still required
- The 19 pins are approximate Census street-range positions, AI-assisted, single source, `navigation: false`. Nine records are held out. A human must verify each position (building and entrance) against an official source before any coordinate is promoted into `data/resource-directory.json`. BLOCKER only if pins are to ship in the public directory; the map can ship with the pins as a preview-labelled layer only if the founder decides so, otherwise ship without pins.
- Directions links stay off until entrance-level verification exists. BLOCKER for any directions feature; not needed for the map itself.
- Expired emergency listings lose their pins by design; after 2027-01-20 most pins disappear until the data is renewed.

### Geographic safeguards (corrected after the independent review of b231cfa; automated tests in `tests/public-site/directory-geo-safety.cjs`)
- Engine: published geo needs numeric finite coordinates (null, blank, whitespace, boolean, text and numeric strings are refused), own precision and source values, a real calendar date, and no future review date. Directions need a complete valid geo, explicit `navigation: true`, non-street precision, a known source and a review within 120 days; otherwise no link. The 19 preview pins remain `navigation: false`; no directions are active anywhere in the preview.
- Importer and converter: same date and coordinate rules; a dry run is research only; `--write` needs record-level `release_authorized = yes`, a named human verifier and date, and public-facility confirmation where applicable; `--replace` cannot bypass these; provenance stays in the private ledger. Conversion alone cannot make a held record publishable.
- Human verification identity: placeholder, automated, AI and contradictory reviewer identities cannot satisfy the human-verification requirement in the importer (including `--replace`); rejected rows receive no geo and no ledger entry. This validates the recorded name only; it does not authenticate a person, and no approved reviewer registry exists. A person with authority must confirm the verifier's identity separately (BLOCKER before promoting any pin).
- Still required before any pin is published: a human verifies each position and a person with authority sets `release_authorized`. This PR changes no production data.

## 4. Production configuration required (none applied)
1. `vercel.json`: replace the second header rule with the two route-specific rules in `proposed-vercel-headers.json` (map route gets `connect-src 'self' https://tiles.openfreemap.org` and `Permissions-Policy geolocation=(self)`; every other page unchanged; /team unchanged). Final route path is undecided. Test the real response headers on an approved preview deployment. BLOCKER if the detailed basemap or "Use my location" is to work; if not applied the plain map and the list still work and the app says so honestly.
2. `privacy.html`: add the reviewed map paragraph from `PROPOSAL-CSP-PRIVACY-ATTRIBUTION.md` (wording needs founder and, if desired, counsel review; it is not legal advice). BLOCKER before any release that can contact OpenFreeMap or read device location.
3. Attribution: MapLibre BSD-3 licence file ships with the vendored files; OpenFreeMap / OpenMapTiles / OpenStreetMap credit is shown on the map after loading. Confirm OpenFreeMap's current terms. BLOCKER (verify, then proceed).
4. Decide the public route and navigation entry for the map; remove the prototype bar and the "local only" labels; keep `noindex` until ready. BLOCKER.
5. The PR also carries `resource-engine.js` geo-validation changes (16 lines) and `scripts/` geo tooling from the prototype branch. These are public-site code and ship with a merge. Independent review of that diff is BLOCKER.
6. Emergency data renewal is a separate PR and release. BLOCKER for emergency usefulness (see section 6), not for the map code.

## 5. Rollback procedure
- Before release note the current production deployment id (today: the deployment built from main `cfd3c90`, GitHub deployment 8779340690) and the commit.
- Fast rollback: in the Vercel dashboard promote the previous production deployment (instant, no rebuild). Owner action.
- Code rollback: `git revert -m 1 <merge commit>` on main through a PR, then redeploy. Data and header changes revert with it.
- Verify after rollback: directory page shows 141 listings, `/team` headers unchanged, no request to tiles.openfreemap.org, `Permissions-Policy` back to `geolocation=()`.
- Keep the release in one merge commit so a single revert restores the previous state; do not mix emergency data renewal into it.

## 6. Emergency data (separate track)
All 18 emergency hospital and urgent-care records lapse after 2027-01-19 and 12 more after 2027-01-21. Without renewed verification dog, cat and horse emergency searches return no hospitals from 2027-01-20 and no emergency route at all from 2027-01-22. Renewal, with fresh independent verification, must be done and released before 2027-01-19. Not part of this PR; no dates were extended.

## 7. Founder decisions required before publication
1. Publish the map at all, and on which route; with or without the 19 preview pins.
2. Apply the route-specific CSP and Permissions-Policy proposal (yes or no; if no, location and the detailed basemap stay off).
3. Approve the privacy wording and attribution text.
4. Whether to allow the opt-in OpenFreeMap basemap (a free third-party service with no uptime promise) or ship the plain background only.
5. Whether coordinates may be promoted after human verification, and whether directions will ever be enabled.
6. Authorize real-device and screen-reader testing and who performs it.
7. Approve the emergency data renewal plan and its date.
8. Authorize merge and production deployment (separate, explicit).

## 8. Blockers versus optional improvements (summary)
BLOCKERS: real-device and screen-reader checks; decisions 1-4 and 8; privacy text and header change reviewed on a real preview; independent review of the carried engine and geo-tooling diff; final route and prototype-label removal; emergency renewal before 2027-01-19 for the emergency features to stay useful.
OPTIONAL: Firefox/Safari desktop manual pass; whole-page contrast audit; zoom and forced-colors checks; making pin clusters easier on a phone-width map; adding a CI WebKit run.


## Test integrity note (T-079 follow-up)
A browser engine that cannot launch now fails the single-engine map tests (exit 2) instead of printing SKIP. A run only counts if its engine line and full group count (7 on Chromium, 6 on WebKit and Firefox) are present. Automated results only; no pin has been checked by a person.


## T-087 update
- `vercel.json` now carries the route-scoped header rule (previously only proposed in `proposed-vercel-headers.json`). It is part of this branch, not live: merging it is a founder decision.
- `launch.html` is the clean layout (no prototype chrome). `index.html` remains the review layout.
- Still open: per-pin human verification, real devices and screen readers, the real Vercel response for the route headers, and branch protection requiring the WebKit check.
