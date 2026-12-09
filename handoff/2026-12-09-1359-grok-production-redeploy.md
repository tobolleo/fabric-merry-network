# Production redeploy

Put the current working tree, including the Grok config file, on `fabric-merry`.

## What changed

- Copied the tree to `/opt/northpole` with the documented tar, then copied `.grok/config.toml` separately.
- Ran `docker compose up -d --build`. The image build copied that config file. The database was left as it was.

## Result

https://fabric-merry.onbetterstack.com/ is the NorthPole page. `/api/health` returns `{"ok":true}`. `/api/topology` returns 13 devices and 15 dependencies. `ap-office` is `effective` `up` with building `bld-ap-office`. `/app/.grok/config.toml` is in the app container. `app` and `db` are healthy.

## Still open

The deployed API and frontend edits are not all committed. The topology device has no `observed` field.
