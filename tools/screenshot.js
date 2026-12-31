// Render the built pages and save PNGs of every section and screen, in both modes.
//   node tools/screenshot.js [outDir] [scale]
// Writes <outDir>/dark/*.png and <outDir>/light/*.png plus keyart.png. The two modes and the desk run side by side.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const out = path.resolve(process.argv[2] || 'shots');
  const scale = Number(process.argv[3] || 1);
  const url = f => 'file://' + path.resolve(__dirname, '../dist', f);
  const b = await chromium.launch();
  const errs = [];
  async function open(file, mode, width) {
    const p = await b.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(url(file));
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(m => document.documentElement.setAttribute('data-theme', m), mode);
    await p.addStyleTag({ content: '.dock{display:none!important} *{animation:none!important}' });
    await p.waitForTimeout(800);
    return p;
  }

  async function gallery(mode) {
    const p = await open('index.html', mode, 1480), dir = path.join(out, mode);
    fs.mkdirSync(dir, { recursive: true });
    const shot = async (h, name) => (await h).screenshot({ path: path.join(dir, name + '.png') });
    if (mode === 'dark') await (await p.$('.ka-pair')).screenshot({ path: path.join(out, 'keyart.png') });
    const figs = await p.$$('.screens figure .phone');
    for (const fig of figs) {
      const letter = await fig.evaluate(el => el.closest('figure').querySelector('figcaption b').textContent.trim()[0].toLowerCase());
      await fig.screenshot({ path: path.join(dir, `screen-${letter}.png`) });
    }
    await shot((await p.$$('.sec'))[2], 'widgets');
    await shot(p.$('.sheet'), 'components');
    const insts = await p.$$('#s05 .insts');
    await shot(insts[0], 'instruments');
    if (insts[1]) await shot(insts[1], 'patterns');
    await shot(p.$('#s06 .insts'), 'data');
    await shot(p.$('#s07 .insts'), 'overlays');
    await shot(p.$('.xp-grid'), 'posters');
    await shot(p.$('.con-wrap .con'), 'console');
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: path.join(dir, 'header.png') });
    await shot(p.$('.hd2'), 'masthead');
    console.log(mode, 'screens', figs.length, 'scrollWidth', await p.evaluate(() => document.documentElement.scrollWidth));
    if (mode === 'light') {
      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForTimeout(300);
      console.log('mobile scrollWidth', await p.evaluate(() => document.documentElement.scrollWidth));
    }
    await p.close();
  }

  // the desk a few seconds after a relay starts to slow, and again once it has failed and traffic is held
  async function desk(mode, steps, name) {
    const p = await open('desk.html', mode, 1440);
    await p.evaluate(n => window.axiom.step(n), steps);
    fs.mkdirSync(path.join(out, mode), { recursive: true });
    await p.screenshot({ path: path.join(out, mode, name + '.png') });
    await p.close();
  }

  await Promise.all([gallery('dark'), gallery('light'), desk('dark', 24, 'desk'), desk('light', 60, 'desk-fault')]);
  console.log('errors', errs);
  await b.close();
})();
