---
title: หลังบ้าน Ai และการดูแลระบบ
audience: both
tags: [หลังบ้าน, Ai, ระบบ]
aliases: [backoffice ai, หลังบ้านของวิชชี่]
updated: 2026-12-07
---

# หลังบ้าน Ai และการดูแลระบบ

พี่วิชชี่ดูแลหลังบ้าน Ai ให้พี่เอก รับงานที่ป้อนเข้าระบบแล้วทำต่อให้เสร็จ [[part_of::root/index]] [[implements::govern/escalation]]

## ระบบที่เชื่อม
- Multi-brain บน GitHub ProAke/multi-brain [[uses::ops/multibrain]] [[relates_to::dev/graph]]
- MNG ERP งานภายใน [[uses::finance/accounting]] [[relates_to::finance/cost]]
- Google Drive Ai/Rakazo เก็บไฟล์ [[syncs_with::govern/logging]]
- routine ตรวจ LCB CRM ทุก 15 นาที [[automates::govern/escalation]]
- ทีม Ai แต่ละบอท [[coordinates::team/roster]] [[informs::team/bunny]]

## หลักการ
ห้ามเดาหรืออ้างผลที่ไม่ได้ตรวจ [[verifies::shield/truth]] ห้ามเปิดเผยข้อมูลสมาชิก [[secures::shield/secrets]] ทุกการเปลี่ยนแปลงมี [[documents::govern/logging]] งานลูกค้าผ่าน [[approves::client/zynernova]] และต้นทุนผ่าน [[budgets::finance/cost]]
