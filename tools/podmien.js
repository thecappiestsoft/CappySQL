#!/usr/bin/env node
/* Podmienia w aplikacji kopię silników CappySQL na wersję z tego folderu.
     node tools/podmien.js <aplikacja>                  podmiana (ustawienia z <aplikacja>/cappysql.json)
     node tools/podmien.js <aplikacja> --sprawdz        niczego nie zapisuje; kod wyjścia 1, gdy kopia jest inna niż w CappySQL
     node tools/podmien.js <aplikacja> --katalog=js --czesci=sql,php     pierwsze podłączenie
     --wymus   nadpisuje także pliki zmienione ręcznie w aplikacji (bez tego skrypt odmawia i niczego nie rusza)
   Zapisuje cappysql.json: wersję, części i skróty plików. Po nich poznaje ręczne zmiany przy następnej podmianie.       */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const SRC = path.join(__dirname, '..', 'src'), PARTS = require('../czesci.json'), VERSION = require('../package.json').version;
const die = m => { console.error('BŁĄD: ' + m); process.exit(2); };

const args = process.argv.slice(2), flags = args.filter(a => a.startsWith('--')), dirs = args.filter(a => !a.startsWith('--'));
const val = k => { const f = flags.find(a => a.startsWith(`--${k}=`)); return f && f.slice(k.length + 3); };
for (const f of flags) if (!/^--(sprawdz|wymus|katalog=.+|czesci=.+)$/.test(f)) die('nieznana opcja ' + f);
if (dirs.length !== 1) die('podaj jeden folder aplikacji, np. node tools/podmien.js ../CappyPasta-PHP');
const APP = path.resolve(dirs[0]), MAN = path.join(APP, 'cappysql.json');
if (!fs.existsSync(APP)) die('nie ma folderu ' + APP);
const CHECK = flags.includes('--sprawdz'), FORCE = flags.includes('--wymus');

let man = null;
if (fs.existsSync(MAN)) { try { man = JSON.parse(fs.readFileSync(MAN, 'utf8')); } catch (e) { die('cappysql.json jest uszkodzony: ' + e.message); } }
const dir = val('katalog') || (man && man.katalog), parts = val('czesci') ? val('czesci').split(',') : man && man.czesci;
if (!dir || !parts) die('brak cappysql.json – przy pierwszym podłączeniu podaj --katalog=… i --czesci=…');
if (man && dir !== man.katalog) die(`cappysql.json wskazuje katalog ${man.katalog}; przenieś pliki ręcznie i popraw cappysql.json`);
for (const p of parts) if (!PARTS[p]) die(`nieznana część „${p}” (są: ${Object.keys(PARTS).join(', ')})`);
if (!parts.includes('sql')) die('część „sql” jest potrzebna zawsze');
if (parts.includes('node') && !(dir === 'js' && parts.includes('py'))) die('część „node” wymaga części „py” i --katalog=js');
// część „node” (narzędzia budowania) trafia do tools/, reszta do katalogu silników
const place = f => (f.startsWith('node/') ? 'tools/' + f.slice(5) : `${dir}/${f}`);
const inside = f => { const rel = place(f), p = path.resolve(APP, rel); if (!p.startsWith(APP + path.sep)) die('ścieżka wychodzi poza aplikację: ' + rel); return p; };

// Git na Windows może zamienić końce linii na CRLF, dlatego porównujemy treść po sprowadzeniu do LF
const read = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const old = (man && man.pliki) || {}, files = Object.keys(PARTS).filter(p => parts.includes(p)).flatMap(p => PARTS[p]);
const plan = [], manual = [];
for (const f of files) {
  const to = inside(f), src = read(path.join(SRC, f)), cur = fs.existsSync(to) ? read(to) : null;
  if (cur === src) continue;
  if (cur !== null && sha(cur) !== old[f]) manual.push(f);
  plan.push({ f, to, src, why: cur === null ? 'nowy' : 'zmieniony' });
}
for (const f of Object.keys(old)) if (!files.includes(f)) {
  const to = inside(f); if (!fs.existsSync(to)) continue;
  if (sha(read(to)) !== old[f]) manual.push(f);
  plan.push({ f, to, src: null, why: 'zbędny' });
}
const next = JSON.stringify({ modul: 'CappySQL', wersja: VERSION, katalog: dir, czesci: parts, pliki: Object.fromEntries(files.map(f => [f, sha(read(path.join(SRC, f)))])) }, null, 2) + '\n';
const manOk = man && JSON.stringify(JSON.parse(next)) === JSON.stringify(man);
console.log(`${path.basename(APP)}: ${man ? man.wersja : 'bez CappySQL'} -> ${VERSION}, plików: ${files.length}, do zmiany: ${plan.length}`);
for (const p of plan) console.log(`  ${p.why}: ${place(p.f)}${manual.includes(p.f) ? '  (inny niż zapisany w cappysql.json)' : ''}`);
const idx = path.join(APP, 'index.html');
if (fs.existsSync(idx)) { const h = fs.readFileSync(idx, 'utf8'); const miss = files.filter(f => !f.startsWith('node/') && !h.includes(place(f))); if (miss.length) console.log(`  uwaga: index.html nie wczytuje: ${miss.join(', ')}`); }

if (CHECK) { const ok = !plan.length && manOk; console.log(ok ? 'OK: kopia jest aktualna' : 'Kopia różni się od CappySQL'); process.exit(ok ? 0 : 1); }
if (manual.length && !FORCE) die(`te pliki mają zmiany spoza CappySQL: ${manual.join(', ')}.\nPrzenieś poprawki do CappySQL albo użyj --wymus. Niczego nie zmieniono.`);
for (const p of plan) if (p.src === null) fs.unlinkSync(p.to); else { fs.mkdirSync(path.dirname(p.to), { recursive: true }); fs.writeFileSync(p.to, p.src); }
if (!manOk) fs.writeFileSync(MAN, next);
console.log('Zapisano. Uruchom teraz testy aplikacji (node tools/build.js --check).');
