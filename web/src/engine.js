// Diagnostika podle docs/CONTRACT.md: jeden průchod grafem shora dolů, rodič před dítětem.
// Čistá funkce bez I/O. Vstup je tvar GET /api/topology, výstup jsou efektivní stavy a incidenty.

const ALIVE = new Set(["up", "degraded"]);
const DEAD = new Set(["down", "impacted"]);

/** Skupiny závislostí jednoho dítěte. Povinná závislost je skupina s jedním rodičem. */
function groupsOf(device) {
  const groups = new Map();
  for (const dep of device.dependencies) {
    const key = dep.redundancyGroup ?? `!${dep.parentId}`;
    if (!groups.has(key)) groups.set(key, { group: dep.redundancyGroup, parents: [] });
    groups.get(key).parents.push(dep.parentId);
  }
  return [...groups.values()];
}

function groupState(parents, view) {
  const states = parents.map((id) => view.get(id).effective);
  if (states.some((s) => ALIVE.has(s))) return "ok";
  if (states.every((s) => DEAD.has(s))) return "fail";
  return "unknown";
}

/** Pořadí rodič před dítětem. Zařízení v cyklu nebo s neznámým rodičem se přidají na konec. */
function topoOrder(devices) {
  const ids = new Set(devices.map((d) => d.id));
  const pending = new Map(devices.map((d) => [d.id, new Set(d.dependencies.map((x) => x.parentId).filter((p) => ids.has(p)))]));
  const order = [];
  let ready = devices.filter((d) => pending.get(d.id).size === 0).map((d) => d.id);
  while (ready.length) {
    const next = [];
    for (const id of ready) {
      order.push(id);
      pending.delete(id);
      for (const [child, parents] of pending) {
        if (parents.delete(id) && parents.size === 0) next.push(child);
      }
    }
    ready = next;
  }
  return order.concat([...pending.keys()]);
}

export function evaluate(topology) {
  const byId = new Map(topology.devices.map((d) => [d.id, d]));
  const view = new Map();

  for (const id of topoOrder(topology.devices)) {
    const device = byId.get(id);
    const groups = groupsOf(device).filter((g) => g.parents.every((p) => view.has(p)));
    const judged = groups.map((g) => ({ ...g, state: groupState(g.parents, view) }));
    const failed = judged.filter((g) => g.state === "fail");
    const unseen = judged.filter((g) => g.state === "unknown");
    const v = {
      ...device,
      effective: device.observed,
      isRootCause: false,
      suspect: false,
      masked: false,
      blamedRoots: [],
      unsatisfied: [...failed, ...unseen].map(({ group, parents, state }) => ({ group, parents, state })),
      depth: 0,
    };

    if (failed.length) {
      v.effective = "impacted";
      v.masked = device.observed === "down" || device.observed === "unknown";
      const blamed = new Set();
      let depth = Infinity;
      for (const g of failed) {
        for (const p of g.parents) {
          const pv = view.get(p);
          pv.blamedRoots.forEach((r) => blamed.add(r));
          depth = Math.min(depth, pv.depth + 1);
        }
      }
      v.blamedRoots = [...blamed];
      v.depth = depth;
    } else if (device.observed === "down") {
      v.blamedRoots = [id];
      if (unseen.length) v.suspect = true;
      else v.isRootCause = true;
    }
    view.set(id, v);
  }

  const devices = topology.devices.map((d) => view.get(d.id));
  const survivors = (hit) =>
    devices
      .filter((d) => d.effective !== "impacted" && !hit.has(d.id))
      .filter((d) => groupsOf(d).some((g) => g.group !== null && g.parents.some((p) => hit.has(p))))
      .map((d) => d.id);

  const incidents = [];

  for (const root of devices.filter((d) => d.isRootCause)) {
    const impacted = devices.filter((d) => d.effective === "impacted" && d.blamedRoots.includes(root.id)).map((d) => d.id);
    const hit = new Set([root.id, ...impacted]);
    incidents.push({
      id: `inc-${root.id}`,
      kind: "source",
      rootCause: root.id,
      suspects: [],
      impacted,
      survivedByRedundancy: survivors(hit),
      evidence: [root.id, ...impacted.filter((id) => view.get(id).observed === "down")],
      inference: impacted,
    });
  }

  // Podezřelé: hlásí down, rodič je mimo dohled. Víc takových za stejným neviditelným rodičem je jedna skupina.
  const suspectGroups = new Map();
  for (const d of devices.filter((x) => x.suspect)) {
    const hidden = d.unsatisfied
      .filter((u) => u.state === "unknown")
      .flatMap((u) => u.parents.filter((p) => view.get(p).effective === "unknown"))
      .sort()
      .join(",");
    if (!suspectGroups.has(hidden)) suspectGroups.set(hidden, []);
    suspectGroups.get(hidden).push(d.id);
  }
  for (const [hidden, suspects] of suspectGroups) {
    const impacted = devices
      .filter((d) => d.effective === "impacted" && d.blamedRoots.some((r) => suspects.includes(r)))
      .map((d) => d.id);
    const hit = new Set([...suspects, ...impacted]);
    incidents.push({
      id: `out-${hidden || suspects.join(",")}`,
      kind: "out-of-sight",
      rootCause: null,
      suspects,
      impacted,
      survivedByRedundancy: survivors(hit),
      evidence: [...suspects, ...impacted.filter((id) => view.get(id).observed === "down")],
      inference: impacted,
    });
  }

  const summary = { up: 0, degraded: 0, down: 0, impacted: 0, unknown: 0, activeIncidents: incidents.length };
  for (const d of devices) summary[d.effective] += 1;

  return { summary, devices, dependencies: topology.dependencies, incidents };
}
