# Seed rename of core-r1

Show that `db/seed.sql` can replace the database contents.

## What changed

- In `db/seed.sql`, device `core-r1` is now `Nová radnice` instead of `Radnice`. Name and nickname both changed.
- Reloaded that file on the production database `northpole` and on the local database. The script truncates devices, dependencies, observations, and incidents, then inserts the seed again.

## Result

Both databases have `core-r1` as `Nová radnice`, still 13 devices. https://fabric-merry.onbetterstack.com/ shows the new nickname.

## Still open

Replacing `db/seed.sql` on disk does not change the file a running Postgres container already mounted. Recreate the `db` container, or pass the file on stdin, before running it again. This change is not committed.
