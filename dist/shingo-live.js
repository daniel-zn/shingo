/* Shingō live layer: machine behaviour for the print system.
   - Decode: text resolves from glyph noise when it arrives, changes or is touched;
     titles slowest, then labels, then data, staggered down the screen.
   - Live readouts: figure counters and countdowns re-render in place.
   - Coordinates: the last digits of live coordinates drift.
   - Transitions: a hazard band wipes along the one diagonal between views.
   - HUD: a bracket reticle snaps to data under the pointer with a callout.
   Nothing eases: slides (wipe) are linear, state changes are stepped; all off under reduced motion.
   Content is complete at rest: nothing is hidden waiting for script.
   Scope: .scr (phone screen), .con (console) or any element with data-sg-live.
   Decode: regions decode on arrival (.scr, .con, [data-sg-live], [data-decode-view]); controls on hover;
   values on change ([data-decode-change]); opt a node out with [data-no-decode].
   Clock times are 12-hour ("9:41 AM"); timers and countdowns keep mm:ss.
   API: window.shingo.{telex(stack, state, msg, time), clock(date), wipe(el, fn), scramble(region), decode(el, weight), decodeOnChange(el)}. */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- figure readouts (mirror tools/build.py seg7) ---------- */
  function setSeg(el, text) {
    var hot = (el.getAttribute('data-hot') || '').split(',').filter(Boolean).map(Number);
    el.innerHTML = text.split('').map(function (ch, i) {
      return '<b class="' + (hot.indexOf(i) >= 0 ? 'hot' : '') + (/\d/.test(ch) ? '' : ' p') + '">' + ch + '</b>';
    }).join('');
    el.setAttribute('aria-label', text);
  }

  /* ---------- live readouts ---------- */
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function liveReadouts() {
    document.querySelectorAll('.sg-fig.live-down').forEach(function (svg) {
      var start = svg.getAttribute('aria-label'), p = start.split(':'), t = (+p[0]) * 60 + (+p[1]), t0 = t;
      setInterval(function () { t = t > 0 ? t - 1 : t0; setSeg(svg, pad(Math.floor(t / 60), 2) + ':' + pad(t % 60, 2)); }, 1000);
    });
    document.querySelectorAll('.sg-fig.live-up').forEach(function (svg) {
      var v = parseInt(svg.getAttribute('aria-label'), 10), len = String(v).length;
      setInterval(function () { if (Math.random() < .5) { v += 1 + Math.floor(Math.random() * 3); setSeg(svg, pad(v % Math.pow(10, len), len)); } }, 1400);
    });
    document.querySelectorAll('.live-coord').forEach(function (el) {
      var base = el.textContent;
      setInterval(function () {
        el.textContent = base.replace(/(\d+\.)(\d)(\d)/g, function (_, a, b, c) { return a + b + ((+c + Math.floor(Math.random() * 3) + 9) % 10); });
      }, 1600);
    });
  }

  /* ---------- decode ----------
     Information decodes when it ARRIVES (reveal), CHANGES (new value) or is TOUCHED (hover, select).
     Three weights, so the screen reads in order: titles slowest, then labels, then data.
     Noise keeps each character's class (digits flicker through digits, letters through hard
     capitals, kanji through kanji) so widths and structure hold; punctuation never scrambles.
     Each character locks at its own random moment; frames land unevenly (28–80 ms). */
  var NZ = { d: '023456789',   /* no 1: the other figures share one width, so noise never jumps */
            a: 'XKZNRVHEW#/', l: 'xkznrvhew#/', j: '信号経路保護暗中封鎖', o: '' };
  function cls(c) {
    if (c >= '0' && c <= '9') return 'd';
    if (/[A-ZÀ-Þ]/.test(c)) return 'a';
    if (/[a-zß-ÿ]/.test(c)) return 'l';
    if (/[぀-ヿ一-鿿]/.test(c)) return 'j';
    return 'o';
  }
  function noise(c) { var s = NZ[cls(c)]; return s ? s[Math.floor(Math.random() * s.length)] : c; }
  var SKIP = 'svg, input, textarea, select, option, script, style, .ticker, .telex-m, .live-coord, [data-no-decode]';
  // weight → total duration range (ms)
  var WEIGHT = { title: [320, 720], label: [160, 380], data: [200, 520], touch: [120, 260] };
  function scramble(el, weight, delay) {
    if (reduce) return;
    var w = WEIGHT[weight || 'title'], nodes = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) {
      var n = tw.currentNode;
      if (n.__sc || !n.nodeValue.trim() || (n.parentElement && n.parentElement.closest(SKIP))) continue;
      n.__sc = 1; nodes.push({ n: n, src: n.nodeValue });
    }
    if (!nodes.length) return;
    var total = w[0] + Math.random() * (w[1] - w[0]);
    nodes.forEach(function (o) {
      o.lock = Array.prototype.map.call(o.src, function () { return total * (.15 + .85 * Math.pow(Math.random(), .8)); });
      o.cur = Array.prototype.map.call(o.src, noise);
    });
    var t0;
    function frame() {
      var t = performance.now() - t0, done = true;
      nodes.forEach(function (o) {
        var s = '';
        for (var k = 0; k < o.src.length; k++) {
          var c = o.src[k];
          if (t >= o.lock[k] || cls(c) === 'o') { s += c; continue; }
          done = false;
          if (Math.random() < .45) o.cur[k] = noise(c);   // irregular flicker
          s += o.cur[k];
        }
        o.n.nodeValue = s;
      });
      if (done) { nodes.forEach(function (o) { o.n.nodeValue = o.src; o.n.__sc = 0; }); return; }
      setTimeout(frame, 28 + Math.random() * 52);
    }
    // hold the noise during the stagger delay, so nothing shows clear text and then breaks up
    nodes.forEach(function (o) { o.n.nodeValue = o.cur.join(''); });
    setTimeout(function () { t0 = performance.now(); frame(); }, delay || 0);
  }
  var DECODE = [
    ['title', '.u-title, .sg-display, .sech h2'],
    ['label', '.u-label > span, .nframe > b, .smx b, .u-code, .stable th, .u-foot b, .tabbar a, .con-rail a span, .inst h3 > span:first-child, .alpha-h .sg-cap, .sech-code, .coords > span, .dcall > b, .optrow, .btn, .keycap > span, details.disclosure > summary, .arow-head, .codebox__label, [data-decode="label"]'],
    ['data', '.sech .spaced, .alpha-h > .sg-mono, .dcall dd, .vstamp, .inst h3 > span:last-child, .u-span > span, .u-meta, .spec > span, .stable td.n, .stable td b, .stable td .sg-mono, .smx span, .u-foot span, .state, .nframe .sg-num, .toast__tag, .codebox__tag, .codebox__note, [data-decode="data"]']
  ];
  // decode everything in a region on arrival, top to bottom, staggered by weight then document order
  function scrambleScreen(scr) {
    var i = 0;
    DECODE.forEach(function (d, wi) {
      scr.querySelectorAll(d[1]).forEach(function (el) {
        scramble(el, d[0], Math.min(wi * 90 + i++ * 18, 700));
      });
    });
  }
  // values that change decode their new state
  // (the decoder's own writes land on locked nodes, so they never retrigger it)
  function decodeOnChange(el, weight) {
    if (reduce || !('MutationObserver' in window)) return;
    new MutationObserver(function () { scramble(el, weight || 'touch'); }).observe(el, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- transition: hazard wipe ---------- */
  function wipe(scr, mid) {
    var band = document.createElement('i'); band.className = 'sg-wipe'; band.setAttribute('aria-hidden', 'true');
    scr.appendChild(band);
    setTimeout(function () { if (mid) mid(); }, 240);
    setTimeout(function () { band.remove(); }, 520);
  }

  /* ---------- HUD reticle ---------- */
  var HUD_T = '.stable tbody tr, .stats3 > div, .nframe, .zones > .cells, .row, .set, .dataplate, .ticket, .pcard, .chamfer.scope, .smx > div, .lamps, .keypad .key, .map, .codebox, .toast';
  function label(el) {
    var t = (el.getAttribute('data-hud') || el.innerText || '').replace(/\s+/g, ' ').trim().toUpperCase();
    return t.length > 34 ? t.slice(0, 33) + '…' : t;
  }
  function hud(scr) {
    var box = document.createElement('div'); box.className = 'sg-hud'; box.hidden = true; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<i class="sg-hud-r brackets"></i><b class="sg-hud-l"></b>';
    scr.appendChild(box);
    var cur = null;
    function show(t) {
      if (t === cur) return; cur = t;
      if (!t) { box.hidden = true; return; }
      var r = t.getBoundingClientRect(), s = scr.getBoundingClientRect(), ph = scr.closest('.phone') || scr, z = parseFloat(getComputedStyle(ph).zoom) || 1;   // phones and the console are zoomed to fit
      var x = (r.left - s.left) / z, y = (r.top - s.top) / z, w = r.width / z, h = r.height / z;
      box.style.cssText = 'left:' + (x - 4) + 'px;top:' + (y - 4) + 'px;width:' + (w + 8) + 'px;height:' + (h + 8) + 'px';
      box.querySelector('b').textContent = label(t); scramble(box.querySelector('b'), 'touch');
      box.classList.toggle('flip', y < 120);
      box.hidden = false;
    }
    scr.addEventListener('pointermove', function (e) { var t = e.target.closest(HUD_T); show(t && scr.contains(t) ? t : null); });
    scr.addEventListener('pointerleave', function () { show(null); });
  }

  /* ---------- clock: times of day are 12-hour, "9:41 AM", never 24-hour ---------- */
  function clock(d) {
    d = d || new Date();
    var h = d.getHours(), m = d.getMinutes();
    return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM');
  }

  /* ---------- telex: type a notification in ---------- */
  function telex(stack, state, msg, time) {
    var t = document.createElement('div');
    t.className = 'telex' + (state === 'fault' ? ' telex--fault' : '');
    t.setAttribute('role', 'status');
    t.innerHTML = '<span class="state state--' + state + '">' + state.replace('ok', 'nominal') + '</span><span class="telex-m"></span><span class="telex-t">' + time + '</span>';
    stack.insertBefore(t, stack.firstChild);
    while (stack.children.length > 4) stack.lastChild.remove();
    var m = t.querySelector('.telex-m');
    if (reduce) { m.textContent = msg; return; }
    var i = 0;
    scramble(t.querySelector('.state'), 'touch');
    (function type() { m.textContent = msg.slice(0, ++i) + (i < msg.length ? '▮' : ''); if (i < msg.length) setTimeout(type, 14 + Math.random() * 30); else scramble(t.querySelector('.telex-t'), 'data'); })();
  }
  window.shingoTelex = telex;
  window.shingo = { telex: telex, clock: clock, wipe: function (el, fn) { wipe(el, fn); }, scramble: function (el) { scrambleScreen(el); },
    decode: function (el, weight) { scramble(el, weight); }, decodeOnChange: decodeOnChange, reduce: reduce };
  var FEED = [['ok', 'Relay 04 sealed · keys rotated'], ['warn', 'Relay 03 latency 212 ms · rerouting'], ['ok', 'Unit AX-04 firmware 4.2.1 verified'],
              ['fault', 'Relay 07 lost · kill switch engaged'], ['ok', 'Relay 07 restored · 31 ms'], ['busy', 'Syncing ledger · 7 / 10 packets']];
  document.querySelectorAll('[data-telex-feed]').forEach(function (stack) {
    var k = 0, at = new Date(2026, 10, 17, 9, 41);
    function next() { var f = FEED[k++ % FEED.length]; at = new Date(at.getTime() + (1 + Math.floor(Math.random() * 3)) * 60000); telex(stack, f[0], f[1], clock(at)); }
    next(); next();
    if (!reduce) setInterval(next, 3200);
  });
  document.querySelectorAll('[data-telex-send]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var stack = document.getElementById(btn.getAttribute('data-telex-send')), f = FEED[Math.floor(Math.random() * FEED.length)], d = new Date();
      telex(stack, f[0], f[1], clock(d));
    });
  });
  /* steppers and spec-table selection */
  document.querySelectorAll('.stepper').forEach(function (st) {
    var out = st.querySelector('output'), b = st.querySelectorAll('button'), min = +(st.dataset.min || 0), max = +(st.dataset.max || 99);
    var v = +out.textContent;   // the true value; the text may be mid-decode
    function set(n) { v = n; out.textContent = n; scramble(out, 'touch'); }
    b[0].addEventListener('click', function () { set(Math.max(min, v - 1)); });
    b[1].addEventListener('click', function () { set(Math.min(max, v + 1)); });
  });
  document.querySelectorAll('.stable:not(.stable--tight) tbody').forEach(function (tb) {
    tb.addEventListener('click', function (e) { var r = e.target.closest('tr'); if (!r) return; if (r.getAttribute('aria-selected') === 'true') return; tb.querySelectorAll('tr').forEach(function (x) { x.setAttribute('aria-selected', x === r ? 'true' : 'false'); }); scramble(r, 'touch'); });
  });
  /* cut-plate fader / slider: linear drag, keyboard steps, tap-to-mute toggle (zero easing) */
  document.querySelectorAll('.sg-fader-plate, .sg-slider').forEach(function (plate) {
    var track = plate.querySelector('.sg-fader__track'), valEl = plate.querySelector('[data-fader-value]'), tog = plate.querySelector('[data-fader-toggle]');
    if (!track) return;
    var min = +(track.getAttribute('aria-valuemin') || 0), max = +(track.getAttribute('aria-valuemax') || 100);
    var cur = +(plate.dataset.value || track.getAttribute('aria-valuenow') || 50);
    function setVal(n, unmute) {
      cur = Math.max(min, Math.min(max, Math.round(n)));
      var pct = max > min ? ((cur - min) / (max - min)) * 100 : 0;
      plate.style.setProperty('--v', pct + '%');
      plate.dataset.value = String(cur);
      track.setAttribute('aria-valuenow', String(cur));
      if (valEl) valEl.textContent = cur + '%';
      if (unmute && plate.classList.contains('is-muted')) {
        plate.classList.remove('is-muted');
        if (tog) tog.setAttribute('aria-pressed', 'false');
      }
      plate.dispatchEvent(new CustomEvent('sg:change', { bubbles: true, detail: { value: cur, muted: plate.classList.contains('is-muted') } }));
    }
    function fromClientX(x) {
      var r = track.getBoundingClientRect();
      if (r.width <= 0) return;
      var frac = Math.max(0, Math.min(1, (x - r.left) / r.width));
      setVal(min + frac * (max - min), true);
    }
    track.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (track.setPointerCapture) try { track.setPointerCapture(e.pointerId); } catch (_) {}
      fromClientX(e.clientX);
    });
    track.addEventListener('pointermove', function (e) {
      if (e.buttons & 1) fromClientX(e.clientX);
    });
    track.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 10 : 5;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setVal(cur - step, true); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setVal(cur + step, true); }
      else if (e.key === 'Home') { e.preventDefault(); setVal(min, true); }
      else if (e.key === 'End') { e.preventDefault(); setVal(max, true); }
    });
    if (tog) {
      tog.addEventListener('click', function () {
        var muted = plate.classList.toggle('is-muted');
        tog.setAttribute('aria-pressed', muted ? 'true' : 'false');
        plate.dispatchEvent(new CustomEvent('sg:mute', { bubbles: true, detail: { value: cur, muted: muted } }));
      });
    }
  });
  /* interactive signal action tiles */
  document.querySelectorAll('[data-tile-toggle]').forEach(function (tile) {
    tile.addEventListener('click', function () {
      var on = tile.classList.toggle('sg-tile--signal');
      tile.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  });
  /* swipeable selector rail: direct horizontal pointer drag, live scroll-track thumb & edge overflow ticks */
  var RAIL_SLOP = 6;
  document.querySelectorAll('.sg-rail').forEach(function (rail) {
    var vp = rail.querySelector('.sg-rail-viewport'), track = rail.querySelector('.sg-rail-track'), thumb = rail.querySelector('.sg-rail-thumb');
    if (!vp) return;
    function syncIndicator() {
      var cw = vp.clientWidth, sw = vp.scrollWidth, sl = vp.scrollLeft, max = Math.max(0, sw - cw);
      var hasOverflow = max > 1;
      rail.setAttribute('data-overflow', hasOverflow ? 'true' : 'false');
      rail.setAttribute('data-overflow-left', sl > 1 ? 'true' : 'false');
      rail.setAttribute('data-overflow-right', (max - sl) > 1 ? 'true' : 'false');
      if (track) track.hidden = !hasOverflow;
      if (thumb && hasOverflow && sw > 0) {
        var tw = Math.max(24, cw * (cw / sw));
        var tx = max > 0 ? (sl / max) * (cw - tw) : 0;
        thumb.style.width = tw + 'px';
        thumb.style.transform = 'translateX(' + tx + 'px)';
      }
    }
    var pointerId = null, downX = 0, startScroll = 0, dragging = false, suppressClick = false;
    function endDrag() {
      if (pointerId !== null && vp.hasPointerCapture && vp.hasPointerCapture(pointerId)) {
        try { vp.releasePointerCapture(pointerId); } catch (_) {}
      }
      pointerId = null;
      dragging = false;
      rail.classList.remove('is-dragging');
      if (suppressClick) setTimeout(function () { suppressClick = false; }, 0);
    }
    vp.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      pointerId = e.pointerId; downX = e.clientX; startScroll = vp.scrollLeft; dragging = false; suppressClick = false;
    });
    vp.addEventListener('pointermove', function (e) {
      if (pointerId === null || e.pointerId !== pointerId) return;
      var dx = e.clientX - downX;
      if (!dragging && Math.abs(dx) > RAIL_SLOP) {
        dragging = true; suppressClick = true;
        rail.classList.add('is-dragging');
        if (vp.setPointerCapture) try { vp.setPointerCapture(pointerId); } catch (_) {}
      }
      if (dragging) {
        e.preventDefault();
        vp.scrollLeft = startScroll - dx;
        syncIndicator();
      }
    });
    vp.addEventListener('pointerup', endDrag);
    vp.addEventListener('pointercancel', endDrag);
    vp.addEventListener('lostpointercapture', endDrag);
    vp.addEventListener('click', function (e) {
      if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
    }, true);
    vp.addEventListener('scroll', syncIndicator, { passive: true });
    if (track) {
      track.addEventListener('click', function (e) {
        var r = track.getBoundingClientRect(), max = Math.max(0, vp.scrollWidth - vp.clientWidth);
        if (r.width <= 0 || max <= 0) return;
        var ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        vp.scrollLeft = ratio * max;
        syncIndicator();
      });
    }
    if (rail.hasAttribute('data-rail-select')) {
      rail.addEventListener('click', function (e) {
        var item = e.target.closest('.sg-rail-item');
        if (!item || !rail.contains(item)) return;
        var items = Array.prototype.slice.call(rail.querySelectorAll('.sg-rail-item'));
        items.forEach(function (el) {
          var active = el === item;
          el.classList.toggle('is-active', active);
          el.classList.toggle('sg-tile--signal', active);
          el.setAttribute('aria-pressed', active ? 'true' : 'false');
          var sub = el.querySelector('.sg-tile__sub');
          if (sub && el.hasAttribute('data-idle-sub')) {
            var next = active ? (el.getAttribute('data-active-sub') || 'ACTIVE') : el.getAttribute('data-idle-sub');
            if (sub.textContent !== next) { sub.textContent = next; if (active) scramble(sub, 'touch'); }
          }
        });
        var lbl = item.querySelector('.sg-tile__label');
        rail.dispatchEvent(new CustomEvent('sg:select', {
          bubbles: true,
          detail: { index: items.indexOf(item), value: item.getAttribute('data-value') || '', label: lbl ? lbl.textContent.trim() : '' }
        }));
      });
    }
    vp.addEventListener('keydown', function (e) {
      var items = Array.prototype.slice.call(vp.querySelectorAll('.sg-rail-item')), i = items.indexOf(document.activeElement);
      if (i < 0) return;
      var next = -1;
      if (e.key === 'ArrowRight') next = Math.min(items.length - 1, i + 1);
      else if (e.key === 'ArrowLeft') next = Math.max(0, i - 1);
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = items.length - 1;
      if (next >= 0 && next !== i) {
        e.preventDefault();
        items[next].focus();
        items[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
        syncIndicator();
      }
    });
    if ('ResizeObserver' in window) new ResizeObserver(syncIndicator).observe(vp);
    else window.addEventListener('resize', syncIndicator);
    syncIndicator();
  });
  /* action lists: single active row + arrow-key navigation */
  document.querySelectorAll('.arow-list').forEach(function (list) {
    function activate(row, focus) {
      list.querySelectorAll('.arow').forEach(function (x) { x.removeAttribute('aria-current'); x.classList.remove('is-active'); });
      row.setAttribute('aria-current', 'true');
      if (focus) row.focus();
      scramble(row, 'touch');
    }
    list.addEventListener('click', function (e) { var r = e.target.closest('.arow'); if (r && list.contains(r)) activate(r, false); });
    list.addEventListener('keydown', function (e) {
      var rows = Array.prototype.slice.call(list.querySelectorAll('.arow')), i = rows.indexOf(document.activeElement);
      if (i < 0) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); activate(rows[(i + 1) % rows.length], true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); activate(rows[(i - 1 + rows.length) % rows.length], true); }
      else if (e.key === 'Home') { e.preventDefault(); activate(rows[0], true); }
      else if (e.key === 'End') { e.preventDefault(); activate(rows[rows.length - 1], true); }
    });
  });
  /* toast demo cycle */
  var TOASTS = [['SYNC', 'Relay 04 sealed · keys rotated'], ['LINK', 'Handshake verified · session active'], ['UNIT', 'Firmware 4.2.1 checksum nominal']];
  document.querySelectorAll('[data-toast-cycle]').forEach(function (btn) {
    var k = 0;
    btn.addEventListener('click', function () {
      var box = document.getElementById(btn.getAttribute('data-toast-cycle')); if (!box) return;
      var item = TOASTS[++k % TOASTS.length], tag = box.querySelector('.toast__tag'), msg = box.querySelector('.toast__msg');
      if (tag) { tag.textContent = item[0]; scramble(tag, 'touch'); }
      if (msg) msg.textContent = item[1];
    });
  });

  /* ---------- wire up ---------- */
  document.querySelectorAll('.scr, .con, [data-sg-live]').forEach(function (scr) {
    hud(scr);
    scr.querySelectorAll('.tabbar a, .con-rail a').forEach(function (a) {
      a.addEventListener('click', function () {
        if (reduce) { scr.querySelectorAll('.tabbar a, .con-rail a').forEach(function (x) { x.toggleAttribute('aria-current', x === a); }); return; }
        wipe(scr, function () { scr.querySelectorAll('.tabbar a, .con-rail a').forEach(function (x) { x.toggleAttribute('aria-current', x === a); }); scrambleScreen(scr); });
      });
    });
  });
  /* touch: controls re-decode their label under a fine pointer; values marked data-decode-change decode when they change */
  if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
    document.addEventListener('pointerover', function (e) {
      var el = e.target.closest && e.target.closest('.btn, .keycap, .tabbar a, .con-rail a, .chip, .seg button, details.disclosure > summary');
      if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) scramble(el, 'touch');
    });
  }
  document.querySelectorAll('[data-decode-change]').forEach(function (el) { decodeOnChange(el, el.getAttribute('data-decode-change') || 'touch'); });
  document.querySelectorAll('.mo-wipe').forEach(function (box) {
    var views = box.querySelectorAll('.mo-view'), i = 0;
    if (reduce) return;
    setInterval(function () { wipe(box, function () { views[i].hidden = true; i = (i + 1) % views.length; views[i].hidden = false; scrambleScreen(box); }); }, 2600);
  });
  if (reduce) return;
  liveReadouts();
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { scrambleScreen(e.target); io.unobserve(e.target); } }); }, { threshold: .5 });
    document.querySelectorAll('.scr, .con, [data-sg-live], [data-decode-view]').forEach(function (s) { io.observe(s); });
  }
})();
