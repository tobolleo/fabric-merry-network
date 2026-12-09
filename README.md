# NorthPole

A network drawn as a Christmas town. Built for the IP Fabric merry hackathon.

The map is monitoring. Each building is a device, and it only shows whether that building is up or down. Cables, dependencies, and the source of an outage stay off the map, so a device that failed and a device that only went dark look the same.

Diagnosis is a separate step. It connects to the devices that themselves report down, learns their links, and marks the probable sources. A device that is still reporting up is a consequence, not a source.

Break and repair live in the Debug sidebar. The outage then spreads through the town on its own.
