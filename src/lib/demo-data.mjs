// Shared deterministic fixtures for the HTML demo and desktop recorder.
export const amounts = [17.41, 24.05, 9.52, 34.28, 19.12, 48.32, 22.44];
// The last seven dates match Overview. The pace excludes the partial final day.
const prior = [15, 17, 9, 22, 13, 21, 14, 8, 16, 24, 15, 20];
const month = [14, 20, 8, 21, 18, 24, 10, 16, 23, 15, ...amounts];
export const runway = {
  today: "2026-12-17", daily: month, history: [...prior, ...month.slice(0, -1)],
  prefix: "$", decimals: 2,
};
export const monthlyTarget = 650;

// A fresh sample for each local date. Keep the shape of the recorded week
// recognisable and yesterday the peak, even at the extremes of the variation.
export function sampleMonth(today) {
  const day = Number(today.slice(-2));
  let seed = Math.floor(Date.parse(today) / 86400000) + 1;
  function vary(value) {
    seed = (seed * 48271) % 2147483647;
    return Math.round(value * (88 + 24 * (seed / 2147483647))) / 100;
  }
  const values = [18, 12, ...prior, ...month].map(vary);
  return {
    today,
    daily: values.slice(-day),
    history: values.slice(-29, -1),
    week: values.slice(-7),
    prefix: "$",
    decimals: 2,
  };
}

// One complete synthetic day for both Quick View captures. The hourly
// chart, totals and per-tool rows all come from the same two series.
export function quickSample(tools) {
  const money = cents => "$" + (cents / 100).toFixed(2);
  const sum = values => values.reduce((total, value) => total + value, 0);
  const source = [
    { calls: [3, 0, 0, 4, 8, 1, 0, 0, 3, 13, 21, 5, 10, 2, 6, 12, 5, 1, 8, 12, 7, 1, 4, 3], cents: 11, used: 73 },
    { calls: [0, 0, 0, 2, 9, 3, 0, 2, 8, 5, 3, 2, 6, 9, 17, 12, 8, 1, 2, 5, 10, 7, 1, 4], cents: 6, used: 51 },
  ];
  const sections = source.map(({ calls, cents, used }, i) => ({
    tool: tools[i].label, has_data: true, models: [],
    limits: [{ scope: "Weekly", used, left: (100 - used) + "% left", reset: "in " + (i + 2) + "d" }],
    usage: { calls: sum(calls), cost: money(sum(calls) * cents), buckets: calls },
  }));
  const hours = source[0].calls.map((_, h) => {
    const cents = sum(source.map(row => row.calls[h] * row.cents));
    return { label: String(h).padStart(2, "0") + ":00", calls: sum(source.map(row => row.calls[h])), cost: money(cents), cost_usd: cents / 100 };
  });
  const summary = {
    cost: money(sum(source.map(row => sum(row.calls) * row.cents))),
    calls: sum(hours.map(hour => hour.calls)), sessions: 6, input: "1.8M", output: "212K",
    cache_hit: "94.7%", cached: "32.4M",
  };
  return { dashboard: { summary, activity_timeline: hours }, usage: { hours: hours.map(hour => hour.label), sections } };
}

export const sessionCosts = ["$7.07", "$3.46", "$1.87", "$0.42"];
export const projects = [
  "northstar",
  "atlas-api",
  "weather-station",
  "docs",
  "orbit-cli",
  "ui-kit",
  "inbox",
  "design-system",
];
export const models = [
  "Claude Opus 4.8",
  "GPT-6.2",
  "GPT-6.1",
  "Gemini 4 Pro",
  "Grok 4.7",
  "Claude Sonnet 4.6",
  "GPT-6.3",
];
const providers = ["anthropic", "openai", "openai", "google", "xai", "anthropic", "openai"];

// Give the Overview fixture a minute-by-minute timeline. Split each row
// into bursts without changing its calls, token count, session or cost.
export function sampleReplay(data, day = null) {
  const bucket = day ? data.buckets.indexOf(day) : amounts.indexOf(Math.max(...amounts));
  const date = data.buckets[bucket];
  const start = Date.parse(date + "T08:15:00Z") / 1000;
  const rows = [];
  let seed = 42;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (const row of data.rows) {
    if (row.bucket !== bucket) continue;
    let left = row.calls;
    const offset = Math.floor(random() * 410);
    let minute = offset;
    while (left) {
      const calls = Math.min(left, 1 + Math.floor(random() ** 2 * 8));
      const last = start + minute * 60;
      rows.push({
        ...row, last, calls,
        tokens: row.tokens * calls / row.calls,
        spend: row.spend * calls / row.calls,
      });
      left -= calls;
      minute += 1 + Math.floor(random() * 5);
    }
  }
  const minutes = [...new Set(rows.map(row => row.last))].sort((a, b) => a - b);
  for (const row of rows) row.bucket = minutes.indexOf(row.last);
  return {
    day: date, days: [...data.buckets].reverse(), minutes, rows,
    prefix: data.prefix, decimals: data.decimals, entities: data.entities,
  };
}

export function sampleFlow(tools, values = amounts, today = runway.today) {
  const entities = [
    ...projects.map((label) => ({ label, kind: "project", id: label })),
    ...tools.map((t) => ({ label: t.label, kind: "tool", id: t.value })),
    ...models.map((label, i) => ({ label, id: label, kind: "model", provider: providers[i] })),
  ];
  const buckets = values.map((_, i) =>
    new Date(Date.parse(today) - (values.length - 1 - i) * 86400000).toISOString().slice(0, 10));
  const dates = buckets.map(day => new Date(day).toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: "UTC",
  }));
  const rows = [],
    sessions = [];
  let seed = 81;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [bucket, amount] of values.entries()) {
    const group = [];
    // Replay keeps the recorder's minute-by-minute calls for yesterday.
    const volume = bucket === values.length - 2 ? 1 : amount / amounts[bucket];
    for (let p = 0; p < projects.length; p++) {
      for (let k = 0; k < tools.length; k++) {
        if (p && random() > 0.64) continue;
        const id = tools[k].value + ":" + bucket + "-" + p;
        const weight = (random() ** 1.4 * (p === 0 ? 2 : 1)) / (p + 1) / (k + 1);
        const calls = 1 + Math.floor(weight * 75 * volume);
        const row = {
          bucket,
          session: id,
          calls,
          tokens: calls * 14021,
          spend: weight,
          ids: [
            p,
            projects.length + k,
            projects.length +
              tools.length +
              (k === 0 && bucket === 1 ? 5 : k === 1 && bucket === 4 ? 6 : k),
          ],
          last: new Date(buckets[bucket] + "T11:15:00Z").getTime() / 1000,
        };
        group.push(row);
        sessions.push({
          key: id,
          project: projects[p],
          tool: tools[k].label,
          date: dates[bucket],
        });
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
  return { data, sessions };
}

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
export const calls = prompts.map((prompt, i) => ({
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

export const results = [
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
