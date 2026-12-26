# Geographic review batch 1: conversion and dry-run results

Source: `Directory2-Geo-Review-Batch1.csv` (28 rows, reviewer "ChatGPT (AI)", `ai_assistant`, reviewed 2026-12-22, every row `release_authorized = no`). Copy kept as `batch1-review.csv` (Drive escape characters removed, nothing else changed).

## Steps
1. **Independent reproduction (extra check, not part of the file):** each of the 22 candidates' Census Geocoder URL was queried again today. 22 of 22 returned the same matched address, TIGER line id and coordinates (to 6 decimals). This shows the file is internally consistent and reproducible; it does not show the address belongs to the organization or that the point is on the building.
2. **Conversion:** `node scripts/directory-geo-convert-review.cjs batch1-review.csv --out batch1-import.csv`. 22 candidates converted (status CANDIDATE_STREET_LEVEL, precision street, method official_address_geocoded). 6 HOLD rows excluded: Animal ER of Northwest Houston, Animal Hospital and Emergency Clinic of Conroe, VEG Katy (all "Census no match"), BluePearl Katy (relocation concern), City of Katy Animal Control (indexed only, direct access failed, police mailing address to distinguish), UrgentVet Kingwood (Census no match). Nothing is guessed or filled in for them.
3. **Dry run:** `node scripts/directory-geo-import.cjs batch1-import.csv` (no `--write`): **21 accepted, 1 held**, nothing written.
   - Held: `GH-barc-animal-shelter-adoptions-city-of-houston-L1` (Houston BARC) is tagged as a foster-based listing; the import rules require a reviewer confirmation `facility_not_residence=yes`. The review file does not contain one, so the tool holds it. A reviewer can confirm it and the row will pass; it is not displayed meanwhile.
   - All 21 accepted rows passed: id exists, not information-only, not statewide/helpline/reporting, record has a city, official address page on the record's own website host, public address confirmed, reviewer fields present and not stale, 4+ decimals, inside the Texas Gulf Coast box, within 35 miles of the listed city, no two listings within 25 m.
4. **Preview overlay:** `geo-batch1.json` holds exactly the 21 accepted rows (test enforces equality with the dry-run report). The directory file is byte-identical before and after.

## Accepted (21)
Spring (BluePearl), Magnolia (Emergency Pet Care of Texas), Houston (Gulf Coast Veterinary Specialists, Sunset, VEG Houston, VERGI, VCA Southeast, East End Urgent Care), Pearland, Sugar Land (SLVS, VEG), Friendswood (VEG Baybrook), Waller (Waller Equine), Willis, League City, Baytown, Rosenberg, Webster (UrgentVet Clear Lake), Cypress (UrgentVet), Katy (UrgentVet), The Woodlands (UrgentVet).

## What this does and does not establish
Census TIGER address-range interpolation puts a point along the street segment in proportion to the street number. It can be tens of metres off and can land on the wrong side of the road or a neighbouring parcel. The preview therefore says "approximate street-level position" everywhere and never "rooftop", "exact" or "entrance". The reviewer is an AI assistant working from public pages; the published directory's public schema has no precision or provenance field, so these coordinates must not be published until a separate reviewed release decides how to show precision.
