<!-- cappysoft.pl: NIE PUBLIKOWAĆ na stronie cappysoft.pl (decyzja właściciela). Pomiń przy dodawaniu aplikacji. -->
# CappySQL i CappyPHP

Silnik **SQL** zgodny z MariaDB 10.4 (XAMPP) i MySQL 8.0, interpreter **PHP 8.2** (podzbiór) z `mysqli` oraz moduł `mysql.connector` dla **Pythona**. Czysty JavaScript, wspólny dla kursów CappyPasta. Działa bez serwera, bez bibliotek i bez internetu, także po otwarciu strony z `file://` (Python w przeglądarce wymaga Pyodide, które wczytuje aplikacja).

*A pure JavaScript SQL engine (MariaDB 10.4 / MySQL 8.0 flavour) and a PHP 8.2 subset interpreter with mysqli, for teaching. No server, no dependencies, works offline.*

| Część | Pliki | Co robi | Wymaga |
|---|---|---|---|
| `sql` | `src/sql/` (parse, values, engine, ddl, format, client) | CappySQL: DDL, DML, transakcje, uprawnienia, zrzuty, konsola `mysql` | – |
| `php` | `src/php/php.js` | CappyPHP: funkcje, klasy, wyjątki, sesje, pliki, `mysqli` | `sql` |
| `py` | `src/py/kpy.js` | most Python ↔ CappySQL (`mysql.connector`) | `sql` |
| `api` | `src/cappysql.js` | jedno proste API (opcjonalne) | `sql` |
| `node` | `src/node/` (ksql-node, pyrun) | narzędzia do budowania kursu; w aplikacji trafiają do `tools/` | `sql`, `py` |

Lista plików w kolejności wczytywania jest w `czesci.json`.

## Użycie

```js
const CappySQL = require('./CappySQL');              // Node; w przeglądarce: window.CappySQL

const db = CappySQL.open({ sql: 'CREATE DATABASE sklep; USE sklep; CREATE TABLE t (id INT);', db: 'sklep' });
const r = db.run('INSERT INTO t VALUES (1), (2); SELECT * FROM t');
r.results[1].rows;                                 // [['1'], ['2']]
r.results[1].text;                                 // tabela taka jak w konsoli mysql
db.run('SELEC 1').err;                             // { code: 1064, state: '42000', message: '…' }

db.php('<?php echo $_POST["imie"];', { post: { imie: 'Ala' } }).html;
db.dump();                                         // skrypt SQL jak z mysqldump
await CappySQL.python(db, 'print("cześć")');        // tylko Node, prawdziwy Python (zmienna PYTHON)
```

- `open({ dialect, sql, db, clock })`: `dialect` to `mariadb` (domyślnie) albo `mysql`; `clock` ustawia stały czas dla `NOW()`.
- `run(sql, { db, user, pass, force })`: każde wywołanie to nowe połączenie. Skrypt staje na pierwszym błędzie, chyba że podasz `force: true`.
- Wartości w `rows` to tekst taki, jaki pokazuje klient `mysql`, albo `null`.
- `php(kod, { get, post, files, fs, session, cookie, maxSteps })` zwraca też `session`, `cookies`, `fs`, `headers` i `location`, więc da się odegrać kilka kolejnych żądań.
- `maxSteps` ogranicza długość programu PHP (domyślnie 2 mln kroków).

Dialekt jest ustawieniem całego silnika. API przełącza go samo przed każdym wywołaniem `run`, `php`, `dump` i `console`. Gdy używasz `KSQL` bezpośrednio albo trzymasz otwarte dwie konsole w różnych dialektach, wywołuj `KSQL.setDialect` samodzielnie.

Dotychczasowe obiekty `KSQL`, `KPHP` i `KPY` działają bez zmian i to z nich korzystają kursy.

## Kto używa

| Aplikacja | Części |
|---|---|
| CappyPasta-Bazy-Danych (MariaDB i MySQL) | `sql`, `php`, `py`, `node` |
| CappyPasta-PHP | `sql`, `php`, `py`, `node` |

Każda aplikacja trzyma własną kopię plików. Jak ją podmienić, opisuje [INTEGRACJA.md](INTEGRACJA.md).

## Praca nad modułem

```bash
npm test
```

Test Pythona uruchamia się, gdy jest dostępny `python3` (na Windows `python`) albo zmienna `PYTHON` wskazuje interpreter. W innym razie jest pomijany.

Poprawki wprowadza się tylko tutaj. Po zmianie: podnieś wersję w `package.json` i `src/cappysql.js`, opisz ją w `CHANGELOG.md`, uruchom testy, a potem podmień kopie w aplikacjach i porównaj wyniki kursów.

## Znane błędy

Był już w kursach i wersja 1.0.0 go nie zmienia:

- PHP: `intdiv(1, 0)` zwraca „Infinity” zamiast rzucić `DivisionByZeroError`. Operatory `/` i `%` działają poprawnie.

To silniki do nauki, nie pełny serwer bazy ani pełne PHP. Funkcje okna (`OVER`) w SQL nie są obsługiwane.

Licencja MIT. © 2026 [CappySoft.pl](https://cappysoft.pl)
