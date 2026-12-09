# Local Node with live reload

Localhost should show source edits immediately. Production stays on Compose.

## What changed

- `npm run dev` starts only the Postgres service, then runs `node --watch server.js` on port 8000.
- In development, `GET /api/health` includes `bootId`. The page polls it and reloads when the process restarts.
- Production still returns `{ok: true}` and does not inject the script. `NODE_ENV=production` in the image.
- `DEPLOYMENT.md` describes the local command separately from the server deploy.
- Removed the leftover container `fabric-merry-network-db-1` so port 5432 belongs to the `northpole` Compose project.

## Result

`npm run dev` is running at http://127.0.0.1:8000/. Saving `server.js` changed the heading and a new `bootId` came back within a second. The heading was then restored.

## Still open

This is not committed and not copied to `fabric-merry`. Production does not live-reload.
