import {
  amounts,
  calls,
  models,
  projects,
  results,
  sampleFlow,
  sessionCosts,
} from "./demo-data.mjs";

export const tools = [
  { value: "claude-code", label: "Claude Code", icon: "claude" },
  { value: "codex", label: "Codex", icon: "codex" },
  { value: "copilot", label: "Copilot", icon: "copilot" },
  { value: "gemini", label: "Antigravity", icon: "gemini" },
  { value: "cursor", label: "Grok Build", icon: "grok" },
] as const;

export const money = (value: number) => "$" + value.toFixed(2);
export const count = (n: number) => n.toLocaleString("en-US");

export function summarizeWeek(values = amounts, today?: string) {
  const { data: { rows } } = sampleFlow(tools, values, today);
  function summarize(group: typeof rows) {
    const daily = values.map(() => 0);
    let spend = 0,
      tokens = 0,
      calls = 0;
    for (const row of group) {
      daily[row.bucket] += row.spend;
      spend += row.spend;
      tokens += row.tokens;
      calls += row.calls;
    }
    return { daily, spend, calls, tokens };
  }

  const week = summarize(rows);
  const days = values.map((_, i) => summarize(rows.filter((r) => r.bucket === i)));
  const breakdown = projects
    .map((name, i) => {
      const subset = rows.filter((r) => r.ids[0] === i);
      return {
        name,
        ...summarize(subset),
        byTool: tools.map((tool, j) => {
          const cells = subset.filter((r) => r.ids[1] === projects.length + j);
          return {
            name: tool.label,
            ...summarize(cells),
            models: models
              .map((model, k) => ({
                name: model,
                ...summarize(cells.filter((r) => r.ids[2] === projects.length + tools.length + k)),
              }))
              .filter((m) => m.spend > 0),
          };
        }),
      };
    })
    .sort((a, b) => b.spend - a.spend);
  return { week, days, breakdown, total: week.spend };
}

export const conversations = results.map(([project, tool, prompt, reply], i) => {
  const t = tools.find((t) => t.value === tool)!;
  const entries =
    i === 0
      ? calls
      : [
          {
            ...calls[0],
            model: models[tools.indexOf(t)],
            prompt,
            cost: sessionCosts[i],
            input_tokens: 1800 + 433 * i,
            output_tokens: 860 + 110 * i,
            cache_read: 4960 + 350 * i,
            bash_commands: [] as string[],
          },
        ];
  return {
    project,
    tool: t,
    prompt,
    reply,
    entries,
    cost: sessionCosts[i],
    initial: i === 0 ? 3 : 0,
  };
});

// Cubic segments meet each measured point with a horizontal tangent.
export function ridge(series: number[], width: number, height: number, padding = 0) {
  const gap = (width - 2 * padding) / (series.length - 1);
  const max = Math.max(...series, 0.001);
  const y = (i: number) => Math.round(height * (1 - series[i] / max));
  let d = "M0 " + height + " Q" + padding / 2 + " " + y(0) + " " + padding + " " + y(0);
  for (let i = 1; i < series.length; i++) {
    const x = padding + gap * i;
    d +=
      " C" +
      (x - gap / 2) +
      " " +
      y(i - 1) +
      " " +
      (x - gap / 2) +
      " " +
      y(i) +
      " " +
      x +
      " " +
      y(i);
  }
  return d + " Q" + (width - padding / 2) + " " + y(series.length - 1) + " " + width + " " + height;
}

// Each thread fans out as it approaches the dial, including horizontal paths.
export function branch(y: number, spread: number) {
  const end = 150 + (y - 150) * 0.57 + spread;
  return `M6 ${y} C67 ${y + spread * 0.14},83 ${end},161 ${end}`;
}
