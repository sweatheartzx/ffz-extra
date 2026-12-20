# FFZ Extra

**Vibe coded with ChatGPT and Codex.**

FFZ Extra is a [FrankerFaceZ](https://www.frankerfacez.com/) add-on for Twitch, distributed as a single Tampermonkey userscript.

[**Install FFZ Extra**](https://raw.githubusercontent.com/sweatheartzx/ffz-extra/main/dist/ffz-extra.user.js)

## Setup

1. Install [Tampermonkey](https://www.tampermonkey.net/) and enable FrankerFaceZ on Twitch. The [FFZ userscript](https://cdn2.frankerfacez.com/script/ffz_injector.user.js) works too.
2. **Upgrading from 0.3.1 or earlier?** Version 0.3.2 changes the userscript namespace. Disable the previous copy before installing and keep only one copy enabled. Your settings and local history are preserved in the same browser profile.
3. Open the installation link above, confirm in Tampermonkey and reload a live channel on www.twitch.tv.
4. Open **FFZ Control Center → Add-Ons → FFZ Extra** to adjust the counter, local history and background recording.

The interface follows the Twitch page language at startup. Russian pages use Russian labels. Other languages default to English. FFZ Enhancing is optional.

Tampermonkey checks the metadata in this repository when automatic updates are enabled. You can also check for userscript updates manually in Tampermonkey.

## Data and limitations

- The script uses Twitch's internal GraphQL client and listens for live viewer-count events. These interfaces can change. After 90 seconds of silence it attempts to resubscribe and polls every 30 seconds until events resume.
- The history starts when you open a live channel. Samples contain the channel login, stream ID, timing information and aggregate counts. The script does not collect chatter names or upload history to a separate service.
- IndexedDB stores samples on the Twitch origin in your browser profile. Old samples are removed during recording once they are more than seven days old. Closing the tab stops recording. A suspended tab can leave a gap in the chart.
- If storage is unavailable, the chart uses memory until you leave the channel or reload the page.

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
| `src/modules/history.ts`, `history.css` | Interactive chart and styles |
| `scripts/build.mjs` | Userscript header, bundle and update metadata |

For a release, increment the version in `package.json`, run `pnpm check` and commit both generated files in `dist/` with the source changes. GitHub Actions rebuilds the userscript and checks for differences. The installation and update URLs point to `main`. Forks should change the repository in `scripts/build.mjs` before distributing a build.
