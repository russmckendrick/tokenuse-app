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

## Preview the demo and guides

Open [the desktop demo](https://tokenuse.app/#dashboard) or visit `/#dashboard` on the dev server. Open [Replay day](https://tokenuse.app/#replay-day) directly to pause the tour on yesterday’s sample. Drag the chart, use the arrow keys or jump to peak spend. At 11:49 the clock should show 61 of 93 active minutes, with three highlighted rows. Change playback speed and check that the project strips and minute totals follow the clock. At the last minute the total should match yesterday’s peak in Overview. Choose a project in Overview to follow its spend in Trace. Compare tools in Matrix, search for `calendar` in Transcript search and open the first result. Use the arrow keys in the call list to inspect individual requests. Reset restores the sample and Play tour starts the guided pass. Check that the bottom of the demo stays in place through all six views, including when the search results change. At narrow widths the space for hints should stay constant too.

The homepage uses native scrolling. Runway, Model Simulator, Quick View, Reports and Terminal are visible without opening anything. Check the direct links at laptop and phone widths in both themes, including with reduced motion. Sort the terminal sample by spend and calls. Its seven-day totals should match Overview. Verify desktop and terminal download names against the app release workflow.

Try the [model simulator](https://tokenuse.app/#simulator) with the keyboard. Choose each benchmark and move the minimum score from the lowest to the highest value. Check the four cheapest distinct qualifying models, with fewer rows at high thresholds. The source link follows the benchmark. The recorder runs the app’s pricing and scorecard helpers on synthetic calls and writes only plot values and model profiles to `.generated/scorecards.json`. The same run writes synthetic minute totals and project series to `.generated/day-replay.json` using the desktop replay helper. Use Node 24 and the matching Token Use checkout to regenerate the samples.

The opening chart, Overview, Replay, Trace, Matrix and [Runway](https://tokenuse.app/#runway) use one synthetic sample seeded by the visitor’s local calendar date. It changes at midnight and on return to a tab left open overnight. Reloading on the same day gives the same values. Yesterday remains the peak. Replay uses the recorded minute and project shares at that day’s spend. Recordings, screenshots and downloadable reports remain fixed examples.

Runway shares the last seven amounts with Overview. Switch between 7 and 28 days to compare the two averages at the same pace. Both exclude the partial current day. On the last day of the month there is no future pace to adjust. The sync script strips types from the app’s desktop insights module and writes `.generated/insights.mjs` so the site can run the same forecast locally. Check the page over month boundaries, including leap day.

The [Quick View](https://tokenuse.app/#quick-view) illustration uses the plan limits capture from the desktop webview at 424 × 608 with synthetic data. The desktop guide gallery also includes Runway, Parallel sessions, Last 3 hours and Preferences. The recorder requires a checkout with these desktop views and the Quick View component.

Open [Sample reports](https://tokenuse.app/#reports). Toggle **Hide project names** with Space. The top projects should change from sample names to numbered labels without affecting totals. Inspect the SVG at full size, open the offline HTML and check that the PDF and Excel links use the same redaction setting. In Excel, look for the overview, native charts on Summary and filters on detail sheets.

The isolated terminal renderer requires Token Use v1.5.0 or later for these exports. It checks for sample mode and passes the bundled week to the app’s report writer. Only the four named sample formats in both redaction states go into `public/media/`. The desktop guide captures the real export picker with the redacted SVG in both themes.

Edit product guides and development pages in `$TOKENUSE_SOURCE_DIR/docs/`. Restart `pnpm run dev` after edits to sync the Markdown and rewrite relative links. The generated copy in `.generated/tokenuse-docs/` is replaced on every sync. Release pages use GitHub Releases and skip `docs/releases/`.

## Generate media and check the site

```sh
pnpm run record
pnpm run check
pnpm run build
```

Development reuses existing media. Run `pnpm run record` after changing the app or the recorder. Production builds always regenerate the files under `public/media/`. They are ignored by Git. Rendering depends on the selected app revision, its sample dates, installed browser and encoder.

- The hero uses Three.js. Chromium renders the same scene at a fixed phase in both themes for the reduced-motion and WebGL fallbacks. The date labels use the visitor’s calendar and roll forward at local midnight. Spend values are illustrative.
- The recorder builds the desktop Svelte components in a temporary directory with a sample shell and a synthetic API in place of Tauri. It captures the views in both themes. FFmpeg encodes the optional viewing copies at 24 fps.
- Astro renders the desktop demo as HTML at build time. The demo and the recorded walkthrough share deterministic data from `src/lib/demo-data.mjs` and chapter timing from `scripts/media/chapters.json`. Try the demo goes straight to the interactive controls. Play tour runs a guided pass over those controls and pauses off-screen. Visitors can take over, replay or reset it. With reduced motion the tour starts in manual mode. Transcript filtering stays in the browser. The MP4s are only linked for visitors who want the recording. The Worker honours byte ranges so playback can seek.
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

The website uses the dark `tokenuse-og.jpg` at 2400 × 1260 for Open Graph and Twitter cards. The previous `/opengraph/tokenuse-og.png` URL serves a 1200 × 630 copy. Static previews omit dates and use the recorded sample week. The app repository has a separate [GitHub social preview](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview). To refresh it, upload `.generated/social/tokenuse-github-dark.png` in the settings for `russmckendrick/tokenuse`.

## Deployment

The [deployment workflow](https://github.com/russmckendrick/tokenuse-app/actions/workflows/deploy.yml) checks, builds and deploys the site to Cloudflare Workers on website code pushes to `main`. Pull requests run the checks and build only. A `tokenuse-release` event selects the app tag in `client_payload.release_tag` for both docs and media. Other builds use the app's `main` branch.

Changes to the app's docs or this repository's root Markdown files alone skip automatic deployment. To publish updated guides between releases, push the app docs to `main`, then trigger a build using both repositories' `main` branches.

```sh
gh workflow run deploy.yml --repo russmckendrick/tokenuse-app --ref main
```

Once the workflow succeeds, open the updated guide and [try the demo](https://tokenuse.app/#dashboard). Check the guide's Markdown response and confirm both recordings return HTTP 206 with a matching `Content-Range` for a partial request.

```sh
curl -fsS -H 'Accept: text/markdown' https://tokenuse.app/docs/guides/desktop-usage/ | sed -n '1,12p'
for theme in dark light; do
  curl -fsS --range 0-511 -D - -o /dev/null "https://tokenuse.app/media/$theme.mp4"
done
```
