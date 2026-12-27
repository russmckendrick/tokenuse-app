import assert from "node:assert/strict";
import test from "node:test";
import { calendarLabel, localDay } from "../../src/lib/calendar.mjs";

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

test("the daily sample key follows local midnight even when UTC is already tomorrow", () => {
  assert.equal(localDay(new Date("2027-01-01T04:59:59Z")), "2026-12-31");
  assert.equal(localDay(new Date("2027-01-01T05:00:00Z")), "2027-01-01");
});
