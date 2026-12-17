import path from "node:path";
import sharp from "sharp";
import chapters from "./chapters.json" with { type: "json" };

// Two interactions per chapter. Record actual app states at a fixed cadence
// so CI load and the browser's frame rate cannot change the chapter offsets.
export async function* tour(page, fps, { width, height }, stage, theme) {
  const sidebar = (name) => page.locator(".sidebar").getByRole("button", { name, exact: true });
  const search = page.getByRole("searchbox");
  const steps = [
    page.getByTitle("Bars", { exact: true }),
    page.getByRole("button", { name: "Replay day", exact: true }),
    page.locator("section.replay button.peak"),
    sidebar("Trace"),
    page.locator('.arm[title^="Codex"]'),
    sidebar("Matrix"),
    page.locator('.cell[title^="northstar × Codex"]'),
    sidebar("Transcript search"),
    search,
    page.locator(".result").first(),
    page.locator(".entry").nth(3),
    page.locator(".entry").nth(3), // Hold the selected call for the final shot.
  ];
  const cursor = await sharp(
    Buffer.from(`<svg width="66" height="66" xmlns="http://www.w3.org/2000/svg">
    <circle cx="33" cy="33" r="27" fill="#ff9150" fill-opacity=".16" stroke="#ff9959" stroke-opacity=".85" stroke-width="2"/>
    <path d="M33 33v25l6-6 5 10 5-3-5-10 9-1Z" fill="white" stroke="#17171c" stroke-width="2"/>
  </svg>`),
  )
    .raw()
    .toBuffer();
  const scale = width / page.viewportSize().width;
  let x = width * 0.81,
    y = height * 0.25;
  for (const [index, target] of steps.entries()) {
    await target.waitFor();
    const box = await target.boundingBox();
    const last = index === steps.length - 1;
    const endX = last ? x : (box.x + box.width / 2) * scale,
      endY = last ? y : (box.y + box.height / 2) * scale;
    const image = await page.screenshot({ animations: "disabled" });
    const shot = { 1: "bars", 4: "trace", 6: "matrix", 9: "search", 11: "call" }[index];
    if (shot)
      await sharp(image)
        .webp({ quality: 94 })
        .toFile(path.join(stage, theme + "-" + shot + ".webp"));
    const frame = await sharp(image).removeAlpha().raw().toBuffer();
    const frames = (chapters.seconds * fps) / 2;
    for (let f = 0; f < frames; f++) {
      const t = Math.min(1, Math.max(0, (f - frames + fps * 0.9) / (fps * 0.7)));
      const ease = t * t * (3 - 2 * t);
      const left = Math.round(x + (endX - x) * ease) - 33,
        top = Math.round(y + (endY - y) * ease) - 33;
      const pixels = Buffer.from(frame);
      for (let j = 0; j < 66; j++)
        for (let i = 0; i < 66; i++) {
          if (left + i < 0 || left + i >= width || top + j < 0 || top + j >= height) continue;
          const src = 4 * (j * 66 + i),
            dst = 3 * ((top + j) * width + left + i);
          const alpha = cursor[src + 3] / 255;
          if (alpha)
            for (let c = 0; c < 3; c++)
              pixels[dst + c] = Math.round(cursor[src + c] * alpha + pixels[dst + c] * (1 - alpha));
        }
      yield pixels;
    }
    x = endX;
    y = endY;
    if (last) break;
    await target.click();
    if (target === search) {
      await search.fill("calendar");
      await search.press("Enter");
    }
    if (index === 3) await page.locator(".focus").waitFor();
  }
}
