// Local calendar dates keep both DST changes and month boundaries intact.
export function calendarLabel(now, daysAgo) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 12);
  return day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// Build a calendar key from local fields. UTC is used only for day arithmetic.
export function localDay(now) {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10);
}
