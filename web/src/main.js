// Panely nad městem: hlavička, banner incidentu, detail zařízení, legenda.
// Vše se kreslí z jednoho snapshotu, který vrací engine nad topologií ze zdroje dat.

import { createCity } from "./city.js";
import * as data from "./data.js";
import { evaluate } from "./engine.js";
import { createLoader } from "./loader.js";
import { ICONS, STATE_NAMES } from "./theme.js";

const $ = (id) => document.getElementById(id);
// Načítací obrazovka se soby běží od první chvíle. Lišta ukazuje skutečné kroky níž.
// Město se začne stavět, až Santa zvedne oponu.
const loader = createLoader($("loader"), { onReveal: () => city.start() });
loader.progress(0.1);
const CHARACTERS = ["elf-idle", "elf-walk", "elf-hammer", "elf-cheer", "krampus", "krampus-no-chain", "gift", "santa-flight"];
const STATES = ["up", "degraded", "down", "impacted", "unknown"];
const COUNT_WORDS = { up: "up", degraded: "degraded", down: "down", impacted: "affected", unknown: "unknown" };
const LEGEND = {
  up: "lit, answering",
  degraded: "answering with errors",
  down: "not answering",
  impacted: "depends on an outage",
  unknown: "no data",
};

const [map, spec] = await Promise.all([
  fetch("/map.json").then((r) => r.json()),
  fetch("/buildings.spec.json").then((r) => r.json()),
]);
loader.progress(0.35);

const ui = { snapshot: null, selected: null, openIncident: null, legend: false, error: null, busy: false, debug: [], fixing: null, debugOpen: false, debugQuery: "" };
const MONITOR_STATES = ["up", "down"];
// Parta přiběhne (0,9 s), chvíli buší kladivem a pak se zařízení opraví.
const REPAIR_MS = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 2400;
const GUIDE_KEY = "northpole-guide-seen";
const city = createCity($("city"), map, spec, {
  holdIntro: true,
  onPick: select,
  onReady: showGuide,
  // Vyhnat Krampuse = opravit zdroj, stejná cesta jako Opravit v Ladění.
  onExpel: (id) => {
    dismissGuide();
    repair(id);
  },
});

/**
 * Průvodce jen při prvním spuštění: skřítek stojí u budovy a ukáže, že výpadek se vyvolává v Ladění.
 * Stránka vazby nezná, takže budovu vybere podle typu: router v jádru sítě má nejvíc co zhasnout.
 */
function showGuide() {
  if (ui.interacted) return;
  try {
    if (localStorage.getItem(GUIDE_KEY)) return;
  } catch {
    return;
  }
  const devices = ui.snapshot?.devices ?? [];
  const target = devices.find((d) => d.type === "router") ?? devices.find((d) => d.type !== "gateway");
  if (!target) return;
  ui.guide = true;
  city.showGuide(target.id, data.source === "api" ? "Break this building from Debug on the left." : "Click this building.");
  render();
}

function dismissGuide() {
  ui.interacted = true;
  if (!ui.guide) return;
  ui.guide = false;
  city.hideGuide();
  try {
    localStorage.setItem(GUIDE_KEY, "1");
  } catch {}
}
const segmentNames = new Map(map.slabs.map((s) => [s.segment, s.name]));

function esc(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const icon = (state) => `<svg class="ic ic-${state}" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">${ICONS[state]}</svg>`;

function countLabel(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

function byId(id) {
  return ui.snapshot.devices.find((d) => d.id === id);
}

function row(id) {
  const d = byId(id);
  return `<li><button type="button" class="row" data-pick="${esc(d.id)}">${icon(d.effective)}<span>${esc(d.nickname)}</span><code>${esc(d.id)}</code></button></li>`;
}

function select(id) {
  dismissGuide();
  ui.selected = ui.selected === id ? null : id;
  render();
}

async function refresh() {
  try {
    const topology = await data.loadTopology();
    const snapshot = topology.summary ? topology : evaluate(topology);
    if (data.source === "api") {
      const [diagnosis, debug] = await Promise.all([data.loadDiagnosis(), data.loadDebug()]);
      snapshot.dependencies = diagnosis.links ?? [];
      snapshot.suspects = diagnosis.suspects ?? [];
      ui.diagnosis = diagnosis;
      ui.debug = debug.devices;
      if (diagnosis.error) ui.error = diagnosis.error;
    } else {
      ui.debug = snapshot.devices.map((device) => ({
        id: device.id,
        nickname: device.nickname,
        observed: device.observed,
      }));
    }
    ui.snapshot = snapshot;
    if (!ui.diagnosis?.error) ui.error = null;
  } catch (error) {
    ui.error = error.message;
  }
  render();
}

async function act(run) {
  if (ui.busy) return;
  ui.busy = true;
  try {
    await run();
    ui.error = null;
  } catch (error) {
    ui.error = error.message;
  }
  ui.busy = false;
  await refresh();
}

function shownStates() {
  return data.source === "api" ? MONITOR_STATES : STATES;
}

function renderHeader(s) {
  $("counts").innerHTML = shownStates().map(
    (st) => `<span class="count">${icon(st)}<strong>${s.summary[st]}</strong><span>${COUNT_WORDS[st]}</span></span>`,
  ).join("");
  const n = (s.incidents ?? []).length;
  $("incident-btn").hidden = n === 0;
  $("incident-btn").innerHTML = `${icon("down")}${countLabel(n, "incident", "incidents")}`;
  const diagnose = $("diagnose");
  diagnose.hidden = data.source !== "api";
  diagnose.disabled = ui.diagnosis?.status === "running" || ui.busy;
  diagnose.textContent = ui.diagnosis?.status === "running" ? "Diagnosing…" : "Diagnose";
  const live = data.source === "api";
  $("source").className = `source ${ui.error ? "offline" : live ? "live" : "mock"}`;
  $("source").textContent = ui.error ? "No connection" : live ? "Live" : "Mock data";
}

function incidentTitle(inc) {
  if (inc.kind === "out-of-sight") {
    return { lead: "Source out of sight", name: countLabel(inc.suspects.length, "suspect", "suspects"), id: "" };
  }
  const root = byId(inc.rootCause);
  return { lead: "Probable source", name: root.nickname, id: root.id };
}

function incidentText(inc) {
  if (inc.kind === "out-of-sight") {
    return "These devices report an outage, but the device above them is not visible. The source is higher in the network, out of sight.";
  }
  if (!inc.impacted.length) return "Nothing else depends on this device yet, or redundancy is holding it up.";
  return `This outage explains ${countLabel(inc.impacted.length, "affected device", "affected devices")}.`;
}

function renderBanner(s) {
  const incidents = s.incidents ?? [];
  const banner = $("banner");
  banner.hidden = incidents.length === 0;
  if (banner.hidden) return;
  const open = ui.selected ? null : (incidents.find((i) => i.id === ui.openIncident) ?? incidents[0]);
  banner.innerHTML = incidents
    .map((inc) => {
      const t = incidentTitle(inc);
      const chip = `<span class="chip ${inc.kind === "out-of-sight" ? "unknown" : "down"}">${icon(inc.kind === "out-of-sight" ? "unknown" : "down")}</span>`;
      const count = inc.impacted.length ? countLabel(inc.impacted.length, "affected", "affected") : "nothing else";
      if (inc !== open) {
        return `<button type="button" class="panel incident-row" data-incident="${esc(inc.id)}">${chip}<span class="muted">${t.lead}</span><strong>${esc(t.name)}</strong><span class="muted">${count}</span><svg class="chev" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>`;
      }
      const survived = inc.survivedByRedundancy.length
        ? `<p class="survived">Still running thanks to redundancy: ${inc.survivedByRedundancy.map((id) => esc(byId(id).nickname)).join(", ")}.</p>`
        : "";
      const head =
        inc.kind === "out-of-sight"
          ? `<ul class="rows">${inc.suspects.map(row).join("")}</ul>`
          : `<button type="button" class="incident-name" data-pick="${esc(t.id)}"><span>${esc(t.name)}</span><code>${esc(t.id)}</code></button>`;
      return `<article class="panel incident">
        <div class="incident-top">${chip}<span class="muted">${t.lead}</span></div>
        ${head}
        <p>${incidentText(inc)}</p>
        ${survived}
        <div class="columns">
          <div><span class="caption">Observed · ${inc.evidence.length}</span><ul class="rows">${inc.evidence.map(row).join("")}</ul></div>
          <div><span class="caption">Inferred · ${inc.inference.length}</span><ul class="rows">${inc.inference.map(row).join("") || '<li class="muted">none</li>'}</ul></div>
        </div>
      </article>`;
    })
    .join("");
}

function renderDetail() {
  const panel = $("detail");
  const d = ui.selected && byId(ui.selected);
  panel.hidden = !d;
  if (!d) return;
  const building = spec.buildings[map.buildings.find((b) => b.id === d.buildingId)?.kind ?? d.type];
  panel.innerHTML = `
    <div class="detail-head">
      <div>
        <span class="caption">${esc(building?.name ?? d.type)} · ${esc(d.type)}</span>
        <h2>${esc(d.nickname)}</h2>
        <code>${esc(d.id)}</code>
      </div>
      <button type="button" class="btn icon-btn" id="close-detail" aria-label="Close">
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
      </button>
    </div>
    <div class="detail-state"><span class="pill ${d.effective}">${icon(d.effective)}${STATE_NAMES[d.effective]}</span></div>
    <dl>
      <div><dt>District</dt><dd>${esc(segmentNames.get(d.segment) ?? d.segment)}</dd></div>
    </dl>`;
  $("close-detail").onclick = () => select(null);
}

function fold(value) {
  return value.toLocaleLowerCase("en").normalize("NFD").replace(/\p{M}/gu, "");
}

function renderDebug() {
  const dock = $("debug-dock");
  const devices = [...ui.debug].sort((a, b) => a.nickname.localeCompare(b.nickname, "en"));
  dock.hidden = devices.length === 0;
  const open = ui.debugOpen && devices.length > 0;
  dock.dataset.open = String(open);
  $("debug").hidden = !open;
  $("debug-toggle").setAttribute("aria-expanded", String(open));
  const query = fold(ui.debugQuery.trim());
  const shown = query
    ? devices.filter((device) => fold(device.nickname).includes(query) || fold(device.id).includes(query))
    : devices;
  const html = shown.length
    ? shown.map((device) => {
      const broken = device.observed === "down";
      const fixing = ui.fixing === device.id;
      const label = fixing ? "Repairing…" : broken ? "Repair" : "Break";
      return `<li class="debug-row"><span>${esc(device.nickname)}</span><button type="button" class="btn ${broken ? "primary" : "danger"}" data-debug="${esc(device.id)}" data-observed="${broken ? "up" : "down"}" ${ui.busy || fixing ? "disabled" : ""}>${label}</button></li>`;
    }).join("")
    : `<li class="muted debug-empty">Nothing found</li>`;
  const list = $("debug-list");
  if (list.dataset.stamp === html) return;
  list.dataset.stamp = html;
  list.innerHTML = html;
}

/** Oprava z Ladění: skřítci se seběhnou k budově, chvíli buší kladivem a pak se zařízení nahlásí jako běžící. */
function repair(id) {
  if (ui.fixing) return;
  ui.fixing = id;
  render();
  setTimeout(() => {
    ui.fixing = null;
    act(() => data.report(id, "up"));
  }, REPAIR_MS);
}

function renderLegend() {
  $("legend-panel").hidden = !ui.legend;
  $("legend-btn").setAttribute("aria-expanded", String(ui.legend));
  $("legend-panel").innerHTML = `<span class="caption">Legend</span><ul>${shownStates().map(
    (st) => `<li><span class="chip ${st}">${icon(st)}</span><strong>${STATE_NAMES[st]}</strong><span class="muted">${LEGEND[st]}</span></li>`,
  ).join("")}</ul>`;
}

function render() {
  const s = ui.snapshot;
  $("error").hidden = !ui.error;
  $("error").textContent = ui.error ?? "";
  if (!s) return;
  if (ui.selected && !byId(ui.selected)) ui.selected = null;
  renderHeader(s);
  renderBanner(s);
  renderDetail();
  renderDebug();
  renderLegend();
  $("hint").hidden = Boolean(ui.selected || (s.incidents ?? []).length || ui.guide);
  city.update(s, ui.selected, { fixing: ui.fixing, diagnosis: ui.diagnosis?.status });
  // Santa hlídá celek: létá, jen když všechny budovy svítí. Při výpadku zmizí.
  ui.calm = (s.summary?.down ?? 0) === 0 && !(s.incidents ?? []).length;
  if (!ui.calm) $("santa").classList.remove("flying");
}

document.addEventListener("click", (event) => {
  const debug = event.target.closest("[data-debug]");
  if (debug) {
    dismissGuide();
    if (debug.dataset.observed === "up") repair(debug.dataset.debug);
    else act(() => data.report(debug.dataset.debug, "down"));
    return;
  }
  const pick = event.target.closest("[data-pick]");
  if (pick) {
    ui.selected = pick.dataset.pick;
    render();
    return;
  }
  const incident = event.target.closest("[data-incident]");
  if (incident) {
    ui.openIncident = incident.dataset.incident;
    ui.selected = null;
    render();
  }
});
const VIEW_KEYS = {
  q: () => city.rotate(-90),
  e: () => city.rotate(90),
  "+": () => city.zoom(1.4),
  "=": () => city.zoom(1.4),
  "-": () => city.zoom(1 / 1.4),
  0: () => city.fit(),
};
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && ui.selected) select(null);
  if (event.metaKey || event.ctrlKey || event.altKey || (event.target instanceof Element && event.target.closest("input, textarea"))) return;
  VIEW_KEYS[event.key.toLowerCase()]?.();
});
$("rotate-left").onclick = () => city.rotate(-90);
$("rotate-right").onclick = () => city.rotate(90);
$("zoom-in").onclick = () => city.zoom(1.4);
$("zoom-out").onclick = () => city.zoom(1 / 1.4);
$("fit").onclick = () => city.fit();
$("debug-toggle").onclick = () => {
  ui.debugOpen = !ui.debugOpen;
  renderDebug();
  if (ui.debugOpen) $("debug-query").focus();
};
$("debug-query").addEventListener("input", (event) => {
  ui.debugQuery = event.target.value;
  renderDebug();
});
$("legend-btn").onclick = () => {
  ui.legend = !ui.legend;
  renderLegend();
};
$("incident-btn").onclick = () => {
  ui.selected = null;
  render();
};
$("diagnose").onclick = () => act(() => data.startDiagnosis());
$("reset").onclick = () => act(() => data.reset());

/**
 * Santa přeletí oblohu jednou za čas. Mezi přelety je skrytý, takže jeho animace nic nestojí.
 * Při omezeném pohybu nelétá vůbec.
 */
function scheduleSanta(delay) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  setTimeout(() => {
    if (ui.calm) $("santa").classList.add("flying");
    else scheduleSanta(5000);
  }, delay);
}
$("santa").addEventListener("animationend", () => {
  $("santa").classList.remove("flying");
  scheduleSanta(20000);
});

await refresh();
loader.progress(0.7);
// Kresby postav se načtou dopředu, aby Krampus ani skřítci při prvním objevení neprobliknuli.
const timeout = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await Promise.race([
  Promise.all(
    CHARACTERS.map((name) => {
      const image = new Image();
      image.src = `/characters/${name}.svg`;
      return image.decode().catch(() => {});
    }),
  ),
  timeout(2500),
]);
loader.progress(0.9);
await Promise.race([document.fonts.ready, timeout(1500)]);
loader.progress(1);
// Ve finále načítání už Santa jednou přeletěl, první pravidelný přelet nad městem přijde až za chvíli.
scheduleSanta(25000);
data.watch(refresh);
