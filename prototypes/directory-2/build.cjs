/* Generates a.html, b.html, c.html from shared fragments. Run: node prototypes/directory-2/build.cjs */
const fs = require('fs'), path = require('path');
const form = v => `<form data-hook="searchform" class="searchbar" role="search" aria-label="Search the animal resource directory">
  <div class="field"><label for="${v}-q">Search</label><input id="${v}-q" data-hook="search" type="search" placeholder="Try “dog hit by car” or “low-cost spay and neuter”" autocomplete="off" enterkeyhint="search"></div>
  <div class="field"><label for="${v}-loc">Where</label><input id="${v}-loc" data-hook="loc" type="text" placeholder="City, ZIP or address" autocomplete="off"></div>
  <button type="button" class="btn-loc" data-hook="useloc"><span aria-hidden="true">◎</span> Use my location</button>
  <button class="btn-primary" type="submit">Search</button>
</form><p class="locmsg" data-hook="locmsg" aria-live="polite"></p>`;
const chips = v => `<div class="chiprow"><div class="chips" data-hook="chips" role="group" aria-label="Service categories"></div><button type="button" class="advbtn" data-hook="advbtn" aria-expanded="false" aria-controls="${v}-adv">Filters <b></b></button></div><div class="adv" id="${v}-adv" data-hook="adv" hidden></div>`;
const emBtn = `<button type="button" class="btn-em" data-hook="emergency" aria-haspopup="dialog">Emergency<span> help</span></button>`;
const dlg = `<dialog class="em" data-hook="emdialog" aria-labelledby="em-title"><div class="em-wrap"><div class="em-head"><strong>Emergency help</strong><button type="button" data-em-close>Close</button></div><div class="em-body" data-em-body></div></div></dialog>`;
const legend = `<div class="legend" aria-hidden="true"><span class="l-e">E Emergency hospital</span><span class="l-u">U Urgent care</span><span class="l-p">P Poison</span><span class="l-w">W Wildlife</span><span class="l-r">R Reporting</span><span>Other</span></div>`;
const bar = (n, name) => `<div class="proto-bar"><b>Prototype ${n}</b> ${name} · <span class="hide-sm">local only, not published · map pins are demonstration data ·</span> <a href="index.html">All prototypes</a> <a href="a.html">A</a> <a href="b.html">B</a> <a href="c.html">C</a></div>`;
const head = (t, css) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${t}</title><link rel="stylesheet" href="proto.css"></head>`;
const tail = `<script src="../../resource-engine.js"></script><script src="demo-geo.js"></script><script src="map.js"></script><script src="app.js"></script></body></html>`;
const A = `${head('Directory 2.0 · Prototype A · Split view')}<body><div data-variant="a" class="app">${bar('A', 'Split-view discovery')}
<header class="hdr"><a class="brand" href="../../index.html"><i></i>Happy’s Foundation</a>${emBtn}</header>
<div class="tools">${form('a')}${chips('a')}</div>
<main class="split"><section class="pane-list" aria-label="Results"><p class="count" data-hook="count" hidden></p><div class="status" data-hook="status" role="status" hidden></div><div data-hook="list"></div></section>
<section class="pane-map" aria-label="Map"><div data-hook="map"></div><p class="maptext" data-hook="maptext"></p>${legend}</section></main>
<div class="vt"><div class="view-toggle" role="group" aria-label="View"><button type="button" data-viewbtn="list" aria-pressed="true">List</button><button type="button" data-viewbtn="map" aria-pressed="false">Map</button></div></div>${dlg}</div>${tail}`;
const B = `${head('Directory 2.0 · Prototype B · Map first')}<body>${bar('B', 'Map-first discovery')}<div data-variant="b" class="app"><main class="stage">
<div data-hook="map"></div>
<div class="float-top"><div class="searchcard">${form('b')}<div class="chipsrow">${chips('b')}</div></div>${emBtn}</div>
<section class="panel" aria-label="Results"><div class="panel-head"><div><p class="count" style="margin:0" data-hook="count" hidden></p><p class="maptext" style="margin:0" data-hook="maptext"></p></div><button type="button" class="sheet-h" data-hook="sheetbtn" aria-label="Expand or collapse results" aria-expanded="true"></button></div>
<div class="panel-body"><div class="status" data-hook="status" role="status" hidden></div><div data-hook="list"></div></div></section>
<aside class="detail" data-hook="detail" aria-label="Listing details"></aside></main>${dlg}</div>${tail}`;
const C = `${head('Directory 2.0 · Prototype C · Search first')}<body>${bar('C', 'Search-first discovery')}<div data-variant="c" class="app">
<header class="hdr"><a class="brand" href="../../index.html"><i></i>Happy’s Foundation</a>${emBtn}</header>
<section class="hero"><h1>Find animal help in Greater Houston</h1><p class="lead">Search reviewed listings by service, animal and place. Information-only listings are marked and never presented as emergency routes.</p>
<div class="searchbox">${form('c')}${chips('c')}</div></section>
<main class="wrap"><div class="bar"><div><p class="count" data-hook="count" style="margin:0" hidden></p></div><div class="view-toggle" role="group" aria-label="View"><button type="button" data-viewbtn="list" aria-pressed="true">List</button><button type="button" data-viewbtn="map" aria-pressed="false">Map</button></div></div>
<div class="status" data-hook="status" role="status" hidden></div>
<div class="mapblock"><div data-hook="map"></div><p class="maptext" data-hook="maptext"></p>${legend}</div>
<div data-hook="list"></div></main>${dlg}</div>${tail}`;
const dir = __dirname; fs.writeFileSync(path.join(dir, 'a.html'), A); fs.writeFileSync(path.join(dir, 'b.html'), B); fs.writeFileSync(path.join(dir, 'c.html'), C); console.log('built');
