/* Directory 2.0 map layer.
   Adapter contract used by app.js: setPins([{id, lat, lon, label, group, precision}]), fit(pins?), select(id, pan), hover(id),
   setPlace({lat, lon}|null), draw(), zoomBy(n); properties pad {t,r,b,l}, sel, onFit.
   Two implementations behind createMap():
   - GlMap: MapLibre GL JS (vendored, loaded on demand) with the OpenFreeMap "positron" style. Pins are accessible DOM buttons drawn over the canvas.
   - MiniMap: dependency-free fallback on a plain grid, used automatically when the library, WebGL or the basemap style cannot load. Pins keep working.
   No tile or style request is made until the visitor explicitly asks for the detailed basemap (createMap with forceFallback false). The device location is never given to the map layer. */
(function (root) {
  var STYLE = 'https://tiles.openfreemap.org/styles/positron', STYLE_TIMEOUT = 10000;
  function mx(lon, z) { return (lon + 180) / 360 * 256 * Math.pow(2, z); }
  function my(lat, z) { var s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * Math.pow(2, z); }
  function ilon(x, z) { return x / (256 * Math.pow(2, z)) * 360 - 180; }
  function ilat(y, z) { var n = Math.PI - 2 * Math.PI * y / (256 * Math.pow(2, z)); return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); }
  var GLYPH = { emergency: 'E', urgent: 'U', poison: 'P', wildlife: 'W', reporting: 'R', other: '' };
  var PREC = { street: 'approximate street location · entrance unverified', synthetic: 'SYNTHETIC test position, not a real location · approximate · entrance unverified' };
  function reduced() { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  /* Shared marker layer: clustering on screen distance, selection, hover, user and searched-place dots. Needs xy(lat, lon), size(), level(), atMax(), zoomTo(pins). */
  var Pins = {
    drawPins: function () {
      var s = this.size(), me = this, R = 30, cells = {}, out = [], af = document.activeElement, keep = af && af.dataset && af.dataset.k && this.layer.contains(af) ? af.dataset.k : null; this.layer.textContent = ''; /* a redraw rebuilds every button: hand keyboard focus to the rebuilt one so it is not lost mid-use */
      this.pins.forEach(function (p) { var q = me.xy(p.lat, p.lon); if (q.x < -30 || q.y < -30 || q.x > s.w + 30 || q.y > s.h + 30) return; var k = Math.floor(q.x / R) + ',' + Math.floor(q.y / R); if (p.id === me.sel || p.id === me.hov) { out.push({ one: p, x: q.x, y: q.y }); return; } (cells[k] = cells[k] || []).push({ p: p, x: q.x, y: q.y }); });
      Object.keys(cells).forEach(function (k) { var a = cells[k]; if (a.length === 1 || me.atMax()) a.forEach(function (i) { out.push({ one: i.p, x: i.x, y: i.y }); }); else { var cx = 0, cy = 0; a.forEach(function (i) { cx += i.x; cy += i.y; }); out.push({ many: a.map(function (i) { return i.p; }), x: cx / a.length, y: cy / a.length }); } });
      out.forEach(function (o) {
        var b = document.createElement('button'); b.type = 'button'; b.style.left = o.x + 'px'; b.style.top = o.y + 'px';
        if (o.one) { var p = o.one; b.className = 'mm-pin mm-' + p.group + (p.id === me.sel ? ' mm-sel' : '') + (p.id === me.hov ? ' mm-hov' : ''); b.dataset.pin = p.id; b.textContent = GLYPH[p.group] || ''; b.setAttribute('aria-label', p.label + ' (' + (PREC[p.precision] || 'location') + ')'); b.setAttribute('aria-pressed', String(p.id === me.sel)); b.addEventListener('click', function (e) { e.stopPropagation(); me.sel = p.id; me.draw(); me.onSelect(p.id, 'map'); }); b.addEventListener('pointerenter', function () { me.onHover(p.id); }); b.addEventListener('pointerleave', function () { me.onHover(null); }); }
        else { b.className = 'mm-cluster'; b.textContent = o.many.length; b.setAttribute('aria-label', o.many.length + ' listings here, zoom in'); b.addEventListener('click', function (e) { e.stopPropagation(); var n = o.many.length; me.zoomTo(o.many); if (me.o.onCluster) me.o.onCluster(n, me); }); }
        if (o.one) { b.dataset.k = 'p' + o.one.id; b._ll = { lat: o.one.lat, lon: o.one.lon }; } else { var sl = 0, sn = 0; o.many.forEach(function (q) { sl += q.lat; sn += q.lon; }); b._ll = { lat: sl / o.many.length, lon: sn / o.many.length }; b.dataset.k = 'c' + o.many.length + ':' + b._ll.lat.toFixed(4) + ',' + b._ll.lon.toFixed(4); }
        me.layer.appendChild(b);
      });
      function dot(ll, cls, label) { if (!ll) return; var u = me.xy(ll.lat, ll.lon), d = document.createElement('span'); d.className = cls; d.style.left = u.x + 'px'; d.style.top = u.y + 'px'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', label); me.layer.appendChild(d); }
      dot(this.place, 'mm-place', 'Centre of the place you searched (approximate)');
      if (keep) { var kb = this.layer.querySelector('[data-k="' + keep.replace(/"/g, '') + '"]'); if (kb && document.activeElement !== kb) kb.focus({ preventScroll: true }); }
    },
    hover: function (id) { this.hov = id; this.layer.querySelectorAll('[data-pin]').forEach(function (b) { b.classList.toggle('mm-hov', b.dataset.pin === id); }); },
    setPins: function (p) { this.pins = p; if (this.sel && !p.some(function (x) { return x.id === this.sel; }, this)) this.sel = null; this.draw(); },
    setPlace: function (ll) { this.place = ll; this.draw(); },
    controls: function () { var self = this, ctl = document.createElement('div'); ctl.className = 'mm-ctl'; ctl.innerHTML = '<button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">−</button><button type="button" data-fit aria-label="Show all mapped results">⤢</button>'; this.host.appendChild(ctl); ctl.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.hasAttribute('data-fit')) self.fit(); else self.zoomBy(+b.dataset.z); }); }
  };
  function init(self, host, o, cls) { self.host = host; self.o = o || {}; self.pins = []; self.pad = { t: 0, r: 0, b: 0, l: 0 }; self.sel = null; self.hov = null; self.place = null; self.onSelect = self.o.onSelect || function () {}; self.onHover = self.o.onHover || function () {}; self.destroy = self.destroy || function () { if (self.ro) self.ro.disconnect(); }; host.classList.add('mm', cls); host.setAttribute('role', 'region'); host.setAttribute('aria-label', 'Map of listings that have an approximate street-level position. The list holds every result; the map is optional.'); host.tabIndex = 0;
    /* keyboard focus must never land on a pin or group hidden under the search card, results sheet or controls: bring it into the free part of the map, then give focus back to the rebuilt button */
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Tab') self._tabAt = Date.now(); }, true);
    host.addEventListener('focusin', function (e) { var b = e.target && e.target.closest ? e.target.closest('button[data-k]') : null; if (!b || !b._ll || self._moving) return; if (!self._tabAt || Date.now() - self._tabAt > 400) return; /* only focus that arrived by the Tab key: not a press, not focus handed back after the map redraws */ /* only keyboard focus: a mouse or touch press must not rebuild the button under the finger */ var s = self.size(), P = self.pad, x = parseFloat(b.style.left), y = parseFloat(b.style.top); if (x >= P.l + 20 && x <= s.w - P.r - 20 && y >= P.t + 20 && y <= s.h - P.b - 20) return; var k = b.dataset.k; self._moving = true; try { if (self.ml) self.ml.jumpTo({ center: [b._ll.lon, b._ll.lat], padding: self.padding() }); else self.centerOn(b._ll.lat, b._ll.lon); self.draw(); var nb = self.layer.querySelector('[data-k="' + k.replace(/"/g, '') + '"]'); if (nb) nb.focus({ preventScroll: true }); } finally { self._moving = false; } }); }

  /* ---------- fallback: plain grid ---------- */
  function MiniMap(host, o) {
    var self = this; init(this, host, o, 'mm-mini'); this.z = 9; this.c = { lat: 29.85, lon: -95.4 };
    this.cv = document.createElement('canvas'); this.cv.className = 'mm-cv'; this.cv.setAttribute('aria-hidden', 'true'); host.appendChild(this.cv);
    this.layer = document.createElement('div'); this.layer.className = 'mm-pins'; host.appendChild(this.layer); this.controls();
    var att = document.createElement('p'); att.className = 'mm-att'; att.textContent = 'Plain background map'; host.appendChild(att);
    var drag = null; host.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; drag = { x: e.clientX, y: e.clientY, cx: mx(self.c.lon, self.z), cy: my(self.c.lat, self.z) }; host.setPointerCapture(e.pointerId); host.classList.add('mm-drag'); });
    host.addEventListener('pointermove', function (e) { if (!drag) return; self.c = { lon: ilon(drag.cx - (e.clientX - drag.x), self.z), lat: ilat(drag.cy - (e.clientY - drag.y), self.z) }; self.draw(); });
    host.addEventListener('pointerup', function () { drag = null; host.classList.remove('mm-drag'); });
    host.addEventListener('wheel', function (e) { e.preventDefault(); self.zoomBy(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    host.addEventListener('keydown', function (e) { if (e.target !== host) return; var k = e.key, s = 80, cx = mx(self.c.lon, self.z), cy = my(self.c.lat, self.z); if (k === '+' || k === '=') self.zoomBy(1); else if (k === '-') self.zoomBy(-1); else if (k === 'ArrowLeft') cx -= s; else if (k === 'ArrowRight') cx += s; else if (k === 'ArrowUp') cy -= s; else if (k === 'ArrowDown') cy += s; else return; e.preventDefault(); self.c = { lon: ilon(cx, self.z), lat: ilat(cy, self.z) }; self.draw(); });
    if (root.ResizeObserver) { var q = 0; this.ro = new ResizeObserver(function () { if (q) return; q = root.requestAnimationFrame(function () { q = 0; self.draw(); }); }); this.ro.observe(host); }
  }
  Object.keys(Pins).forEach(function (k) { MiniMap.prototype[k] = Pins[k]; });
  MiniMap.prototype.size = function () { return { w: this.host.clientWidth || 600, h: this.host.clientHeight || 400 }; };
  MiniMap.prototype.xy = function (lat, lon) { var s = this.size(); return { x: mx(lon, this.z) - mx(this.c.lon, this.z) + s.w / 2, y: my(lat, this.z) - my(this.c.lat, this.z) + s.h / 2 }; };
  MiniMap.prototype.level = function () { return this.z; }; MiniMap.prototype.atMax = function () { return this.z >= 13; };
  MiniMap.prototype.zoomBy = function (d) { this.z = Math.max(6, Math.min(14, this.z + d)); this.draw(); };
  MiniMap.prototype.zoomTo = function (pins) { if (this.z >= 12) { this.z = 12; this.centerOn(pins[0].lat, pins[0].lon); this.draw(); } else this.fit(pins); };
  MiniMap.prototype.centerOn = function (lat, lon) { var P = this.pad, px = mx(lon, this.z) - (P.l - P.r) / 2, py = my(lat, this.z) - (P.t - P.b) / 2; this.c = { lon: ilon(px, this.z), lat: ilat(py, this.z) }; };
  MiniMap.prototype.fit = function (pins) {
    if (this.onFit) this.onFit(); pins = pins || this.pins; var pts = pins.slice(); if (this.place) pts.push(this.place); if (!pts.length) { this.c = { lat: 29.85, lon: -95.4 }; this.z = 9; return this.draw(); }
    var a = 90, b = -90, c = 180, d = -180; pts.forEach(function (p) { a = Math.min(a, p.lat); b = Math.max(b, p.lat); c = Math.min(c, p.lon); d = Math.max(d, p.lon); }); var s = this.size(), z = 14, P = this.pad, uw = Math.max(60, s.w - P.l - P.r), uh = Math.max(60, s.h - P.t - P.b), m = Math.floor(Math.min(100, uw / 2, uh / 2)); /* the margin shrinks with the visible strip: on a 360x640 phone the strip above the results sheet is under 100px tall */
    for (; z > 6; z--) { if (mx(d, z) - mx(c, z) < uw - m && my(a, z) - my(b, z) < uh - m) break; } this.z = Math.min(z, 12); this.centerOn((a + b) / 2, (c + d) / 2); this.draw();
  };
  MiniMap.prototype.select = function (id, pan) { if (pan && this.onFit) this.onFit(); this.sel = id; var p = this.pins.filter(function (x) { return x.id === id; })[0]; if (p && pan) { var s = this.size(), q = this.xy(p.lat, p.lon), P = this.pad; if (q.x < P.l + 40 || q.y < P.t + 40 || q.x > s.w - P.r - 40 || q.y > s.h - P.b - 40 || this.z < 10) { if (this.z < 10) this.z = 10; this.centerOn(p.lat, p.lon); } } this.draw(); };
  MiniMap.prototype.drawBase = function () {
    var cv = this.cv, s = this.size(), dpr = Math.min(2, root.devicePixelRatio || 1); cv.width = s.w * dpr; cv.height = s.h * dpr; cv.style.width = s.w + 'px'; cv.style.height = s.h + 'px'; var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#e9e6dd'; g.fillRect(0, 0, s.w, s.h); g.strokeStyle = 'rgba(41,40,38,.1)'; g.lineWidth = 1; var step = this.z >= 11 ? .05 : this.z >= 9 ? .2 : 1, x0 = ilon(mx(this.c.lon, this.z) - s.w / 2, this.z), x1 = ilon(mx(this.c.lon, this.z) + s.w / 2, this.z), y0 = ilat(my(this.c.lat, this.z) + s.h / 2, this.z), y1 = ilat(my(this.c.lat, this.z) - s.h / 2, this.z), me = this;
    for (var lo = Math.floor(x0 / step) * step; lo <= x1; lo += step) { var p = me.xy(me.c.lat, lo).x; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, s.h); g.stroke(); } for (var la = Math.floor(y0 / step) * step; la <= y1; la += step) { var q = me.xy(la, me.c.lon).y; g.beginPath(); g.moveTo(0, q); g.lineTo(s.w, q); g.stroke(); }
  };
  MiniMap.prototype.draw = function () { this.drawBase(); this.drawPins(); };

  /* ---------- MapLibre GL JS + OpenFreeMap ---------- */
  function GlMap(host, o) {
    var self = this, ml = o.ml; init(this, host, o, 'mm-gl'); this.loaded = false; this.failed = false;
    this.box = document.createElement('div'); this.box.className = 'mm-glbox'; host.appendChild(this.box);
    this.layer = document.createElement('div'); this.layer.className = 'mm-pins'; host.appendChild(this.layer); this.controls();
    this.ml = new ml.Map({ container: this.box, style: o.style || STYLE, center: [-95.4, 29.85], zoom: 8, minZoom: 5, maxZoom: 17, attributionControl: { compact: true }, dragRotate: false, touchPitch: false, fadeDuration: reduced() ? 0 : 150 });
    host.removeAttribute('tabindex'); host.style.cursor = 'auto';
    /* MapLibre's compact attribution starts expanded (a 300x44px box). On a small phone it sat in the middle of the visible map strip and covered the clusters, so they could not be tapped. Collapse it once the map has loaded; the "i" button stays, and the full attribution text is always shown in the results panel. */
    var armed = true, collapse = function () { var a = self.box.querySelector('.maplibregl-ctrl-attrib'); if (a) { a.classList.remove('maplibregl-compact-show'); a.removeAttribute('open'); } }; /* until the first load only: MapLibre fills in the attribution, and re-opens the box, as each tile source reports in */
    ['styledata', 'sourcedata'].forEach(function (ev) { self.ml.on(ev, function () { if (armed) collapse(); }); }); this.ml.once('load', function () { collapse(); armed = false; });
    this.ml.touchZoomRotate.disableRotation(); this.ml.keyboard.enable();
    ['move', 'resize', 'zoom'].forEach(function (ev) { self.ml.on(ev, function () { self.draw(); }); });
    this.ml.on('error', function (e) { if (!self.loaded) { self.failed = true; if (self.o.onFail) self.o.onFail(e); } else if (self.o.onNotice && e && (e.sourceId || e.tile)) self.o.onNotice('Some map tiles could not be loaded. Locations and the list are unaffected.'); });
    this.ml.once('style.load', function () { self.loaded = true; if (self.o.onReady) self.o.onReady(); self.draw(); });
  }
  Object.keys(Pins).forEach(function (k) { GlMap.prototype[k] = Pins[k]; });
  GlMap.prototype.size = function () { return { w: this.box.clientWidth || 600, h: this.box.clientHeight || 400 }; };
  GlMap.prototype.xy = function (lat, lon) { var p = this.ml.project([lon, lat]); return { x: p.x, y: p.y }; };
  GlMap.prototype.level = function () { return this.ml.getZoom(); }; GlMap.prototype.atMax = function () { return this.ml.getZoom() >= 15; };
  GlMap.prototype.zoomBy = function (d) { d > 0 ? this.ml.zoomIn({ duration: reduced() ? 0 : 200 }) : this.ml.zoomOut({ duration: reduced() ? 0 : 200 }); };
  GlMap.prototype.padding = function (extra) { var P = this.pad, e = extra || 0; return { top: P.t + e, right: P.r + e, bottom: P.b + e, left: P.l + e }; };
  GlMap.prototype.zoomTo = function (pins) { if (this.ml.getZoom() >= 12) { this.ml.easeTo({ center: [pins[0].lon, pins[0].lat], zoom: this.ml.getZoom() + 1, duration: reduced() ? 0 : 250, padding: this.padding() }); } else this.fit(pins); };
  GlMap.prototype.fit = function (pins) {
    if (this.onFit) this.onFit(); pins = pins || this.pins; var pts = pins.map(function (p) { return [p.lon, p.lat]; }); if (this.place) pts.push([this.place.lon, this.place.lat]);
    if (!pts.length) { this.ml.jumpTo({ center: [-95.4, 29.85], zoom: 8, padding: this.padding() }); return this.draw(); }
    if (pts.length === 1) { this.ml.jumpTo({ center: pts[0], zoom: 12, padding: this.padding() }); return this.draw(); }
    var a = pts.reduce(function (b, p) { return [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; }, [180, 90, -180, -90]);
    var sz = this.size(), strip = Math.min(sz.w - this.pad.l - this.pad.r, sz.h - this.pad.t - this.pad.b); /* fixed 40px padding left no room on small phones, so fitBounds did nothing and clusters never opened */
    this.ml.fitBounds([[a[0], a[1]], [a[2], a[3]]], { padding: this.padding(Math.max(0, Math.min(40, Math.floor(strip / 4)))), maxZoom: 12, duration: 0 }); this.draw();
  };
  GlMap.prototype.select = function (id, pan) { if (pan && this.onFit) this.onFit(); this.sel = id; var p = this.pins.filter(function (x) { return x.id === id; })[0]; if (p && pan) { var s = this.size(), q = this.xy(p.lat, p.lon), P = this.pad; if (q.x < P.l + 40 || q.y < P.t + 40 || q.x > s.w - P.r - 40 || q.y > s.h - P.b - 40 || this.ml.getZoom() < 10) this.ml.easeTo({ center: [p.lon, p.lat], zoom: Math.max(10, this.ml.getZoom()), duration: reduced() ? 0 : 300, padding: this.padding() }); } this.draw(); };
  GlMap.prototype.draw = function () { this.drawPins(); };
  GlMap.prototype.destroy = function () { try { this.ml.remove(); } catch (e) {} };

  /* ---------- loader with automatic fallback ---------- */
  var libPromise = null;
  function loadLib() {
    if (libPromise) return libPromise; var base = new URL('vendor/maplibre-gl/', document.currentScript ? document.currentScript.src : root.__mapBase || document.baseURI).href;
    libPromise = new Promise(function (res, rej) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base + 'maplibre-gl.css'; l.onload = res; l.onerror = function () { rej(new Error('css')); }; document.head.appendChild(l); }).then(function () { return import(base + 'maplibre-gl.mjs'); }).then(function (ml) { ml.setWorkerUrl(base + 'maplibre-gl-worker.mjs'); return ml; }).catch(function (e) { libPromise = null; /* a failed load (offline, blocked) must not be remembered: the visitor's retry has to be able to work */ throw e; });
    return libPromise;
  }
  var SCRIPT_BASE = document.currentScript ? document.currentScript.src : null; if (SCRIPT_BASE) root.__mapBase = SCRIPT_BASE;
  /* createMap(host, opts) -> Promise<{map, mode: 'gl'|'fallback', reason}>. opts: onSelect, onHover, onNotice(text), style. Never rejects. */
  function createMap(host, o) {
    function fallback(reason) { host.textContent = ''; host.className = ''; var m = new MiniMap(host, o); return { map: m, mode: 'fallback', reason: String(reason && reason.message || reason || 'unknown') }; }
    if (o.forceFallback) return Promise.resolve(fallback('forced'));
    return loadLib().then(function (ml) {
      return new Promise(function (res) {
        var done = false, g; function finish(r) { if (!done) { done = true; clearTimeout(t); res(r); } }
        var t = setTimeout(function () { try { g && g.destroy(); } catch (e) {} finish(fallback('timeout')); }, STYLE_TIMEOUT);
        try { g = new GlMap(host, Object.assign({}, o, { ml: ml, onReady: function () { finish({ map: g, mode: 'gl', reason: '' }); }, onFail: function (e) { g.destroy(); finish(fallback(e && e.error || e)); } })); } catch (e) { finish(fallback(e)); }
      });
    }, function (e) { return fallback(e); });
  }
  root.createMap = createMap; root.MiniMap = MiniMap; root.GlMap = GlMap;
})(window);
