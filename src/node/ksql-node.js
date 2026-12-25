/* CappySQL w Node: ładuje pliki silnika w kolejności (te same co w przeglądarce).
   W aplikacji leży w tools/, a silnik w js/sql/; w module CappySQL oba są w src/. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILES = ['parse.js', 'values.js', 'engine.js', 'ddl.js', 'format.js', 'client.js'];
const DIR = [path.join(__dirname, '..', 'js'), path.join(__dirname, '..')].find(d => fs.existsSync(path.join(d, 'sql', FILES[0])));
if (!DIR) throw new Error('CappySQL: nie znaleziono folderu sql/ z silnikiem');
if (!globalThis.KSQL) for (const f of FILES) { const p = path.join(DIR, 'sql', f); vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: p }); }
module.exports = globalThis.KSQL;
