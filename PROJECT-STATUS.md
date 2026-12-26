# Shared project status

## Directory 2.0 map: consolidated release candidate (not merged, not deployed)

- Branch `release/directory-2-map-rc` (from PR #18 head `64a925c`, which contains PR #17) is the single change to merge, at `/animal-resources/map`, with no pins published (empty `pins.json` guarded by `release_authorized`). Details: `prototypes/directory-2-preview/RELEASE-CANDIDATE.md`; founder decisions: `FOUNDER-APPROVAL-PACKAGE.md`; privacy wording (proposal only): `PROPOSED-PRIVACY-WORDING.md`.
- Implemented and tested: production route and excluded prototypes/tests/candidate files (`tests/public-site/map-route-tree.cjs`), engine parity with `main` (987/987), rollback rehearsal in an isolated clone (`rollback-rehearsal.cjs`), mobile regression test on 320/360/375/390/desktop by keyboard and touch (`test-mobile.cjs`, 26 cases per engine, 0 skipped), attribution box no longer covers clusters on 320 px phones.
- Not done: merge, deployment, pin promotion, human verification, real-device and screen-reader tests, independent geographic verification. Geographic readiness: HOLD. Production: NO-GO until the founder decides.
- Next step: ChatGPT independent review of the RC head and the protected preview.

## Approved release baseline

- The approved production release is `82261e3` (PR #5). Vercel reported
  READY for that commit and mapped it to the public domain. The refined
  donation page and its separate-tab Stripe handoff were verified live.
  All 29 public routes returned HTTP 200 in the initial campaign release.
- The site contains 29 public static HTML pages, shared CSS and JavaScript,
  Vercel clean URLs, and a separate Supabase-backed Team Portal. Preserve the
  approved homepage, found-animal guidance, and other existing functionality.

## Current Mac checkout

- The interactive donation amounts are local to `work-in-progress`. The
  picker defaults to $25, updates the Stripe destination and button label,
  and keeps Other amount on the customizable $25 checkout. All 108 tests
  passed. The four public Stripe pages showed their expected editable amounts
  without payment submission. Before/after captures at 1280, 768, and 390 CSS
  pixels are in `artifacts/public-site/amounts-before/` and
  `artifacts/public-site/amounts-after/`.
- Donation page refinements released in PR #5 include a new campaign
  headline and separate $2,000 goal, Get Involved and Email Us actions, and
  a new tab for the existing Stripe link. The four support options and
  campaign copy are preserved. All 108 local regression checks passed.
  Before/after captures at 1280, 768, and 390 CSS pixels are in
  `artifacts/public-site/refinement-before/` and
  `artifacts/public-site/refinement-final/` with hosted-font section images.
- The initial fundraising changes are recorded in `21d6246` on
  `work-in-progress` and were released through PR #4.
- The homepage now leads with the Houston mission and adds a direct giving
  route. The donation page describes the first $2,000 goal, suggested gifts,
  startup uses, current public resources, and other ways to help. Partnership
  and contact pages lead with email and disclose preview-only forms. About
  distinguishes published resources from plans and removes a duplicate
  placeholder biography.
- The primary donation action now links to the owner-supplied Stripe Payment
  Link. The page explains Stripe processing and donor-selected amounts, and
  retains the suggested gifts and foundation email.
- All 108 public-site tests passed after the Stripe link update, including
  fundraising navigation, an intercepted handoff to the exact Stripe URL,
  email links, and reflow checks on affected pages at 320 CSS pixels.
  The donation-page captures in `artifacts/public-site/stripe-before/` and
  `artifacts/public-site/stripe-after/` show matching section dimensions and
  pixel-identical headers, campaign details, and footers at all three widths.
  The original campaign before/after captures at
  1280, 768, and 390 CSS pixels are indexed under
  `artifacts/public-site/fundraising-comparison.html`. Offline captures use
  fallback fonts for hosted web fonts.
- A private local archive retains a verified checkpoint of the seven files, runnable experiment copies, and
  the relocated prototype originals, raw images, visual captures, and three
  intact historical backups. The local redesign branch remains available
  for experiments. Open the standalone snapshot for previewing the existing
  prototypes outside the shared checkout.

## Verification and planned functionality

- The Vercel rule in `9522ad7` disables automatic Git deployments from
  `work-in-progress`. Local configuration is the evidence for this rule.
  Hosted CI and live deployment behavior have not been checked this session.
- The Chromium regression suite ran all 29 approved public routes at 1280,
  768 and 390 CSS pixels. The initial run reproduced a mobile Escape focus
  defect. After the approved fix in `script.js`, all 107 tests passed with
  the original assertions. Escape now restores focus to the mobile toggle
  when it closes the menu with focus inside. Homepage before and after
  captures matched at all three widths.
- The organization pass found no tracked runtime differences from `f20b50b`.
  JavaScript syntax, Python preview-script parsing, Vercel JSON parsing, and
  local HTML references on all 29 public pages passed. Browser and database
  suites were not run for this documentation and exclusion change.
- Earlier static and browser checks covered public routes, local references,
  representative responsive layouts, navigation and species selection. The
  portal browser fixture uses synthetic data and the SQL harness uses isolated
  PostgreSQL via PGlite. See `DEVELOPMENT.md` and `team/README.md`.
- Public form delivery, public account flows, newsletter signup, and shop
  transactions are intentionally incomplete. Scope each before implementation.
- Supabase was previously reported inactive. Current service status, live
  OAuth, role permissions, private storage, and applied migrations remain
  unverified. Use synthetic fixtures for local testing and obtain separate
  approval before service changes or live verification.
- Review native browser zoom and visual accessibility for affected pages.
  Confirm pending image provenance in `IMAGE-SOURCES.md` before approving
  new publication uses.

## Historical checkpoints

- `be8fece` captured the pre-redesign site and local clean-URL server.
  `82d5c98` recorded photo rights and clarified stock imagery.
- Earlier rollout notes, checks, and the prototype handoff are preserved
  in the 2026-12-07 private design experiment snapshot.
- Deployment settings observed on November 4, 2026 tracked `main` for
  production and unassigned branches for previews, using the Automatic
  Ignored Build Step. Recheck those settings before an approved push.

## Privacy and public-safety release (2026-12-09)

Approved and narrowly scoped. Image metadata was removed from deployed images and
`/Images/` raw originals are excluded from deployment (`scripts/strip-image-metadata.py`).
`/i-found-a-cat` leads with human bite, rabies and safety guidance; `/report-concern` no
longer has a form and links official agencies; `/submit-animal` is labelled a preview.
Preview forms cannot submit without JavaScript. Labels: "Find Animal Assistance" and
"Safety & Reporting". Tests: `tests/public-site/regression.cjs` and
`tests/public-site/safety-privacy.cjs`. Forms remain unconnected. Historical Git and
deployment exposure is tracked privately, not here.

## Next handoff

The initial campaign and presentation refinements are live. The amount picker
awaits approval before commit, push, or deployment. GitHub requires the `public-site` check
on `main`. The local checkout test intercepts the new tab before any request
reaches Stripe. Foundation inbox delivery and monitoring remain unverified.

## 2026-12-18 second approved-visuals release
Published the reviewed Candidate 6 page designs and licensed photography (Get Involved, About, Animal Welfare and its three detail pages, I Found an Animal, Foster, Foster Network, Animals in Need, How it Works, Apply, Hire the Team, Partner, Marketplace, Shop, Contact, Privacy, Report a concern, Submit an animal, Volunteer, Photo credits). Held back: research hub and library, resource directory search and data, the four temporary research redirects, theme control and dark layer, the bronze token change. youth-tutoring.jpeg remains on Home only (identifiable teens, not cleared). Rollback tag: rollback/production-18d647a.

## 2026-12-18 adult-only foster interest and paid-work imagery (prepared, not deployed)
Foster interest requires adults (Under 18 option removed, 18+ confirmation blocks the preview). The photo of identifiable teenagers was removed from Home and the Get Involved menu and replaced by a CC0 hands-only photo. Third-party volunteer age rules unchanged.

## 2026-12-21 directory Phase 2 engine (branch phase2/directory-engine, local, not committed, not deployed)
- Live 40-listing release untouched. Engine/UI: scoped official alternatives (Houston 311 only for Houston, Harris list only for Harris places, none for other animals or places); verified listings outside a place with no results, labelled, jurisdiction-bound city/county services withheld; places no listing mentions are reported, not ignored; places outside the area get no Houston answer; ZIP proximity ready (needs verified listing coordinates plus a verified ZIP-centre file, neither exists yet); singular/plural and zero-result wording.
- scripts/directory-import.cjs: dry-run import and validation; never approves; conflicting copies of live records are held.
- Tests: tests/public-site/directory-phase2.cjs. Not done: real geographic data, screen readers, Firefox. Deploy only after the expanded dataset is independently reviewed and permitted.
- Phase 2 follow-up: a city name or ZIP is only a hint (never proves municipal or county jurisdiction); official routes now point to the Harris County Pets directory (Harris and surrounding counties) and the Harris County address lookup; wording separates "no verified listing in our directory" from "no service exists"; explicit promotion (scripts/directory-promote.cjs) needs an independent reviewer manifest with content hash and field evidence; the engine holds approved records lacking a review record. Firefox could not launch here (not tested); Chromium and WebKit pass.
- Phase 2 review fixes (ChatGPT): reviewer identity recorded truthfully (an AI reviewer is named as one with organization and model; founder release authorization is a separate human block; the preparer cannot review itself); evidence must match the exact published values (address, ZIP, website, phone and purpose, services, species, restrictions, jurisdiction, hours) with quoted source text; pending records, sources and evidence stay in private staging outside the repo and a separate public dataset is generated from approved records and supported public fields only (scripts/directory-publish-data.cjs).

## Phase 2b: classes, expiry, species, candidates (local, uncommitted, not deployed)
Implemented (local only; the 40 live records are untouched; no import, publish or deployment):
- Service classes: `serviceKind()` separates 24/7 hospitals (`emergency_vet_24h`, `is_24h` true), on-call emergency (`emergency_vet_on_call`), limited-hours emergency, urgent care (`urgent_care_vet`) and telephone helplines. `is_24h` is accepted only for 24/7 hospitals. Cards carry a class label. A name such as "24 Hour" never creates a class.
- Verification expiry (`emergency_gate`) now also covers poison helplines, wildlife contacts and rehabilitators, cruelty and rabies/bite reporting, urgent care and on-call services. Stale keeps the listing, drops the 24-hour claim and shows a "call first" note; a withheld record loses the gated tags.
- Exotic veterinary category (`exotic_vet`, "Exotic animal vets" chip). Species words no longer map to "exotic": ferret, reptile and small mammal are their own species. "Exotic" (or an empty species list) never confirms any animal; such listings are offered only on an explicit click.
- Fixes: Galveston bird/seabird searches (a missing place is a hint for wildlife routes), poison-control phrases rank only poison helplines, rabbit and ferret emergencies route only to hospitals that confirm the species, "urgent care" ranks urgent care first.
- `parseJurisdiction()` and importer checks for service_area/jurisdiction (private/state/national vs city/county tags, city or county mismatch, unlisted places).
- Pending-candidate lane: `directory-import.cjs` writes only to a private candidates file (never a copy of the live records), records each batch (source hash, date, counts), reports conflicts with published ids, and supports `--partial`. `directory-promote.cjs --partial` promotes valid decisions only. `directory-publish-data.cjs --only id,id` appends individually approved records to the public file; existing records are byte-identical.
Tests: regression 122, safety-privacy 22, release-checks 9, directory-phase2 9, directory-promotion 8, directory-classes 7. Benchmark (39 queries available in the old lineage, not 38) gives identical results and ordering to that lineage on the 191-record candidate. Firefox is not launchable here. No screen-reader or device testing.
Next: independent review of the 327-record dataset (ChatGPT), then import as pending, then individual approvals, then an incremental release approved by the founder.

## Phase 2c: 327-record dry run, urgent care, stale routes (local, not deployed)
Evidence (local commits on `phase2/directory-engine`; nothing pushed, imported or deployed):
- Dry run of the proposed 327-record file in an isolated copy: 40 conflicts (every live id; none replaced), 262 new pending candidates, 25 rejected (reasons per record in the HQ handoff). The first report said 32 conflicts because 8 live ids failed validation first and were counted as rejected; conflicts are now classified first.
- Benchmark (39 queries, expectations unchanged): live 40 and the 191 candidate 33/33 referrals, 5/5 abstentions, 1/1 choice; 327 file 33/33, 4/5 abstentions, 1/1. The one miss is "rabbit emergency": Gulf Coast Veterinary Specialists lists rabbit explicitly, so the result is correct and the old expectation reflects the earlier data.
- Urgent care: the UrgentVet five, VetExpress and East End Animal Surgery & Urgent Care are tagged `urgent_care_vet` only through reviewed overrides (listed fields only, `is_24h` false, species as reviewed). They are never returned by emergency searches. East End is already published as `emergency_vet_limited_hours` and appears for "dog hit by car" in production; fixing that needs an amendment release (see live-amendment-proposal).
- Lapsed, undated or unverified emergency, poison, wildlife and reporting contacts are withheld from emergency routes; hospital-class records without a verification block fail closed. Seven live safety contacts have no verification block (they stay as published; amendment proposed, no dates invented).
- Visual comparison against production `1e424713`: the security-headers visual test also fails when the baseline is compared with an identical copy of itself (marketplace, how-it-works, animal-welfare differ), so it is not a valid gate. Deterministic comparison (animations off, Chromium and WebKit at 390, 768, 1280): only `/animal-resources` differs, and only in text: the two poison helpline cards read "Telephone helpline, not a hospital · Animal poison advice" instead of "Animal poison advice". That label is the one visible change to live data. Page heights are equal.
- Tests: see the Drive handoff for logs. Firefox is not launchable here; no screen-reader testing.
Limitations: 327 file is still pending independent approval; 25 records fail validation; East End live tag and the seven ungated contacts need an amendment release; no real import or deployment.

## Phase 2d directory release (2026-12-22, PR #16, branch release/phase2-directory)

Status: implemented and tested on the branch and pushed; **not yet merged or deployed** (PR #16 is open; merge state "blocked"). After merge, verify the live site and record the deployment.

- Directory 40 -> 141 records: 96 information-only listings (supported name, service description and official https link only; `information_only` flag; excluded from emergency, poison, wildlife/marine/bird, species, ZIP, nearby, unconfirmed and official-alternative routes; ranked after verified listings; own "Information only" filter) and 5 UrgentVet urgent-care locations. No duplicate ids, names, official pages or branch locations among the 96 or against live.
- Amendments to 8 live records: East End Animal Surgery retagged urgent care (never in emergency results); seven safety contacts gained a verification block (verified 2026-12-22, expires 2027-01-21; the cruelty form's phone was not added because production has none). VCA Southeast stays limited hours (not 24/7).
- Engine: Astra expiry patch (gate fails closed without a current verification block); information-only rules in `releaseCheck`; static no-JS list regenerated (`scripts/directory-static-fallback.cjs`); asset token `site-20261222-dir1`.
- Held, not published: the 9 HOLD rows (TxSNP, Animal Help Now, Animal Emergency Clinic Northeast, HPD cruelty contact, VCA Calder Road, ORG103, ARL Boston helpline, ORG084, VetExpress) and the rest of the 327-record set.
- Tests: regression 122/122, safety-privacy 22/22, release-checks 9/9, directory-release 8, directory-phase2 9, directory-promotion 9, directory-classes 10, benchmark on 141 records met all unchanged expectations; security-headers 8/9 (legacy visual test is non-deterministic and also fails comparing 1e424713 with itself). Deterministic comparison against 1e424713 (34 pages, 390/768/1280, Chromium and WebKit): 198 of 204 identical; the 6 differences are all /animal-resources. Firefox not launchable; no screen-reader testing.
- Next: merge PR #16, confirm the Vercel deployment, verify production (141 records, searches), record SHA and deployment id; research: the 9 holds, unresolved fields for information-only listings, recheck safety contacts before 2027-01-21.

## Directory 2.0 map-first preview (2026-12-22, branch design/directory-2-prototypes, local only, not for merge or deployment)
- Status: implemented in `prototypes/directory-2-preview/` only. Not on production, not in PR #16 (still open, unmerged; production still serves the 40-record release).
- Done: MapLibre GL JS 6.23.1 vendored locally and wired to OpenFreeMap (lazy, with plain-background fallback); batch 1 review CSV converted and validated in dry-run (22 candidates, 6 holds excluded; 21 accepted, 1 held for a missing `facility_not_residence` confirmation); the 21 positions shown in the preview only, labelled approximate street-level; demonstration and fixture pins removed; Census Gazetteer city/ZIP reference table for the location field.
- Tests: `prototypes/directory-2-preview/test.cjs` 12 check groups (Chromium 1280/390, WebKit 1280/390, live OpenFreeMap), `tests/public-site/directory-geo-batch1.cjs` 4, `directory-geo-import.cjs` 7, `release-checks.cjs` 7 pass / 0 fail / 2 skipped.
- Not done / needs approval before any release: CSP (`connect-src https://tiles.openfreemap.org`), privacy-policy wording, a public precision field, human or second-source verification of coordinates, applying coordinates through the normal release path. No screen-reader, contrast, Firefox or real-device testing.
## T-077 independent QA fixes for PR #16 (2026-12-22, release/phase2-directory, not merged, not deployed)
- Fixed: municipal animal control (Houston, Sugar Land, Richmond, unknown places, county and no-place queries, Katy and Rosenberg preserved); expired or held safety information (stripped from the record before any card, detail, link, ranking or fallback; stale listings found only by their own name); cache and rollover (valid per Houston day, rebuilt at midnight and on tab resume); static HTML (no phone, hours, 24/7 claim or date for gated listings; date-free noscript); emergency ZIP and pelican wording; ranking (suitability before raw distance, rounding for display only). Asset version bumped to dir2.
- Tests: new `directory-qa-fixes.cjs` (7 groups) and `directory-qa-browser.cjs` (4 groups); regression 122, safety-privacy 22, directory-release 6, phase2 9, promotion 9, classes 10, release-checks 7 pass / 2 skipped, all passing. Firefox and real devices not tested.
- Sources not re-verified by a human: Houston BARC enforcement page and Sugar Land 311 page were read for this change; the Sugar Land number 281-275-2900 is the City's main line on that page. Richmond is deliberately not routed. Founder approval and a human review of these three municipal routes remain open before merge.

## T-077 map preview update (2026-12-22, design/directory-2-prototypes, preview only, not for PR #16)
- Brought the T-077 release fixes into this branch by merge. PR #16 (release/phase2-directory) contains no map files.
- Published `geo` model now requires `precision` (street, address, rooftop, entrance), `source`, `reviewed_on` and boolean `navigation`; `navigation: true` is rejected at street precision; `directionsUrl` returns nothing for a position that is not navigation-eligible. No listing currently qualifies, so the preview shows no Directions link anywhere.
- Importer: adds `navigation_approved` (needs a human reviewer and non-street precision) and `intake_site_confirmed`; foster, rescue, wildlife and community-cat listings are held without `facility_not_residence` and `intake_site_confirmed`; writes the new geo fields (reviewer stays in the private ledger).
- Preview overlay: 21 import-accepted rows minus VERGI and UrgentVet Cypress (ChatGPT QA ambiguity holds; BARC was already an import hold) = 19 display-only pins, all labelled "Approximate street location · entrance unverified". These are ChatGPT's unverified candidates and are not promoted; the directory file still has 0 coordinates.
- Tests: preview 11 groups, geo-schema 3, geo-import 7, geo-batch1 4, qa-fixes 7, qa-browser 4, regression 122, safety-privacy 22, phase2 9, release 6, promotion 9, classes 10, release-checks 7 pass / 2 skipped. Firefox and real devices not tested.
## T-077 second QA round (2026-12-22, release/phase2-directory, not merged, not deployed)
- Fixed: municipal intent now wins over every service, animal, county, city, ZIP and jurisdiction filter and over nearby coordinates (Richmond with urgent, emergency or poison chips shows no clinic, helpline or alternative; the reader is told the filters were not used). The whole place phrase is resolved first: South Houston, Houston County, Houston Heights, North/West/East Houston and similar never resolve to Houston BARC; unknown phrases (including other states) answer "confirm the city limits". County queries return only the county's own listing. Unverified records, wildlife included, appear only when the full organization name is typed, with the website only.
- Tests: new `directory-qa-exhaustive.cjs` (6 groups: 23 places x 29 filter/animal/ZIP/nearby combinations, 439 ambiguous place phrases, unsupported cities and ZIPs, 10 verification states x 30 gated records x all search paths, Jan 22 wildlife); browser test extended (chips in both orders). Removed two unconditional `|| true` assertions in directory-release.cjs and made them real; directory-classes now requires the full name.
- Limits: South Houston Humane (southhoustontx.gov/157/Humane) is a distinct municipal service; no contact was added. Firefox, real devices, live headers and rendered map on a Vercel preview not verified.

## T-077 privacy, CI and accessibility (2026-12-23, release/phase2-directory, not merged, not deployed)
- Privacy: the directory search text, ZIP and any shared location now stay in page memory only. They are not written to the address bar, history, storage, cookies, requests or headers; an old link with `q` or `zip` is ignored and the parameters are removed from the address bar on load. Only the service, animal, county and city choices from the page's own lists are mirrored into the URL (inbound links such as `?service=emergency` still work). External card and alternative links now use `noopener noreferrer` / no-referrer; the ZIP field no longer asks the browser to autofill a postal code. The misleading code comment was corrected and `privacy.html` has a new "Animal resources search" section. No analytics exist on the page (tested).
- CI (`.github/workflows/public-site.yml`): the required `public-site` check now also runs directory-release, promotion, classes, qa-fixes, qa-exhaustive (Node), then directory-release, phase2, qa-browser, privacy and accessibility with the locked Playwright, plus the static-fallback check. Any failure fails the job (`pipefail`); browser engines that cannot start print `SKIP <engine>` and are listed in the job summary. CI installs Chromium only, so WebKit and Firefox are skipped there and run only locally.
- New tests: `directory-privacy.cjs` (Chromium, WebKit; confirmed to fail on the old code) and `directory-accessibility.cjs` (320/390/768/1280 px, Chromium and WebKit: headings, names, alt, landmarks, aria-live, reflow, 24 px targets, AA contrast measured on every text element, keyboard filters with visible focus). Automated accessibility checks only; no screen-reader or manual review was done.
- Limits: Firefox cannot launch on this machine; protected Vercel preview not rendered by me; real phones not tested.

## T-077 municipal jurisdiction and public copy (2026-12-23, release/phase2-directory, not merged, not deployed)
- Municipal routing no longer matches anything from words inside an organization's name. A place is answered only by a public agency whose own record lists that city, or by a county agency named in an explicit table (Harris County Pets, Fort Bend County Animal Services), plus the two official links (Houston BARC enforcement via 311; Sugar Land city 311). Information-only listings carry no verified service or jurisdiction, so they are never offered as the local agency (they stay in browsing, the Information filter and search). Places with no verified route (Spring, Waller, Brookshire, Pattison, Pine Island, Bellaire and so on) ask the reader to confirm the city limits. "animal control League City" now resolves (the word "city" is no longer dropped from a known place name). Dog pound / animal pound / city pound are treated like animal control.
- General search: a place combined with a need ("animal shelter Waller") no longer returns information-only listings as local help; a bare place name still lists pages that name it.
- Copy: removed internal wording from Sugar Land Animal Services ("Municipal pet adoption information."), Pup Squad Animal Rescue ("Adoption and fostering information. Animal intake has not been confirmed."), Piney Point Village and Houston SPCA cruelty reporting; static fallback updated by exact replacement (generator not re-run: it would duplicate five urgent-care articles). No phone for Sugar Land.
- Tests: new `directory-qa-jurisdiction.cjs` uses a hand-written expectation table (8 routed, 57 abstaining places x 15 filter combinations x 5 phrasings) independent of the engine, plus a scan of all 141 records and static articles for editorial wording; added to CI.
- Known limitation: a query that adds unrelated words to a place ("animal control Houston noise complaint") abstains instead of routing, by design (never match a shorter place inside a longer phrase).

## T-077 static fallback generator (2026-12-23, release/phase2-directory, not merged, not deployed)
- Defect: `directory-static-fallback.cjs` followed by `directory-static-safe.cjs` turned the 141-article page into 146, and running both again into 151 (reproduced on a disposable copy); `--check` passed because it only tested safe text. Cause: the old generator removed articles by matching labels that the safe script had already rewritten, then appended copies.
- Fix: one deterministic builder, `scripts/directory-static-lib.cjs`. Each article carries `data-resource-id`; articles are matched by id (or, on an older page, by exact heading equal to a unique record name), duplicates are dropped, missing gated or information-only articles are regenerated safely, and the 15 ungated articles are kept as they are. Both scripts now call it; `--check` fails unless the page is exactly the builder's output (141 articles, one per record). Starting from the 151-article state it converges to the committed page and a second run is byte-identical. Page text outside the articles is untouched; the only visible-markup change is the added `data-resource-id` attribute.
- Test: `directory-static-parity.cjs` (non-mutating; added to CI) covers the committed page, seven damaged or legacy inputs (146, 151, no ids, missing articles, old unsafe gated layout with phone and hours, reversed order, dated notice), data parity for all 96 information-only articles, withheld contacts for all 30 gated articles, the six-run script alternation and refusals (unmatched article, duplicate names or ids, a missing ungated article).


## Directory 2.0 map development phase (branch design/directory-2-map-phase, based on main cfd3c90; not merged, not deployed)
Responds to the independent code review. Production (main, 141 listings) is untouched; `data/resource-directory.json` still has 0 coordinates; map files are under `prototypes/directory-2-preview/` plus the geo schema in `resource-engine.js` and `scripts/directory-lib.cjs` carried from the prototype branch.
- Finding 1 (raw records): detail panels and the emergency guide use sanitized search output only; verified by a rollover test (page open across expiry) and expired-listing tests for all 16 mapped emergency listings. Found and fixed on the way: the preview never rebuilt after a Houston day change; an open detail survived a filter change; the guide said "last verified on the dates shown" even when no date was shown.
- Findings 2-3 (activation, device location): list is the default view; map view is a plain local background; OpenFreeMap only after "Load detailed basemap"; location never centres or draws on the map and causes no tile request.
- Finding 4: demonstration/"not sent anywhere" wording corrected; the preview's list view on phones had a broken layout (search card 1279px wide) now fixed and tested at 360/390/768/1280.
- Findings 5-8: 141 listings reachable (14 presses of "Show 10 more"), Information filter = 96, no information-only pin; 19 approximate pins preview-only, no directions, `navigation: false`; 720 filter/search/animal/mapped-only combinations keep pins = mapped list results and pagination never changes pins; municipal, species and emergency rules re-checked through the map app.
- Finding 9-10: new `test-safety.cjs` (11 groups) plus updated `test.cjs` (11 groups); proposal document with the one-directive CSP change (`connect-src 'self' https://tiles.openfreemap.org`, verified against the live service with zero violations), privacy wording and attribution.
- Limits: Chromium and WebKit only, no Firefox, no real devices, no screen-reader review, contrast checked for the new control only; OpenFreeMap is a free third-party service with no uptime promise; pins are AI-assisted, single-source and not independently human-verified; the directory CI workflow does not yet run the preview tests (needs a second server and WebGL in CI; unverified).

### Directory 2.0 map phase, round 2 (draft PR #17; still not merged, not deployed, no production setting changed)
- Draft PR #17 targets main. The first CI run on `7fffeda` passed (Public site regression, success); that run did not yet include the map or geo suites.
- CI now also runs `directory-geo-import`, `directory-geo-schema`, `directory-geo-batch1` and both map-preview suites (`test.cjs` 11 groups, `test-safety.cjs` 13 groups) against a second local server on port 4195. WebKit checks skip with a printed `SKIP webkit` where WebKit is not installed (CI has Chromium only); Chromium checks always run.
- Device location: the production header `Permissions-Policy: geolocation=()` makes the browser refuse location without asking, and the app used to call that "declined". The app now detects the policy block and says so, never calls the location API in that case, and still keeps location optional, tab-local, list-distances only, not drawn on or centring the map, and absent from every request. Same behaviour in the emergency guide.
- Proposal only (not applied): `prototypes/directory-2-preview/proposed-vercel-headers.json` splits the non-`/team` header rule so only the map route gets `connect-src` + `https://tiles.openfreemap.org` and `geolocation=(self)`. Tests show 13 unrelated paths keep identical headers, no duplicate header values, and the map page loads under the proposal with zero CSP violations. The real Vercel response is untested until a separately approved preview.
- Tests added in `test-safety.cjs`: group 11 (location: policy block, allowed use, decline, emergency guide, keyboard, no tile request or move after location, no coordinates in any request URL) and group 12 (route-specific headers).
- Unchanged limits: pins are AI-assisted and not human-verified, preview only, `navigation: false`, no coordinates in the published data file, no directions; no Firefox, real phones or screen-reader testing; contrast checked for the new control only; OpenFreeMap is a free third-party service with no uptime promise.
- Evidence for code commit `ef1bfdea163a00a1ce701a8a5dbd9552a1a9e094` (before this status note): draft PR https://github.com/LivelongChart/HappysFoundation/pull/17 ; GitHub Actions run 51264215741, job `public-site`, success, including the geo suites and both map-preview suites on Chromium (preview 11 groups, safety 13 groups; WebKit checks skipped in CI because only Chromium is installed there; Firefox not run anywhere); Vercel preview deployment 8782562976, success, URL https://happys-foundation-af1ykyrna-livelongcharts-projects.vercel.app (deployment-protected, not publicly loadable). Production unchanged at main `cfd3c90`. This status-only follow-up commit changes no code.

### Directory 2.0 map phase, round 3: fixes for the independent QA report on draft PR #17 (head b7edbd6)
Each finding has a regression test in `prototypes/directory-2-preview/test-qa-findings.cjs` (5 groups, in CI). The tests were written first and all five failed against `b7edbd6`; they pass after the fixes.
1. "Only listings that have a map location" no longer hides contacts: results that are emergency, urgent, poison, reporting or wildlife, flagged emergency, or phone contacts of an emergency or animal-control search stay in a labelled "No map position, but shown because..." section (no pin, never counted on the map). Other hidden results are counted ("N more results without a map position are hidden... They are not unavailable") with a one-click "Show all results". Poison control 2 -> 2, animal control Katy 1 -> 1, dog emergency 11 -> 11.
2. Official municipal alternatives are shown beside local cards (Houston). Jurisdiction warnings from the live directory now appear: Spring (agency not confirmed, none shown), Katy (confirm city limits), city-needed, filters-ignored.
3. Counts: "0 matches in Rosenberg · 1 outside Rosenberg (call first)" in the count line and the live announcement; "0 matchs" typo fixed.
4. An open emergency guide is rebuilt when the Houston day (verification windows) changes, on timer or tab resume; it stays open, states it was refreshed, and equals a fresh page for Dec 22 -> Jun 1, Jan 19 -> 20 and Jan 21 -> 22 (injured dog, poisoned cat). Before this fix the open guide kept 17 expired phone numbers.
5. Legacy `q`, `loc` and `zip` URL parameters are ignored and removed from the address (as on the live directory); all outside links use `noopener noreferrer` and `referrerpolicy=no-referrer`, and no Referer header was sent in a browser test.
Unchanged: coordinates preview-only (19 approximate pins, navigation false, no directions), 141 listings, 96 information-only unmapped; no change to `vercel.json`, `privacy.html`, production or the published data file. Not independently verified here: Firefox, real phones, screen reader, live tile traffic, the real Vercel headers for the proposal.

### Directory 2.0 map phase, round 4: result tallies, accessibility and mobile QA (draft PR #17; not merged, not deployed)
- Tallies (finding from round 3 QA): one sentence now feeds both the visible count and the screen-reader announcement, leads with what is available and separates mapped matches, contacts without a map pin, outside-area results and official links. Poison control with the map filter on: "2 phone contacts available. Neither has a map pin."; animal control Katy: "1 phone contact available. It has no map pin."; dog emergency: "6 matches (6 on the map); 5 more phone contacts without a map pin."; animal control Houston keeps both official links; Sugar Land: "1 official link available below. No directory listing matches this search." (zero cards); horse emergency Rosenberg keeps the outside result ("1 outside Rosenberg (call first); none listed in Rosenberg."). Regression assertions are in `test-qa-findings.cjs` group 6; they failed against `2c1dd9f` and pass now.
- New `test-a11y-mobile.cjs` (in CI): automated keyboard, focus-indicator, modal focus management, live-region text/attributes, accessible-name, view switching, filter persistence/clearing, overflow, touch-target and timer-only Houston-date refresh checks on Chromium and WebKit (local), plus emulated Pixel 7 and iPhone 13. Defects it found and fixed: the emergency guide put focus on "Close" instead of its heading (focus was set before the dialog opened); several controls were under 24px (website links, "More details", prototype bar links, sheet handle); primary controls (Emergency, Call, Search, view toggle, chips) are now at least 44px tall.
- What was NOT tested: Firefox (cannot launch on this machine; CI has Chromium only), real phones, real screen-reader speech (VoiceOver, TalkBack, NVDA), or any full accessibility audit. WebKit ran locally only. Device checks are emulation.
- No coordinates added or promoted, no directions, no tiles or device location enabled by default, no change to `vercel.json`, `privacy.html`, production or the 141 published listings.

### Directory 2.0 map phase, round 5 (draft PR #17; not merged, not deployed)
- Municipal empty states: "animal control Sugar Land" (one official link, no cards) no longer suggests calling a veterinary hospital. Municipal searches show the official route first and say "Use the official route below: animal control is local to each city, so confirm which agency covers the address."; Waller and Spring keep the "not confirmed which agency" message; "animal control" with no city asks for the city. Veterinary advice now appears only for medical or emergency searches ("rabbit emergency Rosenberg"), and a search that matches nothing gets "Loosen a filter or shorten the search". The visible count, the screen-reader announcement, the empty note, the status line and the map overlay agree. Round 3 and 4 tally fixes preserved. Regression: `test-qa-findings.cjs` group 7 (mapped-only off and on; it fails against `ae018f6`).
- Firefox: a separate informational workflow `.github/workflows/map-preview-firefox.yml` installs Firefox from the same locked Playwright package (no new dependency, read-only permissions, no secrets) and runs `test-a11y-mobile.cjs` and `test-qa-findings.cjs` with `ENGINE=firefox`; it fails if Firefox did not actually run. Firefox still cannot launch on the development Mac. Result is recorded in the Round 5 handoff.
- Emergency expiry audit: all 18 emergency-hospital and urgent-care records in the first group lapse after 2027-01-19, so from 2027-01-20 the directory returns zero dog, cat or horse emergency-hospital results; the remaining 12 (poison helplines, wildlife, cruelty reporting, sea turtle and marine mammal contacts, 5 UrgentVet clinics) lapse after 2027-01-21. A technical inventory (emergency-expiry-inventory-2026-12-23-v2.md) was saved to the technical QA Drive folder for independent research. No verification date or claim was changed.
- Still not done: real-device testing, manual screen-reader (VoiceOver, TalkBack, NVDA) testing. Coordinates remain preview-only; no directions, tiles or device location by default; no security-policy or production change.

### Directory 2.0 map phase, final polish and release readiness (draft PR #17; not merged, not deployed)
- Wording (Round 5 QA): official-link messages no longer say "below": "Use the official link for your area. Animal control is local, so confirm which agency covers your address." The count and announcement say "1 official link available." Spring, Waller and similar searches no longer assume a city agency: "Confirm whether your address falls under city or county jurisdiction, then contact the appropriate animal-control agency." Municipal restrictions (only confirmed agencies shown, filters ignored for animal control) are unchanged. Assertions: `test-qa-findings.cjs` groups 2, 6 and 7.
- New `test-final-inspection.cjs` (CI, Chromium and Firefox): 50 result panels over 25 searches with mapped-only off and on; count text equals the cards, outside results, contacts without a pin and official links on screen; announcement equals the visible count; no contradictory empty state; no veterinary advice or position words in municipal messages; no availability or dispatch claims; every outside link is absolute https with noopener noreferrer and no search parameter; phone links well formed; the 141 records have unique ids and https websites.
- Release-readiness checklist: `prototypes/directory-2-preview/RELEASE-READINESS.md` (blockers vs optional, manual and device testing, geographic verification, production configuration, rollback, founder decisions). Emergency data renewal stays a separate track; no dates, contacts or approvals were changed.
- Local note: `tests/public-site/directory-accessibility.cjs` on local WebKit at 320 and 390 px reports two production-page selects 23px tall; this also fails on an untouched checkout of origin/main on this Mac, so it is not caused by PR #17 (CI runs Chromium and passes). Cause not investigated.

### Directory 2.0 map phase: geographic safety remediation (draft PR #17; not merged, not deployed)
- Independent review of b231cfa found three engineering issues in the shared geographic engine and import tooling. Fixed with tests written first (`tests/public-site/directory-geo-safety.cjs`, 10 groups; 8 failed before the fix, listed in the Drive report).
- Engine (`resource-engine.js`): `geoProblems` requires numeric finite coordinates, own precision and source values, a real calendar date, no future date; `navigationAllowed` and `directionsUrl` require a complete valid geo record with explicit navigation, non-street precision, known source and a review within 120 days; new helpers `isRealDate` and `validCoord` (also used for distance and the "has geo" check). Preview `validGeo` and `directory-import.cjs` use numeric-only coordinates.
- Importer and converter: strict plain-decimal coordinates, real dates (in the Houston day), own precision/method; dry run is research only; `--write` needs `release_authorized = yes`, a named human verifier and date, facility confirmation where applicable; `--replace` cannot bypass; converter preserves `release_authorized`, excludes malformed and contradictory rows. New columns `release_authorized`, `human_verified_by`, `human_verified_on` (private ledger only).
- Unchanged: 141 production records, 19 preview-only pins, nine held records, emergency dates, headers, privacy, tiles/location/navigation off.
- Update: the local WebKit select-height failure noted earlier did not reproduce on a later run (directory-accessibility passes on Chromium and WebKit); it appeared intermittently on this Mac and on an untouched main checkout, cause not found.

### Human verification integrity (draft PR #17; not merged, not deployed)
- Retest of dbfbd41 reproduced successful writes with human_verified_by "pending", "N/A" and "unknown". `identityProblem()` and `sameIdentity()` in `scripts/directory-geo-import.cjs` now reject placeholder, automated, AI, empty and punctuation-only identities (normalized for case, whitespace, punctuation, full-width) and an AI reviewer verifying as the same normalized identity; a reviewer labelled human must be a plausible person. Failures hold the row in `--write` and `--replace`: no geo, no ledger entry, and no file is written when nothing is accepted. Dry run and conversion are unchanged.
- Tests: `tests/public-site/directory-geo-identity.cjs` (7 groups, evaluator plus CLI, written first: 6 of 7 failed against dbfbd41). Fixture reviewer names in the older geo tests are now plausible synthetic names. Recorded-name validation is not authentication of a person; no reviewer registry exists.
- Unchanged: 141 listings, 19 preview-only pins, nine held records, no record authorized, emergency dates, headers, privacy.

### T-079 map launch preparation (isolated branch design/directory-2-map-launch-t079, from PR #17 head b97a240; no PR, not merged, not deployed)
- New `prototypes/directory-2-preview/test-launch-readiness.cjs` (7 groups). It found three real defects, fixed minimally: no fallback when JavaScript is off (added a `<noscript>` notice linking to the static directory, via build.cjs), the emergency dialog "Close" button at 4.36:1 contrast (now a bordered, lighter-fill button), and a test false positive on visually hidden labels.
- Verified automatically: contrast in 7 states at 1280 and 390, 400 percent reflow, text-spacing override, forced-colors focus outlines (Chromium), no cookies or browser storage, preview noindex and unlinked from production pages, directory data/page/vercel.json/privacy.html identical to main, 19 pins traced to the AI-assisted review rows (release_authorized no, navigation off, six holds have no pin).
- Unchanged: 141 listings, 19 preview-only pins, headers, privacy, emergency dates. Still open: per-pin human verification, device and screen-reader testing, route/header/privacy decisions, founder release authorization.

## T-079 follow-up: independent QA findings on the launch-readiness test (automated evidence only)
- ChatGPT's QA of `f667f89` found four weaknesses in `prototypes/directory-2-preview/test-launch-readiness.cjs`. All four were real; the previous test passed against code it should have failed.
  1. The comparison with main did not check Git's exit status. It now requires `origin/main` to resolve and `git diff --exit-code` to succeed, and fails closed otherwise.
  2. A vacuous `|| true` assertion in the no-JavaScript group was replaced by checks that the fallback link is rendered and the notice does not imply dispatch or an emergency response service.
  3. The pin-detail contrast state never confirmed a pin opened. It now clicks a visible, uncovered pin with the real mouse, waits for the detail panel to open, and requires a visible panel with the listing name and Close button before measuring.
  4. A browser that cannot launch printed SKIP and exited 0. It now exits non-zero (`test-launch-readiness.cjs`, `test-final-inspection.cjs`), and each test requires its full expected group count (7 Chromium, 6 WebKit/Firefox; 3 for final inspection).
- Regression evidence: the old test passed (exit 0, 7 groups) with pin clicks disabled, with Git unusable, and with Firefox unavailable; the corrected test fails each of those, and also fails with the no-JavaScript notice removed, a misleading notice, and the original 4.36:1 Close button.
- Not changed: production listings (141), the 19 preview pins, emergency data, headers, privacy text. No pin is human-verified or release-authorized. This is automated evidence, not human verification.
- First CI run of the hardened test (Firefox workflow, head 316d19f) failed closed as intended: that workflow's checkout was shallow, so `origin/main` did not exist and the old test would have passed on a failed Git call. Fixed by `fetch-depth: 0` in `map-preview-firefox.yml`.

## T-087 follow-up on draft PR #18 (preview only; automated evidence, no human verification)
- Started from `e79aea5`; head unchanged, no duplicate PR or branch.
- Batch review date: the preview app no longer falls back to 2026-12-22. A missing, empty, malformed, non-text, padded, non-calendar or future `reviewed_on` omits every pin and keeps the full list and Emergency button, with a plain note. Fixtures: `prototypes/directory-2-preview/fixtures/geo-batch-*.json` (7 rejected, 1 control).
- Headers: `vercel.json` now has a separate rule for `/prototypes/directory-2-preview(/.*)?` (connect-src adds only `tiles.openfreemap.org`, `geolocation=(self)`); the site-wide rule excludes that path, and `/team` is untouched. Every other path sends headers identical to main and matches exactly one rule. NOTE: this is a change to production configuration if merged; merging needs founder approval. Real Vercel behaviour is not tested (previews are protected); the tests emulate the rules.
- Location: user-initiated only, one request after a click, never watched, distances computed in the page, coordinate in no request/URL/storage/map marker; refusal falls back to city or ZIP. Tests use a synthetic coordinate only.
- Basemap: opt-in OpenFreeMap with attribution. Real tile loading tested under the real route headers (Chromium, WebKit); refusal, offline and offline-then-retry fall back to the plain map. Found and fixed: a failed library load was cached forever, so Retry could not work after going offline (`map.js`).
- Under the old site-wide header the tile host was blocked (CSP), so the detailed basemap could not have worked on a deployed preview.
- Launch layout: `launch.html` (built by `build.cjs`) has no prototype bar or wording, stays noindex, keeps approximate / entrance-unverified / not-checked-by-a-person warnings, navigation off. Found and fixed: the approximate note was hidden on phones.
- CI: new `map-preview-webkit.yml` (fails if WebKit or any group is missing); Firefox and Chromium workflows run the new `test-t087.cjs`. Making WebKit a REQUIRED check is a branch-protection setting that is not changed here.
- Unchanged: the 141 production listings, the 19 preview pins, held records, emergency routing, privacy page, `resource-engine.js`. No pin promoted or authorized.
- CI at 6ccf539: Public site (Chromium, real tiles) and WebKit workflows passed; Firefox failed group 4 because headless Firefox on the runner had no WebGL, so MapLibre fell back before any tile request (no CSP violation, no outside request). The test now detects WebGL: where it is missing, real-tile loading is reported as NOT TESTED on that engine (opt-in, refusal and offline fallbacks still run), and the Chromium and WebKit runs set REQUIRE_REAL_TILES=1 so they cannot skip it. Firefox launches with WebGL force-enabled preferences; if it still has no WebGL in CI, real tiles stay untested on Firefox and that is recorded.

## Release-candidate QA round (draft PR #18; automated evidence, no human verification)
- Reproduced then fixed: stale device location after typing a place; emergency guide omitting verified outside-area listings; outside pins described as plain "results on the map"; "reviewed map position" wording; blank/dead page when the directory data fails to load (now loading message, recovery panel, Emergency fallback). Not reproduced (guard tests added): duplicate listeners on basemap switching; inconsistent initial Map/List state.
- New: `test-rc.cjs` (8 groups), `check-deployed.cjs` (tests a deployed preview with the owner's bypass; reports BLOCKED otherwise), `RELEASE-CANDIDATE.md` (defects, evidence, rollback, engineering vs geographic readiness), screenshots in `shots/rc/` (desktop and mobile).
- Could not do: test the protected Vercel deployment itself, real devices, screen readers. Geographic readiness remains HOLD.
- QA closure round: one more reproducible defect found and fixed (clusters could not be opened on 375x667 and smaller phones; `map.js` fit margins now scale to the visible strip; covered by `test-rc` group 7). Consolidated founder package: `prototypes/directory-2-preview/FOUNDER-APPROVAL-PACKAGE.md` (requirements classified PASS / NOT TESTED / HUMAN REQUIRED, release integrity, privacy evidence, proposed route and privacy wording, stacked-PR merge sequence, deployment and rollback, decisions). Status: READY_FOR_REVIEW, not approved; geographic readiness HOLD; production NO-GO.
