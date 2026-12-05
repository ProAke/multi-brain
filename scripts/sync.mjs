// scripts/sync.mjs — daily sync: rebuild the in-memory brain from disk (atomic)
// Usage:  node scripts/sync.mjs          (local rebuild only; safe, no network)
//         node scripts/sync.mjs --live   (also queries public BC MCP 'whats_new'
//                                         as an ordinary client and caches it
//                                         WITH attribution — never imports their notes)
// Intended to run from cron every day, e.g. 0 6 * * *

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadAllBrains } from "../core/multibrain.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DATA = path.join(ROOT, "data");
const LIVE = process.argv.includes("--live");
fs.mkdirSync(DATA, { recursive: true });

const brains = await loadAllBrains(path.join(ROOT, "brains"));
const report = { synced_at: new Date().toISOString(), brains: [] };

for (const [id, brain] of brains) {
  const s = brain.bundle.stats();
  report.brains.push({ id, ...s, vaultDir: path.relative(ROOT, brain.packDir) });
  console.log(`[sync] ${id}: ${s.notes} notes, ${s.edges} synapses, lobes=${Object.keys(s.lobes).join(",")}`);
}

// write a freshness manifest the web tier can surface
const metaPath = path.join(DATA, "sync-meta.json");
fs.writeFileSync(metaPath, JSON.stringify(report, null, 2));
console.log(`[sync] wrote ${metaPath}`);

// optional: live ping of the public BC Ai Account MCP endpoint (client use only)
if (LIVE) {
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 10_000);
    const res = await fetch("https://brain.bcsmethai.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call",
        params: { name: "whats_new", arguments: { days: 7 } } }),
      signal: controller.signal,
    });
    clearTimeout(t);
    const body = await res.text();
    const cache = {
      fetched_at: new Date().toISOString(),
      source: "https://brain.bcsmethai.com",
      attribution: "ข้อมูลจาก สมอง BC (BC Ai Account) ผ่าน public MCP ในฐานะ client — © เจ้าของข้อมูล · ใช้เพื่อแสดง 'ข่าวอัปเดตจากระบบที่เกี่ยวข้อง' เท่านั้น ไม่ได้นำเข้าคลังของสมองเพชร",
      raw: body.slice(0, 20_000),
    };
    fs.writeFileSync(path.join(DATA, "bcbrain-live-cache.json"), JSON.stringify(cache, null, 2));
    console.log("[sync] live: cached BC MCP whats_new (attribution preserved)");
  } catch (e) {
    console.warn(`[sync] live ping failed (non-fatal): ${e?.name ?? e}`);
  }
}

console.log("[sync] done");
