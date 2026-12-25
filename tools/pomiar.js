/* Pomiar wyników kursu przed zmianą silnika i po niej (opis: INTEGRACJA.md).
   Zapis:       TRACE_OUT=plik node --require ./tools/pomiar.js <kurs>/tools/build.js --check
   Porównanie:  node tools/pomiar.js przed.trace po.trace      (kod wyjścia 1, gdy coś się różni)
   Kurs z wariantem MySQL mierz drugi raz z --dialect=mysql. Zapisuje skrót wejścia i wyniku każdego zapytania SQL, uruchomienia PHP, zrzutu bazy i polecenia konsoli.       */
'use strict';
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), Module = require('module');

if (require.main === module) {
  const [a, b] = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8').trim().split('\n').map(l => l.split('\t')));
  let args = 0, res = 0; const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (a[i][0] !== b[i][0] || a[i][1] !== b[i][1]) { if (!args++) console.log(`  od #${i + 1} inny program lub dane: ${a[i][0]} / ${b[i][0]}`); }
    else if (a[i][2] !== b[i][2]) { res++; if (res <= 20) console.log(`  wynik inny: #${i + 1} ${a[i][0]}${a[i][3] ? '\n    wejście: ' + JSON.parse(a[i][3])[0].slice(0, 400) + '\n    przed:   ' + JSON.parse(a[i][3])[1].slice(0, 400) + '\n    po:      ' + JSON.parse(b[i][3] || '["",""]')[1].slice(0, 400) : ''}`); }
  }
  console.log(`uruchomień: ${a.length} / ${b.length}, inny program lub dane: ${args}, inny wynik: ${res}`);
  process.exitCode = args || res || a.length !== b.length ? 1 : 0;
} else {
  const OUT = process.env.TRACE_OUT; if (!OUT) throw new Error('pomiar.js: ustaw TRACE_OUT=plik');
  fs.writeFileSync(OUT, '');
  let buf = [], n = 0, depth = 0; const seenFn = new WeakSet();
  const flush = () => { fs.appendFileSync(OUT, buf.join('')); buf = []; };
  const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
  // czas zapytania „(0.001 sec)” zmienia się przy każdym uruchomieniu
  const js = v => { const seen = new WeakSet(); return JSON.stringify(v, (k, x) => { if (typeof x === 'bigint') return x + 'n'; if (typeof x === 'function' || k === 'srv' || k === 'sess') return undefined; if (x && typeof x === 'object') { if (seen.has(x)) return '~'; seen.add(x); } return x; } ).replace(/\(\d+\.\d+ sec\)/g, '(czas)') || ''; };
  const rec = (name, a, r) => { n++; buf.push([name, sha(a), sha(r), process.env.TRACE_FULL ? JSON.stringify([a, r]) : ''].join('\t') + '\n'); if (buf.length > 500) flush(); };
  const empty = v => v === null || v === undefined || v === false || (typeof v === 'object' && !Object.keys(v).length);
  // starsze CappyPHP zwraca tylko html, err i warnings – puste pola nowszego pomijamy
  const phpRes = r => { const o = { html: r.html, err: r.err, warnings: r.warnings }; for (const k of Object.keys(r).sort()) if (!(k in o) && !empty(r[k]) && !(k === 'status' && r[k] === 200)) o[k] = r[k]; return o; };
  const hook = (o, k, name, args, res) => {
    const f = o && o[k]; if (typeof f !== 'function' || seenFn.has(f)) return;
    const w = function (...a) {
      const as = depth ? '' : js(args(a, this)); let r, e = null; depth++;
      try { r = f.apply(this, a); return r; } catch (x) { e = x; throw x; } finally { depth--; if (!depth) rec(name, as, e ? 'WYJĄTEK ' + js([e.code, e.errno, e.state, e.message]) : js(res ? res(r) : r)); }
    };
    seenFn.add(w); o[k] = w;
  };
  const wrap = g => {
    const K = g.KSQL;
    if (K) {
      hook(K.Session && K.Session.prototype, 'query', 'sql', a => a);
      hook(K.Console && K.Console.prototype, 'input', 'konsola', a => a);
      hook(K, 'dump', 'zrzut', a => a.slice(1));
    }
    hook(g.KPHP, 'run', 'php', a => { const { srv, ...o } = a[1] || {}; return [a[0], o]; }, phpRes);
  };
  const run = vm.runInThisContext; vm.runInThisContext = function () { const r = run.apply(this, arguments); wrap(globalThis); return r; };
  const req = Module.prototype.require; Module.prototype.require = function () { const r = req.apply(this, arguments); wrap(globalThis); return r; };
  process.on('exit', () => { flush(); console.log(`pomiar: ${n} uruchomień`); });
}
