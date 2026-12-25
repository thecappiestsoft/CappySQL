'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const CappySQL = require('..');
const SQL = `CREATE DATABASE sklep; USE sklep;
CREATE TABLE kat (id INT PRIMARY KEY, nazwa VARCHAR(20) NOT NULL);
CREATE TABLE towar (id INT AUTO_INCREMENT PRIMARY KEY, nazwa VARCHAR(30), cena DECIMAL(6,2), kat_id INT, FOREIGN KEY (kat_id) REFERENCES kat(id));
INSERT INTO kat VALUES (1,'owoce'),(2,'pieczywo');
INSERT INTO towar (nazwa, cena, kat_id) VALUES ('Jabłko',2.50,1),('Banan',4.00,1),('Bułka',1.20,2);`;
const open = (o = {}) => CappySQL.open({ sql: SQL, db: 'sklep', clock: '2026-06-15 10:00:00', ...o });
const one = (db, q) => db.run(q).results[0];

test('wersja w package.json i w API jest ta sama', () => assert.equal(CappySQL.version, require('../package.json').version));
test('złączenie, grupowanie i DECIMAL', () => {
  const r = one(open(), 'SELECT k.nazwa, COUNT(*) AS ile, SUM(t.cena) AS suma FROM towar t JOIN kat k ON k.id = t.kat_id GROUP BY k.nazwa ORDER BY suma DESC');
  assert.deepEqual(r.cols, ['nazwa', 'ile', 'suma']); assert.deepEqual(r.rows, [['owoce', '2', '6.50'], ['pieczywo', '1', '1.20']]);
});
test('błędy mają numery z MariaDB', () => {
  const db = open(); const code = q => db.run(q).err.code;
  assert.equal(code('SELEC 1'), 1064); assert.equal(code('SELECT * FROM brak'), 1146); assert.equal(code('INSERT INTO kat VALUES (1,\'x\')'), 1062);
  assert.equal(code('DELETE FROM kat WHERE id = 1'), 1451); assert.equal(code('INSERT INTO towar (nazwa, kat_id) VALUES (\'x\', 9)'), 1452);
});
test('skrypt zatrzymuje się na błędzie, a force idzie dalej', () => {
  assert.equal(open().run('SELECT 1; SELEC; SELECT 2').results.length, 2); const r = open().run('SELECT 1; SELEC; SELECT 2', { force: true }); assert.equal(r.results.length, 3); assert.equal(r.ok, false);
});
test('transakcja i ROLLBACK', () => {
  assert.equal(one(open(), 'SELECT 1').rows[0][0], '1');
  const r = open().run('START TRANSACTION; DELETE FROM towar; ROLLBACK; SELECT COUNT(*) FROM towar'); assert.equal(r.results[3].rows[0][0], '3');
});
test('stały zegar', () => assert.equal(one(open(), 'SELECT NOW()').rows[0][0], '2026-06-15 10:00:00'));
test('uprawnienia i logowanie', () => {
  const db = open(); assert.ok(db.run("CREATE USER 'ala'@'localhost' IDENTIFIED BY 'kapi'; GRANT SELECT ON sklep.* TO 'ala'@'localhost'").ok);
  assert.ok(db.run('SELECT * FROM kat', { user: 'ala', pass: 'kapi' }).ok); assert.equal(db.run('DELETE FROM towar', { user: 'ala', pass: 'kapi' }).err.code, 1142);
  assert.equal(db.run('SELECT 1', { user: 'ala', pass: 'zle', db: null }).err.code, 1045);
});
test('zrzut odtwarza bazę, a klon jest niezależny', () => {
  const a = open(), d = a.dump(); assert.match(d, /^-- MariaDB dump/);
  const b = CappySQL.open({ sql: 'CREATE DATABASE kopia; USE kopia;\n' + d, db: 'kopia' }); assert.deepEqual(one(b, 'SELECT * FROM towar').rows, one(a, 'SELECT * FROM towar').rows);
  const c = a.clone(); c.run('DELETE FROM towar'); assert.equal(one(a, 'SELECT * FROM towar').rows.length, 3); assert.throws(() => a.dump('brak'), /nie ma bazy/);
});
test('dwie bazy w różnych dialektach naraz', () => {
  const my = open({ dialect: 'mysql' }), ma = open(); const q = 'SELECT kat_id, nazwa FROM towar GROUP BY kat_id';
  assert.equal(my.run(q).err.code, 1055); assert.ok(ma.run(q).ok); assert.equal(my.run(q).err.code, 1055);
  assert.match(one(my, 'SELECT VERSION()').rows[0][0], /^8\.0/); assert.match(one(ma, 'SELECT VERSION()').rows[0][0], /MariaDB/);
  assert.throws(() => CappySQL.open({ dialect: 'oracle' }), /nieznany dialekt/);
});
test('konsola mysql', () => {
  const c = open().console({ files: { 'a.sql': 'SELECT 7 AS x;' } }); c.input('mysql -u root sklep'); assert.match(c.prompt(), /MariaDB \[sklep\]>/);
  assert.match(c.input('source a.sql'), /\| 7 \|/); assert.match(c.input('SELECT nazwa FROM kat;'), /\| owoce/);
});
test('PHP: mysqli, zapytania przygotowane i formularz', () => {
  const db = open(); const r = db.php('<?php $db = new mysqli("localhost","root","","sklep"); $s = $db->prepare("INSERT INTO towar (nazwa, cena, kat_id) VALUES (?, ?, 1)"); $s->bind_param("sd", $_POST["n"], $_POST["c"]); $s->execute(); echo $db->insert_id;', { post: { n: 'Kiwi', c: '1.99' } });
  assert.ok(r.ok); assert.equal(r.html, '4'); assert.equal(one(db, 'SELECT cena FROM towar WHERE id = 4').rows[0][0], '1.99');
});
test('PHP: klasy, interfejsy, match, wyjątki', () => {
  const r = open().php('<?php interface F { function pole(): float; } class K implements F { public function __construct(private float $a) {} public function pole(): float { return $this->a ** 2; } } $k = new K(1.5); echo $k->pole(), match(true) { $k instanceof F => " F", default => " ?" }; try { echo 1 % 0; } catch (DivisionByZeroError $e) { echo " ", get_class($e); }');
  assert.equal(r.html, '2.25 F DivisionByZeroError');
});
test('PHP: sesja, ciasteczka i pliki przechodzą do wyniku', () => {
  const r = open().php('<?php session_start(); $_SESSION["n"] = ($_SESSION["n"] ?? 0) + 1; setcookie("a", "b"); file_put_contents("x.txt", "raz"); echo $_SESSION["n"];', { session: { n: 4 } });
  assert.equal(r.html, '5'); assert.deepEqual(r.session, { n: 5 }); assert.equal(r.cookies.a.value, 'b'); assert.equal(r.fs['x.txt'], 'raz');
});
test('PHP: ostrzeżenie, błąd składni i pętla bez końca', () => {
  const db = open(); assert.match(db.php('<?php echo $x;').html, /Undefined variable \$x/); assert.equal(db.php('<?php echo 1 echo 2;').err.kind, 'parse');
  assert.match(db.php('<?php while (true) {}', { maxSteps: 1000 }).err.msg, /Maximum execution time/);
});
const PY = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const hasPy = cp.spawnSync(PY, ['-c', 'print(1)'], { encoding: 'utf8' }).stdout === (process.platform === 'win32' ? '1\r\n' : '1\n');
test('Python: mysql.connector, polskie litery, commit', { skip: hasPy ? false : 'brak Pythona (ustaw PYTHON)' }, async () => {
  const db = open(); const head = "import mysql.connector\nc = mysql.connector.connect(host='localhost', user='root', password='', database='sklep')\nk = c.cursor()\n";
  let r = await CappySQL.python(db, head + "k.execute('SELECT nazwa, cena FROM towar WHERE id = %s', (1,))\nprint(k.fetchall())\nk.execute('DELETE FROM towar WHERE id = 1')\n");
  assert.deepEqual(r, { out: "[('Jabłko', Decimal('2.50'))]\n", err: '', code: 0 });
  assert.equal(one(db, 'SELECT COUNT(*) FROM towar').rows[0][0], '2');
  r = await CappySQL.python(db, head + "k.execute('SELEC')"); assert.equal(r.code, 1); assert.match(r.err, /1064/);
});
test('brak Pythona daje czytelny błąd, a nie wyjątek', () => {
  const r = cp.spawnSync(process.execPath, ['-e', "const K=require('.');K.python(K.open(),'print(1)').then(r=>console.log(r.code,r.err))"], { cwd: path.join(__dirname, '..'), env: { ...process.env, PYTHON: 'nie-ma-takiego' }, encoding: 'utf8' });
  assert.match(r.stdout, /^-1 Nie można uruchomić Pythona/);
});
test('pliki działają jako zwykłe skrypty przeglądarki (window)', () => {
  const w = {}; const ctx = vm.createContext({ window: w, console, TextEncoder, TextDecoder });
  const P = require('../czesci.json'); for (const f of ['sql', 'php', 'py', 'api'].flatMap(p => P[p])) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx);
  assert.equal(w.CappySQL.open().run('SELECT 1+1').results[0].rows[0][0], '2'); assert.equal(typeof w.KPY.bridge, 'function');
});
