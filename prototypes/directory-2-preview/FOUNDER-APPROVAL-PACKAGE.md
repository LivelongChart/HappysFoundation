# Directory 2.0 map: founder approval package (consolidated release candidate)

Nothing here is merged, deployed or public. Production is unchanged. Engineering evidence is automated testing, not independent verification, and not a legal or accessibility certification.

## 1. The answer
- **Engineering: PASS (automated).** One consolidated release candidate (`release/directory-2-map-rc`) replaces the stacked PRs #17 and #18. All suites pass on Chromium and WebKit locally and in CI (links and counts in the RC pull request and HQ handoff); Firefox runs in CI only.
- **Privacy: PASS for the tested behaviour** (no location request before consent, no coordinates in URLs, storage, analytics or outside requests, no outside basemap request before consent). Real deployed headers are not yet verified by me.
- **Geographic readiness: HOLD.** The 19 candidate pins are AI-assisted US Census address-range estimates, not checked by a person, and are **not shipped**. The release candidate shows a map with no pins.
- **Production: NO-GO until you decide section 6 and the human checks in section 5 are done.**

## 2. What changed for consolidation
See `RELEASE-CANDIDATE.md`: one route (`/animal-resources/map`), empty `pins.json` guarded by `release_authorized === "yes"`, one added header rule for that route only, `.vercelignore` keeps prototypes/tests/candidate files out of every deployment, existing directory and its 141 listings byte-identical, 987 of 987 engine searches identical to `main`.

## 3. Relationship of #17, #18 and the RC
#17 is an ancestor of #18, which is an ancestor of the RC. Merge the RC (normal merge commit, no squash). Close #17 and #18 as superseded; do not merge them.

## 4. Production release procedure (I will not run it)
1. Decisions in section 6 made; human checks in section 5 done; CI green on the final RC head; ChatGPT's independent check done for that same SHA.
2. Merge the RC pull request with a merge commit. Vercel deploys `main` automatically.
3. On the production URL run `VERCEL_BYPASS=<if protected> node prototypes/directory-2-preview/check-deployed.cjs <playwright path> <production URL>`: expected 0 failed (headers per path, excluded paths 404, `pins.json` empty, 141 listings).
4. Watch 24 hours for console errors and requests to any host other than yours and `tiles.openfreemap.org`.
The page remains `noindex`, unlinked and out of the sitemap, so merging does not announce it.

## 5. Tested rollback procedure
One reversible production change: the RC merge commit. Rehearsed in an isolated temporary clone by `node tests/public-site/rollback-rehearsal.cjs` (no network, never touches this repository, remotes or Vercel). Expected output ends with `4 check groups passed, 0 failed, expected 4`. It proves: merge of the RC into `main` gives a two-parent commit adding the map folder (13 files) and changing `vercel.json`/`.vercelignore`; `git revert -m 1 <merge>` restores the exact tree of `main` (empty `git diff`), the same deployable file set (107 files), byte-identical `vercel.json` and `.vercelignore`, no `animal-resources/map`, no `prototypes/`, none of the 19 candidate coordinates anywhere, 141 listings without coordinates, and identical headers for `/`, `/animal-resources`, `/animal-resources/map`, `/privacy`, `/team`.
Real-world steps: (a) fastest: in Vercel promote the previous production deployment (instant, no data involved); (b) then `git revert -m 1 <merge>` on `main` through a pull request, which is the durable fix (Vercel redeploys `main` on every push; check in your Vercel dashboard how a promoted rollback treats later pushes, I did not test that); (c) run `check-deployed.cjs` against production: `/animal-resources/map` should return 404. Not exercised: Vercel's own promote button (needs your account).

## 6. Human verification still required
- Per-pin geographic verification and `release_authorized` (ChatGPT/human track).
- Screen reader pass (VoiceOver/TalkBack/NVDA) on the map and emergency dialog; real iPhone and Android devices incl. location prompts.
- Real Vercel response headers for the final commit (protected preview: use `check-deployed.cjs` with your bypass, or ChatGPT's authorised access).
- Legal/privacy review of the implemented wording (`PROPOSED-PRIVACY-WORDING.md`, section 7a here).

## 7. Decisions for you (all together)
1. Merge the RC and when (and close #17/#18 as superseded).
2. Accept the production configuration: route `/animal-resources/map`, the one added `vercel.json` header rule, the `.vercelignore` additions. (Existing, not changed by me: `vercel.json` and `.vercelignore` are themselves deployable files on `main`.)
3. Publish the D-058 privacy wording with the map (your separate yes; attorney Q22a).
4. Basemap provider and any spending.
5. Who verifies the 19 pins and whether any is authorized (enabling needs a pins file with `"release_authorized":"yes"` plus updating the guard test, with written authorization).
6. Whether to remove `noindex`, link the map, and add it to the sitemap (default: no).
7. Whether WebKit becomes a required status check.
8. Renew emergency data before 2027-01-19 (separate track).

## 7a. Continuation round: what to know and what to flag for the attorney
- Privacy page now carries the approved D-058 text on this branch (not live). Please have the attorney (Q22a) look at these points I could not settle: (1) "contacts no outside service" is true of this page's code, but the site itself is hosted by a provider that necessarily sees page requests; (2) browsers may use their maker's location service to work out a position when "Use my location" is pressed, which the approved text does not mention (not observable in my tests); (3) the privacy page itself still loads Google Fonts site-wide (pre-existing); (4) I did not review OpenFreeMap's current terms.
- Location without pins is now correct: no pins, no request to the browser, the button explains itself.
- Human tests need two protected sites (see `GABE-TEST-ENVIRONMENT.md`): the release candidate (no pins) and a synthetic, clearly labelled populated map on a never-merged test branch. Giving Gabe access, and deleting the test branch afterwards, are yours to do.
- Still not done by anyone: Zain's check of the 19 pins, real-device and screen-reader tests, emergency rechecks (Jan 11 to 13, your approval Jan 15).

## 8. Independent review instructions for ChatGPT
Review the RC pull request head only. (1) `git diff origin/main` must touch only the files named in `RELEASE-CANDIDATE.md`. (2) Run `node tests/public-site/map-route-tree.cjs`, `engine-parity.cjs`, `rollback-rehearsal.cjs`, and `test-mobile.cjs` / `test-route.cjs` on each engine; confirm "0 skipped" and WebGL available. (3) Mutants: restore the old margin or the expanded attribution in `map.js` and confirm `test-mobile.cjs` fails. (4) On the protected preview for that exact SHA, run `check-deployed.cjs` with authorised access; confirm map-route headers, 404 for excluded paths, empty `pins.json`, `/animal-resources` headers equal to production. (5) Judge the documented limits (small-phone map strip, hung-style timing test).
