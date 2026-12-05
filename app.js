// app.js — entry สำหรับ Plesk/Passenger (Node.js)
// Plesk (Phusion Passenger) โหลดไฟล์นี้ด้วย CJS require — จึงใช้ dynamic import
// เพื่อเปิด bin/serve.mjs (ESM + top-level await) แทน
// เซิร์ฟเวอร์อ่านค่า PORT จาก environment ของ Passenger อัตโนมัติ (fallback 3970)
import("./bin/serve.mjs").catch((err) => {
  console.error("[diamond-brain] failed to start:", err);
  process.exit(1);
});
