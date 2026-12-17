import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {
  LOGOMARK_BARS,
  LOGOMARK_GRADIENT_STOPS,
  LOGOMARK_VIEWBOX,
} from "../../src/lib/logomark.mjs";

// Each layout is composed at twice its design size. The canvas can extend
// beyond the frame so the peaks retain their shape on vertical crops.
const formats = [
  { name: "opengraph", width: 1200, height: 630 },
  { name: "github-master", width: 1280, height: 640 },
  { name: "square", width: 1080, height: 1080, graphWidth: 1890, graphHeight: 680 },
  { name: "portrait", width: 1080, height: 1350, graphWidth: 2090, graphHeight: 860 },
  { name: "banner", width: 1500, height: 500, graphHeight: 605 },
  { name: "graph-4k", width: 1920, height: 1080, graphWidth: 3020, graphHeight: 1280 },
];

const { width, height } = LOGOMARK_VIEWBOX;
const mark = `<svg viewBox="0 0 ${width} ${height}" width="${width / height}em" height="1em">
  <defs><linearGradient id="bars" x1="0" x2="0" y1="0" y2="1">
    ${LOGOMARK_GRADIENT_STOPS.map((s) => `<stop offset="${s.offset}" stop-color="${s.color}"/>`).join("")}
  </linearGradient></defs>
  ${LOGOMARK_BARS.map((b) => `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="${b.rx}" fill="url(#bars)"/>`).join("")}
</svg>`;

const layout = `<style>
  body { overflow: hidden; background: #0a0a0e; color: #faf9f6 }
  body.light { background: white; color: #111b35 }
  .light stop:first-child { stop-color: #a53add }
  .light stop:nth-child(2) { stop-color: #6247e5 }
  .light stop:last-child { stop-color: #3372f5 }
  canvas { position: absolute; right: 0; bottom: 0 }
  main { position: absolute; inset: 0; zoom: 2 }
  .brand, .title, .caption { position: absolute; left: 76px }
  .brand { top: 102px; display: flex; align-items: center; gap: .36em;
    font: 675 38px/1 Inter; letter-spacing: -.055em }
  .title { left: 72px; top: 202px; font: 625 82px/1.035 Inter; letter-spacing: -.057em }
  .title span { background: linear-gradient(105deg,#ffb269,#ff8358 56%,#ff685c);
    background-clip: text; color: transparent }
  .light .title span { background-image: linear-gradient(110deg,#4745d9,#8241fa 48%,#df287d) }
  .pin { position: absolute; width: 0; height: 54px; transform: translateY(-100%);
    border-left: 2px dashed #ffc287aa }
  .pin:after { content: ""; position: absolute; bottom: -7px; left: -8px; width: 14px;
    height: 14px; border-radius: 50%; background: #fff5d1;
    box-shadow: 0 0 0 8px #ffb26155, 0 0 26px #ff9c5d }
  .pin span { position: absolute; bottom: 100%; transform: translateX(-50%);
    padding: 8px 14px; color: #ffbb80; border: 1.5px solid #ffd1a54a;
    background: #191519ed; font: 550 21px/1.2 Mono; border-radius: 6px }
  .light .pin { border-color: #7950ceaa }
  .light .pin span { color: #4745d9; background: white; border-color: #cbd3e5 }
  .light .pin:after { background: #df287d; box-shadow: 0 0 0 8px #df287d22 }
  .github-master .brand { top: 184px; font-size: 94px; gap: .28em }
  .caption { top: 319px; font: 460 34px/1.25 Inter; letter-spacing: -.03em; color: #c2c1cc }
  .light .caption { color: #455471 }
  .square .brand, .portrait .brand { top: 95px; font-size: 49px }
  .square .title, .portrait .title { top: 207px; font-size: 112px }
  .square .title { top: 192px }
  .portrait .brand { top: 144px }
  .portrait .title { top: 278px; font-size: 123px }
  .square .pin span, .portrait .pin span { font-size: 25px }
  .banner .brand { top: 156px; left: 190px; font-size: 92px; gap: .28em }
</style>`;

// Keep static previews evergreen. The site adds live calendar dates.
async function compose(page, format, theme) {
  const { width, height } = format;
  await page.setViewportSize({ width: width * 2, height: height * 2 });
  await page.evaluate(
    async ({ format, theme, mark, layout }) => {
      const { name, width, height, graphWidth = width, graphHeight = height } = format;
      const canvas = document.querySelector("canvas");
      canvas.style.width = graphWidth * 2 + "px";
      canvas.style.height = graphHeight * 2 + "px";
      document.body.className = theme;
      document.querySelector("main")?.remove();
      const main = document.createElement("main");
      main.className = name;
      let content = layout;
      if (name !== "graph-4k") {
        content += `<div class="brand">${mark}Token Use</div>`;
        if (name !== "banner") {
          content +=
            name === "github-master"
              ? '<div class="caption">Track AI coding costs locally.</div>'
              : '<div class="title">Where do your<br><span>tokens go?</span></div>';
          const x = width - graphWidth * (1 - 0.761);
          const y = height - graphHeight * (1 - 0.27);
          content += `<div class="pin" style="left:${x}px;top:${y}px"><span>$48.32</span></div>`;
        }
      }
      main.innerHTML = content;
      document.body.append(main);
      await document.fonts.ready;
      window.scene.setLight(theme === "light");
      window.scene.resize(graphWidth * 2);
      window.scene.draw(0);
      if (canvas.width !== graphWidth * 2 || canvas.height !== graphHeight * 2)
        throw new Error("Social image did not render at native resolution");
    },
    { format, theme, mark, layout },
  );
  return page.screenshot();
}

export async function renderSocial(page) {
  const dir = ".generated/social";
  await mkdir(dir, { recursive: true });
  for (const format of formats) {
    for (const theme of ["dark", "light"]) {
      const png = await compose(page, format, theme);
      const filename = (name) => path.join(dir, "tokenuse-" + name + "-" + theme + ".png");
      const result = await sharp(png).png().toFile(filename(format.name));
      if (result.width !== format.width * 2 || result.height !== format.height * 2)
        throw new Error("Unexpected image dimensions for " + format.name);
      if (format.name === "github-master") {
        const card = await sharp(png)
          .resize(1280, 640)
          .png({ compressionLevel: 9 })
          .toFile(filename("github"));
        if (card.size >= 1_000_000) throw new Error("GitHub social preview must be under 1 MB");
      }
    }
  }
  console.log("Rendered social artwork in", dir);
  // Keep a lossless master in the pack and use a smaller, full-colour
  // JPEG for link unfurlers, retaining the old PNG URL for existing links.
  const master = sharp(path.join(dir, "tokenuse-opengraph-dark.png"));
  const preview = path.join(dir, "tokenuse-og.jpg");
  await master.clone().jpeg({ quality: 95, chromaSubsampling: "4:4:4" }).toFile(preview);
  await master.resize(1200, 630).png().toFile("public/opengraph/tokenuse-og.png");
  return preview;
}
