// brains/diamond/brain.config.mjs — Domain Pack config: สมองเพชร (Diamond Brain)
// เนื้อหาต้นฉบับทั้งหมดเขียนโดยทีมสมองเพชร — ไม่ใช่สำเนาของคลังใดๆ
export default {
  id: "diamond",
  name: "สมองเพชร",
  title: "สมองเพชร — แมคกายเวอร์ ยอดAi",
  description: "คลังความรู้ต้นฉบับ: ใช้ AI แบบแมคกายเวอร์ — เก่ง เร็ว ปลอดภัย ทำได้จริงในชีวิตและธุรกิจร้านค้า",
  accent: "#7dd3fc",
  // เครดิตสถาปัตยกรรม: แนวคิด 3D GraphRAG + MCP อ้างอิงจาก BC Ai Account (brain.bcsmethai.com)
  credit: "Brain Core architecture © inspired by BC Ai Account (bcsmethai.com) — เนื้อหาในคลังนี้เป็นต้นฉบับของสมองเพชร",
  audienceLabels: { user: "ผู้ใช้ทั่วไป", dev: "นักพัฒนา" },
  lobes: {
    root:    { label: "แกนกลางสมองเพชร", color: "#ffffff", audience: "both" },
    yotai:   { label: "ยอดเอไอ (Yot-AI) — เทคนิค AI แก่นๆ", color: "#38bdf8", audience: "user" },
    macgyver:{ label: "ฝีมือแมคกายเวอร์ — แก้ปัญหาด้วยสิ่งที่มี", color: "#fbbf24", audience: "user" },
    shield:  { label: "เกราะเพชร — ใช้ AI อย่างปลอดภัย", color: "#fb7185", audience: "user" },
    auto:    { label: "สมองอัตโนมัติ — เวิร์กโฟลว์และเอเจนต์", color: "#34d399", audience: "user" },
    dev:     { label: "ห้องเครื่อง (Dev)", color: "#a78bfa", audience: "dev" },
  },
  relations: {
    follows: "อ่านต่อ",
    part_of: "เป็นส่วนหนึ่งของ",
    uses: "ใช้ร่วมกับ",
    protects: "ป้องกัน",
    automates: "ทำให้อัตโนมัติ",
    verifies: "ตรวจสอบ",
    relates_to: "เกี่ยวข้องกับ",
  },
};
