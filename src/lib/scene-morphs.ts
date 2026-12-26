// The report is read into characters, scrambled, then typed out again as the
// terminal. scenes.ts supplies the positions and the progress.
export type Box = { x: number; y: number; w: number; h: number };
const COLS = 112, ROWS = 42, NOISE = "01<>$#/\\{}[]=+*%&@tokenuse";

export const shownReport = () =>
  [...document.querySelectorAll<HTMLElement>("#reports .image")].find((el) => el.offsetParent)!;

type Side = { image: HTMLCanvasElement; cells: Uint8ClampedArray };
async function read(img: HTMLImageElement): Promise<Side> {
  img.loading = "eager";
  await img.decode();
  const image = document.createElement("canvas");
  image.width = 1600;
  image.height = 900;
  image.getContext("2d")!.drawImage(img, 0, 0, 1600, 900);
  const small = document.createElement("canvas");
  small.width = COLS;
  small.height = ROWS;
  const c = small.getContext("2d", { willReadFrequently: true })!;
  c.imageSmoothingQuality = "high";
  c.drawImage(image, 0, 0, COLS, ROWS);
  return { image, cells: c.getImageData(0, 0, COLS, ROWS).data };
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (t: number) => t * t * (3 - 2 * t);

export function createDecoder(stage: HTMLElement) {
  const canvas = document.createElement("canvas");
  canvas.className = "decoder";
  canvas.setAttribute("aria-hidden", "true");
  canvas.hidden = true;
  stage.append(canvas);
  const c = canvas.getContext("2d")!;
  const seeds = Float32Array.from({ length: COLS * ROWS * 3 }, () => Math.random());
  let front: Side | undefined, back: Side | undefined, ratio = 1;
  const screen = stage.querySelector<HTMLImageElement>(".screen-link img")!;
  const report = () => read(shownReport().querySelector("img")!).then((side) => { front = side; }, () => {});
  const terminal = () => read(screen).then((side) => { back = side; }, () => {});
  void report();
  void terminal();
  screen.addEventListener("load", () => void terminal());
  document.querySelector("#reports input")!.addEventListener("change", () => void report());

  return {
    resize() {
      ratio = Math.min(1.5, devicePixelRatio);
      canvas.width = stage.clientWidth * ratio;
      canvas.height = stage.clientHeight * ratio;
    },
    draw(p: number, from: Box, to: Box) {
      canvas.hidden = p <= 0 || p >= 1 || !front || !back;
      if (canvas.hidden || !front || !back) return;
      const m = ease(clamp((p - 0.12) / 0.5));
      const x = from.x + (to.x - from.x) * m, y = from.y + (to.y - from.y) * m;
      const w = from.w + (to.w - from.w) * m, h = from.h + (to.h - from.h) * m;
      const cw = w / COLS, ch = h / ROWS;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, stage.clientWidth, stage.clientHeight);
      c.fillStyle = "#0d0d12";
      c.fillRect(x, y, w, h);
      if (p < 0.36) c.drawImage(front.image, x, y, w, h);

      const typed = clamp((p - 0.56) / 0.4) * ROWS;
      const line = Math.min(ROWS, Math.floor(typed)), across = typed >= ROWS ? 0 : typed - line;
      const blend = clamp((p - 0.26) / 0.26), burst = Math.sin(Math.PI * clamp((p - 0.08) / 0.5));
      const beat = Math.floor(p * 70);
      c.font = `600 ${ch * 0.92}px "JetBrains Mono", monospace`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      const cells: [number, number, number][] = [];
      for (let row = line; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
        if (row === line && col < across * COLS) continue;
        const i = row * COLS + col;
        if (p < 0.03 + 0.3 * (0.55 * (col / COLS) + 0.45 * seeds[i * 3])) continue;
        cells.push([row, col, i]);
      }
      // Clear every broken cell before drawing type, so glyphs can fly over others.
      c.fillStyle = "#0d0d12";
      if (p < 0.36) for (const [row, col] of cells) c.fillRect(x + col * cw - 0.3, y + row * ch - 0.3, cw + 0.6, ch + 0.6);
      for (const [row, col, i] of cells) {
        const k = i * 4, a = front.cells, b = back.cells;
        let r = a[k] + (b[k] - a[k]) * blend, g = a[k + 1] + (b[k + 1] - a[k + 1]) * blend, l = a[k + 2] + (b[k + 2] - a[k + 2]) * blend;
        const top = Math.max(r, g, l);
        if (top < 24 && seeds[i * 3] > 0.35 * burst) continue;
        const lift = Math.min(4, 235 / Math.max(50, top));
        r *= lift; g *= lift; l *= lift;
        const throwX = (seeds[i * 3 + 1] - 0.5) * burst * w * 0.16, throwY = (seeds[i * 3 + 2] - 0.62) * burst * h * 0.42;
        c.fillStyle = `rgb(${r | 0},${g | 0},${l | 0})`;
        const noise = NOISE[Math.floor(seeds[i * 3] * 997 + beat * (1 + (i % 3))) % NOISE.length];
        c.fillText(noise, x + (col + 0.5) * cw + throwX, y + (row + 0.55) * ch + throwY);
      }
      if (typed > 0) {
        const sx = 1600 / w, sy = 900 / h;
        if (line) c.drawImage(back.image, 0, 0, 1600, line * ch * sy, x, y, w, line * ch);
        if (across > 0) {
          const wide = across * w;
          c.drawImage(back.image, 0, line * ch * sy, wide * sx, ch * sy, x, y + line * ch, wide, ch);
          c.shadowColor = "#72deb1";
          c.shadowBlur = 24 * ratio;
          c.fillStyle = "#b9ffdf";
          c.fillRect(x + wide, y + line * ch, cw * 1.6, ch);
          c.fillStyle = "#72deb155";
          c.fillRect(x, y + (line + 1) * ch - 1, w, 1.5);
          c.shadowBlur = 0;
        }
      }
    },
  };
}
