// Zdroj dat pro město. Výchozí je mock (web/mock/topology.json), ?data=api čte živé GET /api/topology.
// Oba vrací stejný tvar: { devices: [...], dependencies: [...] } s pozorovaným stavem a buildingId.
// Efektivní stav zatím počítá engine v prohlížeči, protože server ho ještě nevrací.

export const source = new URLSearchParams(location.search).get("data") === "api" ? "api" : "mock";

const POLL_MS = 2000;
let mockTopology = null;

async function getJson(url, init) {
  const response = await fetch(url, { cache: "no-store", ...init });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? `${url} vrátil ${response.status}`);
  }
  return response.json();
}

export async function loadTopology() {
  if (source === "api") return getJson("/api/topology");
  mockTopology ??= await getJson("/mock/topology.json");
  return structuredClone(mockTopology);
}

/** Změní pozorovaný stav zařízení. Tlačítka Rozbít a Opravit jdou jen tudy. */
export async function report(deviceId, observed) {
  if (source === "api") {
    await getJson("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deviceId, observed, source: "ui" }),
    });
    return;
  }
  const device = mockTopology.devices.find((d) => d.id === deviceId);
  device.observed = observed;
  device.observedAt = new Date().toISOString();
}

export async function reset() {
  if (source === "api") {
    await getJson("/api/simulator/reset", { method: "POST" });
    return;
  }
  mockTopology = null;
}

/** V režimu API se topologie načítá znovu každé 2 s. Mock se mění jen akcemi. */
export function watch(onChange) {
  if (source !== "api") return;
  setInterval(onChange, POLL_MS);
}
