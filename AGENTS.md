# Token Use website

## Sources

- This repository owns the Astro site, Worker, interactive demo and media pipeline. The [app repository](https://github.com/russmckendrick/tokenuse) owns the TUI, desktop app and product docs. Set `TOKENUSE_SOURCE_DIR` to the app checkout, usually `../tokenuse`. Use the same revision for docs and captures.
- Edit product Markdown under the app's `docs/`. The sync script rewrites links and excludes release notes. GitHub Releases supply the release pages. Preserve guide URLs, heading IDs and Markdown downloads. Keep Mermaid fences in the source and use Pele for themed inline SVGs.
- The [README](README.md) covers setup, media exports and deployment. Files under `.generated/`, `public/media/` and `dist/` are build outputs. Change the source or generator to update them.

## UI and media

- Read the app's `DESIGN.md` before UI changes. Compare both themes with `desktop/src/styles/tokens.css` and `desktop/src/charts/colors.ts`. Use the site variables in `src/styles/global.css`, including for SVGs. Keep copy direct, with product examples and unnumbered features.
- Keep the desktop tour in `src/components/landing/DashboardSection.astro` and `src/components/landing/demo/` pre-rendered and keyboard accessible. The guided pass uses the interactive controls. Preserve manual takeover, reduced motion, off-screen pause, reset and optional MP4 links.
- Keep the demo and recorder aligned through `src/lib/demo-data.mjs` and `scripts/media/chapters.json`. Use isolated sample data and synthetic transcript text. Never capture a user's archive, prompts or credentials.
- The hero, fallbacks and social renders share `src/lib/landscape.mjs`. Keep the peak on the previous local calendar day, including across midnight. Preserve a readable fallback without WebGL and a single logo animation on load.

## Verification and publishing

- Run `pnpm run check` for tests and Astro diagnostics, then `pnpm run build` to regenerate assets and pages. Run `pnpm audit` for dependency changes. Use `pnpm run record` to refresh cached development media and `pnpm run social` for artwork alone.
- For visual changes, check wide and narrow layouts, both themes, reduced motion and keyboard navigation. For guide changes, compare the rendered page with its Markdown response and check screenshot zoom and diagram colours where applicable.
- Website code pushed to `main` deploys through `.github/workflows/deploy.yml`. A `tokenuse-release` dispatch pins the app tag. App docs and website root Markdown changes alone skip deployment. See [deployment](README.md#deployment) for a manual rebuild and production checks.
