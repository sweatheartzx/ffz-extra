import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyRelease } from '../scripts/verify-release.mjs';

test('release metadata and payload must agree with the stable channel', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'ffz-metadata-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const homepage = 'https://github.com/sweatheartzx/ffz-extra';
  const base = homepage + '/releases/latest/download/ffz-extra';
  const meta = [
    '// ==UserScript==', '// @name FFZ Extra', '// @namespace ' + homepage,
    '// @version 1.2.3', '// @updateURL ' + base + '.meta.js',
    '// @downloadURL ' + base + '.user.js', '// ==/UserScript==', '',
  ].join('\n');
  const save = header => writeFile(join(dir, 'ffz-extra.user.js'), header + 'void 0;');
  await writeFile(join(dir, 'ffz-extra.meta.js'), meta);
  await assert.rejects(verifyRelease(dir, '1.2.3'), { code: 'ENOENT' });
  await save(meta);
  await verifyRelease(dir, '1.2.3');
  await assert.rejects(verifyRelease(dir, '1.2.4'), /version/);
  const obsolete = meta.replace(base, homepage + '/main/dist/ffz-extra');
  await save(obsolete);
  await assert.rejects(verifyRelease(dir, '1.2.3'), /mismatched/);
  await writeFile(join(dir, 'ffz-extra.meta.js'), obsolete);
  await assert.rejects(verifyRelease(dir, '1.2.3'), /updateURL/);
});
