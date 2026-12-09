import http from "node:http";
import { Pool } from "pg";
import { apiError, handleApi } from "./api.js";

const port = Number(process.env.PORT ?? 8000);
const dev = process.env.NODE_ENV !== "production";
const bootId = String(Date.now());
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function loadDevices() {
  const result = await pool.query(
    `SELECT d.id, d.nickname, d.type, d.segment, o.observed
     FROM devices AS d
     JOIN observations AS o ON o.device_id = d.id
     ORDER BY d.id`,
  );
  return result.rows;
}

const liveReloadScript = `<script>
(() => {
  let bootId = null;
  setInterval(async () => {
    try {
      const body = await (await fetch("/api/health", { cache: "no-store" })).json();
      if (bootId !== null && body.bootId !== bootId) location.reload();
      bootId = body.bootId;
    } catch {}
  }, 200);
})();
</script>`;

function page(devices) {
  const items = devices
    .map(
      (device) =>
        `<li>${escapeHtml(device.nickname)} <code>${escapeHtml(device.id)}</code> — ${escapeHtml(device.observed)}</li>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>fabric-merry</title>
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; background: #101418; color: #e8eef4; }
    main { max-width: 40rem; margin: 0 auto; padding: 2rem; }
    h1 { margin: 0 0 0.5rem; letter-spacing: -0.03em; }
    p, li { color: #c5d0da; }
    code { color: #9aabba; }
    a { color: #f2d48a; }
  </style>
</head>
<body>
  <main>
    <h1>fabric-merry</h1>
    <p>${dev
      ? "Node běží přímo na tomhle počítači a po uložení souboru se stránka obnoví."
      : "Aplikace běží z Docker Compose."} Seznam je seed z Postgresu, ${devices.length} zařízení. <a href="/api/docs">API</a></p>
    <ul>${items}</ul>
  </main>
  ${dev ? liveReloadScript : ""}
</body>
</html>`;
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");

  if (request.method === "GET" && url.pathname === "/api/health") {
    response.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    response.end(JSON.stringify(dev ? { ok: true, bootId } : { ok: true }));
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    try {
      const handled = await handleApi(request, response, pool, url);
      if (!handled) {
        response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        response.end("Nenalezeno");
      }
    } catch (error) {
      apiError(response, error);
    }
    return;
  }

  if (request.method === "GET" && url.pathname === "/") {
    try {
      const devices = await loadDevices();
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(page(devices));
    } catch (error) {
      console.error(error);
      response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      response.end("Databáze není dostupná.");
    }
    return;
  }

  response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
  response.end("Nenalezeno");
});

server.listen(port, "0.0.0.0", () => {
  console.log(`listening on ${port}`);
});
