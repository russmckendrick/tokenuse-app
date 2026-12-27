import { localDay } from "./calendar.mjs";
import { sampleMonth } from "./demo-data.mjs";
import { summarizeWeek } from "./demo.ts";

function sampleFor(now: Date) {
  const month = sampleMonth(localDay(now));
  const usage = summarizeWeek(month.week, month.today);
  return { now, month, ...usage };
}

type Listener = (sample: ReturnType<typeof sampleFor>) => void;
const listeners = new Set<Listener>();
// Astro also uses this snapshot to render a consistent fallback without JavaScript.
export let currentSample = sampleFor(new Date());
let timer: number;

// Use one clock for the page, including tabs restored after sleeping through midnight.
function refresh() {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  window.clearTimeout(timer);
  timer = window.setTimeout(refresh, tomorrow.getTime() - now.getTime() + 50);
  if (currentSample.month.today === localDay(now)) return;
  currentSample = sampleFor(now);
  for (const render of listeners) render(currentSample);
}

export function onSampleDay(render: Listener) {
  if (!listeners.size) {
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    refresh();
  }
  listeners.add(render);
  render(currentSample);
}
