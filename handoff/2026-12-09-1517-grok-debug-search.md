# Debug sidebar collapses and searches

The Ladění list covered the city and had no way to find one building.

## What changed

- The sidebar collapses to a Ladění button. Opening it again keeps the search text.
- The field filters nickname and id, ignoring case and diacritics. No match says „Nic nenalezeno“.
- Typing does not rebuild the field, so the cursor stays put while the map polls.

## Result

„namesti“ left only Lampa na náměstí and the field stayed focused across a poll. Collapsing hid the list and left the button. Opening it restored the same filter. An unknown query said „Nic nenalezeno“. Clearing it showed all 13 buildings.

## Still open

The sidebar starts collapsed. Not deployed to `fabric-merry`.
