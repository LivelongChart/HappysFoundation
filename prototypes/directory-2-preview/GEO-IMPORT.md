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

## Review-batch converter and batch 1
`node scripts/directory-geo-convert-review.cjs <review.csv> --out <import.csv> [--log log.json]` converts a review file (columns `id,name,public_address,source_url,address_review,lat,lon,precision,method,census_matched_address,tiger_line_id,geocoder_url,reviewer,reviewer_type,reviewed_on,status,note,release_authorized`) into the import format. Only `CANDIDATE_STREET_LEVEL` rows with coordinates, precision `street` and method `official_address_geocoded` are converted; holds and anything else are listed and excluded. It never fills a missing confirmation. The importer gained `--report-json <file>` (accepted and held rows, for tests). Batch 1 results: `BATCH1-RESULTS.md`.

## Research versus publication (added after the independent review of b231cfa)
- **Research and dry run.** AI-assisted coordinate research, `directory-geo-convert-review.cjs` and a dry run of `directory-geo-import.cjs` remain available. They validate and report. A dry run prints `[research only, not authorized for publication: ...]` for every row that still lacks approval. Nothing is implied about publication.
- **Publication (`--write`).** Every row needs, in addition to the rules above: `release_authorized` = exactly `yes` (blank, `no`, `y`, `true`, `maybe` and `yes;no` are refused); `human_verified_by` (a named person, never an AI or automated reviewer); `human_verified_on` (a real date, not in the future, not before `reviewed_on`, not older than 120 days); and `facility_not_residence` = `yes` for foster, rescue, wildlife and TNR listings. `--replace` only relaxes the existing-position conflict rule; it cannot bypass any approval rule. Held rows change nothing.
- **Converter.** Carries `release_authorized` through unchanged (blank stays blank, it never sets `yes`), leaves `human_verified_by` and `human_verified_on` blank, and excludes malformed or contradictory rows (HOLD with `yes`, ambiguous approval, non-numeric coordinates, impossible or future review date). Conversion alone can never make a held row publishable.
- **Privacy.** The public file receives only `{lat, lon, precision, source, reviewed_on, navigation}`. Reviewer names, the human verifier, approval and notes go only to the private ledger outside the repository.
- **Engine.** `geoProblems` requires real numeric coordinates, own (not inherited) precision and source values, a real calendar date that is not in the future. `navigationAllowed` and `directionsUrl` require a complete valid geo with `navigation: true`, a non-street precision, a known source and a review no older than 120 days; any geo value that fails gets no directions link. Listings with no geo keep their address link. All 19 preview pins stay `navigation: false`.
- Tests: `tests/public-site/directory-geo-safety.cjs` (10 groups).
