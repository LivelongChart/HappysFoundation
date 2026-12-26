# Privacy wording for the animal resources map (D-058 text IMPLEMENTED in the release candidate only; not live)

Status update (continuation of PR #19): the founders' approved D-058 text is now in `privacy.html` on the release candidate branch (verbatim, plus one exception clause on the existing sentence); production is unchanged until the release candidate is merged, and attorney question Q22a (HQ-LEG-006) and Arya's separate yes still govern publication. `tests/public-site/privacy-wording.cjs` checks it. The older proposed text below is superseded by D-058 and kept only for the record. Original status: proposal only. Nothing below is published, and nothing here is legal advice or a claim of legal compliance. A person with the authority to approve privacy terms should review it, and ideally someone with legal training. The wording is written to match what the page demonstrably does today; if the behaviour changes, the wording must change with it.

## What the map actually does (each line is covered by an automated test in the release candidate). Correction recorded 2026-12-24: an earlier draft said location sorts results; the code does not sort by distance (Claude Cloud found the same inaccuracy in the earlier text; the founders' own approved corrected phrase in HQ decisions D-054 to D-060 governs if it differs)
1. By default it draws pins on a plain background and contacts no other service. No cookies, no local or session storage.
2. "Load detailed basemap" is a button. Only after it is pressed does the browser request map tiles from OpenFreeMap (`tiles.openfreemap.org`). OpenFreeMap can therefore see the visitor's IP address, the browser's usual request headers, and which map tiles (so, roughly which area and zoom) are requested. The site does not receive that, and does not send it anything about the visitor.
3. "Use my location" is a button. It asks the browser for the device's position only after it is pressed. The position is used inside the page only to show an approximate straight-line distance to a mapped listing (it does not sort or filter the results). It is not sent to this site or any other service, not written to the address bar, not stored, and not used to move the map.
4. The map shows only approximate street-level positions for a few listings. They come from an address lookup (US Census), not a site visit, and have not been checked by a person. They are not entrances and must not be used for navigation. At release as proposed, no positions are published at all (see below).

## Proposed text (to place in the directory section of the privacy page)

**Animal resources map**

The animal resources map is optional. By default it shows listings on a plain background and does not contact any other service. It does not use cookies and does not store anything on your device.

If you choose "Load detailed basemap", your browser asks OpenFreeMap (openfreemap.org) for map tiles. OpenFreeMap can see your IP address and which area of the map you are viewing. Happy's Foundation does not receive that information.

If you choose "Use my location", your device shares its position with this page only to show an approximate straight-line distance to a mapped listing. Your position is not sent to us or to anyone else, is not saved, and is not put in the web address.

Map positions, where shown, are approximate and have not been checked by a person. Do not use them to find an entrance. In an emergency, call a veterinarian or emergency number directly. Every listing is also available in the list and in the animal resources directory without the map.

## Words to avoid (they would claim more than the tests show)
"secure", "compliant", "anonymous", "verified location", "exact", "guaranteed", "tax-deductible", "dispatch", "placement". Do not say OpenFreeMap "does not log": that is their statement to make, not ours; say what the page sends them.

## Items the founder decides (kept with the other decisions in FOUNDER-APPROVAL-PACKAGE.md)
- Whether to name OpenFreeMap (recommended: yes, it is a third party that sees the IP address).
- Whether to link to OpenFreeMap's own privacy terms (not reviewed by me; I did not research their policy).
- Whether this text goes live together with the map or the map stays unlinked until it does (the release candidate keeps the page `noindex`, unlinked from navigation and out of the sitemap, so it can be deployed without being promoted).
