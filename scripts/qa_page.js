// Screenshot a built page at desktop and phone widths; report page errors and sideways overflow.
// Usage: node qa_page.js PAGE.html SHOTS_DIR
const path = require('path'), fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.error('needs playwright: npm i -g playwright'); process.exit(2); }
(async () => {
  const file = path.resolve(process.argv[2]), dir = path.resolve(process.argv[3] || 'shots');
  fs.mkdirSync(dir, { recursive: true });
  const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
  const b = await chromium.launch(exe ? { executablePath: exe } : {});
  let bad = 0;
  for (const [w, name] of [[1200, 'desktop'], [390, 'phone']]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + file); await p.waitForTimeout(900);
    const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    const out = path.join(dir, `${path.basename(path.dirname(file))}-${name}.png`);
    await p.screenshot({ path: out, fullPage: true });
    console.log(name, '| errors:', errs.length ? errs : 'none', '| sideways overflow:', over, '|', out);
    bad += errs.length + (over ? 1 : 0); await p.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
