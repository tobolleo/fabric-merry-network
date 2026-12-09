# Dummy HTML on fabric-merry

Put a static page on the Better Stack server that was already running, so the public hostname stops returning Cloudflare 521.

## What changed

- Account team `t650794`, zone `eu-central-1a`.
- Server `fabric-merry` (`b325b729-17d0-40b5-b10b-c0e5181202c6`), type AM2, image `ubuntu-26-04`, IPv4 `195.63.225.33`.
- Added SSH public key `wpj-ed25519` (the local `~/.ssh/id_ed25519.pub`) and attached it to that server. The server had no keys before this.
- Installed nginx and wrote `/var/www/html/index.html`. nginx is enabled and listening on port 80.

## Result

All three return HTTP 200 and the heading `fabric-merry`:

- http://195.63.225.33/
- http://fabric-merry-direct.onbetterstack.com/
- https://fabric-merry.onbetterstack.com/

## Still open

Nothing in this repo serves that page. The HTML lives only on the server. No firewall is attached to the server, so port 80 is open to the internet.
