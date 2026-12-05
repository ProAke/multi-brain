---
title: สถาปัตยกรรมสมองเพชร (Brain Core + Domain Pack)
audience: dev
tags: [dev, architecture, brain-core]
aliases:
  - diamond brain architecture
  - สถาปัตยกรรมสมองเพชร
  - brain core คืออะไร
updated: 2026-11-27
sources:
  - สมองเพชร (ต้นฉบับ) — เอกสารออกแบบภายใน; ดู BRAIN-CORE-BLUEPRINT.md ในโปรเจกต์
---

# สถาปัตยกรรมสมองเพชร

ออกแบบตามพิมพ์เขียว **Brain Core**: แกนกลางไม่รู้จักโดเมน, โดเมนเข้ามาทาง config + note source adapter

## ชั้น (Layer)
```
L5 Domain Shell   → brains/diamond/ (config + vault + หน้า Home)
L4 Client UI      → public/ (3D canvas, reader /n/*)   [zero-dependency]
L3 Surface        → core/mcp.mjs (JSON-RPC 2.0) + REST /api/* + SSE /mcp/events
L2 Retrieval      → core/vault.mjs (weighted BM25-ish + alias boost, RRF-ready)
L1 Vault          → frontmatter (core/frontmatter.mjs) + `rel::slug` synapses
L0 Sync           → scripts/sync.mjs (rebuild ดัชนีรายวัน, atomic bundle swap)
```

## Multi-Brain Registry
`core/multibrain.mjs` สแกน `brains/*/brain.config.mjs` อัตโนมัติ — เพิ่มสมองใหม่ = เพิ่มโฟลเดอร์ ไม่ต้องแก้แกนกลาง:
```
brains/<id>/brain.config.mjs   # lobes, relations, accent, credit
brains/<id>/vault/**/*.md      # โน้ต (frontmatter + wikilinks)
```
ทุกสมองเสิร์ฟที่ `/?brain=<id>`, `/api/*?brain=<id>`, `/mcp?brain=<id>` โดย default = สมองแรกที่พบ (diamond)

## ทำไม Zero-Dependency
รันได้บน Node ≥ 18 ไม่ต้อง `npm install`, deploy ง่าย, audit surface เล็ก — เหมาะกับโฮสต์ขนาดเล็ก/เครื่องเดียว (ดู [[follows::dev/mcp-tools]] และ docs/DEPLOY.md)

## ความต่างจากต้นฉบับ BC Ai Account (bcsmethai.com)
- เอา**แนวคิด** (3D GraphRAG, hybrid retrieval, MCP, gates) มาใช้ — ไม่ได้คัดลอกคลังความรู้ของเขา
- retrieval: ใช้ weighted BM25 + alias boost (ยังไม่มี 256-dim dense vectors/section BM25 — เป็นจุดอัปเกรดถัดไป)
- sidecar: zero-dep Node แทน Go compiled binary
- คอนเทนต์: 100% ต้นฉบับของสมองเพชร

อ่านต่อ: [[follows::dev/mcp-tools]] · [[follows::auto/mcp-connect]]
