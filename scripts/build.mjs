import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const repo = 'sweatheartzx/ffz-extra';
const base = 'https://raw.githubusercontent.com/' + repo + '/main/dist/ffz-extra';
const header = `// ==UserScript==
// @name         FFZ Extra
// @namespace    https://github.com/${repo}
// @version      ${version}
// @description  Live Twitch chat counts and local viewer history. Requires FrankerFaceZ.
// @homepageURL  https://github.com/${repo}
// @updateURL    ${base}.meta.js
// @downloadURL  ${base}.user.js
// @match        https://www.twitch.tv/*
// @run-at       document-end
// @grant        none
// @sandbox      raw
// @noframes
// ==/UserScript==`;
await mkdir('dist', { recursive: true });
await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/ffz-extra.user.js',
  format: 'iife',
  bundle: true,
  target: 'es2022',
  charset: 'utf8',
  banner: { js: header },
  loader: { '.css': 'text' },
});
await writeFile('dist/ffz-extra.meta.js', header + '\n');
