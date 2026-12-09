# Diagnosis agent discovers links

The map stays without a graph until someone starts diagnosis.

## What changed

- `POST /api/diagnosis` starts a Grok agent (`grok-4.7`, key `GROK_KEY` or `XAI_API_KEY`, server only).
- The agent calls `inspect_device` for one device at a time. Each parent link is stored immediately.
- `GET /api/diagnosis` returns the links found so far. The city polls it and draws the cables.
- When every device has been inspected, `conclude` accepts only devices that are `down` and whose discovered parent groups still hold. Those ids are `suspects`. The map marks them with `!`. `impacted` devices are not suspects.
- Reset clears the run and the cables.

## Result

With Nová radnice down, links grew to 15 and the only suspect was `core-r1`. The page showed 15 cables, `!` on Nová radnice, and the note „podezřelý zdroj“. Kancelář was not marked. Reset removed the cables and returned 13 buildings up.

## Still open

Not committed and not on `fabric-merry`. The key is not in the image.
