// The art direction, checked by machine. Run after a build:   node tools/audit.js [source|pages|focus|use …]
//   source   no easing, no blur, no soft shadow, no rounded corner, no 24-hour time, in CSS, templates and SwiftUI
//   pages    gallery, starter and desk, in every mode and at phone, tablet and desktop width: no page error, no sideways scroll, nothing cut off at the edge, nothing that scrolls out of the keyboard's reach,
//            no text under 10 px (the key art is a poster printed at a reduced size), no round corner outside the device frames, no soft shadow, nothing moving under reduced motion,
//            every control named, no id used twice
//   focus    every kind of control can take the keyboard, and shows it
//   use      the relay desk does what its labels say: hold, drain, reroute, limit, menus, palette, charts, tables, deep links
// Exits 1 if anything fails. The parts run side by side and take well under a minute.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
// dist/ is served over http for the run: on file:// Chromium can lose localStorage across a reload, which reads as a bug in the desk
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, 'dist', path.normalize(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'text/plain' }); r.end(e ? '' : d); }); });
const url = f => `http://127.0.0.1:${server.address().port}/${f}`;
const bad = [], good = [];
const ok = (what, pass, detail) => { (pass ? good : bad).push(what + (pass || detail == null ? '' : ': ' + detail)); };

// what a press leads to may take a few frames (close events, popover toggles): ask again for up to 1.5 s before calling it a failure
async function soon(what, test) { const t = Date.now(); let v; while (!(v = await test()) && Date.now() - t < 1500) await new Promise(r => setTimeout(r, 25)); ok(what, v); }

/* ---------------------------------------------------------------- source */
function source() {
  const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), web = ['web/shingo.css', 'web/shingo-live.js', 'web/shingo-chart.js', 'templates/starter.src.html', 'templates/desk.src.html', 'templates/desk.js', 'web/gallery.src.html'];
  const swift = fs.readdirSync(path.join(ROOT, 'ios/Sources/ShingoKit')).filter(f => f.endsWith('.swift')).map(f => 'ios/Sources/ShingoKit/' + f);
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"])\/\/.*$/gm, '$1');
  const scan = (name, files, re, allow) => {
    const hits = [];
    files.forEach(f => strip(read(f)).split('\n').forEach((l, i) => { const m = l.match(re); if (m && !(allow && allow.test(l))) hits.push(`${f}:${i + 1} ${m[0].trim()}`); }));
    ok(name, !hits.length, hits.slice(0, 6).join(' | '));
  };
  scan('web: nothing eases', web, /cubic-bezier\([^)]*\)|\b(?:transition|animation)[^;{}]*\bease(?:-in|-out|-in-out)?\b/);
  scan('web: nothing blurs', web, /(?:backdrop-)?filter:[^;]*blur\(/);
  scan('ios: nothing eases', swift, /\.(?:easeIn|easeOut|easeInOut|spring|bouncy|snappy|smooth|interactiveSpring)\b/);
  scan('ios: nothing blurs, rounds or floats', swift, /\.blur\(|\.shadow\(|RoundedRectangle|\.cornerRadius\(|\.ultraThinMaterial|\.regularMaterial/);
  scan('time of day is 12-hour', web.concat(swift, ['tools/screens.py', 'tools/sections.py', 'tools/build.py']), /(?<![\d:])(?:1[3-9]|2[0-3]):[0-5]\d(?!:?\d)(?: ?[AP]M)/);
  // a transition that names no timing function gets `ease` from the browser
  const css = strip(read('web/shingo.css') + read('templates/desk.src.html') + read('templates/starter.src.html')), loose = (css.match(/transition:[^;{}]+/g) || []).filter(t => !/linear|steps\(|none/.test(t));
  ok('web: every transition names linear or steps()', !loose.length, loose.join(' | '));
  const open = (read('web/shingo.css').match(/{/g) || []).length, shut = (read('web/shingo.css').match(/}/g) || []).length;
  ok('web: braces balance in shingo.css', open === shut, `${open} { and ${shut} }`);
}

/* ---------------------------------------------------------------- pages */
async function open(b, file, mode, w, extra) {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 700 ? 844 : 900 }, reducedMotion: 'reduce', ...extra }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(4000);
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errs.push(m.text()); });   // web fonts may be out of reach offline
  await p.addInitScript(m => localStorage.setItem('shingo-theme', m), mode);
  await p.goto(url(file)); await p.evaluate(m => document.documentElement.setAttribute('data-theme', m), mode); await p.waitForTimeout(350);
  return { p, errs, ctx };
}
function inPage() {
  // device chrome (the phone, its status bar, widgets and icons) is the one place rule 3 lets corners round
  const FRAME = '.phone, .phone > *, .phone .scr, .bat, .island, .island-x, .home, .wg, .appicon, .lockw, .di, .phone *:is(.bat, .island, .home)';
  const out = { small: {}, round: {}, soft: {}, move: {}, name: {}, stuck: {}, cut: {}, dup: [], wide: document.documentElement.scrollWidth - innerWidth };
  const key = e => (e.className && e.className.baseVal === undefined && String(e.className).trim() ? '.' + String(e.className).trim().split(/\s+/).slice(0, 2).join('.') : e.tagName.toLowerCase()), add = (o, k) => { o[k] = (o[k] || 0) + 1; };
  const soft = v => v !== 'none' && v.split(/,(?![^(]*\))/).some(s => { const n = s.replace(/rgba?\([^)]*\)|color\([^)]*\)/g, '').match(/-?[\d.]+px/g); return n && parseFloat(n[2]) > 0; });
  document.querySelectorAll('body *').forEach(e => {
    if (/^(SCRIPT|STYLE|OPTION|BR)$/.test(e.tagName) || !e.getClientRects().length) return;
    const chrome = e.matches(FRAME);
    ['', '::before', '::after'].forEach(ps => {
      const c = getComputedStyle(e, ps || undefined); if (ps && (c.content === 'none' || c.content === 'normal')) return;
      if (!chrome && parseFloat(c.borderTopLeftRadius) > 0) add(out.round, key(e) + ps);
      if (!chrome && soft(c.boxShadow)) add(out.soft, key(e) + ps);
    });
    if (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX) && e.tabIndex < 0 && !e.closest('[aria-hidden="true"]')
      && !e.querySelector('a[href], button, input, select, textarea, [tabindex="0"]')) add(out.stuck, key(e));
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    // a container that clips hides the overflow from the width test above, so look for words and controls past the edge (a ticker runs off it on purpose)
    if ((own || e.matches('button, a[href], input, select, textarea, [tabindex="0"]')) && !e.closest('svg, [aria-hidden="true"], .ticker')) {
      const b = e.getBoundingClientRect(); let inside = b.width && (b.right > innerWidth + 1 || b.left < -1);
      for (let a = e; inside && a && a !== document.body; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX)) inside = false;
      if (inside) add(out.cut, key(e));
    }
    if (own && !e.closest('svg, .ka') && parseFloat(getComputedStyle(e).fontSize) < 10 - 1e-6) add(out.small, key(e) + ' ' + getComputedStyle(e).fontSize);
  });
  document.getAnimations().forEach(a => { if (a.playState === 'running') add(out.move, a.animationName || 'transition'); });
  document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="slider"], [tabindex="0"]').forEach(e => {
    if (!e.getClientRects().length || e.closest('[aria-hidden="true"]') || e.type === 'hidden') return;
    const label = e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') || '').split(' ').map(i => (document.getElementById(i) || {}).textContent || '').join('') || (e.labels && [...e.labels].map(l => { const c = l.cloneNode(true); c.querySelectorAll('select, input, textarea').forEach(x => x.remove()); return c.textContent; }).join('')) || (e.tagName === 'SELECT' ? '' : e.textContent) || e.title || e.placeholder || '';
    if (!label.trim()) add(out.name, key(e));
  });
  const seen = {}; document.querySelectorAll('[id]').forEach(e => { if (seen[e.id]) out.dup.push(e.id); seen[e.id] = 1; });
  return out;
}
const list = o => Object.entries(o).slice(0, 6).map(([k, n]) => `${k} ×${n}`).join(', ');
async function page(b, file, mode, w) {
  const { p, errs, ctx } = await open(b, file, mode, w), at = `${file} ${mode} ${w}`, r = await p.evaluate(inPage);
  ok(at + ' loads without an error', !errs.length, errs.join(' | '));
  ok(at + ' does not scroll sideways', r.wide <= 0, r.wide + ' px too wide');
  ok(at + ' cuts nothing off at the edge', !Object.keys(r.cut).length, list(r.cut));
  ok(at + ' has a way in by keyboard to everything that scrolls', !Object.keys(r.stuck).length, list(r.stuck));
  ok(at + ' has no text under 10 px', !Object.keys(r.small).length, list(r.small));
  ok(at + ' has square corners', !Object.keys(r.round).length, list(r.round));
  ok(at + ' has no soft shadow', !Object.keys(r.soft).length, list(r.soft));
  ok(at + ' holds still under reduced motion', !Object.keys(r.move).length, list(r.move));
  ok(at + ' names every control', !Object.keys(r.name).length, list(r.name));
  ok(at + ' uses each id once', !r.dup.length, r.dup.join(', '));
  await ctx.close();
}

/* ---------------------------------------------------------------- focus */
const KINDS = ['.btn--print', '.btn--ghost', '.tgl', '.rocker', '.stepper button', '.seg button', '.itabs button', '.dradio', '.xcheck', '.keycap', '.sg-tile', '.sg-rail-item', '.arow', '.stable tbody tr[aria-selected]', '.selectf select', '.search input', 'details.disclosure > summary', '.sg-fader__track', '.tabbar a', '.con-rail a', '.con-rail button', '.chart-p', '.chart-t', '.sg-cluster__primary', '.toc a', '.nd'];
async function focus(b, file, mode, kinds, seen) {
  const { p, ctx } = await open(b, file, mode, 1480); await p.addStyleTag({ content: '.dock{display:none!important}' });
  for (const k of kinds) {
    let e = null; for (const h of await p.$$(k)) if (await h.isVisible() && await h.isEnabled()) { e = h; break; }
    if (!e) continue; seen.add(k);
    await e.scrollIntoViewIfNeeded(); const clip = await e.evaluate(x => {                    // a field's frame is its label, so measure that
      const r = (x.closest('.search, .selectf') || x).getBoundingClientRect(), l = Math.max(0, r.left - 8), t = Math.max(0, r.top - 8);
      return { x: l, y: t, width: Math.min(innerWidth, r.right + 8) - l, height: Math.min(innerHeight, r.bottom + 8) - t };
    });
    if (clip.width < 4 || clip.height < 4) { ok(`${file} ${mode} ${k} is on the page`, false, JSON.stringify(clip)); continue; }
    await p.evaluate(() => document.activeElement && document.activeElement.blur()); const before = await p.screenshot({ clip });
    const took = await e.evaluate(x => { x.focus({ focusVisible: true, preventScroll: true }); return document.activeElement === x; }), after = await p.screenshot({ clip });
    ok(`${file} ${mode} ${k} takes the keyboard`, took); if (took) ok(`${file} ${mode} ${k} shows focus`, !before.equals(after), 'no pixel changes');
  }
  await ctx.close();
}

/* ---------------------------------------------------------------- the desk, used */
async function desk(b) {
  const { p, errs, ctx } = await open(b, 'desk.html', 'dark', 1440), st = () => p.evaluate(() => { const s = axiom.state(); return { route: s.route, ms: s.ms, held: s.held, limit: s.policy.limit, hops: s.policy.hops, lyon: s.relays.LYO.state }; });
  const say = () => p.textContent('#r-say'), title = () => p.textContent('#title');
  const first = await st(); ok('desk: starts with a route', first.route.length > 2 && first.ms > 0);
  await p.evaluate(() => axiom.step(26)); const slow = await st();
  ok('desk: a slow relay breaks the limit', slow.ms > slow.limit && /limit/.test(await say()), await say());
  // hold: a tap is not enough, a second is
  const go = await p.locator('#go').boundingBox(); await p.mouse.move(go.x + 40, go.y + 20);
  await p.mouse.down(); await p.waitForTimeout(250); await p.mouse.up(); ok('desk: a tap on HOLD does nothing', (await st()).route.join() === slow.route.join());
  await p.mouse.down(); await p.waitForTimeout(1200); await p.mouse.up(); const fixed = await st();
  ok('desk: holding reroutes', fixed.route.join() !== slow.route.join()); await p.evaluate(() => axiom.step(1)); ok('desk: the new route is faster', (await st()).ms < slow.ms);
  ok('desk: the key goes out of service when there is nothing better', await p.locator('#go').isDisabled());
  // menu and dialog
  await p.click('#act'); await soon('desk: menu opens on its first row', () => p.evaluate(() => document.activeElement.closest('#act-m') !== null && document.activeElement.dataset.value === 'drain'));
  await p.keyboard.press('Escape'); await soon('desk: Esc closes the menu', async () => !(await p.locator('#act-m').isVisible()));
  await p.click('#act'); await p.waitForFunction(() => document.activeElement.closest('#act-m')); await p.keyboard.press('Enter'); ok('desk: Drain asks first', /Drain/.test(await p.textContent('dialog h2')));
  ok('desk: the safe answer has the focus', !/Drain/.test(await p.evaluate(() => document.activeElement.textContent)), await p.evaluate(() => document.activeElement.textContent));
  await p.keyboard.press('Escape'); await soon('desk: Esc keeps the relay', async () => (await st()).lyon !== 'off' && !(await p.$('dialog')));
  await p.locator('#fleet tbody tr').first().focus(); await p.keyboard.press('d'); await p.locator('dialog .btn').last().click();
  await soon('desk: confirming drains it', () => p.evaluate(() => Object.values(axiom.state().relays).some(r => r.drained)));
  // table keys
  const picked = () => p.evaluate(() => document.querySelector('#fleet tr[aria-selected="true"]').textContent);
  await p.locator('#fleet tr[aria-selected="true"]').focus(); const row = await picked(); await p.keyboard.press('ArrowDown'); await soon('desk: arrows move the selection', async () => (await picked()) !== row);
  // palette
  await p.keyboard.press('Control+k'); await p.keyboard.type('traf'); await p.keyboard.press('Enter');
  await soon('desk: the palette goes to a view', async () => /#traffic$/.test(p.url()) && (await title()) === 'Traffic');
  await p.locator('#c-flow .chart-p').focus(); await p.keyboard.press('End'); ok('desk: a chart reads out by key', /Sent/.test(await p.textContent('#c-flow [aria-live]')));
  await p.click('#c-flow .chart-t'); ok('desk: a chart turns into a table', (await p.locator('#c-flow table tbody tr').count()) === 60);
  // views, back, reload
  await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('3'); await soon('desk: 3 opens events', async () => (await title()) === 'Events');
  const all = await p.locator('#ev tbody tr').count(); await p.fill('#ev-q', 'lyon'); const some = await p.locator('#ev tbody tr').count(); ok('desk: the log filters', some > 0 && some < all, `${some} of ${all}`);
  await p.fill('#ev-q', 'zzz'); ok('desk: an empty result says so', await p.locator('#ev-0').isVisible()); await p.fill('#ev-q', '');
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('#export')]), csv = fs.readFileSync(await file.path(), 'utf8'); ok('desk: the log exports', /^Time,Relay,Event,State\n/.test(csv) && csv.split('\n').length === all + 1);
  await p.goBack(); await soon('desk: Back returns to the last view', async () => (await title()) === 'Traffic');
  await p.evaluate(() => { location.hash = 'policy'; }); await p.waitForSelector('#v-policy:not([hidden])'); const was = (await st()).hops; await p.locator('#p-hops button').first().click();
  await soon('desk: the stepper changes the policy', async () => (await st()).hops === was - 1); await p.reload();
  await soon('desk: policy survives a reload', async () => (await st()).hops === was - 1 && (await title()) === 'Policy');
  ok('desk: no error in use', !errs.length, errs.join(' | ')); await ctx.close();
}
async function gallery(b) {
  const { p, errs, ctx } = await open(b, 'index.html', 'dark', 1480);
  await p.keyboard.press('Control+k'); await p.keyboard.type('rocker'); await p.keyboard.press('Enter');
  await soon('gallery: the index jumps to a component', () => p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return /Rocker/i.test(document.activeElement.textContent) && r.top >= 0 && r.top < innerHeight; }));
  await p.click('.toc a[href="#s07"]'); ok('gallery: contents jumps to a section', await p.evaluate(() => Math.abs(document.getElementById('s07').getBoundingClientRect().top) < 80));
  await p.click('[data-menu="ov-menu"]'); await p.waitForFunction(() => document.activeElement.closest('#ov-menu')); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await soon('gallery: the menu reports its choice', async () => (await p.textContent('#ov-said')) === 'Copied');
  await p.focus('#ov-hold'); await p.keyboard.down('Enter'); await p.waitForTimeout(1150); await p.keyboard.up('Enter'); ok('gallery: Enter holds the key', /^Engaged at \d+:\d\d [AP]M$/.test(await p.textContent('#ov-held')), await p.textContent('#ov-held'));
  const charts = await p.$$eval('[data-chart]', e => e.map(x => x.childElementCount)); ok('gallery: every chart draws', charts.length > 6 && charts.every(Boolean), charts.join());
  ok('gallery: no error in use', !errs.length, errs.join(' | ')); await ctx.close();
}

(async () => {
  const t = Date.now(), want = process.argv.slice(2), on = k => !want.length || want.includes(k); if (on('source')) source();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch(), jobs = [], seen = new Set();
  if (on('pages')) for (const f of ['starter.html', 'desk.html']) for (const m of ['dark', 'light', 'night']) for (const w of [390, 820, 1440]) jobs.push(() => page(b, f, m, w));
  if (on('pages')) for (const [m, w] of [['dark', 1480], ['light', 820], ['night', 390]]) jobs.push(() => page(b, 'index.html', m, w));
  const half = Math.ceil(KINDS.length / 2);
  if (on('focus')) for (const m of ['dark', 'light']) { jobs.push(() => focus(b, 'index.html', m, KINDS.slice(0, half), seen), () => focus(b, 'index.html', m, KINDS.slice(half), seen)); }
  if (on('focus')) jobs.push(() => focus(b, 'desk.html', 'night', KINDS, seen), () => focus(b, 'starter.html', 'light', KINDS, seen));
  if (on('use')) jobs.push(() => desk(b), () => gallery(b));
  jobs.reverse();                                             // the long ones first; four at a time keeps a small machine responsive
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const j = jobs.shift(); try { await j(); } catch (e) { ok('a check that runs', false, String(e.message).split('\n')[0] + ' ' + String(e.stack).split('\n').find(l => /audit\.js/.test(l))); } } }));
  await b.close(); server.close();
  const missed = KINDS.filter(k => !seen.has(k)); if (on('focus')) ok('every kind of control was found on a page', !missed.length, missed.join(', '));
  bad.forEach(x => console.log('✕ ' + x));
  console.log(`audit: ${good.length} passed, ${bad.length} failed, ${((Date.now() - t) / 1000).toFixed(0)} s`);
  process.exit(bad.length ? 1 : 0);
})();
