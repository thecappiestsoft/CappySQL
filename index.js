/* CappySQL i CappyPHP w Node.
     const CappySQL = require('./CappySQL');
     CappySQL.open({ sql: 'CREATE DATABASE sklep; …', db: 'sklep' }).run('SELECT 1').results[0].rows
   Silniki trafiają do globalThis (KSQL, KPHP, KPY, CappySQL), tak samo jak w przeglądarce.                            */
'use strict';
const KSQL = require('./src/node/ksql-node.js');
require('./src/php/php.js'); require('./src/py/kpy.js'); require('./src/cappysql.js');
const { runPython } = require('./src/node/pyrun.js');

module.exports = Object.assign({}, globalThis.CappySQL, {
  parts: require('./czesci.json'), KSQL, KPHP: globalThis.KPHP, KPY: globalThis.KPY,
  /** Uruchamia program w prawdziwym Pythonie; mysql.connector łączy się z bazą db. -> Promise { out, err, code } */
  python: (db, code, o) => { KSQL.setDialect(db.dialect); return runPython(code, db.server, o); },
});
