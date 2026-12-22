/* Map adapter contract (what app.js needs, so MapLibre GL JS can replace this file): new Map(host, {onSelect(id), onHover(id)}); setPins([{id, lat, lon, label, group, verified}]); fit(pins?); select(id, pan); hover(id); setUser({lat, lon}|null); draw(). Pins are DOM buttons with labels, selection is aria-pressed.
   Dependency-free interactive map for the prototypes: Web Mercator pan/zoom, accessible marker buttons, grid clustering.
   No tiles are requested. The background is a schematic grid with city labels from demo-geo.js. A production map would swap
   the drawBase() step for MapLibre GL JS with a licensed or self-hosted vector basemap (see COMPARISON.md). */
(function (root) {
  function mx(lon, z) { return (lon + 180) / 360 * 256 * Math.pow(2, z); }
  function my(lat, z) { var s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * Math.pow(2, z); }
  function ilon(x, z) { return x / (256 * Math.pow(2, z)) * 360 - 180; }
  function ilat(y, z) { var n = Math.PI - 2 * Math.PI * y / (256 * Math.pow(2, z)); return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); }
  function MiniMap(host, o) {
    o = o || {}; var self = this; this.host = host; this.o = o; this.z = 9; this.c = { lat: 29.85, lon: -95.4 }; this.pins = []; this.pad = { t: 0, r: 0, b: 0, l: 0 }; this.sel = null; this.hov = null; this.user = null; this.onSelect = o.onSelect || function () {}; this.onHover = o.onHover || function () {};
    host.classList.add('mm'); host.setAttribute('role', 'region'); host.setAttribute('aria-label', 'Map of listings with demonstration locations. The list holds every result; the map is optional.'); host.tabIndex = 0;
    this.cv = document.createElement('canvas'); this.cv.className = 'mm-cv'; this.cv.setAttribute('aria-hidden', 'true'); host.appendChild(this.cv);
    this.layer = document.createElement('div'); this.layer.className = 'mm-pins'; host.appendChild(this.layer);
    var ctl = document.createElement('div'); ctl.className = 'mm-ctl'; ctl.innerHTML = '<button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">−</button><button type="button" data-fit aria-label="Show all mapped results">⤢</button>'; host.appendChild(ctl);
    var att = document.createElement('p'); att.className = 'mm-att'; att.textContent = 'Demonstration data · schematic basemap, no tiles'; host.appendChild(att);
    ctl.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.hasAttribute('data-fit')) self.fit(); else self.zoomBy(+b.dataset.z); });
    var drag = null; host.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; drag = { x: e.clientX, y: e.clientY, cx: mx(self.c.lon, self.z), cy: my(self.c.lat, self.z) }; host.setPointerCapture(e.pointerId); host.classList.add('mm-drag'); });
    host.addEventListener('pointermove', function (e) { if (!drag) return; self.c = { lon: ilon(drag.cx - (e.clientX - drag.x), self.z), lat: ilat(drag.cy - (e.clientY - drag.y), self.z) }; self.draw(); });
    host.addEventListener('pointerup', function () { drag = null; host.classList.remove('mm-drag'); });
    host.addEventListener('wheel', function (e) { e.preventDefault(); self.zoomBy(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    host.addEventListener('keydown', function (e) { if (e.target !== host) return; var k = e.key, s = 80, cx = mx(self.c.lon, self.z), cy = my(self.c.lat, self.z); if (k === '+' || k === '=') self.zoomBy(1); else if (k === '-') self.zoomBy(-1); else if (k === 'ArrowLeft') cx -= s; else if (k === 'ArrowRight') cx += s; else if (k === 'ArrowUp') cy -= s; else if (k === 'ArrowDown') cy += s; else return; e.preventDefault(); self.c = { lon: ilon(cx, self.z), lat: ilat(cy, self.z) }; self.draw(); });
    if (root.ResizeObserver) new ResizeObserver(function () { self.draw(); }).observe(host);
  }
  MiniMap.prototype.size = function () { return { w: this.host.clientWidth || 600, h: this.host.clientHeight || 400 }; };
  MiniMap.prototype.xy = function (lat, lon) { var s = this.size(); return { x: mx(lon, this.z) - mx(this.c.lon, this.z) + s.w / 2, y: my(lat, this.z) - my(this.c.lat, this.z) + s.h / 2 }; };
  MiniMap.prototype.zoomBy = function (d) { this.z = Math.max(6, Math.min(14, this.z + d)); this.draw(); };
  MiniMap.prototype.setPins = function (p) { this.pins = p; if (this.sel && !p.some(function (x) { return x.id === this.sel; }, this)) this.sel = null; this.draw(); };
  MiniMap.prototype.setUser = function (ll) { this.user = ll; this.draw(); };
  MiniMap.prototype.fit = function (pins) {
    if (this.onFit) this.onFit();
    pins = pins || this.pins; var pts = pins.slice(); if (this.user) pts.push(this.user); if (!pts.length) { this.c = { lat: 29.85, lon: -95.4 }; this.z = 9; return this.draw(); }
    var a = 90, b = -90, c = 180, d = -180; pts.forEach(function (p) { a = Math.min(a, p.lat); b = Math.max(b, p.lat); c = Math.min(c, p.lon); d = Math.max(d, p.lon); }); var s = this.size(), z = 14, P = this.pad, uw = s.w - P.l - P.r, uh = s.h - P.t - P.b;
    for (; z > 6; z--) { if (mx(d, z) - mx(c, z) < uw - 100 && my(a, z) - my(b, z) < uh - 100) break; } this.z = Math.min(z, 12); this.centerOn((a + b) / 2, (c + d) / 2); this.draw();
  };
  /* Centres a point in the part of the map that no panel covers. */
  MiniMap.prototype.centerOn = function (lat, lon) { var P = this.pad, px = mx(lon, this.z) - (P.l - P.r) / 2, py = my(lat, this.z) - (P.t - P.b) / 2; this.c = { lon: ilon(px, this.z), lat: ilat(py, this.z) }; };
MiniMap.prototype.select = function (id, pan) { if (pan && this.onFit) this.onFit(); this.sel = id; var p = this.pins.filter(function (x) { return x.id === id; })[0]; if (p && pan) { var s = this.size(), q = this.xy(p.lat, p.lon); var P = this.pad; if (q.x < P.l + 40 || q.y < P.t + 40 || q.x > s.w - P.r - 40 || q.y > s.h - P.b - 40 || this.z < 10) { if (this.z < 10) this.z = 10; this.centerOn(p.lat, p.lon); } } this.draw(); };
  MiniMap.prototype.hover = function (id) { this.hov = id; this.layer.querySelectorAll('[data-pin]').forEach(function (b) { b.classList.toggle('mm-hov', b.dataset.pin === id); }); };
  MiniMap.prototype.drawBase = function () {
    var cv = this.cv, s = this.size(), dpr = Math.min(2, root.devicePixelRatio || 1); cv.width = s.w * dpr; cv.height = s.h * dpr; cv.style.width = s.w + 'px'; cv.style.height = s.h + 'px'; var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cs = getComputedStyle(this.host); g.fillStyle = cs.getPropertyValue('--mm-bg') || '#ece7da'; g.fillRect(0, 0, s.w, s.h); g.strokeStyle = cs.getPropertyValue('--mm-grid') || 'rgba(0,0,0,.08)'; g.lineWidth = 1;
    var step = this.z >= 11 ? .05 : this.z >= 9 ? .2 : 1, x0 = ilon(mx(this.c.lon, this.z) - s.w / 2, this.z), x1 = ilon(mx(this.c.lon, this.z) + s.w / 2, this.z), y0 = ilat(my(this.c.lat, this.z) + s.h / 2, this.z), y1 = ilat(my(this.c.lat, this.z) - s.h / 2, this.z), me = this;
    for (var lo = Math.floor(x0 / step) * step; lo <= x1; lo += step) { var p = me.xy(me.c.lat, lo).x; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, s.h); g.stroke(); }
    for (var la = Math.floor(y0 / step) * step; la <= y1; la += step) { var q = me.xy(la, me.c.lon).y; g.beginPath(); g.moveTo(0, q); g.lineTo(s.w, q); g.stroke(); }
    g.fillStyle = cs.getPropertyValue('--mm-label') || 'rgba(0,0,0,.42)'; g.font = '600 11px ' + (cs.fontFamily || 'sans-serif'); g.textAlign = 'center';
    Object.keys(root.DemoGeo.CITY).forEach(function (k) { if (me.z < 9 && ['houston', 'galveston', 'conroe', 'katy'].indexOf(k) < 0) return; var c = root.DemoGeo.CITY[k], t = me.xy(c[0], c[1]); if (t.x < -40 || t.y < -10 || t.x > s.w + 40 || t.y > s.h + 10) return; g.beginPath(); g.arc(t.x, t.y, 2.5, 0, 7); g.fill(); g.fillText(k.replace(/\b\w/g, function (m) { return m.toUpperCase(); }), t.x, t.y - 7); });
  };
  var GLYPH = { emergency: 'E', urgent: 'U', poison: 'P', wildlife: 'W', reporting: 'R', other: '' };
  MiniMap.prototype.draw = function () {
    this.drawBase(); var s = this.size(), me = this, R = 30, cells = {}, out = []; this.layer.textContent = '';
    this.pins.forEach(function (p) { var q = me.xy(p.lat, p.lon); if (q.x < -30 || q.y < -30 || q.x > s.w + 30 || q.y > s.h + 30) return; var k = Math.floor(q.x / R) + ',' + Math.floor(q.y / R); if (p.id === me.sel || p.id === me.hov) { out.push({ one: p, x: q.x, y: q.y }); return; } (cells[k] = cells[k] || []).push({ p: p, x: q.x, y: q.y }); });
    Object.keys(cells).forEach(function (k) { var a = cells[k]; if (a.length === 1 || me.z >= 13) a.forEach(function (i) { out.push({ one: i.p, x: i.x, y: i.y }); }); else { var cx = 0, cy = 0; a.forEach(function (i) { cx += i.x; cy += i.y; }); out.push({ many: a.map(function (i) { return i.p; }), x: cx / a.length, y: cy / a.length }); } });
    out.forEach(function (o) {
      var b = document.createElement('button'); b.type = 'button'; b.style.left = o.x + 'px'; b.style.top = o.y + 'px';
      if (o.one) { var p = o.one; b.className = 'mm-pin mm-' + p.group + (p.verified ? '' : ' mm-demo') + (p.id === me.sel ? ' mm-sel' : '') + (p.id === me.hov ? ' mm-hov' : ''); b.dataset.pin = p.id; b.textContent = GLYPH[p.group] || ''; b.setAttribute('aria-label', p.label + (p.verified ? ' (verified location)' : ' (demonstration location)')); b.setAttribute('aria-pressed', String(p.id === me.sel)); b.addEventListener('click', function (e) { e.stopPropagation(); me.sel = p.id; me.draw(); me.onSelect(p.id, 'map'); }); b.addEventListener('pointerenter', function () { me.onHover(p.id); }); b.addEventListener('pointerleave', function () { me.onHover(null); }); }
      else { b.className = 'mm-cluster'; b.textContent = o.many.length; b.setAttribute('aria-label', o.many.length + ' listings here, zoom in'); b.addEventListener('click', function (e) { e.stopPropagation(); if (me.z >= 12) { me.z = 12; me.c = { lat: o.many[0].lat, lon: o.many[0].lon }; me.draw(); } else me.fit(o.many); }); }
      me.layer.appendChild(b);
    });
    if (this.user) { var u = this.xy(this.user.lat, this.user.lon), d = document.createElement('span'); d.className = 'mm-user'; d.style.left = u.x + 'px'; d.style.top = u.y + 'px'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'Your location (this session only)'); this.layer.appendChild(d); }
  };
  root.MiniMap = MiniMap;
})(window);
