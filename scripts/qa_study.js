// Take every test on the real page, once per version, and answer from the source data (not from what the page thinks):
// the right answer must be graded right, a wrong one must be graded wrong and explained. Covers every question type, the
// full practice exam (every question, in order), exam mode with its clock, and the "my misses" pile.
// Usage: node qa_study.js OUT_DIR/index.html [--topics 3,5] [--shots DIR]
const path = require('path'), fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.error('needs playwright: npm i -g playwright'); process.exit(2); }
const arg = k => process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null;
(async () => {
  const file = path.resolve(process.argv[2]), only = arg('--topics') ? arg('--topics').split(',').map(Number) : null, shots = arg('--shots');
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
  const b = await chromium.launch(exe ? { executablePath: exe } : {});
  const p = await b.newPage({ viewport: { width: 1000, height: 900 } });
  const errs = [], bad = [], types = {}, letters = [0, 0, 0, 0, 0]; let right = 0, wrong = 0, same = 0, total = 0, graphs = 0, few = 0;
  p.on('pageerror', e => errs.push(e.message)); await p.route(/^https?:/, r => r.abort());
  await p.goto('file://' + file); await p.waitForTimeout(300);
  const tx = h => h.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim();
  const src = await p.evaluate(() => ({ topics: DATA.map(t => ({ n: t.n, quiz: t.quiz.map(q => q.v) })), exam: EXAM.map(q => q.v) }));
  const opts = () => p.$$eval('.opts button > span:last-child', s => s.map(x => { const c = x.cloneNode(true); c.querySelectorAll('svg').forEach(e => e.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }));
  async function answer(V, at, where, wrongOne) {
    const v = V[at % V.length], ty = v.type || 'mc', shown = tx(await p.innerHTML('.qt'));
    if (shown !== tx(v.q)) { bad.push(`${where}: shows "${shown.slice(0, 50)}" instead of version ${at % V.length + 1}`); return null; }
    if (!!v.graph !== !!(await p.$('.q > .graph'))) bad.push(`${where}: its graph is missing`); if (v.graph) graphs++;
    types[ty] = (types[ty] || 0) + 1; let key = '';
    const click = i => p.click(`.opts button[data-k="${i}"]`);
    if (ty === 'num') { await p.fill('#numi', wrongOne ? String(v.ans * 3 + 7) : String(Math.round(v.ans * 100) / 100)); await p.press('#numi', 'Enter'); }
    else {
      const O = await opts(), pos = i => O.indexOf(tx(v.o[i]) || O[i]);
      if (ty === 'multi') { const pick = wrongOne ? v.o.map((_, i) => i).filter(i => !v.a.includes(i)).slice(0, 1) : v.a; for (const i of pick) await click(pos(i)); await p.click('#check'); }
      else if (ty === 'order') { let seq = v.o.map((_, i) => i); if (wrongOne) seq = seq.slice().reverse(); for (const i of seq.slice(0, -1)) await click(pos(i)); await p.click('#check'); }
      else { const i = wrongOne ? (v.a + 1) % v.o.length : v.a; key = pos(i); if (ty === 'mc' && !wrongOne) letters[key]++; await click(key); }
    }
    return shown + '|' + (v.claim || '') + '|' + ty + '|' + key;
  }
  for (const t of src.topics) {
    if (only && !only.includes(t.n)) continue;
    await p.click(`#chips button[data-t="${t.n}"]`);
    const rounds = Math.max(...t.quiz.map(v => v.length)); let prev = null;
    for (let r = 0; r < rounds + 1; r++) {
      const miss = r === rounds, seen = [], kinds = new Set();
      for (let k = 0; k < t.quiz.length; k++) {
        const where = `topic ${t.n} question ${k + 1} round ${r + 1}`, key = await answer(t.quiz[k], r, where, miss); if (key === null) return done();
        kinds.add(key.split('|')[2]); seen.push(key);
        if (shots && t.n === src.topics[0].n && r < 3) await p.screenshot({ path: `${shots}/t${t.n}-r${r + 1}-q${k + 1}.png` });
        const ok = await p.$('.fb.ok'), no = await p.$('.fb.no');
        if (!miss) { total++; if (ok) right++; else bad.push(`${where}: the right answer was marked wrong`); }
        else if (no && await p.$('.fb.no .xp .xr')) wrong++; else bad.push(`${where}: a wrong answer was not caught and explained`);
        await p.click('#next');
      }
      if (!miss && kinds.size < 3) few++;
      if (prev && !miss) same += seen.filter((s, i) => s === prev[i]).length;
      prev = seen; await p.click('#retry');
    }
  }
  // the full practice exam: every question, in the exam's order; then once more like the real thing
  let examRight = 0;
  if (!only) {
    await p.click('#chips button[data-t="0"]');
    for (let k = 0; k < src.exam.length; k++) { if (await answer(src.exam[k], 0, `practice exam question ${k + 1}`) === null) return done(); if (await p.$('.fb.ok')) examRight++; else bad.push(`practice exam question ${k + 1}: the right answer was marked wrong`); await p.click('#next'); }
    const score = await p.textContent('.end .big'); if (score !== `${src.exam.length}/${src.exam.length}`) bad.push(`practice exam: scored ${score}`);
    await p.click('#retry'); await p.click('#exammode');
    for (let k = 0; k < src.exam.length; k++) { if (await answer(src.exam[k], 1, `exam mode question ${k + 1}`, k === 0) === null) return done(); if (await p.$('.fb')) bad.push('exam mode shows answers before the end'); if (k === 0 && !await p.$('#clock')) bad.push('exam mode has no clock'); await p.click('#next'); }
    const s2 = await p.textContent('.end .big'); if (s2 !== `${src.exam.length - 1}/${src.exam.length}`) bad.push(`exam mode: scored ${s2}`);
    if (!await p.$('#chips button[data-t="-1"]')) bad.push('no "my misses" pile after wrong answers');
    else { await p.click('#chips button[data-t="-1"]'); if (!await p.$('.qt')) bad.push('"my misses" is empty'); }
  }
  await done();
  async function done() {
    console.log(`right answers graded right: ${right} of ${total} · wrong answers caught and explained: ${wrong} · practice exam: ${examRight} of ${src.exam.length} · types: ${Object.entries(types).map(([k, v]) => `${k} ${v}`).join(', ')} · with a graph: ${graphs}`);
    console.log(`right answer sat at A–E: ${letters.join(', ')} · same question, type and place after a retry: ${same} · topic tests with fewer than 3 types: ${few} · page errors: ${errs.length}`);
    [...bad, ...errs].slice(0, 25).forEach(x => console.log('  ' + x));
    await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
  }
})();
