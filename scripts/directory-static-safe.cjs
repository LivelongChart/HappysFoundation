#!/usr/bin/env node
/* Alias of directory-static-fallback.cjs. Regenerates the no-JavaScript list in animal-resources.html from data/resource-directory.json: exactly one article per record, deterministic, safe for every gated record.
   Same result as directory-static-safe.cjs (both call scripts/directory-static-lib.cjs). node scripts/directory-static-fallback.cjs [--check] [--file f] [--data d] */
require('./directory-static-lib.cjs').cli(process.argv.slice(2), 'static fallback');
