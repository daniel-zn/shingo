// The relay desk: a small simulated network, and the views that print it. Uses only shingo.css, shingo-chart.js and shingo-live.js.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, S = window.shingo, NS = 'http://www.w3.org/2000/svg';
  function svg(tag, at, parent) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (parent) parent.appendChild(e); return e; }
  function el(tag, cls, text, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
  function put(node, text) { text = String(text); if (node.textContent !== text) node.textContent = text; }

  /* ------------------------------------------------------------ the network
     Relays sit on a 24 × 12 grid. A link runs level, upright or up to the right at 45°, and never the other way. */
  var RELAYS = [
    ['REY', 'Reykjavík', 'R02', 1, 1, 'eu'], ['LIS', 'Lisbon', 'R04', 2, 8, 'eu'], ['POR', 'Porto', 'R07', 2, 5, 'eu'], ['DKR', 'Dakar', 'R08', 1, 11, 'af'],
    ['LYO', 'Lyon', 'R03', 7, 4, 'eu'], ['TLL', 'Tallinn', 'R05', 12, 1, 'eu'], ['ATH', 'Athens', 'R06', 10, 7, 'eu'], ['BOM', 'Mumbai', 'R10', 15, 8, 'ap'],
    ['SIN', 'Singapore', 'R01', 18, 11, 'ap'], ['SYD', 'Sydney', 'R11', 23, 11, 'ap'], ['SEL', 'Seoul', 'R09', 20, 3, 'ap'], ['OSA', 'Osaka', 'R12', 23, 5, 'ap']];
  // label anchor per relay: dx, dy in px and the side it hangs from
  var TAG = { REY: [0, 30, 'start'], LIS: [18, 24, 'start'], POR: [16, 24, 'start'], DKR: [16, 26, 'start'], LYO: [0, -31, 'middle'], TLL: [0, -31, 'middle'], ATH: [18, 24, 'start'], BOM: [18, 7, 'start'], SIN: [0, 30, 'middle'], SYD: [0, 30, 'middle'], SEL: [-16, 26, 'end'], OSA: [-16, 4, 'end'] };
  // [a, b, ms, bend]: a is the left end. bend: '' straight, 'HV' or 'VH' one square corner,
  // '/' a level or upright lead-in and then the diagonal, a number: how far along (0–1) the diagonal starts on a level run
  var LINKS = [
    ['LIS', 'POR', 6, ''], ['DKR', 'LIS', 34, '/'], ['POR', 'LYO', 18, .4], ['LYO', 'TLL', 24, .45], ['REY', 'TLL', 30, ''],
    ['REY', 'POR', 34, 'HV'], ['LYO', 'ATH', 22, 'VH'], ['LIS', 'ATH', 38, '/'], ['DKR', 'BOM', 96, '/'], ['ATH', 'BOM', 62, 'HV'],
    ['BOM', 'SIN', 40, 'VH'], ['SIN', 'SYD', 60, ''], ['OSA', 'SYD', 72, ''], ['SIN', 'OSA', 58, '/'], ['BOM', 'SEL', 66, '/'], ['SEL', 'OSA', 14, 'HV'],
    ['TLL', 'SEL', 84, 'HV'], ['ATH', 'TLL', 36, '/']];
  var seed = 2611; function rnd() { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  var N = 60, R = {}, ids = [];
  RELAYS.forEach(function (r) {
    ids.push(r[0]);
    R[r[0]] = { id: r[0], name: r[1], code: r[2], x: r[3], y: r[4], region: r[5], own: 2 + Math.round(rnd() * 3), extra: 0, load: 20 + rnd() * 45, state: 'ok', hist: [], ms: [], drained: false };
  });
  var LABEL = { ok: 'Nominal', warn: 'Caution', fault: 'Fault', off: 'Offline', busy: 'Syncing' }, RANK = { fault: 0, warn: 1, busy: 2, off: 3, ok: 4 };
  function usable(r) { return r.state !== 'fault' && r.state !== 'off' && P.regions.indexOf(r.region) >= 0; }
  function cost(r) { return r.own + r.extra; }

  /* policy, remembered between visits */
  var P = { kill: true, auto: false, limit: 200, hops: 7, regions: ['eu', 'af', 'ap'], to: 'OSA' }, FROM = 'LIS';
  try { Object.assign(P, JSON.parse(localStorage.getItem('axiom-desk') || '{}')); } catch (e) {}
  if (!R[P.to] || P.to === FROM) P.to = 'OSA';   // a stored value from an older desk
  if (!Array.isArray(P.regions)) P.regions = ['eu', 'af', 'ap'];
  function keep() { try { localStorage.setItem('axiom-desk', JSON.stringify(P)); } catch (e) {} }

  // the fastest way through, within the hop limit: best cost per relay per hop count
  function best(to) {
    if (!usable(R[FROM]) || !usable(R[to])) return null;
    var row = {}, win = null; row[FROM] = { ms: cost(R[FROM]), path: [FROM] };
    for (var h = 1; h < P.hops; h++) {
      var next = {};
      LINKS.forEach(function (l) {
        [[l[0], l[1]], [l[1], l[0]]].forEach(function (d) {
          var a = row[d[0]]; if (!a || !usable(R[d[1]]) || a.path.indexOf(d[1]) >= 0) return;
          var ms = a.ms + l[2] + cost(R[d[1]]); if (!next[d[1]] || ms < next[d[1]].ms) next[d[1]] = { ms: ms, path: a.path.concat(d[1]) };
        });
      });
      if (next[to] && (!win || next[to].ms < win.ms)) win = next[to];
      row = next;
    }
    return win;
  }
  function link(a, b) { return LINKS.find(function (l) { return (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a); }); }
  function timeOf(path) { return path.reduce(function (t, id, i) { return t + cost(R[id]) + (i ? link(path[i - 1], id)[2] : 0); }, 0); }

  /* ------------------------------------------------------------ running state */
  var route = [], held = false, sel = 'LYO', filter = 'all', sort = { k: null, d: 1 }, log = [], trace = [], flow = { sent: [], got: [], was: [] }, stops = [], when = [], over = 0;
  var clock = new Date(); clock.setHours(9, 41, 0, 0);
  function stamp() { return S.clock(clock); }
  function note(state, relay, text, short, quiet) {
    log.unshift({ t: stamp(), state: state, relay: relay ? R[relay].name : '—', text: text });
    if (log.length > 200) log.pop();
    if (!quiet) S.telex($('feed'), state, short || text, stamp());
    drawEvents();
  }
  function take(path, why) {
    var was = route.join(); route = path.slice(); held = false; over = 0;
    if (was && was !== route.join()) note('ok', null, why || 'Rerouted by ' + route.slice(1, -1).map(function (i) { return R[i].name; }).join(', ') + '.', 'Rerouted · ' + Math.round(timeOf(route)) + ' ms');
    drawRoute(); drawSide(); drawFleet();
  }

  /* one incident at a time: a relay slows, then fails, then comes back */
  var inc = { at: 9, who: 'LYO', phase: 0, t: 0 };
  function incident() {
    if (inc.phase === 0) {
      if (--inc.at > 0) return;
      var r0 = R[inc.who]; if (r0.state !== 'ok') { inc.at = 5; return; }
      inc.phase = 1; inc.t = 0; r0.state = 'warn'; note('warn', inc.who, r0.name + ' is slowing down. Its queue is growing.', r0.name + ' is slowing down');
    }
    var r = R[inc.who]; inc.t++;
    if (r.drained) { inc.phase = 0; r.extra = 0; plan(); return; }
    if (inc.phase === 1) {
      r.extra = Math.min(210, r.extra + 7 + rnd() * 9);
      if (inc.t > 38) { inc.phase = 2; inc.t = 0; r.state = 'fault'; r.extra = 0; note('fault', inc.who, r.name + ' failed.' + (route.indexOf(r.id) >= 0 && P.kill ? ' The kill switch is holding all traffic.' : ''), r.name + ' failed' + (route.indexOf(r.id) >= 0 && P.kill ? ' · traffic held' : '')); }
    } else if (inc.phase === 2 && inc.t > 26) { inc.phase = 3; inc.t = 0; r.state = 'busy'; note('busy', inc.who, r.name + ' is back and syncing its keys.', r.name + ' is syncing'); }
    else if (inc.phase === 3 && inc.t > 7) { r.state = 'ok'; r.extra = 0; note('ok', inc.who, r.name + ' is nominal again.', r.name + ' is nominal'); inc.phase = 0; plan(); }
  }
  function plan() { var pool = ids.filter(function (i) { return i !== FROM && i !== P.to && R[i].state === 'ok'; }), on = pool.filter(function (i) { return route.indexOf(i) >= 0; }); if (on.length && rnd() < .7) pool = on; inc.who = pool[Math.floor(rnd() * pool.length)] || 'LYO'; inc.at = 26 + Math.floor(rnd() * 22); inc.phase = 0; inc.t = 0; }

  var beat = 0;
  function step(quiet) {
    beat++; clock = new Date(clock.getTime() + 1000);
    if (!quiet) incident();
    ids.forEach(function (id) {
      var r = R[id], on = route.indexOf(id) >= 0 && !held, goal = r.state === 'warn' ? 96 : r.state !== 'ok' ? 0 : on ? 62 : 34;
      r.load = Math.max(0, Math.min(100, r.load + (goal - r.load) * .08 + (rnd() - .5) * 9)); if (r.state === 'fault' || r.state === 'off') r.load = 0;
      if (r.state === 'ok') r.own = Math.max(2, Math.min(7, r.own + (rnd() - .5) * 1.4));
      push(r.hist, r.state); push(r.ms, r.state === 'fault' || r.state === 'off' ? null : cost(r));
    });
    var broken = route.length && route.some(function (i) { return !usable(R[i]); });
    held = broken && P.kill;
    var ms = !route.length || broken ? null : timeOf(route); push(trace, ms);
    var base = 420 + 60 * Math.sin(beat / 17), squeeze = ms == null ? 0 : Math.max(.35, 1 - Math.max(0, ms - P.limit) / 420);
    push(flow.sent, ms == null ? 0 : Math.round((base + rnd() * 46) * squeeze)); push(flow.got, ms == null ? 0 : Math.round((base * .56 + rnd() * 40) * squeeze)); push(flow.was, Math.round(352 + 44 * Math.sin(beat / 17 + .8) + rnd() * 16));
    push(when, S.clock(clock).replace(/ [AP]M/, '') + ':' + String(clock.getSeconds()).padStart(2, '0') + S.clock(clock).slice(-3));
    over = ms == null || ms > P.limit ? over + 1 : 0;
    if (!quiet && P.auto && over >= 6) { var b = better(); if (b) take(b.path, 'The desk rerouted by itself, by ' + b.path.slice(1, -1).map(function (i) { return R[i].name; }).join(', ') + '.'); }
  }
  function push(a, v) { a.push(v); if (a.length > N) a.shift(); }
  // a route worth taking: the current one is broken, or another is at least 12 ms faster
  function better() { var b = best(P.to); if (!b || b.path.join() === route.join()) return null; var now = route.some(function (i) { return !usable(R[i]); }) || route[route.length - 1] !== P.to ? Infinity : timeOf(route); return b.ms < now - 12 ? { path: b.path, ms: b.ms, save: now - b.ms } : null; }

  /* ------------------------------------------------------------ 01 · the map */
  // the map stretches to its box: relays move with it, and every link bends again so its slope stays at 45°
  var map = $('map'), ux = 0, uy = 0, ox = 0, oy = 0, nodes = {}, layer = {};
  function at(r) { return [Math.round(ox + r.x * ux), Math.round(oy + r.y * uy)]; }
  function run(l) {
    var a = at(R[l[0]]), b = at(R[l[1]]), dx = b[0] - a[0], rise = a[1] - b[1], how = l[3];
    if (how === 'HV') return [a, [b[0], a[1]], b];
    if (how === 'VH') return [a, [a[0], b[1]], b];
    if (how === '/') return dx > rise ? [a, [b[0] - rise, a[1]], b] : [a, [a[0], b[1] + dx], b];
    if (how) { var x = a[0] + (dx - rise) * how; return [a, [x, a[1]], [x + rise, b[1]], b]; }
    return [a, b];
  }
  function pathOf(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join(''); }
  function drawMap() {
    var w = map.clientWidth - parseFloat(getComputedStyle(map).paddingLeft) * 2; if (w <= 0) return;
    var small = w < 640, top0 = small ? 22 : 30, h = Math.round(small ? w * .66 : Math.max(330, Math.min(w * .5, innerHeight * .47)));
    uy = (h - top0 - 34) / 11; ux = Math.min(w / 24.6, uy * 1.4); uy = Math.min(uy, ux * 1.15); h = Math.round(uy * 11 + top0 + 34); ox = (w - 24 * ux) / 2; oy = top0 - uy;
    map.textContent = ''; nodes = {};
    var g = svg('svg', { viewBox: '0 0 ' + w + ' ' + h, height: h }, map), d = svg('defs', {}, g);
    ['', '--on'].forEach(function (k) { svg('line', { x1: 1, x2: 1, y1: 0, y2: 4, 'class': 'ht ht' + k }, svg('pattern', { id: 'mp-h' + k, width: 4, height: 4, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, d)); });
    layer.links = svg('g', {}, g); layer.route = svg('g', {}, g); var top = svg('g', {}, g);
    LINKS.forEach(function (l) { l.e = svg('path', { d: pathOf(run(l)), 'class': 'lk' }, layer.links); });
    ids.forEach(function (id) {
      var r = R[id], c = at(r), s = small ? 7 : 10, k = small ? 3 : 4, n = svg('g', { 'class': 'nd', tabindex: '0', role: 'button', transform: 'translate(' + c[0] + ' ' + c[1] + ')' }, top), b = s + 6, t = TAG[id];
      svg('rect', { 'class': 'hit', x: -22, y: -22, width: 44, height: 44 }, n);
      svg('path', { 'class': 'br', d: 'M' + -b + ' ' + (-b + 6) + 'V' + -b + 'H' + (-b + 6) + 'M' + (b - 6) + ' ' + -b + 'H' + b + 'V' + (-b + 6) + 'M' + b + ' ' + (b - 6) + 'V' + b + 'H' + (b - 6) + 'M' + (-b + 6) + ' ' + b + 'H' + -b + 'V' + (b - 6) }, n);
      svg('path', { 'class': 'bx', d: 'M' + (-s + k) + ' ' + -s + 'H' + s + 'V' + (s - k) + 'L' + (s - k) + ' ' + s + 'H' + -s + 'V' + (-s + k) + 'Z' }, n);
      var mark = svg('g', {}, n), f = small ? .72 : 1, name = svg('text', { x: t[0] * f, y: t[1] * (small ? .8 : 1), 'text-anchor': t[2] }, n), sub = small ? null : svg('text', { 'class': 'sub', x: t[0], y: t[1] + 14, 'text-anchor': t[2] }, n);
      if (sub) n.insertBefore(document.createTextNode(' '), sub); // so the two lines read as two words
      if (small) { name.textContent = id; name.setAttribute('style', 'font-size:10.5px'); } else name.textContent = r.name;
      n.addEventListener('click', function () { pick(id); }); n.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(id); } });
      nodes[id] = { g: n, mark: mark, sub: sub, s: s, is: '' };
    });
    drawRoute();
  }
  function drawRoute() {
    if (!layer.route) return;
    layer.route.textContent = '';
    if (route.length > 1) {
      var pts = [];
      route.forEach(function (id, i) { if (!i) return; var l = link(route[i - 1], id), p = run(l); if (l[0] !== route[i - 1]) p = p.slice().reverse(); pts = pts.concat(i > 1 ? p.slice(1) : p); });
      svg('path', { d: pathOf(pts), 'class': 'rt' + (held ? ' held' : '') }, layer.route); svg('path', { d: pathOf(pts), 'class': 'pk' }, layer.route);
    }
    layer.held = held; drawNodes();
  }
  function drawNodes() {
    if (layer.held !== held) { drawRoute(); return; }
    LINKS.forEach(function (l) { if (l.e) l.e.setAttribute('class', 'lk' + (usable(R[l[0]]) && usable(R[l[1]]) ? '' : ' cut')); });
    ids.forEach(function (id) {
      var r = R[id], n = nodes[id]; if (!n) return;
      var st = usable(r) || r.state === 'fault' ? r.state : 'off', on = route.indexOf(id) >= 0, cls = 'nd ' + st + (on ? ' on' : '') + (sel === id ? ' sel' : '');
      if (n.is !== cls) {
        if (n.shape !== st + on) { n.shape = st + on;
          n.mark.textContent = ''; var q = n.s - 5.5;
          if (st === 'ok') svg('rect', { 'class': 'mk', x: -q, y: -q, width: q * 2, height: q * 2 }, n.mark);
          else if (st === 'warn' || st === 'busy') svg('rect', { fill: 'url(#mp-h' + (on ? '--on' : '') + ')', x: -n.s + 1.5, y: -n.s + 1.5, width: n.s * 2 - 3, height: n.s * 2 - 3 }, n.mark);
          else svg('path', { 'class': 'x', d: 'M' + -q + ' ' + -q + 'L' + q + ' ' + q + 'M' + q + ' ' + -q + 'L' + -q + ' ' + q }, n.mark);
        }
        n.g.setAttribute('class', cls); n.is = cls;
      }
      var say = st === 'fault' || st === 'off' ? LABEL[st] : st === 'busy' ? 'Syncing' : Math.round(cost(r)) + ' ms';
      if (n.sub) put(n.sub, r.code + ' · ' + say);
      n.g.setAttribute('aria-label', r.name + (n.sub ? ' ' + r.code + ' · ' + say : ' ' + id) + ', ' + LABEL[st] + (on ? ', on the route' : ''));
    });
  }

  /* the fleet table: rows are kept and updated in place, so selection and focus survive every tick */
  var body = $('fleet').tBodies[0], rows = {};
  ids.forEach(function (id, i) {
    var r = R[id], tr = el('tr', '', null, body), c = {}; tr.setAttribute('data-id', id); tr.setAttribute('aria-selected', String(id === sel));
    el('td', 'idx', String(i + 1).padStart(2, '0'), tr); el('b', '', r.name, el('td', '', null, tr)); c.ms = el('td', 'n', '', tr); c.sp = el('td', 'opt', null, tr); var ld = el('div', 'cells cells--slim', null, el('td', 'opt', null, tr)); ld.setAttribute('role', 'img'); c.ld = ld;
    c.cells = []; for (var k = 0; k < 8; k++) c.cells.push(el('i', '', null, ld)); c.st = el('span', 'state', '', el('td', '', null, tr)); c.tr = tr; rows[id] = c;
  });
  function drawFleet() {
    var list = ids.slice(), shown = 0;
    if (sort.k) list.sort(function (a, b) { var A = R[a], B = R[b], v = sort.k === 'name' ? A.name.localeCompare(B.name) : sort.k === 'state' ? RANK[A.state] - RANK[B.state] : sort.k === 'load' ? A.load - B.load : (A.state === 'fault' || A.state === 'off' ? 1e4 : cost(A)) - (B.state === 'fault' || B.state === 'off' ? 1e4 : cost(B)); return v * sort.d || ids.indexOf(a) - ids.indexOf(b); });
    var order = Array.prototype.map.call(body.children, function (t) { return t.getAttribute('data-id'); }).join();
    if (order !== list.join()) { var f = document.activeElement; list.forEach(function (id) { body.appendChild(rows[id].tr); }); if (body.contains(f)) f.focus(); }
    ids.forEach(function (id) {
      var r = R[id], c = rows[id], hot = Math.ceil(r.load / 12.5), show = filter === 'all' || (filter === 'route' ? route.indexOf(id) >= 0 : r.state !== 'ok'), dead = r.state === 'fault' || r.state === 'off';
      c.tr.hidden = !show; if (show) shown++;
      put(c.ms, dead ? '—' : Math.round(cost(r)) + ' ms');
      if (r.ms.length) { c.sp.textContent = ''; c.sp.appendChild(S.spark(r.ms, { span: 40 })); }
      c.cells.forEach(function (x, k) { x.className = k < hot ? (hot === 8 && k === 7 ? 'hot' : 'on') : ''; }); c.ld.setAttribute('aria-label', 'Load ' + Math.round(r.load) + ' percent');
      if (c.is !== r.state) { c.is = r.state; c.st.className = 'state state--' + r.state; c.st.textContent = LABEL[r.state]; S.decode(c.st, 'touch'); }
    });
    $('fleet-0').hidden = !!shown; $('fleet').parentNode.hidden = !shown;
    drawSel();
  }
  function drawSel() {
    var r = R[sel], box = $('sel-spec'), up = r.hist.filter(function (s) { return s === 'ok' || s === 'warn'; }).length, dead = r.state === 'fault' || r.state === 'off';
    var spec = [['State', LABEL[r.state]], ['Latency', dead ? '—' : Math.round(cost(r)) + ' ms'], ['Load', Math.round(r.load) + '%'], ['Up, last minute', Math.round(100 * up / Math.max(1, r.hist.length)) + '%'], ['Role', sel === FROM ? 'Entry' : sel === P.to ? 'Exit' : route.indexOf(sel) >= 0 ? 'On the route' : 'Spare']];
    put($('sel-n'), r.name); put($('sel-c'), r.code); put($('act-drain'), r.drained ? 'Put back in service' : 'Drain relay');
    if (box.children.length !== spec.length * 3) { box.textContent = ''; spec.forEach(function (s) { el('span', '', s[0], box); el('i', '', null, box); el('span', '', '', box); }); }
    spec.forEach(function (s, i) { put(box.children[i * 3 + 2], s[1]); });
  }
  S.mount(body);                                              // the rows exist now, so the live layer can give them the keyboard
  function pick(id) { sel = id; ids.forEach(function (i) { rows[i].tr.setAttribute('aria-selected', String(i === id)); rows[i].tr.tabIndex = i === id ? 0 : -1; }); drawNodes(); drawSel(); S.decode($('sel-n'), 'touch'); }

  /* ------------------------------------------------------------ the route in service */
  var cMs = S.chart($('c-ms'), { type: 'trace', title: 'Last minute', unit: 'ms', table: false, x: [], series: [{ name: 'Latency', data: [] }] });
  var lastSay = '';
  function drawSide() {
    var ms = trace[trace.length - 1], b = better(), slow = ms != null && ms > P.limit, bad = route.find(function (i) { return R[i].state === 'warn'; }), dead = route.find(function (i) { return !usable(R[i]); });
    // held traffic has no reading: the last one stays as a keyline, the way the system prints what is missing (rule 20)
    var last = ms == null ? trace.slice().reverse().find(function (v) { return v != null; }) : ms;
    S.setFigure($('r-ms'), last == null ? '---' : String(Math.min(999, Math.round(last)))); $('r-ms').classList.toggle('imp-keyline', ms == null); 
    $('r-ms').setAttribute('aria-label', ms == null ? 'No reading' : Math.round(ms) + ' milliseconds end to end');
    put($('r-hops'), route.length + ' relays');
    cMs.set({ x: when.slice(), series: [{ name: 'Latency', data: trace.slice() }], limit: { name: 'Limit', value: P.limit } });
    var say = !route.length ? 'There is no way to ' + R[P.to].name + ' under this policy. Allow more hops or another region.'
      : dead ? R[dead].name + (R[dead].state === 'fault' ? ' has failed.' : ' is out of service.') + (held ? ' All traffic is held until you reroute.' + (last == null ? '' : ' Last reading ' + Math.round(last) + ' ms.') : ' Traffic is being lost.')
      : slow ? 'Past the ' + P.limit + ' ms limit' + (bad ? ', because ' + R[bad].name + ' is slow.' : '.') + (b ? '' : ' There is no faster way round.')
      : bad ? R[bad].name + ' is slowing down. Still under the limit.' : 'Running under the ' + P.limit + ' ms limit.';
    if (say !== lastSay) { lastSay = say; $('r-say').textContent = say; }
    var go = $('go'); go.disabled = !b; put($('go-l'), b ? 'Reroute' : route.length ? 'Best route' : 'No route'); put($('go-s'), b ? (b.save < 1e4 ? 'HOLD · SAVES ' + Math.round(b.save) + ' MS' : 'HOLD 1 S') : 'IN SERVICE');
    var ol = $('hops'); while (ol.children.length > route.length) ol.lastChild.remove(); while (ol.children.length < route.length) { var li = el('li', '', null, ol); el('b', '', '', li); el('span', '', '', li); }
    route.forEach(function (id, i) { var r = R[id], x = ol.children[i], d = r.state === 'fault' || r.state === 'off'; x.className = d ? 'fault' : r.state === 'warn' ? 'warn' : ''; put(x.children[0], r.name); put(x.children[1], d ? LABEL[r.state] : i ? '+' + Math.round(cost(r) + link(route[i - 1], id)[2]) + ' ms' : 'entry'); });
  }

  /* ------------------------------------------------------------ 02 · traffic */
  var cFlow, cLoad, cWeek, cStop, cState;
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], HOURS = []; for (var h = 0; h < 24; h++) HOURS.push(((h + 11) % 12 + 1) + (h < 12 ? ' AM' : ' PM'));
  var week = DAYS.map(function (d, i) { return HOURS.map(function (_, h) { var day = Math.exp(-Math.pow((h - 14) / 5.2, 2)), eve = .5 * Math.exp(-Math.pow((h - 21) / 2, 2)); return Math.round(((i > 4 ? .35 : 1) * day + (i > 3 ? 1.5 : 1) * eve) * 380 + 14 + rnd() * 40); }); });
  var blocked = HOURS.slice(0, 12).map(function (_, i) { return { a: Math.round(18 + rnd() * 34 + (i === 7 ? 58 : 0)), b: Math.round(6 + rnd() * 16) }; });
  function drawTraffic(first) {
    if ($('v-traffic').hidden) return;
    if (!cFlow) {
      cFlow = S.chart($('c-flow'), { type: 'trace', title: 'Through the desk', unit: 'Mb/s', note: 'last minute', x: [], limit: { name: 'Contract', value: 600 }, series: [{ name: 'Sent', data: [] }, { name: 'Received', data: [] }, { name: 'Same time yesterday', data: [], print: 'tone' }] });
      cLoad = S.chart($('c-load'), { type: 'bars', title: 'Load by relay', unit: '%', max: 100, rows: [] });
      cWeek = S.chart($('c-week'), { type: 'halftone', title: 'Busy hours', unit: 'Mb/s', note: 'this week', rows: DAYS, cols: HOURS, data: week });
      cStop = S.chart($('c-stop'), { type: 'columns', title: 'Turned away', unit: 'packets', note: 'by hour', x: HOURS.slice(0, 12), stack: true, series: [{ name: 'Probes', data: blocked.map(function (b) { return b.a; }) }, { name: 'Expired keys', data: blocked.map(function (b) { return b.b; }) }] });
      cState = S.chart($('c-state'), { type: 'strip', title: 'State', note: 'last minute, every two seconds', rows: [] });
    }
    cFlow.set({ x: when.slice(), series: [{ name: 'Sent', data: flow.sent.slice() }, { name: 'Received', data: flow.got.slice() }, { name: 'Same time yesterday', data: flow.was.slice(), print: 'tone' }] });
    if (first || beat % 2 === 0) {
      var top = ids.slice().sort(function (a, b) { return R[b].load - R[a].load; });
      cLoad.set({ rows: top.slice(0, 8).map(function (i) { return { name: R[i].name, value: Math.round(R[i].load), hot: R[i].load > 87 }; }) });
      cState.set({ rows: top.slice(0, 8).sort(function (a, b) { return ids.indexOf(a) - ids.indexOf(b); }).map(function (i) { var hs = R[i].hist.filter(function (_, k, a) { return (a.length - 1 - k) % 2 === 0; }), up = R[i].hist.filter(function (s) { return s === 'ok' || s === 'warn'; }).length; return { name: R[i].name, states: hs, note: Math.round(100 * up / R[i].hist.length) + '%' }; }) });
    }
  }

  /* ------------------------------------------------------------ 03 · events */
  var evF = 'all';
  function events() { var q = $('ev-q').value.trim().toLowerCase(); return log.filter(function (e) { return (evF === 'all' || e.state === evF) && (!q || (e.relay + ' ' + e.text).toLowerCase().indexOf(q) >= 0); }); }
  function drawEvents() {
    if ($('v-events').hidden) return;
    var tb = $('ev').tBodies[0], list = events(); tb.textContent = '';
    list.slice(0, 80).forEach(function (e) { var tr = el('tr', '', null, tb); el('td', '', e.t, tr); el('td', '', e.relay, tr); el('td', '', e.text, tr); el('span', 'state state--' + e.state, LABEL[e.state], el('td', '', null, tr)); });
    $('ev-0').hidden = !!list.length; $('ev').parentNode.hidden = !list.length;
  }
  function csv() {
    var q = function (s) { return '"' + String(s).replace(/"/g, '""') + '"'; }, text = 'Time,Relay,Event,State\n' + events().map(function (e) { return [e.t, e.relay, e.text, LABEL[e.state]].map(q).join(','); }).join('\n');
    var a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'axiom-events.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ------------------------------------------------------------ 04 · policy: every control changes the network there and then */
  function policy() {
    keep(); var b = best(P.to), broke = route.some(function (i) { return !usable(R[i]); }) || route.length > P.hops || route[route.length - 1] !== P.to;
    if (broke) { if (b) take(b.path, 'Policy changed. Now by ' + (b.path.slice(1, -1).map(function (i) { return R[i].name; }).join(', ') || 'a direct link') + '.'); else { route = []; trace[trace.length - 1] = null; note('fault', null, 'No route to ' + R[P.to].name + ' fits the policy.', 'No route fits the policy'); } }
    put($('p-say'), b ? 'The fastest route to ' + R[P.to].name + ' takes ' + b.path.length + ' relays and ' + Math.round(b.ms) + ' ms.' : 'No route to ' + R[P.to].name + ' fits this policy.');
    draw();
  }

  /* ------------------------------------------------------------ actions */
  function drain(id) {
    var r = R[id]; if (id === FROM || id === P.to) { S.dialog({ code: r.code, title: r.name + ' cannot be drained', body: 'It is the ' + (id === FROM ? 'entry' : 'exit') + ' of the route in service.' + (id === FROM ? '' : ' Choose another destination first.'), actions: [{ label: 'Close', value: null }] }); return; }
    if (r.drained) { r.drained = false; r.state = 'ok'; r.extra = 0; note('ok', id, r.name + ' is back in service.', r.name + ' is back'); draw(); return; }
    var on = route.indexOf(id) >= 0;
    S.dialog({ code: r.code, title: 'Drain ' + r.name + '?', body: [on ? 'It is on the route in service. The desk will move traffic to the next fastest route first.' : 'It is a spare, so no traffic moves.', 'You can put it back at any time.'], actions: [{ label: 'Keep it', value: false }, { label: 'Drain relay', value: true, kind: 'coral' }] })
      .then(function (yes) { if (!yes) return; r.drained = true; r.state = 'off'; r.extra = 0; note('off', id, r.name + ' was drained.', r.name + ' drained'); var b = on && best(P.to); if (b) take(b.path); draw(); });
  }
  function keys(id) { var r = R[id]; if (r.state !== 'ok') { note(r.state, id, r.name + ' cannot rotate keys while it is ' + LABEL[r.state].toLowerCase() + '.', 'Keys not rotated · ' + LABEL[r.state]); return; } r.state = 'busy'; note('busy', id, r.name + ' is rotating its keys.', r.name + ' rotating keys'); draw(); setTimeout(function () { if (r.state === 'busy') { r.state = 'ok'; note('ok', id, r.name + ' has new keys.', r.name + ' keys rotated'); draw(); } }, 4000); }
  function reroute() { var b = better(); if (b) take(b.path); draw(); }
  function showLog(id) { $('ev-q').value = R[id].name; go('events'); }

  /* ------------------------------------------------------------ views, mode, commands */
  var VIEWS = { route: ['AX·01', 'Route'], traffic: ['AX·02', 'Traffic'], events: ['AX·03', 'Events'], policy: ['AX·04', 'Policy'] }, desk = $('desk'), view = 'route';
  function show(v) {
    view = v; desk.setAttribute('data-view', v); document.title = VIEWS[v][1] + ' · Axiom relay desk';
    Object.keys(VIEWS).forEach(function (k) { $('v-' + k).hidden = k !== v; });
    desk.querySelectorAll('[data-go]').forEach(function (b) { if (b.dataset.go === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    put($('code'), VIEWS[v][0]); put($('title'), VIEWS[v][1]); if (v === 'route') drawMap(); draw(true); drawEvents(); if (v === 'policy') policy();
  }
  function go(v) { if (location.hash !== '#' + v) location.hash = v; }
  window.addEventListener('hashchange', function () { var v = location.hash.slice(1); if (!VIEWS[v] || v === view) return; S.wipe(desk, function () { show(v); document.querySelector('.con-main').scrollTop = 0; if (innerWidth <= 1000) scrollTo(0, 0); S.scramble(desk); }); });
  function theme(t) { if (t) document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme'); try { localStorage.setItem('shingo-theme', t); } catch (e) {} put($('mode'), t || 'System'); }
  function help() {
    var d = el('div', 'spec spec--ground'); [['Commands', '⌘K or /'], ['Views', '1 – 4'], ['Reroute', 'R, held'], ['Drain, keys, events', 'D, K, E'], ['Move in the table', '↑ ↓'], ['Read a chart', '← →']].forEach(function (r) { el('span', '', r[0], d); el('i', '', null, d); el('span', '', r[1], d); });
    S.dialog({ code: 'AX·09', title: 'Keyboard', divider: 'div-ticks', body: d, actions: [{ label: 'Close', value: null }] });
  }
  S.palette(function () {
    var r = R[sel], b = better(), out = [];
    if (b) out.push({ group: 'Now', label: 'Reroute by ' + b.path.slice(1, -1).map(function (i) { return R[i].name; }).join(', '), words: 'faster fix', hint: Math.round(b.ms) + ' ms', run: reroute });
    Object.keys(VIEWS).forEach(function (v, i) { out.push({ group: 'Go to', label: VIEWS[v][1], keys: String(i + 1), words: 'view open', run: function () { go(v); } }); });
    out.push({ group: r.name, label: (r.drained ? 'Put ' + r.name + ' back in service' : 'Drain ' + r.name), keys: 'D', run: function () { drain(sel); } }, { group: r.name, label: 'Rotate keys on ' + r.name, keys: 'K', run: function () { keys(sel); } }, { group: r.name, label: 'Show events for ' + r.name, keys: 'E', run: function () { showLog(sel); } });
    ids.forEach(function (i) { out.push({ group: 'Relays', label: R[i].name, hint: R[i].code + ' · ' + LABEL[R[i].state], deep: true, run: function () { go('route'); pick(i); rows[i].tr.focus(); } }); });
    ids.filter(function (i) { return i !== FROM; }).forEach(function (i) { out.push({ group: 'Destination', label: 'Route to ' + R[i].name, deep: true, run: function () { $('dest').value = i; $('dest').dispatchEvent(new Event('change')); } }); });
    [['', 'System mode'], ['light', 'Light mode'], ['dark', 'Dark mode'], ['night', 'Night mode']].forEach(function (t) { out.push({ group: 'Mode', label: t[1], words: 'theme colour color appearance', deep: t[0] === '', run: function () { theme(t[0]); } }); });
    out.push({ group: 'Desk', label: 'Save the event log as CSV', words: 'export download', run: csv }, { group: 'Desk', label: 'Keyboard shortcuts', keys: '?', words: 'help', run: help });
    return out;
  });

  function draw(first) { drawNodes(); if (first || view === 'route') drawFleet(); drawSide(); drawTraffic(first); put($('clock'), stamp());
    if (first || beat % 20 === 0) { var line = ids.map(function (i) { return R[i].name + ' ' + (R[i].state === 'ok' ? Math.round(cost(R[i])) + ' ms' : LABEL[R[i].state]); }).join('  ·  ') + '  ·  '; put($('tick'), line + line); } }

  // wire the controls
  RELAYS.filter(function (r) { return r[0] !== FROM; }).forEach(function (r) { var o = el('option', '', 'Lisbon → ' + r[1], $('dest')); o.value = r[0]; });
  $('dest').value = P.to; $('dest').addEventListener('change', function () { P.to = this.value; var b = best(P.to); if (b) take(b.path, 'Destination is now ' + R[P.to].name + '.'); policy(); });
  $('go').addEventListener('sg:hold', reroute);
  desk.querySelectorAll('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.go); }); });
  body.addEventListener('sg:row', function (e) { pick(e.detail.id); });
  $('fleet').tHead.addEventListener('click', function (e) { var th = e.target.closest('th[data-s]'); if (!th) return; var k = th.dataset.s; sort = sort.k === k ? { k: k, d: -sort.d } : { k: k, d: k === 'load' ? -1 : 1 }; this.querySelectorAll('th').forEach(function (x) { if (x === th) x.setAttribute('aria-sort', sort.d > 0 ? 'ascending' : 'descending'); else x.removeAttribute('aria-sort'); }); drawFleet(); });
  function tabs(box, fn) { box.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; box.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); fn(b.dataset.f); }); }
  tabs($('fleet-f'), function (f) { filter = f; drawFleet(); }); tabs($('ev-f'), function (f) { evF = f; drawEvents(); });
  $('ev-q').addEventListener('input', drawEvents); $('export').addEventListener('click', csv);
  $('find').addEventListener('click', function () { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true })); });
  $('mode').addEventListener('sg:menu', function (e) { theme(e.detail.value === 'System' ? '' : e.detail.value); });
  $('act').addEventListener('sg:menu', function (e) { ({ drain: drain, keys: keys, log: showLog })[e.detail.value](sel); });
  $('p-kill').checked = P.kill; $('p-auto').checked = P.auto;
  $('p-kill').addEventListener('change', function () { P.kill = this.checked; policy(); }); $('p-auto').addEventListener('change', function () { P.auto = this.checked; policy(); });
  $('p-limit').addEventListener('sg:change', function (e) { P.limit = e.detail.value; put($('p-limit-v'), P.limit); policy(); });
  (function () { var t = $('p-limit').querySelector('.sg-fader__track'); $('p-limit').style.setProperty('--v', (P.limit - 120) / 2.8 + '%'); t.setAttribute('aria-valuenow', P.limit); put($('p-limit-v'), P.limit); put($('p-hops').querySelector('output'), P.hops); })();
  $('p-hops').addEventListener('sg:change', function (e) { P.hops = e.detail.value; policy(); });
  $('p-reg').querySelectorAll('input').forEach(function (x) { x.checked = P.regions.indexOf(x.value) >= 0; x.addEventListener('change', function () { P.regions = Array.prototype.filter.call($('p-reg').querySelectorAll('input'), function (y) { return y.checked; }).map(function (y) { return y.value; }); policy(); }); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || document.querySelector('dialog[open], .menu:popover-open')) return;
    var k = e.key.toLowerCase(), v = Object.keys(VIEWS)[+k - 1];
    if (v) go(v); else if (k === '/') { e.preventDefault(); $('find').click(); } else if (k === '?') help(); else if (k === 'd') drain(sel); else if (k === 'k') keys(sel); else if (k === 'e') showLog(sel);
    else if (k === 'r' && !$('go').disabled) { $('go').focus(); $('go').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); }
  });
  document.addEventListener('keyup', function (e) { if (e.key.toLowerCase() === 'r') $('go').dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' })); });

  /* ------------------------------------------------------------ start: a minute already on the record */
  put($('mode'), (document.documentElement.getAttribute('data-theme') || 'System'));
  (function () { var b = best(P.to); if (b) route = b.path; for (var i = 0; i < N; i++) step(true); })();
  [['ok', 'SIN', 'Singapore passed its key check.'], ['ok', 'TLL', 'Tallinn firmware 4.2.1 is verified.'], ['ok', null, 'Desk opened. Entry Lisbon, exit ' + R[P.to].name + '.']].forEach(function (n) { note(n[0], n[1], n[2], n[2].replace(/\.$/, ''), n[0] !== 'ok'); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { if (view === 'route') drawMap(); }).observe(map);
  show(VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'route');
  setInterval(function () { if (document.hidden) return; step(); draw(); }, 1000);
  window.axiom = { step: function (n) { for (var i = 0; i < (n || 1); i++) step(); draw(true); }, state: function () { return { route: route.slice(), held: held, ms: trace[trace.length - 1], relays: R, policy: P }; } };   // for the tests
})();
