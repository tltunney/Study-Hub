// Take every topic's practice test through the real page, once per version, clicking the option the
// data says is right, and confirm the page grades it right. Also checks that each retry changes the
// version (new numbers or the flipped question) and that the right answer moves around.
// Usage: node qa_study.js OUT_DIR/index.html [--topics 3,5]
const path = require('path'), fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.error('needs playwright: npm i -g playwright'); process.exit(2); }
(async () => {
  const file = path.resolve(process.argv[2]);
  const only = process.argv.includes('--topics') ? process.argv[process.argv.indexOf('--topics') + 1].split(',').map(Number) : null;
  const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
  const b = await chromium.launch(exe ? { executablePath: exe } : {});
  const p = await b.newPage({ viewport: { width: 1000, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + file); await p.waitForTimeout(400);
  const data = await p.evaluate(() => DATA.map(t => ({ n: t.n, quiz: t.quiz.map(q => q.v) })));
  let graded = 0, wrong = [], samePos = 0, positions = 0, stale = [];
  for (const t of data) {
    if (only && !only.includes(t.n)) continue;
    await p.click(`#chips button[data-t="${t.n}"]`);
    const rounds = Math.max(...t.quiz.map(v => v.length));
    let prev = null;
    for (let r = 0; r < rounds; r++) {
      const seen = [];
      for (let k = 0; k < t.quiz.length; k++) {
        const qt = await p.textContent('.qt');
        const opts = await p.$$eval('.opts button span:last-child', s => s.map(x => x.textContent));
        const V = t.quiz[k], ver = V.find(v => v.q.replace(/<[^>]+>/g, '') === qt && v.o.length === opts.length && v.o.every(o => opts.includes(o.replace(/<[^>]+>/g, ''))));
        if (!ver) { wrong.push(`topic ${t.n} q${k + 1} round ${r + 1}: shown question not found in data`); break; }
        if (V.indexOf(ver) !== r % V.length) stale.push(`topic ${t.n} q${k + 1}: round ${r + 1} showed version ${V.indexOf(ver) + 1}`);
        const right = ver.o[ver.a].replace(/<[^>]+>/g, ''), pos = opts.indexOf(right);
        seen.push(qt + '|' + pos); positions++;
        await p.click(`.opts button[data-k="${pos}"]`);
        if (await p.$('.fb.ok')) graded++; else wrong.push(`topic ${t.n} q${k + 1} round ${r + 1}: "${right}" was marked wrong`);
        await p.click('#next');
      }
      if (prev) samePos += seen.filter((s, i) => s === prev[i]).length;
      prev = seen;
      await p.click('#retry');
    }
  }
  console.log(`graded right: ${graded} · marked wrong: ${wrong.length} · retries that showed the wrong version: ${stale.length} · ` +
              `unchanged question+position after a retry: ${samePos} of ${positions} · page errors: ${errs.length}`);
  [...wrong, ...stale, ...errs].slice(0, 20).forEach(x => console.log('  ' + x));
  await b.close(); process.exit(wrong.length || stale.length || errs.length ? 1 : 0);
})();
