// core/frontmatter.mjs — minimal, safe YAML-frontmatter subset parser (zero dependencies)
// Supports: scalar values, inline lists [a, b], and block lists ("- item" lines).
// Thai text, quotes and "file:line" inside list items are all preserved.

export function parseNote(raw) {
  const m = String(raw).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: String(raw) };
  return { meta: parseYamlSubset(m[1]), body: m[2] };
}

function parseYamlSubset(src) {
  const obj = {};
  const lines = src.split(/\r?\n/);
  let curKey = null;
  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, "");
    if (!line.trim()) continue;
    const li = line.match(/^\s*-\s+(.*)$/);
    if (li && curKey) {
      const v = unquote(li[1].trim());
      if (!Array.isArray(obj[curKey])) obj[curKey] = [];
      obj[curKey].push(v);
      continue;
    }
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (kv) {
      const key = kv[1];
      const rest = kv[2].trim();
      if (rest === "") { curKey = key; obj[key] = []; continue; }
      curKey = null;
      obj[key] = parseScalar(rest);
      continue;
    }
    // continuation lines (rare) are ignored on purpose
  }
  return obj;
}

function parseScalar(s) {
  if (s.startsWith("[") && s.endsWith("]")) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map((x) => unquote(x.trim())).filter(Boolean);
  }
  return unquote(s);
}

function unquote(s) {
  return s.replace(/^['"]|['"]$/g, "");
}

export function asList(v) {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}
