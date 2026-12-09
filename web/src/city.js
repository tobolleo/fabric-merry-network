// Město jako izometrické SVG. Geometrie budov je z buildings.spec.json (kvádry, hranoly, kužely),
// pozice ze statické mapy (map.json). Kamera se otáčí kolem svislé osy: při změně úhlu se scéna znovu promítne.
// Při změně stavu ani při nové vazbě z diagnostiky se budovy nepřestavují: mění se jen data-state
// a průhlednost předkreslených variant, kabely se přidávají do vlastní vrstvy. Živé zhasínání přichází
// ze serveru po skocích, město ho jen překreslí. Postavy řídí actors.js.

import { createActors } from "./actors.js";
import { CABLE, COLORS, GRID, ICONS, STATE_PALETTE, TIMING, labelAlwaysVisible } from "./theme.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const S = 44; // pixelů na dílek mřížky
const C30 = Math.cos(Math.PI / 6);
const VIEW = [1, 1, 1]; // kamera se dívá ze směru (+x, +y, +z), otáčí se svět
const VARIANTS = ["up", "down", "impacted", "unknown"];
const FLOW_CYCLE_MS = 3200; // jak často vyrazí puls světla od brány
const FLOW_SPEED = 3.2; // dílků za sekundu
const ALIVE = new Set(["up", "degraded"]);
const BUILD_STEP_MS = 420;
const ZOOM = { min: 0.7, max: 4 };
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
};
const centroid = (pts) => [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length);
const avg = (list) => list.reduce((s, v) => s + v, 0) / list.length;

/** Promítání pro jeden úhel kamery. Svět se otočí kolem středu města, pak jde do izometrie. */
function makeView(angle, center) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rotN = ([x, y, z]) => [x * cos - y * sin, x * sin + y * cos, z];
  const rot = ([x, y, z]) => {
    const [dx, dy] = rotN([x - center[0], y - center[1], 0]);
    return [center[0] + dx, center[1] + dy, z];
  };
  return {
    angle,
    rotN,
    project(p) {
      const [x, y, z] = rot(p);
      return [(x - y) * C30 * S, ((x + y) * 0.5 - z) * S];
    },
    depth(p) {
      return dot(rot(p), VIEW);
    },
    /** Kam na obrazovce míří vodorovný směr světa, na jednotku délky. */
    screenDir(v) {
      const [x, y] = rotN([v[0], v[1], 0]);
      return [(x - y) * C30, (x + y) * 0.5];
    },
  };
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

/** Ploché stínování z návrhu podle normály vůči kameře: vršek 100 %, levá stěna 75 %, pravá 46 %. */
function shade(n) {
  const side = 0.46 + 0.29 * Math.min(1, Math.max(0, (n[1] - n[0] + 1) / 2));
  const up = Math.max(0, n[2]);
  return up + (1 - up) * side;
}

/** Plochy jednoho dílu v lokálních souřadnicích, s normálou mířící ven. Spodky nejsou nikdy vidět. */
function partFaces(part) {
  if (part.kind === "box") {
    const [x, y, z] = part.min;
    const [X, Y, Z] = [x + part.size[0], y + part.size[1], z + part.size[2]];
    return [
      { pts: [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], n: [1, 0, 0] },
      { pts: [[x, y, z], [x, Y, z], [x, Y, Z], [x, y, Z]], n: [-1, 0, 0] },
      { pts: [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], n: [0, 1, 0] },
      { pts: [[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], n: [0, -1, 0] },
      { pts: [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], n: [0, 0, 1] },
    ];
  }
  if (part.kind === "prism") {
    const to3 = part.axis === "y" ? (u, a, z) => [u, a, z] : (u, a, z) => [a, u, z];
    const prof = part.profile;
    const cu = avg(prof.map((p) => p[0]));
    const cz = avg(prof.map((p) => p[1]));
    const faces = [
      { pts: prof.map(([u, z]) => to3(u, part.to, z)), n: to3(0, 1, 0) },
      { pts: prof.map(([u, z]) => to3(u, part.from, z)), n: to3(0, -1, 0) },
    ];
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
  if (part.kind === "window" || part.kind === "decal") {
    const pts = part.points;
    let n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    const c = centroid(pts);
    if (Math.abs(n[2]) > 0.9) n = [0, 0, 1];
    else if (dot(n, [c[0], c[1], 0]) < 0) n = n.map((v) => -v);
    return [{ pts, n }];
  }
  if (part.kind === "light") return [{ light: part.pos }];
  return [];
}

function partCenter(part) {
  if (part.kind === "box") return part.min.map((m, i) => m + part.size[i] / 2);
  if (part.kind === "prism") {
    const u = avg(part.profile.map((p) => p[0]));
    const z = avg(part.profile.map((p) => p[1]));
    const a = (part.from + part.to) / 2;
    return part.axis === "y" ? [u, a, z] : [a, u, z];
  }
  if (part.kind === "frustum") return [part.center[0], part.center[1], part.z + part.height / 3];
  if (part.kind === "light") return part.pos;
  return centroid(part.points);
}

const fmt = (view, pts) => pts.map((p) => view.project(p).map((v) => v.toFixed(1)).join(",")).join(" ");

/** SVG jedné stavby. Díly i plochy se řadí podle hloubky, aby to sedělo pod libovolným úhlem. */
function drawParts(parts, [ox, oy], scale, view, style) {
  const place = (p) => [p[0] * scale + ox, p[1] * scale + oy, p[2] * scale];
  const ordered = parts
    .map((part, i) => {
      const c = place(partCenter(part));
      const onGround = part.kind === "decal" && c[2] < 0.05;
      return { part, i, d: onGround ? -Infinity : view.depth(c) };
    })
    .sort((a, b) => a.d - b.d || a.i - b.i);
  let out = "";
  for (const { part } of ordered) {
    const faces = partFaces(part)
      .map((f) => (f.light ? { light: place(f.light) } : { pts: f.pts.map(place), n: view.rotN(f.n) }))
      .filter((f) => f.light || dot(f.n, VIEW) > 1e-6)
      .sort((a, b) => view.depth(centroid(a.pts ?? [a.light])) - view.depth(centroid(b.pts ?? [b.light])));
    for (const f of faces) out += style(part, f, view);
  }
  return out;
}

function buildingStyle(variant) {
  const pal = STATE_PALETTE[variant];
  const unknown = variant === "unknown";
  return (part, f, view) => {
    if (f.light) {
      if (unknown) return "";
      const [x, y] = view.project(f.light).map((v) => v.toFixed(1));
      return pal.lit
        ? `<circle class="halo" cx="${x}" cy="${y}" r="4"/><circle class="lt" cx="${x}" cy="${y}" r="1.6"/>`
        : `<circle cx="${x}" cy="${y}" r="1.4" fill="${pal.light}"/>`;
    }
    const pts = fmt(view, f.pts);
    if (part.mat === "emissive") {
      if (unknown) return "";
      return pal.lit ? `<polygon class="win" points="${pts}"/>` : `<polygon points="${pts}" fill="${pal.win}"/>`;
    }
    const base = part.mat === "road" ? COLORS.road : pal[part.mat] ?? pal.wall;
    const fill = mix(COLORS.night[0], base, shade(f.n));
    return unknown
      ? `<polygon points="${pts}" fill="${fill}" fill-opacity="0.18" stroke="${COLORS.unknown}" stroke-width="0.8" stroke-dasharray="2 2"/>`
      : `<polygon points="${pts}" fill="${fill}" stroke="${fill}" stroke-width="0.6" stroke-linejoin="round"/>`;
  };
}

function drawBuilding(spec, kind, at, variant, view) {
  const building = spec.buildings[kind];
  const style = buildingStyle(variant);
  const items = [
    { d: view.depth([at[0], at[1], 0]), svg: () => drawParts(building.parts, at, 1, view, style) },
    ...building.trees.map((t) => ({
      d: view.depth([at[0] + t.dx, at[1] + t.dy, 0]),
      svg: () => drawParts(spec.tree, [at[0] + t.dx, at[1] + t.dy], t.scale, view, style),
    })),
  ];
  let svg = items.sort((a, b) => a.d - b.d).map((i) => i.svg()).join("");
  if (kind === "gateway" && variant !== "unknown") {
    // Hvězda věže: plochý čtyřcípý tvar 0,22 nad vrcholem střechy.
    const [x, y] = view.project([at[0], at[1], 3.02]);
    const r = 0.26 * S;
    const q = r * 0.28;
    const lit = variant === "up";
    svg += `<path class="${lit ? "star" : ""}"${lit ? "" : ` fill="${STATE_PALETTE[variant].metal}"`} d="M${x} ${y - r}L${x + q} ${y - q}L${x + r} ${y}L${x + q} ${y + q}L${x} ${y + r}L${x - q} ${y + q}L${x - r} ${y}L${x - q} ${y - q}Z"/>`;
  }
  return svg;
}

/**
 * Cedule okrsku: dva sloupky, deska se sněhovou čepicí a nápis na straně otočené ke kameře.
 * Nápis leží v rovině desky, takže se s městem natáčí, a vždy se čte zleva doprava.
 * Lampička na sloupku svítí barvou nejhoršího stavu v okrsku.
 */
function drawSign(slab, view) {
  const { x, y, axis } = slab.sign;
  const text = slab.name.toUpperCase().replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const half = (slab.name.length * 8.2 + 26) / S / 2;
  const T = 0.035;
  const box = (a0, a1, t, z0, z1, mat) =>
    axis === "x"
      ? { kind: "box", min: [a0, -t, z0], size: [a1 - a0, 2 * t, z1 - z0], mat }
      : { kind: "box", min: [-t, a0, z0], size: [2 * t, a1 - a0, z1 - z0], mat };
  const post = half - 0.1;
  const parts = [
    box(-post - 0.035, -post + 0.035, 0.035, 0, 0.8, "metal"),
    box(post - 0.035, post + 0.035, 0.035, 0, 0.8, "metal"),
    box(-half, half, T, 0.36, 0.8, "trim"),
    box(-half - 0.02, half + 0.02, T + 0.02, 0.8, 0.84, "snow"),
  ];
  let svg = drawParts(parts, [x, y], 1, view, buildingStyle("up"));

  const along = axis === "x" ? [1, 0] : [0, 1];
  const across = axis === "x" ? [0, 1] : [1, 0];
  const face = dot(view.rotN([...across, 0]), VIEW) >= 0 ? across : across.map((v) => -v);
  let dir = along;
  if (view.screenDir(dir)[0] < 0) dir = dir.map((v) => -v);
  const [a, b] = view.screenDir(dir);
  const [tx, ty] = view.project([x + face[0] * (T + 0.004), y + face[1] * (T + 0.004), 0.58]);
  svg += `<text class="sign-text" text-anchor="middle" dy="0.36em" transform="matrix(${a} ${b} 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)})">${text}</text>`;

  // Lampička na levém sloupku (z pohledu kamery).
  const left = dir.map((v) => -v * post);
  const [lx, ly] = view.project([x + left[0], y + left[1], 0.9]);
  svg += `<circle class="sign-halo" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="9"/><circle class="sign-lamp" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3"/>`;
  return el("g", { class: "sign" }, svg);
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

function tween(ms, step, done) {
  if (reducedMotion.matches) {
    step(1);
    done?.();
    return;
  }
  const start = performance.now();
  const frame = (now) => {
    const k = Math.min(1, (now - start) / ms);
    step(k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
    if (k < 1) requestAnimationFrame(frame);
    else done?.();
  };
  requestAnimationFrame(frame);
}

/** Deterministický generátor náhody: stejná mapa dá vždy stejný les. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Kulisa města: krajina, les, domky, velký strom, kluziště a lampy. Nejsou to zařízení,
 * nesvítí podle sítě a nedá se na ně kliknout. Pozice jsou ze statické mapy, les se generuje ze seedu.
 */
function sceneryOf(map, spec, bounds) {
  const items = [...(map.decor ?? [])];
  const forest = map.forest;
  if (forest) {
    const random = seeded(forest.seed ?? 1);
    const blocked = (x, y) =>
      map.slabs.some((s) => x > s.x - 0.7 && x < s.x + s.w + 0.7 && y > s.y - 0.7 && y < s.y + s.d + 0.7) ||
      items.some((d) => Math.hypot(d.x + (d.w ?? 0) / 2 - x, d.y + (d.d ?? 0) / 2 - y) < (d.kind === "rink" ? 2.2 : 1.3));
    let tries = 0;
    let placed = 0;
    while (placed < (forest.count ?? 40) && tries < 4000) {
      tries += 1;
      const x = bounds.x0 + 0.5 + random() * (bounds.x1 - bounds.x0 - 1);
      const y = bounds.y0 + 0.5 + random() * (bounds.y1 - bounds.y0 - 1);
      if (blocked(x, y)) continue;
      if (items.some((d) => d.kind === "tree" && Math.hypot(d.x - x, d.y - y) < 0.75)) continue;
      items.push({ kind: "tree", x, y, scale: 0.85 + random() * 0.6, lights: random() < 0.3 });
      placed += 1;
    }
  }
  return items;
}

/** Obrys tvaru: konvexní obal promítnutých bodů. Pro rychlé kreslení kulisy během otáčení. */
function hull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross2 = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross2(lower.at(-2), lower.at(-1), p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (const p of pts.reverse()) {
    while (upper.length >= 2 && cross2(upper.at(-2), upper.at(-1), p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function drawScenery(item, spec, view, quick = false) {
  const lit = buildingStyle("up");
  if (item.kind === "tree" && quick) {
    // Během otáčení stačí stromu jeden obrys, plná kresba se vrátí po dotočení.
    const cone = spec.tree.find((part) => part.kind === "frustum");
    const k = item.scale;
    const ring = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return view.project([item.x + Math.cos(a) * cone.radiusBottom * k, item.y + Math.sin(a) * cone.radiusBottom * k, cone.z * k]);
    });
    const tip = view.project([item.x, item.y, 0.96 * k]);
    const outline = hull([...ring, tip]).map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ");
    return `<polygon points="${outline}" fill="${mix(COLORS.night[0], STATE_PALETTE.up.tree, 0.7)}"/>`;
  }
  if (item.kind === "tree") {
    const parts = item.lights ? spec.tree : spec.tree.filter((part) => part.kind !== "light");
    return drawParts(parts, [item.x, item.y], item.scale, view, lit);
  }
  if (item.kind === "house" || item.kind === "lamp") {
    const building = spec.buildings[item.kind === "lamp" ? "ap" : item.type];
    const scale = item.scale ?? (item.kind === "lamp" ? 0.75 : 0.8);
    const trees = item.kind === "lamp" || quick ? [] : building.trees.slice(0, 2);
    const pieces = [
      { d: view.depth([item.x, item.y, 0]), svg: () => drawParts(building.parts, [item.x, item.y], scale, view, lit) },
      ...trees.map((t) => ({
        d: view.depth([item.x + t.dx * scale, item.y + t.dy * scale, 0]),
        svg: () => drawParts(spec.tree, [item.x + t.dx * scale, item.y + t.dy * scale], t.scale * scale, view, lit),
      })),
    ];
    return pieces.sort((a, b) => a.d - b.d).map((piece) => piece.svg()).join("");
  }
  if (item.kind === "bigtree") {
    // Velký vánoční strom na náměstí: stromek z návrhu zvětšený, s ozdobami po obvodu a hvězdou.
    const k = item.scale;
    let svg = drawParts(spec.tree, [item.x, item.y], k, view, lit);
    if (quick) return svg;
    const random = seeded(11);
    for (const [z, r] of [[0.3, 0.27], [0.5, 0.2], [0.68, 0.13], [0.84, 0.07]]) {
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + random() * 0.5;
        const p = [item.x + Math.cos(a) * r * k, item.y + Math.sin(a) * r * k, z * k];
        if (dot(view.rotN([Math.cos(a), Math.sin(a), 0]), VIEW) < -0.2) continue;
        const [x, y] = view.project(p).map((v) => v.toFixed(1));
        svg += `<circle class="halo" cx="${x}" cy="${y}" r="5"/><circle class="lt" cx="${x}" cy="${y}" r="2"/>`;
      }
    }
    const [sx, sy] = view.project([item.x, item.y, 1.03 * k]);
    const r = 0.32 * S;
    const q = r * 0.28;
    svg += `<path class="star" d="M${sx} ${sy - r}L${sx + q} ${sy - q}L${sx + r} ${sy}L${sx + q} ${sy + q}L${sx} ${sy + r}L${sx - q} ${sy + q}L${sx - r} ${sy}L${sx - q} ${sy - q}Z"/>`;
    return svg;
  }
  if (item.kind === "rink") {
    // Kluziště: nízká ledová plocha se sněhovým okrajem a odleskem.
    const rim = { kind: "box", min: [item.x - 0.12, item.y - 0.12, 0], size: [item.w + 0.24, item.d + 0.24, 0.06], mat: "snow" };
    let svg = drawParts([rim], [0, 0], 1, view, lit);
    const ice = [[item.x, item.y, 0.065], [item.x + item.w, item.y, 0.065], [item.x + item.w, item.y + item.d, 0.065], [item.x, item.y + item.d, 0.065]];
    svg += `<polygon points="${fmt(view, ice)}" fill="#7D8DB0"/>`;
    const shine = [[item.x + 0.3, item.y + 0.5, 0.07], [item.x + item.w * 0.55, item.y + 0.2, 0.07], [item.x + item.w * 0.65, item.y + 0.4, 0.07], [item.x + 0.45, item.y + 0.75, 0.07]];
    svg += `<polygon points="${fmt(view, shine)}" fill="#B9C3D8" fill-opacity="0.35"/>`;
    return svg;
  }
  return "";
}

/** Úroveň zařízení od brány: kolik závislostí je nad ním. */
function levelsOf(snapshot) {
  const byId = new Map(snapshot.devices.map((d) => [d.id, d]));
  const links = snapshot.dependencies ?? [];
  const level = new Map();
  const visit = (d, seen) => {
    if (level.has(d.id)) return level.get(d.id);
    if (seen.has(d.id)) return 0;
    seen.add(d.id);
    const parents = links.filter((x) => x.childId === d.id).map((x) => byId.get(x.parentId)).filter(Boolean);
    const value = parents.length ? 1 + Math.max(...parents.map((p) => visit(p, seen))) : 0;
    level.set(d.id, value);
    return value;
  };
  for (const d of snapshot.devices) visit(d, new Set());
  return level;
}

/** Řetěz Krampuse: spoje od zdroje dolů jen přes zasažená zařízení, v pořadí od zdroje. */
function chainLinks(sourceId, dependencies, isHit) {
  const out = [];
  let frontier = [sourceId];
  const seen = new Set(frontier);
  while (frontier.length) {
    const next = [];
    for (const dep of dependencies) {
      if (frontier.includes(dep.parentId) && isHit(dep.childId) && !seen.has(dep.childId)) {
        out.push(dep);
        seen.add(dep.childId);
        next.push(dep.childId);
      }
    }
    frontier = next;
  }
  return out;
}

/** Zkrátí trasu na obou koncích, aby puls nevjížděl do budov. */
function trim(route, cut) {
  const seg = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const total = route.reduce((sum, p, i) => (i ? sum + seg(route[i - 1], p) : 0), 0);
  if (total <= cut * 2.5) return route;
  const at = (d) => {
    let run = 0;
    for (let i = 1; i < route.length; i += 1) {
      const len = seg(route[i - 1], route[i]);
      if (run + len >= d) {
        const t = (d - run) / (len || 1);
        return route[i - 1].map((v, k) => v + (route[i][k] - v) * t);
      }
      run += len;
    }
    return route.at(-1);
  };
  let run = 0;
  const inner = [];
  for (let i = 1; i < route.length - 1; i += 1) {
    run += seg(route[i - 1], route[i]);
    if (run > cut && run < total - cut) inner.push(route[i]);
  }
  return [at(cut), ...inner, at(total - cut)];
}

/** Lomená čára na obrazovce jako klíčové snímky posunu, rozložené podle délky. */
function pathFrames(points, from, to) {
  const cum = [0];
  for (let i = 1; i < points.length; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const total = cum.at(-1) || 1;
  return points.map(([x, y], i) => ({
    offset: from + ((to - from) * cum[i]) / total,
    transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`,
  }));
}

/**
 * Návrh kreslí okna jen na dvě stěny, které jsou vidět ve výchozím pohledu. Po otočení by zadní stěny
 * zůstaly slepé, proto se každé okno zrcadlí na protější stěnu podle osy, ke které je otočené.
 */
function withBackWindows(spec) {
  const buildings = {};
  for (const [kind, building] of Object.entries(spec.buildings)) {
    const key = (pts) => pts.map((p) => p.map((v) => v.toFixed(2)).join(",")).join(";");
    const windows = building.parts.filter((p) => p.kind === "window");
    const seen = new Set(windows.map((w) => key(w.points)));
    const mirrored = [];
    for (const w of windows) {
      const [{ n }] = partFaces(w);
      const flip = Math.abs(n[0]) > Math.abs(n[1]) ? ([x, y, z]) => [-x, y, z] : ([x, y, z]) => [x, -y, z];
      const points = w.points.map(flip);
      if (!seen.has(key(points))) mirrored.push({ ...w, points });
    }
    buildings[kind] = { ...building, parts: [...building.parts, ...mirrored] };
  }
  return { ...spec, buildings };
}

export function createCity(svg, map, rawSpec, { onPick, onReady, onExpel, holdIntro = false }) {
  let holding = holdIntro; // stavba města počká na start(), třeba až se zvedne opona načítání
  const spec = withBackWindows(rawSpec);
  const buildingsById = new Map(map.buildings.map((b) => [b.id, b]));
  const minX = Math.min(...map.slabs.map((s) => s.x));
  const minY = Math.min(...map.slabs.map((s) => s.y));
  const maxX = Math.max(...map.slabs.map((s) => s.x + s.w));
  const maxY = Math.max(...map.slabs.map((s) => s.y + s.d));
  const center = [(minX + maxX) / 2, (minY + maxY) / 2];
  const margin = map.ground?.margin ?? 0;
  const bounds = { x0: minX - margin, y0: minY - margin, x1: maxX + margin, y1: maxY + margin };
  const scenery = sceneryOf(map, spec, bounds);
  // viewBox počítá s celou krajinou, výchozí záběr se přiblíží na síť (HOME_ZOOM níž).
  const networkRadius = Math.hypot(maxX - minX, maxY - minY) / 2 + 0.4;
  const radius = Math.hypot(bounds.x1 - bounds.x0, bounds.y1 - bounds.y0) / 2;

  // Pevný viewBox, do kterého se město vejde pod jakýmkoli úhlem, takže se při otáčení nehýbe.
  const [cx, cy] = makeView(0, center).project([center[0], center[1], 0]);
  const halfW = radius * Math.SQRT2 * C30 * S + 16;
  const halfH = radius * Math.SQRT1_2 * S;
  svg.setAttribute("viewBox", `${cx - halfW} ${cy - halfH - 3.6 * S - 30} ${halfW * 2} ${halfH * 2 + 3.6 * S + 46}`);

  // Vrstvy odspodu:
  //   zem (SVG: desky, kabely, řetěz, záblesky)
  //   záře a pulsy v kabelech (HTML), aby je budovy zakryly
  //   budovy (SVG)
  //   postavy (HTML) a nad nimi štítky budov a cedulky okrsků (HTML v pixelech obrazovky)
  // Obě SVG jsou statická a sdílí kameru. Co se hýbe pořád, je v HTML, které prohlížeč jen skládá:
  // každá trvalá animace uvnitř SVG by každý snímek překreslila celé město.
  const ground = document.createElementNS(SVG_NS, "svg");
  for (const [k, v] of Object.entries({ class: "ground", viewBox: svg.getAttribute("viewBox"), preserveAspectRatio: "xMidYMid meet", "aria-hidden": "true" })) {
    ground.setAttribute(k, v);
  }
  const groundCamera = el("g");
  const sceneLayer = el("g", { class: "scene" });
  const chainLayer = el("g", { class: "chains" });
  const effectLayer = el("g", { class: "effects" });
  groundCamera.append(sceneLayer, chainLayer, effectLayer);
  ground.append(groundCamera);
  svg.before(ground);

  const camera = el("g", { class: "camera" });
  const buildingLayer = el("g", { class: "buildings" });
  camera.append(buildingLayer);
  svg.append(camera);

  const layer = (className, parent) => {
    const node = document.createElement("div");
    node.className = className;
    parent?.append(node);
    return node;
  };
  const backOverlay = layer("overlay");
  backOverlay.setAttribute("aria-hidden", "true");
  const backWorld = layer("world", backOverlay);
  const glowLayer = layer("glows", backWorld);
  const pulseLayer = layer("pulses", backWorld);
  ground.after(backOverlay);
  const frontOverlay = layer("overlay");
  frontOverlay.setAttribute("aria-hidden", "true");
  const frontWorld = layer("world", frontOverlay);
  const actorLayer = layer("actors", frontWorld);
  const tagLayer = layer("tags", frontOverlay);
  svg.after(frontOverlay);
  let tags = []; // { el, x, y } v souřadnicích kamery

  /** HTML vrstvy dostanou stejnou matici jako kamera v SVG, štítky se přepočítají do pixelů obrazovky. */
  function syncOverlay() {
    const m = camera.getScreenCTM();
    if (!m) return;
    const box = frontOverlay.getBoundingClientRect();
    const [ex, ey] = [m.e - box.left, m.f - box.top];
    const matrix = `matrix(${m.a}, ${m.b}, ${m.c}, ${m.d}, ${ex}, ${ey})`;
    backWorld.style.transform = matrix;
    frontWorld.style.transform = matrix;
    // Ovládací prvky ve světě (Vyhnat nad Krampusem) drží velikost na obrazovce bez ohledu na zoom.
    frontWorld.style.setProperty("--inv", String(1 / Math.hypot(m.a, m.b)));
    for (const tag of tags) {
      tag.el.style.transform = `translate(${(m.a * tag.x + m.c * tag.y + ex).toFixed(1)}px, ${(m.b * tag.x + m.d * tag.y + ey).toFixed(1)}px)`;
    }
  }
  new ResizeObserver(syncOverlay).observe(svg);

  // Výchozí záběr: město trochu přiblížené kolem svého středu, protože viewBox počítá s otáčením.
  const HOME_ZOOM = Math.min(1.6, (radius / networkRadius) * 1.02);
  const home = { zoom: HOME_ZOOM, x: cx * (1 - HOME_ZOOM), y: (cy - 1.2 * S) * (1 - HOME_ZOOM) };
  const cam = { angle: 0, ...home };
  let view = makeView(0, center);
  let snapshot = null;
  let selectedId = null;
  let actorOptions = { fixing: null };
  let signature = "";
  let nodes = new Map(); // deviceId -> { group, label }
  let cables = [];
  let cableLayer = null;
  let buildFull = true;
  let deviceBuilding = new Map();
  let lastEffective = new Map();
  let chainSignature = "";
  let introDone = false;
  let knownLinks = new Set(); // id vazeb, které už město nakreslilo
  let inspecting = null; // zařízení, které diagnostika právě prověřila
  let animateLinks = false;
  const lastDepth = new Map();
  let districts = new Map(); // segment -> 3D cedule okrsku
  const revealed = new Set();
  let introStarted = false;
  let interacting = false;
  let framePending = false;
  let lastDragEnd = 0;

  function placed() {
    return snapshot.devices.filter((d) => buildingsById.has(d.buildingId));
  }

  const homeOf = (id) => {
    const b = deviceBuilding.get(id);
    return b ? [b.x, b.y] : null;
  };
  const pathBetween = (parentId, childId) => cablePath(map, deviceBuilding.get(parentId), deviceBuilding.get(childId));
  const actors = createActors(actorLayer, { getView: () => view, home: homeOf, cablePath: pathBetween, scale: S, onExpel });

  /**
   * Zdroje pro Krampuse a řetěz. Sledování zdroj nezná: v živém režimu je to až výsledek diagnostiky
   * (`suspects`), v mocku pravděpodobné zdroje z enginu. Řetěz vede jen po vazbách, které diagnostika
   * zjistila, a jen k budovám, které jsou dole.
   */
  function sources() {
    const links = snapshot.dependencies ?? [];
    const dark = (id) => !ALIVE.has(snapshot.devices.find((d) => d.id === id)?.effective);
    // Výsledek diagnostiky platí do dalšího běhu. Opravený podezřelý už zdrojem není.
    const ids = (
      snapshot.suspects?.length
        ? snapshot.suspects
        : (snapshot.incidents ?? []).filter((i) => i.kind === "source").map((i) => i.rootCause)
    ).filter(dark);
    return ids.map((id) => {
      const chain = chainLinks(id, links, dark);
      return { id, chain, hit: chain.map((dep) => dep.childId) };
    });
  }

  function syncActors() {
    if (!introDone) return;
    const gateway = snapshot.devices.find((d) => d.type === "gateway");
    const workshop = snapshot.devices.find((d) => d.type === "service");
    actors.update(snapshot, {
      ...actorOptions,
      gateway: gateway?.id,
      workshop: workshop?.id,
      sources: sources(),
      inspecting: inspecting,
    });
  }

  function build(mode) {
    const full = mode === "full";
    sceneLayer.replaceChildren();
    buildingLayer.replaceChildren();
    tagLayer.replaceChildren();
    pulseLayer.replaceChildren();
    glowLayer.replaceChildren();
    tags = [];
    districts = new Map();
    nodes = new Map();
    cables = [];
    const devices = placed();
    deviceBuilding = new Map(devices.map((d) => [d.id, buildingsById.get(d.buildingId)]));
    buildFull = full;

    const slabs = el("g", { class: "slabs" });
    if (margin) {
      // Zasněžená krajina, ze které okrsky vystupují jako desky.
      const land = { kind: "box", min: [bounds.x0, bounds.y0, -0.4], size: [bounds.x1 - bounds.x0, bounds.y1 - bounds.y0, 0.4] };
      for (const f of partFaces(land)) {
        const n = view.rotN(f.n);
        if (dot(n, VIEW) <= 1e-6) continue;
        const fill = mix(COLORS.night[0], "#18223A", shade(n));
        slabs.append(el("polygon", { class: "land", points: fmt(view, f.pts), fill, stroke: fill, "stroke-width": 0.6 }));
      }
    }
    for (const s of map.slabs) {
      const box = { kind: "box", min: [s.x, s.y, 0], size: [s.w, s.d, GRID.slabHeight] };
      for (const f of partFaces(box)) {
        const n = view.rotN(f.n);
        if (dot(n, VIEW) <= 1e-6) continue;
        const fill = mix(COLORS.night[0], COLORS.slab, shade(n));
        slabs.append(el("polygon", { points: fmt(view, f.pts), fill, stroke: fill, "stroke-width": 0.6 }));
      }
    }

    cableLayer = el("g", { class: "cables" });

    const depthOf = (device) => {
      const b = deviceBuilding.get(device.id);
      return view.depth([b.x, b.y, 0]);
    };
    const sorted = [...devices].sort((a, b) => depthOf(a) - depthOf(b));
    // Cedule okrsků, volné parcely a kulisa stojí mezi budovami, takže se řadí do hloubky spolu s nimi.
    const occupied = new Set(devices.map((d) => d.buildingId));
    const extras = [
      ...map.slabs
        .filter((slab) => slab.sign)
        .map((slab) => ({
          depth: view.depth([slab.sign.x, slab.sign.y, 0]),
          draw: () => {
            const g = drawSign(slab, view);
            buildingLayer.append(g);
            districts.set(slab.segment, g);
          },
        })),
      ...map.buildings
        .filter((b) => !occupied.has(b.id))
        .map((b) => ({
          depth: view.depth([b.x, b.y, 0]) - 2,
          draw: () => {
            // Volná parcela: čárkovaný obrys pozemku. Až na ni backend posadí zařízení, postaví se budova.
            const h = 0.8;
            const z = GRID.slabHeight + 0.005;
            const pts = [[b.x - h, b.y - h, z], [b.x + h, b.y - h, z], [b.x + h, b.y + h, z], [b.x - h, b.y + h, z]];
            buildingLayer.append(el("polygon", { class: "lot", points: fmt(view, pts) }));
          },
        })),
      ...scenery.map((item) => ({
        depth: view.depth([item.x + (item.w ?? 0) / 2, item.y + (item.d ?? 0) / 2, 0]) - (item.kind === "rink" ? 3 : 0),
        draw: () => buildingLayer.append(el("g", { class: "scenery" }, drawScenery(item, spec, view, !full))),
      })),
    ].sort((a, b) => a.depth - b.depth);
    for (const device of sorted) {
      while (extras.length && extras[0].depth <= depthOf(device)) extras.shift().draw();
      const b = deviceBuilding.get(device.id);
      const kind = spec.buildings[b.kind] ? b.kind : device.type;
      const at = [b.x, b.y];
      const [gx, gy] = view.project([b.x, b.y, 0]);
      const r = GRID.selectionRingRadius;
      const anchor = spec.buildings[kind].labelAnchor;
      const [ax, ay] = view.project([b.x + anchor[0], b.y + anchor[1], anchor[2]]);
      const [bx, by] = view.project([b.x + anchor[0], b.y + anchor[1], anchor[2] - 0.45]);
      // Při otáčení se kreslí jen aktuální stav, plná sada variant až po dotočení.
      const variants = full ? VARIANTS : [device.effective === "degraded" ? "up" : device.effective];

      const group = el(
        "g",
        { class: "bld", "data-device": device.id, tabindex: 0, role: "button" },
        `<ellipse class="ring" cx="${gx}" cy="${gy}" rx="${r * Math.SQRT2 * C30 * S}" ry="${r * Math.SQRT2 * 0.5 * S}"/>` +
          variants.map((v) => `<g class="v v-${v}">${drawBuilding(spec, kind, at, v, view)}</g>`).join("") +
          `<g class="beacon"><circle class="halo-red" cx="${bx}" cy="${by}" r="9"/><circle cx="${bx}" cy="${by}" r="3.2"/></g>` +
          `<ellipse class="hit" cx="${gx}" cy="${(gy + ay) / 2}" rx="${1.2 * S}" ry="${(gy - ay) / 2 + 0.6 * S}"/>`,
      );
      group.addEventListener("click", () => {
        // Tažení nesmí skončit kliknutím na budovu.
        if (performance.now() - lastDragEnd > 250) onPick(device.id);
      });
      group.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick(device.id);
        }
      });
      const label = layer("tag");
      label.append(layer("chip"));
      tags.push({ el: label, x: ax, y: ay });
      group.addEventListener("mouseenter", () => label.classList.add("hover"));
      group.addEventListener("mouseleave", () => label.classList.remove("hover"));
      buildingLayer.append(group);
      tagLayer.append(label);
      // Teplá záře budovy: dýchá vlastním rytmem a zhasíná se stejnou kaskádou jako okna.
      const glow = document.createElement("div");
      glow.className = kind === "gateway" ? "glow tall" : "glow";
      const [wx, wy] = view.project([b.x, b.y, kind === "gateway" ? 1.6 : 0.7]);
      glow.style.transform = `translate(${wx.toFixed(1)}px, ${wy.toFixed(1)}px)`;
      const core = document.createElement("div");
      core.style.animationDuration = `${(4.5 + Math.random() * 3).toFixed(2)}s`;
      core.style.animationDelay = `${(-Math.random() * 6).toFixed(2)}s`;
      glow.append(core);
      glowLayer.append(glow);
      nodes.set(device.id, { group, label, glow });
    }

    extras.forEach((extra) => extra.draw());
    for (const item of scenery.filter((x) => x.kind === "bigtree")) {
      // Velký strom na náměstí svítí pořád, jeho záře dýchá stejně jako záře budov.
      const glow = document.createElement("div");
      glow.className = "glow tall big";
      glow.dataset.state = "up";
      const [wx, wy] = view.project([item.x, item.y, item.scale * 0.45]);
      glow.style.transform = `translate(${wx.toFixed(1)}px, ${wy.toFixed(1)}px)`;
      glow.append(document.createElement("div"));
      glowLayer.append(glow);
    }
    sceneLayer.append(slabs, cableLayer);
    syncCables(true);
  }

  /**
   * Kabely jsou vazby z diagnostiky. Při přestavbě scény se nakreslí všechny znovu, jinak se jen přidají
   * nové a uberou zaniklé: budovy kvůli nové vazbě nepřestavujeme, jinak by při diagnostice blikaly.
   */
  function syncCables(fresh) {
    const links = (snapshot.dependencies ?? []).filter((dep) => deviceBuilding.has(dep.parentId) && deviceBuilding.has(dep.childId));
    if (fresh) {
      cableLayer.replaceChildren();
      pulseLayer.replaceChildren();
      cables = [];
    }
    const wanted = new Set(links.map((dep) => dep.id));
    for (const cable of cables) {
      if (wanted.has(cable.id)) continue;
      cable.g.remove();
      cable.pulse?.remove();
    }
    cables = cables.filter((cable) => wanted.has(cable.id));
    const have = new Set(cables.map((cable) => cable.id));
    const levels = levelsOf(snapshot);
    for (const dep of links) if (!have.has(dep.id)) cables.push(makeCable(dep, levels.get(dep.parentId) ?? 0));
  }

  function makeCable(dep, level) {
    const route = cablePath(map, deviceBuilding.get(dep.parentId), deviceBuilding.get(dep.childId)).map(([x, y]) => [x, y, GRID.slabHeight]);
    const points = fmt(view, route);
    const w = CABLE.width * S;
    const pair = dep.redundancyGroup !== null;
    const line = (cls, width) => `<polyline class="${cls}" points="${points}" stroke-width="${width}" pathLength="1"/>`;
    const g = el(
      "g",
      { class: "cable" },
      `<g class="c-dark">${line("dark", pair ? w * 3 : w)}${pair ? line("gap", w) : ""}</g>` +
        `<g class="c-lit">${line("glow", w * 5)}${line("core", pair ? w * 3 : w)}${pair ? line("gap", w) : ""}</g>`,
    );
    // Vazba, kterou diagnostika právě zjistila, se natáhne od prověřeného zařízení k rodiči.
    if (animateLinks && !knownLinks.has(dep.id) && !reducedMotion.matches) g.classList.add("enter");
    cableLayer.append(g);
    let pulse = null;
    if (buildFull && !reducedMotion.matches) {
      // Puls světla teče po kabelu od rodiče k dítěti. Vlna vyráží od brány, každá úroveň o kus později.
      pulse = document.createElement("div");
      pulse.className = "pulse";
      pulseLayer.append(pulse);
      const screen = trim(route, 0.75).map((p) => view.project(p));
      const length = screen.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - screen[i - 1][0], p[1] - screen[i - 1][1]) : 0), 0);
      const travel = Math.min(0.8, (length / (FLOW_SPEED * S) / FLOW_CYCLE_MS) * 1000);
      const frames = pathFrames(screen, 0, travel);
      frames.push({ ...frames.at(-1), offset: 1 });
      const timing = { duration: FLOW_CYCLE_MS, iterations: Infinity, delay: level * 320 };
      pulse.animate(frames, timing);
      pulse.animate(
        [
          { opacity: 0, offset: 0 },
          { opacity: 1, offset: 0.02 },
          { opacity: 1, offset: travel },
          { opacity: 0, offset: Math.min(1, travel + 0.04) },
          { opacity: 0, offset: 1 },
        ],
        timing,
      );
    }
    return { id: dep.id, g, parentId: dep.parentId, childId: dep.childId, pulse };
  }

  /** Řetěz od zdroje po zhasnutých kabelech ke všem zasaženým, kolem zasažené budovy okov. */
  function renderChains() {
    const found = sources().filter((src) => src.chain.length);
    const sig = JSON.stringify([view.angle, found.map((src) => [src.id, src.hit])]);
    if (sig === chainSignature) return;
    const before = new Set([...chainLayer.querySelectorAll("[data-key]")].map((n) => n.dataset.key));
    chainSignature = sig;
    chainLayer.replaceChildren();
    for (const src of found) {
      const inc = { rootCause: src.id, impacted: src.hit };
      src.chain.forEach((dep, i) => {
        if (!deviceBuilding.has(dep.parentId) || !deviceBuilding.has(dep.childId)) return;
        const points = fmt(view, pathBetween(dep.parentId, dep.childId).map(([x, y]) => [x, y, GRID.slabHeight + 0.02]));
        const key = `${inc.rootCause}:${dep.id}`;
        const g = el("g", { class: "chain", "data-key": key }, `<polyline class="chain-back" points="${points}"/><polyline class="chain-links" points="${points}"/>`);
        if (!before.has(key)) {
          g.classList.add("enter");
          g.style.setProperty("--i", i);
        }
        chainLayer.append(g);
      });
      for (const id of inc.impacted) {
        const b = deviceBuilding.get(id);
        if (!b) continue;
        const [x, y] = view.project([b.x, b.y, GRID.slabHeight]);
        const r = 0.95;
        const key = `${inc.rootCause}:okov:${id}`;
        const ring = el("ellipse", { class: "shackle", "data-key": key, cx: x, cy: y, rx: r * Math.SQRT2 * C30 * S, ry: r * Math.SQRT2 * 0.5 * S });
        if (!before.has(key)) ring.classList.add("enter");
        chainLayer.append(ring);
      }
    }
  }

  /** Krátký záblesk na zemi: červený při výpadku zdroje, teplý při rozsvícení. */
  function ripple(id, kind, delayMs) {
    const b = deviceBuilding.get(id);
    if (!b || reducedMotion.matches) return;
    const [x, y] = view.project([b.x, b.y, GRID.slabHeight]);
    const ring = el("ellipse", { class: `ripple ${kind}`, cx: x, cy: y, rx: 1.1 * Math.SQRT2 * C30 * S, ry: 1.1 * Math.SQRT2 * 0.5 * S });
    effectLayer.append(ring);
    ring
      .animate(
        [
          { transform: "scale(0.3)", opacity: 0.95 },
          { transform: "scale(1.9)", opacity: 0 },
        ],
        { duration: 900, delay: delayMs, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" },
      )
      .finished.then(() => ring.remove());
  }

  function renderLabel(label, device) {
    label.dataset.state = device.effective;
    const chip = label.firstChild;
    chip.innerHTML = `<b class="bang" aria-label="probable source">!</b><svg class="ic" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">${ICONS[device.effective]}</svg><span></span>`;
    chip.lastChild.textContent = device.nickname;
  }

  /** Lampička na ceduli okrsku svítí barvou nejhoršího stavu v okrsku. */
  function applyDistricts() {
    const rank = ["up", "degraded", "unknown", "impacted", "down"];
    for (const [segment, sign] of districts) {
      const states = snapshot.devices.filter((d) => d.segment === segment).map((d) => rank.indexOf(d.effective));
      sign.dataset.state = rank[Math.max(0, ...states)];
    }
  }

  function applyCamera() {
    const transform = `translate(${cam.x.toFixed(2)} ${cam.y.toFixed(2)}) scale(${cam.zoom.toFixed(4)})`;
    camera.setAttribute("transform", transform);
    groundCamera.setAttribute("transform", transform);
    syncOverlay();
  }

  function applyState() {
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
      node.glow.dataset.state = revealed.has(device.id) ? device.effective : "pending";
      node.glow.style.setProperty("--delay", delays.get(device.id));
      node.group.classList.toggle("selected", device.id === selectedId);
      // Podezřelý zdroj z diagnostiky má na štítku vykřičník, dokud je dole.
      const suspect = (snapshot.suspects ?? []).includes(device.id) && !ALIVE.has(device.effective);
      node.group.classList.toggle("suspect", suspect);
      node.label.classList.toggle("suspect", suspect);
      node.group.classList.toggle("pending", !revealed.has(device.id));
      node.label.classList.toggle("pending", !revealed.has(device.id));
      node.group.setAttribute("aria-label", `${device.nickname}, ${device.effective}`);
      if (node.label.dataset.state !== device.effective || node.label.dataset.name !== device.nickname) {
        renderLabel(node.label, device);
        node.label.dataset.name = device.nickname;
      }
      node.label.classList.toggle(
        "show",
        suspect || labelAlwaysVisible(device.effective, device.id === selectedId, snapshot.summary.impacted ?? 0),
      );
    }
    for (const c of cables) {
      const parent = byId.get(c.parentId);
      c.g.classList.toggle("on", parent.effective === "up" || parent.effective === "degraded");
      c.g.classList.toggle("deg", parent.effective === "degraded");
      c.g.classList.toggle("pending", !revealed.has(c.childId));
      c.g.style.setProperty("--delay", delays.get(c.parentId));
      c.pulse?.classList.toggle("off", !c.g.classList.contains("on") || c.g.classList.contains("pending"));
      c.pulse?.classList.toggle("deg", parent.effective === "degraded");
    }
    // Reakce na změnu: budova, která zhasne, blikne červeně a rozsvícená teple. Server zhasíná sousedy
    // po skocích, takže je vidět, jak se výpadek šíří, ale ne odkud: to řekne až diagnostika.
    if (lastEffective.size) {
      for (const d of snapshot.devices) {
        const was = lastEffective.get(d.id);
        if (was === undefined || was === d.effective) continue;
        if (!ALIVE.has(d.effective) && ALIVE.has(was)) ripple(d.id, "fault", parseInt(delays.get(d.id), 10));
        if (ALIVE.has(d.effective) && !ALIVE.has(was)) ripple(d.id, "relight", parseInt(delays.get(d.id), 10) + 200);
      }
    }
    lastEffective = new Map(snapshot.devices.map((d) => [d.id, d.effective]));
    renderChains();
    applyDistricts();
  }

  /** Přestavba scény bez přechodů, aby nová kresba nenaskočila animací zhasínání. */
  function rebuild(mode) {
    svg.classList.add("instant");
    frontOverlay.classList.add("instant");
    build(mode);
    chainSignature = "";
    applyState();
    applyCamera();
    actors.reproject();
    backOverlay.classList.toggle("turning", mode !== "full");
    svg.getBoundingClientRect();
    requestAnimationFrame(() => {
      svg.classList.remove("instant");
      frontOverlay.classList.remove("instant");
    });
  }

  /** První stavba: budovy vyrůstají od brány, 420 ms na budovu. */
  function intro() {
    introStarted = true;
    // Najetí kamery: začne na celé krajině z dálky a během stavby města se přiblíží na síť.
    if (!reducedMotion.matches) {
      const wide = HOME_ZOOM * 0.68;
      Object.assign(cam, { zoom: wide, x: cx * (1 - wide), y: (cy - 1.2 * S) * (1 - wide) });
      applyCamera();
      animateCamera(home, 3200);
    }
    const level = levelsOf(snapshot);
    const mapOrder = (d) => map.buildings.findIndex((b) => b.id === d.buildingId);
    const order = placed().sort((a, b) => level.get(a.id) - level.get(b.id) || mapOrder(a) - mapOrder(b));
    const finish = () => {
      introDone = true;
      syncActors();
      onReady?.();
    };
    if (reducedMotion.matches) {
      order.forEach((d) => revealed.add(d.id));
      applyState();
      finish();
      return;
    }
    order.forEach((d, i) => {
      setTimeout(() => {
        revealed.add(d.id);
        if (!interacting) applyState();
        if (i === order.length - 1) setTimeout(finish, 500);
      }, 200 + i * Math.min(BUILD_STEP_MS, 3800 / order.length));
    });
  }

  function update(next, selected, options) {
    snapshot = next;
    selectedId = selected;
    actorOptions = options;
    for (const d of placed()) if (introStarted && !nodes.has(d.id)) revealed.add(d.id);
    if (interacting) return;
    const links = snapshot.dependencies ?? [];
    // Diagnostika zjišťuje vazby po jednom zařízení: nová vazba patří zařízení, které právě prověřila.
    const running = options.diagnosis === "running";
    const fresh = links.filter((d) => !knownLinks.has(d.id));
    if (running && fresh.length) inspecting = fresh.at(-1).childId;
    if (!running) inspecting = null;
    animateLinks = running;
    const sig = JSON.stringify(snapshot.devices.map((d) => [d.id, d.buildingId, d.nickname]));
    if (sig !== signature) {
      signature = sig;
      rebuild("full");
    } else {
      if (fresh.length || links.length !== knownLinks.size) syncCables(false);
      applyState();
    }
    knownLinks = new Set(links.map((d) => d.id));
    if (!introStarted && !holding) intro();
    syncActors();
  }

  function setAngle(angle, mode) {
    cam.angle = angle;
    view = makeView(angle, center);
    rebuild(mode);
  }

  function rotateTo(target) {
    const from = cam.angle;
    interacting = true;
    tween(
      650,
      (k) => {
        cam.angle = from + (target - from) * k;
        view = makeView(cam.angle, center);
        rebuild("lite");
      },
      () => {
        interacting = false;
        setAngle(target, "full");
      },
    );
  }

  function zoomAround(px, py, zoom) {
    const z = Math.min(ZOOM.max, Math.max(ZOOM.min, zoom));
    cam.x = px - ((px - cam.x) * z) / cam.zoom;
    cam.y = py - ((py - cam.y) * z) / cam.zoom;
    cam.zoom = z;
    applyCamera();
  }

  function toUser(clientX, clientY) {
    const m = svg.getScreenCTM().inverse();
    return [m.a * clientX + m.c * clientY + m.e, m.b * clientX + m.d * clientY + m.f];
  }

  function viewCenter() {
    const box = svg.getBoundingClientRect();
    return toUser(box.left + box.width / 2, box.top + box.height / 2);
  }

  function animateCamera(target, ms = 450) {
    const from = { ...cam };
    tween(ms, (k) => {
      cam.zoom = from.zoom + (target.zoom - from.zoom) * k;
      cam.x = from.x + (target.x - from.x) * k;
      cam.y = from.y + (target.y - from.y) * k;
      applyCamera();
    });
  }

  // Ovládání myší: kolečko přibližuje ke kurzoru, tažení posouvá, Shift nebo pravé tlačítko otáčí.
  svg.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const [px, py] = toUser(e.clientX, e.clientY);
      zoomAround(px, py, cam.zoom * Math.exp(-e.deltaY * 0.0015));
    },
    { passive: false },
  );
  svg.addEventListener("contextmenu", (e) => e.preventDefault());

  let drag = null;
  svg.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, rotate: e.button === 2 || e.shiftKey, moved: false, id: e.pointerId, cam: { ...cam } };
  });
  svg.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      drag.moved = true;
      svg.setPointerCapture(e.pointerId);
      svg.classList.add("dragging");
      if (drag.rotate) interacting = true;
    }
    if (drag.rotate) {
      cam.angle = drag.cam.angle + dx * 0.008;
      view = makeView(cam.angle, center);
      if (!framePending) {
        framePending = true;
        requestAnimationFrame(() => {
          framePending = false;
          if (drag?.rotate) rebuild("lite");
        });
      }
    } else {
      const scale = svg.getScreenCTM().a;
      cam.x = drag.cam.x + dx / scale;
      cam.y = drag.cam.y + dy / scale;
      applyCamera();
    }
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasRotating = drag.moved && drag.rotate;
    const moved = drag.moved;
    drag = null;
    svg.classList.remove("dragging");
    if (moved) lastDragEnd = performance.now();
    if (wasRotating) {
      interacting = false;
      setAngle(cam.angle, "full");
    }
  };
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);

  return {
    update,
    /** Spustí úvodní stavbu města (najetí kamery a vyrůstání budov). */
    start() {
      holding = false;
      if (snapshot && !introStarted) intro();
      else if (!snapshot) applyCamera();
    },
    showGuide: (id, text) => actors.showGuide(id, text),
    hideGuide: () => actors.hideGuide(),
    rotate(deg) {
      if (interacting) return;
      const step = (deg * Math.PI) / 180;
      rotateTo(Math.round((cam.angle + step) / step) * step);
    },
    zoom(factor) {
      const [px, py] = viewCenter();
      const z = Math.min(ZOOM.max, Math.max(ZOOM.min, cam.zoom * factor));
      animateCamera({ zoom: z, x: px - ((px - cam.x) * z) / cam.zoom, y: py - ((py - cam.y) * z) / cam.zoom });
    },
    fit() {
      animateCamera(home);
      const upright = Math.round(cam.angle / (2 * Math.PI)) * 2 * Math.PI;
      if (Math.abs(cam.angle - upright) > 1e-6 && !interacting) rotateTo(upright);
    },
  };
}
