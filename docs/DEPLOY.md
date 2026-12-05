# SOP Deploy สมองเพชร → mb.uarea.in

> หลักการ: **ซ่อน origin IP ด้วย CDN/proxy แบบมาตรฐานอุตสาหกรรม** (ไม่ใช่การหลบการตรวจจับของเจ้าของเนื้อหาใด — สมองเพชรมีแต่เนื้อหาต้นฉบับของตัวเอง)

## 1) สถาปัตยกรรมความปลอดภัยที่ถูกต้อง

```
Internet → Cloudflare (proxy, Full-Strict TLS) → Origin (mb-origin) :443 Caddy → 127.0.0.1:3970 Node
```

- **DNS**: A/AAAA record ของ `mb.uarea.in` ชี้ไป origin แต่เปิด **Proxied (สีส้ม)** → สาธารณะเห็นเฉพาะ IP ของ Cloudflare ไม่เห็น IP จริงของเรา
- **TLS**: Cloudflare SSL/TLS mode = **Full (strict)**; origin ใช้ cert จริง (Caddy `tls internal` หรือ Let's Encrypt ผ่าน DNS-01)
- **Firewall ที่ origin**: อนุญาต 80/443 **เฉพาะช่วง IP ของ Cloudflare** เท่านั้น (โหลดรายการล่าสุดจาก `https://www.cloudflare.com/ips/`) + SSH เฉพาะ IP ของแอดมิน/VPN + **ปิด password auth** ใช้ key เท่านั้น
- **Node**: bind `127.0.0.1:3970` เท่านั้น (ดู `deploy/diamond-brain.service`) — ตรงๆ จากอินเทอร์เน็ตเข้าไม่ได้เลย
- ห้ามใส่ IP จริงใน DNS public record, ห้ามแชร์ IP ในที่สาธารณะ, หมุน log (Caddy snippet แนบไว้แล้ว)

## 2) ขั้นตอน deploy (Ubuntu 22.04+)

```bash
# ติดตั้ง Node 20+, Caddy, สร้าง user
sudo adduser --system --group diamondbrain
sudo mkdir -p /opt/diamond-brain && sudo chown diamondbrain:diamondbrain /opt/diamond-brain
# อัปโหลดโค้ด (git clone จาก private repo ของคุณ หรือ rsync)
sudo -u diamondbrain git clone <your-private-repo> /opt/diamond-brain
cd /opt/diamond-brain
sudo -u diamondbrain node scripts/test.mjs          # ต้องผ่านทุก gate ก่อน
sudo cp deploy/diamond-brain.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now diamond-brain
# Caddy
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile && sudo systemctl reload caddy
curl -fsS https://mb.uarea.in/api/health
```

## 3) อัปเดตทุกวัน (daily)

```cron
# /etc/cron.d/diamond-brain — rebuild ดัชนี 06:30 ทุกวัน
30 6 * * * diamondbrain cd /opt/diamond-brain && /usr/bin/node scripts/sync.mjs >> /opt/diamond-brain/data/sync.log 2>&1
# ตัวเลือก: เช็ด whats_new จาก public MCP ของ BC Ai Account (client-only, ไม่สำเนาเข้าคลัง)
45 6 * * * diamondbrain cd /opt/diamond-brain && /usr/bin/node scripts/sync.mjs --live >> /opt/diamond-brain/data/sync.log 2>&1
```

หมายเหตุ: `--live` เรียก endpoint สาธารณะในฐานะ client เท่านั้น ผลลัพธ์ถูก cache ใต้ `data/bcbrain-live-cache.json` **พร้อม attribution** และไม่ถูกนำเข้า vault ของสมองเพชร

## 4) Checklist หลัง deploy

- [ ] `https://mb.uarea.in/api/health` → `{"ok":true,...}`
- [ ] `https://mb.uarea.in/api/brains` → รายชื่อสมอง ไม่มีข้อมูลลับ
- [ ] หน้าแรกโหลด + 3D หมุนได้ + ค้นหาแล้วเจอโน้ต
- [ ] MCP: `tools/list` คืน 8 tools; `quick_answer` ตอบพร้อมอ้างอิง slug
- [ ] `nmap`/external scan จากอินเทอร์เน็ตเห็นเฉพาะ 80/443 (Cloudflare) — origin IP ไม่ถูกเปิดเผย
- [ ] `node scripts/test.mjs` ผ่านทุก gate (รวม secret scan)

## 5) เพิ่มสมองใหม่ (Multi-Brain)

```bash
cp -r brains/diamond brains/<id>
# แก้ brains/<id>/brain.config.mjs (id, name, lobes, relations, accent, credit)
# วางโน้ตของคุณเองใน brains/<id>/vault/*.md
node scripts/test.mjs && systemctl restart diamond-brain
# สมองใหม่ออนไลน์ที่ /?brain=<id>, /api/search?brain=<id>, /mcp?brain=<id>
```
