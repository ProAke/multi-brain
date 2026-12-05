// core/mcp.mjs — Brain Core: stateless JSON-RPC 2.0 MCP server (Streamable HTTP)
// Tools: search_brain, quick_answer, ask_brain (live-BC, opt-in), read_note,
// list_notes, whats_new, brain_stats. Zero dependencies.
//
// `live: true` on ask_brain calls the PUBLIC BC Ai Account MCP endpoint
// (https://brain.bcsmethai.com/mcp) as an ordinary client. Answers are passed
// through with explicit attribution — they are NOT copied into this vault.

import { search, quickAnswer, whatsNew, traverse } from "./vault.mjs";

const PROTOCOL = "2025-03-26";
const SERVER_INFO = { name: "diamond-brain-mcp", version: "1.0.0" };

export function toolDescriptors(brain) {
  return [
    { name: "quick_answer", description: "ตอบคำถามจากคลังความรู้ของสมองนี้ (zero-guessing): คืนคำตอบสั้น + ความมั่นใจ + โน้ตอ้างอิง",
      inputSchema: { type: "object", properties: { question: { type: "string" } }, required: ["question"] } },
    { name: "search_brain", description: "ค้นหาโน้ตแบบ hybrid (BM25 + alias boost) — คืน slug/title/snippet/score",
      inputSchema: { type: "object", properties: { query: { type: "string" }, limit: { type: "number", default: 8 } }, required: ["query"] } },
    { name: "ask_brain", description: "ถามคำถาม: โหมดปกติ = ตอบจากสมองนี้; live=true = สอบถามสมอง BC (public MCP) แบบ real-time พร้อมเครดิตที่มา",
      inputSchema: { type: "object", properties: { question: { type: "string" }, live: { type: "boolean", default: false } }, required: ["question"] } },
    { name: "read_note", description: "อ่านโน้ตฉบับเต็ม (Markdown) จาก slug เช่น 'yotai/prompt-craft'",
      inputSchema: { type: "object", properties: { slug: { type: "string" } }, required: ["slug"] } },
    { name: "list_notes", description: "รายชื่อโน้ต กรองตาม folder ได้",
      inputSchema: { type: "object", properties: { folder: { type: "string" }, audience: { type: "string" } } } },
    { name: "whats_new", description: "โน้ตที่อัปเดตล่าสุดภายใน N วัน (default 30)",
      inputSchema: { type: "object", properties: { days: { type: "number", default: 30 } } } },
    { name: "traverse_brain", description: "เดินกราฟไซแนปส์จากโน้ตเริ่มต้น (BFS depth ≤ 4)",
      inputSchema: { type: "object", properties: { slug: { type: "string" }, depth: { type: "number", default: 2 } }, required: ["slug"] } },
    { name: "brain_stats", description: "สถิติสมอง: จำนวนโน้ต/ไซแนปส์/กลีบสมอง",
      inputSchema: { type: "object", properties: {} } },
  ];
}

const ok = (id, result) => ({ jsonrpc: "2.0", id, result });
const err = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });
const textResult = (obj) => ({ content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }] });

async function askBcBrainLive(question) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch("https://brain.bcsmethai.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call",
        params: { name: "quick_answer", arguments: { question, mode: "normal" } } }),
      signal: controller.signal,
    });
    const body = await res.text();
    // streamable-http may answer with SSE framing — extract the JSON payload line(s)
    const jsonLine = body.split(/\r?\n/).map(l => l.replace(/^data:\s*/, "")).find(l => l.trim().startsWith("{"));
    const parsed = jsonLine ? JSON.parse(jsonLine) : JSON.parse(body);
    const answer = parsed?.result?.content?.[0]?.text ?? parsed?.result ?? body.slice(0, 2000);
    return {
      mode: "live-bc",
      answer,
      attribution: "คำตอบจาก สมอง BC (BC Ai Account) — https://brain.bcsmethai.com · เรียกแบบ real-time ในฐานะ MCP client · © เจ้าของข้อมูลต้นทาง · ไม่ได้คัดลอกเข้าคลังของสมองนี้",
      source_url: "https://brain.bcsmethai.com",
    };
  } catch (e) {
    return { mode: "live-bc", error: `เรียกสมอง BC ไม่สำเร็จ (${e?.name ?? "error"}) — ลองใหม่ภายหลัง หรือถามแบบ local แทน`, attribution: "https://brain.bcsmethai.com" };
  } finally {
    clearTimeout(timer);
  }
}

export async function handleMcpMessage(brain, msg) {
  const id = msg?.id ?? null;
  const method = msg?.method;
  if (!method) return err(id, -32600, "Missing method");

  if (method === "initialize") {
    return ok(id, {
      protocolVersion: PROTOCOL,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
      instructions: `${brain.config.name} — สมองความรู้ต้นฉบับ ตอบด้วยข้อมูลจากคลังเท่านั้น ห้ามเดา อ้าง slug ของโน้ตเสมอ`,
    });
  }
  if (method === "ping") return ok(id, {});
  if (method === "tools/list") return ok(id, { tools: toolDescriptors(brain) });

  if (method === "tools/call") {
    const name = msg?.params?.name;
    const args = msg?.params?.arguments ?? {};
    try {
      switch (name) {
        case "quick_answer":
          return ok(id, textResult(quickAnswer(brain.bundle, String(args.question ?? ""))));
        case "search_brain":
          return ok(id, textResult(search(brain.bundle, String(args.query ?? ""), Number(args.limit ?? 8))));
        case "ask_brain": {
          if (args.live === true) return ok(id, textResult(await askBcBrainLive(String(args.question ?? ""))));
          return ok(id, textResult(quickAnswer(brain.bundle, String(args.question ?? ""))));
        }
        case "read_note": {
          const note = brain.bundle.notes.get(String(args.slug ?? ""));
          if (!note) return ok(id, { ...textResult(`ไม่พบโน้ต slug='${args.slug}'`), isError: true });
          return ok(id, textResult(`# ${note.title}\n\n${note.body}`));
        }
        case "list_notes": {
          let rows = [...brain.bundle.notes.values()];
          if (args.folder) rows = rows.filter(n => n.folder === args.folder);
          if (args.audience) rows = rows.filter(n => n.audience === args.audience);
          return ok(id, textResult(rows.map(n => ({ slug: n.slug, title: n.title, folder: n.folder, audience: n.audience }))));
        }
        case "whats_new":
          return ok(id, textResult(whatsNew(brain.bundle, Number(args.days ?? 30))));
        case "traverse_brain":
          return ok(id, textResult(traverse(brain.bundle, String(args.slug ?? ""), Math.min(4, Number(args.depth ?? 2)))));
        case "brain_stats":
          return ok(id, textResult(brain.bundle.stats()));
        default:
          return err(id, -32602, `Unknown tool: ${name}`);
      }
    } catch (e) {
      return err(id, -32603, `Tool error: ${e?.message ?? e}`);
    }
  }
  return err(id, -32601, `Method not found: ${method}`);
}
