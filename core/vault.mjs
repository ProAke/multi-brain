// core/vault.mjs — Brain Core: loader + hybrid retrieval + graph (zero dependencies)
// Same architecture as the Brain Core blueprint: Note model → BM25/IDF search →
// synapse graph → audience zones. Domain packs configure lobes/relations only.

import fs from "node:fs";
import path from "node:path";
import { parseNote, asList } from "./frontmatter.mjs";

// ---------- tokenizer: latin words + Thai bigrams (+ full Thai run for short runs)
export function tokenize(text) {
  const t = String(text).toLowerCase();
  const tokens = [];
  for (const m of t.matchAll(/[a-z0-9_]+/g)) tokens.push(m[0]);
  for (const m of t.matchAll(/[\u0E00-\u0E7F]+/g)) {
    const run = m[0];
    if (run.length <= 2) { tokens.push(run); continue; }
    for (let i = 0; i < run.length - 1; i++) tokens.push(run.slice(i, i + 2));
  }
  return tokens;
}

const WIKILINK_RE = /\[\[([A-Za-z_][\w-]*)::([A-Za-z0-9\-/]+)\]\]/g;
const PLAINLINK_RE = /\[\[([A-Za-z0-9\-/]+)\]\]/g;

export function loadBundle(vaultDir) {
  const files = walkMarkdown(vaultDir);
  const notes = new Map();
  for (const abs of files) {
    const slug = path.relative(vaultDir, abs).replace(/\\/g, "/").replace(/\.md$/i, "");
    const raw = fs.readFileSync(abs, "utf8");
    const { meta, body } = parseNote(raw);
    const folder = slug.split("/")[0];
    const links = [];
    for (const m of body.matchAll(WIKILINK_RE)) links.push({ rel: m[1], target: m[2] });
    for (const m of body.matchAll(PLAINLINK_RE)) links.push({ rel: "related", target: m[1] });
    const sections = splitSections(body);
    notes.set(slug, {
      slug, folder, file: abs,
      title: String(meta.title ?? slug),
      audience: String(meta.audience ?? "user"),
      tags: asList(meta.tags),
      aliases: asList(meta.aliases),
      sources: asList(meta.sources),
      updated: meta.updated ? String(meta.updated) : null,
      body, sections, links,
      raw,
    });
  }
  const idx = buildIndex(notes);
  const graph = buildGraph(notes);
  return {
    notes, index: idx, graph,
    version: Date.now(),
    vaultDir,
    stats() {
      const lobes = {};
      for (const n of notes.values()) lobes[n.folder] = (lobes[n.folder] ?? 0) + 1;
      return {
        notes: notes.size,
        edges: graph.links.length,
        lobes,
        audiences: [...new Set([...notes.values()].map(n => n.audience))],
      };
    },
  };
}

function walkMarkdown(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkMarkdown(abs));
    else if (/\.md$/i.test(entry.name)) out.push(abs);
  }
  return out.sort();
}

function splitSections(body) {
  const sections = [];
  let current = { heading: null, text: [] };
  for (const line of body.split(/\r?\n/)) {
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      if (current.heading !== null || current.text.join("\n").trim()) sections.push(current);
      current = { heading: h[2].trim(), text: [] };
    } else current.text.push(line);
  }
  if (current.heading !== null || current.text.join("\n").trim()) sections.push(current);
  return sections.map(s => ({ heading: s.heading, text: s.text.join("\n").trim() }));
}

// ---------- hybrid retrieval: weighted BM25-ish (title×3, alias×2.5, tag×2, body×1) + exact-alias boost
function buildIndex(notes) {
  const docs = new Map(); // slug -> { tf: Map, len, fieldText }
  const df = new Map();
  let totalLen = 0;
  for (const note of notes.values()) {
    const tf = new Map();
    let len = 0;
    const add = (tokens, weight) => {
      for (const t of tokens) {
        tf.set(t, (tf.get(t) ?? 0) + weight);
        len += weight;
      }
    };
    add(tokenize(note.title), 3);
    add(tokenize(note.aliases.join(" ")), 2.5);
    add(tokenize(note.tags.join(" ")), 2);
    add(tokenize(note.body), 1);
    docs.set(note.slug, { tf, len, note });
    totalLen += len;
    for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  }
  const N = docs.size || 1;
  const avgLen = totalLen / N || 1;
  return { docs, df, N, avgLen, k1: 1.35, b: 0.72 };
}

export function search(bundle, query, limit = 8) {
  const { docs, df, N, avgLen, k1, b } = bundle.index;
  const qTokens = tokenize(query);
  if (!qTokens.length) return [];
  const qTermSet = new Set(qTokens);
  const qNorm = String(query).toLowerCase().trim();
  const scores = new Map();
  for (const [slug, doc] of docs) {
    let score = 0;
    for (const t of qTermSet) {
      const tf = doc.tf.get(t);
      if (!tf) continue;
      const idf = Math.log(1 + (N - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
      score += idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * doc.len) / avgLen));
    }
    // exact alias / title containment boost — rewards conversational Thai queries
    const aliasHit = doc.note.aliases.some(a => {
      const aN = String(a).toLowerCase();
      return aN.includes(qNorm) || qNorm.includes(aN);
    });
    if (aliasHit) score += 6;
    else if (doc.note.title.toLowerCase().includes(qNorm) && qNorm.length >= 3) score += 4;
    if (score > 0.2) scores.set(slug, score);
  }
  return [...scores.entries()]
    .sort((a, b2) => b2[1] - a[1])
    .slice(0, Math.max(1, limit))
    .map(([slug, score]) => {
      const n = bundle.notes.get(slug);
      return {
        slug, title: n.title, folder: n.folder, audience: n.audience,
        score: Math.round(score * 1000) / 1000,
        snippet: snippet(n.body, qTermSet),
        sources: n.sources,
      };
    });
}

export function snippet(body, qTermSet, maxChars = 220) {
  const text = String(body)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\[\[([A-Za-z_][\w-]*)::([A-Za-z0-9\-/]+)\]\]/g, "$2")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= maxChars) return text;
  // try to center the window on the first query-term hit
  const lower = text.toLowerCase();
  let at = -1;
  for (const t of qTermSet) { const i = lower.indexOf(t); if (i >= 0 && (at < 0 || i < at)) at = i; }
  const start = Math.max(0, (at < 0 ? 0 : at) - 60);
  return (start > 0 ? "…" : "") + text.slice(start, start + maxChars) + (start + maxChars < text.length ? "…" : "");
}

// ---------- graph
function buildGraph(notes) {
  const nodes = [...notes.values()].map(n => ({
    id: n.slug, title: n.title, folder: n.folder, audience: n.audience,
  }));
  const links = [];
  for (const n of notes.values()) {
    for (const l of n.links) {
      if (notes.has(l.target)) links.push({ source: n.slug, target: l.target, rel: l.rel });
    }
  }
  // degree for sizing
  const deg = new Map();
  for (const l of links) { deg.set(l.source, (deg.get(l.source) ?? 0) + 1); deg.set(l.target, (deg.get(l.target) ?? 0) + 1); }
  for (const node of nodes) node.degree = deg.get(node.id) ?? 0;
  return { nodes, links };
}

export function traverse(bundle, startSlug, depth = 2, limit = 25) {
  const start = bundle.notes.get(startSlug);
  if (!start) return { start: startSlug, found: false, steps: [] };
  const seen = new Map([[startSlug, 0]]);
  const steps = [];
  let frontier = [startSlug];
  for (let d = 1; d <= depth && frontier.length; d++) {
    const next = [];
    for (const slug of frontier) {
      const note = bundle.notes.get(slug);
      for (const l of note.links) {
        if (seen.has(l.target)) continue;
        seen.set(l.target, d);
        const target = bundle.notes.get(l.target);
        steps.push({ depth: d, from: slug, rel: l.rel, to: l.target, title: target?.title ?? l.target });
        next.push(l.target);
        if (steps.length >= limit) return { start: startSlug, found: true, steps };
      }
    }
    frontier = next;
  }
  return { start: startSlug, found: true, steps };
}

export function whatsNew(bundle, days = 7, limit = 10) {
  const cutoff = Date.now() - days * 86400_000;
  const rows = [...bundle.notes.values()]
    .map(n => ({ slug: n.slug, title: n.title, updated: n.updated, ts: n.updated ? Date.parse(n.updated) : 0 }))
    .filter(r => Number.isFinite(r.ts) && r.ts >= cutoff)
    .sort((a, b) => b.ts - a.ts)
    .slice(0, limit);
  return rows;
}

export function tldr(note) {
  const stripLinks = (t) => t
    .replace(/\[\[([A-Za-z_][\w-]*)::([A-Za-z0-9\-/]+)\]\]/g, "$2")
    .replace(/\[\[([A-Za-z0-9\-/]+)\]\]/g, "$1");
  for (const s of note.sections) {
    const t = stripLinks(s.text.replace(/^>\s?/gm, "").trim());
    if (t && !t.startsWith("[") && t.length > 20) {
      return t.split("\n\n")[0].replace(/\s+/g, " ").slice(0, 500);
    }
  }
  return stripLinks(note.body).replace(/\s+/g, " ").trim().slice(0, 500);
}

export function quickAnswer(bundle, question) {
  const hits = search(bundle, question, 3);
  if (!hits.length) {
    return {
      text: "ไม่พบข้อมูลที่เกี่ยวข้องในสมองนี้ ลองถามด้วยคำอื่น หรือเติมโน้ตใหม่เข้าไป (ระบบไม่เดาคำตอบ)",
      confidence: "low", sources: [],
    };
  }
  const best = bundle.notes.get(hits[0].slug);
  const confidence = hits[0].score >= 6 ? "high" : hits[0].score >= 2.5 ? "medium" : "low";
  const text = `${tldr(best)}\n\n— อ้างอิง: 《${best.title}》 (/n/${best.slug})`;
  return {
    text, confidence,
    sources: hits.map(h => ({ slug: h.slug, title: h.title, score: h.score })),
  };
}
