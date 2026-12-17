import { render } from "pele";

// Only the rendered HTML changes. The .md pages keep the original fences.
export const diagrams = {
  name: "pele",
  code(node, { data }) {
    if (node.lang !== "mermaid") return;
    data.diagramCount = (data.diagramCount ?? 0) + 1;
    const id = "diagram-" + data.diagramCount + "-";
    const { svg } = render(node.value, {
      idPrefix: id,
      fontFamily: "Inter",
      fontFamilyMono: "JetBrains Mono",
      fontSize: 15,
      maxWidth: 600,
      padding: 12,
      links: false,
      images: false,
    });
    return { type: "html", value: `<figure class="diagram" data-prefix="${id}">${svg}</figure>` };
  },
};
