import { describe, expect, it } from 'vitest';
import { channel, valid, PERIOD } from '../src/core/shared';
import { slotFor } from '../src/core/storage';

describe('Channel navigation', () => {
  it('normalizes channel URLs', () => expect(channel('/Some_Name/')).toBe('some_name'));
  it.each(['/', '/directory', '/videos/12', '/abc/about', '/settings'])('skips %s', (path) =>
    expect(channel(path)).toBeNull(),
  );
});
describe('Counts and storage keys', () => {
  it('keeps zero separate from a missing count', () => {
    expect(valid(0)).toBe(true);
    for (const x of [null, undefined, -1, Infinity, 1.2, '5']) expect(valid(x)).toBe(false);
  });
  it('retains old polling buckets', () => expect(slotFor(PERIOD + 1)).toBe(1));
  it('deduplicates the same event across tabs without merging different timestamps', () => {
    const time = 1797448191.715358;
    expect(slotFor(1, time)).toBe(slotFor(2, time));
    expect(slotFor(1, time)).not.toBe(slotFor(1, time + 0.1));
  });
  it('separates events on whole boundaries from polling keys', () => {
    expect(slotFor(PERIOD, 30)).not.toBe(slotFor(PERIOD));
  });
});
