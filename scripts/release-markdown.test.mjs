import assert from "node:assert/strict";
import test from "node:test";
import { renderReleaseBody } from "../src/lib/release-markdown.mjs";

test("release tables render with headers, alignment and inline formatting", () => {
  const html = renderReleaseBody(
    "Prices\n\n| Model | Cost |\r\n| --- | ---: |\r\n| `a\\|b` | **$4** |\r\n| <b> |\r\n\r\nAfter",
  );
  assert.equal(
    html,
    '<p>Prices</p>\n<table><thead><tr><th>Model</th><th style="text-align: right">Cost</th></tr></thead>' +
      '<tbody><tr><td><code>a|b</code></td><td style="text-align: right"><strong>$4</strong></td></tr>' +
      '<tr><td>&lt;b&gt;</td><td style="text-align: right"></td></tr></tbody></table>\n<p>After</p>',
  );
});

test("pipes outside a table stay as text", () => {
  assert.equal(renderReleaseBody("a | b\nc | d"), "<p>a | b</p>\n<p>c | d</p>");
  assert.equal(renderReleaseBody("```\n| a |\n| - |\n```"), "<pre><code>| a |\n| - |</code></pre>");
});
