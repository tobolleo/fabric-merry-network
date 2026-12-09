// Město jako izometrické SVG. Geometrie budov je z buildings.spec.json (kvádry, hranoly, kužely),
// pozice ze statické mapy (map.json). Při změně stavu ani při nové čáře se budovy nepřestavují:
// mění se jen data-state a průhlednost předkreslených variant. Čáry se přidávají do vlastní vrstvy.

import { CABLE, COLORS, GRID, ICONS, STATE_PALETTE, TIMING, labelAlwaysVisible } from "./theme.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const S = 44; // pixelů na dílek mřížky
const C30 = Math.cos(Math.PI / 6);
const VIEW = [1, 1, 1]; // kamera se dívá ze směru (+x, +y, +z)
const VARIANTS = ["up", "down", "impacted", "unknown"];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
};
const centroid = (pts) => [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length);

function project([x, y, z]) {
  return [(x - y) * C30 * S, ((x + y) * 0.5 - z) * S];
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

/** Ploché stínování z návrhu: vršek 100 %, stěna k +y 75 %, stěna k +x 46 % základní barvy, zbytek je noc. */
function shade(n) {
  const side = 0.46 + 0.29 * Math.min(1, Math.max(0, (n[1] - n[0] + 1) / 2));
  const up = Math.max(0, n[2]);
  return up + (1 - up) * side;
}

/** Viditelné plochy jednoho dílu v lokálních souřadnicích, s normálou mířící ven. */
function partFaces(part) {
  if (part.kind === "box") {
    const [x, y, z] = part.min;
    const [X, Y, Z] = [x + part.size[0], y + part.size[1], z + part.size[2]];
    return [
      { pts: [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], n: [1, 0, 0] },
      { pts: [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], n: [0, 1, 0] },
      { pts: [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], n: [0, 0, 1] },
    ];
  }
  if (part.kind === "prism") {
    const to3 = part.axis === "y" ? (u, a, z) => [u, a, z] : (u, a, z) => [a, u, z];
    const prof = part.profile;
    const cu = prof.reduce((s, p) => s + p[0], 0) / prof.length;
    const cz = prof.reduce((s, p) => s + p[1], 0) / prof.length;
    const faces = [{ pts: prof.map(([u, z]) => to3(u, part.to, z)), n: to3(0, 1, 0) }];
    prof.forEach((a, i) => {
      const b = prof[(i + 1) % prof.length];
      let [nu, nz] = [b[1] - a[1], a[0] - b[0]];
      if (((a[0] + b[0]) / 2 - cu) * nu + ((a[1] + b[1]) / 2 - cz) * nz < 0) [nu, nz] = [-nu, -nz];
      faces.push({
        pts: [to3(a[0], part.from, a[1]), to3(b[0], part.from, b[1]), to3(b[0], part.to, b[1]), to3(a[0], part.to, a[1])],
        n: unit(to3(nu, 0, nz)),
      });
    });
    return faces;
  }
  if (part.kind === "frustum") {
    const { center: [cx, cy], z, radiusBottom, radiusTop, height, sides } = part;
    const ring = (r, zz) =>
      Array.from({ length: sides }, (_, i) => {
        const a = Math.PI / sides + (i * 2 * Math.PI) / sides;
        return [cx + r * Math.cos(a), cy + r * Math.sin(a), zz];
      });
    const B = ring(radiusBottom, z);
    const T = ring(radiusTop, z + height);
    const faces = [];
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      const pts = radiusTop > 0 ? [B[i], B[j], T[j], T[i]] : [B[i], B[j], T[i]];
      let n = unit(cross(sub(B[j], B[i]), sub(T[i], B[i])));
      const c = centroid(pts);
      if (dot(n, [c[0] - cx, c[1] - cy, 0]) < 0) n = n.map((v) => -v);
      faces.push({ pts, n });
    }
    if (radiusTop > 0) faces.push({ pts: T, n: [0, 0, 1] });
    return faces;
  }
  if (part.kind === "window" || part.kind === "decal") return [{ pts: part.points, n: null }];
  if (part.kind === "light") return [{ light: part.pos }];
  return [];
}

const fmt = (pts) => pts.map((p) => project(p).map((v) => v.toFixed(1)).join(",")).join(" ");

/** SVG jedné stavby (budova nebo stromek) v jedné variantě stavu. */
function drawParts(parts, [ox, oy], scale, variant) {
  const pal = STATE_PALETTE[variant];
  const place = (p) => [p[0] * scale + ox, p[1] * scale + oy, p[2] * scale];
  let out = "";
  for (const part of parts) {
    const faces = partFaces(part)
      .filter((f) => f.light || !f.n || dot(f.n, VIEW) > 1e-6)
      .map((f) => ({ ...f, pts: f.pts?.map(place), light: f.light && place(f.light) }))
      .sort((a, b) => dot(centroid(a.pts ?? [a.light]), VIEW) - dot(centroid(b.pts ?? [b.light]), VIEW));
    for (const f of faces) {
      if (f.light) {
        if (variant === "unknown") continue;
        const [x, y] = project(f.light).map((v) => v.toFixed(1));
        out += pal.lit
          ? `<circle class="halo" cx="${x}" cy="${y}" r="4"/><circle class="lt tw${1 + Math.floor(Math.random() * 3)}" cx="${x}" cy="${y}" r="1.6"/>`
          : `<circle cx="${x}" cy="${y}" r="1.4" fill="${pal.light}"/>`;
      } else if (part.mat === "emissive") {
        if (variant === "unknown") continue;
        out += pal.lit ? `<polygon class="win" points="${fmt(f.pts)}"/>` : `<polygon points="${fmt(f.pts)}" fill="${pal.win}"/>`;
      } else {
        const base = part.mat === "road" ? COLORS.road : pal[part.mat] ?? pal.wall;
        const fill = f.n ? mix(COLORS.night[0], base, shade(f.n)) : base;
        out +=
          variant === "unknown"
            ? `<polygon points="${fmt(f.pts)}" fill="${fill}" fill-opacity="0.18" stroke="${COLORS.unknown}" stroke-width="0.8" stroke-dasharray="2 2"/>`
            : `<polygon points="${fmt(f.pts)}" fill="${fill}" stroke="${fill}" stroke-width="0.6" stroke-linejoin="round"/>`;
      }
    }
  }
  return out;
}

function drawBuilding(spec, kind, at, variant) {
  const building = spec.buildings[kind];
  const items = [
    { depth: 0, svg: () => drawParts(building.parts, at, 1, variant) },
    ...building.trees.map((t) => ({
      depth: t.dx + t.dy,
      svg: () => drawParts(spec.tree, [at[0] + t.dx, at[1] + t.dy], t.scale, variant),
    })),
  ];
  let svg = items.sort((a, b) => a.depth - b.depth).map((i) => i.svg()).join("");
  if (kind === "gateway" && variant !== "unknown") {
    // Hvězda věže: plochý čtyřcípý tvar 0,22 nad vrcholem střechy.
    const [x, y] = project([at[0], at[1], 3.02]);
    const r = 0.26 * S;
    const q = r * 0.28;
    const fill = variant === "up" ? "" : ` fill="${STATE_PALETTE[variant].metal}"`;
    svg += `<path class="${variant === "up" ? "star" : ""}"${fill} d="M${x} ${y - r}L${x + q} ${y - q}L${x + r} ${y}L${x + q} ${y + q}L${x} ${y + r}L${x - q} ${y + q}L${x - r} ${y}L${x - q} ${y - q}Z"/>`;
  }
  return svg;
}

function el(name, attrs = {}, html = "") {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (html) node.innerHTML = html;
  return node;
}

function cablePath(map, fromBuilding, toBuilding) {
  const preset = map.cables.find((c) => c.from === fromBuilding.id && c.to === toBuilding.id);
  if (preset) return preset.path;
  return [[fromBuilding.x, fromBuilding.y], [fromBuilding.x, toBuilding.y], [toBuilding.x, toBuilding.y]];
}

export function createCity(svg, map, spec, { onPick }) {
  const buildingsById = new Map(map.buildings.map((b) => [b.id, b]));
  let signature = "";
  let nodes = new Map(); // deviceId -> { group, label, anchor }
  let cables = [];
  let cableLayer = null;
  let deviceBuilding = new Map();
  const lastDepth = new Map();

  function build(snapshot) {
    svg.replaceChildren();
    nodes = new Map();
    cables = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const grow = (pts) => {
      for (const p of pts) {
        const [x, y] = project(p);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    };

    const slabs = el("g", { class: "slabs" });
    const slabNames = el("g", { class: "slab-names" });
    for (const s of map.slabs) {
      const box = { kind: "box", min: [s.x, s.y, 0], size: [s.w, s.d, GRID.slabHeight], mat: "slab" };
      for (const f of partFaces(box)) {
        const fill = mix(COLORS.night[0], COLORS.slab, shade(f.n));
        slabs.append(el("polygon", { points: fmt(f.pts), fill, stroke: fill, "stroke-width": 0.6 }));
        grow(f.pts);
      }
      const [tx, ty] = project([s.x + 0.3, s.y + s.d - 0.12, GRID.slabHeight]);
      const text = el("text", { class: "slab-name", transform: `matrix(${C30} 0.5 ${-C30} 0.5 ${tx} ${ty})` });
      text.textContent = s.name;
      slabNames.append(text);
    }

    const placed = snapshot.devices.filter((d) => buildingsById.has(d.buildingId));
    deviceBuilding = new Map(placed.map((d) => [d.id, buildingsById.get(d.buildingId)]));
    cableLayer = el("g", { class: "cables" });

    const buildingLayer = el("g", { class: "buildings" });
    const labelLayer = el("g", { class: "labels" });
    const sorted = [...placed].sort((a, b) => {
      const A = deviceBuilding.get(a.id);
      const B = deviceBuilding.get(b.id);
      return A.x + A.y - (B.x + B.y);
    });
    for (const device of sorted) {
      const b = deviceBuilding.get(device.id);
      const kind = spec.buildings[b.kind] ? b.kind : device.type;
      const at = [b.x, b.y];
      const [gx, gy] = project([b.x, b.y, 0]);
      const r = GRID.selectionRingRadius;
      const anchor = spec.buildings[kind].labelAnchor;
      const [ax, ay] = project([b.x + anchor[0], b.y + anchor[1], anchor[2]]);
      const [bx, by] = project([b.x + anchor[0], b.y + anchor[1], anchor[2] - 0.45]);
      grow([[b.x - 1.4, b.y - 1.4, 0], [b.x + 1.4, b.y + 1.4, 0], [b.x, b.y, anchor[2] + 0.6]]);

      const group = el(
        "g",
        { class: "bld", "data-device": device.id, tabindex: 0, role: "button" },
        `<ellipse class="ring" cx="${gx}" cy="${gy}" rx="${r * Math.SQRT2 * C30 * S}" ry="${r * Math.SQRT2 * 0.5 * S}"/>` +
          VARIANTS.map((v) => `<g class="v v-${v}">${drawBuilding(spec, kind, at, v)}</g>`).join("") +
          `<g class="beacon"><circle class="halo-red" cx="${bx}" cy="${by}" r="9"/><circle cx="${bx}" cy="${by}" r="3.2"/></g>` +
          `<ellipse class="hit" cx="${gx}" cy="${(gy + ay) / 2}" rx="${1.2 * S}" ry="${(gy - ay) / 2 + 0.6 * S}"/>` +
          `<text class="bang" x="${(bx + 14).toFixed(1)}" y="${(by + 4).toFixed(1)}">!</text>`,
      );
      const pick = () => onPick(device.id);
      group.addEventListener("click", pick);
      group.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          pick();
        }
      });
      const label = el("g", { class: "label", transform: `translate(${ax.toFixed(1)} ${(ay - 4).toFixed(1)})` });
      group.addEventListener("mouseenter", () => label.classList.add("hover"));
      group.addEventListener("mouseleave", () => label.classList.remove("hover"));
      buildingLayer.append(group);
      labelLayer.append(label);
      nodes.set(device.id, { group, label });
    }

    // Názvy okrsků leží na přední hraně desky, nad budovami, aby je nezakryly stromky.
    svg.append(slabs, cableLayer, buildingLayer, slabNames, labelLayer);
    const pad = 24;
    svg.setAttribute("viewBox", `${minX - pad} ${minY - pad - 24} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2 + 24}`);
  }

  function renderLabel(label, device) {
    label.dataset.state = device.effective;
    label.innerHTML = `<rect height="22" rx="8" y="-22"/><g class="icon" transform="translate(0 -17)">${ICONS[device.effective]}</g><text y="-7">${escapeXml(device.nickname)}</text>`;
    const text = label.querySelector("text");
    const width = text.getComputedTextLength() + 36;
    label.querySelector("rect").setAttribute("x", (-width / 2).toFixed(1));
    label.querySelector("rect").setAttribute("width", width.toFixed(1));
    label.querySelector(".icon").setAttribute("transform", `translate(${(-width / 2 + 7).toFixed(1)} -17)`);
    text.setAttribute("x", (-width / 2 + 24).toFixed(1));
  }

  function syncCables(snapshot) {
    const links = snapshot.dependencies ?? [];
    const wanted = new Map(links.map((dep) => [dep.id, dep]));
    for (const cable of cables) {
      if (!wanted.has(cable.id)) cable.g.remove();
    }
    cables = cables.filter((cable) => wanted.has(cable.id));
    const have = new Set(cables.map((cable) => cable.id));
    for (const dep of links) {
      if (have.has(dep.id)) continue;
      const from = deviceBuilding.get(dep.parentId);
      const to = deviceBuilding.get(dep.childId);
      if (!from || !to) continue;
      const points = fmt(cablePath(map, from, to).map(([x, y]) => [x, y, GRID.slabHeight]));
      const w = CABLE.width * S;
      const pair = dep.redundancyGroup !== null;
      const line = (cls, width) => `<polyline class="${cls}" points="${points}" stroke-width="${width}"/>`;
      const g = el(
        "g",
        { class: "cable", "data-parent": dep.parentId },
        `<g class="c-dark">${line("dark", pair ? w * 3 : w)}${pair ? line("gap", w) : ""}</g>` +
          `<g class="c-lit">${line("glow", w * 5)}${line("core", pair ? w * 3 : w)}${pair ? line("gap", w) : ""}</g>`,
      );
      cableLayer.append(g);
      cables.push({ id: dep.id, g, parentId: dep.parentId });
    }
  }

  function update(snapshot, selectedId) {
    const next = JSON.stringify(snapshot.devices.map((d) => [d.id, d.buildingId, d.nickname]));
    if (next !== signature) {
      build(snapshot);
      signature = next;
    }
    syncCables(snapshot);
    const byId = new Map(snapshot.devices.map((d) => [d.id, d]));
    // Zhasíná se od zdroje dolů podle depth. Po opravě se rozsvítí stejnou vlnou, proto si hloubku pamatujeme.
    const delays = new Map();
    for (const d of snapshot.devices) {
      const stored = Number.isInteger(d.depth) ? d.depth : 0;
      const depth = d.effective === "impacted" ? stored : (lastDepth.get(d.id) ?? 0);
      lastDepth.set(d.id, d.effective === "impacted" ? stored : 0);
      delays.set(d.id, `${Math.min(depth, TIMING.maxCascadeSteps) * TIMING.cascadeStepMs}ms`);
    }

    for (const device of snapshot.devices) {
      const node = nodes.get(device.id);
      if (!node) continue;
      node.group.dataset.state = device.effective;
      node.group.style.setProperty("--delay", delays.get(device.id));
      node.group.classList.toggle("selected", device.id === selectedId);
      node.group.classList.toggle("suspect", (snapshot.suspects ?? []).includes(device.id));
      node.group.setAttribute("aria-label", `${device.nickname}, ${device.effective}`);
      if (node.label.dataset.state !== device.effective || node.label.dataset.name !== device.nickname) {
        renderLabel(node.label, device);
        node.label.dataset.name = device.nickname;
      }
      node.label.classList.toggle(
        "show",
        labelAlwaysVisible(device.effective, device.id === selectedId, snapshot.summary.impacted),
      );
    }
    for (const c of cables) {
      const parent = byId.get(c.parentId);
      c.g.classList.toggle("on", parent.effective === "up" || parent.effective === "degraded");
      c.g.classList.toggle("deg", parent.effective === "degraded");
      c.g.style.setProperty("--delay", delays.get(c.parentId));
    }
  }

  /** Text štítků se měří až s načteným písmem. */
  function remeasure(snapshot) {
    const byId = new Map(snapshot.devices.map((d) => [d.id, d]));
    for (const [id, node] of nodes) renderLabel(node.label, byId.get(id));
  }

  return { update, remeasure };
}

function escapeXml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
