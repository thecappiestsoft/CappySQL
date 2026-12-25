# Integracja CappySQL z aplikacją

Aplikacja ma własną kopię plików, więc działa offline i z `file://`. O wersję kopii dba `tools/podmien.js`.

## Pierwsze podłączenie

W folderze CappySQL:

```bash
node tools/podmien.js ../CappyPasta-Nowa --katalog=js --czesci=sql,php
```

Skrypt kopiuje pliki do `js/sql/` i `js/php/` i zapisuje w aplikacji `cappysql.json` (wersja, części, skróty plików). Ten plik trzeba dodać do repozytorium.

Część `node` trafia do `tools/` (`ksql-node.js`, `pyrun.js`). Wymaga części `py` i `--katalog=js`.

Jeśli w aplikacji jest już inna kopia tych plików, skrypt odmówi. Sprawdź różnice i dodaj `--wymus`.

W `index.html` wczytaj pliki w kolejności z `czesci.json`:

```html
<script src="js/sql/parse.js"></script>
<script src="js/sql/values.js"></script>
<script src="js/sql/engine.js"></script>
<script src="js/sql/ddl.js"></script>
<script src="js/sql/format.js"></script>
<script src="js/sql/client.js"></script>
<script src="js/php/php.js"></script>
```

To zwykłe skrypty, nie moduły ES, bo moduły nie działają z `file://`.

## Nowa wersja

```bash
node tools/podmien.js ../CappyPasta-PHP              # podmiana
node tools/podmien.js ../CappyPasta-PHP --sprawdz    # tylko sprawdzenie; kod wyjścia 1 = kopia inna niż w CappySQL
```

Ustawienia są brane z `cappysql.json`. Gdy ktoś poprawił plik silnika bezpośrednio w aplikacji, skrypt wskaże go i niczego nie zmieni. Przenieś wtedy poprawkę do CappySQL. `--wymus` nadpisuje takie pliki.

Po zmianie `--czesci` skrypt usuwa pliki części, z których aplikacja rezygnuje. Innych plików nie rusza.

## Porównanie wyników przed i po

Samo „OK” z `tools/build.js --check` nie pokaże każdej różnicy. `tools/pomiar.js` zapisuje skrót wejścia i wyniku każdego zapytania SQL, programu PHP, zrzutu i polecenia konsoli w trakcie budowania kursu:

```bash
TRACE_OUT=przed.trace node --require ./tools/pomiar.js ../CappyPasta-PHP/tools/build.js --check
node tools/podmien.js ../CappyPasta-PHP
TRACE_OUT=po.trace node --require ./tools/pomiar.js ../CappyPasta-PHP/tools/build.js --check
node tools/pomiar.js przed.trace po.trace
```

CappyPasta-Bazy-Danych zmierz też z `--dialect=mysql`. W PowerShellu zmienną ustawia się osobno: `$env:TRACE_OUT = 'przed.trace'`.

- Zadania z Pythonem wymagają Pythona 3; inny interpreter wskazuje zmienna `PYTHON`.
- Czas zapytania w konsoli, np. `(0.001 sec)`, nie wchodzi do skrótu.
- `TRACE_FULL=1` zapisuje pełne wejścia i wyniki, a nie tylko skróty.

Sprawdź też, że `node tools/build.js` nie zmienił plików w `js/data/`.
