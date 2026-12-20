# FFZ Extra

Built for personal use. **Vibe coded with ChatGPT and Codex.**

FFZ Extra is a [FrankerFaceZ](https://www.frankerfacez.com/) add-on for Twitch, distributed as a single Tampermonkey userscript.

[**Install FFZ Extra**](https://raw.githubusercontent.com/sweatheartzx/ffz-extra/main/dist/ffz-extra.user.js)

## Setup

1. Install [Tampermonkey](https://www.tampermonkey.net/) and enable FrankerFaceZ on Twitch. The [FFZ userscript](https://cdn2.frankerfacez.com/script/ffz_injector.user.js) works too.
2. Open the installation link above, confirm in Tampermonkey and reload a live channel on www.twitch.tv.
3. Open **FFZ Control Center → Add-Ons → FFZ Extra** to configure the add-on. If you used FFZ Extra Preview, disable it before enabling the stable script. Preview has its own settings and history.

The interface follows the Twitch page language at startup. Russian pages use Russian labels. Other languages default to English. FFZ Enhancing is optional.

Tampermonkey checks the metadata in this repository when automatic updates are enabled. You can also check for userscript updates manually in Tampermonkey.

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

For a stable update, compare the changes with the last published version. Set the version in `package.json`, run `pnpm check` and commit both generated files in `dist/` with the source changes. GitHub Actions rebuilds the userscript and checks for differences. Installation and updates currently use `main`. Forks should change the repository in `scripts/build.mjs` before distributing a build.

The optional `pnpm build:release` command stages files in `release/` for a future switch to GitHub Release assets. It does not publish or change the active update URLs.
