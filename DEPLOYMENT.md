# Deployment

The site is a static page on the Better Stack server `fabric-merry`. nginx serves `/var/www/html/index.html` on port 80.

## URL

https://fabric-merry.onbetterstack.com/

That hostname is proxied. These hit the server directly and also return the same page:

- http://fabric-merry-direct.onbetterstack.com/
- http://195.63.225.33/

## Server

| | |
|---|---|
| Zone | `eu-central-1a` |
| Team | `t650794` |
| Name | `fabric-merry` |
| ID | `b325b729-17d0-40b5-b10b-c0e5181202c6` |
| Type | AM2 (2 vCPU, 2 GB RAM, 40 GB disk) |
| Image | `ubuntu-26-04` |
| IPv4 | `195.63.225.33` |
| SSH | `ssh root@195.63.225.33` |

Login uses the key `wpj-ed25519`, which is `~/.ssh/id_ed25519` on the machine that first deployed the page. The key is already attached to this server.

## Update the page

From a machine whose public key is attached:

```bash
ssh root@195.63.225.33 'cat > /var/www/html/index.html' < index.html
```

nginx reads the file on each request, so a content-only change does not need a reload. Check it:

```bash
curl -fsS -o /dev/null -w "%{http_code}\n" https://fabric-merry.onbetterstack.com/
```

A changed nginx config needs:

```bash
ssh root@195.63.225.33 'nginx -t && systemctl reload nginx'
```

## First-time setup

Already done on `fabric-merry`. On a new server, attach an SSH public key, then:

```bash
ssh root@195.63.225.33
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y nginx
install -d -m 755 /var/www/html
# write /var/www/html/index.html
systemctl enable --now nginx
```

No firewall is attached, so port 80 is open. The page file lives only on the server. This repository does not contain it.
