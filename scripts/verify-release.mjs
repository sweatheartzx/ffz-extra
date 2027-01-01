import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function verifyRelease(dir, version) {
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  const meta = await readFile(dir + '/ffz-extra.meta.js', 'utf8');
  const script = await readFile(dir + '/ffz-extra.user.js', 'utf8');
  assert.ok(meta.startsWith('// ==UserScript==\n') && meta.endsWith('// ==/UserScript==\n'));
  assert.ok(script.startsWith(meta) && script.slice(meta.length).trim(), 'Missing script or mismatched metadata');
  const homepage = 'https://github.com/sweatheartzx/ffz-extra';
  const base = homepage + '/releases/latest/download/ffz-extra';
  const expected = {
    name: 'FFZ Extra', namespace: homepage, version,
    updateURL: base + '.meta.js', downloadURL: base + '.user.js',
  };
  const fields = [...meta.matchAll(/^\/\/\s+@(\w+)[ \t]+(.+)$/gm)];
  for (const [name, value] of Object.entries(expected)) {
    assert.deepEqual(fields.filter(m => m[1] === name).map(m => m[2]), [value], name);
  }
}

if (import.meta.main) {
  const { version } = JSON.parse(await readFile('package.json', 'utf8'));
  await verifyRelease('release', version);
}
