# FFZ Extra

FFZ Extra is a [FrankerFaceZ](https://www.frankerfacez.com/) add-on for Twitch, distributed as a Tampermonkey userscript.

Vibe-coded primarily for personal use.

**[Install FFZ Extra](https://github.com/sweatheartzx/ffz-extra/releases/latest/download/ffz-extra.user.js)**

## Development

Use Node.js 24 and pnpm 11.25.0. From the project root, run these commands to build and test Preview.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium --only-shell
pnpm run preview
pnpm run check:preview
```

Preview writes `preview/ffz-extra-preview.user.js` and disables automatic updates.

Run `pnpm check` to build and test both variants. To build only the stable userscript and its update metadata, run `pnpm run build:release`. Both stable files are written to `release/`.
