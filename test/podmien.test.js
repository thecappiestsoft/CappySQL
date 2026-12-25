'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const TOOL = path.join(__dirname, '..', 'tools', 'podmien.js'), SRC = path.join(__dirname, '..', 'src');
const run = (...a) => { const r = cp.spawnSync(process.execPath, [TOOL, ...a], { encoding: 'utf8' }); return { code: r.status, txt: r.stdout + r.stderr }; };
const app = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cappysql-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const FIRST = ['--katalog=js', '--czesci=sql'];
const parse = d => path.join(d, 'js', 'sql', 'parse.js');

test('pierwsze podłączenie, sprawdzenie i powtórka bez zmian', t => {
  const d = app(t); assert.equal(run(d).code, 2);
  assert.equal(run(d, ...FIRST).code, 0); assert.equal(run(d, '--sprawdz').code, 0);
  assert.equal(fs.readFileSync(parse(d), 'utf8'), fs.readFileSync(path.join(SRC, 'sql/parse.js'), 'utf8'));
  assert.ok(!fs.existsSync(path.join(d, 'js', 'php')));
  assert.match(run(d).txt, /do zmiany: 0/);
});
test('CRLF z Gita na Windows nie jest zmianą', t => {
  const d = app(t); run(d, ...FIRST); fs.writeFileSync(parse(d), fs.readFileSync(parse(d), 'utf8').replace(/\n/g, '\r\n'));
  assert.equal(run(d, '--sprawdz').code, 0);
});
test('ręczna poprawka w aplikacji zatrzymuje podmianę i nic nie ginie', t => {
  const d = app(t); run(d, ...FIRST); fs.appendFileSync(parse(d), '// moja poprawka\n'); fs.unlinkSync(path.join(d, 'js/sql/values.js'));
  assert.equal(run(d, '--sprawdz').code, 1);
  const r = run(d); assert.equal(r.code, 2); assert.match(r.txt, /sql\/parse\.js/);
  assert.match(fs.readFileSync(parse(d), 'utf8'), /moja poprawka/); assert.ok(!fs.existsSync(path.join(d, 'js/sql/values.js')));
  assert.equal(run(d, '--wymus').code, 0); assert.equal(run(d, '--sprawdz').code, 0);
});
test('stara kopia zapisana w cappysql.json jest podmieniana bez --wymus', t => {
  const d = app(t); run(d, ...FIRST); const m = path.join(d, 'cappysql.json'), j = JSON.parse(fs.readFileSync(m, 'utf8'));
  fs.writeFileSync(parse(d), '// stara wersja\n'); j.wersja = '0.9.0'; j.pliki['sql/parse.js'] = require('crypto').createHash('sha256').update('// stara wersja\n').digest('hex'); fs.writeFileSync(m, JSON.stringify(j));
  assert.equal(run(d).code, 0); assert.equal(run(d, '--sprawdz').code, 0);
});
test('rezygnacja z części usuwa tylko jej pliki', t => {
  const d = app(t); run(d, '--katalog=js', '--czesci=sql,php'); fs.writeFileSync(path.join(d, 'js/php/moje.js'), '');
  assert.equal(run(d, '--czesci=sql').code, 0);
  assert.deepEqual(fs.readdirSync(path.join(d, 'js/php')), ['moje.js']); assert.equal(run(d, '--sprawdz').code, 0);
});
test('odmawia zapisu poza aplikacją i nieznanych opcji', t => {
  const d = app(t); assert.equal(run(d, '--katalog=..', '--czesci=sql').code, 2); assert.equal(run(d, '--sprawdź').code, 2);
  assert.ok(!fs.existsSync(path.join(path.dirname(d), 'sql', 'parse.js')));
});
test('ostrzega, gdy index.html nie wczytuje plików', t => {
  const d = app(t); fs.writeFileSync(path.join(d, 'index.html'), '<script src="js/sql/parse.js"></script>');
  const r = run(d, ...FIRST); assert.match(r.txt, /nie wczytuje: sql\/values\.js/);
});
test('część node trafia do tools/ i wymaga katalogu js oraz części py', t => {
  const d = app(t); assert.equal(run(d, '--katalog=js', '--czesci=sql,node').code, 2); assert.equal(run(d, '--katalog=lib', '--czesci=sql,py,node').code, 2);
  assert.equal(run(d, '--katalog=js', '--czesci=sql,py,node').code, 0); assert.ok(fs.existsSync(path.join(d, 'tools', 'pyrun.js')));
  const r = cp.spawnSync(process.execPath, ['-p', "require('./tools/pyrun.js'); KSQL.createServer().session().query('SELECT 2+3').rows[0][0]"], { cwd: d, encoding: 'utf8' }); assert.equal(r.stdout.trim(), '5', r.stderr);
});
