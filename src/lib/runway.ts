import { forecast } from "../../.generated/insights.mjs";
import { monthlyTarget, type sampleMonth } from "./demo-data.mjs";
import { money } from "./demo.ts";

type Month = ReturnType<typeof sampleMonth>;

export function runwayView(month: Month) {
  const date = new Date(month.today + "T12:00:00");
  const name = date.toLocaleDateString("en-US", { month: "short" });
  const day = month.daily.length;
  function project(days: number, scale: number) {
    const result = forecast(month, days, scale, monthlyTarget);
    // The synthetic history always contains 28 complete, non-empty days.
    if (result.end == null || result.spent == null) throw new Error("Missing sample forecast");
    return { ...result, end: result.end, spent: result.spent };
  }
  const baseline = project(7, 1);
  const { length, spent, left, allowance } = baseline;
  const today = 100 * day / length;
  const remaining = monthlyTarget - spent;
  const summary = `As of ${day} ${name}, the sample projects have used ${money(spent)} of the ${money(monthlyTarget)} budget.`;
  const note = allowance == null ? "Today is the last day of the month."
    : remaining <= 0 ? "Spending has reached the monthly target."
    : `That leaves ${money(allowance)} a day for the rest of the month.`;

  // Keep the axes fixed while switching windows or dragging the pace slider.
  const ceiling = Math.max(monthlyTarget, ...[7, 28].map(days =>
    project(days, 2).end)) * 1.08;
  const height = (amount: number) => 100 * amount / ceiling;
  const actual: number[] = baseline.points.slice(0, day + 1);
  const contours = Array.from({ length: 21 }, (_, i) =>
    actual.map((v, d) => [100 * d / length, 100 - height(v) * (1 - i / 21)].join(",")).join(" "));

  function scenario(days: number, change: number) {
    const scale = 1 + change / 100;
    const { end, crossing, pace } = project(days, scale);
    const difference = Math.round((end - monthlyTarget) * 100);
    const verdict = difference > 0
      ? `${money(difference / 100)} over target · ${crossing <= day ? "Crossed" : "Crosses"} on ${crossing} ${name}`
      : difference === 0 ? "On target" : `${money(-difference / 100)} under target`;
    const y = height(end);
    return {
      end: money(end), y, verdict, over: difference > 0,
      change: (change > 0 ? "+" : "") + change + "%",
      pace: money(pace * scale) + " / day",
      polygon: `${today},${100 - height(spent)} 100,${100 - y} 100,100 ${today},100`,
    };
  }

  return {
    today, contours, scenario, left, spent: height(spent), goal: height(monthlyTarget),
    summary: summary + " " + note,
    title: `${left ? "Projected spend" : "Spend to date"} · ${length} ${name}`,
    dates: [`1 ${name}`, day >= 7 && left >= 7 ? `${day} ${name}` : "", `${length} ${name}`],
  };
}
