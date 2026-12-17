// Synthetic desktop fixtures. These are the only data sources in the recorder.
import { calls, results, sampleFlow, sampleReplay, sessionCosts } from "./demo-data.mjs";
import copy from "./copy.json";
import samples from "./samples.json";
const tools = ["claude-code", "codex", "copilot", "gemini", "cursor"].map((value) => ({
  value,
  label: copy.tools[value.replace("-", "_")],
}));
const { data, sessions } = sampleFlow(tools);
export const snapshot = {
  source: "live",
  data_generation: 1,
  copy,
  usage: {
    sections: tools.slice(0, 3).map((t, i) => ({
      tool: t.label,
      usage: { calls: 192 },
      limits: [
        {
          tool: t.label,
          scope: "Weekly",
          window: "",
          used: [73, 51, 32][i],
          left: [27, 49, 68][i] + "% left",
          reset: "in " + (i + 2) + "d",
        },
      ],
    })),
  },
  tools,
  period: "week",
  periods: ["today", "week", "thirty-days", "month", "all-time"].map((value) => ({
    value,
    label: copy.periods[value.replace("-", "_")],
  })),
  tool: "all",
  project: { identity: null },
  currency: "USD",
  sort: "cost",
  sessions,
};
const totals = (k) => calls.reduce((s, c) => s + c[k], 0).toLocaleString();
export const session = {
  key: "codex:5-0",
  session_id: "demo",
  project: "northstar",
  tool: "Codex",
  date_range: "Dec 16, 2026 · 11:13 – 11:39",
  total_cost: "$7.07",
  total_calls: calls.length,
  total_input: totals("input_tokens"),
  total_output: totals("output_tokens"),
  total_cache_read: totals("cache_read"),
  calls,
  note: null,
};
const search = {
  query: "calendar",
  total_sessions: results.length,
  sessions: results.map(([project, tool, ...lines], i) => ({
    key: "demo" + i,
    project,
    tool,
    last_timestamp: "2026-12-" + (16 - i) + "T11:38:10Z",
    cost: sessionCosts[i],
    match_count: 2,
    matches: lines.map((line, j) => ({
      role: j ? "assistant" : "user",
      dedup_key: "test" + j,
      snippet: line.split(/(calendar)/).map((text) => ({ text, hit: text === "calendar" })),
    })),
  })),
};

export const api = {
  getFlow: async () => data,
  getAnalytics: async () => samples.analytics,
  getComparison: async (target) => target === null ? samples.changes : samples.simulation,
  getDayReplay: async (day) => sampleReplay(data, day),
  getCoach: async () => samples.coach,
  getProjectIndex: async () => samples.projects,
  getSessionIndex: async () => null,
  getModelCatalog: async (period) =>
    samples.models[snapshot.periods.findIndex((p) => p.value === period)],
  getTranscriptIndex: async () =>
    search.sessions.flatMap((s, index) =>
      Array.from({ length: 7 }, (_, i) => ({
        key: s.key,
        project: s.project,
        label: s.project,
        tool: s.tool,
        entries: i + 1,
        last_timestamp: new Date(
          Date.parse(s.last_timestamp) - (i + index) * 3600000,
        ).toISOString(),
        prompt_only: false,
      })),
    ),
  searchTranscripts: async () => search,
};
