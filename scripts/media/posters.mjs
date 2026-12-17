import path from "node:path";
import sharp from "sharp";
import { renderSocial } from "./social.mjs";

// Sample the same shader at evenly spaced phases. A slow software WebGL
// renderer changes the time to encode, never the playback speed.
async function* loop(page, count) {
  for (let i = 0; i < count; i++) {
    const png = await page.evaluate(
      (phase) => {
        window.scene.draw(phase);
        return document.querySelector("canvas").toDataURL().split(",")[1];
      },
      (2 * Math.PI * i) / count,
    );
    yield await sharp(Buffer.from(png, "base64")).removeAlpha().raw().toBuffer();
  }
}

export async function posters(browser, stage, screens, { encode, fps, exportLoops }) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 960 } });
  const files = new Map([
    ["/scene.mjs", "src/lib/landscape.mjs"],
    ["/three.module.js", "node_modules/three/build/three.module.js"],
    ["/three.core.js", "node_modules/three/build/three.core.js"],
    ["/ui.woff2", "public/fonts/inter.woff2"],
    ["/mono.woff2", "public/fonts/jetbrains-mono.woff2"],
  ]);
  const origin = "https://capture.invalid";
  const html = `<!doctype html><style>
    @font-face { font-family: Inter; src: url(/ui.woff2); font-weight:100 900 }
    @font-face { font-family: Mono; src: url(/mono.woff2); font-weight:100 800 }
    body { margin:0; font-family:Inter; color:#faf9f6 }
    canvas { display:block; width:100vw; height:100vh }
    </style><script type="importmap">{"imports":{"three":"/three.module.js"}}</script>
    <body><canvas></canvas></body>`;
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: html });
    const file = files.get(url.pathname);
    if (!file) return route.abort();
    return route.fulfill({
      path: file,
      contentType: file.endsWith(".woff2") ? "font/woff2" : "text/javascript",
    });
  });
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto(origin);
  await page.evaluate(async () => {
    const { createLandscape } = await import("/scene.mjs");
    window.scene = createLandscape(document.querySelector("canvas"));
    window.scene.resize();
  });
  for (const light of [true, false]) {
    await page.evaluate((light) => {
      window.scene.setLight(light);
      window.scene.draw(0);
    }, light);
    const image = await page.screenshot();
    if (errors.length) throw new Error(errors.join("\n"));
    await sharp(image)
      .webp({ quality: 95 })
      .toFile(path.join(stage, light ? "landscape-light.webp" : "landscape.webp"));
  }
  if (exportLoops) {
    const size = { width: 1600, height: 800 };
    await page.setViewportSize(size);
    for (const theme of ["light", "dark"]) {
      console.log("Exporting Three.js loop in", theme, "mode");
      await page.evaluate((theme) => {
        window.scene.resize();
        window.scene.setLight(theme === "light");
      }, theme);
      await encode(path.join(stage, "landscape-" + theme + ".mp4"), loop(page, 12 * fps), size, 16);
      if (errors.length) throw new Error(errors.join("\n"));
    }
  }
  const social = await renderSocial(page);
  if (errors.length) throw new Error(errors.join("\n"));
  await page.evaluate(async () => {
    window.scene.dispose();
    document.body.innerHTML = "<canvas></canvas>";
    await Promise.all([400, 700].map((weight) => document.fonts.load(weight + " 15px Mono")));
  });
  for (const screen of screens) {
    const png = await page.evaluate(({ cols, rows, cells }) => {
      const canvas = document.querySelector("canvas");
      canvas.width = cols * 18;
      canvas.height = rows * 30;
      const ctx = canvas.getContext("2d");
      ctx.scale(2, 2);
      cells.forEach(([char, fg, bg, bold, underline], i) => {
        const x = (i % cols) * 9,
          y = Math.floor(i / cols) * 15;
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, 9, 15);
        ctx.fillStyle = fg;
        ctx.font = (bold ? "700" : "400") + " 15px Mono,monospace";
        ctx.fillText(char, x, y + 12, 9);
        if (underline) ctx.fillRect(x, y + 14, 9, 1);
      });
      return canvas.toDataURL().split(",")[1];
    }, screen);
    await sharp(Buffer.from(png, "base64"))
      .webp({ lossless: true })
      .toFile(path.join(stage, "tui-" + screen.name + ".webp"));
  }
  await page.close();
  return social;
}
