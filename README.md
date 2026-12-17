# Token Use website

[Token Use](https://tokenuse.app) is an Astro website with guides synced from the [app repository](https://github.com/russmckendrick/tokenuse). The website and its media build against the same app checkout.

## Local development

Use Node.js 24, pnpm 11, Rust stable and FFmpeg with libx264. With the app and website checked out as siblings, run these commands from the website directory.

```sh
export TOKENUSE_SOURCE_DIR=../tokenuse
CI=true pnpm install --frozen-lockfile
CI=true pnpm --dir "$TOKENUSE_SOURCE_DIR/desktop" install --frozen-lockfile
pnpm exec playwright install --only-shell chromium
pnpm run dev
```

On a fresh Linux machine, add `--with-deps` to the Playwright install command. If the source variable is unset, the existing default is `../tokens`. Use the same app tag or commit to replay a release build.

## Generate media and check the site

```sh
pnpm run record
pnpm run check
pnpm run build
```

Development reuses existing media. Run `pnpm run record` after changing the app or the recorder. Production builds always regenerate the files under `public/media/`. They are ignored by Git. Rendering depends on the selected app revision, its sample dates, installed browser and encoder.

- The hero uses Three.js. Chromium renders the same scene at a fixed phase in both themes for the reduced-motion and WebGL fallbacks. The date labels use the visitor’s calendar and roll forward at local midnight. Spend values are illustrative.
- The recorder builds the desktop Svelte components in a temporary directory with a sample shell and a synthetic API in place of Tauri. It captures the views in both themes. FFmpeg encodes the optional viewing copies at 24 fps.
- Astro renders the desktop demo as HTML at build time. The demo and the recorded walkthrough share deterministic data from `src/lib/demo-data.mjs` and chapter timing from `scripts/media/chapters.json`. The guided pass uses the live controls and pauses off-screen. Visitors can take over, replay or reset it. With reduced motion the tour starts in manual mode. Transcript filtering stays in the browser. The MP4s are only linked for visitors who want the recording. The Worker honours byte ranges so playback can seek.
- A temporary Cargo example renders the terminal through Ratatui’s test backend. The renderer gets a clean home directory, sample paths and synthetic transcript matches. It also supplies the desktop sample data for the index screens. No running desktop app, user archive or credentials are needed.
- [Pele](https://pele.run/) converts Mermaid fences into inline SVG at build time. The diagrams inherit the site’s colour variables. The Markdown downloads keep the original fences.

### Export the Three.js animation

Run `TOKENUSE_RECORD_LANDSCAPE=1 pnpm run build` to save 12-second loops at 1600 × 800 under `.generated/landscape-dark.mp4` and `.generated/landscape-light.mp4`. Exporting takes longer on software WebGL. The loops contain only the artwork. They stay outside the deployed site so the homepage can render the live scene and dates.

### Render social images

Run `pnpm run social` to export the Three.js graph without building the app or recording the tours. It needs the site dependencies and Playwright Chromium. The same renders run during `pnpm run build`. Find the PNGs in `.generated/social/` with `-dark` and `-light` suffixes.

| File stem | Pixels | Use |
| --- | --- | --- |
| `tokenuse-github` | 1280 × 640 | GitHub repository preview, checked below 1 MB |
| `tokenuse-github-master` | 2560 × 1280 | High-resolution repository artwork |
| `tokenuse-opengraph` | 2400 × 1260 | Open Graph master |
| `tokenuse-square` | 2160 × 2160 | Square post |
| `tokenuse-portrait` | 2160 × 2700 | Portrait post |
| `tokenuse-banner` | 3000 × 1000 | Wide profile banner |
| `tokenuse-graph-4k` | 3840 × 2160 | Graph without text or branding |

The website uses the dark `tokenuse-og.jpg` at 2400 × 1260 for Open Graph and Twitter cards. The previous `/opengraph/tokenuse-og.png` URL serves a 1200 × 630 copy. Static previews omit dates and show the same illustrative peak as the homepage. To change the GitHub repository preview, use the [repository social preview settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview).

## Deployment

GitHub Actions checks out the app release tag on release dispatch and the main branch for regular builds. Cloudflare Workers deployment runs on pushes to main, manual dispatches and release dispatches. Pull requests run the build without deploying.
