// Run one guided pass over the live controls. No synthetic pointer or timer
// can steal focus from a visitor who starts exploring the demo.
export function guide(root: HTMLElement, tabs: HTMLButtonElement[], show: (view: string) => void) {
  const control = root.querySelector<HTMLButtonElement>(".play")!;
  const label = control.querySelector("span")!;
  const progress = root.querySelector<HTMLElement>(".progress")!;
  const length = Number(control.dataset.length) * 1000;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false,
    enabled = !reduced.matches,
    elapsed = 0,
    last = 0,
    frame = 0,
    step = 0;
  // The full-page scenes sit in the viewport before they are revealed.
  const scene = root.closest<HTMLElement>(".scene")!;
  new MutationObserver(() => update()).observe(scene, { attributeFilter: ["data-live"] });
  const cursor = root.querySelector<HTMLElement>(".tour-pointer")!;
  const search = (text: string) =>
    root.dispatchEvent(new CustomEvent("demo-search", { detail: text }));
  const actions: [number, () => void][] = [];
  function cue(time: number, selector: string, action?: () => void) {
    const target = () => root.querySelector<HTMLElement>(selector)!;
    actions.push(
      [
        time - 0.145,
        () => {
          if (reduced.matches || root.clientWidth < 680) return;
          const box = target().getBoundingClientRect();
          const stage = root.getBoundingClientRect();
          // Undo any scroll scaling still applied to the window.
          const zoom = stage.width / root.offsetWidth;
          const x = (box.left - stage.left + box.width * (box.width > 350 ? 0.35 : 0.5)) / zoom;
          const y = (box.top - stage.top + box.height * 0.5) / zoom;
          cursor.style.transform = `translate(${x - 16}px,${y - 16}px)`;
          cursor.classList.add("aim");
        },
      ],
      [
        time,
        () => {
          if (!reduced.matches)
            cursor
              .querySelector("svg")!
              .animate([{ scale: "1" }, { scale: ".72" }, { scale: "1" }], { duration: 320 });
          if (action) action();
          else target().click();
        },
      ],
    );
  }
  cue(0.21, ".day:nth-last-child(4)");
  cue(0.44, ".day:nth-last-child(2)");
  cue(0.68, "#demo-overview .switch button:last-child");
  cue(1, "#tab-replay", () => show("replay"));
  cue(1.48, "#demo-replay [data-peak]");
  cue(2, "#tab-trace", () => show("trace"));
  cue(2.48, ".arms button:nth-of-type(2)");
  cue(3, ".flow-footer .go", () => show("matrix"));
  cue(3.35, '[data-row="1"][data-col="0"]');
  cue(3.7, '[data-row="0"][data-col="1"]');
  cue(4, "#tab-search", () => {
    search("");
    show("search");
  });
  cue(4.23, "#demo-search input", () => search("c"));
  for (let i = 2; i <= 8; i++)
    actions.push([4.23 + (i - 1) * 0.06, () => search("calendar".slice(0, i))]);
  cue(5, ".matches .result", () => show("detail"));
  cue(5.59, ".split:not([hidden]) [aria-label='Next call']");
  function tick(now: number) {
    if (last) elapsed += Math.min(150, now - last);
    last = now;
    while (step < actions.length && elapsed >= actions[step][0] * length) actions[step++][1]();
    progress.style.transform = "scaleX(" + Math.min(1, elapsed / (tabs.length * length)) + ")";
    if (elapsed >= tabs.length * length) {
      stop();
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    last = 0;
    const playing = enabled && visible && scene.dataset.live !== "false" && !document.hidden;
    root.dataset.playing = String(playing);
    label.textContent = enabled ? "Pause" : root.dataset.paused === "true" ? "Resume" : "Play demo";
    control.setAttribute(
      "aria-label",
      enabled ? "Pause demo" : root.dataset.paused === "true" ? "Resume demo" : "Play demo",
    );
    if (playing) frame = requestAnimationFrame(tick);
  }
  function stop() {
    enabled = false;
    elapsed = step = 0;
    cursor.classList.remove("aim");
    progress.style.transform = "scaleX(0)";
    root.dataset.paused = "false";
    update();
  }
  function play() {
    if (!elapsed) {
      root.dispatchEvent(new Event("demo-reset"));
      show("overview");
    }
    root.dataset.paused = "false";
    enabled = true;
    update();
  }
  control.addEventListener("click", () => {
    if (!enabled) {
      play();
      return;
    }
    enabled = false;
    root.dataset.paused = "true";
    update();
  });
  function takeOver(e: Event) {
    if (control.contains(e.target as Node) || !e.isTrusted) return;
    if (enabled || elapsed || root.dataset.paused === "true") stop();
  }
  for (const name of ["pointerdown", "keydown", "focusin", "click"])
    root.addEventListener(name, takeOver, true);
  document.querySelector("[data-tour-start]")?.addEventListener("click", () => {
    stop();
    if (!reduced.matches) play();
    else {
      root.dispatchEvent(new Event("demo-reset"));
      show("overview");
    }
  });
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", stop);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.3;
      update();
    },
    { threshold: [0, 0.3] },
  ).observe(root);
  function openReplay() {
    if (location.hash !== "#replay-day") return;
    stop();
    show("replay");
    (document.documentElement.classList.contains("deck") ? scene : root).scrollIntoView({ block: "start" });
  }
  window.addEventListener("hashchange", openReplay);
  openReplay();
  update();
}
