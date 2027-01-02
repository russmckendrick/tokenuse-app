import test from "node:test";
import assert from "node:assert/strict";
import { summarizeWeek, conversations, money, tools } from "../../src/lib/demo.ts";
import { quickSample, runway, amounts, sampleFlow, sampleReplay, sampleMonth } from "../../src/lib/demo-data.mjs";
import { compareModels } from "../../src/lib/comparison.ts";
import { topPairs } from "../../src/lib/terminal.ts";
import { runwayView } from "../../src/lib/runway.ts";

const { breakdown, days, week } = summarizeWeek();
test("the demo balances by day, project, tool and model", () => {
  assert.deepEqual(
    days.map((d) => money(d.spend)),
    amounts.map(money),
  );
  assert.equal(money(week.spend), "$175.14");
  assert.equal(money(breakdown[0].byTool[1].spend), "$19.79");
  for (const metric of ["spend", "tokens", "calls"]) {
    const check = (group, items) =>
      assert.ok(Math.abs(items.reduce((n, m) => n + m[metric], 0) - group[metric]) < 1e-8);
    check(week, days);
    check(week, breakdown);
    for (const project of breakdown) {
      check(project, project.byTool);
      for (const tool of project.byTool) check(tool, tool.models);
    }
  }
});
test("each transcript opens the matching call and its costs add up", () => {
  for (const { entries, initial, cost, prompt } of conversations) {
    assert.ok(entries[initial].prompt.startsWith(prompt));
    assert.equal(money(entries.reduce((sum, c) => sum + Number(c.cost.slice(1)), 0)), cost);
  }
});

test("replay accounts for all calls, tokens and spend on each Overview day", () => {
  const { data } = sampleFlow(tools);
  assert.equal(sampleReplay(data).day, data.buckets[5]);
  for (const [i, day] of data.buckets.entries()) {
    const { minutes, rows } = sampleReplay(data, day);
    assert.ok(minutes.length > 1);
    assert.ok(minutes.every((time, i) => !i || minutes[i - 1] < time));
    for (const row of rows) {
      assert.equal(minutes[row.bucket], row.last);
      assert.equal(new Date(row.last * 1000).toISOString().slice(0, 10), day);
    }
    for (const metric of ["spend", "tokens", "calls"]) {
      assert.ok(Math.abs(rows.reduce((sum, row) => sum + row[metric], 0) - days[i][metric]) < 1e-8);
    }
  }
});

test("Runway uses the same week as Replay and excludes today from both pace windows", () => {
  const { data } = sampleFlow(tools);
  assert.equal(runway.today, data.buckets.at(-1));
  assert.deepEqual(runway.daily.slice(-7), amounts);
  assert.equal(runway.daily.length, Number(runway.today.slice(-2)));
  assert.equal(runway.history.length, 28);
  assert.deepEqual(runway.history.slice(1 - runway.daily.length), runway.daily.slice(0, -1));
});

test("Quick View totals agree with the hour and tool breakdowns", () => {
  const { dashboard, usage } = quickSample(tools);
  assert.equal(dashboard.activity_timeline.length, 24);
  assert.deepEqual(usage.hours, dashboard.activity_timeline.map(hour => hour.label));
  assert.ok(usage.sections.every(s => s.usage.buckets.length === usage.hours.length));
  for (const rows of [dashboard.activity_timeline, usage.sections.map(s => s.usage)]) {
    assert.equal(rows.reduce((sum, r) => sum + r.calls, 0), dashboard.summary.calls);
    assert.equal(money(rows.reduce((sum, r) => sum + Number(r.cost.slice(1)), 0)), dashboard.summary.cost);
  }
});

test("daily sample repeats on reload and balances across calendar boundaries", () => {
  const sample = sampleMonth("2027-01-01");
  assert.deepEqual(sample, sampleMonth("2027-01-01"));
  assert.notDeepEqual(sample.week, sampleMonth("2026-12-31").week);
  for (const date of ["2027-01-01", "2028-03-01", "2027-06-16", "2026-12-31"]) {
    const { today, daily, history, week } = sampleMonth(date);
    assert.equal(daily.length, Number(date.slice(-2)));
    assert.equal(history.length, 28);
    assert.deepEqual([...history.slice(-6), daily.at(-1)], week);
    assert.deepEqual(daily.slice(-7), week.slice(-daily.length));
    assert.equal(week.indexOf(Math.max(...week)), 5);
    const usage = summarizeWeek(week, today);
    const { data } = sampleFlow(tools, week, today);
    assert.equal(data.buckets.at(-1), date);
    assert.deepEqual(usage.days.map(d => money(d.spend)), week.map(money));
    const replay = sampleReplay(data);
    assert.equal(replay.day, data.buckets[5]);
    assert.equal(money(replay.rows.reduce((sum, r) => sum + r.spend, 0)), money(week[5]));
    assert.equal(replay.rows.reduce((sum, r) => sum + r.calls, 0), days[5].calls);
    for (const metric of ["spend", "calls", "tokens"]) {
      const total = usage.breakdown.flatMap(p => p.byTool).reduce((sum, t) => sum + t[metric], 0);
      assert.ok(Math.abs(total - usage.week[metric]) < 1e-8);
    }
  }
});

test("Runway follows the local month length and only projects remaining days", () => {
  for (const date of ["2027-02-28", "2028-02-29", "2028-04-30", "2028-12-31"]) {
    const month = sampleMonth(date);
    const view = runwayView(month);
    assert.equal(view.left, 0);
    assert.equal(view.today, 100);
    assert.equal(view.scenario(7, 100).end, money(month.daily.reduce((a,b) => a+b, 0)));
    assert.equal(view.scenario(28, -100).end, view.scenario(7, 100).end);
    assert.doesNotMatch(view.summary, /null|undefined|NaN/);
  }
  const month = sampleMonth("2028-02-28");
  const view = runwayView(month);
  assert.equal(view.left, 1);
  assert.equal(view.title, "Projected spend · 29 Feb");
  for (const days of [7, 28]) {
    const average = month.history.slice(-days).reduce((a,b) => a+b, 0) / days;
    const spent = month.daily.reduce((a,b) => a+b, 0);
    assert.equal(view.scenario(days, -10).end, money(spent + average * 0.9));
  }
});

test("the model comparison ranks distinct qualifying models by cost", () => {
  const points = [
    ["A", 45, 1], ["A", 75, 2], ["B", 70, 5], ["A", 65, 1],
    ["C", 70, 3], ["D", 75, 4], ["E", 90, 6],
  ].map(([target, score, cost]) => ({ target, label: target, score, cost, effort: "" }));
  const matches = compareModels(points, 65, "$");
  assert.deepEqual(matches.map(r => r.label), ["A", "C", "D", "B"]);
  assert.equal(matches[0].score, "65.0");
  assert.equal(matches[0].width, "20%");
  assert.equal(matches.at(-1).width, "100%");
  assert.deepEqual(compareModels(points, 90, "£").map(r => r.cost), ["£6.00"]);
  assert.deepEqual(compareModels(points, 91, "$"), []);
});

test("the terminal sample ranks the same project and tool pairs as Overview", () => {
  const all = breakdown.flatMap(project => project.byTool);
  for (const key of ["spend", "calls"]) {
    const pairs = topPairs(breakdown, key);
    assert.deepEqual(pairs.map(p => p[key]), all.map(p => p[key]).sort((a, b) => b - a).slice(0, 5));
    for (const pair of pairs) {
      const project = breakdown.find(p => p.name === pair.project);
      assert.equal(pair[key], project.byTool.find(t => t.name === pair.name)[key]);
    }
  }
});
