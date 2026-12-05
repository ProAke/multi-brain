// scripts/test.mjs — Brain Core gate suite (run before every deploy)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadAllBrains } from "../core/multibrain.mjs";
import { search, quickAnswer, traverse } from "../core/vault.mjs";
import { handleMcpMessage, toolDescriptors } from "../core/mcp.mjs";
import { renderMarkdown } from "../core/render.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let failures = 0;
const ok = (name, cond, detail = "") => {
  const pass = !!cond;
  console.log(`${pass ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!pass) failures += 1;
};

const brains = await loadAllBrains(path.join(ROOT, "brains"));
ok("G1 brains discovered", brains.size >= 1, [...brains.keys()].join(", "));

for (const [id, brain] of brains) {
  const { bundle } = brain;
  const notes = [...bundle.notes.values()];

  // G2 frontmatter sanity
  const badMeta = notes.filter(n => !n.title || !["user", "dev", "both"].includes(n.audience));
  ok(`G2 ${id}: frontmatter valid (${notes.length} notes)`, badMeta.length === 0, badMeta.map(n => n.slug).join(", "));

  // G3 wikilinks resolve
  const broken = [];
  for (const n of notes) for (const l of n.links) if (!bundle.notes.has(l.target)) broken.push(`${n.slug} -> ${l.target}`);
  ok(`G3 ${id}: all [[wikilinks]] resolve`, broken.length === 0, broken.join(" | "));

  // G4 note size guard (no gutted notes)
  const tiny = notes.filter(n => n.body.trim().length < 120);
  ok(`G4 ${id}: no empty notes`, tiny.length === 0, tiny.map(n => n.slug).join(", "));

  // G5 secret scan over vault bodies
  const secretRe = /(sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|mongodb\+srv:\/\/[^\s"']+:[^\s"']+@|password\s*[:=]\s*\S{6,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
  const leaked = notes.filter(n => secretRe.test(n.raw));
  ok(`G5 ${id}: zero secrets in vault`, leaked.length === 0, leaked.map(n => n.slug).join(", "));

  // G6 graph has synapses
  ok(`G6 ${id}: graph edges > 0`, bundle.graph.links.length > 0, `${bundle.graph.links.length} edges`);

  // G7 retrieval sanity (diamond-specific queries when present)
  if (id === "diamond") {
    const s1 = search(bundle, "prompt ไม่เก่งทำไง", 3).map(h => h.slug);
    ok("G7a diamond: alias query finds prompt-craft", s1.includes("yotai/prompt-craft"), s1.join(", "));
    const s2 = search(bundle, "ai ปลอดภัยไหม", 5).map(h => h.slug);
    ok("G7b diamond: safety query finds shield note", s2.includes("shield/ai-safety-basics"), s2.join(", "));
    const s3 = search(bundle, "pdpa", 5).map(h => h.slug);
    ok("G7c diamond: pdpa query finds pdpa note", s3.includes("shield/pdpa-with-ai"), s3.join(", "));
    const qa = quickAnswer(bundle, "ตรวจคำตอบ ai ยังไง");
    ok("G7d diamond: quick_answer cites a note", qa.sources.length > 0 && qa.text.length > 40, `confidence=${qa.confidence}`);
    const t = traverse(bundle, "root/index", 2);
    ok("G7e diamond: traverse from root works", t.found && t.steps.length > 0, `${t.steps.length} steps`);
  }

  // G8 render never leaks raw wikilinks
  const html = renderMarkdown("ดู [[follows::yotai/prompt-craft]] และ [[root/index]]");
  ok("G8 render expands wikilinks", !html.includes("[[") && html.includes('href="/n/yotai/prompt-craft"'));
}

// G9 MCP protocol: initialize → tools/list → tools/call quick_answer
const brain = brains.get("diamond") ?? brains.values().next().value;
const init = await handleMcpMessage(brain, { jsonrpc: "2.0", id: 1, method: "initialize" });
ok("G9a MCP initialize", init?.result?.serverInfo?.name === "diamond-brain-mcp");
const list = await handleMcpMessage(brain, { jsonrpc: "2.0", id: 2, method: "tools/list" });
const toolNames = (list?.result?.tools ?? []).map(t => t.name);
for (const required of ["quick_answer", "search_brain", "ask_brain", "read_note", "list_notes", "whats_new", "traverse_brain", "brain_stats"]) {
  ok(`G9b MCP tool present: ${required}`, toolNames.includes(required));
}
const call = await handleMcpMessage(brain, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "quick_answer", arguments: { question: "prompt ไม่เก่งทำไง" } } });
const text = call?.result?.content?.[0]?.text ?? "";
ok("G9c MCP quick_answer returns text", text.length > 40);

console.log(failures === 0 ? "\n🟢 ALL GATES PASSED — พร้อม deploy" : `\n🔴 ${failures} GATE(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
