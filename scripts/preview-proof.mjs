import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';

// A local receipt identifies a build. Approval remains a separate user action.
const files = ['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'tsconfig.json'];
for (const dir of ['src', 'scripts']) {
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) files.push(join(entry.parentPath, entry.name));
  }
}
const receipt = 'preview/checksums.json';
const hashes = {};
files.push('preview/ffz-extra-preview.user.js');
for (const path of files.sort()) {
  hashes[path] = createHash('sha256').update(await readFile(path)).digest('hex');
}
if (process.argv[2] === '--save') {
  await writeFile(receipt, JSON.stringify(hashes, null, 2) + '\n');
} else {
  assert.deepEqual(hashes, JSON.parse(await readFile(receipt)), 'Preview or its inputs changed. Rebuild and review Preview.');
}
