// Local calendar dates keep both DST changes and month boundaries intact.
export function calendarLabel(now, daysAgo) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 12);
  return day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
