/* node prototypes/directory-2-preview/build.cjs -> index.html (review layout with the prototype bar) and launch.html (the same page without prototype chrome; still noindex, still approximate-only),
   and the PRODUCTION route: animal-resources/map/index.html (served at /animal-resources/map) plus the rest of animal-resources/map/ (byte-identical copies of app.js, map.js, places.js, preview.css, geo-reference.json, the vendored MapLibre, and an EMPTY pins.json).
   The candidate pins (geo-batch1.json) are never copied: they stay in this folder, which .vercelignore keeps out of every deployment. tests check that the committed production files equal this script's output. */
const fs = require('fs'), path = require('path');
const page = launch => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${launch ? 'Animal resources map' : 'Directory 2.0 preview · map first'}</title><link rel="stylesheet" href="preview.css"></head><body${launch ? ' data-layout="launch"' : ''}>
${launch ? '' : `<div class="proto-bar"><b>Directory 2.0 preview</b> <span class="hide-sm">local only, not published · </span><a href="?map=plain">Plain background only</a> <a href="../directory-2/index.html">Original prototypes</a></div>`}
<noscript><p class="nojs"><strong>This map needs JavaScript,</strong> which is turned off or blocked in this browser. The animal resources directory works without it: <a href="../../animal-resources.html">open the animal resources directory</a>.</p></noscript>
<div class="app" data-variant="b"><main class="stage">
<div data-hook="map"></div>
<div class="topcluster"><div class="searchcard"><div class="sc-head"><a class="brand" href="../../index.html"><i></i>Happy’s Foundation</a><small>Animal resources</small></div>
<form data-hook="searchform" class="searchbar" role="search" aria-label="Search the animal resource directory">
  <div class="field"><label for="b-q">Search</label><input id="b-q" data-hook="search" type="search" placeholder="Try “dog hit by car” or “low-cost spay and neuter”" autocomplete="off" enterkeyhint="search"></div>
  <div class="field"><label for="b-loc">Where</label><input id="b-loc" data-hook="loc" type="text" placeholder="City, ZIP or address" autocomplete="off"></div>
  <button type="button" class="btn-loc" data-hook="useloc" aria-label="Use my location"><span aria-hidden="true">◎</span><span class="lbl"> Use my location</span></button>
  <button class="btn-primary" type="submit">Search</button>
</form><p class="locmsg" data-hook="locmsg" aria-live="polite"></p>
<div class="chiprow"><div class="chips" data-hook="chips" role="group" aria-label="Service categories"></div><button type="button" class="advbtn" data-hook="advbtn" aria-expanded="false" aria-controls="b-adv">Filters <b></b></button></div><div class="adv" id="b-adv" data-hook="adv" hidden></div></div>
<div class="tc-actions"><button type="button" class="cardtoggle" data-hook="cardtoggle" aria-expanded="true">Hide search</button><button type="button" class="btn-em" data-hook="emergency" aria-haspopup="dialog">Emergency<span> help</span></button></div></div>
<section class="panel" aria-label="Results"><div class="panel-head"><button type="button" class="sheet-h" data-hook="sheetbtn" aria-label="Expand or collapse results" aria-expanded="true"></button>
<div class="ph-row"><div class="ph-text"><p class="count" data-hook="count" hidden></p><p class="maptext" data-hook="maptext"></p><p class="geonote" data-hook="geonote"></p><p class="mapnote" data-hook="mapnote" role="status" hidden></p></div><div class="view-toggle" role="group" aria-label="View"><button type="button" data-viewbtn="list" aria-pressed="false">List</button><button type="button" data-viewbtn="map" aria-pressed="true">Map</button></div></div></div>
<div class="panel-body"><div class="basemap" data-hook="basemap" role="region" aria-label="Map basemap" aria-live="polite"></div><div class="status" data-hook="status" role="status" hidden></div><div data-hook="list"></div><p class="privfoot" data-hook="privfoot"></p></div></section>
<aside class="detail" data-hook="detail" aria-label="Listing details"></aside></main>
<dialog class="em" data-hook="emdialog" aria-labelledby="em-title"><div class="em-wrap"><div class="em-head"><strong>Emergency help</strong><button type="button" data-em-close>Close</button></div><div class="em-body" data-em-body></div></div></dialog></div>
<script src="../../resource-engine.js"></script><script src="places.js"></script><script src="map.js"></script><script src="app.js"></script></body></html>`;
fs.writeFileSync(path.join(__dirname, 'index.html'), page(false)); fs.writeFileSync(path.join(__dirname, 'launch.html'), page(true));
/* ---- production route ---- */
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'animal-resources', 'map'), M = '/animal-resources/map/';
const prod = page(true).replace('<body data-layout="launch">', '<body data-layout="launch" data-pins="authorized" data-static-dir="/animal-resources" data-data-url="/data/resource-directory.json" data-pins-url="' + M + 'pins.json" data-ref-url="' + M + 'geo-reference.json" data-privacy-url="/privacy">')
  .split('href="../../animal-resources.html"').join('href="/animal-resources"').split('href="../../index.html"').join('href="/"').replace('href="preview.css"', 'href="' + M + 'preview.css"').replace('src="../../resource-engine.js"', 'src="/resource-engine.js"')
  .replace('src="places.js"', 'src="' + M + 'places.js"').replace('src="map.js"', 'src="' + M + 'map.js"').replace('src="app.js"', 'src="' + M + 'app.js"');
if (/(?:src|href)="\.\.?\//.test(prod) || /(?:src|href)="(?!\/|https?:|#|\?)/.test(prod)) throw new Error('a relative path is left in the production page');
if (!/data-pins="authorized"/.test(prod)) throw new Error('the production page must require authorized pins');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, 'vendor', 'maplibre-gl'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), prod);
for (const f of ['app.js', 'map.js', 'places.js', 'preview.css', 'geo-reference.json']) fs.copyFileSync(path.join(__dirname, f), path.join(OUT, f));
for (const f of fs.readdirSync(path.join(__dirname, 'vendor', 'maplibre-gl'))) fs.copyFileSync(path.join(__dirname, 'vendor', 'maplibre-gl', f), path.join(OUT, 'vendor', 'maplibre-gl', f));
fs.writeFileSync(path.join(OUT, 'pins.json'), JSON.stringify({ meta: { what: 'No map positions are released. This file is intentionally empty. The page draws a pin only if release_authorized below is "yes", so the candidate pins can never appear by accident. Candidate positions are kept out of the website folder for independent review only.', release_authorized: 'no', pins: 0 }, geo: {} }, null, 2) + '\n');
console.log('built (review, launch, production route)');
