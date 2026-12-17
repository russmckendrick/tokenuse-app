import assert from "node:assert/strict";
import test from "node:test";
import { calendarLabel } from "../../src/lib/calendar.mjs";

process.env.TZ = "America/New_York";
test("local peak dates cross calendar boundaries", () => {
  assert.deepEqual(
    [3, 1, 0].map((days) => calendarLabel(new Date(2027, 0, 1), days)),
    ["Dec 29", "Dec 31", "Jan 1"],
  );
  assert.equal(calendarLabel(new Date(2024, 2, 1), 1), "Feb 29");
});
test("yesterday follows the local calendar across both clock changes", () => {
  assert.equal(calendarLabel(new Date(2026, 2, 9, 0, 1), 1), "Mar 8");
  assert.equal(calendarLabel(new Date(2026, 10, 1, 23, 59), 1), "Oct 31");
});
