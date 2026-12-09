# DEPLOYMENT.md

Record how the dummy page is deployed and where it is served, so the next person can update it without rediscovering the server.

## What changed

- Added `DEPLOYMENT.md` at the repo root.
- It names the live URL `https://fabric-merry.onbetterstack.com/`, the direct hostname and IP, the server `fabric-merry` in `eu-central-1a`, the SSH command, and how to replace `/var/www/html/index.html`.

## Result

The file matches the server that is already serving the page. No server change in this slice.

## Still open

The HTML still lives only on the server. This repo has no `index.html` to deploy.
