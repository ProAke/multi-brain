---
title: เชื่อม AI กับเครื่องมือผ่าน MCP — Model Context Protocol ฉบับใช้งานจริง
audience: user
tags: [auto, mcp, protocol]
aliases:
  - mcp คืออะไร
  - model context protocol
  - เชื่อม ai กับแอพอื่น
  - ai ต่อฐานข้อมูลยังไง
  - เปิดให้ ai ใช้เครื่องมือเรา
  - mcp server คืออะไร
updated: 2026-11-27
sources:
  - สมองเพชร (ต้นฉบับ) — อธิบายเชิงหลักการจากสเปกสาธารณะของ MCP
---

# MCP คืออะไร ใช้ยังไง

**Model Context Protocol (MCP)** คือ "มาตรฐานปลั๊ก" ให้ AI client (เช่น แชท, IDE, agent) เรียกใช้ **เครื่องมือและข้อมูล** ของคุณผ่านอินเทอร์เฟซเดียว แทนที่จะต่อแบบเฉพาะกิจทีละแอป

## ชิ้นส่วน 3 ชิ้น
1. **MCP Server** — โปรแกรมเล็กๆ ที่เปิดเผย "เครื่องมือ" (tools) เช่น `search_products`, `read_note`, `create_order` — เซิร์ฟเวอร์เป็นคนกำหนดว่าทำอะไรได้บ้าง
2. **MCP Client** — ตัว AI ที่คุณใช้ (แอปแชท/IDE/agent) ทำหน้าที่เรียก tools ตามที่ผู้ใช้/โมเดลตัดสินใจ
3. **Schema** — นิยามชื่อ tool + input/output ชัดเจน ทำให้โมเดลเรียกถูกและระบบตรวจสอบได้

## ทำไมสำคัญ
- **ครั้งเดียวจบ** — เขียน MCP server ครั้งเดียว ใช้ได้กับหลาย client
- **คุมสิทธิ์ได้** — server เลือกเปิดเฉพาะ tool ที่ปลอดภัย (อ่านอย่างเดียว, rate limit, auth)
- **ข้อมูลไม่ต้องก๊อป** — AI ดึงข้อมูลสดจากแหล่งจริงผ่าน tool แทนการฝังใน prompt

## หลักปฏิบัติ
1. เริ่มจาก tool **อ่านอย่างเดียว** (`search`, `get`, `list`)
2. ใส่ **validation + rate limit + auth** ทุก tool
3. ห้าม tool ที่ทำลายข้อมูลโดยไม่มีขั้นยืนยัน ([[protects::shield/prompt-injection]])
4. health endpoint + log ทุก call
5. ทดสอบด้วย client จริง 10 คำถามก่อนเปิดให้คนอื่น

## สมองนี้เป็น MCP Server ด้วย
สมองเพชรเปิด MCP endpoint (`/mcp`) ให้ client ภายนอกเรียกใช้คลังความรู้ได้ — ดูวิธีเรียกที่ [[follows::dev/mcp-tools]]

อ่านต่อ: [[follows::auto/ai-workflow]] · [[follows::dev/mcp-tools]] · [[follows::dev/architecture]]
