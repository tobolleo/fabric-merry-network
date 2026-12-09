# Local development in AGENTS.md

Agents need the local start command in the file they read first, and a pointer to the deploy notes.

## What changed

- `AGENTS.md` now says `npm run dev`, the URL http://127.0.0.1:8000/, and links to `DEPLOYMENT.md`.
- `DEPLOYMENT.md` no longer says the production copy command is also the local start. The health check on the server stays `http://127.0.0.1/api/health`.

## Result

The local command matches `package.json`. Production steps stay in `DEPLOYMENT.md`.

## Still open

Nothing from this slice is committed.
