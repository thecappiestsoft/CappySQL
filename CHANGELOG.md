# Lista zmian

Wersje według [SemVer](https://semver.org/lang/pl/). Zmiana wyniku lub komunikatu, od którego zależą zadania w kursach, podnosi co najmniej drugą liczbę.

## 1.0.0 – 2026-12-23

Pierwsze wspólne wydanie. Silnik SQL pochodzi z KapiPasta-Bazy-Danych, interpreter PHP z KapiPasta-PHP. Druga kopia w żadnym z tych przypadków nie miała poprawki, której brakowałoby w wybranej.

Dodane: `KapiSQL.open`, ładowanie w Node, `tools/podmien.js`, `tools/pomiar.js`, testy.

Co zyskuje KapiPasta-PHP:

- dialekt MySQL 8.0 (`KSQL.setDialect('mysql')`); domyślnie nadal MariaDB,
- nagłówek zrzutu bazy taki jak w XAMPP (`-- MariaDB dump 10.19 …`) zamiast `-- KapiSQL dump`.

Co zyskuje KapiPasta-Bazy-Danych:

- własne klasy, interfejsy, cechy i `match` w PHP (dotąd komunikat „własne klasy nie są potrzebne w tym kursie”),
- sesje, ciasteczka, nagłówki, pliki i `password_hash` z `PASSWORD_DEFAULT`,
- sprawdzanie typów parametrów i ułamkowe klucze tablic jak w PHP 8,
- drugi komunikat `include` przy braku pliku, tak jak w PHP.

Budowanie kursów na Windows (`tools/pyrun.js`):

- Python działa w UTF-8, więc polskie litery w programie nie powodują błędu,
- wynik ma końce linii `\n`, takie same jak na Linuksie,
- brak Pythona daje czytelny komunikat; na Windows domyślnym poleceniem jest `python`.
