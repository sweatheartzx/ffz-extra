import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const repo = 'sweatheartzx/ffz-extra';
const preview = process.argv.includes('--preview');
const release = process.argv.includes('--release');
if (preview && release) throw new Error('Select one build mode.');
const out = preview ? 'preview' : 'release';
const homepage = `https://github.com/${repo}`;
const base = `${homepage}/releases/latest/download/ffz-extra`;
const header = `// ==UserScript==
// @name         FFZ Extra${preview ? ' Preview' : ''}
// @namespace    ${homepage}${preview ? '/preview' : ''}
// @version      ${version}
// @description  Extra features and tweaks for Twitch.
${preview ? '' : `// @homepageURL  ${homepage}\n`}// @updateURL    ${preview ? 'none' : base + '.meta.js'}
// @downloadURL  ${preview ? 'none' : base + '.user.js'}
// @match        https://www.twitch.tv/*
// @run-at       document-end
// @grant        none
// @sandbox      raw
// @inject-into  page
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
