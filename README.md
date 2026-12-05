# 💎 สมองเพชร — แมคกายเวอร์ ยอดAi (Diamond Brain)

> Multi-Brain knowledge platform สำหรับ `mb.uarea.in` · โครงสร้างตาม **Brain Core blueprint** (`/home/user/brain-core/BRAIN-CORE-BLUEPRINT.md`)

## สิ่งนี้คืออะไร

- **สมองเพชร**: คลังความรู้**ต้นฉบับ** — ใช้ AI แบบแมคกายเวอร์ (เก่ง เร็ว ปลอดภัย) สำหรับคนทำงานและ SME ไทย
- **Multi-Brain**: โครงสร้างพร้อมรับสมองใหม่อีกเรื่อยๆ — วางโฟลเดอร์ใหม่ใน `brains/` แล้วออนไลน์ทันที ไม่ต้องแก้แกนกลาง
- **Brain Core**: แกนกลาง (vault → hybrid retrieval → 3D graph → MCP/REST/SSE) ยกมาจากพิมพ์เขียว ปรับเป็น **zero-dependency Node** (≥18) — ไม่ต้อง `npm install`
- **สินทรัพย์ร่วม**: ทุกสมองใช้หน้า 3D/reader/MCP เดียวกัน, แยกเฉพาะ `brain.config.mjs` (กลีบสมอง/กฎ/เครดิต) + เนื้อหาโน้ต

## ✅ / ❌ ขอบเขตการใช้เนื้อหา (อ่านก่อน)

| ทำได้ | ไม่ทำ |
|---|---|
| ใช้แนวคิด/สถาปัตยกรรมแบบเดียวกับ BC Ai Account | คัดลอกคลังโน้ต/เนื้อหาของ brain.bcsmethai.com มาเก็บ |
| เรียก `https://brain.bcsmethai.com/mcp` แบบ real-time ในฐานะ **MCP client** (ทุกคำตอบแนบเครดิต) | ไล่ดึงโน้ตทั้งคลังมา mirror ซ่อนไว้ |
| ซ่อน **origin IP** ด้วย Cloudflare proxy (วิธีมาตรฐาน) | ปลอมแปลงแหล่งที่มา หรือทำให้เจ้าของเนื้อหาหาตัวไม่เจอ |

## รันใน 10 วินาที

```bash
cd diamond-brain
node scripts/test.mjs     # gate suite (ต้องผ่านทั้งหมด)
node bin/serve.mjs        # → http://0.0.0.0:3970  (PORT/HOST env ได้)
```

- หน้าแรก (3D + ถามตอบ): `/`
- คลังโน้ต: `/n` · รายโน้ต: `/n/<slug>`
- REST: `/api/health` `/api/brains` `/api/stats` `/api/graph` `/api/search?q=` `/api/quick-answer?q=` `/api/note/<slug>?format=json|md|html` `/api/whats-new` `/api/traverse`
- MCP: `POST /mcp` (JSON-RPC 2.0) — 8 tools (ดู `/n/dev/mcp-tools`)
- SSE: `GET /mcp/events` · อัปเดตทุกวัน: `node scripts/sync.mjs` (cron)

## Multi-Brain: เพิ่มสมองใหม่

```bash
cp -r brains/diamond brains/<id>
# แก้ brains/<id>/brain.config.mjs + brains/<id>/vault/*.md
node scripts/test.mjs && systemctl restart diamond-brain
```
ทุกสมองเข้าถึงได้ที่ `/?brain=<id>`, `/api/*?brain=<id>`, `/mcp?brain=<id>`

## Deploy จริง

ดู `docs/DEPLOY.md` — Cloudflare proxy (ซ่อน origin IP) + Caddy + systemd + cron รายวัน + checklist

## โครงสร้าง

```
diamond-brain/
├── bin/serve.mjs            # entry
├── core/                    # Brain Core (ไม่ผูกกับโดเมนไหน)
│   ├── frontmatter.mjs      #   YAML-subset parser (zero-dep)
│   ├── vault.mjs            #   loader · hybrid BM25+alias · graph · traverse
│   ├── mcp.mjs              #   JSON-RPC 2.0 MCP + live-BC client (opt-in, credited)
│   ├── multibrain.mjs       #   auto-discovery registry brains/*
│   ├── render.mjs           #   Markdown → safe HTML
│   └── server.mjs           #   HTTP: pages + REST + MCP + SSE + rate limit
├── brains/diamond/          # Domain Pack: สมองเพชร (คอนเทนต์ต้นฉบับ 16 โน้ต / 6 กลีบ)
├── public/                  # index.html + assets/app.js (3D canvas, vanilla JS)
├── scripts/sync.mjs         # daily rebuild (+ optional --live)
├── scripts/test.mjs         # gates G1–G9
├── deploy/                  # Caddyfile · systemd unit
├── docs/DEPLOY.md
└── data/                    # sync-meta.json (git-ignored)
```

## เครดิต

- สถาปัตยกรรม: Brain Core ออกแบบจากการวิเคราะห์ `bcbrain` / `marketbrain` ของ **BC Ai Account (ลุงจืด) — github.com/jaturapornchai**
- คลังความรู้ใน `brains/diamond/vault/`: **ต้นฉบับของทีมสมองเพชรทั้งหมด** (2026-11-27)
- เรียกสมอง BC สด: `ask_brain` ด้วย `live:true` หรือ `node scripts/sync.mjs --live` — คำตอบแนบ credit เสมอ ไม่คัดลอกเข้าคลัง
