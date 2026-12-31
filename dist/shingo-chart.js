/* Shingō data: charts printed in one ink.
   Series are told apart by impression (README rule 21), in a fixed order: solid, screen, keyline, tone.
   Coral marks one thing: the samples that break the limit, or, when none do, the latest reading.
   Traces are stepped (a sample holds until the next); nothing is smoothed, eased or animated.

   shingo.chart(el, spec) → { set(patch), push(values, xLabel), spec }     or declare it: <figure class="chart" data-chart='{…}'>
     type     'trace' | 'columns' | 'bars' | 'halftone' | 'strip'
     title, unit
     x        labels, one per sample                                       (trace, columns)
     series   [{ name, data: [number|null…], print? }]                     (trace, columns)
     limit    { name, value }      max   fixed top of the scale            (trace, columns)
     rows     [{ name, value, hot? }]                                      (bars)
     rows     ['Mon'…], cols ['12 AM'…], data [[number…]…]                 (halftone)
     rows     [{ name, states: ['ok'|'warn'|'fault'|'off'|'busy'…], note }] (strip)
     table    false hides the plot / table switch
   Every plot reads out under the pointer, answers the arrow keys, and can be turned into a table.
   shingo.spark(numbers, { span }) → a stepped trace for a table cell (an <svg class="spark">). */
(function () {
  var NS = 'http://www.w3.org/2000/svg', ORDER = ['solid', 'screen', 'keyline', 'tone'], uid = 0, live = new WeakMap();
  var STATE = { ok: 'Nominal', warn: 'Caution', fault: 'Fault', off: 'Offline', busy: 'Syncing' };

  function svg(tag, at, parent) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (parent) parent.appendChild(e); return e; }
  function el(tag, cls, text, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
  function px(n) { return Math.round(n * 100) / 100; }
  function num(v) {
    if (v == null) return '—';
    var a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M';
    if (a >= 1e4) return (v / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'K';
    return v.toLocaleString('en-US', { maximumFractionDigits: a < 100 ? 1 : 0 });
  }
  function withUnit(v, u) { return v == null ? '—' : num(v) + (u ? (u === '%' ? '' : ' ') + u : ''); }
  // a clean top for the scale that divides into clean halves
  function top(max) {
    if (!(max > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log(max) / Math.LN10)), m = max / p, s = [1, 1.6, 2, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < s.length; i++) if (m <= s[i] + 1e-9) return s[i] * p;
    return 10 * p;
  }
  function print(s, i) { return s.print || ORDER[Math.min(i, 3)]; }

  function chart(root, spec) {
    if (live.has(root)) { live.get(root).set(spec); return live.get(root); }
    spec = Object.assign({}, spec);
    var id = 'sg-hatch-' + (++uid), at = -1, asTable = false, points = [], W = 0;
    root.classList.add('chart', 'chart-' + spec.type);
    root.textContent = '';
    var head = el('figcaption', 'chart-h', null, root), title = el('b', '', '', head), unit = el('small', '', '', head), sw = null;
    var keys = el('ul', 'chart-k', null, root), plot = el('div', 'chart-p', null, root), sheet = el('div', 'stable-wrap', null, root), say = el('div', 'sg-vh', null, root);
    var out = el('div', 'chart-r'); out.hidden = true;
    say.setAttribute('aria-live', 'polite'); sheet.hidden = true; plot.tabIndex = 0; plot.setAttribute('role', 'img');
    if (spec.table !== false) {
      sw = el('button', 'chart-t', 'Table', head); sw.type = 'button'; sw.setAttribute('aria-pressed', 'false');
      sw.addEventListener('click', function () { asTable = !asTable; sw.textContent = asTable ? 'Plot' : 'Table'; sw.setAttribute('aria-pressed', String(asTable)); draw(); });
    }

    /* ---------- the plots ---------- */
    function hotSet(data) {                                   // what prints coral: breaks of the limit, else the last sample
      var hot = {}, any = false, lim = spec.limit && spec.limit.value, last = -1;
      data.forEach(function (v, i) { if (v == null) return; last = i; if (lim != null && v > lim) { hot[i] = any = true; } });
      if (!any && last >= 0 && spec.signal !== 'limit') hot[last] = true;
      return hot;
    }
    function scale(w, h, right) {
      var ser = spec.series, n = Math.max.apply(null, ser.map(function (s) { return s.data.length; })), sums = [], big = 0;
      ser.forEach(function (s) { s.data.forEach(function (v, i) { v = v || 0; sums[i] = (sums[i] || 0) + v; big = Math.max(big, spec.stack ? sums[i] : v); }); });
      if (spec.limit) big = Math.max(big, spec.limit.value * 1.08);
      var max = spec.max || top(big), box = { l: 38, t: 8, r: w - right, b: h - 20 };
      return { n: n, max: max, box: box, step: (box.r - box.l) / n, y: function (v) { return px(box.b - Math.max(0, Math.min(1, v / max)) * (box.b - box.t)); } };
    }
    function frame(g, k) {
      [0, .5, 1].forEach(function (f) {
        var y = k.y(k.max * f);
        svg('line', { x1: k.box.l, x2: k.box.r, y1: y, y2: y, 'class': f ? 'grid' : 'base' }, g);
        svg('text', { x: k.box.l - 8, y: y + 3.5, 'text-anchor': 'end' }, g).textContent = num(k.max * f);
      });
      var xs = spec.x || [], m = Math.floor((k.n - 1) / 2), ends = [[0, 'start', k.box.l], [k.n - 1, 'end', k.box.r]];
      if (k.box.r - k.box.l > 260 && k.n > 4) ends.splice(1, 0, [m, 'middle', k.box.l + (m + .5) * k.step]);
      if (spec.type === 'columns' && xs.length) {             // as many column names as fit, never fewer than the ends
        var wide = Math.max.apply(null, xs.map(function (x) { return String(x).length; })) * 6.05 + 8, nth = Math.ceil(wide / k.step);
        if (nth < k.n / 2) ends = xs.map(function (_, i) { return [i, 'middle', k.box.l + (i + .5) * k.step]; }).filter(function (e) { return e[0] % nth === 0; });
      }
      ends.forEach(function (e) { if (xs[e[0]] != null) svg('text', { x: px(e[2]), y: k.box.b + 15, 'text-anchor': e[1] }, g).textContent = xs[e[0]]; });
    }
    function limit(g, k, named) {                             // the rule prints under a trace and over columns; its name and number print last
      if (!spec.limit) return;
      var y = k.y(spec.limit.value), t = spec.limit.name + ' ' + withUnit(spec.limit.value, spec.unit);
      if (!named) { svg('line', { x1: k.box.l, x2: k.box.r, y1: y, y2: y, 'class': 'limit' }, g); return; }
      // the name goes where the ink is not: over or under the rule, from the left edge to the right, wherever it covers the fewest samples
      var w = t.length * 6.05 + 8, best = null, mid = (k.box.l + k.box.r - w) / 2;
      [[k.box.l + 1, 0], [k.box.r - w, 0], [mid, 0], [k.box.l + 1, 1], [k.box.r - w, 1], [mid, 1]].forEach(function (p) {
        var a = y + (p[1] ? 2 : -15), b = a + 13, hits = b > k.box.b ? 99 : 0;
        for (var i = Math.max(0, Math.floor((p[0] - k.box.l) / k.step)); i < k.n && k.box.l + i * k.step < p[0] + w; i++) {
          var v = spec.series[0].data[i]; if (v == null) continue;
          if (spec.type === 'columns' ? k.y(v) < b : k.y(v) > a - 3 && k.y(v) < b + 3) hits++;
          var u = spec.series[0].data[i - 1]; if (spec.type !== 'columns' && u != null && (k.y(u) - a) * (k.y(v) - b) < 0) hits++;   // a riser through the label
        }
        if (!best || hits < best.hits) best = { hits: hits, x: p[0], y: a };
      });
      svg('rect', { 'class': 'f-ground', x: px(best.x), y: px(best.y), width: px(w), height: 13 }, g);
      svg('text', { x: px(best.x + 4), y: px(best.y + 10) }, g).textContent = t;
    }
    function defs(g) {
      var p = svg('pattern', { id: id, width: 4.5, height: 4.5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, svg('defs', {}, g));
      svg('line', { x1: 1, x2: 1, y1: 0, y2: 4.5, 'class': 'hatch' }, p);
    }
    function trace(g, w, h) {
      var k = scale(w, h, 62), paint = spec.series.map(function (s, i) { return { s: s, p: print(s, i) }; }), rank = { tone: 0, screen: 1, keyline: 2, solid: 3 };
      frame(g, k); limit(g, k);
      paint.slice().sort(function (a, b) { return rank[a.p] - rank[b.p]; }).forEach(function (o) {
        var line = '', area = '', open = false, x0 = 0;
        o.s.data.forEach(function (v, i) {
          var a = px(k.box.l + i * k.step), b = px(k.box.l + (i + 1) * k.step), y;
          if (v == null) { if (open) area += 'V' + k.box.b + 'H' + x0 + 'Z'; open = false; return; }
          y = k.y(v);
          if (!open) { line += 'M' + a + ' ' + y; area += 'M' + a + ' ' + k.box.b + 'V' + y; x0 = a; open = true; } else { line += 'V' + y; area += 'V' + y; }
          line += 'H' + b; area += 'H' + b;
        });
        if (open) area += 'V' + k.box.b + 'H' + x0 + 'Z';
        if (o.p === 'tone') svg('path', { d: area, 'class': 'f-tone' }, g);
        if (o.p === 'screen') svg('path', { d: area, fill: 'url(#' + id + ')' }, g);
        svg('path', { d: line, 'class': 'ln-' + o.p }, g);
      });
      var lead = spec.series[0].data, hot = hotSet(lead), last = -1;
      var over = '', on = false;                              // samples past the limit print over the line in coral, risers included
      lead.forEach(function (v, i) {
        if (v == null) { on = false; return; } last = i;
        if (!(hot[i] && spec.limit && v > spec.limit.value)) { on = false; return; }
        over += (on ? 'V' : 'M' + px(k.box.l + i * k.step) + ' ') + k.y(v) + 'H' + px(k.box.l + (i + 1) * k.step); on = true;
      });
      if (over) svg('path', { d: over, 'class': 'ln-hot' }, g);
      if (last >= 0) {                                        // the latest reading: a square on its sample, its figure in the margin
        var ly = k.y(lead[last]), lx = px(k.box.l + (last + 1) * k.step), calm = hot[last] || !Object.keys(hot).length;
        svg('rect', { x: lx - 5, y: ly - 6.5, width: 13, height: 13, 'class': 'f-ground' }, g);
        svg('rect', { x: lx - 3, y: ly - 4.5, width: 9, height: 9, 'class': calm ? 'f-hot' : 'f-solid' }, g);
        svg('text', { x: lx + 13, y: Math.max(k.box.t + 10, ly + 5.5), 'class': 'now' }, g).textContent = num(lead[last]);
      }
      limit(g, k, true);
      return k;
    }
    // a column's cut sits top-left; its top edge, read from the right corner, is the value
    function column(x, y, w, b) { var c = Math.max(0, Math.min(5, w / 3, b - y)); return 'M' + px(x) + ' ' + b + 'V' + px(y + c) + 'L' + px(x + c) + ' ' + px(y) + 'H' + px(x + w) + 'V' + b + 'Z'; }
    function columns(g, w, h) {
      var k = scale(w, h, 4), m = spec.stack ? 1 : spec.series.length, cw = Math.max(2, Math.min(24, (k.step - 4 - 2 * (m - 1)) / m)), hot = spec.series.length === 1 ? hotSet(spec.series[0].data) : {};
      frame(g, k);
      for (var i = 0; i < k.n; i++) {
        var x = k.box.l + (i + .5) * k.step - (cw * m + 2 * (m - 1)) / 2, base = 0;
        spec.series.forEach(function (s, j) {
          var v = s.data[i], p = print(s, j); if (v == null) return;
          var y = k.y(base + v), b = spec.stack && base ? k.y(base) - 2 : k.box.b, d;
          if (b - y < 1) y = b - 1;
          d = spec.stack && j < spec.series.length - 1 ? 'M' + px(x) + ' ' + b + 'V' + y + 'h' + px(cw) + 'V' + b + 'Z' : column(x, y, cw, b);
          if (hot[i]) svg('path', { d: d, 'class': 'f-hot' }, g);
          else if (p === 'screen') { svg('path', { d: d, fill: 'url(#' + id + ')' }, g); svg('path', { d: 'M' + px(x + Math.min(5, cw / 3)) + ' ' + px(y + .75) + 'H' + px(x + cw), 'class': 'ln-screen' }, g); }
          else if (p === 'keyline') svg('path', { d: column(x + .75, y + .75, cw - 1.5, b), 'class': 'f-keyline' }, g);
          else svg('path', { d: d, 'class': 'f-' + p }, g);
          if (spec.stack) base += v; else x += cw + 2;
        });
      }
      limit(g, k); limit(g, k, true);
      return k;
    }
    function bars() {
      var dl = el('dl', 'hbars', null, plot), max = spec.max || Math.max.apply(null, spec.rows.map(function (r) { return r.value || 0; }).concat(1));
      spec.rows.forEach(function (r) {
        el('dt', '', r.name, dl);
        var bar = el('i', r.hot ? 'hot' : '', null, el('dd', '', null, dl)); bar.style.setProperty('--v', px(100 * (r.value || 0) / max) + '%');
        el('dd', '', withUnit(r.value, spec.unit), dl);
      });
    }
    function halftone() {
      var box = el('div', 'halftone', null, plot), flat = [].concat.apply([], spec.data), max = spec.max || Math.max.apply(null, flat.concat(1e-9)), peak = flat.indexOf(Math.max.apply(null, flat)), n = spec.cols.length;
      box.style.setProperty('--cols', n); points = [];
      spec.rows.forEach(function (r, i) {
        el('span', '', r, box);
        spec.data[i].forEach(function (v, j) {
          var c = el('i', i * n + j === peak ? 'hot' : '', null, box), q = Math.ceil(8 * v / max) / 8;   // eight steps of coverage: a screen has a fixed set of dots
          c.style.setProperty('--d', px(Math.sqrt(Math.max(0, q)) * .92));
          points.push({ e: c, name: r + ' · ' + spec.cols[j], v: v });
        });
      });
      el('span', '', '', box);
      spec.cols.forEach(function (c, j) { var every = n > 12 ? 4 : n > 8 ? 2 : 1; el('span', 'x', j % every ? '' : c, box); });
    }
    function strip() {
      var box = el('div', 'strip', null, plot);
      spec.rows.forEach(function (r) {
        el('b', '', r.name, box);
        var run = el('div', '', null, box); r.states.forEach(function (s) { el('i', s === 'ok' ? '' : s, null, run); });
        el('span', '', r.note || '', box);
      });
    }

    /* ---------- key, table, summary ---------- */
    function legend() {
      keys.textContent = '';
      var list = [];
      if (spec.series && spec.series.length > 1) spec.series.forEach(function (s, i) { list.push([print(s, i), s.name]); });
      if (spec.type === 'halftone') list.push(['solid', 'Dot area = value'], ['hot', 'Peak']);
      if (spec.type === 'strip') list = [];
      keys.hidden = !list.length;
      list.forEach(function (l) { var li = el('li', '', null, keys); el('i', 'ck ck--' + l[0], null, li); li.appendChild(document.createTextNode(l[1])); });
    }
    function rows() {
      if (spec.type === 'bars') return [['', spec.unit || 'Value']].concat(spec.rows.map(function (r) { return [r.name, num(r.value)]; }));
      if (spec.type === 'halftone') return [[''].concat(spec.cols)].concat(spec.rows.map(function (r, i) { return [r].concat(spec.data[i].map(num)); }));
      if (spec.type === 'strip') return [['Unit'].concat(Object.keys(STATE).map(function (k) { return STATE[k]; }), 'Note')].concat(spec.rows.map(function (r) {
        return [r.name].concat(Object.keys(STATE).map(function (k) { return String(r.states.filter(function (s) { return s === k; }).length); }), r.note || ''); }));
      return [['Sample'].concat(spec.series.map(function (s) { return s.name; }))].concat((spec.x || spec.series[0].data).map(function (x, i) {
        return [spec.x ? x : String(i + 1)].concat(spec.series.map(function (s) { return num(s.data[i]); })); }));
    }
    function table() {
      sheet.textContent = '';
      var t = el('table', 'stable stable--tight', null, sheet), r = rows(), hr = el('tr', '', null, el('thead', '', null, t)), b = el('tbody', '', null, t);
      r[0].forEach(function (c, i) { var th = el('th', i ? 'n' : '', c, hr); th.scope = 'col'; });
      r.slice(1).forEach(function (line) { var tr = el('tr', '', null, b); line.forEach(function (c, i) { el('td', i ? 'n' : '', c, tr); }); });
    }
    function summary() {
      var s = spec.title + (spec.unit ? ', ' + spec.unit : '') + '. ';
      if (spec.series) s += spec.series.map(function (r) { var d = r.data.filter(function (v) { return v != null; }); return d.length ? r.name + ': latest ' + num(d[d.length - 1]) + ', low ' + num(Math.min.apply(null, d)) + ', high ' + num(Math.max.apply(null, d)) : r.name + ': no data'; }).join('. ') + '.';
      else if (spec.type === 'bars') s += spec.rows.map(function (r) { return r.name + ' ' + num(r.value); }).join(', ') + '.';
      else if (spec.type === 'strip') s += spec.rows.map(function (r) { return r.name + ' ' + (r.note || ''); }).join(', ') + '.';
      return s + (spec.series || spec.type === 'halftone' ? ' Arrow keys read each value.' : '');
    }

    /* ---------- the readout: pointer and keyboard say the same thing ---------- */
    var K = null;
    function read(i, quiet) {
      var total = K ? K.n : points.length;
      if (i < 0 || !total) { at = -1; out.hidden = true; if (cur) cur.setAttribute('visibility', 'hidden'); points.forEach(function (p) { p.e.removeAttribute('aria-current'); }); return; }
      at = i = Math.max(0, Math.min(total - 1, i));
      out.textContent = '';
      var x, y, text;
      if (K) {
        x = K.box.l + (i + .5) * K.step; y = K.box.t;
        text = spec.x ? String(spec.x[i]) : 'Sample ' + (i + 1);
        el('small', '', text, out);
        spec.series.forEach(function (s, j) { var r = el('div', '', null, out); if (spec.series.length > 1) el('i', 'ck ck--' + print(s, j), null, r); el('b', '', withUnit(s.data[i], spec.unit), r); if (spec.series.length > 1) el('span', '', s.name, r); text += ', ' + s.name + ' ' + withUnit(s.data[i], spec.unit); });
        cur.setAttribute('visibility', 'visible'); cur.setAttribute('x1', px(x)); cur.setAttribute('x2', px(x));
      } else {
        var p = points[i], a = p.e.getBoundingClientRect(), b = plot.getBoundingClientRect(), z = b.width / plot.offsetWidth || 1;
        points.forEach(function (q) { q.e.toggleAttribute('aria-current', q === p); });
        x = (a.left - b.left + a.width / 2) / z; y = (a.top - b.top) / z; text = p.name + ', ' + withUnit(p.v, spec.unit);
        el('small', '', p.name, out); el('b', '', withUnit(p.v, spec.unit), el('div', '', null, out));
      }
      out.hidden = false;
      var w = out.offsetWidth, right = x + 14 + w > plot.offsetWidth;
      out.style.transform = 'translate(' + px(Math.max(0, right ? x - 14 - w : x + 14)) + 'px,' + px(K ? y : Math.max(0, y - 6)) + 'px)';
      if (!quiet) say.textContent = text;
    }
    plot.addEventListener('pointermove', function (e) {
      if (K) { var r = plot.getBoundingClientRect(), z = r.width / plot.offsetWidth || 1; read(Math.floor(((e.clientX - r.left) / z - K.box.l) / K.step), true); if (((e.clientX - r.left) / z) < K.box.l) read(-1); }
      else if (points.length) read(points.findIndex(function (p) { return p.e === e.target; }), true);
    });
    plot.addEventListener('pointerleave', function () { read(-1); });
    plot.addEventListener('blur', function () { read(-1); });
    plot.addEventListener('keydown', function (e) {
      var total = K ? K.n : points.length, n = K ? 1 : (spec.cols || []).length, to = { ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: K ? null : at - n, ArrowDown: K ? null : at + n, Home: 0, End: total - 1 }[e.key];
      if (e.key === 'Escape' && at >= 0) { read(-1); return; }
      if (to == null || !total) return;
      e.preventDefault(); read(at < 0 ? (e.key === 'ArrowLeft' || e.key === 'End' ? total - 1 : 0) : Math.max(0, Math.min(total - 1, to)));
    });

    var cur = null;
    function draw() {
      var html = spec.type === 'bars' || spec.type === 'halftone' || spec.type === 'strip', keep = at;
      title.textContent = spec.title || ''; unit.textContent = [spec.unit, spec.note].filter(Boolean).join(' · ');
      legend();
      plot.hidden = asTable; sheet.hidden = !asTable;
      if (asTable) { table(); return; }
      plot.textContent = ''; plot.setAttribute('aria-label', summary()); K = null; cur = null; points = [];
      plot.style.height = html ? 'auto' : spec.height ? spec.height + 'px' : '';
      if (html) { if (spec.type === 'bars') bars(); else if (spec.type === 'halftone') halftone(); else strip(); }
      else {
        W = plot.offsetWidth; var h = plot.offsetHeight; if (!W || !h) return;
        var g = svg('svg', { 'aria-hidden': 'true' }, plot); defs(g);
        K = spec.type === 'columns' ? columns(g, W, h) : trace(g, W, h);
        cur = svg('line', { y1: K.box.t, y2: K.box.b, 'class': 'cur', visibility: 'hidden' }, g);
      }
      plot.appendChild(out); out.hidden = true;
      if (keep >= 0) read(keep, true);
    }
    var api = {
      spec: spec,
      set: function (patch) { Object.assign(spec, patch); draw(); return api; },
      // one new sample: every series drops its oldest value, so the trace moves on by one step
      push: function (values, label) {
        spec.series.forEach(function (s, i) { s.data = s.data.slice(1).concat([values[i]]); });
        if (label != null && spec.x) spec.x = spec.x.slice(1).concat([label]);
        draw(); return api;
      }
    };
    live.set(root, api);
    draw();
    if ('ResizeObserver' in window) new ResizeObserver(function () { if (!asTable && plot.offsetWidth !== W) draw(); }).observe(plot);
    return api;
  }

  // span: the least range the height may stand for, so a quiet line prints quiet
  function spark(data, o) {
    o = o || {}; var w = o.width || 76, h = o.height || 18;
    var g = svg('svg', { 'class': 'spark', viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true' }), d = '', ok = data.filter(function (v) { return v != null; });
    if (!ok.length) return g;
    var lo = Math.min.apply(null, ok), hi = Math.max.apply(null, ok), step = (w - 5) / data.length, open = false, y = h / 2;
    var span = Math.max(o.span || 0, hi * .15, 1e-9); if (hi - lo < span) { lo = Math.max(0, (hi + lo - span) / 2); hi = lo + span; }
    data.forEach(function (v, i) {
      if (v == null) { open = false; return; }
      y = px(h - 2 - (v - lo) / (hi - lo) * (h - 4));
      d += (open ? 'V' + y : 'M' + px(i * step) + ' ' + y) + 'H' + px((i + 1) * step); open = true;
    });
    svg('path', { d: d }, g);
    if (open) svg('rect', { x: w - 5, y: y - 2.5, width: 5, height: 5 }, g);
    return g;
  }

  var shingo = window.shingo = window.shingo || {};
  shingo.chart = chart;
  shingo.spark = spark;
  function mount(root) {
    (root || document).querySelectorAll('[data-chart]').forEach(function (e) {
      if (live.has(e)) return;
      try { chart(e, JSON.parse(e.getAttribute('data-chart'))); } catch (err) { console.error('shingo.chart: data-chart is not valid JSON', e, err); }
    });
    (root || document).querySelectorAll('[data-spark]').forEach(function (e) {
      if (e.firstElementChild) return;
      e.appendChild(spark(e.getAttribute('data-spark').split(',').map(function (v) { return v.trim() === '' ? null : +v; })));
    });
  }
  shingo.mountCharts = mount;
  mount(document);
})();
