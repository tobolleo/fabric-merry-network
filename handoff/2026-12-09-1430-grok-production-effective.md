# Production deploy with stored effective state

The city now reads `observations.effective`. The production table did not have that column.

## What changed

- Copied commit `517edb3` to `/opt/northpole`, including `.grok/config.toml`, and ran `docker compose up -d --build`.
- Added `observations.effective` with default `up` and a check for `up`, `down`, and `impacted`. Did not reload the seed, so nicknames and dependency rows stayed.

## Result

https://fabric-merry.onbetterstack.com/ is the NorthPole page. `/api/health` returns `{"ok":true}`. `/api/topology` returns 13 devices. `core-r1` is still `Nová radnice`, building `bld-core-r1`, `effective` `up`. The database still has 15 dependencies. The topology response does not list them. `app` and `db` are up.

## Still open

Nothing from this deploy is waiting on a schema change.
