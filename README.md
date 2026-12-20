# FFZ Extra

**Vibe coded with ChatGPT and Codex.**

FFZ Extra is a [FrankerFaceZ](https://www.frankerfacez.com/) add-on for Twitch, distributed as a single Tampermonkey userscript.

[**Install FFZ Extra**](https://raw.githubusercontent.com/sweatheartzx/ffz-extra/main/dist/ffz-extra.user.js)

## Setup

1. Install [Tampermonkey](https://www.tampermonkey.net/) and enable FrankerFaceZ on Twitch. The [FFZ userscript](https://cdn2.frankerfacez.com/script/ffz_injector.user.js) works too.
2. **Upgrading from 0.3.1 or earlier?** Version 0.3.2 changes the userscript namespace. Disable the previous copy before installing and keep only one copy enabled. Existing preferences are migrated. The first time the new history cache opens, it keeps only the latest recorded broadcast per channel.
3. Open the installation link above, confirm in Tampermonkey and reload a live channel on www.twitch.tv.
4. Open **FFZ Control Center → Add-Ons → FFZ Extra** and choose **Viewer statistics** or **Ambient lighting**. All controls remain editable. If you used FFZ Extra Preview, disable it before enabling the stable script. Preview has its own settings and history.

The interface follows the Twitch page language at startup. Russian pages use Russian labels. Other languages default to English. FFZ Enhancing is optional.

Tampermonkey checks the metadata in this repository when automatic updates are enabled. You can also check for userscript updates manually in Tampermonkey.

## Viewer statistics

Click the chat count in parentheses to open the chart. The ⋯ menu exports the current broadcast as CSV or clears the cache for all channels after confirmation.

- History starts when you open a live channel. Hiding the counter leaves recording on if enabled. Show the counter again to open the chart. Turning off history stops recording. Background recording controls sampling in hidden tabs.
- IndexedDB on the Twitch origin caches one broadcast per channel in this browser profile. Closing the tab stops sampling. Returning to the same live broadcast restores its chart. The cache holds channel names, stream IDs, timestamps and aggregate counts. The script does not collect chatter names or send history to a separate service.
- The first upgrade removes older broadcasts from the previous cache. A new broadcast replaces the previous one for that channel. The add-on also removes a channel's samples when Twitch confirms it is offline. There is no check while the page is closed, so data can remain until the next visit. If storage fails, the chart uses memory until you leave the channel or reload.
- The chart compresses gaps over 90 seconds. Hover over a break to see the duration or over a sample for its time and counts. Missing periods are never backfilled.
- The script relies on Twitch's internal GraphQL client and live viewer-count events. After 90 seconds of silence, it attempts to resubscribe and polls every 30 seconds until events resume.

## Ambient lighting

Lighting uses the current video to fill empty space beside or above and below the picture. It leaves the video and channel information unchanged. Choose **Scale to fill** for a centered zoom, **Stretch edges** to extend edge colors, or **Mirror** for a reflection.

| Setting | Default |
| --- | --- |
| Lighting | On |
| Method | Scale to fill |
| Transition smoothing | 70% |
| Blur | 48 px |
| Darkening | 60% |
| Saturation | 75% |
| Sampling rate | 15 FPS |

Transitions continue between samples. Set smoothing to 0% for instant changes. On pause, lighting stays visible without continuous sampling. Resizing or seeking redraws the paused frame. Lighting stops when the video fills the player, is offscreen, enters picture-in-picture or the tab is hidden. Black bars encoded in the video are part of the picture and cannot be detected by this feature.

## Development

Use Node.js 24 and pnpm 11.25.0. Run the following commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm check
```

The checks cover TypeScript, Vitest, the esbuild bundle and Playwright scenarios with simulated Twitch and FFZ APIs. A live Twitch session is still useful for checking integration changes.

| Path | Purpose |
| --- | --- |
| `src/index.ts` | FFZ registration and settings |
| `src/core/` | Twitch queries, event recovery, storage, types and translations |
| `src/modules/viewers.ts` | Counter, channel lifecycle and sampling |
| `src/modules/history.ts`, `timeline.ts`, `history.css` | Interactive chart and compressed time scale |
| `src/modules/ambient.ts` | Player lighting, frame sampling and pause handling |
| `scripts/build.mjs` | Userscript header, bundle and update metadata |

Run `pnpm run preview` for a standalone test script in `preview/`. It uses separate settings and storage and disables updates. Keep one copy enabled at a time.

For a stable update, set the version in `package.json`, run `pnpm check` and commit both generated files in `dist/` with the source changes. GitHub Actions rebuilds the userscript and checks for differences. Installation and updates currently use `main`. Forks should change the repository in `scripts/build.mjs` before distributing a build.

The optional `pnpm build:release` command stages files in `release/` for a future switch to GitHub Release assets. It does not publish or change the active update URLs.
