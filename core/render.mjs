// core/render.mjs — tiny, safe Markdown → HTML for the note reader (\u003cn\u003e)
// Strategy: escape everything first, then re-introduce a whitelist of tags.

export function renderMarkdown(md, { noteHref = (slug) => `/n/${slug}` } = {}) {
  let s = String(md);
  s = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // fenced code blocks
  const codes = [];
  s = s.replace(/```([\s\S]*?)```/g, (_, code) => {
    codes.push(`<pre><code>${code.replace(/^\n/, "")}</code></pre>`);
    return `\u0000CODE${codes.length - 1}\u0000`;
  });

  // wikilinks [[rel::slug]] / [[slug]]
  s = s.replace(/\[\[([A-Za-z_][\w-]*)::([A-Za-z0-9\-/]+)\]\]/g, (_, rel, slug) =>
    `<a class="wikilink" data-rel="${rel}" href="${noteHref(slug)}">${slug}</a>`);
  s = s.replace(/\[\[([A-Za-z0-9\-/]+)\]\]/g, (_, slug) =>
    `<a class="wikilink" href="${noteHref(slug)}">${slug}</a>`);

  // headings
  s = s.replace(/^####\s+(.*)$/gm, "<h4>$1</h4>");
  s = s.replace(/^###\s+(.*)$/gm, "<h3>$1</h3>");
  s = s.replace(/^##\s+(.*)$/gm, "<h2>$1</h2>");
  s = s.replace(/^#\s+(.*)$/gm, "<h1>$1</h1>");

  // bold / inline code
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>");

  // external links [text](https://...)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    '<a href="$2" rel="noopener noreferrer" target="_blank">$1</a>');

  // lists
  s = s.replace(/((?:^|\n)(?:-\s+.*(?:\n|$))+)/g, (block) => {
    const items = block.trim().split(/\n/).map((l) => l.replace(/^-\s+/, "").trim()).filter(Boolean);
    return "\n<ul>" + items.map((i) => `<li>${i}</li>`).join("") + "</ul>\n";
  });

  // paragraphs
  const blocks = s.split(/\n{2,}/).map((b) => {
    const t = b.trim();
    if (!t) return "";
    if (/^<(h\d|ul|pre|blockquote)/.test(t) || t.startsWith("\u0000CODE")) return t;
    if (/^&gt;/.test(t)) return `<blockquote>${t.replace(/^&gt;\s?/gm, "")}</blockquote>`;
    return `<p>${t.replace(/\n/g, "<br>")}</p>`;
  });
  s = blocks.join("\n");

  // restore code blocks
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codes[Number(i)]);
  return s;
}

export function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
