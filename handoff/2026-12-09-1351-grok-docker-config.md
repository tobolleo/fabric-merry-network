# Grok config in the image

The production image needs `.grok/config.toml`. The rest of `.grok` stays out of the build.

## What changed

- `Dockerfile` copies `.grok/config.toml` to `/app/.grok/config.toml`.
- `.dockerignore` ignores `.grok/*` and then allows that one file.
- `DEPLOYMENT.md` copies the file to the server after the tar, because the tar still excludes `.grok`.

## Result

A scratch build copied the file through the ignore rules. The app does not read it yet. This is not committed and not on `fabric-merry`.
