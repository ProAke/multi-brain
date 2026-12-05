// app.js — Diamond Brain frontend (zero dependencies)

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const QUICK = [
  "prompt ไม่เก่งทำไง",
  "ai ปลอดภัยไหม",
  "ตรวจคำตอบ ai ยังไง",
  "ร้านเล็กใช้ ai อะไรได้บ้าง",
  "pdpa กับ ai",
];

async function boot() {
  // quick-ask chips
  const qk = $("#quickAsk");
  for (const q of QUICK) {
    const b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.textContent = q;
    b.addEventListener("click", () => { $("#q").value = q; $("#searchForm").requestSubmit(); });
    qk.appendChild(b);
  }

  // stats
  try {
    const [s, brains] = await Promise.all([
      fetch("/api/stats").then(r => r.json()),
      fetch("/api/brains").then(r => r.json()),
    ]);
    $("#stNotes").textContent = s.notes;
    $("#stEdges").textContent = s.edges;
    $("#stLobes").textContent = Object.keys(s.lobes ?? {}).length;
    renderBrainCards(brains);
  } catch (e) { console.warn(e); }

  // graph + 3D
  try {
    const g = await fetch("/api/graph").then(r => r.json());
    renderLegend(g);
    startBrain3D(g);
  } catch (e) { console.warn("graph:", e); }

  // search
  $("#searchForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const q = $("#q").value.trim();
    if (!q) return;
    const box = $("#results");
    box.style.display = "block";
    box.innerHTML = `<p style="color:var(--dim)">กำลังถามสมอง…</p>`;
    try {
      const r = await fetch(`/api/search?q=${encodeURIComponent(q)}&limit=6`).then(r => r.json());
      if (!r.hits?.length) {
        box.innerHTML = `<div class="hit"><b>ไม่พบในคลังสมองนี้</b><div class="snip">ลองเปลี่ยนคำถาม เช่น ใช้คำภาษาพูด หรือดูรายชื่อโน้ตที่ <a href="/n">/n</a></div></div>`;
        return;
      }
      box.innerHTML = r.hits.map(h => `
        <a class="hit" href="/n/${h.slug}"><span class="score">score ${h.score}</span><b>${esc(h.title)}</b><div class="snip">${esc(h.snippet)}</div></a>`).join("");
    } catch (e) {
      box.innerHTML = `<div class="hit"><b>เชื่อมต่อไม่ได้</b><div class="snip">${esc(String(e))}</div></div>`;
    }
  });

  // copy MCP curl
  $("#copyMcp")?.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("#mcpCurl").innerText); $("#copyMcp").textContent = "คัดลอกแล้ว ✓"; }
    catch { $("#copyMcp").textContent = "คัดลอกไม่ได้"; }
    setTimeout(() => { $("#copyMcp").textContent = "คัดลอก"; }, 1600);
  });
}

function renderBrainCards(brains) {
  const box = $("#brainCards");
  if (!Array.isArray(brains) || !brains.length) return;
  box.innerHTML = brains.map(b => `
    <div class="card">
      <h3>💎 ${esc(b.name)}</h3>
      <p>${esc(b.description ?? "")}</p>
      <p style="margin-top:8px;font-size:12px;color:#5b82a0">${b.notes} โน้ต · ${b.edges} ไซแนปส์ · ${Object.keys(b.lobes ?? {}).length} กลีบ</p>
      <span class="tag">id: ${esc(b.id)}</span>
    </div>`).join("") + `
    <div class="card" style="border-style:dashed;opacity:.75">
      <h3>➕ สมองใหม่ของคุณ</h3>
      <p>คัดลอก <code>brains/diamond/</code> เป็น <code>brains/&lt;id&gt;/</code> → แก้ <code>brain.config.mjs</code> + วางโน้ตใน <code>vault/</code> → รีสตาร์ท ระบบโหลดให้อัตโนมัติ</p>
      <span class="tag">CREATE-BRAIN</span>
    </div>`;
}

function renderLegend(g) {
  const seen = new Map();
  for (const n of g.nodes) if (!seen.has(n.folder)) seen.set(n.folder, { label: n.lobe ?? n.folder, color: n.color ?? "#c9d1ff" });
  $("#legend").innerHTML = [...seen.values()].map(l => `<span class="lg"><span class="sw" style="background:${esc(l.color)}"></span>${esc(l.label)}</span>`).join("");
}

function esc(s) { return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

// ---------- 3D brain: Fibonacci-sphere layout + rotation on canvas 2D
function startBrain3D(g) {
  const canvas = $("#brainCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  function resize() {
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(320, r.width * dpr);
    canvas.height = Math.max(240, r.height * dpr);
  }
  resize();
  window.addEventListener("resize", resize);

  // deterministic Fibonacci sphere positions
  const N = g.nodes.length;
  const GA = Math.PI * (3 - Math.sqrt(5));
  const pos = g.nodes.map((_, i) => {
    const y = 1 - (i / Math.max(1, N - 1)) * 2;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const th = GA * i;
    return [Math.cos(th) * rad, y, Math.sin(th) * rad];
  });
  const idx = new Map(g.nodes.map((n, i) => [n.id, i]));
  const edges = g.links.map(l => [idx.get(l.source), idx.get(l.target)]).filter(([a, b]) => a != null && b != null);

  let rotY = 0.6, rotX = -0.35, dragging = false, lastX = 0, lastY = 0;
  canvas.addEventListener("pointerdown", e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * 0.008; rotX += (e.clientY - lastY) * 0.008;
    rotX = Math.max(-1.2, Math.min(1.2, rotX));
    lastX = e.clientX; lastY = e.clientY;
  });
  const stop = () => { dragging = false; };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);

  canvas.addEventListener("click", e => {
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * dpr, my = (e.clientY - rect.top) * dpr;
    const proj = projectAll(1);
    let best = null, bestD = 26 * dpr;
    proj.forEach((p, i) => {
      const d = Math.hypot(p.x - mx, p.y - my);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best != null) window.location.href = `/n/${g.nodes[best].id}`;
  });

  function projectAll(scale = 1) {
    const W = canvas.width, H = canvas.height;
    const R = Math.min(W, H) * 0.36 * scale;
    const cx = W / 2, cy = H / 2;
    const cosY = Math.cos(rotY), sinY = Math.sin(rotY), cosX = Math.cos(rotX), sinX = Math.sin(rotX);
    return pos.map(([x, y, z]) => {
      // rotate Y then X
      const x1 = x * cosY + z * sinY, z1 = -x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX, z2 = y * sinX + z1 * cosX;
      const persp = 1 / (1.9 - z2 * 0.72);
      return { x: cx + x1 * R * persp * 1.9, y: cy + y2 * R * persp * 1.9, z: z2, s: persp };
    });
  }

  function frame() {
    if (!dragging) rotY += 0.0038;
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // ambient glow sphere
    const grd = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.min(W, H) * 0.48);
    grd.addColorStop(0, "rgba(56,189,248,0.10)");
    grd.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    const proj = projectAll();

    // edges
    for (const [a, b] of edges) {
      const pa = proj[a], pb = proj[b];
      const depth = (pa.z + pb.z + 2) / 4;
      ctx.strokeStyle = `rgba(111,168,220,${0.10 + depth * 0.30})`;
      ctx.lineWidth = Math.max(0.6, (pa.s + pb.s) * 0.55);
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    }

    // nodes (far → near)
    proj.map((p, i) => [p, i]).sort((a, b) => a[0].z - b[0].z).forEach(([p, i]) => {
      const n = g.nodes[i];
      const r = (2.2 + Math.min(6, (n.degree ?? 0) * 0.9)) * p.s * dpr * 0.9 + 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2);
      ctx.fillStyle = hexA(n.color ?? "#7dd3fc", 0.10 + ((p.z + 1) / 2) * 0.12);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = hexA(n.color ?? "#7dd3fc", 0.55 + ((p.z + 1) / 2) * 0.45);
      ctx.shadowColor = n.color ?? "#7dd3fc";
      ctx.shadowBlur = 10 * p.s;
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    requestAnimationFrame(frame);
  }
  frame();
}

function hexA(hex, alpha) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return `rgba(125,211,252,${alpha})`;
  const int = parseInt(m[1], 16);
  return `rgba(${(int >> 16) & 255},${(int >> 8) & 255},${int & 255},${Math.max(0, Math.min(1, alpha))})`;
}

boot();
