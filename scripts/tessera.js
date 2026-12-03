/* ==========================================================================
   Tessera Systems (rebuilt 2026-12-02; completed 2026-12-03)
   Home: the tracking scene in the hero (canvas, decorative).
   Employee Access: focus the default button.
   Records Processing (a web application served from W/64): the index, the
   record viewer (one address per record, Previous / Next, Escape, Back),
   and click-to-enlarge for scans and photographs (wider than the screen
   for scans on phones, panned by touch or arrow keys).
   No credentials exist anywhere: nothing is typed, sent, checked or stored.
   ========================================================================== */

/* ========== HOME: TRACKING SCENE ==========
   Adapted from the retired prototype's hero (commit dcf39a6), keeping what
   made it work, in the site's light palette: a restrained wireframe
   landscape, a faint network, small diamond markers with fading trails, monospace labels on leader
   lines, a slow forward drift. What it shows has changed with the company:
   where a border once ran there are now routes (road, sea lane, air), and
   the markers are consignments of critical material being tracked along
   them, each with an identifier and a status. The old border posts are now
   checkpoints that light up as a consignment passes and is logged.
   Decorative (aria-hidden); the camera rises a little as the page scrolls;
   pauses off-screen; a still frame with reduced motion. */
(function () {
  'use strict';
  var canvas = document.querySelector('.ts-scene__canvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var band = canvas.closest('.ts-hero') || canvas.parentNode;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  var FRAME_MS = 1000 / 30;
  var MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function hash(i, j) { var h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); }
  function noise(x, y) {
    var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function fbm(x, y) { var v = 0, amp = 0.5; for (var o = 0; o < 4; o++) { v += amp * noise(x, y); x *= 2.03; y *= 2.03; amp *= 0.5; } return v; }
  function rand(seed) { return hash(seed * 1.37, seed * 7.91); }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }

  var LAND = [92, 100, 96], SEA = [40, 120, 138], ACC = [0, 117, 111], TXT = [15, 21, 20];
  var GROUND = '#fbfcfc';

  function coast(zw) { return 0.42 + 0.28 * Math.sin(zw * 0.55) + 0.12 * Math.sin(zw * 1.7 + 1.3); }
  function road(zw) { return -0.13 + 0.1 * Math.sin(zw * 0.38 + 2.1) + 0.03 * Math.sin(zw * 1.45); }
  function lane(zw) { return coast(zw) + 0.6 + 0.08 * Math.sin(zw * 0.5); }
  function height(x, zw, t) {
    var c = coast(zw);
    if (x > c) return 0.008 * Math.sin(x * 11 + zw * 6 + t * 1.2);
    var land = smooth(0, 0.5, c - x);
    var ridge = 1 - Math.abs(fbm(x * 1.1 + 4.2, zw * 0.9) * 2 - 1);
    return land * (0.025 + 0.2 * Math.pow(ridge, 2.4) + 0.04 * fbm(x * 3, zw * 3));
  }

  var Z_NEAR = 0.55, Z_FAR = 7.2, DZ = 0.13, CAM_H = 0.5, SPEED = 0.05, CHECK_EVERY = 0.5, T0 = 6.0;
  var W, H, f, cx, hz, narrow;

  // consignments: lane, speed (world units / s, + towards the viewer), phase, id, status
  var ROUTES = [
    { lane: road, sp: 0.16, ph: 0.05, id: 'CN-0418', st: 'IN TRANSIT' },
    { lane: road, sp: 0.16, ph: 0.55, id: 'CN-0422', st: 'IN TRANSIT' },
    { lane: road, sp: -0.12, ph: 0.3, id: 'CN-0397', st: 'RETURNING' },
    { lane: lane, sp: 0.07, ph: 0.2, id: 'CN-2207', st: 'AT SEA' },
    { lane: lane, sp: 0.07, ph: 0.72, id: 'CN-2213', st: 'AT SEA' }
  ];

  function fit() {
    var r = canvas.getBoundingClientRect();
    var w = Math.max(1, Math.round(r.width * DPR)), h = Math.max(1, Math.round(r.height * DPR));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    W = canvas.width; H = canvas.height;
    narrow = W / DPR < 720;
    f = H * (narrow ? 0.62 : 0.78);
    cx = W * (narrow ? 0.5 : 0.66);
    hz = H * (narrow ? 0.34 : 0.4);
  }
  function px(x, z) { return cx + (x * f) / z; }

  function draw(t) {
    var lift = clamp(window.scrollY / Math.max(1, band.offsetHeight), 0, 1);
    var camH = CAM_H + lift * 0.35;
    function py(h, z) { return hz + ((camH - h) * f) / z; }
    var zOff = t * SPEED;
    var mono = Math.round(10 * DPR) + 'px ' + MONO;
    var Z_IN = 5.8, Z_OUT = 1.0, span = Z_IN - Z_OUT;   // consignments travel the middle distance
    function posZ(r) { var u = ((t * Math.abs(r.sp) / span + r.ph) % 1 + 1) % 1; return r.sp > 0 ? Z_IN - u * span : Z_OUT + u * span; }
    var placed = [];   // label boxes already drawn, to avoid overlaps
    var live = ROUTES.map(function (r) { return { r: r, z: posZ(r) }; });

    // sky and ground
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#e3ecea');
    g.addColorStop(hz / H, '#f4f7f6');
    g.addColorStop(Math.min(1, hz / H + 0.002), GROUND);
    g.addColorStop(1, GROUND);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = rgba(TXT, 0.12);
    ctx.lineWidth = DPR;
    ctx.beginPath(); ctx.moveTo(0, hz + 0.5); ctx.lineTo(W, hz + 0.5); ctx.stroke();

    // the network: faint relay nodes above the land, linked to their neighbours
    var nodes = [];
    for (var k = Math.floor(zOff / 0.6); k < (zOff + Z_FAR) / 0.6; k++) {
      for (var q = 0; q < 2; q++) {
        var id = k * 2 + q, zn = k * 0.6 + rand(id) * 0.6 - zOff;
        if (zn < 2.2 || zn > Z_FAR) continue;
        var xn = (rand(id + 91) * 2 - 1) * 1.1 * zn * 0.42 + 0.3, an = 0.95 + rand(id + 47) * 0.4;
        nodes.push({ x: px(xn, zn), y: py(an, zn), z: zn, gx: xn, gz: zn });
      }
    }
    ctx.lineWidth = DPR;
    for (var a = 0; a < nodes.length; a++) for (var b = a + 1; b < nodes.length; b++) {
      var dx = nodes[a].gx - nodes[b].gx, dz = nodes[a].gz - nodes[b].gz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 1.05) continue;
      var fd = (1 - dist / 1.05) * clamp(1.6 - (nodes[a].z + nodes[b].z) / 2 / Z_FAR * 1.6, 0, 1);
      ctx.strokeStyle = rgba(ACC, 0.16 * fd);
      ctx.beginPath(); ctx.moveTo(nodes[a].x, nodes[a].y); ctx.lineTo(nodes[b].x, nodes[b].y); ctx.stroke();
    }
    nodes.forEach(function (nd) {
      var al = clamp(1.4 - nd.z / Z_FAR * 1.4, 0, 1), s = Math.max(2, 4 * DPR / Math.sqrt(nd.z));
      ctx.fillStyle = rgba(ACC, 0.45 * al);
      ctx.fillRect(nd.x - s / 2, nd.y - s / 2, s, s);
    });

    // terrain rows, back to front, with the routes and checkpoints
    var first = Math.ceil((zOff + Z_FAR) / DZ), lastRow = Math.ceil((zOff + Z_NEAR) / DZ), prevZ = null;
    var steps = narrow ? 70 : 120;
    for (var r = first; r >= lastRow; r--) {
      var zw = r * DZ, z = zw - zOff;
      var x0 = (-cx - 20 * DPR) * z / f, x1 = (W - cx + 20 * DPR) * z / f, pts = [];
      for (var s2 = 0; s2 <= steps; s2++) {
        var xw = x0 + (x1 - x0) * s2 / steps;
        pts.push(px(xw, z), py(height(xw, zw, t), z), xw > coast(zw) ? 1 : 0);
      }
      ctx.fillStyle = GROUND;
      ctx.beginPath(); ctx.moveTo(pts[0], H);
      for (var p = 0; p < pts.length; p += 3) ctx.lineTo(pts[p], pts[p + 1]);
      ctx.lineTo(pts[pts.length - 3], H); ctx.closePath(); ctx.fill();

      var depth = (z - Z_NEAR) / (Z_FAR - Z_NEAR);
      var al = Math.pow(1 - depth, 1.3) * 0.62 + 0.05;
      if (z > Z_FAR - 0.8) al *= (Z_FAR - z) / 0.8;
      ctx.lineWidth = DPR * (depth < 0.25 ? 1.2 : 1);
      var p2 = 0;
      while (p2 < pts.length - 3) {
        var sea = pts[p2 + 2];
        ctx.strokeStyle = sea ? rgba(SEA, al * 0.6) : rgba(LAND, al * 0.5);
        ctx.beginPath(); ctx.moveTo(pts[p2], pts[p2 + 1]);
        while (p2 < pts.length - 3 && pts[p2 + 2] === sea) { p2 += 3; ctx.lineTo(pts[p2], pts[p2 + 1]); }
        ctx.stroke();
      }

      if (prevZ !== null) {
        var za = z, zb = z - DZ;
        seg(coast, function () { return 0.004; }, za, zb, rgba(SEA, al * 1.1), [4 * DPR, 5 * DPR], 1);
        seg(lane, function () { return 0.004; }, za, zb, rgba(ACC, 0.08 + al * 0.6), [2 * DPR, 6 * DPR], 1.2);
        seg(road, function (xx, zz) { return height(xx, zz + zOff, t) + 0.006; }, za, zb, rgba(ACC, Math.min(0.9, 0.15 + al * 1.5)), null, 1.6);
        // checkpoints along the road: logged (lit) while a consignment passes
        var k0 = Math.ceil((zb + zOff) / CHECK_EVERY), k1 = Math.floor((za + zOff) / CHECK_EVERY);
        for (var kk = k0; kk <= k1; kk++) {
          var zp = kk * CHECK_EVERY - zOff;
          if (zp < Z_NEAR + 0.05) continue;
          var xb = road(kk * CHECK_EVERY), hb = height(xb, kk * CHECK_EVERY, t);
          var sx = px(xb, zp), sy = py(hb, zp), size = Math.max(2 * DPR, 7 * DPR / zp);
          var pal = clamp(1.4 - zp / Z_FAR * 1.4, 0, 1), lit = 0;
          live.forEach(function (c) { if (c.r.lane === road) lit = Math.max(lit, 1 - Math.abs(c.z - zp) / 0.25); });
          lit = clamp(lit, 0, 1);
          ctx.lineWidth = DPR;
          ctx.strokeStyle = rgba(lit > 0 ? ACC : TXT, (0.55 + 0.4 * lit) * pal);
          ctx.strokeRect(sx - size / 2, sy - size / 2, size, size);
          if (lit > 0) { ctx.fillStyle = rgba(ACC, 0.7 * lit * pal); ctx.fillRect(sx - size / 2, sy - size / 2, size, size); }
          if (kk % 4 === 0 && zp < 4.2 && !narrow) {
            var lh = 22 * DPR / Math.sqrt(zp);
            ctx.strokeStyle = rgba(TXT, 0.28 * pal);
            ctx.beginPath(); ctx.moveTo(sx, sy - size / 2); ctx.lineTo(sx, sy - lh); ctx.lineTo(sx - 10 * DPR, sy - lh); ctx.stroke();
            ctx.fillStyle = rgba(lit > 0.2 ? ACC : TXT, 0.55 * pal);
            ctx.font = mono;
            ctx.textAlign = 'right';
            ctx.fillText('CP ' + ('0' + ((kk / 4) % 90 + 10)).slice(-2) + (lit > 0.2 ? '  LOGGED' : ''), sx - 14 * DPR, sy - lh + 3.5 * DPR);
            ctx.textAlign = 'left';
          }
        }
      }
      prevZ = z;
    }

    // tracked consignments on road and sea: diamond, trail, label
    live.forEach(function (c, n) {
      var r = c.r, zt = c.z;
      if (zt < Z_OUT || zt > Z_IN) return;
      var dir = r.sp > 0 ? 1 : -1, head = null;
      for (var u = 0; u <= 16; u++) {
        var zz = zt + dir * 0.7 * (1 - u / 16);
        if (zz < Z_NEAR || zz > Z_FAR) continue;
        var xx = r.lane(zz + zOff), yy = r.lane === road ? height(xx, zz + zOff, t) + 0.01 : 0.01;
        var hx = px(xx, zz), hy = py(yy, zz);
        if (head) { ctx.strokeStyle = rgba(TXT, 0.4 * u / 16); ctx.lineWidth = DPR; ctx.beginPath(); ctx.moveTo(head[0], head[1]); ctx.lineTo(hx, hy); ctx.stroke(); }
        head = [hx, hy];
      }
      if (!head) return;
      var edge = clamp(Math.min((zt - Z_OUT) / 0.6, (Z_IN - zt) / 0.6), 0, 1);
      diamond(head[0], head[1], Math.max(4 * DPR, 11 * DPR / Math.sqrt(zt)), edge);
      if (!narrow && zt < 5 && edge > 0.3) label(head[0], head[1], zt, r.id, r.st, edge);
    });

    // tracked by air: the prototype's flight paths
    for (var tr = 0; tr < 2; tr++) {
      var period = 40 + tr * 11, ph = ((t + tr * 19.3) % period) / period, prev = null;
      var path = function (sp) { return [-1.4 + tr * 0.9 + sp * (2.6 - tr * 0.8), Z_FAR - 0.6 - sp * (Z_FAR - 2.2) + tr * 0.4, 0.95 + tr * 0.18 + 0.08 * Math.sin(sp * 6)]; };
      for (var u2 = 0; u2 <= 24; u2++) {
        var spp = ph - 0.22 + 0.22 * u2 / 24;
        if (spp < 0) continue;
        var rp = path(spp), hx2 = px(rp[0], rp[1]), hy2 = py(rp[2], rp[1]);
        if (prev) { ctx.strokeStyle = rgba(TXT, 0.4 * u2 / 24); ctx.lineWidth = DPR; ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(hx2, hy2); ctx.stroke(); }
        prev = [hx2, hy2, rp[1]];
      }
      if (prev && ph > 0.02 && ph < 0.98) {
        var ed = Math.min(ph / 0.06, (1 - ph) / 0.06, 1);
        diamond(prev[0], prev[1], Math.max(3 * DPR, 9 * DPR / Math.sqrt(prev[2])), ed);
        if (!narrow && tr === 0) label(prev[0], prev[1], prev[2], 'CN-0931', 'AIR', ed);
      }
    }

    function diamond(x, y, s, a) {
      ctx.lineWidth = DPR * 1.2;
      ctx.strokeStyle = rgba(ACC, 0.95 * a);
      ctx.fillStyle = rgba([255, 255, 255], 0.9 * a);
      ctx.beginPath(); ctx.moveTo(x, y - s / 2); ctx.lineTo(x + s / 2, y); ctx.lineTo(x, y + s / 2); ctx.lineTo(x - s / 2, y); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    function label(x, y, z, id, st, a) {
      var lh = 30 * DPR / Math.sqrt(z), lx = x + 8 * DPR, ly = y - lh;
      var box = [lx, ly - 10 * DPR, lx + 110 * DPR, ly + 20 * DPR];
      for (var i = 0; i < placed.length; i++) {
        var o = placed[i];
        if (box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]) return;
      }
      placed.push(box);
      ctx.strokeStyle = rgba(TXT, 0.3 * a);
      ctx.lineWidth = DPR;
      ctx.beginPath(); ctx.moveTo(x + 3 * DPR, y - 3 * DPR); ctx.lineTo(lx, ly); ctx.lineTo(lx + 12 * DPR, ly); ctx.stroke();
      ctx.font = mono;
      ctx.fillStyle = rgba(TXT, 0.85 * a);
      ctx.fillText(id, lx + 16 * DPR, ly + 3.5 * DPR);
      ctx.fillStyle = rgba(ACC, 0.9 * a);
      ctx.fillText(st, lx + 16 * DPR, ly + 16 * DPR);
    }
    function seg(xf, hf, za, zb, color, dash, weight) {
      ctx.strokeStyle = color;
      ctx.lineWidth = DPR * (weight || 1.2);
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      var started = false;
      for (var i = 0; i <= 3; i++) {
        var zz = za + (zb - za) * i / 3;
        if (zz < Z_NEAR) break;
        var xx = xf(zz + zOff), yy = py(hf(xx, zz), zz), sx2 = px(xx, zz);
        if (started) ctx.lineTo(sx2, yy); else { ctx.moveTo(sx2, yy); started = true; }
      }
      ctx.stroke();
      if (dash) ctx.setLineDash([]);
    }
  }

  fit();
  if (reduceMotion) {
    draw(T0);
    window.addEventListener('resize', function () { fit(); draw(T0); });
    window.addEventListener('scroll', function () { draw(T0); }, { passive: true });
    return;
  }
  window.addEventListener('resize', fit);
  var visible = false, raf = 0, last = 0, start = null;
  function tick(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    raf = requestAnimationFrame(tick);
    if (now - last < FRAME_MS) return;
    last = now;
    if (start === null) start = now - T0 * 1000;
    draw((now - start) / 1000);
  }
  function go() { if (!raf) raf = requestAnimationFrame(tick); }
  if (typeof window.IntersectionObserver === 'function') {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) go(); }).observe(canvas);
  } else { visible = true; go(); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && visible) go(); });
  draw(T0);
})();

/* ========== EMPLOYEE ACCESS ========== */
(function () {
  'use strict';
  var login = document.getElementById('rp-login');
  if (!login) return;
  try { login.focus({ preventScroll: true }); } catch (e) { login.focus(); }
})();

/* ========== RECORDS PROCESSING ========== */
(function () {
  'use strict';

  var index = document.getElementById('rp-index');
  var viewer = document.getElementById('rp-viewer');
  if (!index || !viewer) return;

  document.documentElement.classList.add('rp-js');

  var docs = Array.prototype.slice.call(document.querySelectorAll('.rp-doc'));
  /* Each record keeps its address (#cabinet …) but loses its id once the
     script runs, so the browser never scrolls to it on its own (it would land
     past the application header); without JavaScript the ids stay as anchors. */
  var keys = docs.map(function (d) { var k = d.id; d.setAttribute('data-record', k); d.removeAttribute('id'); return k; });
  var links = Array.prototype.slice.call(document.querySelectorAll('.rp-link'));
  var here = document.getElementById('rp-viewer-title');
  var counts = Array.prototype.slice.call(viewer.querySelectorAll('[data-count]'));
  var prevs = Array.prototype.slice.call(viewer.querySelectorAll('[data-action="prev"]'));
  var nexts = Array.prototype.slice.call(viewer.querySelectorAll('[data-action="next"]'));
  var baseTitle = document.title;
  var openedHere = false;     // opened from the index in this visit: closing goes Back
  var returnTo = -1;          // index entry to focus once the index is showing again

  function current() {
    var id = decodeURIComponent(location.hash.replace(/^#/, ''));
    for (var i = 0; i < docs.length; i++) if (keys[i] === id) return i;
    return -1;
  }

  function render(focus) {
    var i = current();
    var reading = i !== -1;

    index.hidden = reading;
    viewer.hidden = !reading;
    document.body.classList.toggle('rp-is-reading', reading);   // compact header while reading
    docs.forEach(function (d, n) { d.hidden = n !== i; });

    if (reading) {
      var title = docs[i].getAttribute('data-title');
      here.textContent = title;
      counts.forEach(function (c) { c.textContent = 'Document ' + (i + 1) + ' of ' + docs.length; });
      prevs.forEach(function (b) { b.disabled = i === 0; });
      nexts.forEach(function (b) { b.disabled = i === docs.length - 1; });
      document.title = title + ' | Records Processing | Tessera Systems';
      if (focus) {
        window.scrollTo(0, 0);
        try { here.focus({ preventScroll: true }); } catch (e) { here.focus(); }
      }
    } else {
      document.title = baseTitle;
      if (returnTo !== -1 && links[returnTo]) {
        var a = links[returnTo];
        returnTo = -1;
        a.focus();
        if (a.scrollIntoView) a.scrollIntoView({ block: 'center' });
      }
    }
  }

  function close() {
    var i = current();
    if (i === -1) return;
    returnTo = i;
    if (openedHere) {
      openedHere = false;
      history.back();
    } else {
      history.pushState(null, '', location.pathname + location.search);
      render(false);
    }
  }

  function go(i) {
    if (i < 0 || i >= docs.length) return;
    location.replace('#' + keys[i]);   // Previous/Next do not stack history
  }

  links.forEach(function (a) {
    a.addEventListener('click', function () {
      if (current() === -1) openedHere = true;
    });
  });

  viewer.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    e.preventDefault();
    if (action === 'close') close();
    else if (action === 'prev') go(current() - 1);
    else if (action === 'next') go(current() + 1);
  });

  /* Artifacts (scans and photographs) expand in place: a click or tap draws
     the item larger above the page; another click, a click anywhere, Escape
     or Tab returns it; arrow and Page keys pan it. Without JavaScript the
     artifact is a link to the full-size file. */
  var zoom = null;   // { trigger, item, overlay, img (the enlarged copy) }

  function barHeight() {
    var bar = document.querySelector('.browser-bar');
    return bar ? bar.getBoundingClientRect().bottom : 0;
  }

  /* Expanded size: a moderate enlargement (up to 1.5 times the size on the
     page, never wider than the window, except scans on phones, below); the
     whole item grows, so a
     photograph keeps its white frame and caption. Taller than the window:
     the expanded view scrolls. Coordinates are relative to the overlay,
     which starts below the browser bar. */
  var ZOOM = 1.5;

  /* On narrow screens a scan opens wider than the screen (about 2.2 times,
     never past its full-size file) and is panned inside the expanded view;
     photographs fit the screen width. */
  var ZOOM_SCAN_NARROW = 2.2;

  function zoomRect(w0, h0, fullW, scan) {
    var top = barHeight();
    var m = window.innerWidth < 600 ? 10 : 28;
    var vw = document.documentElement.clientWidth;
    var vh = window.innerHeight - top;
    var k = Math.max(1, Math.min(ZOOM, (vw - m * 2) / w0));
    if (scan && vw < 720) k = Math.max(k, Math.min(ZOOM_SCAN_NARROW, (fullW || w0 * ZOOM_SCAN_NARROW) / w0));
    var w = w0 * k, h = h0 * k;
    return { left: Math.max(m, (vw - w) / 2), top: Math.max(m, (vh - h) / 2), width: w, height: h, offset: top };
  }

  function placeFrom(el, from, to) {
    el.style.transform = 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + (from.width / to.width) + ')';
  }

  function expand(trigger) {
    var item = trigger.closest('.doc-photo') || trigger;   // photograph: whole print; scan: the page
    var thumb = item.querySelector('img');
    if (!thumb) return;
    var from = item.getBoundingClientRect();
    var to = zoomRect(from.width, from.height, +thumb.getAttribute('width'), !!trigger.closest('.doc-scan'));

    var overlay = document.createElement('div');
    overlay.className = 'doc-zoom';
    overlay.setAttribute('aria-hidden', 'true');
    var copy = item.cloneNode(true);
    copy.classList.add('doc-zoom__item');
    Array.prototype.forEach.call(copy.querySelectorAll('[data-inspect],[id]'), function (n) { n.removeAttribute('data-inspect'); n.removeAttribute('id'); });
    if (copy.hasAttribute('data-inspect')) copy.removeAttribute('data-inspect');
    copy.removeAttribute('href');
    var img = copy.querySelector('img');
    img.removeAttribute('loading');
    img.removeAttribute('srcset');
    img.src = thumb.currentSrc || thumb.src;
    copy.style.left = to.left + 'px';
    copy.style.top = to.top + 'px';
    copy.style.width = to.width + 'px';
    placeFrom(copy, { left: from.left, top: from.top - to.offset, width: from.width }, to);
    var space = document.createElement('div');   // keeps a margin past the item when scrolling
    space.style.cssText = 'position:absolute;left:0;top:0;width:' + (to.left * 2 + to.width) + 'px;height:' + (to.top * 2 + to.height) + 'px;pointer-events:none';
    overlay.appendChild(space);
    overlay.appendChild(copy);
    document.body.appendChild(overlay);

    var full = new Image();
    full.onload = function () { if (zoom && zoom.img === copy) img.src = full.src; };
    full.src = trigger.getAttribute('href');

    trigger.classList.add('is-expanded');
    trigger.setAttribute('aria-expanded', 'true');
    zoom = { trigger: trigger, item: item, overlay: overlay, img: copy };
    void copy.offsetWidth;   // commit the starting position before animating
    overlay.classList.add('is-open');
    copy.style.transform = 'none';
  }

  function collapse(instant) {
    if (!zoom) return;
    var z = zoom;
    zoom = null;
    var done = function () {
      if (z.overlay.parentNode) z.overlay.parentNode.removeChild(z.overlay);
      z.trigger.classList.remove('is-expanded');
    };
    z.trigger.setAttribute('aria-expanded', 'false');
    var item = z.item;
    if (instant || !document.contains(item) || !item.getClientRects().length) { done(); return; }
    var cur = { left: parseFloat(z.img.style.left), top: parseFloat(z.img.style.top), width: parseFloat(z.img.style.width) };
    var r = item.getBoundingClientRect();
    placeFrom(z.img, { left: r.left + z.overlay.scrollLeft, top: r.top - barHeight() + z.overlay.scrollTop, width: r.width }, cur);
    z.overlay.classList.remove('is-open');
    var finished = false;
    var end = function () { if (!finished) { finished = true; done(); } };
    z.img.addEventListener('transitionend', end);
    setTimeout(end, 360);
  }

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest ? e.target.closest('[data-inspect]') : null;
    if (zoom) {
      if (trigger || e.target.closest('.doc-zoom')) e.preventDefault();
      collapse(false);
      return;
    }
    if (!trigger) return;
    e.preventDefault();
    expand(trigger);
  });
  document.addEventListener('keydown', function (e) {
    if (!zoom) return;
    if (e.key === 'Tab') { collapse(true); return; }
    var step = { ArrowUp: [0, -60], ArrowDown: [0, 60], ArrowLeft: [-60, 0], ArrowRight: [60, 0], PageUp: [0, -400], PageDown: [0, 400] }[e.key];
    if (step) { e.preventDefault(); zoom.overlay.scrollBy(step[0], step[1]); }   // keyboard panning
  });
  window.addEventListener('resize', function () { collapse(true); });
  window.addEventListener('hashchange', function () { collapse(true); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-inspect]'), function (a) {
    a.setAttribute('aria-expanded', 'false');
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || current() === -1) return;
    if (zoom) { e.preventDefault(); collapse(false); return; }   // Escape returns an expanded artifact first
    if (document.activeElement && document.activeElement.closest('.browser-bar')) return;
    e.preventDefault();
    close();
  });

  window.addEventListener('hashchange', function () {
    if (current() === -1) openedHere = false;
    render(true);
  });
  window.addEventListener('popstate', function () { render(false); });

  render(current() !== -1);
})();
