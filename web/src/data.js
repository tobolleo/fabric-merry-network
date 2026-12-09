// Zdroj dat pro město. Výchozí je živé API. ?data=mock čte web/mock/topology.json.
// GET /api/topology vrací jen stav budov. down a impacted tam vypadají stejně. Vazby v té odpovědi nejsou.

export const source = new URLSearchParams(location.search).get("data") === "mock" ? "mock" : "api";

const POLL_MS = 500;
let mockTopology = null;

async function getJson(url, init) {
  const response = await fetch(url, { cache: "no-store", ...init });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? `${url} returned ${response.status}`);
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

/** Vlastní hlášení pro lištu ladění. Bez effective a bez vazeb. */
export function loadDebug() {
  return getJson("/api/debug/devices");
}

export function startDiagnosis() {
  return getJson("/api/diagnosis", { method: "POST" });
}

export function loadDiagnosis() {
  return getJson("/api/diagnosis");
}

export async function reset() {
  if (source === "api") {
    await getJson("/api/simulator/reset", { method: "POST" });
    return;
  }
  mockTopology = null;
}

/** V režimu API se stav budov načítá znovu každých 500 ms. Mock se mění jen akcemi. */
export function watch(onChange) {
  if (source !== "api") return;
  setInterval(onChange, POLL_MS);
}
