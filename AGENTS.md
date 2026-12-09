
Merry hackathon ip fabric project

# Local development

Docker runs only Postgres. Node runs on the host and reloads when `server.js` is saved.

```bash
npm run dev
```

Open http://127.0.0.1:8000/.

Production deploy, the server, and reloading the seed are in [DEPLOYMENT.md](DEPLOYMENT.md).

# Handoff

Finished work is shared as new files in `handoff/`. This file is only the rule. Do not append a work log here.

## When to write one

Write one file for each slice of work the other person can pull and rely on. A feature and a fix use the same rule. Name the slice after that commit, for example `auth-routes` or `fix-cookie-expiry`.

A long feature becomes several files, one per slice that is safe to build on. Skip a file for a typo, a rename, or work you threw away.

## File name

```text
handoff/YYYY-MM-DD-HHMM-<name>-<slice>.md
```

- `YYYY-MM-DD-HHMM` is local time, so listing the directory lists the day in order.
- `<name>` is your short lowercase name, with no spaces.
- `<slice>` is kebab-case.

Create a new file. Never edit an existing handoff, including your own. A correction is a new file. Its first line is `Supersedes: <previous-filename>`.

## What to write

Log what you did, why you did it, and what the result was. Name the files that matter and anything the next person still has to do. If a handoff and the diff disagree, trust the diff.

## Before you start

List `handoff/` and read the newest files that touch the area you are about to change. Do not repeat work those files already record as done.