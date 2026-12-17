import { defineConfig, sessionDrivers } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import { satteri } from "@astrojs/markdown-satteri";
import { diagrams } from "./scripts/diagrams.mjs";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://tokenuse.app",
  // "server" output so the adapter builds src/worker.ts (see wrangler.jsonc
  // `main`); every page opts back into prerendering, so the deployed Worker
  // serves static assets plus the custom redirect/markdown-twin logic.
  output: "server",
  adapter: cloudflare({ imageService: "compile" }),
  // Sessions are unused; an explicit non-KV driver stops the adapter from
  // injecting a SESSION KV binding into the deploy config.
  session: { driver: sessionDrivers.memory() },
  markdown: {
    processor: satteri({ mdastPlugins: [diagrams] }),
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: false,
    }
  },
  vite: {
    plugins: [tailwindcss()]
  }
});
