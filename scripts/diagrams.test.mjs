import assert from "node:assert/strict";
import test from "node:test";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { diagrams } from "./diagrams.mjs";

test("Pele renders themeable diagrams with independent IDs and preserves code blocks", async () => {
  const processor = await createSatteriMarkdownProcessor({ mdastPlugins: [diagrams] });
  const source = [
    "```mermaid",
    "flowchart LR",
    "A --> B",
    "```",
    "```mermaid",
    "sequenceDiagram",
    "A->>B: Hello",
    "```",
    "```text",
    "ordinary code",
    "```",
  ].join("\n");
  const { code: html } = await processor.render(source);
  assert.match(html, /class="pele pele-flowchart"/);
  assert.match(html, /class="pele pele-sequence/);
  assert.equal(html.match(/--pele-fg/g)?.length >= 2, true);
  assert.match(html, /data-prefix="diagram-1-"/);
  assert.match(html, /data-prefix="diagram-2-"/);
  assert.match(html, /ordinary code/);
});
