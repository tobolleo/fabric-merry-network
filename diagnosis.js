// Diagnostika je oddělený běh. Agent nevidí graf. Po jednom zařízení si řekne o rodiče,
// každý nález se hned uloží pro GET, a na konci zapíše suspecty zdroje.

const MODEL = "grok-4.7";
const ENDPOINT = "https://api.x.ai/v1/responses";
const PAUSE_MS = 400;
const MAX_STEPS = 24;

const TOOLS = [
  {
    type: "function",
    name: "inspect_device",
    description: "Vazby jednoho zařízení na jeho rodiče. Nic dalšího nevrací.",
    parameters: {
      type: "object",
      properties: {
        deviceId: { type: "string", description: "Id zařízení z předaného seznamu." },
      },
      required: ["deviceId"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "conclude",
    description: "Zapiš suspecty zdroje, až je prohlédnuté každé zařízení.",
    parameters: {
      type: "object",
      properties: {
        suspects: {
          type: "array",
          items: { type: "string" },
          description: "Id zařízení, která jsou zdroj. Prázdné pole, když zdroj není.",
        },
      },
      required: ["suspects"],
      additionalProperties: false,
    },
  },
];

let run = emptyRun();
let generation = 0;

function emptyRun() {
  return {
    id: null,
    status: "idle",
    links: [],
    suspects: [],
    inspected: new Set(),
    error: null,
  };
}

export function readDiagnosis() {
  return {
    id: run.id,
    status: run.status,
    links: run.links.map((link) => ({ ...link })),
    suspects: [...run.suspects],
    error: run.error,
  };
}

export function clearDiagnosis() {
  generation += 1;
  run = emptyRun();
}

export function startDiagnosis(pool) {
  if (run.status === "running") return readDiagnosis();
  const key = process.env.GROK_KEY || process.env.XAI_API_KEY;
  generation += 1;
  const current = generation;
  run = {
    id: `diag-${Date.now()}`,
    status: "running",
    links: [],
    suspects: [],
    inspected: new Set(),
    error: null,
  };
  if (!key) {
    run.status = "error";
    run.error = "Chybí GROK_KEY";
    return readDiagnosis();
  }
  diagnose(pool, key, current).catch((error) => {
    if (current !== generation) return;
    run.status = "error";
    run.error = error instanceof Error ? error.message : "Diagnostika selhala";
  });
  return readDiagnosis();
}

async function diagnose(pool, key, current) {
  const devices = await loadDevices(pool);
  let previous = null;
  let input = [
    {
      role: "user",
      content: [
        "You are the NorthPole diagnosis agent. The map does not know the topology. You discover it.",
        "Call inspect_device for one device at a time. It returns only that device's parent links.",
        "Inspect every device before conclude. When a parent is not inspected yet, inspect that parent next.",
        "A suspect is a device whose effective state is down and whose discovered parent groups still hold.",
        "A required parent must be effective up. In one redundancy group, one up parent is enough.",
        "impacted devices are consequences, never suspects. If nothing is down, suspects is an empty array.",
        "Do not invent ids. Use only the list and the tool results.",
        "",
        JSON.stringify(devices.map((device) => ({
          id: device.id,
          nickname: device.nickname,
          effective: device.effective,
        }))),
      ].join("\n"),
    },
  ];

  for (let step = 0; step < MAX_STEPS; step += 1) {
    if (current !== generation) return;
    const response = await grok(key, input, previous);
    previous = response.id;
    const calls = (response.output ?? []).filter((item) => item.type === "function_call");
    if (calls.length === 0) {
      input = [{ role: "user", content: "Continue with inspect_device or conclude. Do not answer in prose." }];
      continue;
    }
    const outputs = [];
    let finished = false;
    for (const [index, call] of calls.entries()) {
      const args = parseArgs(call.arguments);
      const result = index > 0
        ? { ok: false, error: "Jen jeden nástroj najednou." }
        : call.name === "inspect_device"
          ? await inspectDevice(pool, args.deviceId, current)
          : call.name === "conclude"
            ? await conclude(pool, args.suspects, current)
            : { ok: false, error: "Neznámý nástroj" };
      if (current !== generation) return;
      if (result.ok && call.name === "conclude") finished = true;
      outputs.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify(result),
      });
    }
    input = outputs;
    if (finished) return;
    await pause(PAUSE_MS);
  }
  if (current !== generation) return;
  throw new Error("Diagnostika nedoběhla");
}

async function grok(key, input, previous) {
  const body = {
    model: MODEL,
    input,
    tools: TOOLS,
    parallel_tool_calls: false,
  };
  if (previous) body.previous_response_id = previous;
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.error?.message || `Grok vrátil ${response.status}`;
    throw new Error(message);
  }
  return payload;
}

async function loadDevices(pool) {
  const result = await pool.query(
    `SELECT d.id, d.nickname, o.effective
     FROM devices AS d
     JOIN observations AS o ON o.device_id = d.id
     ORDER BY d.id`,
  );
  return result.rows;
}

async function inspectDevice(pool, deviceId, current) {
  if (current !== generation) return { ok: false, error: "Běh byl přerušen" };
  if (typeof deviceId !== "string" || deviceId.length === 0) {
    return { ok: false, error: "Chybí deviceId" };
  }
  const device = await pool.query(
    `SELECT d.id, d.nickname, o.effective
     FROM devices AS d
     JOIN observations AS o ON o.device_id = d.id
     WHERE d.id = $1`,
    [deviceId],
  );
  if (device.rowCount === 0) return { ok: false, error: "Zařízení neexistuje" };
  const parents = await pool.query(
    `SELECT dep.id, dep.parent_id, dep.redundancy_group,
            parent.nickname AS parent_nickname, observation.effective AS parent_effective
     FROM dependencies AS dep
     JOIN devices AS parent ON parent.id = dep.parent_id
     JOIN observations AS observation ON observation.device_id = dep.parent_id
     WHERE dep.child_id = $1
     ORDER BY dep.id`,
    [deviceId],
  );
  if (current !== generation) return { ok: false, error: "Běh byl přerušen" };
  for (const row of parents.rows) {
    if (run.links.some((link) => link.id === row.id)) continue;
    run.links.push({
      id: row.id,
      childId: deviceId,
      parentId: row.parent_id,
      redundancyGroup: row.redundancy_group,
    });
  }
  run.inspected.add(deviceId);
  return {
    ok: true,
    deviceId,
    nickname: device.rows[0].nickname,
    effective: device.rows[0].effective,
    parents: parents.rows.map((row) => ({
      id: row.id,
      parentId: row.parent_id,
      parentNickname: row.parent_nickname,
      redundancyGroup: row.redundancy_group,
      parentEffective: row.parent_effective,
    })),
  };
}

async function conclude(pool, suspects, current) {
  if (current !== generation) return { ok: false, error: "Běh byl přerušen" };
  const devices = await loadDevices(pool);
  const missingDevices = devices.filter((device) => !run.inspected.has(device.id)).map((device) => device.id);
  if (missingDevices.length > 0) {
    return { ok: false, error: "Nejdřív projdi všechna zařízení.", missing: missingDevices };
  }
  const submitted = [...new Set(Array.isArray(suspects) ? suspects.filter((id) => typeof id === "string") : [])].sort();
  const expected = expectedSuspects(devices, run.links);
  if (submitted.join() !== expected.join()) {
    return {
      ok: false,
      error: "Suspect je jen zařízení se stavem down, jehož zjištěné skupiny rodičů pořád drží. Zasažené zařízení tam nepatří.",
      rejected: submitted.filter((id) => !expected.includes(id)),
      missing: expected.filter((id) => !submitted.includes(id)),
    };
  }
  run.suspects = expected;
  run.status = "done";
  run.error = null;
  return { ok: true, suspects: expected };
}

function expectedSuspects(devices, links) {
  const effective = new Map(devices.map((device) => [device.id, device.effective]));
  return devices.filter((device) => device.effective === "down" && parentsHold(device.id, links, effective))
    .map((device) => device.id)
    .sort();
}

function parentsHold(deviceId, links, effective) {
  const groups = new Map();
  for (const link of links) {
    if (link.childId !== deviceId) continue;
    const key = link.redundancyGroup ?? `required:${link.id}`;
    const parents = groups.get(key) ?? [];
    parents.push(link.parentId);
    groups.set(key, parents);
  }
  return ![...groups.values()].some((parents) => parents.every((parent) => effective.get(parent) !== "up"));
}

function parseArgs(value) {
  if (value && typeof value === "object") return value;
  try {
    return JSON.parse(value || "{}");
  } catch {
    return {};
  }
}

function pause(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
