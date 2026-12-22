# Coordinate import workflow (independently verified public locations)

Purpose: add a map position to a published listing only when an independent reviewer has confirmed that the organization itself publishes that street address, and has recorded where the coordinates came from. Everything else stays list-only.

## Steps
1. Reviewer fills the CSV (`node scripts/directory-geo-import.cjs --template`): id, lat, lon, precision (rooftop | address | street), method (official_site_map | official_address_geocoded | field_verified), address_source_url (https, on the listing's own website, except for field_verified), geocoder (needed for official_address_geocoded), public_address_confirmed = yes, facility_not_residence = yes for foster-based listings, reviewer, reviewer_type (human | ai_assistant), reviewed_on, notes.
2. Dry run: `node scripts/directory-geo-import.cjs coords.csv` lists each row as OK or HOLD with the reason. Nothing is written. Held rows go back to the reviewer; the rest continue.
3. Apply (after Arya approves the batch): `node scripts/directory-geo-import.cjs coords.csv --ledger <private file outside the repo> --write`. Only the `geo` field `{lat, lon}` of accepted records changes (the tool verifies this before writing and runs the release gate on every record). Source, method, reviewer and date go to the private ledger, never to the public file.
4. The change then follows the normal release path (tests, PR, approval). It is separate from PR #16 and from any redesign merge.

## Refused automatically
Information-only listings; national, statewide, helpline and reporting-contact routes; listings without a city; a foster-based listing without a confirmed facility address; ZIP, city or centroid precision; coordinates outside the Texas Gulf Coast area or more than 35 miles from the listed city; fewer than 4 decimals; non-https or off-site address source; missing reviewer or an invalid, future or older-than-120-days review date; two listings within 25 m of each other; a different existing position (needs --replace after review).

## What this does not do
It does not geocode anything, call any service or decide that an address is public. Those are the reviewer's recorded findings. A position that is made up, guessed from a city or taken from a private address must never be entered.

Tests: `node tests/public-site/directory-geo-import.cjs` (7 checks). Preview data for the map demonstration (`geo-fixture.json`) is produced by this same tool from made-up rows by `make-fixture.cjs` and is marked synthetic.
