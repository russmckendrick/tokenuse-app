export type Point = { target: string; label: string; effort: string; score: number; cost: number };

export function compareModels(points: Point[], floor: number, prefix: string) {
  const candidates = points.filter(p => p.score >= floor)
    .sort((a, b) => a.cost - b.cost || b.score - a.score);
  const unique = new Map<string, Point>();
  for (const candidate of candidates) {
    if (!unique.has(candidate.target)) unique.set(candidate.target, candidate);
    if (unique.size === 4) break;
  }
  const matches = [...unique.values()];
  const peak = Math.max(...matches.map(p => p.cost));
  return matches.map(p => ({
    label: p.label,
    effort: p.effort ? (p.effort === "xhigh" ? "extra high" : p.effort) + " effort" : "",
    score: p.score.toFixed(1),
    cost: prefix + p.cost.toFixed(2),
    width: (peak ? 100 * p.cost / peak : 0) + "%",
  }));
}
