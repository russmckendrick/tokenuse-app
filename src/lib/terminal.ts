import type { summarizeWeek } from "./demo";

export function topPairs(breakdown: ReturnType<typeof summarizeWeek>["breakdown"], sort: "spend" | "calls") {
  return breakdown.flatMap(project => project.byTool.map(tool => ({ ...tool, project: project.name })))
    .filter(pair => pair.calls > 0)
    .sort((a, b) => b[sort] - a[sort])
    .slice(0, 5);
}
