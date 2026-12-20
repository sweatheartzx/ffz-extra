import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const repo = 'sweatheartzx/ffz-extra';
const preview = process.argv.includes('--preview');
const release = process.argv.includes('--release');
if (preview && release) throw new Error('Select one build mode.');
const out = preview ? 'preview' : release ? 'release' : 'dist';
const base = release
  ? `https://github.com/${repo}/releases/latest/download/ffz-extra`
  : `https://raw.githubusercontent.com/${repo}/main/dist/ffz-extra`;
const header = `// ==UserScript==
// @name         FFZ Extra${preview ? ' Preview' : ''}
// @namespace    https://github.com/${repo}${preview ? '/preview' : ''}
// @version      ${version}
// @description  Extra features and tweaks for Twitch.
// @homepageURL  https://github.com/${repo}
// @updateURL    ${preview ? 'none' : base + '.meta.js'}
// @downloadURL  ${preview ? 'none' : base + '.user.js'}
// @match        https://www.twitch.tv/*
// @run-at       document-end
// @grant        none
// @sandbox      raw
// @noframes
// ==/UserScript==`;
await mkdir(out, { recursive: true });
await build({
  entryPoints: ['src/index.ts'],
  outfile: out + (preview ? '/ffz-extra-preview.user.js' : '/ffz-extra.user.js'),
  define: {
    __PREVIEW__: JSON.stringify(preview),
    __VERSION__: JSON.stringify(version),
  },
  format: 'iife',
  bundle: true,
  target: 'es2022',
  charset: 'utf8',
  banner: { js: header },
  loader: { '.css': 'text' },
});
if (!preview) await writeFile(out + '/ffz-extra.meta.js', header + '\n');
