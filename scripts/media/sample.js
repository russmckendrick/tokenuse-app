// Synthetic desktop fixtures. These are the only data sources in the recorder.
import copy from "./copy.json";
import samples from "./samples.json";
const tools = ["claude-code", "codex", "copilot", "gemini", "cursor"].map((value) => ({
  value,
  label: copy.tools[value.replace("-", "_")],
}));
const projects = [
  "northstar",
  "atlas-api",
  "weather-station",
  "docs",
  "orbit-cli",
  "ui-kit",
  "inbox",
  "design-system",
];
const models = [
  "Claude Opus 4.8",
  "GPT-6.2",
  "GPT-6.1",
  "Gemini 4 Pro",
  "Grok 4.7",
  "Claude Sonnet 4.6",
  "GPT-6.3",
];
const providers = ["anthropic", "openai", "openai", "google", "xai", "anthropic", "openai"];
const entities = [
  ...projects.map((label) => ({ label, kind: "project", id: label })),
  ...tools.map((t) => ({ label: t.label, kind: "tool", id: t.value })),
  ...models.map((label, i) => ({ label, id: label, kind: "model", provider: providers[i] })),
];
const amounts = [17.41, 24.05, 9.52, 34.28, 19.12, 48.32, 22.44];
const buckets = amounts.map((_, i) => "2026-12-" + (i + 11));
const rows = [],
  sessions = [];
let seed = 81;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const [bucket, amount] of amounts.entries()) {
  const group = [];
  for (let p = 0; p < projects.length; p++) {
    for (let k = 0; k < tools.length; k++) {
      if (p && random() > 0.64) continue;
      const id = tools[k].value + ":" + bucket + "-" + p;
      const weight = (random() ** 1.4 * (p === 0 ? 2 : 1)) / (p + 1) / (k + 1);
      const calls = 1 + Math.floor(weight * 75);
      const row = {
        bucket,
        session: id,
        calls,
        tokens: calls * 14021,
        spend: weight,
        ids: [p, 8 + k, 13 + (k === 0 && bucket === 1 ? 5 : k === 1 && bucket === 4 ? 6 : k)],
        last: new Date(buckets[bucket] + "T11:15:00Z").getTime() / 1000,
      };
      group.push(row);
      sessions.push({ key: id, project: projects[p], tool: tools[k].label, date: "Dec " + (bucket + 11) });
    }
  }
  const total = group.reduce((acc, r) => acc + r.spend, 0);
  for (const r of group) {
    r.spend *= amount / total;
    rows.push(r);
  }
}
const data = {
  rows,
  entities,
  buckets,
  previous: { spend: 152.41 },
  input: 2348020,
  output: 1440822,
  cached: rows.reduce((sum, r) => sum + r.tokens, 0) - 3788842,
  written: 0,
  prefix: "$",
  decimals: 2,
};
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
const prompts = [
  "Add tests for daylight saving time in the calendar.",
  "Check which date library we use.",
  "Use the local time zone when grouping dates.",
  "Fix the calendar range when a week crosses a month boundary. Add a regression test for December.",
  "Run the date tests.",
  "Show me the diff.",
  "Extract the month header.",
  "Check keyboard navigation.",
  "Cover the next month shortcut.",
  "Add a test for empty days.",
  "Handle time zones in the summary too.",
  "Can we reuse that helper?",
  "Run the calendar test suite again.",
  "Update the calendar docs.",
];
const calls = prompts.map((prompt, i) => ({
  timestamp: "11:" + String(13 + i * 2) + ":12",
  model: "GPT-6.2",
  cost: "$" + (0.05 + i * 0.07).toFixed(2),
  cost_exact: "",
  input_tokens: 2830 + i * 81,
  output_tokens: 1320 + i * 32,
  cache_read: 5730 + i * 63,
  cache_write: 0,
  cache_read_rate: "$0.50 / 1M",
  cache_write_rate: "—",
  reasoning_tokens: 512,
  web_search_requests: 0,
  tools: "Shell",
  interaction_mode: "Interactive",
  token_quality: "Exact",
  timestamp_quality: "Exact",
  bash_commands: ["git diff -- src/calendar.ts", "pnpm test calendar"],
  prompt,
  prompt_full: prompt,
}));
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
const results = [
  [
    "northstar",
    "codex",
    "Fix the calendar range when a week crosses a month boundary.",
    "The calendar now uses the local date for both ends of the week.",
  ],
  [
    "atlas-api",
    "claude-code",
    "Add a calendar endpoint with a date filter.",
    "I added the calendar route and a test for empty results.",
  ],
  [
    "docs",
    "codex",
    "Document the keyboard shortcuts for the calendar.",
    "Added the shortcuts to the calendar guide.",
  ],
  [
    "orbit-cli",
    "gemini",
    "Show the weekly totals in a calendar view.",
    "The new calendar command groups totals by local day.",
  ],
];
const search = {
  query: "calendar",
  total_sessions: results.length,
  sessions: results.map(([project, tool, ...lines], i) => ({
    key: "demo" + i,
    project,
    tool,
    last_timestamp: "2026-12-" + (16 - i) + "T11:38:10Z",
    cost: ["$7.07", "$3.46", "$1.87", "$0.42"][i],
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
  getCoach: async () => samples.coach,
  getProjectIndex: async () => samples.projects,
  getSessionIndex: async () => null,
  getModelCatalog: async (period) => samples.models[snapshot.periods.findIndex((p) => p.value === period)],
  getTranscriptIndex: async () =>
    search.sessions.flatMap((s, index) =>
      Array.from({ length: 7 }, (_, i) => ({
        key: s.key,
        project: s.project,
        label: s.project,
        tool: s.tool,
        entries: i + 1,
        last_timestamp: new Date(Date.parse(s.last_timestamp) - (i + index) * 3600000).toISOString(),
        prompt_only: false,
      })),
    ),
  searchTranscripts: async () => search,
};
