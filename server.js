import { readFileSync, watch } from "node:fs";
import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { apiError, handleApi, propagateEffective } from "./api.js";

loadEnv();

const port = Number(process.env.PORT ?? 8000);
const propagateMs = 1000;
const dev = process.env.NODE_ENV !== "production";
let bootId = String(Date.now());
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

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

const webRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "web");

// Ve vývoji změna ve web/ obnoví stránku stejně jako restart serveru: live reload sleduje bootId.
if (dev) watch(webRoot, { recursive: true }, () => {
  bootId = String(Date.now());
});
const STATIC_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join("; ");

/** Frontend z web/. Bez build kroku: soubory jdou ven tak, jak jsou. */
async function serveStatic(response, pathname) {
  const file = path.join(webRoot, pathname === "/" ? "index.html" : pathname);
  const type = STATIC_TYPES[path.extname(file)];
  if (!file.startsWith(webRoot + path.sep) || !type) return false;
  let body;
  try {
    body = await readFile(file);
  } catch {
    return false;
  }
  if (dev && file.endsWith("index.html")) body = String(body).replace("</body>", `${liveReloadScript}</body>`);
  response.writeHead(200, {
    "content-type": type,
    "cache-control": "private, no-store, max-age=0",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    // Ve vývoji běží vložený skript pro live reload, proto CSP jen v produkci.
    // CSP jen pro HTML: animované SVG postav mají vlastní <style> a načítají se jako obrázky.
    ...(dev || !type.startsWith("text/html") ? {} : { "content-security-policy": CSP }),
  });
  response.end(body);
  return true;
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

  if (request.method === "GET" && (await serveStatic(response, url.pathname))) return;

  response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
  response.end("Nenalezeno");
});

let propagating = false;
setInterval(() => {
  if (propagating) return;
  propagating = true;
  propagateEffective(pool)
    .catch((error) => console.error(error))
    .finally(() => {
      propagating = false;
    });
}, propagateMs);

server.listen(port, "0.0.0.0", () => {
  console.log(`listening on ${port}`);
});

function loadEnv() {
  let text = "";
  try {
    text = readFileSync(new URL("./.env", import.meta.url), "utf8");
  } catch {
    return;
  }
  for (const line of text.split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].trim();
  }
}
