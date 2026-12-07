---
title: GitHub multi-brain และการเพิ่มสมอง
audience: both
tags: [GitHub, multi-brain, สมอง]
aliases: [multi brain repo, เพิ่มสมองใหม่]
updated: 2026-12-07
---

# GitHub multi-brain และการเพิ่มสมอง

repo ProAke/multi-brain เชื่อมอยู่ในบัญชี GitHub ProAke เป็น private JavaScript zero-dependency Node 18+ [[part_of::ops/backoffice]] วางโฟลเดอร์ใหม่ใน brains/ แล้วออนไลน์ทันที ไม่ต้องแก้แกนกลาง [[documents::dev/graph]]

## โครงสร้าง
- brain.config.mjs กำหนด id ชื่อ กลีบ Relations [[documents::root/index]]
- vault/<กลีบ>/*.md คือโน้ตความรู้ [[relates_to::govern/charter]]
- core/ เป็น Brain Core ใช้ร่วมกัน [[relates_to::dev/graph]]
- scripts/test.mjs gate G1-G9 [[verifies::shield/truth]]
- scripts/sync.mjs rebuild ทุกวัน [[automates::ops/backoffice]]

## สมองที่มี
- diamond สมองเพชร [[relates_to::shield/secrets]]
- wissy สมองพี่วิชชี่ [[part_of::root/index]]

## วิธีเรียก
/?brain=<id> /api/*?brain=<id> /mcp?brain=<id> [[uses::ops/backoffice]] ได้คำสั่งจากพี่เอกวันจันทร์ที่ 7 ธันวาคม 2569 [[approves::shield/secrets]] งานนี้เชื่อมกับ [[tracks::client/zynernova]] และ [[budgets::finance/cost]]
