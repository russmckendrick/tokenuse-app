import test from "node:test";
import assert from "node:assert/strict";
import { breakdown, days, week, conversations, money, tools } from "../../src/lib/demo.ts";
import { quickSample, runway, amounts, sampleFlow, sampleReplay } from "../../src/lib/demo-data.mjs";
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
  for (const rows of [dashboard.activity_timeline, usage.sections.map(s => s.usage)]) {
    assert.equal(rows.reduce((sum, r) => sum + r.calls, 0), dashboard.summary.calls);
    assert.equal(money(rows.reduce((sum, r) => sum + Number(r.cost.slice(1)), 0)), dashboard.summary.cost);
  }
});
