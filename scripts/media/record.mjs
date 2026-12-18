import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { cp, copyFile, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { pipeline } from "node:stream/promises";
import { chromium } from "playwright";
import sharp from "sharp";
import { tmpdir } from "node:os";
import { existsSync } from "node:fs";
import { posters } from "./posters.mjs";
import { terminalScreens } from "./terminal.mjs";
import { tour } from "./tour.mjs";
import { monthlyTarget, runway, sampleFlow, sampleReplay } from "../../src/lib/demo-data.mjs";
import { tools } from "../../src/lib/demo.ts";

const source = path.resolve(process.env.TOKENUSE_SOURCE_DIR ?? "../tokens");
const desktop = path.join(source, "desktop");
const output = path.resolve("public/media");
const fps = 24;
const socialOnly = process.argv.includes("--social-only");
const reportFiles = ["sample", "sample-redacted"].flatMap(stem =>
  ["svg", "html", "pdf", "xlsx"].map(ext => stem + "." + ext));
const ogImage = path.join(output, "tokenuse-og.jpg");

// Pipe uncompressed frames without saving a multi-gigabyte intermediate.
async function encode(file, frames, { width, height }, crf, filters = []) {
  const encoder = spawn(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-f",
      "rawvideo",
      "-pixel_format",
      "rgb24",
      "-video_size",
      width + "x" + height,
      "-framerate",
      String(fps),
      "-i",
      "-",
      ...filters,
      "-an",
      "-pix_fmt",
      "yuv420p",
      "-c:v",
      "libx264",
      "-threads",
      "4",
      "-preset",
      "medium",
      "-crf",
      String(crf),
      "-movflags",
      "+faststart",
      file,
    ],
    { stdio: ["pipe", "ignore", "inherit"] },
  );
  const [[status]] = await Promise.all([once(encoder, "close"), pipeline(frames, encoder.stdin)]);
  if (status !== 0) throw new Error("Could not encode " + file);
}

// Use the pinned desktop frontend and its own toolchain. Only the shell
// composition and native bridge are replaced. No Tauri or user files run.
async function prepare(stage) {
  const src = path.join(stage, "src");
  await cp(path.join(desktop, "src"), src, { recursive: true });
  await symlink(path.join(desktop, "node_modules"), path.join(stage, "node_modules"), "junction");
  await copyFile(path.join(desktop, "tokenusebars.svg"), path.join(stage, "tokenusebars.svg"));
  await copyFile(path.join(desktop, "vite.config.ts"), path.join(stage, "vite.config.ts"));
  await copyFile(path.join(source, "src/copy/copy.json"), path.join(src, "copy.json"));
  await copyFile(path.join(stage, "terminal/reports/sample-redacted.svg"), path.join(src, "report.svg"));
  await copyFile("scripts/media/App.svelte.template", path.join(src, "App.svelte"));
  await copyFile(path.join(stage, "terminal/samples.json"), path.join(src, "samples.json"));
  await copyFile("src/lib/demo-data.mjs", path.join(src, "demo-data.mjs"));
  await copyFile("scripts/media/sample.js", path.join(src, "sample.js"));
  await writeFile(path.join(src, "api.ts"), 'export { api } from "./sample.js";');
  await writeFile(path.join(stage, "package.json"), '{"type":"module","private":true}');
  await writeFile(
    path.join(stage, "index.html"),
    '<!doctype html><html lang="en"><body><div id="app"></div><script type="module" src="/src/main.ts"></script></body></html>',
  );
  execFileSync(
    process.execPath,
    [path.join(desktop, "node_modules/vite/bin/vite.js"), "build", "--logLevel", "error"],
    { cwd: stage, stdio: "inherit" },
  );
}

async function record(stage, screens) {
  const browser = await chromium.launch();
  try {
    console.log("Rendering Three.js artwork");
    const preview = await posters(browser, stage, screens, {
      encode,
      fps,
      exportLoops: !socialOnly && process.env.TOKENUSE_RECORD_LANDSCAPE === "1",
    });
    await mkdir(output, { recursive: true });
    await copyFile(preview, ogImage);
    if (socialOnly) return;
    const viewport = { width: 1240, height: 800 };
    const size = { width: 1860, height: 1200 };
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: 1.5,
      locale: "en-GB",
      timezoneId: "UTC",
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error));
    // The recorder serves only its own static bundle. Never fall through to a network request.
    const origin = "https://capture.invalid";
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || !/^\/(index\.html|assets\/[\w.-]+)$/.test(url.pathname))
        return route.abort();
      return route.fulfill({ path: path.join(stage, "dist", url.pathname) });
    });
    for (const theme of ["dark", "light"]) {
      console.log("Recording", theme, "desktop tour");
      await page.goto(origin + "/index.html?" + theme);
      await page.locator(".hero .pin").waitFor();
      await page.evaluate(() => document.fonts.ready);
      const poster = await page.screenshot();
      await sharp(poster)
        .webp({ quality: 94 })
        .toFile(path.join(stage, theme + ".webp"));
      await encode(
        path.join(stage, theme + ".mp4"),
        tour(page, fps, size, stage, theme),
        size,
        16,
        ["-g", String(fps)],
      );
      // Use the Rust sample projection, including the tagged benchmark book.
      const capture = async (key, ready) => {
        await page.locator(ready).first().waitFor();
        await page.mouse.move(1, 1);
        await page.evaluate(() => document.fonts.ready);
        await sharp(await page.screenshot({ animations: "disabled" }))
          .webp({ quality: 94 })
          .toFile(path.join(stage, theme + "-" + key + ".webp"));
        if (errors.length) throw errors[0];
      };
      const openView = (name) => page.getByRole("button", { name, exact: true }).first().click();
      for (const [label, key, ready] of [
        ["Analytics", "analytics", ".analysis-stats"],
        ["Coach", "coach", ".analysis-tabs"],
        ["Projects", "projects", "section.projects"],
        ["Models", "models", "section.models"],
        ["Tools", "tools", "section.tools"],
        ["Sessions", "sessions", "section.sessions-index"],
      ]) {
        await page.locator(".sidebar").getByRole("button", { name: label, exact: true }).click();
        await capture(key, ready);
        if (key === "analytics") {
          await openView("What changed?");
          await capture("changes", ".comparison .plot");
          await openView("Model simulator");
          await openView("Arena Coding");
          await page.locator(".quality input").evaluate((control) => {
            control.value = "1300";
            control.dispatchEvent(new Event("input", { bubbles: true }));
          });
          await capture("simulator", ".quality .dot.selected");
          await page.setViewportSize({ ...viewport, height: 882 });
          await openView("Runway");
          await page.locator('.planning input[type="number"]').fill(String(monthlyTarget));
          await page.locator(".planning input").first().blur();
          await capture("runway", ".scenario");
          await openView("Parallel sessions");
          await capture("parallel", ".picker");
          await page.setViewportSize(viewport);
        } else if (key === "coach") {
          await page.getByRole("tab", { name: /Last 3 hours/ }).click();
          await capture("recent", ".comparison .ridge");
        }
      }
      await page.locator(".sidebar").getByRole("button", { name: "Overview", exact: true }).click();
      if (!await page.locator("section.replay").count()) await openView("Replay day");
      await page.locator("section.replay button.peak").click();
      await capture("replay", "section.replay .history");
      await page.locator(".sidebar").getByRole("button", { name: "Settings" }).click();
      await openView("Preferences");
      await capture("preferences", ".preferences .banner");

      await page.goto(origin + "/index.html?" + theme + "&export#report");
      await page.locator(".report-modal .scene img").evaluate(img => img.decode());
      await capture("report", ".report-modal .scene img");

      // Render the actual compact webview without a desktop window or native IPC.
      await page.setViewportSize({ width: 424, height: 608 });
      await page.goto(origin + "/index.html?" + theme + "&compact#quick");
      await capture("quick", ".quick .details .limit");
      await openView("Tool activity");
      await capture("quick-tools", ".quick .details .tool");
      await page.setViewportSize(viewport);
    }
  } finally {
    await browser.close();
  }
}

if (
  process.argv.includes("--if-missing") &&
  existsSync(ogImage) &&
  existsSync(".generated/runway.json") &&
  existsSync(".generated/scorecards.json") &&
  existsSync(".generated/day-replay.json") &&
  JSON.parse(await readFile(".generated/day-replay.json", "utf8")).rows &&
  [
    "landscape.webp",
    "landscape-light.webp",
    "light.mp4",
    "dark.mp4",
    "tui-overview.webp",
    ...reportFiles,
    "dark-report.webp",
    "light-report.webp",
    "dark-trace.webp",
    "dark-simulator.webp",
    "light-changes.webp",
    "dark-replay.webp",
    "light-tools.webp",
    ...["dark", "light"].flatMap(theme =>
      ["recent", "parallel", "runway", "preferences", "quick", "quick-tools"].map(view => theme + "-" + view + ".webp")),
  ].every((name) => existsSync(path.join(output, name)))
)
  process.exit(0);

const stage = await mkdtemp(path.join(tmpdir(), "tokenuse-site-"));
try {
  const screens = socialOnly ? [] : await terminalScreens(source, stage);
  if (!socialOnly) {
    await prepare(stage);
    // Share the desktop's coverage checks and ordering. Publish only the
    // plotted values from the isolated sample, never the raw call rows.
    const { suites, pricedScores, scorecard, frontier } = await import(pathToFileURL(path.join(desktop, "src/lib/quality.ts")));
    const { simulation } = JSON.parse(await readFile(path.join(stage, "terminal/samples.json"), "utf8"));
    const rows = simulation.quality.scores;
    const priced = pricedScores(simulation, rows, -1, -1);
    const data = {};
    for (const suite of suites) {
      const points = priced.filter(point => point.suite === suite);
      if (!points.length) throw new Error("Missing sample scores for " + suite);
      const steps = new Set(frontier(points));
      data[suite] = points.map(point => ({
        target: point.target, label: point.entity.label, effort: point.effort, score: point.score,
        cost: point.cost, frontier: steps.has(point),
      }));
    }
    const profiles = {};
    for (const target of new Set(priced.map(point => point.target))) {
      profiles[target] = Object.fromEntries(scorecard(rows, priced, target).map(({ suite, run, maximum }) =>
        [suite, run ? { score: run.score, effort: run.effort, maximum } : null]));
    }
    await mkdir(".generated", { recursive: true });
    await writeFile(".generated/scorecards.json", JSON.stringify({ prefix: simulation.prefix, data, profiles }));

    // Every slider position comes from the same forecast as the captured Runway view.
    const { forecast } = await import(pathToFileURL(path.join(desktop, "src/lib/insights.ts")));
    const scenarios = [7, 28].map(days => Array.from({ length: 41 }, (_, i) => {
      const change = i * 5 - 100;
      const { end, pace, crossing } = forecast(runway, days, 1 + change / 100, monthlyTarget);
      return { change, end, daily: pace * (1 + change / 100), crossing };
    }));
    const { points, length, allowance } = forecast(runway, 7, 1, monthlyTarget);
    await writeFile(".generated/runway.json", JSON.stringify({
      scenarios, length, allowance, target: monthlyTarget, actual: points.slice(0, runway.daily.length + 1),
    }));

    // Reuse the tagged desktop's minute grouping, ranking and peak selection.
    const { replayFrames } = await import(pathToFileURL(path.join(desktop, "src/lib/flowData.ts")));
    const day = sampleReplay(sampleFlow(tools).data);
    const { frames, projects, peak, ordered } = replayFrames(day.minutes, day.rows);
    await writeFile(".generated/day-replay.json", JSON.stringify({
      peak,
      rows: ordered.map(({ bucket, ids, spend, calls, tokens }) => ({
        bucket, calls, tokens, spend,
        project: day.entities[ids[0]].label,
        tool: day.entities[ids[1]].label,
        model: day.entities[ids[2]].label,
        lane: projects.findIndex(p => p.id === ids[0] || p.id === null),
      })),
      frames: frames.map(({ time, spend, activity, calls, tokens, sessions, end }) => ({
        label: new Date(time * 1000).toISOString().slice(11, 16),
        spend, activity, calls, tokens, sessions, end,
      })),
      projects: projects.map(({ id, calls, spend, busiest }) => ({
        name: id === null ? "Other projects" : day.entities[id].label, calls, spend, busiest,
      })),
    }));
  }
  await record(stage, screens);
  if (!socialOnly) {
    const reports = path.join(stage, "terminal/reports");
    for (const name of reportFiles) {
      const file = path.join(reports, name);
      if (/\.(svg|html)$/.test(name)) {
        const text = await readFile(file, "utf8");
        if (text.includes(stage) || text.includes("/Users/") || text.includes(process.env.HOME))
          throw new Error("Unexpected local path in " + name);
      }
      await copyFile(file, path.join(output, name));
    }
  }
  for (const name of await readdir(stage)) {
    if (!/\.(mp4|webp|png)$/.test(name)) continue;
    const directory = /^landscape-.*\.mp4$/.test(name) ? ".generated" : output;
    await copyFile(path.join(stage, name), path.join(directory, name));
  }
  console.log("Recorded website media in", output);
} finally {
  await rm(stage, { recursive: true, force: true });
}
