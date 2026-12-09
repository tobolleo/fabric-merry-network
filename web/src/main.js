// Panely nad městem: hlavička, banner incidentu, detail zařízení, legenda.
// Vše se kreslí z jednoho snapshotu, který vrací engine nad topologií ze zdroje dat.

import { createCity } from "./city.js";
import * as data from "./data.js";
import { evaluate } from "./engine.js";
import { ICONS, STATE_NAMES } from "./theme.js";

const $ = (id) => document.getElementById(id);
const STATES = ["up", "degraded", "down", "impacted", "unknown"];
const COUNT_WORDS = { up: "v provozu", degraded: "zhoršený", down: "výpadek", impacted: "zasaženo", unknown: "neznámý" };
const LEGEND = {
  up: "svítí, odpovídá",
  degraded: "odpovídá s chybami",
  down: "neodpovídá",
  impacted: "závisí na výpadku",
  unknown: "chybí data",
};

const [map, spec] = await Promise.all([
  fetch("/map.json").then((r) => r.json()),
  fetch("/buildings.spec.json").then((r) => r.json()),
]);

const ui = { snapshot: null, selected: null, openIncident: null, legend: false, error: null, busy: false };
const city = createCity($("city"), map, spec, { onPick: select });
const segmentNames = new Map(map.slabs.map((s) => [s.segment, s.name]));

function esc(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const icon = (state) => `<svg class="ic ic-${state}" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">${ICONS[state]}</svg>`;

function plural(n, one, few, many) {
  if (n === 1) return `1 ${one}`;
  return n >= 2 && n <= 4 ? `${n} ${few}` : `${n} ${many}`;
}

function byId(id) {
  return ui.snapshot.devices.find((d) => d.id === id);
}

function row(id) {
  const d = byId(id);
  return `<li><button type="button" class="row" data-pick="${esc(d.id)}">${icon(d.effective)}<span>${esc(d.nickname)}</span><code>${esc(d.id)}</code></button></li>`;
}

function select(id) {
  ui.selected = ui.selected === id ? null : id;
  render();
}

async function refresh() {
  try {
    const topology = await data.loadTopology();
    const snapshot = topology.summary ? topology : evaluate(topology);
    if (data.source === "api") {
      const diagnosis = await data.loadDiagnosis();
      const suspects = new Set(diagnosis.suspects ?? []);
      snapshot.dependencies = diagnosis.links ?? [];
      snapshot.suspects = diagnosis.suspects ?? [];
      snapshot.devices = snapshot.devices.map((device) => ({ ...device, marked: suspects.has(device.id) }));
      ui.diagnosis = diagnosis;
      if (diagnosis.error) ui.error = diagnosis.error;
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

function renderHeader(s) {
  $("counts").innerHTML = STATES.map(
    (st) => `<span class="count">${icon(st)}<strong>${s.summary[st]}</strong><span>${COUNT_WORDS[st]}</span></span>`,
  ).join("");
  const n = (s.incidents ?? []).length;
  $("incident-btn").hidden = n === 0;
  $("incident-btn").innerHTML = `${icon("down")}${plural(n, "incident", "incidenty", "incidentů")}`;
  const diagnose = $("diagnose");
  diagnose.hidden = data.source !== "api";
  diagnose.disabled = ui.diagnosis?.status === "running" || ui.busy;
  diagnose.textContent = ui.diagnosis?.status === "running" ? "Diagnostika…" : "Diagnostika";
  const live = data.source === "api";
  $("source").className = `source ${ui.error ? "offline" : live ? "live" : "mock"}`;
  $("source").textContent = ui.error ? "Bez spojení" : live ? "Živě" : "Mock data";
}

function incidentTitle(inc) {
  if (inc.kind === "out-of-sight") {
    return { lead: "Zdroj mimo dohled", name: plural(inc.suspects.length, "podezřelé", "podezřelá", "podezřelých"), id: "" };
  }
  const root = byId(inc.rootCause);
  return { lead: "Pravděpodobný zdroj", name: root.nickname, id: root.id };
}

function incidentText(inc) {
  if (inc.kind === "out-of-sight") {
    return "Tato zařízení hlásí výpadek, ale zařízení nad nimi není vidět. Zdroj je výš v síti, mimo dohled.";
  }
  if (!inc.impacted.length) return "Na tomto zařízení zatím nic dalšího nezávisí, nebo ho drží redundance.";
  return `Výpadek tohoto zařízení vysvětluje ${plural(inc.impacted.length, "zasažené", "zasažená", "zasažených")} zařízení.`;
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
      const count = inc.impacted.length ? plural(inc.impacted.length, "zasažené", "zasažená", "zasažených") : "nic dalšího";
      if (inc !== open) {
        return `<button type="button" class="panel incident-row" data-incident="${esc(inc.id)}">${chip}<span class="muted">${t.lead}</span><strong>${esc(t.name)}</strong><span class="muted">${count}</span><svg class="chev" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>`;
      }
      const survived = inc.survivedByRedundancy.length
        ? `<p class="survived">Díky redundanci běží dál: ${inc.survivedByRedundancy.map((id) => esc(byId(id).nickname)).join(", ")}.</p>`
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
          <div><span class="caption">Pozorováno · ${inc.evidence.length}</span><ul class="rows">${inc.evidence.map(row).join("")}</ul></div>
          <div><span class="caption">Odvozeno · ${inc.inference.length}</span><ul class="rows">${inc.inference.map(row).join("") || '<li class="muted">nic</li>'}</ul></div>
        </div>
      </article>`;
    })
    .join("");
}

function deviceNote(d, s) {
  if (d.isRootCause) return "pravděpodobný zdroj incidentu";
  if (d.marked) return "podezřelý zdroj";
  if (d.suspect) return "podezřelé, zařízení nad ním není vidět";
  if (d.effective === "impacted") {
    if (!d.blamedRoots?.length) return "nedostupné";
    const roots = d.blamedRoots.map((id) => esc(byId(id).nickname)).join(", ");
    return d.masked ? `hlásí výpadek, vysvětluje ho ${roots}` : `samo běží, čeká na ${roots}`;
  }
  if (d.effective === "unknown") return "stav nevíme";
  if (d.effective === "degraded") return "odpovídá s chybami";
  if (d.effective === "down") return "neodpovídá";
  if ((s.incidents ?? []).some((i) => i.survivedByRedundancy.includes(d.id))) return "běží díky redundanci";
  return "v provozu";
}

function renderDetail(s) {
  const panel = $("detail");
  const d = ui.selected && byId(ui.selected);
  panel.hidden = !d;
  if (!d) return;
  const building = spec.buildings[map.buildings.find((b) => b.id === d.buildingId)?.kind ?? d.type];
  const dependencies = d.dependencies ?? [];
  const groupSize = new Map();
  for (const dep of dependencies) {
    if (dep.redundancyGroup) groupSize.set(dep.redundancyGroup, (groupSize.get(dep.redundancyGroup) ?? 0) + 1);
  }
  const parents = dependencies
    .map((dep) => {
      const p = byId(dep.parentId);
      const tag = dep.redundancyGroup ? `<span class="tag">stačí 1 z ${groupSize.get(dep.redundancyGroup)}</span>` : "";
      return `<li><button type="button" class="row" data-pick="${esc(p.id)}">${icon(p.effective)}<span>${esc(p.nickname)}</span>${tag}<code>${esc(p.id)}</code></button></li>`;
    })
    .join("");
  const kids = s.devices.filter((x) => (x.dependencies ?? []).some((dep) => dep.parentId === d.id)).map((x) => x.id);
  const broken = d.observed != null ? d.observed !== "up" : d.effective === "down";
  panel.innerHTML = `
    <div class="detail-head">
      <div>
        <span class="caption">${esc(building?.name ?? d.type)} · ${esc(d.type)}</span>
        <h2>${esc(d.nickname)}</h2>
        <code>${esc(d.id)}</code>
      </div>
      <button type="button" class="btn icon-btn" id="close-detail" aria-label="Zavřít">
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
      </button>
    </div>
    <div class="detail-state"><span class="pill ${d.effective}">${icon(d.effective)}${STATE_NAMES[d.effective]}</span><span class="muted">${deviceNote(d, s)}</span></div>
    <dl>
      ${d.observed != null ? `<div><dt>Pozorovaný stav</dt><dd>${STATE_NAMES[d.observed]}</dd></div>` : ""}
      <div><dt>Efektivní stav</dt><dd>${STATE_NAMES[d.effective]}</dd></div>
      <div><dt>Okrsek</dt><dd>${esc(segmentNames.get(d.segment) ?? d.segment)}</dd></div>
    </dl>
    ${parents ? `<section><span class="caption">Závisí na · ${dependencies.length}</span><ul class="rows">${parents}</ul></section>` : ""}
    ${kids.length ? `<section><span class="caption">Závisí na něm · ${kids.length}</span><ul class="rows">${kids.map(row).join("")}</ul></section>` : ""}
    <div class="detail-actions">
      <button type="button" class="btn ${broken ? "primary" : "danger"}" id="action" ${ui.busy ? "disabled" : ""}>${broken ? "Opravit" : "Rozbít"}</button>
    </div>`;
  $("close-detail").onclick = () => select(null);
  $("action").onclick = () => act(() => data.report(d.id, broken ? "up" : "down"));
}

function renderLegend() {
  $("legend-panel").hidden = !ui.legend;
  $("legend-btn").setAttribute("aria-expanded", String(ui.legend));
  $("legend-panel").innerHTML = `<span class="caption">Legenda</span><ul>${STATES.map(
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
  renderDetail(s);
  renderLegend();
  $("hint").hidden = Boolean(ui.selected || (s.incidents ?? []).length);
  city.update(s, ui.selected);
}

document.addEventListener("click", (event) => {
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
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && ui.selected) select(null);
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

await refresh();
document.fonts.ready.then(() => ui.snapshot && city.remeasure(ui.snapshot));
data.watch(refresh);
