# Human testing environment for the animal resources map (for Gabe's real-device and screen-reader acceptance test)

Status: prepared by Claude Code (engineering). **No human has run this yet.** Nothing here is approved, published or verified by a person. Passing it does not authorize a launch or any pin. It adds to, and where noted replaces, the expected results in Claude Cloud's script `T-090` (which was written against the older PR #18 and `/prototypes/.../launch`).

## Why two test sites
The release candidate (PR #19) deliberately ships **no pins** (`pins.json` is empty), so on it the map shows no positions, the location button is off and explains why. That is correct, but it cannot show a populated map. Showing the 19 real candidate pins to testers would publish unverified coordinates, so they stay out of every deployment. The populated behaviour is therefore tested on a second, clearly labelled **synthetic** site.

| | Site A: the release candidate | Site B: synthetic populated map |
|---|---|---|
| What it is | PR #19 at its final commit (the exact SHA is in the PR and the HQ handoff) | A separate test branch, never merged, never a pull request: the release candidate's final commit plus **one changed file**, `animal-resources/map/pins.json` |
| Route | `/animal-resources/map` | `/animal-resources/map` (same route, same headers, same code) |
| Pins | none | 19 made-up positions on the 19 candidate listings |
| Labelled how | nothing to label | tab title starts `SYNTHETIC TEST DATA`, dashed purple frame, map note starts `SYNTHETIC TEST DATA: every position on this map is made up`, every pin's name and every listing says `SYNTHETIC TEST POSITION (made up, not a real location)` |
| Real positions anywhere | no | no: positions come from the list index, are never an address, and sit at least 600 m from every candidate coordinate (`make-synthetic-pins.cjs`, checked by `tests/public-site/synthetic-fixture.cjs`) |
| Protected | yes, Vercel deployment protection, unchanged | yes, same protection, unchanged |

How Site B was kept safe: the pin file declares `"synthetic": true`; the release candidate and `main` contain no such file (a test fails if any deployable file carries the synthetic markers); `.vercelignore` keeps `/prototypes/` (the generator) out of every deployment; the branch name starts `test/` and carries a message saying it is never to be merged. The authorization gate still applies to it: the same file with `release_authorized` other than `"yes"` draws nothing (tested).

## Steps that need Arya (I did not do them and cannot)
1. **Access.** Both sites sit behind Vercel deployment protection. Arya (or whoever administers the Vercel account) must give Gabe access in whatever way they choose (for example a Vercel share link or team access). I did not create any link, credential or permission, and did not change protection. Gabe must use the same phone browser throughout, because access is remembered per browser. Gabe should not try another way in.
2. **Which commit.** Tell Gabe the exact SHAs to test (final report and PR description). If either changes, results do not carry over.
3. **After testing.** Ask for the test branch and its preview deployment to be removed (Arya or whoever has Vercel and repository rights; I will not delete anything without approval). Until then the synthetic preview exists, protected.
4. **Decision on results.** Whether any STOP result blocks the launch is Arya's decision.

## Rules for the tester (unchanged from T-090, repeated because they matter)
- Do not call anyone. Do not tap the black Call buttons; if a call screen opens, cancel.
- Do not press the side or power button repeatedly (emergency-call shortcut on many phones).
- A real emergency: stop and get help the usual way.
- On Site B the positions are fake. **Distances will not look right** (they are measured from where you really are to made-up positions). That is expected. Check that a distance appears, is labelled approximate, and that nothing is reordered; do not judge the number. Crop screenshots so your own location is not visible.
- The list does **not** sort by distance in this version, and the privacy text says "to show distances in the list". Reporting "not nearest first" is not a fault.

## What to test where
Use the step numbers of script T-090. "New" means a behaviour added after that script was written.

| T-090 step | Site | What should happen now |
|---|---|---|
| 1.1-1.7 list, search, filters, thumbs | A | As written, but the address is `/animal-resources/map`, there is no prototype bar, and the results say `(none on the map)` because there are no pins. |
| 2.1-2.7 plain map and sheet | B | Plain background, round pins and numbered circles, dashed purple frame. 2.4: "approximate street location" appears together with the `SYNTHETIC TEST POSITION` line. New: the **Hide search** button (small phones) folds the search card; **Show search** brings it back and your typed search is still there. |
| 3.1-3.7 street map consent | A or B | 3.1: the text now reads "…your browser requests the map from OpenFreeMap (tiles.openfreemap.org), which can see your IP address, browser type and the area you are viewing, including a city or ZIP you searched" and has a **Privacy notice** link (opens a new tab). 3.2-3.3 failure and retry as written. 3.4-3.5 need pins: Site B. |
| 4.1 nothing asks by itself | A and B | The phone never asks for location on load, search or view switch. |
| 4.2-4.9 location | **B for the populated parts**, A for the zero-pin part | **Site A** (no pins): the location button looks dashed and its name says it is unavailable; pressing it shows "Distances are not available because no listing has a map position yet… Your browser was not asked for your location." and the phone must **not** show a permission prompt (this is the zero-pin test). **Site B**: pressing it makes the phone ask; refuse (message says to enter a city or ZIP, search still works); then allow (message says your location is used in this tab only, **does not change the order of results**, and how many results have a distance, for example "Distances are shown for 3 of 10 results"). Open More details on a mapped card: a Distance line, labelled approximate. Switching to Map must not draw your position or move the map. Typing a city must drop "Near me". |
| 5.1-5.10 emergency guide | A and B | As written. New: when no pins exist (Site A) the guide's location step has no "Use my location" button and says why; on Site B it is there and never asks by itself. The emergency list must be in the same order with or without a location. |
| 6.1-6.6 small screens | B | New expectations: after tapping a numbered circle and then a pin, the pin must stay in the clear part of the map (not under the search card, not under the details card); the zoom buttons sit in a row beside the results sheet; **Hide search** gives the map more room; on a phone held sideways the list and details move to a column on the left and the map is on the right. |
| 7.1-7.11 screen reader | B (A for the rest) | New: expanding a numbered circle is announced ("Zoomed in on 4 listings. The map now shows 2 pins and 1 group to zoom in on."); selecting a pin announces "Selected" and the name; while a pin's details are open the results sheet behind them is not reachable by swiping (it is inert), and **Close details** brings it back; **Hide search** / **Show search** state and announcement. Pins are read as "<name> (SYNTHETIC test position, not a real location · approximate · entrance unverified)". |
| 8.1-8.5 real address | A | The route is the real one now, so run Part 8 here. 8.5: the privacy page (`/privacy`) must contain, under "Animal resources search", the approved paragraph (D-058). |

## Device checklist
- **iPhone Safari**: Site A: 1.x, 3.1-3.3, 4.1, 4.2 (zero-pin), 5.x, 8.x. Site B: 2.x, 3.4-3.6, 4.1-4.9, 6.x, 7.x with VoiceOver. Settings: Location Services must be on for Safari to test the prompt; use Safari's website settings to reset the permission between refuse and allow.
- **Android Chrome**: the same list with TalkBack. Reset the site permission in Chrome's site settings between refuse and allow.
- **VoiceOver / TalkBack**: set up the shortcut to turn them off before starting (see T-090 Part 7). One phone is the minimum; mark the other **Could not test**.
- **Small screen**: use the smallest phone available; otherwise enlarge the display (T-090 Part 6). Also turn the phone sideways.
- **Location approval and denial**: refuse first, then allow, on each phone (4.2-4.5).
- **Detailed map consent**: 3.1-3.7. Test airplane mode for the failure and recovery.
- **Emergency searches**: 5.2-5.6 on both sites; never tap Call.
- **Cluster expansion**: Site B, plain and detailed map, by touch; with VoiceOver/TalkBack, by double-tap.

## What the automated tests already cover (so you can spend your time elsewhere)
Real-input cluster expansion by touch and keyboard at 12 viewports incl. landscape, selected pins fully visible and uncovered, controls and Emergency reachable, no horizontal overflow, 200% and 400% zoom emulation, location states, privacy statements against network requests. These run in desktop engines with emulated touch and viewports. **They are not real devices and not screen readers**; that is exactly what your test adds.

## Recording
Use T-090's result boxes. Write the site (A or B) and the commit shown on the page's deployment. A **Could not test** on a STOP step stays open.
