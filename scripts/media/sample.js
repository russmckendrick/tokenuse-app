// Synthetic desktop fixtures. These are the only data sources in the recorder.
import { quickSample, runway, calls, results, sampleFlow, sampleReplay, sessionCosts } from "./demo-data.mjs";
import report from "./report.svg?raw";
import copy from "./copy.json";
import samples from "./samples.json";
const tools = ["claude-code", "codex", "copilot", "gemini", "cursor"].map((value) => ({
  value,
  label: copy.tools[value.replace("-", "_")],
}));
const { data, sessions } = sampleFlow(tools);
const rule = copy.coach.rules["runaway-agent-loops"];
export const snapshot = {
  report_dir: "~/Documents/Token Use",
  report_formats: ["html", "pdf", "svg", "png", "json", "xlsx", "csv"].map(value => ({
    value, label: copy.reports[value],
  })),
  desktop_settings: {
    show_all_tools: false, coach_alerts: true, usage_alerts: true, plan_prices: [],
    open_at_login: true, show_dock_or_taskbar_icon: false,
    thresholds: copy.desktop.usage_thresholds.replace("{cost}", "1").replace("{tokens}", "100000")
      .replace("{calls}", "25").replace("{minutes}", "30"),
    coach_example: {
      title: copy.desktop.test_title.replace("{title}", copy.desktop.alert_title),
      body: rule.when_triggered.replace("{count}", "4").replace("{stat}", "56") + " " + rule.how_to_improve,
    },
  },
  config_rows: [],
  desktop_updates: { supported: false },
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
  periods: ["today", "last-24-hours", "week", "thirty-days", "month", "all-time"].map((value) => ({
    value,
    label: copy.periods[value.replaceAll("-", "_")],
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
  reportPreview: async () => report,
  getRunway: async () => runway,
  traySnapshot: async () => ({
    tools, copy, sample: true, currency: snapshot.currency,
    ...quickSample(tools),
  }),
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
