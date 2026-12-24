# Directory 2.0 map: founder approval package

Status: READY_FOR_REVIEW. This is not an approval and not a release. Nothing is merged or deployed to production. The identifiers (commit SHA, deployment id, CI run ids) change with each push, so the current ones are on draft PR #18 and in the HQ handoff.

## 1. The one-paragraph answer
The map works, fails safely, and sends nothing to third parties until a visitor clicks "Load detailed basemap". The automated checks pass on Chromium, Firefox and WebKit, including real map tiles on all three. **Two things are not done and are not engineering work:** (a) a person has not independently verified any of the 19 map positions, so geographic release readiness is on HOLD; (b) the Vercel preview is protected, so my own deployed-behaviour check could not run (it needs the owner's bypass or ChatGPT's connector). Recommendation: **NO-GO for production** until those two are closed and you make the decisions in section 9.

## 2. Engineering readiness against the requirements
PASS = verified with evidence. NOT TESTED / HUMAN REQUIRED are stated, not hidden.

| Requirement | Result | Evidence or reason |
|---|---|---|
| Chromium, Firefox, WebKit CI | PASS | Three workflows green on the head commit; `test-rc` 8/8 and `test-t087` 6/6 on each |
| Real OpenFreeMap tiles | PASS on all three | Mandatory in CI (`REQUIRE_REAL_TILES`, "WebGL available" must be printed); Firefox runs headed under a virtual display because headless Firefox on the runner has no WebGL |
| Basemap opt-in, failure, retry, switch back | PASS | `test-safety`, `test-t087`, `test-rc` |
| No OpenFreeMap request before consent | PASS | `test-rc` group 6, `test-t087`, `test-safety` |
| Geolocation accept / deny / timeout / unavailable / API absent | PASS (synthetic coordinate) | `test-rc` group 5, `test-t087` group 3. No real location used |
| Device coordinates never in URL, storage, console, network, markup or map centre | PASS | `test-rc` group 6 |
| Typed place replaces device location | PASS (was a defect) | `test-rc` group 1 |
| Keyboard, dialog focus, announcements (as markup/ARIA) | PASS automated | `test-a11y-mobile`, `test-safety`, `test-qa-findings`, `test-rc` |
| Screen-reader speech | HUMAN REQUIRED | Not tested with VoiceOver, NVDA or TalkBack |
| Real phones and tablets | HUMAN REQUIRED | Emulated viewports only (Pixel 7, iPhone 13, plus sizes 320 to 1280) |
| Clustering, overlapping pins, pin and list sync | PASS | Existing suites, plus every one of the 19 pins selected from its pin shows its card and detail at 1280 and 390; clusters open by keyboard on 320x568, 360x640, 375x667, 390x844 (new, was a defect) |
| Identical-coordinate pins | NOT TESTED in the shipped data | The closest real pair is 995 m apart. A synthetic fixture with identical coordinates showed the plain map cannot split such a cluster (zoom stops at 12); the list stays reachable. Not reachable with this data; recorded as a limitation, not changed |
| Verification expiry across Houston midnight | PASS | `test-qa-findings` with a faked clock (Dec 22 to Jun 1, Jan 19 to 20, Jan 21 to 22) |
| No JavaScript | PASS | Static directory fallback test; recovery panel links to it |
| Failed, empty, malformed, slow data | PASS (was a defect) | `test-rc` group 4 |
| Unavailable WebGL | PASS | `test-rc` group 5 (init script removes WebGL) |
| Safety matrix (dog hit by car, poisoning, horse Rosenberg, bird Galveston, rabbit/ferret, Katy animal control, unknown places, unsupported species, ZIPs across jurisdictions, no-coordinate contacts, expired, information-only) | PASS | `test-rc` group 8, `test-safety`, `test-qa-findings` |
| Forced-colors / high contrast | PASS on Chromium only | Emulation; not run on Firefox or WebKit |
| Firefox locally | NOT TESTED locally | Firefox cannot launch on this Mac; CI covers it |
| The deployed Vercel preview | NOT TESTED by me | Protected. Metadata verified (deployment sha matches). Use `check-deployed.cjs` with the owner's bypass, or ChatGPT's connector |

## 3. Release integrity (checked on the final head, with diffs)
- 141 listings, 96 information-only unmapped, no coordinate in `data/resource-directory.json` (CI invariants test).
- 19 approximate preview pins, from `geo-batch1.json`, identical to the PR #17 head. Held organizations have no coordinates anywhere.
- No coordinate promoted. `release_authorized` stays "no".
- `resource-engine.js`, `privacy.html`, `animal-resources.html`, `resource-search.js` and directory data are identical to `main` or the PR #17 head (git diff empty).
- No emergency rule weakened. Emergency dates unchanged. The emergency guide now also lists verified outside-area contacts and works when the data fails.
- Unrelated production changes: only `vercel.json` differs from main, by one added header rule scoped to the preview route (section 8).

## 4. Defects fixed since T-087 (`bc58dcb`)
1. A device location stayed active after a different place was typed (search form and emergency guide).
2. The emergency guide omitted verified outside-area listings and referred to a list that did not show them (horse in Rosenberg).
3. Map text called outside-area pins plain "results on the map".
4. "Reviewed map position" wording, which reads as human review (3 strings).
5. A failed directory load left a blank page and a dead Emergency button.
6. **Clusters could not be opened on phones of 375x667 or smaller** (plain map and detailed basemap): the fit margin was fixed at 100 px (40 px for the detailed map) while the visible strip above the results sheet is 55 to 108 px tall. Found during this closure round by probing small sizes; the earlier tests only used 390x844.
7. CI robustness: CSP refusals are now detected with the standard `securitypolicyviolation` event (Firefox words its console messages differently); Firefox real tiles and the WebGL-dependent checks are mandatory.
Reproduced as not defects: duplicate listeners when switching basemap; inconsistent initial Map/List state.

## 5. Privacy and security evidence
Automated, in CI on three engines: no request to any third party before the basemap click; after the click only `tiles.openfreemap.org`; device coordinates in no URL, request, console, storage, markup or map centre; no cookies or storage written; no CSP violation while loading tiles; the isolated route is the only one allowed tiles and geolocation; other pages keep the original strict headers byte for byte.
Not evidenced: the real response headers of the Vercel deployment (my script reports BLOCKED; ChatGPT's connector is the independent source).
OpenFreeMap necessarily sees the visitor's IP address and the tile coordinates requested when the basemap is loaded. That is why it is opt-in.

## 6. Screenshots
`prototypes/directory-2-preview/shots/rc/` (desktop 1280 and mobile 390): list, map with plain pins, pin detail with approximate warning, emergency guide with outside-area listing, data-failure recovery, Katy animal control, detailed basemap with attribution.

## 7. Human verification still required (cannot be automated)
- Independent per-pin geographic verification and `release_authorized` for the 19 positions (ChatGPT's separate track). Each pin is a US Census address-range interpolation made with AI assistance. Not rooftop, not entrance, not for navigation. The page says so.
- A person using VoiceOver / TalkBack / NVDA on the map and emergency dialog.
- Real iPhone and Android devices, including location permission prompts.
- Verified Vercel response headers on the actual deployment.
- Legal and privacy review of the wording below (I do not claim legal compliance).

## 8. Proposed public route and wording (for you to change)
**Route:** keep `/animal-resources` as the directory and serve the map at `/animal-resources/map` (static `launch.html` copied there at release, preview folder removed). Reason: the map is an alternate view of the same directory, and the header rule then needs one new source pattern. Until you decide, nothing is public: the preview folder is `noindex` and absent from the sitemap. When the route moves, `vercel.json` must move with it (the isolated-header rule is tied to the preview path today), and the "local only, not published" label must be removed.

**Proposed privacy text (add to the directory section of the privacy page):**
> The resource map is optional. By default it shows pin positions on a plain background and contacts no other service. If you choose "Load detailed basemap", your browser requests map tiles from OpenFreeMap (tiles.openfreemap.org), which can see your IP address and the area you are viewing. If you choose "Use my location", your device shares its position with this page only so it can sort results by distance; it is not sent to us, saved, or put in the address bar. Map pins are approximate and have not been checked on the ground; do not use them to find an entrance. In an emergency, call a vet or emergency number directly.
Avoid adding: "secure", "compliant", "verified location", "tax-deductible", "dispatch", or any placement guarantee.

## 9. Decisions
**Genuinely yours to make**
1. Whether to merge PR #17 and #18 at all, and when.
2. Whether the isolated header rule in `vercel.json` (production configuration) is acceptable, and the public route above.
3. Approving the privacy wording and naming OpenFreeMap as a third-party service in the privacy page.
4. Choice of basemap provider (OpenFreeMap vs none vs a paid provider; spending is yours).
5. Who verifies the 19 pins, and whether any pin is authorized for release (separate from this branch).
6. Whether WebKit becomes a required status check (branch protection is not touched here).
7. Renewing emergency data before 2027-01-19 (separate track).

**Routine engineering decisions I made (reversible, no approval needed)**
Wording fixes above; recovery panel; marker margins; CI details; test harness changes; running Firefox headed.

## 10. Recommended merge sequence (stacked branches)
PR #18's branch contains every commit of PR #17 (b97a240 is an ancestor), and both target `main`.
1. Resolve decisions 1 to 6 and the human verification in section 7 first.
2. Merge PR #17 into `main` with a normal merge commit. PR #18 then shows only its own commits and stays mergeable.
3. Merge PR #18 into `main` the same way. (Alternative if you want one change: merge only #18 and close #17 as superseded. The result is identical.)
4. Do not squash: it breaks the stacking and the commit evidence.
5. Run `check-deployed.cjs` and re-run CI on `main` before relying on the deployment.

## 11. Production deployment procedure (for when you approve; I will not run it)
1. Confirm CI is green on the final head and ChatGPT's independent deployed check passed for the same SHA.
2. Merge as in section 10. Vercel deploys `main` automatically; no config change is needed.
3. On the production URL run `VERCEL_BYPASS=<if protected> node prototypes/directory-2-preview/check-deployed.cjs <playwright> <production URL>`: headers per path, 141 listings, no coordinates in the published data, no outside request before consent.
4. Watch for 24 hours: console errors, any request to hosts other than your own and `tiles.openfreemap.org`.

## 12. Rollback
- Before merge: leave the PRs open, or close them and delete the branches. Nothing is in production.
- After merge and deploy: (1) in Vercel, promote the previous production deployment (instant, no data involved); (2) `git revert -m 1 <merge commit>` on `main` and push, which removes the preview folder and the header rule; (3) confirm `/`, `/animal-resources`, `/privacy` headers are as before and `data/resource-directory.json` still has 141 records without coordinates. Pins exist only in the preview folder, so a revert leaves none behind. No database or Supabase change is involved.

## 13. Engineering readiness vs geographic readiness
Engineering readiness is about behaviour, privacy and failure handling, and has automated evidence. Geographic readiness is about whether the pins are in the right place and fit to be shown to the public; it needs a person and has not happened. A green pipeline does not change that.
