// Drives the full-page scenes in landing-deck.css. The transitions are CSS tied
// to scroll position. This file turns each gesture into one move to the next
// scene, measures content, and keeps keyboard focus on screen.
import { type Box, createDecoder, shownReport } from "./scene-morphs";

const root = document.documentElement;
const scenes = [...document.querySelectorAll<HTMLElement>("main > .scene")];
const links = [...document.querySelectorAll<HTMLAnchorElement>(".scene-nav a")];
const active = () => root.classList.contains("deck");
const parts = scenes.map((scene) => ({
  scene,
  stage: scene.querySelector<HTMLElement>(".stage")!,
  wrap: scene.querySelector<HTMLElement>(".wrap")!,
  over: 0,
}));

// Match --u and --in in landing-deck.css.
const unit = () => Math.min(innerHeight / 100, 7);
const travel = () => unit() * 90;

// Layout position inside the stage, ignoring any transforms in progress.
function place(el: HTMLElement, stage: HTMLElement) {
  let x = 0, y = 0;
  for (let node: HTMLElement | null = el; node && node !== stage; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

function measure() {
  if (!active()) return;
  for (const part of parts) {
    const style = getComputedStyle(part.stage);
    const room = part.stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    // A few pixels fit in the stage's padding and shouldn't cost a gesture.
    const over = part.wrap.offsetHeight - room;
    part.over = part.scene.id === "top" || over < 20 ? 0 : over;
    part.scene.style.setProperty("--over", part.over + "px");
  }
  // The app opens out of the hero's highest peak.
  const [hero, desktop] = parts;
  const peak = place(hero.stage.querySelector<HTMLElement>('.peak[data-days="1"]')!, hero.stage);
  for (const { scene } of [hero, desktop]) {
    scene.style.setProperty("--ix", peak.x + "px");
    scene.style.setProperty("--iy", peak.y + peak.h + "px");
  }
  morphs();
  morph();
  track();
}

const find = (id: string) => parts.find(({ scene }) => scene.id === id)!;
let decoder: ReturnType<typeof createDecoder> | undefined;
let decode: { from: Box; to: Box } | undefined;
function morphs() {
  const quick = find("quick-view"), reports = find("reports"), terminal = find("terminal"), install = find("install");
  decoder ??= createDecoder(terminal.stage);
  decoder.resize();
  // Where an element rests as its scene arrives, or as it is about to leave.
  const box = (el: HTMLElement, part: typeof quick, leaving = false) => {
    const { x, y, w, h } = place(el, part.stage);
    return { x: x + w / 2, y: y + h / 2 - (leaving ? part.over : 0), w, h };
  };
  const pose = (scene: HTMLElement, name: string, el: ReturnType<typeof box>, to: ReturnType<typeof box>) => {
    scene.style.setProperty(name, `translate(${to.x - el.x}px, ${to.y - el.y}px) scale(${to.w / el.w}, ${to.h / el.h})`);
  };

  // The Quick View panel and the report meet edge-on, halfway between the two.
  const panel = box(quick.stage.querySelector<HTMLElement>(".shot:not([hidden])")!, quick, true);
  const sheet = box(shownReport(), reports);
  const middle = { x: (panel.x + sheet.x) / 2, y: (panel.y + sheet.y) / 2, w: (panel.w + sheet.w) / 2, h: (panel.h + sheet.h) / 2 };
  pose(quick.scene, "--flip", panel, middle);
  pose(reports.scene, "--flip", sheet, middle);

  const corner = ({ x, y, w, h }: ReturnType<typeof box>) => ({ x: x - w / 2, y: y - h / 2, w, h });
  const screen = box(terminal.stage.querySelector<HTMLElement>(".screens")!, terminal, true);
  decode = {
    from: corner(box(shownReport(), reports, true)),
    to: corner(box(terminal.stage.querySelector<HTMLElement>(".screen-link")!, terminal)),
  };
  // The terminal's beam starts where its screen collapses.
  install.scene.style.setProperty("--beam-y", screen.y + "px");
  install.scene.style.setProperty("--beam-x", screen.x + "px");
  install.scene.style.setProperty("--beam-w", String(screen.w / install.stage.clientWidth));
}

function morph() {
  if (!decode || !active()) return;
  const end = arrival(find("terminal"));
  decoder?.draw((scrollY - end + travel()) / travel(), decode.from, decode.to);
}

// Scroll position at which a scene is fully revealed.
function arrival({ scene }: { scene: HTMLElement }) {
  const start = scene.getBoundingClientRect().top + scrollY;
  return start + (scene.id === "top" ? 0 : travel());
}

let current = -1;
function track() {
  if (!active()) {
    for (const scene of scenes) delete scene.dataset.live;
    current = -1;
    return;
  }
  let index = 0;
  parts.forEach((part, i) => { if (scrollY >= arrival(part) - travel() / 2) index = i; });
  if (index === current) return;
  current = index;
  scenes.forEach((scene, i) => { scene.dataset.live = String(i === index); });
  links.forEach((link, i) => {
    if (i === index) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}

// The stretch over which a scene is at rest. It has length only when its content
// is taller than the window, or for the last scene, which runs on to the footer.
function rest(index: number): [number, number] {
  const start = Math.ceil(arrival(parts[index]));
  if (index === parts.length - 1) return [start, root.scrollHeight - innerHeight];
  return [start, Math.floor(start + parts[index].over)];
}

let frame = 0, moving = false, movedAt = -1e4, progress = 0, queued = 0;
function halt() {
  cancelAnimationFrame(frame);
  moving = false;
  queued = progress = 0;
}
// Transitions with more to follow get longer.
const pace: Record<string, number> = { dashboard: 1500, reports: 1600, terminal: 2400, install: 2200 };
function glide(to: number, duration = 1200) {
  halt();
  const from = scrollY;
  if (Math.abs(to - from) < 1) return;
  let played = 0, previous = 0;
  moving = true;
  const tick = (now: number) => {
    // A slow frame holds the transition up rather than cutting part of it out.
    if (previous) played += Math.min(50, now - previous);
    previous = now;
    const t = progress = Math.min(1, played / duration);
    scrollTo(0, from + (to - from) * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2));
    if (t < 1) frame = requestAnimationFrame(tick);
    else {
      moving = false;
      movedAt = performance.now();
      if (queued && !pan(queued * innerHeight * 0.5)) step(queued);
      queued = 0;
    }
  };
  frame = requestAnimationFrame(tick);
}

function step(direction: number) {
  const target = current + direction;
  if (target < 0 || target >= parts.length) return;
  glide(rest(target)[direction > 0 ? 0 : 1], pace[scenes[Math.max(target, current)].id]);
}

// Scroll inside a tall scene. Returns false once its edge has been reached.
function pan(delta: number) {
  const [start, end] = rest(current);
  const to = Math.max(start, Math.min(end, scrollY + delta));
  if (Math.abs(to - scrollY) < 1) return false;
  scrollTo(0, to);
  return true;
}

function scrollsItself(target: EventTarget | null, delta: number) {
  for (let el = target as HTMLElement | null; el && !el.classList.contains("stage") && el !== root; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    if (delta > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
  }
  return false;
}

// A trackpad keeps sending events long after a flick. Only a pause, a clear push
// or a notched wheel that is still turning counts as a new gesture. Compare speeds
// at the events' own times, because a busy page delivers them late and merged.
let wheelAt = -1e4, recent = 0, lastSize = 0, armed = false, pushed = 0;
addEventListener("wheel", (event) => {
  if (!active() || event.ctrlKey || document.querySelector("dialog[open]")) return;
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  const delta = event.deltaY * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? innerHeight : 1);
  const size = Math.abs(delta), gap = event.timeStamp - wheelAt, since = event.timeStamp - movedAt;
  const speed = size / Math.max(8, Math.min(gap, 200));
  const fresh = gap > 200
    || (since > 300 && speed > 1.5 && speed > recent * 2)
    || (since > 600 && size >= 80 && size === lastSize);
  wheelAt = event.timeStamp;
  recent = recent * 0.8 + speed * 0.2;
  lastSize = size;
  if (!moving && scrollsItself(event.target, delta)) {
    armed = false;
    return;
  }
  event.preventDefault();
  if (moving) {
    // Remember a separate flick made while the transition is finishing.
    if (gap > 200 && progress > 0.5) queued = Math.sign(delta);
    armed = false;
    return;
  }
  if (fresh) {
    armed = true;
    pushed = 0;
  }
  if (pan(delta)) {
    armed = false;
    return;
  }
  pushed += delta;
  if (armed && Math.abs(pushed) > 6) {
    armed = false;
    step(Math.sign(pushed));
  }
}, { passive: false });

addEventListener("keydown", (event) => {
  if (!active() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
  const el = event.target as HTMLElement;
  if (document.querySelector("dialog[open]") || el.closest("input, select, textarea, [role=tablist], [contenteditable]")) return;
  if (event.key === " " && el.closest("button, a, summary")) return;
  const page = innerHeight * 0.8;
  const delta = { ArrowDown: 90, ArrowUp: -90, PageDown: page, PageUp: -page, " ": event.shiftKey ? -page : page }[event.key];
  if (delta) {
    event.preventDefault();
    if (!moving && !pan(delta)) step(Math.sign(delta));
  } else if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    jump(event.key === "Home" ? 0 : parts.length - 1);
  }
});

function jump(index: number) {
  halt();
  const top = rest(index)[0];
  const go = () => scrollTo(0, top);
  if (Math.abs(index - current) === 1) glide(top, pace[scenes[Math.max(index, current)].id]);
  else if (index !== current && document.startViewTransition) document.startViewTransition(go);
  else go();
}
document.addEventListener("click", (event) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>("a[href*='#']");
  if (!active() || !link || event.metaKey || event.ctrlKey || event.shiftKey || link.pathname !== location.pathname) return;
  const index = scenes.findIndex((scene) => "#" + scene.id === link.hash);
  if (index < 0) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, "", link.hash);
  jump(index);
  scenes[index].tabIndex = -1;
  scenes[index].focus({ preventScroll: true });
});

// Dragging the scrollbar or finding text can stop between two scenes.
let idle = 0;
function settle() {
  clearTimeout(idle);
  if (!active() || moving) return;
  idle = window.setTimeout(() => {
    if (!active() || moving) return;
    const [start, end] = rest(current);
    if (scrollY < start - 1) glide(start, 500);
    else if (scrollY > end + 1) glide(end, 500);
  }, 250);
}

// A pinned stage can't be scrolled by the browser, so bring a focused control
// into view by moving to the point where its scene shows it.
document.addEventListener("focusin", (event) => {
  const el = event.target as HTMLElement;
  if (!active() || scenes.includes(el) || !el.matches(":focus-visible")) return;
  const part = parts.find(({ stage }) => stage.contains(el));
  if (!part) return;
  const from = arrival(part);
  let offset = 0;
  if (part.over) {
    const shift = el.getBoundingClientRect().bottom - part.wrap.getBoundingClientRect().top;
    const pan = Math.max(0, Math.min(part.over, shift - (innerHeight - 180)));
    offset = pan;
  }
  const target = from + offset;
  if (scrollY < from - 2 || scrollY > from + part.over + unit() * 20 || (part.over && Math.abs(scrollY - target) > 2)) {
    halt();
    scrollTo(0, Math.ceil(target));
  }
});

const sizes = new ResizeObserver(measure);
for (const { wrap } of parts) sizes.observe(wrap);
addEventListener("resize", () => {
  // Every distance changes with the window, so stay on the same scene.
  const index = current;
  halt();
  measure();
  if (active() && index >= 0) scrollTo(0, rest(index)[0]);
});
addEventListener("deck-change", () => { measure(); track(); });
addEventListener("scroll", () => {
  track();
  morph();
  settle();
}, { passive: true });
measure();

// Section heights settle after measuring, so repeat the browser's jump to a hash.
if (active() && location.hash.length > 1) {
  const index = scenes.findIndex((scene) => "#" + scene.id === location.hash);
  if (index >= 0) scrollTo(0, rest(index)[0]);
}
