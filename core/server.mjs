// core/server.mjs — Brain Core HTTP surface (zero dependencies)
// Routes: web (/), note reader (/n/:slug), REST (/api/*), MCP (/mcp), SSE (/mcp/events)
// Production: bind 127.0.0.1 behind Caddy (see deploy/Caddyfile + docs/DEPLOY.md)
// Sandbox preview: bind 0.0.0.0 via HOST env.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadAllBrains } from "./multibrain.mjs";
import { search, quickAnswer, whatsNew, traverse } from "./vault.mjs";
import { handleMcpMessage } from "./mcp.mjs";
import { renderMarkdown, escapeHtml } from "./render.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const HOST = process.env.HOST ?? "0.0.0.0";
const PORT = Number(process.env.PORT ?? 3970);
const MAX_BODY = 64 * 1024;
const RATE_MAX = 180;          // requests / minute / IP
const RATE_WINDOW = 60_000;

const startedAt = Date.now();
const brains = await loadAllBrains(path.join(ROOT, "brains"));
if (brains.size === 0) {
  console.error("[diamond-brain] no brains found under brains/ — nothing to serve");
  process.exit(1);
}
const DEFAULT_BRAIN = brains.keys().next().value;

// ---------- tiny in-memory rate limiter
const buckets = new Map();
function rateLimit(ip) {
  const now = Date.now();
  let b = buckets.get(ip);
  if (!b || now - b.windowStart > RATE_WINDOW) { b = { windowStart: now, count: 0 }; buckets.set(ip, b); }
  b.count += 1;
  return b.count <= RATE_MAX;
}

// ---------- helpers
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json; charset=utf-8", ".ico": "image/x-icon" };

function send(res, status, body, headers = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
  res.writeHead(status, {
    "Content-Type": typeof body === "object" && !Buffer.isBuffer(body) && typeof body !== "string" ? "application/json; charset=utf-8" : (headers["Content-Type"] ?? "text/plain; charset=utf-8"),
    "Content-Length": buf.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  res.end(buf);
}
const json = (res, status, obj, headers) => send(res, status, JSON.stringify(obj), { "Content-Type": "application/json; charset=utf-8", ...(headers ?? {}) });

function pickBrain(url) {
  const id = url.searchParams.get("brain") || DEFAULT_BRAIN;
  return brains.get(id) ?? null;
}

function brainPublic(brain) {
  const s = brain.bundle.stats();
  return {
    id: brain.config.id, name: brain.config.name, title: brain.config.title,
    description: brain.config.description, accent: brain.config.accent,
    credit: brain.config.credit, notes: s.notes, edges: s.edges, lobes: s.lobes,
  };
}

function graphForClient(brain) {
  const lobe = (f) => brain.config.lobes?.[f] ?? { color: "#c9d1ff", label: f };
  return {
    brain: brain.config.id,
    nodes: brain.bundle.graph.nodes.map(n => ({ ...n, color: lobe(n.folder).color, lobe: lobe(n.folder).label })),
    links: brain.bundle.graph.links,
    stats: brain.bundle.stats(),
  };
}

function nodePage(brain, note) {
  const html = renderMarkdown(note.body, { noteHref: (slug) => `/n/${slug}?brain=${brain.config.id}` });
  const crumbs = `<a href="/">สมองเพชร</a> › <span>${escapeHtml(note.folder)}</span>`;
  const srcs = note.sources?.length
    ? `<div class="srcs"><strong>แหล่งอ้างอิง (sources)</strong><ul>${note.sources.map(s => `<li><code>${escapeHtml(s)}</code></li>`).join("")}</ul></div>`
    : `<div class="srcs"><em>โน้ตต้นฉบับของสมองเพชร — ไม่มีแหล่งภายนอก</em></div>`;
  return `<!doctype html><html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(note.title)} — ${escapeHtml(brain.config.name)}</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>💎</text></svg>">
<style>
:root{color-scheme:dark}*{box-sizing:border-box}
body{margin:0;font-family:'Sarabun',system-ui,-apple-system,sans-serif;background:radial-gradient(1200px 800px at 70% -10%,#0e2a3d 0%,#050a12 55%) fixed #050a12;color:#dbe7f3;line-height:1.75}
main{max-width:860px;margin:0 auto;padding:28px 20px 80px}
.crumbs{font-size:13px;color:#7fa8c9;margin-bottom:18px}.crumbs a{color:#8fd6ff;text-decoration:none}
h1{font-size:26px;line-height:1.4;color:#eaf6ff;margin:10px 0 4px}
.meta{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 22px}
.tag{font-size:11px;padding:3px 10px;border-radius:999px;border:1px solid #1e3d55;background:#0b1c2b;color:#8fd6ff}
h2{font-size:19px;color:#ffe9a8;border-bottom:1px solid #16283a;padding-bottom:6px;margin-top:30px}
h3{font-size:16px;color:#bfe3ff}
p{margin:10px 0}a{color:#8fd6ff}code{background:#0d1f30;border:1px solid #16324a;border-radius:6px;padding:1px 6px;font-size:13px;color:#ffd9a0}
pre{background:#0a1826;border:1px solid #16324a;border-radius:12px;padding:14px;overflow:auto}pre code{border:none;background:none;padding:0;color:#d7f0ff}
ul{padding-left:22px}li{margin:4px 0}blockquote{border-left:3px solid #2b5a7e;margin:12px 0;padding:6px 14px;color:#a9c8de;background:#0a1a28;border-radius:0 10px 10px 0}
.wikilink{color:#a8f0d1;text-decoration:none;border-bottom:1px dashed #2b5a4a}
.srcs{margin-top:34px;border-top:1px solid #16283a;padding-top:14px;font-size:13px;color:#9db8cc}
.bar{display:flex;gap:10px;margin-top:10px}
.btn{font-size:12px;color:#0b1620;background:#8fd6ff;border-radius:8px;padding:6px 12px;text-decoration:none;font-weight:700}
.btn.ghost{background:transparent;color:#8fd6ff;border:1px solid #24506e}
</style></head><body><main>
<div class="crumbs">${crumbs}</div>
<h1>${escapeHtml(note.title)}</h1>
<div class="meta">${note.tags.map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join("")}<span class="tag">${escapeHtml(note.audience)}</span>${note.updated ? `<span class="tag">อัปเดต ${escapeHtml(note.updated)}</span>` : ""}</div>
<div class="bar"><a class="btn" href="/api/note/${encodeURIComponent(note.slug)}?brain=${escapeHtml(brain.config.id)}&format=md">⬇ ดาวน์โหลดโน้ต (.md)</a><a class="btn ghost" href="/api/note/${encodeURIComponent(note.slug)}?brain=${escapeHtml(brain.config.id)}&format=json">ใช้เป็น JSON API</a></div>
${html}
${srcs}
</main></body></html>`;
}

function listPage(brain) {
  const rows = [...brain.bundle.notes.values()].sort((a, b) => a.slug.localeCompare(b.slug));
  const items = rows.map(n => `<li><a href="/n/${n.slug}?brain=${brain.config.id}">${escapeHtml(n.title)}</a> <span class="f">/${escapeHtml(n.slug)}</span></li>`).join("");
  return `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>โน้ตทั้งหมด — ${escapeHtml(brain.config.name)}</title>
<style>body{font-family:system-ui;background:#050a12;color:#dbe7f3;max-width:880px;margin:0 auto;padding:24px}a{color:#8fd6ff}.f{color:#5b7a90;font-size:12px}li{margin:6px 0}</style></head>
<body><h1>📚 โน้ตทั้งหมด (${rows.length}) — ${escapeHtml(brain.config.name)}</h1><ul>${items}</ul><p><a href="/">← กลับหน้าแรก</a></p></body></html>`;
}

const server = http.createServer(async (req, res) => {
  const ip = (req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "unknown").toString().split(",")[0].trim();
  if (!rateLimit(ip)) return json(res, 429, { error: "rate_limited", retry_after_seconds: 60 });

  let url;
  try { url = new URL(req.url, "http://internal"); } catch { return json(res, 400, { error: "bad_url" }); }
  const pathname = decodeURIComponent(url.pathname);

  try {
    // ---------- static & pages
    if (req.method === "GET" && pathname === "/") {
      return send(res, 200, fs.readFileSync(path.join(PUBLIC_DIR, "index.html")), { "Content-Type": "text/html; charset=utf-8" });
    }
    if (req.method === "GET" && (pathname === "/hub" || pathname === "/hub/")) {
      return send(res, 200, fs.readFileSync(path.join(PUBLIC_DIR, "hub.html")), { "Content-Type": "text/html; charset=utf-8" });
    }
    if (req.method === "GET" && pathname.startsWith("/assets/")) {
      const file = path.normalize(path.join(PUBLIC_DIR, pathname));
      if (!file.startsWith(PUBLIC_DIR)) return json(res, 403, { error: "forbidden" });
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return json(res, 404, { error: "not_found" });
      return send(res, 200, fs.readFileSync(file), { "Content-Type": MIME[path.extname(file)] ?? "application/octet-stream", "Cache-Control": "public, max-age=3600" });
    }
    if (req.method === "GET" && pathname === "/n") {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      return send(res, 200, listPage(brain), { "Content-Type": "text/html; charset=utf-8" });
    }
    if (req.method === "GET" && pathname.startsWith("/n/")) {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      const slug = pathname.slice(3);
      const note = brain.bundle.notes.get(slug);
      if (!note) return json(res, 404, { error: "note_not_found", slug });
      return send(res, 200, nodePage(brain, note), { "Content-Type": "text/html; charset=utf-8" });
    }

    // ---------- REST API
    if (req.method === "GET" && pathname === "/api/health") {
      return json(res, 200, { ok: true, service: "diamond-brain", uptime_seconds: Math.round((Date.now() - startedAt) / 1000), brains: [...brains.keys()] });
    }
    if (req.method === "GET" && pathname === "/api/brains") {
      return json(res, 200, [...brains.values()].map(brainPublic));
    }
    if (req.method === "GET" && pathname === "/api/stats") {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      return json(res, 200, brain.bundle.stats());
    }
    if (req.method === "GET" && pathname === "/api/graph") {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      return json(res, 200, graphForClient(brain));
    }
    if (req.method === "GET" && pathname === "/api/search") {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      const q = url.searchParams.get("q") ?? "";
      const limit = Math.min(20, Number(url.searchParams.get("limit") ?? 8));
      return json(res, 200, { brain: brain.config.id, query: q, hits: search(brain.bundle, q, limit) });
    }
    if (req.method === "GET" && pathname === "/api/quick-answer") {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      const q = url.searchParams.get("q") ?? "";
      return json(res, 200, quickAnswer(brain.bundle, q));
    }
    if (req.method === "GET" && pathname === "/api/whats-new") {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      return json(res, 200, whatsNew(brain.bundle, Number(url.searchParams.get("days") ?? 30)));
    }
    if (req.method === "GET" && pathname.startsWith("/api/note/")) {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      const slug = pathname.slice("/api/note/".length);
      const note = brain.bundle.notes.get(slug);
      if (!note) return json(res, 404, { error: "note_not_found", slug });
      const format = url.searchParams.get("format") ?? "json";
      if (format === "md") {
        res.writeHead(200, { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="${slug.split("/").pop()}.md"` });
        return res.end(note.raw);
      }
      if (format === "html") return send(res, 200, nodePage(brain, note), { "Content-Type": "text/html; charset=utf-8" });
      return json(res, 200, { slug: note.slug, title: note.title, folder: note.folder, audience: note.audience, tags: note.tags, aliases: note.aliases, sources: note.sources, updated: note.updated, links: note.links, body: note.body });
    }
    if (req.method === "GET" && pathname === "/api/traverse") {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      const slug = url.searchParams.get("slug") ?? "root/index";
      return json(res, 200, traverse(brain.bundle, slug, Math.min(4, Number(url.searchParams.get("depth") ?? 2))));
    }

    // ---------- MCP (JSON-RPC 2.0)
    if ((req.method === "POST") && (pathname === "/mcp" || pathname === "/mcp/")) {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      const raw = await readBody(req);
      if (raw === null) return json(res, 413, { error: "payload_too_large" });
      let msg;
      try { msg = JSON.parse(raw); } catch { return json(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }
      const reply = await handleMcpMessage(brain, msg);
      return json(res, 200, reply, { "Access-Control-Allow-Origin": "*" });
    }
    if (req.method === "OPTIONS" && pathname === "/mcp") {
      res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, Accept", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" });
      return res.end();
    }
    if (req.method === "GET" && pathname === "/mcp/events") {
      const brain = pickBrain(url); if (!brain) return json(res, 404, { error: "unknown_brain" });
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "X-Accel-Buffering": "no" });
      res.write(`event: sync\ndata: ${JSON.stringify({ brain: brain.config.id, bundleVersion: brain.bundle.version, notes: brain.bundle.notes.size })}\n\n`);
      const hb = setInterval(() => res.write(`: heartbeat ${Date.now()}\n\n`), 25_000);
      req.on("close", () => clearInterval(hb));
      return;
    }

    return json(res, 404, { error: "not_found", path: pathname });
  } catch (e) {
    console.error("[diamond-brain] error:", e);
    return json(res, 500, { error: "internal_error" });
  }
});

function readBody(req) {
  return new Promise((resolve) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) { resolve(null); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", () => resolve(null));
  });
}

server.listen(PORT, HOST, () => {
  console.log(`[diamond-brain] serving ${brains.size} brain(s) [${[...brains.keys()].join(", ")}] on http://${HOST}:${PORT}`);
});
