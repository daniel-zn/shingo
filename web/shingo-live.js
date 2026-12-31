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
   Overlays: shingo.dialog({…}) → promise, [data-menu="id"] opens a .menu, shingo.palette(items) answers ⌘K / Ctrl K.
   Controls: .keycap[data-hold] must be held (sg:hold), .stable rows and rails take the keyboard.
   Content added later (a router, React, a fetch) is wired with shingo.mount(root); it is safe to call again.
   API: window.shingo.{mount(root), telex(stack, state, msg, time), clock(date), wipe(el, fn), scramble(region), decode(el, weight),
   decodeOnChange(el), setFigure(el, text), dialog(opts), palette(items), reduce}. */
(function () {
  // reduced motion is read live: turning it on in System Settings stops the page there and then
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }, reduce = mq.matches;
  if (mq.addEventListener) mq.addEventListener('change', function (e) { reduce = e.matches; });

  /* ---------- wiring: each element is wired once, however often mount() runs ---------- */
  var wired = new WeakMap();
  /* a table wider than its sheet scrolls sideways: give the keyboard a way in, only while there is something to scroll to */
  function wireWrap(wrap) {
    function check() {
      var wide = wrap.scrollWidth > wrap.clientWidth + 1 && !wrap.querySelector('a[href], button, input, select, [tabindex="0"]');
      if (wide === wrap.hasAttribute('data-scrolls')) return;
      if (wide) {
        var cap = wrap.querySelector('caption');
        wrap.setAttribute('data-scrolls', ''); wrap.tabIndex = 0; wrap.setAttribute('role', 'group');
        if (!wrap.hasAttribute('aria-label')) wrap.setAttribute('aria-label', (cap ? cap.textContent.trim() : 'Table') + ', scrolls sideways');
      } else { wrap.removeAttribute('data-scrolls'); wrap.removeAttribute('tabindex'); wrap.removeAttribute('role'); }
    }
    check();
    if (window.ResizeObserver) { var ro = new ResizeObserver(check); ro.observe(wrap); if (wrap.firstElementChild) ro.observe(wrap.firstElementChild); }
  }

  function each(root, sel, fn) {
    var list = Array.prototype.slice.call(root.querySelectorAll(sel));
    if (root.matches && root.matches(sel)) list.unshift(root);
    list.forEach(function (el) {
      var seen = wired.get(el) || {}; if (seen[sel]) return;
      if (fn(el) === false) return;                           // not ready (a table whose rows come later): the next mount asks again
      seen[sel] = 1; wired.set(el, seen);
    });
  }
  // a timer that belongs to an element: it rests while the tab is hidden or motion is reduced, and ends when the element leaves the page
  function every(el, ms, fn) {
    var id = setInterval(function () { if (!el.isConnected) clearInterval(id); else if (!document.hidden && !reduce) fn(); }, ms);
    return id;
  }
  function make(tag, cls, text, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }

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
  function liveReadouts(root) {
    each(root, '.sg-fig.live-down', function (el) {
      var p = (el.getAttribute('aria-label') || '0:00').split(':'), t = (+p[0]) * 60 + (+p[1]), t0 = t;
      every(el, 1000, function () { t = t > 0 ? t - 1 : t0; setSeg(el, pad(Math.floor(t / 60), 2) + ':' + pad(t % 60, 2)); });
    });
    each(root, '.sg-fig.live-up', function (el) {
      var v = parseInt(el.getAttribute('aria-label'), 10), len = String(v).length;
      every(el, 1400, function () { if (Math.random() < .5) { v += 1 + Math.floor(Math.random() * 3); setSeg(el, pad(v % Math.pow(10, len), len)); } });
    });
    each(root, '.live-coord', function (el) {
      var base = el.textContent;
      every(el, 1600, function () {
        el.textContent = base.replace(/(\d+\.)(\d)(\d)/g, function (_, a, b, c) { return a + b + ((+c + Math.floor(Math.random() * 3) + 9) % 10); });
      });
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

  /* ---------- telex: type a notification in ----------
     The line types itself for the eye; a screen reader gets the whole sentence once. */
  var NAME = { ok: 'nominal', warn: 'caution', fault: 'fault', off: 'offline', busy: 'syncing' };
  function telex(stack, state, msg, time, quiet) {
    var t = make('div', 'telex' + (state === 'fault' ? ' telex--fault' : ''));
    if (!quiet) t.setAttribute('role', state === 'fault' ? 'alert' : 'status');
    var st = make('span', 'state state--' + state, NAME[state] || state, t), m = make('span', 'telex-m', '', t), at = make('span', 'telex-t', time || clock(), t);
    m.setAttribute('aria-hidden', 'true'); make('span', 'sg-vh', msg, t);
    stack.insertBefore(t, stack.firstChild);
    while (stack.children.length > (+stack.getAttribute('data-telex-max') || 4)) stack.lastChild.remove();
    if (reduce) { m.textContent = msg; return t; }
    var i = 0;
    scramble(st, 'touch');
    (function type() { m.textContent = msg.slice(0, ++i) + (i < msg.length ? '▮' : ''); if (i < msg.length) setTimeout(type, 14 + Math.random() * 30); else scramble(at, 'data'); })();
    return t;
  }
  window.shingoTelex = telex;
  var shingo = window.shingo = window.shingo || {};
  Object.assign(shingo, { mount: mount, telex: telex, clock: clock, setFigure: setSeg, dialog: dialog, palette: palette,
    wipe: function (el, fn) { if (reduce) { if (fn) fn(); return; } wipe(el, fn); }, scramble: function (el) { if (!reduce) scrambleScreen(el); },
    decode: function (el, weight) { scramble(el, weight); }, decodeOnChange: decodeOnChange });
  Object.defineProperty(shingo, 'reduce', { get: function () { return reduce; }, configurable: true });

  /* ---------- dialog: a second sheet on the page ----------
     shingo.dialog({ code, title, body (text or node), actions: [{ label, value, kind }] }) resolves to the chosen value, or null on Esc.
     The last action is the primary; the first one listed keeps things as they are and takes the focus. */
  function dialog(o) {
    return new Promise(function (done) {
      var d = make('dialog', 'dlg'), h = make('header', 'dlg-h', null, d), id = 'dlg-' + Math.random().toString(36).slice(2, 8);
      make('span', 'u-code', o.code || '', h); make('h2', '', o.title, h).id = id;
      make('div', o.divider || 'hazard', null, d);
      var b = make('div', 'dlg-b', null, d), f = make('footer', 'dlg-f', null, d);
      if (o.body && o.body.nodeType) b.appendChild(o.body); else (Array.isArray(o.body) ? o.body : [o.body || '']).forEach(function (p) { make('p', '', p, b); });
      d.setAttribute('aria-labelledby', id);
      (o.actions || [{ label: 'Close', value: null }]).forEach(function (a, i, all) {
        var x = make('button', 'btn btn--' + (a.kind || (i === all.length - 1 ? 'print' : 'ghost')), a.label, f); x.type = 'button';
        x.addEventListener('click', function () { d.returnValue = 'x'; d.close(); done(a.value === undefined ? a.label : a.value); });
      });
      d.addEventListener('cancel', function (e) { if (o.sticky) e.preventDefault(); });
      d.addEventListener('close', function () { d.remove(); done(null); });
      d.addEventListener('click', function (e) { if (e.target === d && !o.sticky) { var r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } });
      document.body.appendChild(d); mount(d); d.showModal(); scramble(h, 'title');
    });
  }

  /* ---------- command palette ----------
     shingo.palette([{ group, label, hint, keys, words, run }]) or shingo.palette(function () { return items; }) binds ⌘K / Ctrl K.
     Every .search field that prints a ⌘K cap opens it too. Matching ranks a word start over a middle, and a middle over scattered letters. */
  var pal = null, source = null;
  function score(q, item) {
    var text = (item.label + ' ' + (item.words || '') + ' ' + (item.hint || '')).toLowerCase(), lab = item.label.toLowerCase(), total = 0;
    var ok = q.split(/\s+/).every(function (w) {
      var i = lab.indexOf(w), j = text.indexOf(w);
      if (i === 0) total += 100; else if (i > 0) total += /[^a-z0-9]/.test(lab[i - 1]) ? 70 : 40; else if (j >= 0) total += /[^a-z0-9]/.test(text[j - 1] || ' ') ? 30 : 12;
      else { if (w.length < 3) return false; var k = 0; for (var c = 0; c < lab.length && k < w.length; c++) if (lab[c] === w[k]) k++; if (k < w.length) return false; total += 4; }
      return true;
    });
    return ok ? total - lab.length / 100 : -1;
  }
  function palette(items) { source = items; return { open: openPalette }; }
  function openPalette(prefill) {
    if (!source || (pal && pal.open)) return;
    var all = typeof source === 'function' ? source() : source, shown = [], cur = 0, back = document.activeElement;
    pal = make('dialog', 'dlg cmdk'); pal.setAttribute('aria-label', 'Command palette');
    var q = make('label', 'cmdk-q', null, pal); q.innerHTML = '<svg aria-hidden="true"><use href="#g-i-scan"/></svg>';
    var inp = make('input', '', null, q); inp.placeholder = 'Type a command or a place'; inp.type = 'text'; inp.autocomplete = 'off'; inp.spellcheck = false;
    make('kbd', '', 'Esc', q);
    var list = make('div', 'cmdk-l', null, pal), foot = make('div', 'cmdk-f', null, pal); list.id = 'cmdk-l'; list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', 'Results');
    ['↑ ↓ move', '↵ run', 'esc close'].forEach(function (t) { make('span', '', t, foot); });
    var count = make('span', '', '', foot); count.style.marginLeft = 'auto'; count.setAttribute('role', 'status');
    inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-expanded', 'true'); inp.setAttribute('aria-controls', 'cmdk-l'); inp.setAttribute('aria-autocomplete', 'list'); inp.setAttribute('aria-label', 'Search commands');
    function mark(i) {
      if (!shown.length) { inp.removeAttribute('aria-activedescendant'); return; }
      cur = (i + shown.length) % shown.length;
      list.querySelectorAll('.arow').forEach(function (r, k) { r.setAttribute('aria-selected', String(k === cur)); if (k === cur) { r.scrollIntoView({ block: 'nearest' }); inp.setAttribute('aria-activedescendant', r.id); } });
    }
    function fill() {
      var term = inp.value.trim().toLowerCase(), group = null; list.textContent = '';
      shown = term ? all.map(function (it) { return { it: it, s: score(term, it) }; }).filter(function (r) { return r.s >= 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 40).map(function (r) { return r.it; }) : all.filter(function (it) { return !it.deep; });
      shown.forEach(function (it, i) {
        if (!term && it.group !== group) { group = it.group; var gh = make('div', 'arow-head', null, list); gh.setAttribute('role', 'presentation'); make('span', '', group, gh); }
        var r = make('div', 'arow', null, list); r.id = 'cmdk-' + i; r.setAttribute('role', 'option');
        make('span', 'arow__label', it.label, r);
        if (it.hint || (term && it.group)) make('span', 'arow__val', it.hint || it.group, r);
        if (it.keys) make('kbd', '', it.keys, r);
        r.addEventListener('click', function () { run(it); });
        r.addEventListener('pointermove', function () { if (cur !== i) mark(i); });
      });
      if (!shown.length) make('div', 'cmdk-0', 'Nothing matches “' + inp.value.trim() + '”. Try a shorter word.', list);
      count.textContent = shown.length + (shown.length === 1 ? ' result' : ' results');
      mark(0); if (!term) list.scrollTop = 0;
    }
    function run(it) { back = null; pal.close(); it.run(); }
    inp.addEventListener('input', fill);
    pal.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || (e.key === 'n' && e.ctrlKey)) { e.preventDefault(); mark(cur + 1); }
      else if (e.key === 'ArrowUp' || (e.key === 'p' && e.ctrlKey)) { e.preventDefault(); mark(cur - 1); }
      else if (e.key === 'Enter' && shown[cur] && !e.isComposing) { e.preventDefault(); run(shown[cur]); }
    });
    pal.addEventListener('click', function (e) { if (e.target === pal) pal.close(); });
    pal.addEventListener('close', function () { pal.remove(); pal = null; if (back && back.focus) back.focus(); });
    document.body.appendChild(pal); inp.value = prefill || ''; fill(); pal.showModal(); inp.focus();
  }
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k' && source) { e.preventDefault(); if (pal) pal.close(); else openPalette(); }
  });

  /* ---------- menu: [data-menu="id"] opens the .menu with that id, under its control ---------- */
  function wireMenu(btn) {
    var m = document.getElementById(btn.getAttribute('data-menu')); if (!m) return;
    if (!m.hasAttribute('popover')) m.setAttribute('popover', 'auto');
    m.setAttribute('role', 'menu'); btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', m.id);
    function rows() { return Array.prototype.slice.call(m.querySelectorAll('.arow:not([disabled])')); }
    rows().forEach(function (r) { r.setAttribute('role', 'menuitem'); r.tabIndex = -1; });
    if (btn.popoverTargetElement !== undefined && btn.tagName === 'BUTTON') btn.popoverTargetElement = m;   // the platform handles open, close and light dismiss
    else btn.addEventListener('click', function () { m.togglePopover(); });
    m.addEventListener('toggle', function (e) {
      var open = e.newState === 'open'; btn.setAttribute('aria-expanded', String(open));
      if (!open) return;
      var b = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, below = b.bottom + 6 + h <= innerHeight - 8;
      m.style.left = Math.max(12, Math.min(b.left, innerWidth - w - 12)) + 'px'; m.style.top = (below ? b.bottom + 6 : Math.max(8, b.top - h - 6)) + 'px';
      var f = rows()[0]; if (f) f.focus();
    });
    m.addEventListener('keydown', function (e) {
      var r = rows(), i = r.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: r.length - 1 }[e.key];
      if (to != null) { e.preventDefault(); r[(to + r.length) % r.length].focus(); }
      else if (e.key === 'Tab') m.hidePopover();
      else if (e.key.length === 1 && /\S/.test(e.key)) { var hit = r.slice(i + 1).concat(r).find(function (x) { return x.textContent.trim().toLowerCase().indexOf(e.key.toLowerCase()) === 0; }); if (hit) hit.focus(); }
    });
    m.addEventListener('click', function (e) {
      var r = e.target.closest('.arow'); if (!r) return;
      m.hidePopover(); btn.focus();
      btn.dispatchEvent(new CustomEvent('sg:menu', { bubbles: true, detail: { value: r.getAttribute('data-value') || r.textContent.trim() } }));
    });
  }

  /* ---------- hold: a .keycap[data-hold="1000"] fires sg:hold only once it has been held that long ---------- */
  function wireHold(key) {
    var ms = +key.getAttribute('data-hold') || 1000, t0 = 0, on = false;
    function step() {
      if (!on) return;
      var f = Math.min(1, (performance.now() - t0) / ms);
      key.style.setProperty('--hold', (reduce ? Math.floor(f * 4) * 25 : f * 100) + '%');   // quarters when motion is reduced
      if (f < 1) { requestAnimationFrame(step); return; }
      stop(); key.dispatchEvent(new CustomEvent('sg:hold', { bubbles: true }));
    }
    function start() { if (on || key.disabled) return; on = true; t0 = performance.now(); key.classList.add('is-held'); step(); }
    function stop() { on = false; key.classList.remove('is-held'); key.style.setProperty('--hold', '0%'); }
    key.addEventListener('pointerdown', function (e) { if (e.button === 0) { try { key.setPointerCapture(e.pointerId); } catch (_) {} start(); } });
    ['pointerup', 'pointercancel', 'blur'].forEach(function (n) { key.addEventListener(n, stop); });
    key.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); start(); } });
    key.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') stop(); });
    key.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  /* ---------- spec-table selection: click, or arrows, Home and End; fires sg:row ---------- */
  function wireTable(tb) {
    var table = tb.closest('table');
    function rows() { return Array.prototype.slice.call(tb.querySelectorAll('tr:not([hidden])')); }
    if (!tb.querySelector('tr[aria-selected]')) return false;
    table.setAttribute('role', 'grid');
    function tab() { var r = rows(), s = r.find(function (x) { return x.getAttribute('aria-selected') === 'true'; }) || r[0]; tb.querySelectorAll('tr').forEach(function (x) { x.tabIndex = x === s ? 0 : -1; }); }
    function pick(r, focus) {
      if (r.getAttribute('aria-selected') !== 'true') {
        tb.querySelectorAll('tr').forEach(function (x) { x.setAttribute('aria-selected', x === r ? 'true' : 'false'); });
        scramble(r, 'touch'); r.dispatchEvent(new CustomEvent('sg:row', { bubbles: true, detail: { index: rows().indexOf(r), id: r.getAttribute('data-id') } }));
      }
      tab(); if (focus) r.focus();
    }
    tab();
    tb.addEventListener('click', function (e) { var r = e.target.closest('tr'); if (r && !e.target.closest('button, a, input, select, label')) pick(r); });
    tb.addEventListener('keydown', function (e) {
      if (e.target.closest('tr') !== e.target) return;
      var r = rows(), i = r.indexOf(e.target), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: r.length - 1 }[e.key];
      if (to == null) return;
      e.preventDefault(); pick(r[Math.max(0, Math.min(r.length - 1, to))], true);
    });
  }

  var FEED = [['ok', 'Relay 04 sealed · keys rotated'], ['warn', 'Relay 03 latency 212 ms · rerouting'], ['ok', 'Unit AX-04 firmware 4.2.1 verified'],
              ['fault', 'Relay 07 lost · kill switch engaged'], ['ok', 'Relay 07 restored · 31 ms'], ['busy', 'Syncing ledger · 7 / 10 packets']];

  // a region decodes when half of it, or most of a screenful of it, has arrived
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting && (e.intersectionRatio >= .5 || e.intersectionRect.height > innerHeight * .4)) { if (!reduce) scrambleScreen(e.target); io.unobserve(e.target); } });
  }, { threshold: [.05, .2, .5] }) : null;

  /* ---------- mount: wire everything inside root (the whole page by default) ---------- */
  function mount(root) {
    root = root || document;
    each(root, '[data-telex-feed]', function (stack) {
      var k = 0, at = new Date(2026, 10, 17, 9, 41);
      function next() { var f = FEED[k++ % FEED.length]; at = new Date(at.getTime() + (1 + Math.floor(Math.random() * 3)) * 60000); telex(stack, f[0], f[1], clock(at), true); }   // a demo feed stays quiet to screen readers
      next(); next();
      every(stack, 3200, next);
    });
    each(root, '[data-telex-send]', function (btn) {
      btn.addEventListener('click', function () {
        var stack = document.getElementById(btn.getAttribute('data-telex-send')), f = FEED[Math.floor(Math.random() * FEED.length)], d = new Date();
        telex(stack, f[0], f[1], clock(d));
      });
    });
    /* steppers and spec-table selection */
    each(root, '.stepper', function (st) {
      var out = st.querySelector('output'), b = st.querySelectorAll('button'), min = +(st.dataset.min || 0), max = +(st.dataset.max || 99);
      var v = +out.textContent;   // the true value; the text may be mid-decode
      function set(n) { if (n === v) return; v = n; out.textContent = n; scramble(out, 'touch'); st.dispatchEvent(new CustomEvent('sg:change', { bubbles: true, detail: { value: n } })); }
      b[0].addEventListener('click', function () { set(Math.max(min, v - 1)); });
      b[1].addEventListener('click', function () { set(Math.min(max, v + 1)); });
    });
    each(root, '.stable:not(.stable--tight) tbody', wireTable);
    each(root, '.stable-wrap', wireWrap);
    each(root, '[data-menu]', wireMenu);
    each(root, '.keycap[data-hold]', wireHold);
    /* cut-plate fader / slider: linear drag, keyboard steps, tap-to-mute toggle (zero easing) */
    each(root, '.sg-fader-plate, .sg-slider', function (plate) {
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
    each(root, '[data-tile-toggle]', function (tile) {
      tile.addEventListener('click', function () {
        var on = tile.classList.toggle('sg-tile--signal');
        tile.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
    /* swipeable selector rail: direct horizontal pointer drag, live scroll-track thumb & edge overflow ticks */
    var RAIL_SLOP = 6;
    each(root, '.sg-rail', function (rail) {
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
    each(root, '.arow-list:not(.menu)', function (list) {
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
    each(root, '[data-toast-cycle]', function (btn) {
      var k = 0;
      btn.addEventListener('click', function () {
        var box = document.getElementById(btn.getAttribute('data-toast-cycle')); if (!box) return;
        var item = TOASTS[++k % TOASTS.length], tag = box.querySelector('.toast__tag'), msg = box.querySelector('.toast__msg');
        if (tag) { tag.textContent = item[0]; scramble(tag, 'touch'); }
        if (msg) msg.textContent = item[1];
      });
    });

    /* ---------- wire up ---------- */
    each(root, '.scr, .con, [data-sg-live]', function (scr) {
      hud(scr);
      scr.querySelectorAll('.tabbar a, .con-rail a, .con-rail button').forEach(function (a) {
        // a tab without an address is a button: give it a role, a place in the tab order and the Enter key
        if (a.tagName === 'A' && !a.hasAttribute('href')) { a.setAttribute('role', 'button'); a.tabIndex = 0; a.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.click(); } }); }
        if (scr.hasAttribute('data-nav')) return;   // an app that routes its own views marks its shell data-nav
        a.addEventListener('click', function () {
          if (reduce) { scr.querySelectorAll('.tabbar a, .con-rail a, .con-rail button').forEach(function (x) { if (x === a) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); return; }
          wipe(scr, function () { scr.querySelectorAll('.tabbar a, .con-rail a, .con-rail button').forEach(function (x) { if (x === a) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); scrambleScreen(scr); });
        });
      });
    });
    each(root, '[data-decode-change]', function (el) { decodeOnChange(el, el.getAttribute('data-decode-change') || 'touch'); });
    each(root, '.mo-wipe', function (box) {
      var views = box.querySelectorAll('.mo-view'), i = 0;
      every(box, 2600, function () { wipe(box, function () { views[i].hidden = true; i = (i + 1) % views.length; views[i].hidden = false; scrambleScreen(box); }); });
    });
    liveReadouts(root);
    if (io) each(root, '.scr, .con, [data-sg-live], [data-decode-view]', function (s) { io.observe(s); });
    if (shingo.mountCharts) shingo.mountCharts(root);
  }

  /* touch: controls re-decode their label under a fine pointer (one listener for the page, so later content is covered) */
  if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
    document.addEventListener('pointerover', function (e) {
      var el = e.target.closest && e.target.closest('.btn, .keycap, .tabbar a, .con-rail a, .chip, .seg button, details.disclosure > summary');
      if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) scramble(el, 'touch');
    });
  }
  /* a search field that prints the ⌘K cap opens the palette when the cap is pressed */
  document.addEventListener('click', function (e) {
    var k = e.target.closest && e.target.closest('.search kbd'); if (k && source) { e.preventDefault(); openPalette(); }
  });
  mount(document);
})();
