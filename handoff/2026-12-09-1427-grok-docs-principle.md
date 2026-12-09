# Principle of monitoring versus diagnosis

The split has to be obvious to the next person, not only in the API.

## What changed

- `DOCS.md` says why there are two processes. Monitoring shows building state and does not receive links. A worker that knows the links changes neighbor `effective` over time. Diagnosis is separate: it connects to devices, learns the links, writes them on the page, and only then names the source.
- `CLAUDE.md` points at that file. `docs/CONTRACT.md` says the diagnostic pass runs after the links are discovered, and the monitoring map does not draw them.

## Still open

Diagnosis that draws the links is not built. Not committed.
