// Check a built video page: whiteboard text fits, no page errors, deep links work, and (with real audio) playback advances.
// Usage: node qa_video.js OUT_DIR/index.html [--play] [--shots DIR]
const path = require('path'), fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.error('needs playwright: npm i -g playwright'); process.exit(2); }
const file = path.resolve(process.argv[2] || ''), play = process.argv.includes('--play');
// serve the page's folder over http: the 3D stage needs a real origin to read its own figure files
const http = require('http'), root = path.dirname(file), TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary'};
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, {'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Content-Security-Policy': "default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self'"});  // like a published artifact
  fs.createReadStream(f).pipe(r); });
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
(async () => {
  const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const URL = `http://127.0.0.1:${server.address().port}/${path.basename(file)}`;
  process.env.NO_PROXY = '127.0.0.1,localhost';
  const b = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-proxy-server'] }, exe ? { executablePath: exe } : {}));
  const p = await b.newPage({ viewport: { width: 1100, height: 1400 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(800);
  const is3d = await p.evaluate(() => !!window.__ep.A.is3d);
  const S = await p.evaluate(() => window.__ep.S.map(s => s.tn));
  const over = await p.evaluate(() => {
    const r = []; window.__ep.S.forEach((sc, i) => { window.__ep.go(i);
      sc.anim.beats.forEach(([k]) => { window.__ep.A.apply(k, true);
        document.querySelectorAll('#theatre .prop text').forEach(t => { const bb = t.getBBox(), m = t.getCTM();
          const x2 = bb.x + bb.width + (m ? m.e : 0), y2 = bb.y + bb.height + (m ? m.f : 0);
          if (x2 > 488 || y2 > 212) r.push(`topic ${sc.tn} line ${k}: "${t.textContent}" ends at x=${x2.toFixed(0)}, y=${y2.toFixed(0)} (board edge 488, 212)`); }); }); });
    return [...new Set(r)]; });
  const last = S[S.length - 1];
  await p.goto(URL + '#topic-' + last); await p.waitForTimeout(400);
  const deep = await p.evaluate(n => document.getElementById('title').textContent === window.__ep.S.find(s => s.tn === n).title, last);
  // the cast: the teacher and three students load, every mouth really moves (compression once flattened them
  // without an error), and the classmates are in their seats
  let cast = 'n/a', voice = 'n/a';
  if (is3d) {
    await p.goto(URL); const ok = await p.waitForFunction('window.__ep.A.ready()', null, { timeout: 90000 }).then(() => true, () => false);
    const f = ok ? await p.evaluate(() => window.__ep.A.faces()) : [];
    const full = ok && await p.waitForFunction('window.__ep.A.people() === 7', null, { timeout: 90000 }).then(() => true, () => false);
    cast = full && ['prof', 'maya', 'leo', 'sam'].every(n => f.some(x => x.startsWith(n + ':') && +x.split(':')[1] > 0.01)) ? 'ok (' + f.join(', ') + ')' : 'FAILED ' + (f.join(', ') || 'did not load');
    // the first lesson read by a stand-in for the Claude voice, at high speed, through every "your turn" pause
    const q = await b.newPage({ viewport: { width: 420, height: 800 } }); q.on('pageerror', e => errs.push(e.message));
    await q.addInitScript(() => { const h = {}; let run = 0; window.READ = [];
      window.claude = { use: async n => n !== 'tts' ? null : { speak(x) { const my = ++run; return (async () => { for (const l of x) { h.line({ line: 0, id: l.id }); READ.push(+l.id); await new Promise(r => setTimeout(r, 60)); if (my !== run) throw { code: 'replaced' }; } })(); },
        stop() { run++; }, pause() {}, resume() {}, setRate() {}, onLine(f) { h.line = f; }, onPosition() {}, onState() {} } }; });
    await q.goto(URL); await q.waitForTimeout(1500); await q.click('#play');
    const want = await q.evaluate(() => window.__ep.S[0].lines.length);
    for (let i = 0; i < 90 && (await q.evaluate(() => READ.length)) < want; i++) { await q.waitForTimeout(500); await q.evaluate(() => { if (!document.getElementById('turn').hidden) document.getElementById('turnGo').click(); }); }
    const read = await q.evaluate(() => READ); voice = read.slice(0, want).join() === [...Array(want).keys()].join() ? `ok (${want} lines in order)` : 'FAILED read ' + read.join(); await q.close();
  }
  let playing = null;
  if (play) {
    await p.goto(URL); await p.waitForTimeout(400);
    await p.click('#play'); await p.waitForTimeout(5000);
    playing = await p.evaluate(() => document.getElementById('time').textContent);
  }
  if (shots) {
    fs.mkdirSync(shots, { recursive: true });
    for (let i = 0; i < S.length; i++) {
      await p.evaluate(([i]) => { window.__ep.go(i); const b = window.__ep.S[i].anim.beats; window.__ep.A.apply(b[Math.floor(b.length * 0.6)][0], true); }, [i]);
      await p.waitForTimeout(450); await (await p.$('#theatre')).screenshot({ path: path.join(shots, `topic-${String(S[i]).padStart(2, '0')}.png`) });
    }
  }
  console.log(is3d ? '3D stage (whiteboard text is sized to fit automatically)' : over.length ? 'WHITEBOARD OVERFLOW:\n' + over.join('\n') : 'whiteboard: every line fits');
  console.log('scenes', S.length, '| deep link #topic-' + last + (deep ? ' ok' : ' FAILED'), play ? '| playing: ' + playing : '', '| page errors', errs.length ? errs : 'none');
  console.log('people:', cast, '| Claude voice playback:', voice);
  if (shots) console.log('screenshots in', shots);
  await b.close(); server.close(); process.exit(over.length || errs.length || !deep || /FAILED/.test(cast + voice) ? 1 : 0);
})();
