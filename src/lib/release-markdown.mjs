/** @param {string} value */
function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** @param {string} value */
function renderInline(value) {
  /** @type {string[]} */
  const codeSpans = [];
  let marked = value.replace(/`([^`]+)`/g, (_, code) => {
    const index = codeSpans.push(`<code>${escapeHtml(code)}</code>`) - 1;
    return `@@CODE${index}@@`;
  });

  marked = escapeHtml(marked)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+|\/[^)]+|#[^)]+)\)/g, '<a href="$2">$1</a>');

  return marked.replace(/@@CODE(\d+)@@/g, (_, index) => codeSpans[Number(index)] ?? "");
}

/**
 * Split a table row on its unescaped pipes.
 * @param {string} line
 */
function splitRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replaceAll("\\|", "|"));
}

/**
 * Read the GitHub-style table starting at `start`, or return null if there isn't one.
 * @param {string[]} lines
 * @param {number} start
 */
function readTable(lines, start) {
  if (!lines[start].includes("|") || !lines[start + 1]?.includes("|")) return null;

  const header = splitRow(lines[start]);
  const delimiters = splitRow(lines[start + 1]);
  if (header.length !== delimiters.length || !delimiters.every((cell) => /^:?-+:?$/.test(cell))) return null;

  const styles = delimiters.map((cell) => {
    if (!cell.endsWith(":")) return "";
    return ` style="text-align: ${cell.startsWith(":") ? "center" : "right"}"`;
  });
  /** @param {string} tag @param {string[]} cells */
  const row = (tag, cells) =>
    `<tr>${styles.map((style, i) => `<${tag}${style}>${renderInline(cells[i] ?? "")}</${tag}>`).join("")}</tr>`;

  const rows = [];
  let end = start + 2;
  while (end < lines.length && lines[end].trim() && lines[end].includes("|")) {
    rows.push(row("td", splitRow(lines[end])));
    end += 1;
  }

  const body = rows.length ? `<tbody>${rows.join("")}</tbody>` : "";
  return { html: `<table><thead>${row("th", header)}</thead>${body}</table>`, end };
}

/** @param {string} markdown */
export function renderReleaseBody(markdown) {
  const lines = markdown.split(/\r?\n/);
  /** @type {string[]} */
  const html = [];
  let inList = false;
  let inCode = false;
  /** @type {string[]} */
  let codeLines = [];

  const closeList = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  };

  const closeCode = () => {
    if (inCode) {
      html.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      codeLines = [];
      inCode = false;
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith("```")) {
      if (inCode) {
        closeCode();
      } else {
        closeList();
        inCode = true;
        codeLines = [];
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    if (!line.trim()) {
      closeList();
      continue;
    }

    const table = readTable(lines, i);
    if (table) {
      closeList();
      html.push(table.html);
      i = table.end - 1;
      continue;
    }

    const h3 = line.match(/^###\s+(.+)$/);
    const h2 = line.match(/^##\s+(.+)$/);
    const h1 = line.match(/^#\s+(.+)$/);
    const li = line.match(/^-\s+(.+)$/);

    if (h3 || h2 || h1) closeList();
    if (h3) html.push(`<h3>${renderInline(h3[1])}</h3>`);
    else if (h2) html.push(`<h2>${renderInline(h2[1])}</h2>`);
    else if (h1) html.push(`<h1>${renderInline(h1[1])}</h1>`);
    else if (li) {
      if (!inList) {
        html.push("<ul>");
        inList = true;
      }
      html.push(`<li>${renderInline(li[1])}</li>`);
    } else {
      closeList();
      html.push(`<p>${renderInline(line)}</p>`);
    }
  }

  closeList();
  closeCode();

  return html.join("\n");
}
