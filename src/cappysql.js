/* ===== CappySQL: wspólne API silnika SQL i interpretera PHP =====
   Wczytaj po js/sql/*.js (i js/php/php.js, jeśli używasz PHP). Działa w przeglądarce, w Web Workerze i w Node.
   const db = CappySQL.open({ dialect, sql, db, clock });    dialect: 'mariadb' (domyślnie) | 'mysql'
   db.run(sql, { db, user, pass, force })  -> { ok, results: [{ sql, line, cols, rows, affected, text, err }], out, err }
   db.php(kod, { get, post, files, fs, session, cookie, maxSteps })  -> { ok, html, err, … }   (wynik KPHP.run)
   db.dump(nazwa) -> skrypt SQL;  db.console({ files }) -> KSQL.Console;  db.clone();  db.server
   Starsze obiekty (KSQL, KPHP, KPY) działają bez zmian. */
(function (G) {
'use strict';
const VERSION = '1.0.0';
const DIALECTS = ['mariadb', 'mysql'];

class Db {
  constructor(server, dialect, name) { this.server = server; this.dialect = dialect; this.name = name || null; }
  // dialekt jest ustawieniem całego silnika, więc przed każdym użyciem przełączamy go na dialekt tej bazy
  use() { G.KSQL.setDialect(this.dialect); return G.KSQL; }
  run(sql, o = {}) {
    const K = this.use(); let sess;
    const fail = e => { if (!(e instanceof K.SqlError)) throw e; return { code: e.code, state: e.state, message: e.message }; };
    const p = {}; for (const k of ['user', 'host', 'pass']) if (o[k] !== undefined) p[k] = o[k];
    const name = o.db !== undefined ? o.db : this.name; if (name) p.db = name;
    try { sess = this.server.session(p); } catch (e) { const err = fail(e); return { ok: false, results: [], out: `ERROR ${err.code} (${err.state}): ${err.message}`, err }; }
    const results = sess.script(sql, { force: o.force }).map(r => ({
      sql: r.sql, line: r.line, cols: r.res && r.res.cols ? r.res.cols.map(c => c.name) : [], rows: r.res && r.res.rows ? r.res.rows.map(x => x.map(K.fmtVal)) : [],
      affected: (r.res && r.res.affected) || 0, text: K.consoleText(r).replace(/ \(\d+\.\d+ sec\)/, ''), err: r.err ? fail(r.err) : null,
    }));
    const bad = results.find(r => r.err);
    return { ok: !bad, results, out: results.map(r => r.text).join('\n\n'), err: bad ? bad.err : null };
  }
  php(code, o = {}) {
    this.use(); if (!G.KPHP) throw new Error('CappySQL: brak KPHP – wczytaj php/php.js (INTEGRACJA.md)');
    const r = G.KPHP.run(code, Object.assign({}, o, { srv: this.server })); return Object.assign({ ok: !r.err }, r);
  }
  dump(name) { const K = this.use(), n = name || this.name; if (!n || !this.server.db(n)) throw new Error(`CappySQL: nie ma bazy „${n || ''}”`); return K.dump(this.server, n); }
  console(o = {}) { const K = this.use(); return new K.Console(Object.assign({}, o, { srv: this.server })); }
  clone() { return new Db(this.server.clone(), this.dialect, this.name); }
}
function open(o = {}) {
  const K = G.KSQL; if (!K || !K.Console) throw new Error('CappySQL: brak KSQL – wczytaj wszystkie pliki sql/ (INTEGRACJA.md)');
  const dialect = o.dialect || 'mariadb'; if (!DIALECTS.includes(dialect)) throw new Error(`CappySQL: nieznany dialekt „${dialect}” (dostępne: ${DIALECTS.join(', ')})`);
  K.setDialect(dialect);
  const db = new Db(K.createServer(), dialect); if (o.clock) db.server.clock = o.clock;
  if (o.sql) { const r = db.run(o.sql); if (r.err) { const b = r.results.find(x => x.err); throw new Error(`CappySQL: skrypt startowy, wiersz ${b.line}: ${r.err.message}`); } }
  if (o.db) { if (!db.server.db(o.db)) throw new Error(`CappySQL: nie ma bazy „${o.db}”`); db.name = o.db; }
  return db;
}
G.CappySQL = { version: VERSION, open, dialects: () => DIALECTS.slice() };
})(typeof window !== 'undefined' ? window : globalThis);
