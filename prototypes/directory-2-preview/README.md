# Directory 2.0 preview (map first, Prototype B developed)

Local only. Not published, not part of PR #16, not for merge. Run `python3 scripts/serve-local.py --host 127.0.0.1 --port 4195`, open `/prototypes/directory-2-preview/index.html`. Original three prototypes remain in `../directory-2/`.

## Kept from the approved design
Ten listings then "Show 10 more"; no count text on unfiltered All; list/map switching; compact chips plus expandable Filters; natural-language search with autocomplete and suggested queries (directory information only); one location field and optional Use my location (in memory only); emergency chip, prominent Emergency help button and guided dialog; the unchanged search engine, so every safety, species, jurisdiction, expiry and verification rule applies.

## Refined
- Desktop: one search card with the brand, floating results panel sized to the card, detail panel, map padding so pins and clusters are never hidden under panels, controls and attribution clear of the panel.
- Mobile: compact two-row search, icon-only location button, bottom sheet (peek, half, full) with the List/Map switch always visible, detail card, panel-aware map fit.
- List view: an ordinary page column with the search on top and the map removed from keyboard and assistive tech.
- Verified vs demonstration positions: pins come only from a published `geo`; demonstration positions (dashed rings) appear only in demo mode, never for information-only listings; "Only listings that have a map location" filter; a clear message and a "Show the list" button when nothing is mapped.
- Escape closes the detail and returns focus to the listing.

## Modes (URL parameters)
`?demo=0` verified positions only (today: none are published, so the map says so and the list holds everything); `?geo=fixture&demo=0` synthetic verified fixture produced by the import workflow (8 test positions, not real); `?view=list`, `?mapped=1`, `?q=`, `?loc=`, `?cat=`, `?animal=`.

## Also delivered
`../../scripts/directory-geo-import.cjs` (+ `GEO-IMPORT.md`, test `tests/public-site/directory-geo-import.cjs`); `MAPPING-GEOCODING.md`; `test.cjs` (13 checks); `shots/` (desktop and mobile).

## Not done
No real basemap (MapLibre needs approval to add), no real coordinates, no address geocoding, no screen-reader or contrast audit, no Firefox, no real-device touch testing.
