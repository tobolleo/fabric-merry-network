import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const swaggerDir = path.dirname(require.resolve("swagger-ui-dist/package.json"));
const openApiPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "openapi.json");
const openApi = await readFile(openApiPath, "utf8");

const ID_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
const DEVICE_TYPES = new Set([
  "gateway",
  "firewall",
  "router",
  "switch",
  "ap",
  "server",
  "database",
  "service",
  "endpoint",
]);
const MAX_DEVICES = 200;
const MAX_BODY = 4096;
const CREATE_FIELDS = ["id", "name", "nickname", "type", "segment", "buildingId"];
const PATCH_FIELDS = ["name", "nickname", "type", "segment", "buildingId"];
const EVENT_FIELDS = ["deviceId", "observed", "source", "message"];
const OBSERVED = new Set(["up", "down"]);

const SWAGGER_FILES = new Map([
  ["swagger-ui.css", "text/css; charset=utf-8"],
  ["swagger-ui-bundle.js", "text/javascript; charset=utf-8"],
  ["swagger-ui-standalone-preset.js", "text/javascript; charset=utf-8"],
]);

const docsPage = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="utf-8">
  <title>NorthPole API</title>
  <link rel="stylesheet" href="/api/docs/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="/api/docs/swagger-ui-bundle.js"></script>
  <script src="/api/docs/swagger-ui-standalone-preset.js"></script>
  <script>
    SwaggerUIBundle({
      url: "/api/openapi.json",
      dom_id: "#swagger-ui",
      presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
      layout: "StandaloneLayout"
    });
  </script>
</body>
</html>`;

function httpError(status, error) {
  const failure = new Error(error);
  failure.status = status;
  failure.expose = true;
  return failure;
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(body));
}

function sendError(response, status, error) {
  sendJson(response, status, { error });
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let failed = false;

    request.on("data", (chunk) => {
      if (failed) return;
      size += chunk.length;
      if (size > MAX_BODY) {
        failed = true;
        reject(httpError(413, "Tělo požadavku je příliš velké"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });

    request.on("end", () => {
      if (failed) return;
      const raw = Buffer.concat(chunks).toString("utf8");
      if (raw.length === 0) {
        reject(httpError(400, "Chybí JSON tělo"));
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(httpError(400, "Tělo není platný JSON"));
      }
    });

    request.on("error", (error) => {
      if (!failed) reject(error);
    });
  });
}

function isJsonRequest(request) {
  const type = request.headers["content-type"] ?? "";
  return type.split(";")[0].trim().toLowerCase() === "application/json";
}

function objectBody(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw httpError(400, "Tělo musí být JSON objekt");
  }
}

function rejectUnknown(body, allowed) {
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) throw httpError(400, `Neznámé pole ${key}`);
  }
}

function requireId(value, label) {
  if (typeof value !== "string" || !ID_RE.test(value)) {
    throw httpError(400, `${label} smí obsahovat jen malá písmena, číslice a pomlčky, nejvýše 64 znaků`);
  }
  return value;
}

function requireText(value, label) {
  if (typeof value !== "string" || value.trim().length === 0 || value.trim().length > 64) {
    throw httpError(400, `${label} musí mít 1 až 64 znaků`);
  }
  return value.trim();
}

function requireType(value) {
  if (typeof value !== "string" || !DEVICE_TYPES.has(value)) {
    throw httpError(400, "Neznámý typ zařízení");
  }
  return value;
}

function parseCreate(body) {
  objectBody(body);
  rejectUnknown(body, CREATE_FIELDS);
  for (const field of CREATE_FIELDS) {
    if (body[field] === undefined) throw httpError(400, `Chybí pole ${field}`);
  }
  return {
    id: requireId(body.id, "Id"),
    name: requireText(body.name, "Název"),
    nickname: requireText(body.nickname, "Přezdívka"),
    type: requireType(body.type),
    segment: requireText(body.segment, "Segment"),
    buildingId: requireId(body.buildingId, "Id budovy"),
  };
}

function parseEvent(body) {
  objectBody(body);
  rejectUnknown(body, EVENT_FIELDS);
  if (body.deviceId === undefined) throw httpError(400, "Chybí pole deviceId");
  if (body.observed === undefined) throw httpError(400, "Chybí pole observed");
  if (typeof body.observed !== "string" || !OBSERVED.has(body.observed)) {
    throw httpError(400, "Neznámý pozorovaný stav");
  }
  const event = {
    deviceId: requireId(body.deviceId, "Id"),
    observed: body.observed,
    source: "event",
    message: null,
  };
  if (body.source !== undefined && body.source !== null) {
    event.source = requireText(body.source, "Zdroj");
  }
  if (body.message !== undefined && body.message !== null) {
    event.message = requireText(body.message, "Zpráva");
  }
  return event;
}

function parsePatch(body) {
  objectBody(body);
  rejectUnknown(body, PATCH_FIELDS);
  const patch = {};
  if (body.name !== undefined) patch.name = requireText(body.name, "Název");
  if (body.nickname !== undefined) patch.nickname = requireText(body.nickname, "Přezdívka");
  if (body.type !== undefined) patch.type = requireType(body.type);
  if (body.segment !== undefined) patch.segment = requireText(body.segment, "Segment");
  if (body.buildingId !== undefined) patch.buildingId = requireId(body.buildingId, "Id budovy");
  if (Object.keys(patch).length === 0) throw httpError(400, "Chybí pole k úpravě");
  return patch;
}

function toDevice(row, dependencies) {
  return {
    id: row.id,
    name: row.name,
    nickname: row.nickname,
    type: row.type,
    segment: row.segment,
    buildingId: row.building_id,
    observed: row.observed,
    observedAt: new Date(row.observed_at).toISOString(),
    dependencies: dependencies.map((dependency) => ({
      id: dependency.id,
      parentId: dependency.parent_id,
      redundancyGroup: dependency.redundancy_group,
    })),
  };
}

function effectiveStates(rows, dependencyRows) {
  const indegree = new Map(rows.map((row) => [row.id, 0]));
  const children = new Map(rows.map((row) => [row.id, []]));
  const parentsOf = new Map(rows.map((row) => [row.id, []]));
  for (const dependency of dependencyRows) {
    if (!indegree.has(dependency.child_id) || !indegree.has(dependency.parent_id)) continue;
    indegree.set(dependency.child_id, indegree.get(dependency.child_id) + 1);
    children.get(dependency.parent_id).push(dependency.child_id);
    parentsOf.get(dependency.child_id).push(dependency);
  }

  const queue = [...indegree.keys()].filter((id) => indegree.get(id) === 0).sort();
  const order = [];
  const seen = new Set();
  while (queue.length > 0) {
    const id = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    order.push(id);
    for (const child of children.get(id) ?? []) {
      indegree.set(child, indegree.get(child) - 1);
      if (indegree.get(child) === 0) queue.push(child);
    }
    queue.sort();
  }
  for (const row of rows) {
    if (!seen.has(row.id)) order.push(row.id);
  }

  const observed = new Map(rows.map((row) => [row.id, row.observed]));
  const effective = new Map();
  for (const id of order) {
    const groups = new Map();
    for (const dependency of parentsOf.get(id) ?? []) {
      const key = dependency.redundancy_group ?? `required:${dependency.id}`;
      const parents = groups.get(key) ?? [];
      parents.push(dependency.parent_id);
      groups.set(key, parents);
    }
    const failedGroups = [...groups.values()].filter((parents) =>
      parents.every((parent) => effective.get(parent)?.effective !== "up"),
    );
    let state = "up";
    let blamedRoots = [];
    let isRootCause = false;
    if (failedGroups.length > 0) {
      state = "impacted";
      const blamed = new Set();
      for (const parents of failedGroups) {
        for (const parent of parents) {
          const parentState = effective.get(parent);
          if (parentState?.effective === "down") blamed.add(parent);
          else (parentState?.blamedRoots ?? []).forEach((root) => blamed.add(root));
        }
      }
      blamedRoots = [...blamed];
      isRootCause = false;
    } else if (observed.get(id) === "down") {
      state = "down";
      blamedRoots = [id];
      isRootCause = true;
    }
    const depth = (parentsOf.get(id) ?? []).reduce((furthest, dependency) => {
      const parentState = effective.get(dependency.parent_id);
      return parentState ? Math.max(furthest, parentState.depth + 1) : furthest;
    }, 0);
    effective.set(id, { effective: state, depth, isRootCause, blamedRoots, masked: state === "impacted" && observed.get(id) === "down" });
  }
  return effective;
}

function presentDevice(device, admin) {
  const view = {
    id: device.id,
    name: device.name,
    nickname: device.nickname,
    type: device.type,
    segment: device.segment,
    buildingId: device.buildingId,
    effective: device.effective.effective,
    depth: device.effective.depth,
    isRootCause: device.effective.isRootCause,
    blamedRoots: device.effective.blamedRoots,
    masked: device.effective.masked,
    dependencies: device.dependencies,
  };
  if (!admin) return view;
  return { ...view, observed: device.observed, observedAt: device.observedAt };
}

function incidentsFor(devices) {
  return devices.filter((device) => device.isRootCause).map((root) => {
    const impacted = devices
      .filter((device) => device.effective === "impacted" && device.blamedRoots.includes(root.id))
      .map((device) => device.id);
    const hit = new Set([root.id, ...impacted]);
    const survivedByRedundancy = devices
      .filter((device) => device.effective !== "impacted" && !hit.has(device.id))
      .filter((device) => {
        const groups = new Map();
        for (const dependency of device.dependencies) {
          if (!dependency.redundancyGroup) continue;
          const parents = groups.get(dependency.redundancyGroup) ?? [];
          parents.push(dependency.parentId);
          groups.set(dependency.redundancyGroup, parents);
        }
        return [...groups.values()].some((parents) => parents.some((parent) => hit.has(parent)));
      })
      .map((device) => device.id);
    return {
      id: `inc-${root.id}`,
      kind: "source",
      rootCause: root.id,
      suspects: [],
      impacted,
      survivedByRedundancy,
      evidence: [root.id],
      inference: impacted,
    };
  });
}

function presentTopology(topology, admin) {
  const devices = topology.devices.map((device) => presentDevice(device, admin));
  const incidents = incidentsFor(devices);
  const summary = { up: 0, degraded: 0, down: 0, impacted: 0, unknown: 0, activeIncidents: incidents.length };
  for (const device of devices) summary[device.effective] += 1;
  return { devices, dependencies: topology.dependencies, incidents, summary };
}

function toDependency(row) {
  return {
    id: row.id,
    childId: row.child_id,
    parentId: row.parent_id,
    redundancyGroup: row.redundancy_group,
  };
}

async function loadTopology(db) {
  const devices = await db.query(
    `SELECT d.id, d.name, d.nickname, d.type, d.segment,
            b.building_id, o.observed, o.observed_at
     FROM devices AS d
     JOIN device_buildings AS b ON b.device_id = d.id
     JOIN observations AS o ON o.device_id = d.id
     ORDER BY d.id`,
  );
  const dependencies = await db.query(
    `SELECT id, child_id, parent_id, redundancy_group
     FROM dependencies
     ORDER BY id`,
  );
  const byChild = new Map();
  for (const row of dependencies.rows) {
    const list = byChild.get(row.child_id) ?? [];
    list.push(row);
    byChild.set(row.child_id, list);
  }
  const verdict = effectiveStates(devices.rows, dependencies.rows);
  return {
    devices: devices.rows.map((row) => ({
      ...toDevice(row, byChild.get(row.id) ?? []),
      effective: verdict.get(row.id),
    })),
    dependencies: dependencies.rows.map(toDependency),
  };
}

function conflictMessage(error) {
  if (error.code !== "23505") return null;
  if (error.constraint === "device_buildings_building_unique") {
    return "Tahle budova už patří jinému zařízení";
  }
  if (error.constraint === "devices_pkey") return "Zařízení s tímto id už existuje";
  return "Záznam už existuje";
}

async function withTransaction(pool, run) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function createDevice(pool, input) {
  return withTransaction(pool, async (client) => {
    const count = await client.query("SELECT count(*)::int AS count FROM devices");
    if (count.rows[0].count >= MAX_DEVICES) {
      throw httpError(409, "Nejvýše 200 zařízení");
    }
    await client.query(
      `INSERT INTO devices (id, name, nickname, type, segment)
       VALUES ($1, $2, $3, $4, $5)`,
      [input.id, input.name, input.nickname, input.type, input.segment],
    );
    await client.query(
      `INSERT INTO device_buildings (device_id, building_id)
       VALUES ($1, $2)`,
      [input.id, input.buildingId],
    );
    await client.query(
      `INSERT INTO observations (device_id, observed, observed_at, source)
       VALUES ($1, 'up', now(), 'api')`,
      [input.id],
    );
    const topology = await loadTopology(client);
    return topology.devices.find((device) => device.id === input.id);
  });
}

async function updateDevice(pool, id, patch) {
  return withTransaction(pool, async (client) => {
    const sets = [];
    const values = [];
    for (const [column, key] of [
      ["name", "name"],
      ["nickname", "nickname"],
      ["type", "type"],
      ["segment", "segment"],
    ]) {
      if (patch[key] === undefined) continue;
      values.push(patch[key]);
      sets.push(`${column} = $${values.length}`);
    }
    if (sets.length > 0) {
      values.push(id);
      const updated = await client.query(
        `UPDATE devices SET ${sets.join(", ")} WHERE id = $${values.length}`,
        values,
      );
      if (updated.rowCount === 0) throw httpError(404, "Zařízení neexistuje");
    } else {
      const existing = await client.query("SELECT id FROM devices WHERE id = $1", [id]);
      if (existing.rowCount === 0) throw httpError(404, "Zařízení neexistuje");
    }
    if (patch.buildingId !== undefined) {
      const binding = await client.query(
        `UPDATE device_buildings SET building_id = $1 WHERE device_id = $2`,
        [patch.buildingId, id],
      );
      if (binding.rowCount === 0) throw httpError(404, "Zařízení neexistuje");
    }
    const topology = await loadTopology(client);
    return topology.devices.find((device) => device.id === id);
  });
}

async function recordEvent(pool, event) {
  const updated = await pool.query(
    `UPDATE observations
     SET observed = $1,
         observed_at = now(),
         source = $2,
         message = COALESCE($3, message)
     WHERE device_id = $4`,
    [event.observed, event.source, event.message, event.deviceId],
  );
  if (updated.rowCount === 0) throw httpError(404, "Zařízení neexistuje");
  return loadTopology(pool);
}

function deviceIdFromPath(value) {
  try {
    return requireId(decodeURIComponent(value), "Id");
  } catch (error) {
    if (error instanceof URIError) throw httpError(400, "Id obsahuje neplatné kódování");
    throw error;
  }
}

function sendDocsAsset(response, fileName) {
  const type = SWAGGER_FILES.get(fileName);
  if (!type) return false;
  response.writeHead(200, { "content-type": type });
  createReadStream(path.join(swaggerDir, fileName)).pipe(response);
  return true;
}

export async function handleApi(request, response, pool, url) {
  if (request.method === "GET" && url.pathname === "/api/openapi.json") {
    response.writeHead(200, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    });
    response.end(openApi);
    return true;
  }

  if (request.method === "GET" && (url.pathname === "/api/docs" || url.pathname === "/api/docs/")) {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(docsPage);
    return true;
  }

  if (request.method === "GET" && url.pathname.startsWith("/api/docs/")) {
    return sendDocsAsset(response, url.pathname.slice("/api/docs/".length));
  }

  if (request.method === "GET" && url.pathname === "/api/admin/topology") {
    sendJson(response, 200, presentTopology(await loadTopology(pool), true));
    return true;
  }

  if (request.method === "GET" && url.pathname === "/api/admin/devices") {
    const topology = await loadTopology(pool);
    sendJson(response, 200, { devices: presentTopology(topology, true).devices });
    return true;
  }

  const adminMatch = url.pathname.match(/^\/api\/admin\/devices\/([^/]+)$/);
  if (adminMatch && request.method === "GET") {
    const id = deviceIdFromPath(adminMatch[1]);
    const device = (await loadTopology(pool)).devices.find((item) => item.id === id);
    if (!device) throw httpError(404, "Zařízení neexistuje");
    sendJson(response, 200, presentDevice(device, true));
    return true;
  }

  if (request.method === "GET" && url.pathname === "/api/topology") {
    sendJson(response, 200, presentTopology(await loadTopology(pool), false));
    return true;
  }

  if (request.method === "GET" && url.pathname === "/api/devices") {
    const topology = await loadTopology(pool);
    sendJson(response, 200, { devices: presentTopology(topology, false).devices });
    return true;
  }

  const match = url.pathname.match(/^\/api\/devices\/([^/]+)$/);
  if (match) {
    const id = deviceIdFromPath(match[1]);
    if (request.method === "GET") {
      const device = (await loadTopology(pool)).devices.find((item) => item.id === id);
      if (!device) throw httpError(404, "Zařízení neexistuje");
      sendJson(response, 200, presentDevice(device, false));
      return true;
    }
    if (request.method === "PATCH") {
      if (!isJsonRequest(request)) throw httpError(415, "Content-Type musí být application/json");
      const device = await updateDevice(pool, id, parsePatch(await readBody(request)));
      sendJson(response, 200, presentDevice(device, false));
      return true;
    }
    if (request.method === "DELETE") {
      const deleted = await pool.query("DELETE FROM devices WHERE id = $1", [id]);
      if (deleted.rowCount === 0) throw httpError(404, "Zařízení neexistuje");
      response.writeHead(204);
      response.end();
      return true;
    }
  }

  if (request.method === "POST" && url.pathname === "/api/simulator/reset") {
    await pool.query(
      `UPDATE observations
       SET observed = 'up', observed_at = now(), source = 'reset', message = NULL`,
    );
    sendJson(response, 200, presentTopology(await loadTopology(pool), false));
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/events") {
    if (!isJsonRequest(request)) throw httpError(415, "Content-Type musí být application/json");
    const topology = await recordEvent(pool, parseEvent(await readBody(request)));
    sendJson(response, 200, presentTopology(topology, false));
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/devices") {
    if (!isJsonRequest(request)) throw httpError(415, "Content-Type musí být application/json");
    const device = await createDevice(pool, parseCreate(await readBody(request)));
    sendJson(response, 201, presentDevice(device, false));
    return true;
  }

  return false;
}

export function apiError(response, error) {
  if (response.headersSent) return;
  if (error.expose) {
    sendError(response, error.status, error.message);
    return;
  }
  const conflict = conflictMessage(error);
  if (conflict) {
    sendError(response, 409, conflict);
    return;
  }
  if (error.code === "23514") {
    sendError(response, 400, "Neplatná hodnota");
    return;
  }
  console.error(error);
  sendError(response, 500, "Databáze není dostupná.");
}
