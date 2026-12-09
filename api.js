import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { clearDiagnosis, readDiagnosis, releaseSuspect, startDiagnosis } from "./diagnosis.js";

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
        reject(httpError(413, "Request body is too large"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });

    request.on("end", () => {
      if (failed) return;
      const raw = Buffer.concat(chunks).toString("utf8");
      if (raw.length === 0) {
        reject(httpError(400, "Missing JSON body"));
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(httpError(400, "Body is not valid JSON"));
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
    throw httpError(400, "Body must be a JSON object");
  }
}

function rejectUnknown(body, allowed) {
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) throw httpError(400, `Unknown field ${key}`);
  }
}

function requireId(value, label) {
  if (typeof value !== "string" || !ID_RE.test(value)) {
    throw httpError(400, `${label} may contain only lowercase letters, digits and hyphens, at most 64 characters`);
  }
  return value;
}

function requireText(value, label) {
  if (typeof value !== "string" || value.trim().length === 0 || value.trim().length > 64) {
    throw httpError(400, `${label} must be 1 to 64 characters`);
  }
  return value.trim();
}

function requireType(value) {
  if (typeof value !== "string" || !DEVICE_TYPES.has(value)) {
    throw httpError(400, "Unknown device type");
  }
  return value;
}

function parseCreate(body) {
  objectBody(body);
  rejectUnknown(body, CREATE_FIELDS);
  for (const field of CREATE_FIELDS) {
    if (body[field] === undefined) throw httpError(400, `Missing field ${field}`);
  }
  return {
    id: requireId(body.id, "Id"),
    name: requireText(body.name, "Name"),
    nickname: requireText(body.nickname, "Nickname"),
    type: requireType(body.type),
    segment: requireText(body.segment, "Segment"),
    buildingId: requireId(body.buildingId, "Building id"),
  };
}

function parseEvent(body) {
  objectBody(body);
  rejectUnknown(body, EVENT_FIELDS);
  if (body.deviceId === undefined) throw httpError(400, "Missing field deviceId");
  if (body.observed === undefined) throw httpError(400, "Missing field observed");
  if (typeof body.observed !== "string" || !OBSERVED.has(body.observed)) {
    throw httpError(400, "Unknown observed state");
  }
  const event = {
    deviceId: requireId(body.deviceId, "Id"),
    observed: body.observed,
    source: "event",
    message: null,
  };
  if (body.source !== undefined && body.source !== null) {
    event.source = requireText(body.source, "Source");
  }
  if (body.message !== undefined && body.message !== null) {
    event.message = requireText(body.message, "Message");
  }
  return event;
}

function parsePatch(body) {
  objectBody(body);
  rejectUnknown(body, PATCH_FIELDS);
  const patch = {};
  if (body.name !== undefined) patch.name = requireText(body.name, "Name");
  if (body.nickname !== undefined) patch.nickname = requireText(body.nickname, "Nickname");
  if (body.type !== undefined) patch.type = requireType(body.type);
  if (body.segment !== undefined) patch.segment = requireText(body.segment, "Segment");
  if (body.buildingId !== undefined) patch.buildingId = requireId(body.buildingId, "Building id");
  if (Object.keys(patch).length === 0) throw httpError(400, "Missing a field to update");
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

const EFFECTIVE_LOCK = 748219001;

function nextEffective(observed, parentDeps, effectiveById) {
  const groups = new Map();
  for (const dependency of parentDeps) {
    const key = dependency.redundancy_group ?? `required:${dependency.id}`;
    const parents = groups.get(key) ?? [];
    parents.push(effectiveById.get(dependency.parent_id));
    groups.set(key, parents);
  }
  const failed = [...groups.values()].some((parents) => parents.every((state) => state !== "up"));
  if (failed) return "impacted";
  if (observed === "down") return "down";
  return "up";
}

async function advanceEffective(client) {
  const observations = await client.query("SELECT device_id, observed, effective FROM observations");
  const dependencies = await client.query(
    "SELECT id, child_id, parent_id, redundancy_group FROM dependencies",
  );
  const effective = new Map(observations.rows.map((row) => [row.device_id, row.effective]));
  const parentsOf = new Map(observations.rows.map((row) => [row.device_id, []]));
  for (const dependency of dependencies.rows) {
    parentsOf.get(dependency.child_id)?.push(dependency);
  }
  let changed = 0;
  for (const row of observations.rows) {
    const next = nextEffective(row.observed, parentsOf.get(row.device_id) ?? [], effective);
    if (next === row.effective) continue;
    await client.query("UPDATE observations SET effective = $1 WHERE device_id = $2", [next, row.device_id]);
    changed += 1;
  }
  return changed;
}

async function writeOwnEffective(client, deviceId) {
  const observations = await client.query("SELECT device_id, observed, effective FROM observations");
  const dependencies = await client.query(
    "SELECT id, parent_id, redundancy_group FROM dependencies WHERE child_id = $1",
    [deviceId],
  );
  const own = observations.rows.find((row) => row.device_id === deviceId);
  const effective = new Map(observations.rows.map((row) => [row.device_id, row.effective]));
  const next = nextEffective(own.observed, dependencies.rows, effective);
  await client.query("UPDATE observations SET effective = $1 WHERE device_id = $2", [next, deviceId]);
}

/** One hop. Uses the effective values already stored, so children move on the next tick. */
export async function propagateEffective(pool) {
  return withTransaction(pool, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [EFFECTIVE_LOCK]);
    return advanceEffective(client);
  });
}

/** Map view. Stored impacted leaves as down, so the page cannot tell a source from a consequence. */
function visibleEffective(effective) {
  return effective === "impacted" ? "down" : effective;
}

function presentDevice(device, admin) {
  const view = {
    id: device.id,
    name: device.name,
    nickname: device.nickname,
    type: device.type,
    segment: device.segment,
    buildingId: device.buildingId,
    effective: admin ? device.effective : visibleEffective(device.effective),
  };
  if (!admin) return view;
  return {
    ...view,
    observed: device.observed,
    observedAt: device.observedAt,
    dependencies: device.dependencies,
  };
}

function presentTopology(topology, admin) {
  const devices = topology.devices.map((device) => presentDevice(device, admin));
  const summary = { up: 0, degraded: 0, down: 0, impacted: 0, unknown: 0 };
  for (const device of devices) summary[device.effective] += 1;
  if (!admin) return { devices, summary };
  return { devices, dependencies: topology.dependencies, summary };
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
            b.building_id, o.observed, o.observed_at, o.effective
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
  return {
    devices: devices.rows.map((row) => ({
      ...toDevice(row, byChild.get(row.id) ?? []),
      effective: row.effective,
    })),
    dependencies: dependencies.rows.map(toDependency),
  };
}

function conflictMessage(error) {
  if (error.code !== "23505") return null;
  if (error.constraint === "device_buildings_building_unique") {
    return "This building already belongs to another device";
  }
  if (error.constraint === "devices_pkey") return "A device with this id already exists";
  return "Record already exists";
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
      throw httpError(409, "At most 200 devices");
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
      if (updated.rowCount === 0) throw httpError(404, "Device does not exist");
    } else {
      const existing = await client.query("SELECT id FROM devices WHERE id = $1", [id]);
      if (existing.rowCount === 0) throw httpError(404, "Device does not exist");
    }
    if (patch.buildingId !== undefined) {
      const binding = await client.query(
        `UPDATE device_buildings SET building_id = $1 WHERE device_id = $2`,
        [patch.buildingId, id],
      );
      if (binding.rowCount === 0) throw httpError(404, "Device does not exist");
    }
    const topology = await loadTopology(client);
    return topology.devices.find((device) => device.id === id);
  });
}

async function recordEvent(pool, event) {
  return withTransaction(pool, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [EFFECTIVE_LOCK]);
    const updated = await client.query(
      `UPDATE observations
       SET observed = $1,
           observed_at = now(),
           source = $2,
           message = COALESCE($3, message)
       WHERE device_id = $4`,
      [event.observed, event.source, event.message, event.deviceId],
    );
    if (updated.rowCount === 0) throw httpError(404, "Device does not exist");
    await writeOwnEffective(client, event.deviceId);
    return loadTopology(client);
  });
}

function deviceIdFromPath(value) {
  try {
    return requireId(decodeURIComponent(value), "Id");
  } catch (error) {
    if (error instanceof URIError) throw httpError(400, "Id contains invalid encoding");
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
    if (!device) throw httpError(404, "Device does not exist");
    sendJson(response, 200, presentDevice(device, true));
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/diagnosis") {
    sendJson(response, 202, startDiagnosis(pool));
    return true;
  }

  if (request.method === "GET" && url.pathname === "/api/diagnosis") {
    sendJson(response, 200, readDiagnosis());
    return true;
  }

  if (request.method === "GET" && url.pathname === "/api/debug/devices") {
    const devices = await pool.query(
      `SELECT d.id, d.nickname, o.observed
       FROM devices AS d
       JOIN observations AS o ON o.device_id = d.id
       ORDER BY d.nickname`,
    );
    sendJson(response, 200, {
      devices: devices.rows.map((row) => ({
        id: row.id,
        nickname: row.nickname,
        observed: row.observed,
      })),
    });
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
      if (!device) throw httpError(404, "Device does not exist");
      sendJson(response, 200, presentDevice(device, false));
      return true;
    }
    if (request.method === "PATCH") {
      if (!isJsonRequest(request)) throw httpError(415, "Content-Type must be application/json");
      const device = await updateDevice(pool, id, parsePatch(await readBody(request)));
      sendJson(response, 200, presentDevice(device, false));
      return true;
    }
    if (request.method === "DELETE") {
      const deleted = await pool.query("DELETE FROM devices WHERE id = $1", [id]);
      if (deleted.rowCount === 0) throw httpError(404, "Device does not exist");
      response.writeHead(204);
      response.end();
      return true;
    }
  }

  if (request.method === "POST" && url.pathname === "/api/simulator/reset") {
    await withTransaction(pool, async (client) => {
      await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [EFFECTIVE_LOCK]);
      await client.query(
        `UPDATE observations
         SET observed = 'up', effective = 'up', observed_at = now(), source = 'reset', message = NULL`,
      );
    });
    clearDiagnosis();
    sendJson(response, 200, presentTopology(await loadTopology(pool), false));
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/events") {
    if (!isJsonRequest(request)) throw httpError(415, "Content-Type must be application/json");
    const event = parseEvent(await readBody(request));
    const topology = await recordEvent(pool, event);
    if (event.observed === "up") releaseSuspect(event.deviceId);
    sendJson(response, 200, presentTopology(topology, false));
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/devices") {
    if (!isJsonRequest(request)) throw httpError(415, "Content-Type must be application/json");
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
    sendError(response, 400, "Invalid value");
    return;
  }
  console.error(error);
  sendError(response, 500, "Database is unavailable.");
}
