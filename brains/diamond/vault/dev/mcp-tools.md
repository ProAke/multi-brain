---
title: MCP Tools ของสมองเพชร — อ้างอิงสำหรับนักพัฒนา
audience: dev
tags: [dev, mcp, api]
aliases:
  - diamond brain mcp tools
  - เรียก mcp สมองเพชร
  - /mcp endpoint
updated: 2026-11-27
sources:
  - สมองเพชร (ต้นฉบับ)
---

# MCP Tools ของสมองเพชร

**Endpoint:** `POST /mcp` (JSON-RPC 2.0, header `Accept: application/json`) — เลือกสมองด้วย `?brain=<id>` (default: `diamond`)

## Tools (8)
| Tool | Arguments | ผลลัพธ์ |
|---|---|---|
| `quick_answer` | `question: string` | คำตอบสั้น + confidence + โน้ตอ้างอิง |
| `search_brain` | `query: string, limit?: number` | hits: slug/title/snippet/score |
| `ask_brain` | `question: string, live?: boolean` | local = เหมือน quick_answer · `live:true` = ถาม สมอง BC (public, real-time, พร้อมเครดิต) |
| `read_note` | `slug: string` | เนื้อหาโน้ตเต็ม (Markdown) |
| `list_notes` | `folder?, audience?` | รายชื่อโน้ต |
| `whats_new` | `days?: number` | โน้ตที่อัปเดตล่าสุด |
| `traverse_brain` | `slug: string, depth?: number` | เส้นทางกราฟไซแนปส์ (BFS ≤ 4) |
| `brain_stats` | `{}` | จำนวนโน้ต/ไซแนปส์/กลีบ |

## ตัวอย่างเรียก
```bash
curl -sS https://mb.uarea.in/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"quick_answer","arguments":{"question":"prompt ไม่เก่งทำไง"}}}'
```

## REST คู่ขนาน (อ่านอย่างเดียว)
`GET /api/health` · `/api/brains` · `/api/stats` · `/api/graph` · `/api/search?q=` · `/api/quick-answer?q=` · `/api/whats-new?days=` · `/api/traverse?slug=&depth=` · `/api/note/<slug>?format=json|md|html`

## กติกา
- Rate limit 180 req/min/IP, body ≤ 64 KB
- `live:true` เป็น opt-in ต่อคำถาม ไม่ cache ลงคลัง และแนบ credit เสมอ
- โน้ตทุกใบดึงไปใช้ได้: หน้า reader `/n/<slug>`, raw md, JSON

อ่านต่อ: [[follows::dev/architecture]] · [[follows::auto/mcp-connect]]
