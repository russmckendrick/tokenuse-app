// The HTML and SVG stay usable if WebGL, motion or the optional renderer is unavailable.
export function animateChart(demo: HTMLElement, panel: HTMLElement, chart: Element) {
  const canvas = chart.querySelector("canvas")!;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let scene: ReturnType<typeof import("../../../lib/landscape.mjs").createLandscape> | undefined;
  let visible = false,
    loading = false,
    frame = 0,
    phase = 0,
    last = 0,
    tilt = 0,
    target = 0;
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (now - last < 1000 / 30) return;
    phase += (Math.min(50, now - last) * Math.PI) / 4900;
    last = now;
    tilt += (target - tilt) * 0.085;
    scene?.draw(phase, tilt);
  }
  function paint() {
    if (canvas.hidden || !canvas.clientWidth) return;
    scene?.resize();
    scene?.setLight(demo.dataset.theme === "light");
    scene?.draw(phase, tilt);
  }
  async function update() {
    cancelAnimationFrame(frame);
    const active =
      visible && !panel.inert && !document.hidden && !chart.classList.contains("bars");
    if (!active || motion.matches || loading) return;
    if (!scene) {
      loading = true;
      try {
        const { createLandscape } = await import("../../../lib/landscape.mjs");
        scene = createLandscape(canvas, JSON.parse(canvas.dataset.week!));
        canvas.hidden = false;
      } catch {
        canvas.hidden = true;
        return;
      }
      loading = false;
      return update();
    }
    scene.setWeek(JSON.parse(canvas.dataset.week!));
    paint();
    if (demo.dataset.paused !== "true") frame = requestAnimationFrame(tick);
  }
  const observer = new MutationObserver(() => void update());
  observer.observe(canvas, { attributeFilter: ["data-week"] });
  observer.observe(panel, { attributeFilter: ["inert"] });
  observer.observe(demo, { attributeFilter: ["data-theme", "data-paused"] });
  observer.observe(chart, { attributeFilter: ["class"] });
  new ResizeObserver(paint).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    void update();
  }).observe(chart);
  document.addEventListener("visibilitychange", update);
  motion.addEventListener("change", update);
  chart.addEventListener("pointermove", (e) => {
    const rect = chart.getBoundingClientRect();
    target = ((e as PointerEvent).clientX - rect.left) / rect.width - 0.5;
  });
  chart.addEventListener("pointerleave", () => (target = 0));
  canvas.addEventListener("webglcontextlost", () => {
    cancelAnimationFrame(frame);
    canvas.hidden = true;
    scene?.dispose();
    scene = undefined;
  });
}
